import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sendDashboardLink} from './notify.mjs';

test('sends exactly the dashboard URL without a preview', async () => {
  let calls=0;
  await sendDashboardLink({token:'test',chatId:'123',url:'https://example.com/all-holdings/',fetcher:async (url, options) => {
    calls++;
    assert.equal(url,'https://api.telegram.org/bottest/sendMessage');
    assert.deepEqual(JSON.parse(options.body),{chat_id:'123',text:'https://example.com/all-holdings/',link_preview_options:{is_disabled:true}});
    return {ok:true,json:async()=>({ok:true})};
  }});
  assert.equal(calls,1);
});
test('rejects missing credentials and Telegram API failures', async () => {
  await assert.rejects(sendDashboardLink({url:'https://example.com'}),/required/);
  await assert.rejects(sendDashboardLink({token:'test',chatId:'123',url:'https://example.com',fetcher:async()=>({ok:true,json:async()=>({ok:false})})}),/failed/);
});
test('delivery includes the recovery and missing-data note in the same message',async()=>{
 await sendDashboardLink({token:'test',chatId:'123',url:'https://example.com/',note:'미전송 기간 자료 포함 · 일부 출처 미수집',fetcher:async(url,options)=>{
  assert.equal(JSON.parse(options.body).text,'https://example.com/\n\n미전송 기간 자료 포함 · 일부 출처 미수집');
  return {ok:true,json:async()=>({ok:true})};
 }});
});
