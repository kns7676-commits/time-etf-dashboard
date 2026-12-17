import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recoveredHistoryView} from './recovered-history.mjs';
test('dated archive fills the prior source day while preserving the newer real observation',()=>{
 const original={date:'2026-12-17',rows:[{code:'NVDA US EQUITY',weight:5}]};
 const history=[{sentDate:'2026-12-17',products:{'6':original}}];
 const archive=[{code:'6',date:'2026-12-16',rows:[{code:'NVDA',weight:4}],recoveredAt:'now'}];
 const view=recoveredHistoryView(history,archive);
 assert.equal(history.length,1);assert.equal(view.length,2);assert.equal(view[1].products['6'],original);
 assert.equal(view[0].products['6'].rows[0].code,'NVDA US EQUITY');
 assert.equal(view[0].products['6'].date,'2026-12-16');
});
