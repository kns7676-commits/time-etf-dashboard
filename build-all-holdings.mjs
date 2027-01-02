import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {groupedWeightReport} from './all-holdings/grouped-weight-report.mjs';
import {fetchSox,insertSox} from './all-holdings/sox-card.mjs';
import {fetchProductPrices,fetchStockPrice} from './all-holdings/stock-prices.mjs';
import {buildStockModel,stockTrendsPage,priceCandidates,priceCode} from './all-holdings/stock-trends.mjs';
import {securityKey} from './overseas-holdings.mjs';
import {addThemeTabs,themeHistory,bioThemePage,COMPARISON_THEMES} from './all-holdings/theme-tabs.mjs';
import {publicationState,dataBanner,unavailableComparison} from './all-holdings/partial-data.mjs';
import {comparisonConfig} from './all-holdings/comparison-config.mjs';
import {monitoringDates} from './all-holdings/comparison-trends.mjs';
import {priceKey} from './all-holdings/bio-ranking.mjs';
import {fetchReturns,fetchLongReturns} from './all-holdings/returns-chart.mjs';
import {request} from './request.mjs';
import {updatePeriodHoldings} from './all-holdings/period-holdings.mjs';
import {recoveryCoverage,recoveryPage} from './all-holdings/recovery-report.mjs';
import {recoveredHistoryView} from './recovered-history.mjs';
import {readCollectionStatus,excludeFailedHoldings} from './collection-exclusions.mjs';
let recoveryArchive=[];try{recoveryArchive=JSON.parse(await readFile('state/recovered-holdings.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
const history=recoveredHistoryView(JSON.parse(await readFile('state/cumulative.json','utf8')),recoveryArchive);
const comparisons={};
const collectionStatus=await readCollectionStatus('collection-status.json');
const officialStatus=await readCollectionStatus('official-collection-status.json');
const overseasStatus=await readCollectionStatus('overseas-collection-status.json');
const partial=process.env.ALLOW_PARTIAL_DATA==='1',version=new Date().toISOString(),notices=[];
let recoveryLink='';
try{
 const range=JSON.parse(await readFile('state/recovery-status.json','utf8')),rows=recoveryCoverage(history,range);
 let overseas={};try{overseas=JSON.parse(await readFile('state/overseas-holdings.json','utf8'));}catch{}
 await mkdir('output/site/recovery',{recursive:true});
 await writeFile('output/site/recovery/index.html',recoveryPage(rows,range,overseas));
 await writeFile('output/site/recovery-summary.json',JSON.stringify({...range,recovered:rows.reduce((s,r)=>s+r.recovered,0),missing:rows.reduce((s,r)=>s+r.missing.length,0)},null,2)+'\n');
 recoveryLink='<p class="data-recovery"><a href="/time-etf-dashboard/recovery/?v='+encodeURIComponent(version)+'">미전송 기간 '+range.from+' ~ '+range.to+' · 복구 내역 및 누락 날짜 보기</a></p>';
}catch(e){if(e.code!=='ENOENT')throw e;}
for(const universe of COMPARISON_THEMES){
 let snapshot,list=[];
 try{snapshot=JSON.parse(await readFile('state/'+universe+'-comparison.json','utf8'));}catch(e){if(!partial)throw e;}
 const result=publicationState(snapshot,{partial,failed:collectionStatus.comparisons?.[universe]?.ok===false});
 try{list=JSON.parse(await readFile('state/'+universe+'-comparison-history.json','utf8'));}catch(e){if(!partial)throw e;}
 comparisons[universe]={...result,history:list};
 if(result.notice)notices.push(comparisonConfig(universe).label+': '+result.notice);
}
try{
 const status=JSON.parse(await readFile('state/collection-status.json','utf8'));
 for(const [universe,s] of Object.entries(status.comparisons||{}))if(!s.ok)notices.push(comparisonConfig(universe).label+': 이번 자동 수집 실패 · 비교표 제외');
}catch(e){if(e.code!=='ENOENT')console.warn('::warning::Comparison collection status: '+e.message);}
let data;try{data=await fetchSox();}catch(e){if(!partial)throw e;notices.push('SOX 지수 미수집');console.warn('::warning::'+e.message);}
const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10),latestProducts=new Map();
for(const day of history)for(const [code,p] of Object.entries(day.products))if(!latestProducts.has(code)||latestProducts.get(code).date<p.date)latestProducts.set(code,p);
for(const p of latestProducts.values())if(Date.parse(today)-Date.parse(p.date)>4*86400000)notices.push(p.name+': 최신 자료 없음 · 마지막 기준일 '+p.date);
try{
 const status=JSON.parse(await readFile('state/official-collection-status.json','utf8'));
 for(const s of status.failures||[])notices.push(s.name+': 이번 공식자료 수집 실패 · 확보된 다른 자료부터 제공');
}catch(e){if(e.code!=='ENOENT')console.warn('::warning::Official collection status: '+e.message);}
try{
 const overseas=JSON.parse(await readFile('state/overseas-holdings.json','utf8'));
 for(const [id,e] of Object.entries(overseas.etfs||{})){
  const last=Object.keys(e.snapshots||{}).sort().at(-1),limit=['VGT','VUG'].includes(id)?45:4;
  if(!last||Date.parse(today)-Date.parse(last)>limit*86400000)notices.push(id+': 최신 해외 보유자료 없음 · 마지막 기준일 '+(last||'없음'));
 }
 const status=JSON.parse(await readFile('state/overseas-collection-status.json','utf8'));
 for(const s of status.summary||[])if(s.failed)notices.push(s.id+': 이번 수집 실패 · 해당 ETF 제외');
}catch(e){if(e.code!=='ENOENT')console.warn('::warning::Overseas status: '+e.message);}
// Stock prices for every ETF chart: all AI products plus each comparison product with full-holdings history.
// A price line needs at least two holdings source dates; newer products join automatically as history grows.
const sourceDays=code=>new Set(history.filter(d=>d.products[code]).map(d=>d.products[code].date)).size;
const priceProducts=[...new Set([...Object.keys(history.at(-1).products),...COMPARISON_THEMES.flatMap(u=>comparisonConfig(u).products.map(p=>p.historyId).filter(Boolean))])].filter(code=>sourceDays(code)>1);
const prices=await fetchProductPrices(history,priceProducts);
// Comparison stock charts also need prices for TOP10 stocks that no full-holdings ETF holds (e.g. KoAct-only names).
// Only unambiguous codes are requested: six-digit Korean codes, and plain US tickers in overseas universes.
const known=new Set(Object.values(prices).flatMap(list=>Object.entries(list).filter(([,v])=>v?.points).map(([code])=>priceKey(code)))),extra=new Map();
for(const universe of COMPARISON_THEMES){
 const {history:list}=comparisons[universe];if(monitoringDates(list,history).length<2)continue;
 for(const s of list)for(const p of s.products)for(const r of p.rows){const key=priceKey(r.code);if(known.has(key)||extra.has(key))continue;const yahoo=/^\d{6}$/.test(r.code)?r.code:comparisonConfig(universe).market==='해외주식'&&/^[A-Z]{1,5}(\.[A-Z])?$/.test(r.code)?r.code+' US EQUITY':null;if(yahoo)extra.set(key,yahoo);}
}
if(extra.size){const from=history.map(d=>d.sentDate).sort()[0];Object.assign(prices,await fetchProductPrices([{sentDate:from,products:{comparison:{date:from,rows:[...extra.values()].map(code=>({code}))}}}],['comparison']));}
// FunETF cumulative return series, shown under the comparison table. A failure only omits the section.
const returns=process.env.PC_DATA_FILE?JSON.parse(await readFile(process.env.PC_DATA_FILE,'utf8')).returns||{}:{};
const RETURN_THEMES=COMPARISON_THEMES.filter(u=>!returns[u]);
// Per-ETF 10-year weekly + 1-year daily series for the 1/3/5/10-year and date-range selector; the older 12-month
// combined series is the fallback.
for(const universe of RETURN_THEMES){try{returns[universe]=await fetchLongReturns(request,universe);}catch(e){console.warn('::warning::Long return series failed for '+universe+': '+e.message);try{returns[universe]=await fetchReturns(request,universe);}catch(e2){notices.push(comparisonConfig(universe).label+' 수익률 자료 미수집');console.warn('::warning::Return chart skipped for '+universe+': '+e2.message);}}}
// ETF별 구성종목 TOP10 기간 비교 (FunETF dated holdings, cached). A failure only omits the affected ETF or period.
let periods=null;
try{let cache={};try{cache=JSON.parse(await readFile('state/period-holdings.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 const available=COMPARISON_THEMES.filter(u=>comparisons[u].snapshot);
 periods=await updatePeriodHoldings(request,cache,{universes:available,latest:Object.fromEntries(available.map(u=>[u,comparisons[u].snapshot.date]))});
 await writeFile('state/period-holdings.json',JSON.stringify(periods)+'\n');
}catch(e){console.warn('::warning::Period holdings skipped: '+e.message);}
const displayHistory=excludeFailedHoldings(history,officialStatus.failures),scoped=themeHistory(displayHistory,'ai');
const aiPage=scoped.length?groupedWeightReport(scoped,{prices}).html:unavailableComparison('AI','정상 갱신된 AI 항목이 없습니다. 다른 탭을 확인해 주세요.');
for(const theme of ['all','ai',...COMPARISON_THEMES]){
 const isComparison=COMPARISON_THEMES.includes(theme),snapshot=comparisons[isComparison?theme:'bio'].snapshot;
 let html=isComparison?(snapshot?bioThemePage(snapshot,comparisons[theme].history,{holdingsHistory:displayHistory,prices,returns:returns[theme]??null,periods}):unavailableComparison(comparisonConfig(theme).label,comparisons[theme].notice)):aiPage;
 if(!isComparison&&data)html=insertSox(html,data);
 html=addThemeTabs(html,theme,isComparison?{}:scoped.at(-1)?.products||{},version);
 html=html.replace('<main>','<main>'+dataBanner(notices)+recoveryLink);
 const path='output/site/all-holdings'+(theme==='all'?'':'/'+theme);
 await mkdir(path,{recursive:true});
 await writeFile(path+'/index.html',html);
 console.log(isComparison?'Theme '+theme+': '+(snapshot?'FunETF comparison through '+snapshot.date:'comparison unavailable'):'Theme '+theme+': '+Object.keys(scoped.at(-1)?.products||{}).length+' ETFs');
}
// 종목별 ETF 추이 (overseas ETF holdings + domestic weights). Any failure only degrades this tab to a notice page.
{
 const path='output/site/all-holdings/stocks';await mkdir(path,{recursive:true});
 let html;
 try{
  let overseas=null;try{overseas=JSON.parse(await readFile('state/overseas-holdings.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  let observations=null;try{observations=JSON.parse(await readFile('state/overseas-observations.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  if(overseas)for(const s of overseasStatus.summary||[])if(s.failed)delete overseas.etfs[s.id];
  const model=overseas&&buildStockModel(overseas,displayHistory,{observations}),stockPrices={};
  if(model){
   for(const list of Object.values(prices))for(const [code,v] of Object.entries(list)){const k=securityKey(code);if(k&&v?.points&&model.stocks[k]&&!stockPrices[k])stockPrices[k]=v;}
   const keys=priceCandidates(model).filter(k=>!stockPrices[k]&&priceCode(k));let next=0;
   await Promise.all(Array.from({length:4},async()=>{while(next<keys.length){const k=keys[next++];stockPrices[k]=await fetchStockPrice(priceCode(k),model.from);}}));
  }
  html=stockTrendsPage(model,{prices:stockPrices,version});
  console.log(model?`Theme stocks: ${Object.keys(model.stocks).length} stocks across ${model.etfs.length} ETFs through ${model.latest}, ${Object.values(stockPrices).filter(v=>v?.points).length} price lines`:'Theme stocks: no overseas holdings yet');
 }catch(e){console.warn('::warning::Stock trends page degraded: '+e.message);html=stockTrendsPage(null,{version});}
 await writeFile(path+'/index.html',html.replace('<main>','<main>'+dataBanner(notices)+recoveryLink));
}
await writeFile('output/site/data-status.json',JSON.stringify({builtAt:version,notices},null,2)+'\n');
if(data)console.log('SOX '+data.price+' at '+new Date(data.time*1000).toISOString());
for(const [code,list] of Object.entries(prices)){const v=Object.values(list);console.log(`Prices for product ${code}: ${v.filter(x=>x.points).length} charts, ${v.filter(x=>x.skip).length} not applicable, ${v.filter(x=>x.error).length} failed`);}
