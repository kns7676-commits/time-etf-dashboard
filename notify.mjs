import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';

export async function sendDashboardLink({token, chatId, url, note='', fetcher=fetch}) {
  if (!token || !chatId) throw new Error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are required');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error('Dashboard URL must use HTTPS');
  return sendTelegramMessage({token,chatId,text:parsed.href+(note?'\n\n'+note:''),fetcher});
}

export async function sendTelegramMessage({token,chatId,text,fetcher=fetch}) {
  if (!token || !chatId) throw new Error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are required');
  const response = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
    method:'POST', headers:{'content-type':'application/json'}, signal:AbortSignal.timeout(30000),
    body:JSON.stringify({chat_id:chatId, text, link_preview_options:{is_disabled:true}})
  });
  const data = await response.json();
  if (!response.ok || !data.ok) {
    const code = Number(data.error_code || response.status) || 0;
    const hint = code === 401 || code === 404 ? 'Check bot token' : code === 400 ? 'Check chat ID and message parameters' : code === 403 ? 'Bot access to chat denied' : 'Telegram request rejected';
    throw new Error('Telegram link delivery failed: code ' + code + ' (' + hint + ')');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let note='';
  try{
    const r=JSON.parse(await readFile('output/site/recovery-summary.json','utf8'));
    note='미전송 기간 '+r.from+' ~ '+r.to+' 자료 포함\n국내 ETF 날짜별 자료 '+r.recovered+'건 복구 · 미확보 '+r.missing+'건\n복구 내역: https://kns7676-commits.github.io/time-etf-dashboard/recovery/?v='+(process.env.GITHUB_RUN_ID||'latest');
  }catch(e){if(e.code!=='ENOENT')throw e;}
  try{
    const status=JSON.parse(await readFile('output/site/data-status.json','utf8'));
    if(status.notices.length)note+=(note?'\n\n':'')+'일부 자료 미수집 ('+status.notices.length+'개 안내): 확보된 자료부터 업데이트했습니다. 누락 출처와 기준일은 대시보드에 표시했습니다.\n'+status.notices.slice(0,3).join('\n');
  }catch(e){if(e.code!=='ENOENT')throw e;}
  sendDashboardLink({token:process.env.TELEGRAM_BOT_TOKEN, chatId:process.env.TELEGRAM_CHAT_ID,
    note,
    url:process.env.DASHBOARD_URL || 'https://kns7676-commits.github.io/time-etf-dashboard/all-holdings/'})
    .catch(error => {console.error(error.message); process.exitCode=1;});
}
