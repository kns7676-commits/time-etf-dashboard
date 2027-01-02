import {fetchBioHoldings,fetchKoactHoldings} from './bio-holdings.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {request} from './request.mjs';
import {mergeHistory} from './weight-report.mjs';
import {fetchTime} from "./time-holdings.mjs";
const sentDate=new Date(Date.now()+9*3600*1000).toISOString().slice(0,10);
const products={},failures=[];
for(const code of ['6','2','11','15','24','13']){
 try{
 await new Promise(r=>setTimeout(r,1800));
 products[code]=await fetchTime(request,code,sentDate);
 }catch(e){failures.push({name:'TIME '+code,error:e.message});console.warn('::warning::TIME '+code+' holdings skipped: '+e.message);}
}
if(products['13']){products['13'].theme='bio';products['13'].ticker='463050';products['13'].rows=products['13'].rows.map(r=>({...r,code:r.code.replace(/^(\d{6})\s+(?:KS|KQ)\s+Equity$/i,'$1')}));}
const history=JSON.parse(await readFile('state/cumulative.json','utf8'));
const onFailure=(p,e)=>{failures.push({name:p.name,error:e.message});console.warn('::warning::Official holdings skipped for '+p.name+': '+e.message);};
Object.assign(products,await fetchBioHoldings(request,sentDate,{onFailure}));
Object.assign(products,await fetchKoactHoldings(request,sentDate,{onFailure}));
await writeFile('state/official-collection-status.json',JSON.stringify({checkedAt:new Date().toISOString(),failures},null,2)+'\n');
if(!Object.keys(products).length)throw Error('No official holdings collected; history preserved');
const existing=history.find(d=>d.sentDate===sentDate);
await writeFile('state/cumulative.json',JSON.stringify(mergeHistory(history,{sentDate,products:{...existing?.products,...products}})));
console.log('Public holdings refreshed: '+sentDate);
