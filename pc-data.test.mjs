import test from 'node:test';
import assert from 'node:assert/strict';
import {themes,validatePC} from './pc-data.mjs';
import {comparisonConfig} from './all-holdings/comparison-config.mjs';

const now='2027-01-01T20:37:00Z';
function sample(){
 const data={checkedAt:now,day:{sentDate:'2027-01-02',products:{}},comparisons:{}};
 for(const universe of themes){
  const {source,products}=comparisonConfig(universe);
  const rows=Array.from({length:10},(_,i)=>({code:'10000'+i,name:'Test '+i,weight:10}));
  for(const p of products)data.day.products[p.historyId]={name:p.name,date:'2026-12-30',rows};
  data.comparisons[universe]={universe,source,checkedAt:now,date:'2026-12-30',products:products.map(p=>({...p,count:10,rows,top10Total:100}))};
 }
 return data;
}
test('PC collection uses Korean dates and permits an independent cloud return fetch',()=>{
 validatePC(sample(),now);
 assert.throws(()=>validatePC(sample(),'2027-01-02T15:00:00Z'));
});
test('absent, incomplete, stale and wrong-product PC files trigger cloud collection',()=>{
 const data=sample();
 assert.throws(()=>validatePC(undefined,now));
 for(const change of [d=>delete d.day.products['6'],d=>delete d.comparisons.us,d=>d.day.products['6'].date='2026-12-01',d=>d.comparisons.bio.checkedAt='2026-12-31T20:37:00Z',d=>d.day.products['6'].name='wrong']){
  const invalid=structuredClone(data);
  change(invalid);
  assert.throws(()=>validatePC(invalid,now));
 }
});
