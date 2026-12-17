import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recoveryCoverage,recoveryPage} from './recovery-report.mjs';
test('recovery report counts unique source dates and explicitly lists unavailable dates',()=>{
 const history=[{products:{'6':{date:'2026-11-24',recoveredAt:'now'}}},{products:{'6':{date:'2026-11-24'}}}];
 const range={from:'2026-11-24',to:'2026-11-25'},rows=recoveryCoverage(history,range),row=rows.find(r=>r.code==='6');
 assert.equal(row.available,1);assert.equal(row.recovered,1);assert.deepEqual(row.missing,['2026-11-25']);
 const page=recoveryPage(rows,range);assert.ok(page.includes('2026-11-25'));assert.ok(page.includes('복원하지 않았습니다'));
});
