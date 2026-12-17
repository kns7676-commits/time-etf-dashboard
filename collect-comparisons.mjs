import {spawnSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {COMPARISON_THEMES} from './all-holdings/theme-tabs.mjs';
const status={checkedAt:new Date().toISOString(),comparisons:{}};
for(const universe of COMPARISON_THEMES){
  const result=spawnSync(process.execPath,['--use-system-ca','refresh-bio-comparison.mjs',universe],{encoding:'utf8',timeout:120000});
  if(result.stdout)process.stdout.write(result.stdout);
  if(result.stderr)process.stderr.write(result.stderr);
  const ok=result.status===0;
  status.comparisons[universe]={ok,error:ok?null:result.error?.message||'Collection failed; see run log'};
  if(!ok)console.warn('::warning::'+universe+' comparison unavailable; publishing other collected data with a visible notice.');
}
await writeFile('state/collection-status.json',JSON.stringify(status,null,2)+'\n');
