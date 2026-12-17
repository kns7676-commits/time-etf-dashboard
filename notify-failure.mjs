import {pathToFileURL} from 'node:url';
import {sendTelegramMessage} from './notify.mjs';

export function failureMessage({repository,runId,stage,deployed}) {
  if(!/^[\w.-]+\/[\w.-]+$/.test(repository)||!/^\d+$/.test(runId))throw Error('Invalid workflow run');
  return ['ETF 대시보드 자동 실행 실패',
    '실패 단계: '+stage,
    deployed==='success'?'게시 후 후속 처리 또는 링크 전송에 실패했습니다.':'최신 대시보드 게시가 완료되지 않아 새 링크를 보내지 않았습니다.',
    '자료 수집 단계라면 실행 로그의 HTTP 오류를 확인해야 합니다.',
    'https://github.com/'+repository+'/actions/runs/'+runId].join('\n');
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  Promise.resolve().then(()=>sendTelegramMessage({token:process.env.TELEGRAM_BOT_TOKEN,chatId:process.env.TELEGRAM_CHAT_ID,
    text:failureMessage({repository:process.env.GITHUB_REPOSITORY,runId:process.env.GITHUB_RUN_ID,
      stage:process.env.FAILED_STAGE||'실행 로그 확인',deployed:process.env.DEPLOYMENT_OUTCOME})}))
    .catch(error=>{console.error(error.message);process.exitCode=1;});
}
