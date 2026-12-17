import {fetchBioHoldings,fetchKoactHoldings} from './bio-holdings.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {request} from './request.mjs';
import {mergeHistory} from './weight-report.mjs';
const clean=s=>s.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').trim(), num=x=>x==null||x===''?null:Number(String(x).replace(/,/g,''));
function parseTime(html,url){const name=clean((html.match(/class="prdName"[^>]*>([\s\S]*?)<\/div>/i)||[])[1]||'TIME ETF').replace(/\s+/g,' '),section=html.split('id="constituentItems"')[1]||'',date=section.match(/id="pdfDate"[^>]*value="(\d{4}-\d{2}-\d{2})"/)?.[1],body=section.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1]||'',rows=[...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>clean(x[1]))).filter(c=>c.length===5&&num(c[4])!==null).map(c=>({code:c[0]||c[1],name:c[1],weight:num(c[4])}));if(!date||rows.length<5)throw Error('TIME 자료 오류');return{name,code:url.match(/idx=(\d+)/)?.[1]||url,date,rows:rows.sort((a,b)=>b.weight-a.weight),source:url};}

const products={},failures=[];
for(const code of ['6','2','11','15','24','13']){
 try{
 await new Promise(r=>setTimeout(r,1800));
 const p=parseTime(await request('https://timeetf.co.kr/m11_view.php?idx='+code,'text'),'https://timeetf.co.kr/m11_view.php?idx='+code);
 if(!p.rows.length||p.rows.some(r=>!r.code||!r.name||!Number.isFinite(r.weight)))throw Error('Invalid published holdings');
 products[code]={name:p.name,date:p.date,rows:p.rows};
 }catch(e){failures.push({name:'TIME '+code,error:e.message});console.warn('::warning::TIME '+code+' holdings skipped: '+e.message);}
}
if(products['13']){products['13'].theme='bio';products['13'].ticker='463050';products['13'].rows=products['13'].rows.map(r=>({...r,code:r.code.replace(/^(\d{6})\s+(?:KS|KQ)\s+Equity$/i,'$1')}));}
const history=JSON.parse(await readFile('state/cumulative.json','utf8'));
const sentDate=new Date(Date.now()+9*3600*1000).toISOString().slice(0,10);
const onFailure=(p,e)=>{failures.push({name:p.name,error:e.message});console.warn('::warning::Official holdings skipped for '+p.name+': '+e.message);};
Object.assign(products,await fetchBioHoldings(request,sentDate,{onFailure}));
Object.assign(products,await fetchKoactHoldings(request,sentDate,{onFailure}));
await writeFile('state/official-collection-status.json',JSON.stringify({checkedAt:new Date().toISOString(),failures},null,2)+'\n');
if(!Object.keys(products).length)throw Error('No official holdings collected; history preserved');
const existing=history.find(d=>d.sentDate===sentDate);
await writeFile('state/cumulative.json',JSON.stringify(mergeHistory(history,{sentDate,products:{...existing?.products,...products}})));
console.log('Public holdings refreshed: '+sentDate);
