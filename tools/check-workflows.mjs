// Optional Playwright suite. All attachment data, replies and conversations are synthetic.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createChatServer} from '../frontend/serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.env.CHAT_TEST_BROWSER||undefined});
const shots=process.env.CHAT_TEST_SHOTS;
const chatCalls=[],errors=[];
let release,received;
const service=createChatServer({request:async(url,{body})=>{
  const data=JSON.parse(body);
  chatCalls.push(data);
  if(data.text==='等一下'||data.text==='排队失败')await new Promise(resolve=>release=resolve);
  if(data.text?.endsWith('附件说明')){
    received=data;
    return Response.json({reply:[{kind:'file',name:'回复.txt',dataUrl:'data:application/octet-stream;base64,YWJj'},
      {kind:'sticker',stickerId:data.stickers[0].id}]});
  }
  if(data.text==='失败测试'||data.text==='排队失败')return new Response(null,{status:400});
  if(url.endsWith('/vision'))return Response.json({choices:[{message:{content:'看到了'}}]});
  return Response.json({reply:'回复 '+data.text});
}});
service.listen(0,'127.0.0.1');await once(service,'listening');
const base='http://127.0.0.1:'+service.address().port;
const rpc=async body=>{
  const r=await fetch(base+'/rpc',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Chat-Home':'1'},body:JSON.stringify(body)});
  assert.equal(r.status,200);return r.json();
};
async function configure(mode,path){
  await rpc({op:'configure',rev:(await rpc({op:'settings'})).rev,mode,url:base+path,model:'demo'});
}
async function run(width) {
  const p=await browser.newPage({viewport:{width,height:width===1280?800:844},hasTouch:width<760});
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
  p.on('dialog',async d=>{if(!d.message().includes('下架所选'))errors.push(d.message());await d.accept();});
  const l=q=>p.locator(q),name=s=>p.getByText(s,{exact:true});
  const click=s=>l('#content').getByText(s,{exact:true}).click();
  const seen=s=>l('#messages').getByText(s,{exact:true}).first().waitFor();
  const settle=()=>p.waitForFunction(()=>document.getElementById('notice').hidden);
  const menu=async s=>{await p.click('#menu');await click(s);};
  async function shot(s){
    await p.evaluate(()=>document.fonts.ready);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      [...document.querySelectorAll('dialog[open],#composer,#queue')].every(el=>el.scrollWidth<=el.clientWidth+2)));
    if(shots)await p.screenshot({path:shots+'/'+width+'-'+s+'.png'});
  }
  const ready=async()=>{
    await p.waitForSelector('#home:not([inert]) #input');
    assert.equal(p.url(),base+'/');assert.equal(await p.title(),'Chat Home');
    assert.equal(await l('vite-error-overlay,nextjs-portal').count(),0);
  };
  const stage=async text=>{await p.fill('#input',text);await p.click('#send[aria-label="暂存消息"]');await p.waitForFunction(()=>!document.getElementById('input').value);};
  const send=async text=>{await stage(text);await p.click('#send[aria-label="确认发送"]');};
  const reload=async()=>{await p.reload();await ready();};
  async function upload(id,files) {
    await p.click('#more');const chooser=p.waitForEvent('filechooser');await p.click(id);await (await chooser).setFiles(files);
  }
  try {
    await configure('webhook','/test');
    await p.goto(base);await ready();
    const image=await p.evaluate(()=>{
      const c=document.createElement('canvas');c.width=240;c.height=160;
      const g=c.getContext('2d');
      g.fillStyle='#c4dad4';g.fillRect(0,0,240,160);g.fillStyle='#3a7264';g.fillRect(25,55,190,55);
      g.fillStyle='#fff';g.font='25px sans-serif';g.fillText('Chat Home',53,92);
      return c.toDataURL().split(',')[1];
    });
    const photo={name:'示例.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')};
    const file={name:'测试.txt',mimeType:'text/plain',buffer:Buffer.from('demo')};
    await p.click('#back');await name('＋ 分组').click();
    await p.getByPlaceholder('输入分组名称').fill('周末');await click('创建');
    await name('这个分组还没有会话').waitFor();await click('加入当前会话');await name('移出当前会话').waitFor();
    await shot('group');await p.click('#dismiss');await p.click('#chats button');
    await p.click('#menu');await p.click('.remark');await p.getByLabel('本机备注').fill('青叶');await click('保存');
    await l('#name:text-is("青叶")').waitFor();await reload();await p.click('#menu');await p.click('.remark');await click('恢复原名');await click('保存');
    await l('#name:text-is("联系人 A")').waitFor();
    if(width<761){
      await p.click('#menu');
      assert.equal(await l('#content').getByText('统一外观',{exact:true}).count(),0);
      await click('当前聊天外观');
      await l('#appearance-title:text-is("联系人 A的聊天外观")').waitFor();
      assert.deepEqual(await l('.appearance-tab:visible').evaluateAll(items=>items.sort((a,b)=>a.offsetLeft-b.offsetLeft).map(t=>t.textContent)),['背景','头像','气泡','标题栏','文字']);
      await p.click('#appearance-close');await p.click('#back');
      assert(!await l('#privacy').isVisible());
      const go=page=>p.click('#list-nav [data-page="'+page+'"]');
      await l('#list-nav [data-page="chats"][aria-current]').waitFor();
      const openModule=mod=>p.click('#home-page [data-module="'+mod+'"]');
      assert.deepEqual(await l('#list-nav button').allTextContents(),['聊天','主页']);
      assert(!await l('#home-page').isVisible());
      await shot('tabs');
      await go('home');
      assert(!await l('#chat-list').isVisible());
      assert.deepEqual((await l('#home-page button').allTextContents()).map(s=>s.trim()),['兴趣花园','统一外观']);
      assert(await l('#list-nav').evaluate(nav=>Math.abs(nav.getBoundingClientRect().bottom-innerHeight)<2));
      await shot('home');
      await openModule('garden');await p.getByLabel('手记',{exact:true}).fill('花园草稿');
      await p.click('#home-back');await openModule('theme');
      await l('#appearance-title:text-is("界面外观")').waitFor();
      assert.deepEqual((await l('.appearance-tab:visible').allTextContents()).sort(),['界面背景','文字','图标'].sort());
      await p.keyboard.press('Escape');await go('chats');await go('home');await openModule('garden');
      assert.equal(await p.getByLabel('手记',{exact:true}).inputValue(),'花园草稿');
      await click('保存花园');await l('#content article p:text-is("花园草稿")').first().waitFor();
      await p.click('#home-back');await openModule('theme');
      const crop=async kind=>{
        await l('#appearance-'+kind+'-file').setInputFiles(photo);
        await l('#appearance-background-cropper.open').waitFor();
        await l('#appearance-cropper-zoom').fill('2');
        const frame=await l('#appearance-cropper-frame').boundingBox();
        await p.mouse.move(frame.x+frame.width/2,frame.y+frame.height/2);await p.mouse.down();
        await p.mouse.move(frame.x+frame.width*.25,frame.y+frame.height*.4);await p.mouse.up();
        await shot('crop-'+kind);await p.click('#appearance-cropper-done');
      };
      const save=async()=>{await p.click('#appearance-save');await p.waitForSelector('#chat-appearance-overlay',{state:'hidden'});};
      await crop('interface');
      await p.click('#appearance-tab-text');await l('[data-appearance-field=pageTextSize]').fill('16');
      await p.click('#appearance-tab-icons');await l('#mobile-icon-size').fill('24');await shot('icons');
      await save();await l('#list-nav [data-page="home"][aria-current]').waitFor();
      await go('chats');await p.click('#chats button');await p.click('#avatars');
      await crop('background');await p.click('#appearance-tab-avatar');await crop('self-avatar');
      await p.click('#appearance-tab-bubble');
      await l('[data-appearance-field=bubbleMaterial] + button').click();
      await l('#appearance-choice-options').getByText('玻璃',{exact:true}).click();
      assert.equal(await l('[data-appearance-field=selfBubbleOpacity]').inputValue(),'82');
      assert.equal(await l('[data-appearance-field=chromeOpacity]').inputValue(),'1');
      await l('[data-appearance-field=bubbleMaterial] + button').click();
      await l('#appearance-choice-options').getByText('原样',{exact:true}).click();
      await l('[data-appearance-field=selfBubbleColor] + button').click();
      await l('#appearance-color-hex').fill('#335475');await p.click('#appearance-color-confirm');
      await p.click('#appearance-undo');await p.click('[data-presets-new]');
      await p.click('[data-save-confirm]');await p.getByLabel('预设名称').fill('试用');
      await p.click('.preset-save-dialog button[type=submit]');
      await l('.preset-card-label:text-is("试用")').waitFor();
      await p.click('[data-presets-close]');await save();await reload();
      assert(await l('#self img').evaluate(el=>el.src.startsWith('blob:')));
      assert((await l('#room').evaluate(el=>el.style.getPropertyValue('--chat-self-bg'))).includes('51,84,117'));
      assert((await l('#room').evaluate(el=>el.style.getPropertyValue('--chat-canvas-image'))).includes('url('));
      assert.equal(await l('html').evaluate(el=>el.style.getPropertyValue('--page-text-size')),'16px');
      assert.equal(await l('html').evaluate(el=>el.style.getPropertyValue('--mobile-icon-size')),'24px');
      assert((await l('html').evaluate(el=>el.style.getPropertyValue('--iface-image'))).includes('blob:'));
    }else{
      assert(!await l('#list-nav').isVisible());
      await menu('统一外观');await p.getByLabel('我的气泡').fill('#375d59');
      await click('保存统一外观');
      await p.waitForSelector('#panel',{state:'hidden'});
      await p.click('#avatars');
      await p.getByLabel('我的头像',{exact:true}).setInputFiles(photo);await p.waitForSelector('.crop-dialog[open]');
      const crop=await l('.crop-dialog canvas').boundingBox();
      await l('.crop-dialog input').fill('2');
      await p.mouse.move(crop.x+crop.width/2,crop.y+crop.height/2);await p.mouse.down();await p.mouse.move(crop.x+crop.width*.25,crop.y+crop.height*.4);await p.mouse.up();
      await shot('crop');await name('使用裁剪').click();
      await p.waitForSelector('.crop-dialog',{state:'hidden'});
      await p.getByLabel('选择本机壁纸',{exact:true}).setInputFiles(photo);
      await name('使用裁剪').click();await p.waitForSelector('.crop-dialog',{state:'hidden'});
      await p.getByLabel('我的气泡').fill('#335475');await click('应用外观');await p.waitForSelector('#panel',{state:'hidden'});
      await reload();assert(await l('#self').evaluate(el=>el.style.backgroundImage.includes('blob:')));
      assert((await l('#stage').evaluate(el=>el.style.getPropertyValue('--mine'))).includes('51,84,117'));
    }
    await p.click('#back');await p.click('#add');await p.getByLabel('会话名称').fill('乙');await click('保存');
    await l('#name:text-is("乙")').waitFor();
    if(width<761){
      assert(!await l('#room').evaluate(el=>el.hasAttribute('data-custom-chat')));
      assert.equal(await l('#self img').count(),0);
    }else assert((await l('#stage').evaluate(el=>el.style.getPropertyValue('--mine'))).includes('55,93,89'));
    assert(!await l('#stage').evaluate(el=>el.style.backgroundImage.includes('blob:')));
    await p.click('#back');await l('#chats').getByText('联系人 A').click();
    await p.click('#avatars');
    if(width<761){
      await p.click('#appearance-undo');await l('.preset-card-label:text-is("试用")').waitFor();
      await p.click('[data-presets-close]');
      await p.click('#appearance-reset');await p.click('#appearance-save');
      await p.waitForSelector('#chat-appearance-overlay',{state:'hidden'});
      assert.equal(await l('#self img').count(),0);
    }else{await click('恢复默认外观');await p.waitForSelector('#panel',{state:'hidden'});}
    console.log(width,'PASS groups, remarks, global theme, local overrides, avatar and wallpaper crop');
    await stage('需要编辑');await l('#buffer button').click();assert(!await l('#panel').isVisible());
    await p.fill('#buffer textarea','**行程**\n| 日期 | 地点 |\n| --- | --- |\n| 周一 | 海边 |');
    await shot('edit');await name('保存修改').click();await p.click('#send:enabled');
    await p.waitForSelector('#messages table');await settle();await shot('table');
    await send('普通消息 <img src=x>');await seen('回复 普通消息 <img src=x>');await settle();
    assert.equal(await l('#messages img').count(),0);
    await menu('查找聊天记录');await p.getByPlaceholder('搜索当前会话').fill('行程');await click('按日期查找');
    await l('.days button:enabled').first().click();assert.equal(await l('#content .result').count(),2);await shot('calendar');
    await l('#content .result').first().click();await p.waitForSelector('#messages .focus');
    await l('#messages .bubble').first().click({button:'right'});await l('.bubble-actions').getByRole('button',{name:'多选'}).click();
    await l('#messages .pick').nth(1).click();await p.click('#shot');await p.waitForSelector('#content canvas');
    await click('收入小录');await p.waitForSelector('#panel',{state:'hidden'});await reload();
    await menu('小录');await p.waitForSelector('.snippet');await p.waitForFunction(()=>document.querySelector('.snippet img')?.naturalWidth>0);await shot('archive');await p.click('.snippet');
    await p.waitForSelector('.snippet-picture img');assert.equal(await l('#content .result').count(),2);
    await p.click('#dismiss');
    console.log(width,'PASS inline edit, rich text, calendar, history, snippet archive');
    await p.click('#more');await p.click('#emoji');
    const picker=p.waitForEvent('filechooser');await click('从图片添加表情包');await (await picker).setFiles(photo);
    await p.getByPlaceholder('表情名称').fill('茶点');await p.getByPlaceholder('表达的含义、适合的场景').fill('一起休息');await click('保存并添加');
    await click('选择');await click('茶点');await click('编辑');await p.getByPlaceholder('表情名称').fill('茶歇');await click('保存');
    await name('茶歇').waitFor();await p.getByLabel('与当前接入共享本会话表情说明').check();await shot('stickers');
    await p.getByLabel('与当前接入共享本会话表情说明').uncheck();
    await click('茶歇');await p.waitForSelector('#buffer img');await p.click('#send');await seen('回复 [表情包：茶歇]');await settle();
    assert(!chatCalls.at(-1).stickers && !chatCalls.at(-1).segments[0].stickerId);
    await p.click('#more');await p.click('#emoji');await p.getByLabel('与当前接入共享本会话表情说明').check();
    await click('茶歇');await p.waitForSelector('#buffer img');
    await upload('#attach',[photo,photo]);await click('暂存，点 ✓ 后发给服务');
    await p.waitForSelector('#panel',{state:'hidden'});
    await upload('#document-file',[file]);await p.fill('#content textarea','附件说明');await click('暂存，点 ✓ 后发给服务');
    await p.waitForSelector('#panel',{state:'hidden'});await shot('media');
    await p.click('#send');await p.waitForSelector('#messages .file-card:has-text("回复.txt")');await settle();
    assert.deepEqual(received.segments.map(m=>m.kind),['sticker','image','image','file','text']);
    assert.equal(received.images.length,2);assert.equal(received.files.length,1);
    assert.equal(received.stickers[0].title,'茶歇');assert.equal(received.stickers[0].meaning,'一起休息');
    assert.equal(await l('#messages .sticker img').count(),3);
    await menu('文件记录');await shot('files');await l('.files button').first().click();
    const dl=p.waitForEvent('download');await click('下载文件');assert.equal((await dl).suggestedFilename(),'回复.txt');
    await p.click('#dismiss');await menu('图片');assert.equal(await l('#content img').count(),2);await p.click('#dismiss');
    await p.click('#more');await p.click('#emoji');await click('选择');await click('茶歇');await click('下架');
    await p.waitForFunction(()=>!document.querySelector('.stickers').textContent.includes('茶歇'));
    await p.click('#dismiss');assert.equal(await l('#messages .sticker img').count(),3);
    await p.evaluate(data=>{
      const transfer=new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'粘贴.png',{type:'image/png'}));
      document.querySelector('#input').dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true,cancelable:true}));
    },image);
    await p.fill('#content textarea','失败测试');await click('暂存，点 ✓ 后发给服务');await p.click('#send');
    await name('重新暂存附件').waitFor();await name('重新暂存附件').click();await p.waitForSelector('#buffer img');
    await l('#buffer button').last().click();await p.fill('#buffer textarea','重试成功');await name('保存修改').click();await p.click('#send');
    await seen('回复 重试成功');await settle();
    console.log(width,'PASS stickers, multiple images, files, paste and manual recovery');
    await send('等一下');await seen('等一下');await send('暂停一下');await p.waitForSelector('.queued');
    await name('移回待发送').click();await p.waitForSelector('#buffer button:text("暂停一下")');await p.click('#send');
    await p.waitForSelector('.queued');await shot('queue');await name('插话').click();await seen('回复 暂停一下');
    assert.equal(chatCalls.at(-1).interruptOf,chatCalls.at(-2).clientInputId);
    await send('下一轮');await p.waitForSelector('.queued');assert(!chatCalls.some(m=>m.text==='下一轮'));
    release();await seen('回复 下一轮');await settle();assert.equal(chatCalls.filter(m=>m.text==='下一轮').length,1);
    await reload();assert(!await l('#queue').isVisible());
    await send('排队失败');await seen('排队失败');await send('等我确认');await p.waitForSelector('.queued');release();
    await name('继续排队发送').waitFor();assert(!chatCalls.some(m=>m.text==='等我确认'));
    await name('继续排队发送').click();await seen('回复 等我确认');await settle();
    await configure('api','/vision');await reload();
    await upload('#attach',[photo,photo]);await click('暂存，点 ✓ 后发给服务');await p.click('#send');
    await seen('看到了');await settle();
    const total=chatCalls.length;
    await upload('#document-file',[file]);await click('加入待发送区');await p.click('#send');
    await p.waitForSelector('#buffer',{state:'hidden'});await settle();assert.equal(chatCalls.length,total);
    assert.equal(chatCalls.at(-1).messages.at(-1).content.filter(m=>m.type==='image_url').length,2);
    if(width<761){
      const exportLast=async()=>{
        const last=l('#messages .bubble').last();
        await last.scrollIntoViewIfNeeded();
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        await last.click({button:'right'});
        await l('.bubble-actions').getByRole('button',{name:'多选'}).click();
        await p.click('#shot');await l('#content canvas').waitFor();
      };
      await p.click('#avatars');await l('#appearance-background-file').setInputFiles(photo);
      await l('#appearance-background-cropper.open').waitFor();
      await l('#appearance-cropper-zoom').fill('3');await p.click('#appearance-cropper-done');
      await p.click('#appearance-save');await p.waitForSelector('#chat-appearance-overlay',{state:'hidden'});
      await reload();await exportLast();await click('显示壁纸');await name('隐藏壁纸').waitFor();
      await reload();await p.click('#avatars');await p.click('[data-clear-appearance-asset="backgroundAssetId"]');
      await p.click('#appearance-save');await p.waitForSelector('#chat-appearance-overlay',{state:'hidden'});
      await reload();await exportLast();assert.equal(await l('#content').getByText('显示壁纸').count(),0);
      console.log(width,'PASS cropped wallpaper opt-in and removal on export');
    }
    assert.deepEqual(errors,[]);console.log(width,'PASS queue, restore, interjection, FIFO, vision and console');
  }catch(e){
    console.error(width,errors,await p.locator('body').innerText().then(v=>v.slice(-330)));
    await shot('failure').catch(()=>{});throw e;
  }finally{release?.();await p.close();}
}
try{
  for(const width of [390,1280,320]){
    chatCalls.length=0;received=release=undefined;await run(width);
  }
}finally{await browser.close();service.close();}
