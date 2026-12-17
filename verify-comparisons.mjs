import {readFile} from 'node:fs/promises';
import {verifyPublication} from './all-holdings/bio-comparison.mjs';

for(const universe of ['bio','us','kospi','kosdaq']) {
  const snapshot=JSON.parse(await readFile('state/'+universe+'-comparison.json','utf8'));
  if(snapshot.universe!==universe)throw Error('Comparison universe mismatch: '+universe);
  verifyPublication(snapshot);
  console.log('Verified current-day '+universe+' comparison; source '+snapshot.date+'; checked '+snapshot.checkedAt);
}
