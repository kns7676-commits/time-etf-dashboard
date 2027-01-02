import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchTime} from './time-holdings.mjs';
import {fetchKoactHoldings,fetchBioHoldings} from './bio-holdings.mjs';
const row='<tr><td>A</td><td>stock</td><td>1</td><td>1</td><td>20</td></tr>';
const page=(date,body)=>'<div class="prdName">TIME test</div><div id="constituentItems"><input id="pdfDate" value="'+date+'"><tbody>'+body+'</tbody>';
test('TIME checks the previous date only for an empty table and retains its actual date',async()=>{
 const result=await fetchTime(async url=>url.endsWith('&pdfDate=2026-12-30')?page('2026-12-30',row.repeat(5)):page('2026-12-31',' '),'6','2027-01-02',async()=>{});
 assert.equal(result.date,'2026-12-30');
 assert.equal(result.rows.length,5);
});
test('TIME rejects stale, partial and mismatched responses',async()=>{
 for(const body of [page('2026-12-20',row.repeat(5)),page('2026-12-31',row),page('2026-12-31','')]){
  await assert.rejects(fetchTime(async()=>body,'6','2027-01-02',async()=>{}));
 }
});
test('KoAct stops all further requests after access denial',async()=>{
 let calls=0;
 await fetchKoactHoldings(async()=>{calls++;throw Error('HTTP 403');},'2027-01-02',{onFailure:()=>{},pause:async()=>{}});
 assert.equal(calls,1);
});
test('TIGER uses the published data attribute instead of the query form date',async()=>{
 const products=await fetchBioHoldings(async url=>{
  if(url.includes('samsungfund'))throw Error('HTTP 403');
  if(url.includes('pdf.ajax'))return '<input value="2027.01.02"><a data-prf-prd="Week01" data-fix-date="20261231">';
  assert.match(url,/fixDate=2026.12.31/);
  return Array.from({length:5},(_,i)=>row.replace('<tr>','<tr data-tot-cnt="5">').replace('>A<','>'+i+'<')).join('');
 },'2027-01-02',{onFailure:p=>assert.equal(p.provider,'KODEX')});
 assert.equal(products['364970'].date,'2026-12-31');
});
