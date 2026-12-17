import {RECOVERY_PRODUCTS,recoveryDays} from '../backfill-missed.mjs';
import {escapeHtml} from './partial-data.mjs';
export function recoveryCoverage(history,{from,to}){
 const days=recoveryDays(from,to);
 return RECOVERY_PRODUCTS.map(p=>{
  const observed=new Set(),recovered=new Set();
  for(const d of history){const s=d.products[p.code];if(s&&days.includes(s.date)){observed.add(s.date);if(s.recoveredAt)recovered.add(s.date);}}
  return {name:p.name,code:p.code,available:observed.size,recovered:recovered.size,expected:days.length,missing:days.filter(d=>!observed.has(d))};
 });
}
export function recoveryPage(rows,{from,to},overseas={}){
 const e=escapeHtml;
 return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>미전송 기간 자료 복구 내역</title><style>body{font:15px/1.7 system-ui,sans-serif;margin:24px;color:#20314a}table{border-collapse:collapse}th,td{padding:8px;border:1px solid #ccd8e7;text-align:left}.scroll{overflow:auto}</style><main><h1>미전송 기간 자료 복구 내역</h1><p>'+e(from)+' ~ '+e(to)+' · 실제 조회된 자료만 포함합니다. 과거의 수신 여부를 뜻하지 않습니다.</p><p>국내 ETF 그래프의 해당 날짜에 복구한 보유 비중을 반영했습니다. 당시 수집하지 못한 날짜는 이번에 날짜별 원본으로 복구했으며, 새 관측으로 꾸미거나 추정값을 채우지 않았습니다. FunETF 날짜별 PDF의 평가금액 비중은 운용사 공시 비중과 소폭 다를 수 있습니다.</p><div class="scroll"><table><thead><tr><th>ETF</th><th>확보 일수 / 평일 수</th><th>이번 복구 일수</th><th>미확보 날짜</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+e(r.name)+'</td><td>'+r.available+' / '+r.expected+'</td><td>'+r.recovered+'</td><td>'+e(r.missing.join(', ')||'없음')+'</td></tr>').join('')+'</tbody></table></div><h2>해외 ETF</h2><p>날짜별 공식 파일이 제공되는 Global X는 해당 기간을 보완했습니다. 나머지 해외 ETF는 저장된 실제 관측과 이번 최신 자료를 제공합니다. 과거 원본이 제공되지 않는 날짜는 복원하지 않았습니다. VGT·VUG는 월간/분기 자료입니다.</p><ul>'+Object.entries(overseas.etfs||{}).map(([id,v])=>{const dates=Object.keys(v.snapshots||{}).filter(d=>d>=from&&d<=to).sort();return '<li>'+e(id)+': 기간 내 '+dates.length+'개 자료일'+(dates.length?' ('+dates[0]+' ~ '+dates.at(-1)+')':' · 과거 자료 미확보')+'</li>';}).join('')+'</ul><p><a href="../all-holdings/">대시보드 · 복구 기간 그래프 보기</a></p></main></html>';
}
