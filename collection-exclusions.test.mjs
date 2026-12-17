import {test} from 'node:test';
import assert from 'node:assert/strict';
import {excludeFailedHoldings} from './collection-exclusions.mjs';
test('only failed funds are excluded from display; saved observations remain intact',()=>{
 const h=[{sentDate:'2026-12-17',products:{'6':{name:'TIME AI'},'2':{name:'TIME US'},'462900':{name:'KoAct 바이오'}}}];
 const v=excludeFailedHoldings(h,[{name:'TIME 6'},{name:'KoAct 바이오'}]);
 assert.deepEqual(Object.keys(v[0].products),['2']);assert.equal(Object.keys(h[0].products).length,3);
 assert.deepEqual(excludeFailedHoldings(h,[{code:'6'},{code:'2'},{code:'462900'}]),[]);
});
