import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recoverHistory,recoveryDays,alignRecoveryCodes,alignRecoveryDays} from './backfill-missed.mjs';
test('recovery preserves existing observations, stores real dates and leaves unavailable products missing',async()=>{
 const original={name:'original',date:'2026-11-24',rows:[{code:'A',weight:1}]};
 const history=[{sentDate:'2026-11-24',products:{'6':original}}];
 let saves=0;
 const result=await recoverHistory(history,{from:'2026-11-24',to:'2026-11-25',now:'2026-12-17T01:00:00Z',save:async()=>{saves++;},collect:async(date,missing)=>{
  if(date==='2026-11-24')assert.ok(!missing.some(p=>p.code==='6'));
  return {'2':{name:'recovered',date,rows:[{code:'B',weight:1}]},'11':{date:'2026-01-01',rows:[]}};
 }});
 assert.equal(result.added,2);assert.equal(saves,2);assert.equal(history[0].products['6'],original);
 assert.equal(history[1].products['2'].recoveredAt,'2026-12-17T01:00:00Z');
 assert.equal(history[1].sentDate,'2026-11-25');
 assert.ok(!history[1].products['11']);assert.ok(!history[1].products['462900']);
});
test('recovery timeline uses the next morning and preserves original observations',()=>{
 const original={date:'2026-11-20',rows:[]},recovered={date:'2026-11-24',rows:[],recoveredAt:'today'};
 const h=alignRecoveryDays([{sentDate:'2026-11-23',products:{'6':original}},{sentDate:'2026-11-24',products:{'6':recovered}}]);
 assert.equal(h[0].products['6'],original);assert.equal(h[1].sentDate,'2026-11-25');
 assert.equal(h[1].products['6'],recovered);
});
test('recovery skips weekends without inventing observations',()=>{
 assert.deepEqual(recoveryDays('2026-11-27','2026-11-30'),['2026-11-27','2026-11-30']);
 assert.throws(()=>recoveryDays('2026-12-01','2026-11-01'),/Invalid/);
});
test('recovered ticker aliases retain observed ETF codes and preserve the source code',()=>{
 const h=[{products:{'6':{rows:[{code:'NVDA US EQUITY'}]}}},{products:{'6':{recoveredAt:'today',rows:[{code:'NVDA'}]}}}];
 alignRecoveryCodes(h);assert.equal(h[1].products['6'].rows[0].code,'NVDA US EQUITY');
 assert.equal(h[1].products['6'].rows[0].sourceCode,'NVDA');
});
