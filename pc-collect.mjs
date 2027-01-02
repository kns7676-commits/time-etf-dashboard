import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {themes,validatePC} from './pc-data.mjs';
import {request} from './request.mjs';
import {fetchReturns,fetchLongReturns} from './all-holdings/returns-chart.mjs';

const root=fileURLToPath(new URL('.',import.meta.url)),output=join(root,'output');
mkdirSync(output,{recursive:true});
const dir=mkdtempSync(join(output,'pc-')),state=join(dir,'state');
mkdirSync(state);
const log=msg=>writeFileSync(join(output,'pc-collection.log'),new Date().toISOString()+' '+msg+'\n',{flag:'a'});
const read=f=>JSON.parse(readFileSync(join(state,f+'.json'),'utf8'));
const run=(file,...args)=>execFileSync(process.execPath,['--use-system-ca',join(root,file),...args],{cwd:dir,stdio:'inherit',windowsHide:true});
const pause=()=>new Promise(r=>setTimeout(r,2000));
try{
 log('Started '+dir);
 writeFileSync(join(state,'cumulative.json'),'[]');
 run('refresh.mjs');
 const status=read('official-collection-status');
 if(status.failures.length)throw Error('Missing official products: '+status.failures.map(f=>f.name).join());
 const data={checkedAt:status.checkedAt,day:read('cumulative').at(-1),comparisons:{},returns:{}};
 for(const u of themes){
  run('refresh-bio-comparison.mjs',u);
  data.comparisons[u]=read(u+'-comparison');
  await pause();
 }
 for(const u of themes){
  try{data.returns[u]=await fetchLongReturns(request,u);}
  catch(e){
   if(/HTTP (403|429|5\d\d)/.test(e.message))break;
   try{await pause();data.returns[u]=await fetchReturns(request,u);}catch{break;}
  }
  await pause();
 }
 validatePC(data);
 writeFileSync(join(dir,'pc.json'),JSON.stringify(data));
 if(process.argv.includes('--upload')){
  const remote='https://github.com/kns7676-commits/time-etf-dashboard.git';
  const git=(...args)=>execFileSync('git',args,{cwd:dir,windowsHide:true,encoding:'utf8',env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'}}).trim();
  git('init','-b','pc-data');
  const parent=git('ls-remote',remote,'refs/heads/pc-data');
  if(parent)git('fetch','--depth=1',remote,'refs/heads/pc-data');
  git('add','--','pc.json');
  const commit=git('-c','user.name=ETF dashboard bot','-c','user.email=etf-dashboard@users.noreply.github.com','commit-tree',git('write-tree'),...(parent?['-p','FETCH_HEAD']:[]),'-m','Collect ETF data '+data.day.sentDate);
  git('push',remote,commit+':refs/heads/pc-data');
  log('Uploaded '+commit);
 }
 log('Verified 15 ETFs, 4 comparisons, '+Object.keys(data.returns).length+' returns');
}catch(e){log('Failed: '+e.message.split('\n')[0]);throw e;}
