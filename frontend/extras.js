'use strict';
window.chatTools = function ({ node, button, content, show, panel, toast, currentChat, change, speechChanged, readLocal, writeLocal }) {
  const native = window.AndroidHome;
  const enabled = Boolean(native || window.chatHomeBridge) && !window.ChatHomeConfig.reply;
  const callbacks = new Map();
  let sequence = 0;
  window.homeResponse = (id, data) => { callbacks.get(id)?.(data); callbacks.delete(id); };
  const labels = {local:'本地示例',api:'兼容 API',webhook:'Webhook',ollama:'Ollama'};
  let config = {mode:'local'};
  async function call(op, args = {}) {
    const body = JSON.stringify({op,rev:config.rev,...args});
    let result;
    if (native) result = await new Promise((resolve,reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => { callbacks.delete(id); reject(new Error('timeout')); },75000);
      callbacks.set(id,data => { clearTimeout(timer); resolve(data); });
      native.call(id,body);
    });
    else {
      const res = await fetch('./rpc',{method:'POST',redirect:'error',signal:AbortSignal.timeout(75000),
        headers:{'Content-Type':'application/json','X-Chat-Home':'1'},body});
      result = await res.json();
      if (!res.ok && !result.error) throw new Error('failed');
    }
    if (result.error) throw new Error(result.error);
    return result;
  }
  function problem(e) {
    const tips = {busy:'请等当前任务完成后再修改。',garden:'花园刚有变化，请重新打开。', stale:'设置已更改，请重新打开页面。',
      url:'请填完整 HTTPS 地址，去掉查询参数。HTTP 仅限本机。',key:'请检查密钥格式。',model:'请填写模型名。'};
    toast(tips[e.message] || (/^HTTP \d{3}$/.test(e.message)?'服务返回 '+e.message:'操作未完成，请核对网络、地址、凭据与返回格式。'));
  }
  function action(label,run,cls) {
    const el = button(label,async () => {
      el.disabled = true;
      try { await run(); } catch(e) { problem(e); }
      finally { el.disabled = false; }
    },cls);
    return el;
  }
  function field(parent,title,value='',type='text',placeholder='') {
    const label = node('label',title), input = node(type==='textarea'?'textarea':'input');
    if (type!=='textarea') input.type = type;
    input.autocomplete = 'off';
    if (type==='checkbox') input.checked = !!value;
    else input.value = value;
    input.placeholder = placeholder;
    label.append(input); parent.append(label);
    return input;
  }
  function speechSettings(focus) {
    const box=node('details'), fields=node('div',undefined,'fields');
    box.id='speech-config';
    box.append(node('summary','语音转文字'),fields);
    content.append(box);
    function draw() {
      fields.replaceChildren();
      const saved=config.speech;
      fields.append(node('small','右滑松手会把这段录音发给下方接口，可能产生费用。聊天服务只在点 ✓ 后收到文字。'));
      const url=field(fields,'转写接口完整地址',saved.url,'url','https://…/v1/audio/transcriptions');
      const model=field(fields,'转写模型（可选）',saved.model);
      const key=field(fields,'转写密钥（可选）','','password',saved.hasKey?'留空沿用同地址密钥':'只填密钥，不加 Bearer');
      const clear=saved.hasKey && field(fields,'移除转写密钥',false,'checkbox');
      const auto=field(fields,'普通松手也转写，保留原语音',saved.url?saved.auto:true,'checkbox');
      fields.append(node('small','勾选后普通录音也会在松手时上传转写，取消勾选后仅留本机。清空地址并保存可关闭转写并删除密钥。'));
      fields.append(action('保存转写设置',async()=>{
        config.speech=await call('configureSpeech',{speechRev:saved.rev,url:url.value.trim(),model:model.value.trim(),
          key:key.value.trim(),clear:!!clear?.checked,auto:auto.checked});
        key.value='';
        draw();
        speechChanged();
        toast(config.speech.url?'已保存转写设置':'已关闭转写');
      },'primary'));
    }
    draw();
    if (focus) {
      box.open=true;
      requestAnimationFrame(()=>box.scrollIntoView({block:'start'}));
    }
  }
  function settings(focusSpeech=false) {
    show('设置',true);
    const split = field(content,'空行分段发送',readLocal('split')!=='off','checkbox');
    split.onchange = () => writeLocal('split',split.checked?'on':'off');
    content.append(node('small','点 → 暂存，可以继续输入。点 ✓ 整轮只请求一次。开启后，空行也会分泡。'));
    if (!enabled) {
      content.append(node('p','此版本仅用本机记录。请安装 APK 或启动随包服务，在这里配置接入。','hint'));
      return;
    }
    const select = node('select'), fields = node('div',undefined,'fields');
    select.setAttribute('aria-label','接入方式');
    for (const [key,label] of Object.entries(labels)) select.add(new Option(label,key));
    select.value = config.mode;
    content.append(node('h3','接入方式'),select,fields);
    function redraw() {
      fields.replaceChildren();
      const mode = select.value, same = mode===config.mode;
      let url,model,key,clear,limit;
      if (mode!=='local') {
        const placeholder = mode==='ollama'?'http://127.0.0.1:11434/api/chat':
          mode==='api'?'https://…/v1/chat/completions':'https://…/webhook';
        url = field(fields,'完整请求地址',same?config.url:mode==='ollama'?placeholder:'','url',placeholder);
        if (mode!=='webhook') model = field(fields,'模型名',same?config.model:'');
        key = field(fields,'密钥或 Bearer 令牌（可选）','','password',
          same && config.hasKey?'留空沿用同地址密钥':'只填密钥，不加 Bearer');
        limit=field(fields,'上下文窗口上限（可选）',same?config.limit||'':'','number','按模型填写标记数');
        limit.min='1'; limit.step='1';
        if (same && config.hasKey) clear = field(fields,'移除已保存的密钥',false,'checkbox');
        fields.append(node('small','凭据保存在本机。发送时附带此接入下最近 20 条文字。图片须逐张确认。'));
        if (mode==='webhook') fields.append(node('small', native?'手机接收同步 JSON 回复。':'支持同步 JSON 或 202 后五分钟内回调。'));
      } else fields.append(node('small','用固定规则体验，不调用模型。'));
      fields.append(action('保存设置',async () => {
        if (mode!=='local' && !url.value.trim()) throw new Error('url');
        await call('configure',{mode,limit:Number(limit?.value||0),url:url?.value.trim(),model:model?.value.trim(),key:key?.value.trim(),clear:clear?.checked});
        location.reload();
      },'primary'),node('small','更换服务或模型会关闭花园定时，保留本机聊天。仅保存当前接入。'));
      if (same && mode!=='local') {
        fields.append(action('测试已保存的连接',async () => {
          await call('test'); toast('已收到测试回复');
        }));
        if (mode==='webhook' && !native) fields.append(action('查看回调参数',async () => {
          const {token} = await call('token');
          show('回调参数',true);
          for (const [label,value] of [['会话 ID',currentChat().id],['回调地址',config.callback],['回调专用令牌',token]])
            field(content,label,value).readOnly = true;
          content.append(node('small','令牌仅给可信服务。外网回调只反代 /hooks/message，配置 CHAT_CALLBACK 后重启。'));
        }));
      }
    }
    select.onchange = redraw; redraw();
    speechSettings(focusSpeech===true);
    if (native) content.append(node('small','手机请填可访问的 HTTPS 地址。127.0.0.1 指手机自身。'));
  }
  async function garden() {
    show('兴趣花园',true);
    const g = enabled ? await call('garden') : JSON.parse(readLocal('garden') || '{"entries":[]}');
    if (!panel.open || document.getElementById('panel-title').textContent!=='兴趣花园') return;
    const remote = enabled && config.mode!=='local';
    const topic = field(content,'当前主题',g.topic||'','text','例如，阳台种植');
    topic.maxLength = 200;
    const note = field(content,'手记','','textarea','写下一个发现或一次尝试…');
    note.maxLength = 4000;
    let time,auto;
    if (remote) {
      auto = field(content,'每天自动探索',!!g.at,'checkbox');
      time = field(content,'当地时间',g.at||'09:00','time'); time.disabled = !auto.checked;
      auto.onchange = () => {time.disabled=!auto.checked;};
      content.append(node('small','仅将主题发给当前接入，手记和聊天不发送。过了设定时间开启，当天也会尝试一次，调用可能计费。'+
        (native?'安卓系统可能延后任务，强行停止应用后需重新打开。':'需保持电脑服务运行，关掉网页也能执行。')));
    } else content.append(node('small','手记随时可写。配置聊天服务后，可手动或每天生成一次探索建议。'));
    const save = async (remove) => {
      const args = {version:g.rev,topic:topic.value.trim(),at:auto?.checked?time.value:'',note:note.value.trim(),remove};
      if (auto?.checked && (!args.topic || !args.at)) throw new Error('garden');
      if (enabled) await call('saveGarden',args);
      else {
        if (args.note) g.entries.unshift({text:args.note,topic:args.topic,time:Date.now(),source:'手记'});
        g.topic = args.topic;
        if (Number.isInteger(remove)) g.entries.splice(remove,1);
        writeLocal('garden',JSON.stringify(g));
      }
    };
    if (g.running) content.append(node('p','正在探索，请稍后重新打开。'));
    else {
      content.append(action('保存花园',async () => {await save(); await garden();toast('已保存');},'primary'));
      if (remote) content.append(action('保存并探索一次',async () => {
        if (!topic.value.trim()) return toast('请先填写主题');
        await save();
        content.replaceChildren(node('p','正在探索…'));
        await call('explore');
        if (panel.open && document.getElementById('panel-title').textContent==='兴趣花园') await garden();
      }));
      if (g.issue) content.append(node('small',g.issue,'danger'));
    }
    for (const [index,entry] of g.entries.entries()) {
      const line = node('article');
      line.append(node('small',new Date(entry.time).toLocaleString()+' · '+entry.source+(entry.topic?' · '+entry.topic:'')),node('p',entry.text));
      line.append(action('删除记录',async () => {
        if (confirm('删除这条记录？')) {
          if (enabled) await call('saveGarden',{version:g.rev,topic:g.topic,at:g.at,remove:index});
          else {g.entries.splice(index,1);writeLocal('garden',JSON.stringify(g));}
          await garden();
        }
      },'danger'));
      content.append(line);
    }
  }
  function customize(chat) {
    const custom = chat.custom || {}, fields = node('div',undefined,'fields');
    const self=field(fields,'我的头像','','file'),peer=field(fields,'对方头像','','file');
    const photo = field(fields,'选择本机壁纸','','file');
    for(const file of [self,peer,photo]) file.accept='image/png,image/jpeg,image/webp';
    const clear = field(fields,'移除壁纸',false,'checkbox');
    const mine = field(fields,'我的气泡', custom.mine || '#747474','color');
    const other = field(fields,'对方气泡', custom.other || '#ffffff','color');
    const bg = field(fields,'聊天背景',custom.bg || '#f2f2f0','color');
    const size = field(fields,'字号（12–26）',custom.size || 13,'number');
    const radius = field(fields,'圆角（0–32）',custom.radius ?? 16,'number');
    const opacity=field(fields,'气泡不透明度（35–100）',custom.opacity??100,'range');
    opacity.min=35;opacity.max=100;opacity.value=custom.opacity??100;
    const blur=field(fields,'气泡磨砂程度',custom.blur??0,'range');
    blur.min=0;blur.max=24;blur.value=custom.blur??0;
    content.append(fields,action('应用外观',async () => {
      const copy=async file=>new Blob([await file.arrayBuffer()],{type:file.type});
      for (const file of [self.files[0],peer.files[0],photo.files[0]].filter(Boolean)) {
        if (!/^image\/(jpeg|webp|png)$/.test(file.type) || file.size>8388608) return toast('请选择 8 MiB 内的 PNG、JPEG 或 WebP');
        (await createImageBitmap(file)).close();
      }
      const wallpaper=clear.checked ? null : photo.files[0]?await copy(photo.files[0]):custom.wallpaper;
      const avatar=async(file,key)=>file.files[0]?{blob:await copy(file.files[0]),id:crypto.randomUUID()}:custom[key];
      const faces={self:await avatar(self,'self'),peer:await avatar(peer,'peer')};
      await change(chat.id,c => {c.custom = {mine:mine.value,other:other.value,bg:bg.value,wallpaper,
        ...faces,opacity:+opacity.value,blur:+blur.value,
        size:Math.min(26,Math.max(12,+size.value)),radius:Math.min(32,Math.max(0,+radius.value))};});
      panel.close();
    },'primary'),action('恢复默认外观',async()=>{
      await change(chat.id,c=>{delete c.custom;});panel.close();
    }));
  }
  let wall;
  function paint(c) {
    const el = document.getElementById('stage');
    const v = c.custom || {};
    if (wall) URL.revokeObjectURL(wall);
    wall = v.wallpaper && URL.createObjectURL(v.wallpaper);
    el.style.backgroundImage = wall?'url("'+wall+'")':'';
    el.style.backgroundColor = v.bg || '';
    for (const key of ['other','mine']) {
      const rgb=v[key]?.match(/\w\w/g).map(x=>parseInt(x,16));
      el.style.setProperty('--'+key,rgb?'rgba('+rgb.join(',')+','+(v.opacity??100)/100+')':'');
      el.style.setProperty('--'+key+'-text',v[key]?ink(v[key]):'');
    }
    for (const key of ['size','radius','blur']) el.style.setProperty('--'+key,v[key]===undefined?'':v[key]+'px');
  }
  function ink(color) {
    const [r,g,b] = color.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b>.179?'#101614':'#ffffff';
  }

  const dataURL = blob => new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob);
  });
  function download(blob,label,name) {
    if (native) return action(label,async () => {
      const value = await dataURL(blob);
      await call('export',{value}); toast('已保存至相册');
    },'primary');
    const link = node('a',label);
    link.download = name; link.href = URL.createObjectURL(blob);
    panel.addEventListener('close',()=>URL.revokeObjectURL(link.href),{once:true});
    return link;
  }
  async function screenshot(chat,items) {
    if (!items.length || items.length>60) return toast('一次可选 1 至 60 条消息');
    const canvas = node('canvas'), ctx = canvas.getContext('2d');
    const css = getComputedStyle(document.body), style = chat.custom || {};
    const theme = k=>css.getPropertyValue(k).trim();
    const font = (style.size||17)+'px sans-serif';
    const line = (style.size||17)*1.55;
    const draw = [];
    let y=72;
    ctx.font = font;
    for (const m of items) {
      const mine = m.role==='user';
      const color = mine?style.mine||theme('--color-accent'):style.other||'#ffffff';
      const lines = [];
      const image = m.blob && m.kind!=='voice';
      let w=0,h=0;
      if (image) {
        const bitmap = await createImageBitmap(m.blob);
        const scale = Math.min(274/bitmap.width,260/bitmap.height,1);
        w = Math.max(1,bitmap.width*scale); h = Math.max(1,bitmap.height*scale); bitmap.close();
      } else {
        for (const para of (m.text||'[语音]').split('\n')) {
          let s='';
          for (const ch of para) {
            if (ctx.measureText(s+ch).width>274) { lines.push(s); s=''; }
            s+=ch;
          }
          lines.push(s);
          if (lines.length*line>7000) throw new Error('length');
        }
        w = Math.max(20,...lines.map(s=>ctx.measureText(s).width)); h = lines.length*line;
      }
      const x = mine?380-w:22, top=y;
      draw.push(async ()=>{
        ctx.fillStyle = color;
        ctx.beginPath();
        const r=style.radius??16;
        ctx.roundRect(x,top,w+28,h+22,[r,r,mine?4:r,mine?r:4]); ctx.fill();
        ctx.fillStyle = ink(color); ctx.font=font;
        if (image) {
          const bitmap = await createImageBitmap(m.blob);
          ctx.drawImage(bitmap,x+14,top+11,w,h);bitmap.close();
        } else lines.forEach((s,i)=>ctx.fillText(s,x+14,top+12+(i+.5)*line));
        ctx.font = '12px sans-serif'; ctx.fillStyle = ink(background);
        ctx.textAlign = mine?'right':'left';
        ctx.fillText((mine?'我':chat.name)+' · '+new Date(m.time).toLocaleString(),mine?408:22,top+h+39,375);
        ctx.textAlign = 'left';
      });
      y+=h+65;
      if (y>7200) throw new Error('length');
    }
    canvas.width=860; canvas.height=Math.ceil(y*2); ctx.scale(2,2);
    const background = style.bg||theme('--color-bg');
    ctx.fillStyle=background;ctx.fillRect(0,0,430,y);
    ctx.textBaseline='middle';ctx.font='bold 20px sans-serif';ctx.fillStyle=ink(background);
    ctx.fillText(chat.name,22,35,380);
    for (const fn of draw) await fn();
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if (!blob) throw new Error('canvas');
    show('聊天截图');
    content.append(canvas,node('small','只包含所选消息，隐藏壁纸。语音显示为标签。'),download(blob,'保存长图','chat.png'));
  }
  return {enabled,call,settings,customize,paint,screenshot,download,dataURL,
    garden:()=>garden().catch(problem),native:!!native,
    get config(){return config;},get label(){return labels[config.mode];},
    async init(){if(enabled) config=await call('settings');}
  };
};
