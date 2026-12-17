import {test} from 'node:test';
import assert from 'node:assert/strict';
import {failureMessage} from './notify-failure.mjs';
import {sendTelegramMessage} from './notify.mjs';

test('failure alert identifies failed collection and does not claim publication',async()=>{
  const text=failureMessage({repository:'owner/repo',runId:'123',stage:'FunETF 바이오 비교 수집'});
  assert.match(text,/FunETF 바이오 비교 수집/);
  assert.match(text,/게시가 완료되지 않아/);
  assert.match(text,/https:\/\/github.com\/owner\/repo\/actions\/runs\/123/);
  await sendTelegramMessage({token:'test',chatId:'123',text,fetcher:async(url,options)=>{
    assert.equal(JSON.parse(options.body).text,text);
    return {ok:true,json:async()=>({ok:true})};
  }});
});
test('failure after deployment uses an accurate message',()=>{
  assert.match(failureMessage({repository:'owner/repo',runId:'123',stage:'전송',deployed:'success'}),/게시 후/);
  assert.throws(()=>failureMessage({repository:'bad',runId:'123'}),/Invalid/);
});
test('failure alerts propagate Telegram rejection without disclosing token',async()=>{
  await assert.rejects(sendTelegramMessage({token:'secret',chatId:'123',text:'failure',fetcher:async()=>({ok:false,status:403,json:async()=>({ok:false,error_code:403})})}),error=>{
    assert.match(error.message,/403/);
    assert.ok(!error.message.includes('secret'));
    return true;
  });
});
