import {validateComparison,verifyPublication} from './bio-comparison.mjs';
export const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function publicationState(snapshot,{partial=false,now=new Date().toISOString()}={}){
  try{return {snapshot:verifyPublication(snapshot,now),notice:null};}
  catch(e){
    if(!partial)throw e;
    try{validateComparison(snapshot);return {snapshot,notice:'최신 비교자료 미수집 · 아래 표는 이전 자료입니다. 기준일 '+snapshot.date+' · 마지막 확인 '+snapshot.checkedAt};}
    catch{return {snapshot:null,notice:'비교자료를 확보하지 못했습니다. 다른 ETF의 확보된 자료와 기존 이력은 계속 제공합니다.'};}
  }
}
export function dataBanner(notices){
  if(!notices.length)return '';
  return '<aside role="status" class="data-status" style="margin:16px 0;padding:16px;border:1px solid #d8b463;background:#fff8e6;color:#513e18"><strong>자료 수집 상태 · 일부 자료 누락</strong><ul>'+notices.map(n=>'<li>'+escapeHtml(n)+'</li>').join('')+'</ul><p>확보된 자료부터 게시했습니다. 누락된 날짜의 값은 만들지 않았으며, 이전 자료의 기준일은 그대로 표시합니다.</p></aside>';
}
export function unavailableComparison(label,notice){
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(label)+' ETF 자료 상태</title><main><h1>전체 종목의 날짜별 비중 변화</h1><section><h2 id="bio-comparison-title">'+escapeHtml(label)+' 비교자료 미수집</h2><p>'+escapeHtml(notice)+'</p></section></main></html>';
}
