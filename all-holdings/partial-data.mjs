import {verifyPublication} from './bio-comparison.mjs';
export const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function publicationState(snapshot,{partial=false,failed=false,now=new Date().toISOString()}={}){
  try{if(failed)throw Error('Comparison collection failed');return {snapshot:verifyPublication(snapshot,now),notice:null};}
  catch(e){
    if(!partial)throw e;
    return {snapshot:null,notice:'수집 오류 또는 최신 확인 누락으로 이번 업데이트에서 제외했습니다. 정상 갱신된 다른 항목을 제공합니다.'};
  }
}
export function dataBanner(notices){
  if(!notices.length)return '';
  return '<aside role="status" class="data-status" style="margin:16px 0;padding:16px;border:1px solid #d8b463;background:#fff8e6;color:#513e18"><strong>자료 수집 상태 · 일부 항목 제외</strong><ul>'+notices.map(n=>'<li>'+escapeHtml(n)+'</li>').join('')+'</ul><p>오류 항목은 제외하고 정상 갱신된 자료만 게시했습니다. 과거 원본 기록은 보존합니다.</p></aside>';
}
export function unavailableComparison(label,notice){
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(label)+' ETF 자료 상태</title><main><h1>전체 종목의 날짜별 비중 변화</h1><section><h2 id="bio-comparison-title">'+escapeHtml(label)+' 비교자료 미수집</h2><p>'+escapeHtml(notice)+'</p></section></main></html>';
}
