import {readFile} from 'node:fs/promises';
import {publicationState} from './all-holdings/partial-data.mjs';

for(const universe of ['bio','us','kospi','kosdaq']) {
  let snapshot;try{snapshot=JSON.parse(await readFile('state/'+universe+'-comparison.json','utf8'));}catch(e){if(process.env.ALLOW_PARTIAL_DATA!=='1')throw e;}
  if(!snapshot&&process.env.ALLOW_PARTIAL_DATA==='1'){console.warn('::warning::Missing '+universe+' comparison; partial publication.');continue;}
  if(snapshot.universe!==universe)throw Error('Comparison universe mismatch: '+universe);
  const result=publicationState(snapshot,{partial:process.env.ALLOW_PARTIAL_DATA==='1'});
  if(result.notice){console.warn('::warning::'+universe+': '+result.notice);continue;}
  console.log('Verified current-day '+universe+' comparison; source '+snapshot.date+'; checked '+snapshot.checkedAt);
}
