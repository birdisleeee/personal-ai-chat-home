// Run with Playwright and Chrome or Chromium. No physical microphone or provider required.
import {createRequire} from 'node:module';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {createChatServer} from '../frontend/serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.env.CHAT_TEST_BROWSER || undefined,
  args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const audio=[],chat=[],errors=[];
let next='转写结果',resume;
const server=createChatServer({request:async(url,options)=>{
  if(options.body instanceof FormData) {
    const file=options.body.get('file');
    audio.push({url,size:file.size,type:file.type,model:options.body.get('model')});
    if (next==='delay') await new Promise(r=>{resume=r;});
    return Response.json({text:next});
  }
  chat.push(JSON.parse(options.body));
  return Response.json({choices:[{message:{content:'收到文字'}}]});
}});
try {
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const rpc=async body=>(await fetch(base+'/rpc',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Chat-Home':'1'},
    body:JSON.stringify(body)})).json();
  const {rev}=await rpc({op:'settings'});
  await rpc({op:'configure',mode:'api',url:base+'/chat',model:'demo',rev});
  assert.equal((await rpc({op:'settings'})).mode,'api');
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6000);
  const named=text=>p.getByText(text,{exact:true});
  const shot=async name=>{
    if(process.env.CHAT_TEST_SHOTS) await p.screenshot({path:process.env.CHAT_TEST_SHOTS+'/'+name+'.png'});
  };
  const session=await p.context().newCDPSession(p);
  const center=async selector=>{
    const rect=await p.locator(selector).boundingBox();
    return {x:rect.x+rect.width/2,y:rect.y+rect.height/2};
  };
  const touch=(type,point)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  const start=async()=>{
    await touch('touchStart',await center('#talk'));
    await p.waitForFunction(()=>document.querySelector('#voice-tip').textContent.startsWith('向左') &&
      !document.querySelector('#voice-layer').hidden);
  };
  async function hold(zone='voice',capture='') {
    await start();
    if(zone!=='voice') await touch('touchMove',await center('#voice-'+zone));
    await p.waitForSelector('#voice-layer[data-zone="'+zone+'"]');
    await p.waitForTimeout(1050);
    if(capture) await shot(capture);
    await touch('touchEnd');
    await p.waitForSelector('#voice-layer',{state:'hidden'});
    assert.equal(await p.locator('dialog[open]').count(),0);
  }
  await p.goto(base);
  await p.fill('#input','保留草稿');
  await p.click('#record');
  await start();await touch('touchEnd');
  await p.waitForSelector('#toast');
  assert.match(await p.textContent('#toast'),/太短/);
  await start();await touch('touchCancel');
  await p.waitForSelector('#voice-layer',{state:'hidden'});
  await hold('cancel','cancel');
  assert.equal(await p.locator('#buffer audio').count(),0);
  await hold('voice','hold');
  await p.waitForSelector('#buffer .voice-bar');
  await shot('pending');
  async function holdBubble(selector) {
    await touch('touchStart',await center(selector));
    await p.waitForSelector('.bubble-actions');
    await touch('touchEnd');
    assert(!await p.isVisible('#selection'));
  }
  const menuItem=name=>p.locator('.bubble-actions').getByRole('button',{name,exact:true});
  await holdBubble('#buffer .voice-play');
  assert(await menuItem('转文字').isVisible());
  await shot('voice-menu');
  await menuItem('多选').click();
  assert.equal(await p.textContent('#selection span'),'已选 1');
  assert(await p.isDisabled('#save'));
  await p.click('#cancel');
  await p.click('#buffer .voice-play');
  await p.waitForFunction(()=>!document.querySelector('#buffer audio').paused);
  await p.click('#buffer .voice-play');
  assert.equal(await p.locator('#messages audio').count(),0);
  await p.reload();await p.waitForSelector('#buffer .voice-bar');
  assert.equal(await p.inputValue('#input'),'保留草稿');
  await p.click('#record');await p.click('#send');
  await p.waitForSelector('#messages .voice-bar');
  assert.equal(chat.length+audio.length,0);
  await hold('text','convert');
  await named('保留语音').waitFor();
  assert(await p.isDisabled('#send'));
  assert.equal(audio.length,0);
  await named('设置转写').click();
  await p.fill('#speech-config input[type=url]',base+'/speech');
  await p.fill('#speech-config input[type=text]','voice-model');
  assert(await p.isChecked('#speech-config input[type=checkbox]'));
  await p.uncheck('#speech-config input[type=checkbox]');
  await named('保存转写设置').click();
  await named('已保存转写设置').waitFor();
  await p.click('#dismiss');await named('重试转写').click();
  await p.waitForSelector('#buffer button:text-is("转写结果")');
  assert.equal(audio.length,1);
  assert(audio[0].size>0 && audio[0].type.startsWith('audio/') && audio[0].url===base+'/speech');
  assert.equal(audio[0].model,'voice-model');
  assert.equal(chat.length,0);
  await p.waitForSelector('#toast',{state:'hidden'});
  await shot('text-ready');
  await named('转写结果').click();await p.fill('#content textarea','校对后');
  await named('保存修改').click();await named('校对后').waitFor();
  await p.click('#send');await p.locator('#messages').getByText('收到文字',{exact:true}).waitFor();
  assert.equal(chat.length,1);
  assert.equal(chat[0].messages.at(-1).content,'校对后');assert(!JSON.stringify(chat).includes('data:audio'));
  await holdBubble('#messages .voice-play');
  await menuItem('转文字').click();
  await p.waitForSelector('#messages .voice-copy:text-is("转写结果")');
  await shot('expanded');
  await named('▲ 收起').click();
  await holdBubble('#messages .voice-play');
  await menuItem('转文字').click();
  await named('▲ 收起').click();
  assert.equal(audio.length,2);
  await holdBubble('#messages .message-row:last-child .bubble.text');
  assert(!await menuItem('转文字').isVisible());
  await menuItem('多选').click();
  assert(await p.isVisible('#selection'));
  await p.click('#cancel');
  await hold('voice');await p.waitForSelector('#buffer .voice-bar');
  assert.equal(audio.length,2);
  await p.click('.voice-remove');await p.waitForSelector('#buffer',{state:'hidden'});
  next='';
  await hold('text');await named('重试转写').waitFor();
  assert(await p.isDisabled('#send'));
  await named('保留语音').click();await p.waitForSelector('#buffer .voice-transcript',{state:'hidden'});
  next='delay';await holdBubble('#buffer .voice-play');await menuItem('转文字').click();
  for(let i=0;i<100 && !resume;i++) await p.waitForTimeout(10);
  assert(resume);
  await p.click('.voice-remove');await p.waitForSelector('#buffer',{state:'hidden'});
  resume();await p.waitForTimeout(200);
  assert.equal(await p.locator('#buffer>*').count(),0);
  assert.equal(chat.length,1);
  const {speech}=await rpc({op:'settings'});
  await rpc({op:'configureSpeech',rev:(await rpc({op:'settings'})).rev,speechRev:speech.rev,url:speech.url,model:'',auto:true});
  next='带文字的语音';
  await p.reload();await p.click('#record');
  await hold();await p.waitForSelector('#buffer .voice-play');
  await p.waitForFunction(()=>!document.querySelector('#send').disabled);
  await holdBubble('#buffer .voice-play');await menuItem('转文字').click();
  await p.locator('#buffer .voice-copy:text-is("带文字的语音")').waitFor();
  await p.waitForSelector('#buffer .voice-bar');
  assert.equal(chat.length,1);
  await p.click('#send');await p.locator('#messages').getByText('收到文字',{exact:true}).nth(1).waitFor();
  await p.waitForFunction(()=>!document.querySelector('#record').disabled);
  assert(!JSON.stringify(chat[1]).includes('转写结果'));
  assert.equal(chat.length,2);assert.equal(chat[1].messages.at(-1).content,next);
  assert(!JSON.stringify(chat).includes('data:audio'));
  assert.deepEqual(errors,[]);
  console.log('PASS long-press menu, playback, transcript, multi-select, touch, interruption, cancel, voice, drafts, local-only, setup, retry, edit, remove, late response and opt-in transcript');
} finally {
  await browser.close();
  server.close();
}
