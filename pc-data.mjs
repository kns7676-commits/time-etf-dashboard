import {readFileSync,writeFileSync} from 'node:fs';
import {comparisonConfig} from './all-holdings/comparison-config.mjs';
import {verifyPublication} from './all-holdings/bio-comparison.mjs';
import {mergeComparisonHistory} from './all-holdings/bio-ranking.mjs';
import {mergeHistory} from './weight-report.mjs';

export const themes=['bio','us','kospi','kosdaq'];
export const koreaDay=t=>new Date(Date.parse(t)+9*3600000).toISOString().slice(0,10);
export function validatePC(data,now=new Date().toISOString()){
 const today=koreaDay(now);
 if(data.day.sentDate!==today||koreaDay(data.checkedAt)!==today||Date.parse(data.checkedAt)>Date.parse(now))throw Error('PC data not checked today');
 if(Object.keys(data.day.products).length!==15)throw Error('Incomplete PC holdings');
 for(const u of themes){
  const s=data.comparisons[u],config=comparisonConfig(u);
  if(s.universe!==u||s.source!==config.source)throw Error('Wrong PC comparison');
  verifyPublication(s,now);
  for(const p of config.products){
   const f=data.day.products[p.historyId],age=Date.parse(today)-Date.parse(f.date);
   if(f.name!==p.name||!Number.isFinite(age)||age<0||age>7*86400000||f.rows.length<5||f.rows.some(r=>!r.code||!r.name||!Number.isFinite(r.weight)))throw Error('Invalid PC holdings '+p.ticker);
   const sum=f.rows.reduce((v,r)=>v+r.weight,0);
   if(sum<95||sum>105)throw Error('Invalid weights '+p.ticker);
  }
  const r=data.returns?.[u];
  if(r&&(r.universe!==u||koreaDay(r.checkedAt)!==today||r.points.length<2||r.products.map(p=>p.ticker).join()!==config.products.map(p=>p.ticker).join()))throw Error('Invalid PC returns');
 }
}
export function importPC(data){
 validatePC(data);
 const read=f=>JSON.parse(readFileSync('state/'+f+'.json','utf8'));
 const files={},history=read('cumulative'),day=data.day;
 const prior=history.find(d=>d.sentDate===day.sentDate);
 files.cumulative=mergeHistory(history,{...day,products:{...prior?.products,...day.products}});
 for(const u of themes){
  const key=u+'-comparison';
  files[key]=data.comparisons[u];
  files[key+'-history']=mergeComparisonHistory(read(key+'-history'),files[key]);
 }
 for(const [key,value] of Object.entries(files))writeFileSync('state/'+key+'.json',key==='cumulative'?JSON.stringify(value):JSON.stringify(value,null,2)+'\n');
}
