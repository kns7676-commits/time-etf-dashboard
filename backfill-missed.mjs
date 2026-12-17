import {readFile,writeFile,rename} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {comparisonConfig} from './all-holdings/comparison-config.mjs';
import {fetchFunetfHoldings} from './funetf-holdings.mjs';
import {fetchKoactHoldings,KOACT_PRODUCTS} from './bio-holdings.mjs';
import {request} from './request.mjs';

export const RECOVERY_PRODUCTS=['bio','us','kospi','kosdaq'].flatMap(u=>comparisonConfig(u).products.map(p=>({...p,code:p.historyId,theme:u==='bio'?'bio':p.name.startsWith('KoAct')?'koact':undefined})));
export function recoveryDays(from,to){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)throw Error('Invalid recovery range');
  const days=[];
  for(let t=Date.parse(from);t<=Date.parse(to);t+=86400000){const d=new Date(t);if(d.getUTCDay()%6)days.push(d.toISOString().slice(0,10));}
  return days;
}
export function alignRecoveryCodes(history){
  const key=c=>String(c).toUpperCase().trim().replace(/ +/g,' ').replace(/ [A-Z0-9]{2} EQUITY$/,'');
  const references=new Map();
  for(const day of history)for(const [id,p] of Object.entries(day.products))if(!p.recoveredAt){
    const map=references.get(id)||new Map();references.set(id,map);
    for(const r of p.rows){const k=key(r.code),codes=map.get(k)||new Set();codes.add(r.code);map.set(k,codes);}
  }
  for(const day of history)for(const [id,p] of Object.entries(day.products))if(p.recoveredAt)for(const r of p.rows){
    const codes=references.get(id)?.get(key(r.code));
    if(codes?.size===1){const code=[...codes][0];if(r.code!==code){r.sourceCode??=r.code;r.code=code;}}
  }
  return history;
}
export function alignRecoveryDays(history){
  const days=new Map(),recovered=[];
  for(const day of history){
    const products={};
    for(const [code,p] of Object.entries(day.products))if(p.recoveredAt)recovered.push([code,p]);else products[code]=p;
    if(Object.keys(products).length)days.set(day.sentDate,{...day,products});
  }
  for(const [code,p] of recovered){
    const sentDate=new Date(Date.parse(p.date)+86400000).toISOString().slice(0,10);
    const day=days.get(sentDate)||{sentDate,products:{},recoveredAt:p.recoveredAt};
    if(!day.products[code])day.products[code]=p;
    days.set(sentDate,day);
  }
  return [...days.values()].sort((a,b)=>a.sentDate.localeCompare(b.sentDate));
}
export async function recoverHistory(history,{from,to,collect,save=async()=>{},now=new Date().toISOString()}={}){
  let added=0;
  for(const date of recoveryDays(from,to)){
    const sentDate=new Date(Date.parse(date)+86400000).toISOString().slice(0,10);
    const existing=history.find(d=>d.sentDate===sentDate);
    // An actual snapshot for the requested source date is sufficient; do not fetch it again.
    const missing=RECOVERY_PRODUCTS.filter(p=>!history.some(d=>d.products[p.code]?.date===date));
    if(!missing.length)continue;
    const got=await collect(date,missing),products={...existing?.products};
    for(const [code,p] of Object.entries(got)){
      if(products[code]||!missing.some(x=>x.code===code)||p.date!==date)continue;
      products[code]={...p,recoveredAt:now};added++;
    }
    if(Object.keys(products).length){
      if(existing)existing.products=products;else history.push({sentDate,products,recoveredAt:now});
      history.sort((a,b)=>a.sentDate.localeCompare(b.sentDate));
      await save(history);
    }
  }
  return {added};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const from=process.argv[2],to=process.argv[3],path='state/cumulative.json';
  const history=JSON.parse(await readFile(path,'utf8')),blocked=new Set();
  let archive=[];try{archive=JSON.parse(await readFile('state/recovered-holdings.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const archived=new Map(archive.map(p=>[p.code+'@'+p.date,p]));
  for(const day of history)for(const [code,p] of Object.entries(day.products))if(p.recoveredAt)archived.set(code+'@'+p.date,{code,...p});
  const failure=(host,p,e)=>{console.warn('::warning::Recovery '+p.name+': '+e.message);if(/HTTP (403|429|5\d\d)/.test(e.message))blocked.add(host);};
  const collect=async(date,missing)=>{
    const out={},koact=KOACT_PRODUCTS.filter(p=>missing.some(x=>x.code===p.code)),fun=missing.filter(p=>!KOACT_PRODUCTS.some(k=>k.code===p.code));
    if(koact.length&&!blocked.has('koact'))Object.assign(out,await fetchKoactHoldings(request,date,{products:koact,walkBack:1,onFailure:(p,e)=>failure('koact',p,e)}));
    if(fun.length&&!blocked.has('funetf'))Object.assign(out,await fetchFunetfHoldings(request,date,{products:fun,onFailure:(p,e)=>failure('funetf',p,e)}));
    console.log('Recovery '+date+': '+Object.keys(out).length+' product snapshots');
    for(const [code,p] of Object.entries(out))archived.set(code+'@'+p.date,{code,...p,recoveredAt:new Date().toISOString()});
    await writeFile('state/recovered-holdings.json.tmp',JSON.stringify([...archived.values()]));
    await rename('state/recovered-holdings.json.tmp','state/recovered-holdings.json');
    await new Promise(r=>setTimeout(r,2000));
    return out;
  };
  const result=await recoverHistory(history,{from,to,collect,save:async h=>{await writeFile(path+'.tmp',JSON.stringify(h));await rename(path+'.tmp',path);}});
  alignRecoveryCodes(history);
  await writeFile(path+'.tmp',JSON.stringify(history));await rename(path+'.tmp',path);
  console.log('Recovered '+result.added+' product-days; blocked hosts: '+[...blocked].join(', '));
}
