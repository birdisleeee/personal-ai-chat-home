// Optional browser regression. Use a locally installed Playwright and Chromium.
import { createRequire } from 'node:module';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { createChatServer } from '../frontend/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({channel:process.env.CHAT_TEST_BROWSER || undefined});
async function check(name, mode, test) {
  const calls = [];
  const server = createChatServer({ request: async (url, options) => {
    calls.push({url, ...JSON.parse(options.body)});
    if (url.endsWith('/async')) return new Response(null,{status:202});
    if (mode==='api') return Response.json({choices:[{message:{content:'同步回复'}}]});
    return Response.json({reply:url.endsWith('/second')?'新服务回复':'初始回复'});
  }});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const page = await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (['error','warning'].includes(m.type())) errors.push(m.text());});
  let rev;
  async function rpc(op,data={}) {
    const r=await fetch(base+'/rpc',{method:'POST',headers:{
      Origin:base,'Content-Type':'application/json','X-Chat-Home':'1'
    },body:JSON.stringify({op,rev,...data})});
    assert.equal(r.status,200);
    return r.json();
  }
  async function configure(endpoint) {
    await rpc('configure',{mode,url:base+endpoint,model:'demo'});
    rev=(await rpc('settings')).rev;
  }
  async function push(eventId,reply,clientInputId) {
    const {token}=await rpc('token');
    const r=await fetch(base+'/hooks/message',{method:'POST',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({conversationId:calls[0].conversationId,eventId,reply,clientInputId})});
    assert.equal(r.status,200);
  }
  const send=async text=>{
    await page.fill('#input',text);
    await page.click('#send');
    await page.click('#send[aria-label="确认发送"]:enabled');
  };
  const visible=text=>page.locator('#messages').getByText(text,{exact:true}).waitFor();
  const settled=()=>page.waitForFunction(()=>document.querySelector('#notice').hidden);
  // Real server response, truncated before reaching the page.
  async function loseResponse(...ops) {
    await page.route('**/rpc',async route=>{
      if (route.request().postDataJSON().op!==ops[0]) return route.continue();
      ops.shift();
      const response=await route.fetch();
      assert.ok(response.ok());
      await route.fulfill({status:200,contentType:'application/json',body:'{'});
    });
    return ()=>assert.deepEqual(ops,[]);
  }
  try {
    rev=(await rpc('settings')).rev;
    await configure(name==='late'?'/async':'/first');
    await page.goto(base);
    await page.waitForSelector('#home:not([inert]) #input');
    assert.equal(await page.title(),'Chat Home');
    assert.equal(page.url(),base+'/');
    await test({page,calls,rpc,send,visible,settled,push,base,configure,loseResponse});
    assert.equal(await page.locator('vite-error-overlay,nextjs-portal').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS',name);
  } finally {
    await page.close();
    server.close();
    server.closeAllConnections();
    await once(server,'close');
  }
}
try {
  await check('source isolation','webhook',async ({page,calls,send,visible,settled,push,configure,base})=>{
    await send('旧问题');await visible('初始回复');await settled();
    await page.goto('about:blank');
    await push('previous','旧服务的待收消息');
    await configure('/second');
    await page.goto(base);await visible('旧服务的待收消息');
    await send('新问题');await visible('新服务回复');
    assert.deepEqual(calls[1].history,[{role:'user',content:'新问题'}]);
  });
  await check('receipt','api',async ({page,calls,send,visible,settled,loseResponse})=>{
    const verify=await loseResponse('chat','ack');
    await send('确认丢失');await visible('同步回复');await settled();
    await page.reload();await visible('同步回复');await settled();
    verify();
    assert.equal(calls.length,1);
    assert.equal(await page.locator('#messages .bubble').count(),2);
  });
  await check('late','webhook',async ({page,calls,send,visible,settled,push,loseResponse})=>{
    const verify=await loseResponse('chat','receipt');
    await send('异步问题');
    await page.getByText(/回复未确认/).waitFor();
    await push('one','迟到回复',calls[0].clientInputId);
    await visible('迟到回复');await settled();verify();
    assert.equal(calls.length,1);
  });
  await check('long text and backlog','webhook',async ({page,send,visible,settled,push,base})=>{
    await send('测试');await visible('初始回复');await settled();
    await page.goto('about:blank');
    const long=Array.from({length:129},(_,i)=>'段落 '+i).join('\n\n');
    await push('long',long);
    const batch=Array.from({length:104},(_,i)=>'留言 '+i);
    for(const [i,text] of batch.entries()) await push('event-'+i,text);
    await page.goto(base);await visible(batch.at(-1));
    assert.deepEqual((await page.locator('#messages .bubble').allTextContents()).slice(2),[long,...batch]);
  });
} finally {
  await browser.close();
}
