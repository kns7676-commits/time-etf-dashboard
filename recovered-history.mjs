import {alignRecoveryCodes} from './backfill-missed.mjs';
// Raw observations remain untouched. Dated recovered files use their source date in the display model.
export function recoveredHistoryView(history,archive=[]){
 const days=new Map();
 const recovered=[...archive];
 for(const day of history){
  const products={};
  for(const [code,p] of Object.entries(day.products))if(p.recoveredAt)recovered.push({code,...p});else products[code]=p;
  if(Object.keys(products).length)days.set(day.sentDate,{...day,products});
 }
 for(const p of recovered){
  const day=days.get(p.date)||{sentDate:p.date,products:{},recoveredAt:p.recoveredAt};
  if(!day.products[p.code]||day.products[p.code].date!==p.date)day.products[p.code]=Object.fromEntries(Object.entries(structuredClone(p)).filter(([k])=>k!=='code'));
  days.set(p.date,day);
 }
 return alignRecoveryCodes([...days.values()].sort((a,b)=>a.sentDate.localeCompare(b.sentDate)));
}
