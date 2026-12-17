import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicationState,dataBanner,unavailableComparison} from './partial-data.mjs';
test('partial publication excludes outdated comparisons without changing saved data',()=>{
 const s=JSON.parse(readFileSync(new URL('../state/bio-comparison.json',import.meta.url)));
 const now=new Date(Date.parse(s.checkedAt)+10*86400000).toISOString();
 assert.throws(()=>publicationState(s,{now}));
 const result=publicationState(s,{now,partial:true});
 assert.equal(result.snapshot,null);assert.match(result.notice,/제외/);
 assert.ok(s.checkedAt);
 assert.equal(publicationState(s,{partial:true,failed:true,now:s.checkedAt}).snapshot,null);
});
test('missing and invalid sources degrade only that comparison and escape the notice',()=>{
 for(const snapshot of [undefined,{universe:'bio',date:'bad'}])assert.equal(publicationState(snapshot,{partial:true}).snapshot,null);
 assert.match(unavailableComparison('바이오','<bad>'),/id="bio-comparison-title"/);
 assert.ok(!dataBanner(['<script>']).includes('<script>'));
 assert.equal(dataBanner([]),'');
});
