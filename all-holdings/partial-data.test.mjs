import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicationState,dataBanner,unavailableComparison} from './partial-data.mjs';
test('partial publication keeps previous data explicitly dated without relabelling it current',()=>{
 const s=JSON.parse(readFileSync(new URL('../state/bio-comparison.json',import.meta.url)));
 const now=new Date(Date.parse(s.checkedAt)+10*86400000).toISOString();
 assert.throws(()=>publicationState(s,{now}));
 const result=publicationState(s,{now,partial:true});
 assert.equal(result.snapshot,s);assert.match(result.notice,/이전 자료/);assert.ok(result.notice.includes(s.date));
 assert.equal(s.checkedAt,result.snapshot.checkedAt);
});
test('missing and invalid sources degrade only that comparison and escape the notice',()=>{
 for(const snapshot of [undefined,{universe:'bio',date:'bad'}])assert.equal(publicationState(snapshot,{partial:true}).snapshot,null);
 assert.match(unavailableComparison('바이오','<bad>'),/id="bio-comparison-title"/);
 assert.ok(!dataBanner(['<script>']).includes('<script>'));
 assert.equal(dataBanner([]),'');
});
