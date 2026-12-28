'use strict';
(async () => {
  const config = window.ChatHomeConfig;
  let mode, scope, tools;
  const $ = id => document.getElementById(id);
  const panel = $('panel'), content = $('content'), stage = $('stage'), input = $('input');
  const uid = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const initial = name => Array.from(name)[0];
  const shortTime = date => new Date(date).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const day = date => new Date(date).toLocaleDateString('zh-CN');
  const describe = m => m.text || ({ image: '[图片]', voice: '[语音]', sticker: '[表情包]' })[m.kind];
  const limit = 8 * 1024 * 1024;
  let store, current, group = '', selected = null, toastTimer;
  const chats = new Map(), drafts = new Map(), pending = new Map(), writes = new Map();
  const positions = new Map(), urls = new Map();
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function button(label, run, cls) {
    const el = node('button', label, cls);
    el.type = 'button';
    el.onclick = run;
    return el;
  }
  function toast(text) {
    clearTimeout(toastTimer);
    (panel.open ? panel : document.body).append($('toast'));
    $('toast').textContent = text;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
  }
  function show(title, drawer = false) {
    $('toast').hidden = true;
    $('panel-title').textContent = title;
    content.replaceChildren();
    panel.classList.remove('conversation-menu'); panel.classList.toggle('drawer', drawer);
    panel.scrollTop=0;
    if (!panel.open) panel.showModal();
  }
  function problem(error) {
    toast(error.message?.startsWith('此聊天') ? error.message : '本机保存失败，请检查浏览器存储空间与权限。');
  }
  function blank(name, sample = false) {
    const now = Date.now();
    const chat = { id: uid(), revision: -1, name, group: '', updated: now, messages: [] };
    if (sample) {
      const turn = uid();
      chat.messages = ['这里显示对方发来的消息', '这里显示我发送的消息', '聊天内容、图片或语音组件可以放在这个区域。', '明白了']
        .map((text, i) => ({ id: uid(), role: i % 2 ? 'user' : 'agent', kind: 'text', text,
          turnId: i<2 ? turn : 'demo-'+turn, partIndex: 0, time: now - (3 - i) * 120000 }));
    }
    return chat;
  }
  // 对同一聊天的本机写入串行化。事务成功才换掉 UI 持有的版本。
  function change(id, edit) {
    const task = (writes.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
      const old = chats.get(id);
      if (!old) throw new Error('此聊天已删除。');
      const next = { ...old, messages: old.messages.slice() };
      edit(next);
      next.revision = await store.put(next);
      chats.set(id, next);
      renderList();
      if (id === current) renderRoom();
    });
    writes.set(id, task);
    const finish = () => { if (writes.get(id) === task) writes.delete(id); };
    task.then(finish, finish);
    return task;
  }
  function readLocal(key) {
    try { return localStorage.getItem(scope + ':' + key); } catch { return null; }
  }
  function writeLocal(key, value) {
    try {
      if (value) localStorage.setItem(scope + ':' + key, value);
      else localStorage.removeItem(scope + ':' + key);
    } catch { toast('浏览器禁止保存偏好与草稿。'); }
  }
  function draft(id, value) {
    drafts.set(id, value);
    writeLocal('draft-' + id, value);
  }
  function paintFace(el,chat,key) {
    const avatar=chat.custom?.[key];
    el.style.backgroundImage=avatar?'url("'+resource(avatar)+'")':'';
    el.textContent=avatar?'':key==='self'?'我':chat.name==='联系人 A'?'A':initial(chat.name);
  }
  function renderList() {
    const all = [...chats.values()].sort((a, b) => b.updated - a.updated);
    const groups = [...new Set(all.map(c => c.group).filter(Boolean))];
    if (!groups.includes(group)) group = '';
    $('tabs').hidden = false;
    $('tabs').replaceChildren(...['', ...groups].map(g => {
      const tab = button(g || '聊天', () => { group = g; renderList(); },'group-tab'+(group===g?' is-active':''));
      tab.setAttribute('aria-pressed', g === group);
      return tab;
    }));
    $('tabs').append(button('＋ 分组',()=>editChat(false),'group-tab'));
    const query = $('filter').value.trim().toLowerCase();
    const rows = all.filter(c => (!group || group === c.group) && c.name.toLowerCase().includes(query)).map(c => {
      const row = button('', () => openChat(c.id), 'conversation-row');
      if (current === c.id) row.setAttribute('aria-current', 'true');
      const last = c.messages.at(-1);
      const face=node('span','','conversation-avatar');
      paintFace(face,c,'peer');
      const copy=node('div',undefined,'conversation-copy');
      copy.append(node('strong',c.name,'conversation-name'),node('span',c.buffer?.length?'[待发送] '+(c.buffer.at(-1).text || '[语音]'):last?describe(last):'还没有消息','conversation-preview'));
      row.append(face,copy,node('time',last?shortTime(last.time):'','conversation-time'));
      return row;
    });
    $('chats').replaceChildren(...(rows.length ? rows : [node('p', '没有匹配的会话', 'empty')]));
  }
  function openChat(id) {
    cancelRecording();
    if (current && chats.has(current) && stage.clientHeight) positions.set(current, stage.scrollTop);
    current = id;
    writeLocal('current', id);
    if (desktopEvents()) poll(id);
    selected = null;
    $('home').dataset.view='detail'; $('rail').inert=true; $('room').inert=false;
    $('tray').hidden=true; voiceMode(false);
    input.value = drafts.get(id) ?? readLocal('draft-' + id) ?? '';
    resizeInput();
    renderList();
    renderRoom();
    stage.scrollTop = positions.get(id) ?? stage.scrollHeight;
    refreshLatest();
  }
  function resource(m) {
    if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.blob));
    return urls.get(m.id);
  }
  function picture(m) {
    const el = node('img');
    el.alt = describe(m);
    el.src = resource(m);
    return el;
  }
  const controls=window.bubbleControls({node,button,stage,toast,resource});
  const expanded=new Set();
  const copyText=m=>m.text || m.transcript || '';
  function selectedItems(chat) {
    const staged=(chat.buffer||[]).map(m=>({...m,role:'user',time:m.time||chat.updated,staged:true}));
    return [...chat.messages,...staged].filter(m=>selected.has(m.id));
  }
  async function copy(text) {
    if (!text) return toast('这条消息还没有可复制的文字');
    try {await navigator.clipboard.writeText(text);toast('已复制');}
    catch {
      show('手动复制');
      const area=node('textarea');area.value=text;area.readOnly=true;area.rows=6;
      content.append(area);area.select();
    }
  }
  function bindBubble(row,bubble,m,chat,staged=false) {
    if (selected) {
      const pick=button(selected.has(m.id)?'●':'○',null,'pick');
      pick.setAttribute('aria-label','选择消息');
      pick.setAttribute('aria-pressed',selected.has(m.id));
      row.classList.toggle('chosen',selected.has(m.id));
      row.append(pick);
      row.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();
        if(selected.has(m.id))selected.delete(m.id);else selected.add(m.id);
        renderRoom();
      },true);
      bubble.inert=true;
      return;
    }
    const actions=[];
    if(m.kind==='voice') actions.push({icon:'📝',label:'转文字',run:()=>{
      if(expanded.has(m.id))expanded.delete(m.id);
      else {
        expanded.add(m.id);
        if(!copyText(m) && !m.needsText && tools.config.speech?.url && !recognizing.has(m.id)) {
          convertVoice(chat.id,m,false,staged,true);
          return;
        }
      }
      renderRoom();
    }});
    actions.push({icon:'📋',label:'复制',run:()=>{
      const range=getSelection();
      const fragment=range?.anchorNode && bubble.contains(range.anchorNode) && bubble.contains(range.focusNode)?range.toString():'';
      copy(fragment||copyText(m));
    }},{icon:'☑️',label:'多选',run:()=>{selected=new Set([m.id]);renderRoom();}});
    controls.attach(bubble,actions);
  }
  function voiceBubble(m,chat,staged) {
    const stack=node('div',undefined,'voice-stack');
    const bubble=node('div',undefined,'message-bubble bubble voice');
    bubble.append(controls.player(m));
    stack.append(bubble);
    const active=recognizing.has(m.id);
    if(expanded.has(m.id) || m.needsText || active) {
      const card=node('div',undefined,'message-bubble voice-transcript');
      const hint=tools.config.speech?.url?m.error || '转写已中断，请重试':
        tools.enabled?'请在设置里配置语音转文字':'离线版只能保留语音';
      card.append(node('div',active?'正在转写…':copyText(m)||hint,'voice-copy'));
      const ops=node('div',undefined,'voice-ops');
      if(!active && !copyText(m)) {
        if(tools.config.speech?.url)ops.append(button('重试转写',()=>convertVoice(chat.id,m,!!m.convert,staged,!m.needsText)));
        else if(tools.enabled)ops.append(button('设置转写',()=>tools.settings(true)));
      }
      if(m.needsText) ops.append(button('保留语音',()=>keepVoice(chat.id,m)));
      else if(!active) ops.append(button('▲ 收起',()=>{expanded.delete(m.id);renderRoom();},'voice-close'));
      card.append(ops);
      stack.append(card);
    }
    return stack;
  }
  function renderRow(m, chat) {
    const mine = m.role === 'user';
    const row = node('div', undefined, 'message-row row' + (mine ? ' is-mine mine' : ''));
    row.id = 'msg-' + m.id;
    let bubble = node('div', undefined, 'message-bubble bubble ' + m.kind);
    if (m.kind === 'voice') {
      bubble=voiceBubble(m,chat,false);
    } else if (m.blob) {
      const view = button('', () => preview(m));
      view.append(picture(m));
      bubble.append(view);
    } else bubble.textContent = m.text;
    const time = node('time', (m.saved ? '★ ' : '') + shortTime(m.time) + (m.role === 'user' && m.kind !== 'text' && !m.sent ? ' · 仅本机' : ''));
    time.dateTime = new Date(m.time).toISOString();
    row.append(bubble,time);
    bindBubble(row,bubble,m,chat);
    return row;
  }
  const atBottom = () => stage.scrollHeight - stage.clientHeight - stage.scrollTop < 52;
  function refreshLatest() { $('latest').hidden = atBottom(); }
  function status() {
    const chat = chats.get(current);
    const busy = pending.has(current) || !!chat?.wait;
    const typed=$('talk').hidden && !!input.value.trim(), count=chat?.buffer?.length||0;
    const voice=chat?.buffer?.some(p=>p.kind==='voice');
    const waiting=chat?.buffer?.some(p=>p.needsText || recognizing.has(p.id));
    $('send').hidden = !typed && !count;
    $('send').disabled=busy || recording || (!typed && waiting);
    $('composer').classList.toggle('has-text',!!typed || !!count);
    $('send').querySelector('use').setAttribute('href',typed?'#arrow':'#check');
    $('send').setAttribute('aria-label',typed?'暂存消息':'确认发送');
    $('more').hidden=!!typed;
    $('send').title=typed?'暂存一段':'确认发送整轮';
    for (const id of ['attach', 'record', 'emoji']) $(id).disabled = busy;
    const voiceHint=waiting?(chat.buffer.some(p=>recognizing.has(p.id))?'正在转写…':'语音待处理 · 可保留语音或移除'):
      voice && chat.buffer.every(p=>!p.text)?'仅本机 · 长按可转文字 · 点 ✓ 加入聊天':'';
    const info = busy ? (pending.get(current)==='stage'?'': '正在等待回复…') : voiceHint || (count ? '已暂存 '+count+' 段 · 点气泡修改，点 ✓ 发送' : chat?.issue);
    $('notice').hidden = !info;
    $('notice').textContent = info || '';
  }
  function renderRoom() {
    controls.close();
    const chat = chats.get(current);
    const top = stage.scrollTop, follow = atBottom();
    $('name').textContent = chat.name;
    paintFace($('initial'),chat,'peer'); paintFace($('self'),chat,'self');
    $('mode').textContent = (mode==='custom'?'自定义':tools.label);
    tools.paint(chat);
    const nodes = [];
    let previous;
    for (const m of chat.messages) {
      if (day(m.time) !== previous) {
        previous = day(m.time);
        if (previous!==day(Date.now()) || nodes.length) nodes.push(node('div', previous, 'day'));
      }
      nodes.push(renderRow(m, chat));
    }
    if (!nodes.length) nodes.push(node('p', '写下第一句话吧', 'empty'));
    $('messages').replaceChildren(...nodes);
    showBuffer(chat); if(selected) $('tray').hidden=true;
    $('composer').hidden = !!selected;
    $('selection').hidden = !selected;
    if (selected) {
      const items = selectedItems(chat);
      $('selection').firstElementChild.textContent = '已选 ' + items.length;
      $('copy').disabled = !items.some(copyText);
      $('shot').disabled = !items.length;
      $('save').disabled = !items.length || items.some(m=>m.staged);
      $('save').textContent = items.length && items.every(m => m.saved) ? '移出小录' : '收入小录';
    }
    status();
    stage.scrollTop = follow && !selected ? stage.scrollHeight : top;
    refreshLatest();
  }
  function resizeInput() {
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
  }
  // 外部接入只带同一会话、同一接入下的文字。附件必须逐次确认。
  async function reply(chat,text,clientInputId,image,parts) {
    if (mode === 'local') {
      if (/表情|分段/.test(text)) return [{kind:'text',text:'先说一句。'},{kind:'sticker',text:'🌱'},{kind:'text',text:'换个气泡，接着说。'}];
      return '这句话已经记在当前会话里。\n\n试试发「分段」，看看文字和表情怎样一起出现。';
    }
    // Legacy unsolicited events used their event ID as the turn ID, but
    // did not carry trusted source metadata. Keep those on this device.
    const history = chat.messages.filter(m => (m.kind==='text' || (m.kind==='voice' && m.sent && m.text)) && m.channel===tools.config.channel &&
      m.turnId!==clientInputId && (!m.eventId || m.originKnown || m.turnId!==m.eventId))
      .slice(-19).map(m=>({role:m.role==='agent'?'assistant':'user',content:m.text}));
    if (!image) history.push({role:'user',content:text});
    const args = {conversationId:chat.id,clientInputId,text,history,parts};
    if (mode==='custom') {
      const signal = AbortSignal.timeout(60000);
      const timeout = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once:true }));
      return {reply:await Promise.race([config.reply({...args,signal}),timeout])};
    }
    if (image) args.image = await tools.dataURL(image);
    return tools.call('chat',args);
  }
  function paragraphs(text) {
    return (text.includes('~~~') || text.includes(String.fromCharCode(96).repeat(3))?[text]:text.split(/\r?\n[ \t]*\r?\n+/)).map(s=>s.trim()).filter(Boolean);
  }
  function normalize(value) {
    let parts = value;
    if (typeof value==='string') {
      const split = paragraphs(value);
      // Keep long plain-text replies intact, including their original spacing.
      parts = (split.length>128 ? [value] : split).map(text=>({kind:'text',text}));
    }
    if (!Array.isArray(parts) || !parts.length || parts.length>128) throw new Error('reply');
    return parts.map(({kind,text,blob,dataUrl})=>{
      if (['text','sticker'].includes(kind) && typeof text==='string' && text.trim()) return {kind,text};
      if (dataUrl && /^data:(image\/(jpeg|png|gif|webp)|audio\/(mpeg|mp4|ogg|webm|wav));base64,/.test(dataUrl)) {
        const [prefix,base64]=dataUrl.split(',');
        blob = new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:prefix.slice(5,-7)});
      }
      if (blob instanceof Blob && blob.size && blob.size<=limit &&
          ((['image','sticker'].includes(kind) && isPhoto(blob)) || (kind==='voice' && blob.type.startsWith('audio/')))) return kind==='voice'?{kind,blob,transcript:typeof text==='string'?text.slice(0,12000):''}:{kind,blob};
      throw new Error('part');
    });
  }
  // Bind each warning to its own input. For an old store, the last input
  // is the only one that could have left a visible warning.
  function unconfirmed(c,turnId,issue) {
    if (c.wait?.id!==turnId) return;
    delete c.wait;
    c.issue=issue;
    c.issueTurn=turnId;
    // A POST can still arrive after its connection failed. Only retry reads.
    if (desktopEvents()) c.checkUntil=Date.now()+310000;
  }
  async function receive(id,event) {
    const {clientInputId,eventId,issue} = event;
    const turnId = clientInputId || eventId;
    const chat=chats.get(id);
    if (!chat || (eventId && (chat.lastEvent===eventId || chat.messages.some(m=>m.eventId===eventId)))) return;
    const input=clientInputId && chat.messages.find(m=>m.turnId===clientInputId && m.role==='user');
    if (clientInputId && !input) throw new Error('unknown');
    const channel=eventId ? event.channel || null : input?.channel;
    if (eventId && event.conversationId!==id) throw new Error('source');
    if (eventId && input && input.channel && channel && input.channel!==channel) throw new Error('source');
    const parts = issue ? [] : normalize(event.reply);
    await change(id,c=>{
      c.updated = Date.now();
      if (eventId) c.lastEvent=eventId;
      let latest;
      for(let i=c.messages.length-1;i>=0;i--) {
        const m=c.messages[i];
        if (m.role==='user' && m.channel!==undefined) { latest=m.turnId; break; }
      }
      if (!issue && channel===tools.config.channel && (clientInputId ? latest===clientInputId : event.usage)) {
        c.measurement = event.usage ? {...event.usage,channel}:null;
      }
      if (clientInputId && (c.wait?.id===clientInputId ||
          (!c.wait && c.issue && (c.issueTurn || latest)===clientInputId))) {
        delete c.wait;
        c.issue=issue||'';
        c.issueTurn=issue?clientInputId:null;
        delete c.checkUntil;
      }
      parts.forEach((part,partIndex)=>c.messages.push({...part,id:uid(),turnId,eventId,partIndex,role:'agent',
        channel,originKnown:!!channel,time:c.updated}));
    });
  }
  const polling = new Set(), retryReads = new Set(), followUp = new Set();
  function desktopEvents() { return mode==='api' && !tools.native; }
  // Read after a lost response without replaying the original chat request.
  // Persist each event before ACK. A lost ACK is safe to retry after reload.
  async function poll(id) {
    if (!chats.has(id)) return;
    if (polling.has(id)) { followUp.add(id); return; }
    polling.add(id);
    try {
      if (desktopEvents()) {
        for (let count=0;count<16;count++) {
          const event = await tools.call('events',{chat:id});
          if (!event.eventId) break;
          await receive(id,event);
          await tools.call('ack',{eventId:event.eventId,chat:id});
          if (count===15) followUp.add(id);
        }
        retryReads.delete(id);
      }
    } catch (e) {
      if (e.message==='stale') toast('接入已变化，请刷新。');
      else retryReads.add(id);
    } finally {
      polling.delete(id);
      if (followUp.delete(id) && !document.hidden) setTimeout(()=>poll(id),50);
      const wait=chats.get(id)?.wait;
      if (wait && !pending.has(id) && Date.now()>wait.until) {
        await change(id,c=>unconfirmed(c,wait.id,'回复未确认，已保留输入，请核对后再发送。')).catch(problem);
      }
    }
  }
  async function reconcile(id,turnId,error) {
    if (desktopEvents() && error.message!=='conflict') {
      // Keep the wait while the server is still processing this exact turn.
      try {
        const receipt=await tools.call('receipt',{chat:id,clientInputId:turnId});
        await poll(id);
        if (receipt.state==='pending' || chats.get(id)?.wait?.id!==turnId) return;
      } catch { retryReads.add(id); }
    }
    const issue=error.message==='conflict'?'发送编号与已有内容冲突，请核对记录。':
      '回复未确认，输入已保存。请检查接入设置，页面不会自动重发。';
    await change(id,c=>unconfirmed(c,turnId,issue));
  }
  // 每段先落在当前聊天的待发送区，确认时统一分配 turnId。
  function showBuffer(chat) {
    const rows = (chat.buffer || []).map(part => {
      const row=node('div',undefined,'message-row row mine is-mine');
      const voice=part.kind==='voice';
      const item=voice?voiceBubble(part,chat,true):button(part.text,()=>review(part),'message-bubble');
      if (!voice && part.blob) item.prepend(picture(part));
      row.append(node('small','待发送'));
      if(voice && !selected) {
        const remove=button('×',()=>removeVoice(chat.id,part),'voice-remove');
        remove.setAttribute('aria-label','移除语音');row.append(remove);
      }
      row.append(item);
      bindBubble(row,item,part,chat,true);
      return row;
    });
    $('buffer').replaceChildren(...rows);
    $('buffer').hidden = !rows.length;
  }
  function review(part) {
    const id=current;
    show('待发送');
    const editor=node('textarea');
    editor.rows=4;editor.value=part.text;editor.maxLength=12000;
    const update = async remove => {
      if (!remove && !editor.value.trim()) return editor.focus();
      try {
        await change(id,c=>{
          c.buffer=c.buffer.flatMap(v=>v.id!==part.id?[v]:remove?[]:[{...v,text:editor.value.trim()}]);
        });
        panel.close();
      } catch (err) {problem(err);}
    };
    content.append(editor,button('保存修改',()=>update(false),'primary'),button('移除这一段',()=>update(true),'danger'));
  }
  async function sendText(event,image=null,caption='') {
    event.preventDefault();
    const id=current,original=$('talk').hidden?input.value:'',chat=chats.get(id);
    if (selected || recording || pending.has(id) || chat.wait) return;
    if(writes.has(id)) {
      try {await writes.get(id);} catch {return;}
      if(current!==id || pending.has(id) || chats.get(id).wait || selected || recording)return;
    }
    const waiting=chats.get(id).buffer || [];
    const value=image?caption.trim()||'请描述这张图片。':original.trim();
    const added=value ? (readLocal('split')==='off'||image?[value]:paragraphs(value)).map(text=>({
      kind:image?'image':'text',id:uid(),text,blob:image,channel:tools.config.channel
    })) : [];
    const pieces=waiting.concat(added);
    if (!pieces.length) return;
    if (pieces.filter(v=>v.kind==='image').length>1) return toast('请先发送已有图片，一轮最多上传一张。');
    const parts=pieces.map(v=>v.text).filter(Boolean),text=parts.join('\n\n');
    if (pieces.length>128 || text.length>12000) return toast('每轮最多 128 段、12000 字，请拆开发送。');
    if (added.length) {
      pending.set(id,'stage'); status();
      try {
        await change(id,c=>{c.buffer=(c.buffer||[]).concat(added);});
        if (image) panel.close();
        else if ((drafts.get(id)??readLocal('draft-'+id))===original) {
          draft(id,'');
          if(current===id){input.value='';resizeInput();}
        }
        if(current===id) {
          stage.scrollTop=stage.scrollHeight;
          if(!image) input.focus();
        }
      } catch(e){problem(e);}
      finally {pending.delete(id); if(current===id)status();}
      return;
    }
    if (pieces.some(p=>p.needsText || recognizing.has(p.id))) return;
    image=pieces.find(v=>v.kind==='image')?.blob;
    if (image && mode!=='api') return toast('待发送图片需要可看图的服务。请先在设置接入或移除图片。');
    if (pieces.some(v=>v.text && v.channel!==tools.config.channel) && !confirm('接入已变化，将待发送内容交给当前服务？')) return;
    const turnId=uid();
    pending.set(id,turnId);status();
    try {
      await change(id,c=>{
        c.updated=Date.now();
        const base={turnId,channel:tools.config.channel,role:'user',time:c.updated};
        let partIndex=0;
        for(const part of pieces){
          if(part.kind==='voice') {
            c.messages.push({...base,id:part.id,partIndex:partIndex++,kind:'voice',blob:part.blob,
              duration:part.duration,peaks:part.peaks,text:part.text,transcript:part.transcript,sent:!!part.text});
            continue;
          }
          if(part.blob)c.messages.push({...base,id:part.id,partIndex:partIndex++,kind:'image',blob:part.blob,sent:true});
          c.messages.push({...base,id:uid(),partIndex:partIndex++,kind:'text',text:part.text});
        }
        c.buffer=[];
        if(!text) return;
        c.wait={id:turnId,until:Date.now()+(mode==='api'&&!tools.native?310000:80000)};
        c.issue=''; c.issueTurn=null; delete c.checkUntil;
      });
      if(current===id) stage.scrollTop=stage.scrollHeight;
      if (!text) return;
      try {
        const result=await reply(chats.get(id),text,turnId,image,parts);
        if (result.queued) await poll(id);
        else await receive(id,{clientInputId:turnId,reply:mode==='local'?result:result.reply,usage:result.usage});
      } catch (error) {
        await reconcile(id,turnId,error);
      }
    } catch(e){problem(e);}
    finally {pending.delete(id);if(current===id) status();}
  }
  async function addMedia(id, part) {
    if (pending.has(id) || chats.get(id).wait) return toast('请等本轮回复结束后再添加。');
    if (part.blob && (!part.blob.size || part.blob.size > limit)) return toast('文件需大于 0 且不超过 8 MiB。');
    const turnId = uid();
    try {
      await change(id, chat => {
        chat.updated = Date.now();
        chat.messages.push({ ...part, id: turnId, turnId, partIndex: 0, role: 'user', time: chat.updated });
      });
      if (current === id) { panel.close(); stage.scrollTop = stage.scrollHeight; }
    } catch (e) { problem(e); }
  }
  function editChat(create) {
    const chat = chats.get(current);
    show(create ? '新建会话' : '设置备注与分组');
    const form = node('form');
    function field(name, value, max) {
      const label = node('label', name), el = node('input');
      el.value = value; el.maxLength = max; label.append(el); form.append(label);
      return el;
    }
    const name = field(create?'会话名称':'本机备注', create ? '' : chat.name, 32);
    name.required = true;
    const category = field('分组（可选）', create ? '' : chat.group, 18);
    const submit = node('button', '保存', 'primary');
    form.append(submit); content.append(form); name.focus();
    form.onsubmit = async e => {
      e.preventDefault();
      if (!name.value.trim()) return name.focus();
      submit.disabled = true;
      const fields = { name: name.value.trim(), group: category.value.trim() };
      try {
        if (create) {
          const next = { ...blank(fields.name), ...fields };
          next.revision = await store.put(next);
          chats.set(next.id, next); group = ''; $('filter').value = '';
          openChat(next.id);
        } else {
          group = '';
          await change(chat.id, c => Object.assign(c, fields));
        }
        panel.close();
      } catch (err) { problem(err); }
      finally { submit.disabled = false; }
    };
  }
  function jump(id) {
    panel.close();
    const row = $('msg-' + id);
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    row.classList.add('focus');
    setTimeout(() => row.classList.remove('focus'), 1600);
  }
  function find(saved = false) {
    const chat = chats.get(current);
    show(saved ? '小录' : '查找聊天记录', true);
    const query = node('input'), results = node('div');
    query.type = 'search'; query.placeholder = '搜索当前会话'; query.setAttribute('aria-label', query.placeholder);
    content.append(query, results);
    function refresh() {
      const term = query.value.trim().toLowerCase();
      const matches = chat.messages.filter(m => (!saved || m.saved) && describe(m).toLowerCase().includes(term));
      results.replaceChildren(...matches.reverse().map(m => {
        const row = button('', () => jump(m.id), 'result');
        row.append(node('small', day(m.time) + ' ' + shortTime(m.time)), node('p', describe(m).slice(0, 120)));
        return row;
      }));
      if (!matches.length) results.append(node('p', term ? '未找到匹配的消息' : saved ? '多选消息后点「收入小录」即可保存。' : '还没有消息', 'empty'));
    }
    query.oninput = refresh; refresh(); query.focus();
  }
  function preview(m) {
    show(m.kind === 'sticker' ? '表情包' : '图片');
    const img = picture(m); img.className = 'full';
    const download = tools.download(m.blob,'保存图片','chat-' + m.id + '.' + m.blob.type.split('/')[1]);
    content.append(img, button('定位到消息', () => jump(m.id)), download);
  }
  function gallery() {
    show('聊天图片', true);
    const images = chats.get(current).messages.filter(m => m.kind === 'image');
    const grid = node('div', undefined, 'grid');
    if (!images.length) content.append(node('p', '这个会话里还没有图片。', 'empty'));
    for (const m of images.reverse()) {
      const item = button('', () => preview(m));
      item.append(picture(m)); grid.append(item);
    }
    content.append(grid);
  }
  function customize() {
    show('当前聊天外观',true);
    tools.customize(chats.get(current));
  }
  function contextBox(chat) {
    const area = node('section',undefined,'usage');
    const sample=chat.measurement?.channel===tools.config.channel ? chat.measurement:null;
    const used=sample?.used,limit=sample?.limit || tools.config.limit;
    const format=n=>n>=1000000?(n/1000000).toFixed(1)+'m':n>=1000?(n/1000).toFixed(1)+'k':String(n);
    const known=Number.isSafeInteger(used) && used>=0;
    let label='等待更新',detail=mode==='local'?'本地示例不调用模型':'等待服务返回用量';
    if (known && Number.isSafeInteger(limit) && limit>0) {
      const percent=Math.min(100,Math.round(100*used/limit));
      label=percent+'% 已用（剩余 '+(100-percent)+'%）';
      detail=format(used)+' / '+format(limit)+' 标记';
    } else if (known) {
      label=format(used)+' 标记已用';detail='可在设置填写窗口上限';
    } else if (limit) detail='窗口上限 '+format(limit)+' 标记';
    area.append(node('small','当前信息窗口'),node('p',label),node('small',detail));
    return area;
  }
  function menu() {
    const chat=chats.get(current),last=chat.messages.at(-1);
    show(config.title,true);
    panel.classList.add('conversation-menu');
    const identity=button('',()=>{panel.close();$('back').click();},'identity');
    const copy=node('div',undefined,'conversation-copy');
    copy.append(node('strong',chat.name,'conversation-name'),node('span',last?describe(last):'还没有消息','conversation-preview'));
    const face=node('span',initial(chat.name),'conversation-avatar');
    paintFace(face,chat,'peer');
    identity.append(face,copy,node('span','›'));
    const remark=button('✎ 设置备注',()=>editChat(false),'remark');
    remark.append(node('small','仅本机'));
    const categories=node('div',undefined,'categories');
    for(const name of new Set([...chats.values()].map(c=>c.group).filter(Boolean))) {
      categories.append(button((name===chat.group?'✓ ':'')+name,async()=>{
        try {await change(chat.id,c=>{c.group=name===chat.group?'':name;});menu();} catch(e){problem(e);}
      }));
    }
    categories.append(button('＋ 新建分组',()=>editChat(false),'dashed'));
    const item=(icon,label,run,id)=>{
      const el=button(label,run,'module');
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      const use=document.createElementNS(svg.namespaceURI,'use');use.setAttribute('href','#'+icon);svg.append(use);
      if(id)el.id=id;
      el.prepend(svg);return el;
    };
    content.append(node('small','对话'),identity,remark,node('small','会话分组'),categories,node('small','模块'),
      item('find','查找聊天记录',()=>find(),'search'),item('folder','小录',()=>find(true)),
      item('photo','图片',gallery),item('theme','当前聊天外观',customize),
      item('tune','设置',tools.settings),contextBox(chat));
  }
  const isPhoto = file => /^image\/(jpeg|png|webp|gif)$/.test(file.type);
  let fileTarget;
  function pickFile(kind) {
    fileTarget = { id: current, kind };
    $('file').value = '';
    $('file').click();
  }
  $('file').onchange = async () => {
    const source = $('file').files[0], { id, kind } = fileTarget;
    let file=source;
    if (!file || id !== current) return;
    if (!isPhoto(file) || file.size > limit) return toast('请选择 8 MiB 以内的 JPEG、PNG、WebP 或 GIF。');
    const photo = new Image(), url = URL.createObjectURL(file);
    try {
      // 复制选中的字节，避免系统文件选择器的临时 URI 在重启后失效。
      file = new Blob([await source.arrayBuffer()],{type:source.type});
      photo.src = url;
      await photo.decode();
      if (id !== current) return;
      show(kind === 'image' ? '添加图片' : '添加表情包');
      photo.className = 'full';
      // 预览关闭后立即释放临时 URL，正式消息使用自己的引用。
      panel.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
      content.append(photo, node('small', '选择「添加到聊天」只保存在本机。'),
        button('添加到聊天', () => addMedia(id, { kind, blob: file }), 'primary'));
      if (kind==='image' && mode==='api') {
        const caption=node('input'); caption.placeholder='想问这张图的什么？';caption.maxLength=1000;
        content.append(node('small','暂存后可继续写字，点 ✓ 才上传图片和问题。需接入支持图片的服务。'),caption,
          button('暂存图片，点 ✓ 后发给服务',e=>sendText(e,file,caption.value)));
      }
    } catch { URL.revokeObjectURL(url); toast('图片无法打开，请换一张。'); }
  };
  function stickers() {
    show('表情包');
    const id = current, grid = node('div', undefined, 'grid');
    for (const text of ['🌱','☕','🌷','🥳','🥹','🫶','🐱','🌥️','🌙']) {
      grid.append(button(text, () => addMedia(id, { kind: 'sticker', text })));
    }
    const seen = new Set();
    for (const m of chats.get(id).messages) {
      if (m.kind !== 'sticker' || !m.blob || seen.has(m.source || m.id)) continue;
      const source = m.source || m.id;
      seen.add(source);
      const item = button('', () => addMedia(id, { kind: 'sticker', blob: m.blob, source }));
      item.append(picture(m)); grid.append(item);
    }
    content.append(grid, button('从图片添加表情包', () => pickFile('sticker')), node('small', '表情只保存在当前会话。'));
  }
  let recording=false;
  const recognizing=new Map();
  function voiceMode(on) {
    $('talk').hidden=!on;
    $('record').querySelector('use').setAttribute('href',on?'#keyboard':'#wave');
    input.parentElement.hidden=on;
    $('record').setAttribute('aria-label',on?'切换文字':'切换语音');
    $('tray').hidden=true;
    if(!on) resizeInput();
    status();
  }
  function forgetAudio(id) {
    const url=urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
  }
  // A result may only update the exact pending item that requested it.
  function editVoice(chat,part,update) {
    return change(chat,c=>{
      c.buffer=(c.buffer||[]).flatMap(v=>{
        if (v.id!==part.id || v.kind!=='voice') return [v];
        const next=update(v);
        return next?[next]:[];
      });
    });
  }
  async function removeVoice(chat,part) {
    recognizing.delete(part.id);expanded.delete(part.id);
    try {await editVoice(chat,part,()=>null);forgetAudio(part.id);}
    catch(e){problem(e);}
  }
  async function keepVoice(chat,part) {
    recognizing.delete(part.id);expanded.delete(part.id);
    try {await editVoice(chat,part,v=>({...v,needsText:false,error:'',convert:false}));}
    catch(e){problem(e);}
  }
  async function convertVoice(chat,part,asText,staged=true,preview=false) {
    if (recognizing.has(part.id) || (staged && pending.has(chat))) return;
    if (!staged && !chats.get(chat)?.messages.some(m=>m.id===part.id))return;
    const speech=tools.config.speech;
    const job={};
    recognizing.set(part.id,job);
    const live=()=>recognizing.get(part.id)===job;
    if (chat===current) renderRoom();
    let text=copyText(part), error='';
    try {
      if (!text) {
        const audio=await tools.dataURL(part.blob);
        if (!live()) return;
        const result=await tools.call('transcribe',{audio,speechRev:speech.rev});
        if (!result.text?.trim()) throw new Error('empty');
        text=result.text.trim();
      }
    } catch(e) {
      error=e.message==='stale'?'转写设置已变化，请刷新后重试':
        e.message==='empty'?'未识别到文字':e.message==='format'?'接口不支持这段录音的格式':
        e.message==='length'?'转写超过 12000 字':/^HTTP [0-9]{3}$/.test(e.message)?
          '转写接口返回 '+e.message:'转写失败，请检查网络和接口';
    }
    if (!live()) return;
    try {
      if (preview) {
        // A transcript opened from the menu stays local, including on old messages.
        await change(chat,c=>{
          const target=staged?'buffer':'messages';
          c[target]=(c[target]||[]).map(m=>live() && m.id===part.id && m.kind==='voice'?
            {...m,transcript:error?'':text,error}:m);
        });
        return;
      }
      await editVoice(chat,part,v=>{
        if (!live()) return v;
        if (error) return {...v,needsText:true,convert:asText,error};
        if (asText) return {kind:'text',id:v.id,text,channel:v.channel};
        return {...v,text,needsText:false,error:''};
      });
      if (asText && !error) {expanded.delete(part.id);forgetAudio(part.id);}
    } catch(e) {problem(e);}
    finally {
      if (live()) {
        recognizing.delete(part.id);
        if (chat===current) renderRoom();
      }
    }
  }
  async function stageVoice(chat,blob,duration,convert,peaks) {
    const speech=tools.config.speech;
    const needsText=convert || !!(speech?.url && speech.auto);
    const part={id:uid(),kind:'voice',text:'',blob,duration,peaks,time:Date.now(),channel:tools.config.channel,needsText,convert};
    pending.set(chat,'stage');
    try {
      await change(chat,c=>{c.buffer=[...(c.buffer||[]),part];});
      if (chat===current) stage.scrollTop=stage.scrollHeight;
    } catch(e) {problem(e);return;}
    finally {pending.delete(chat);if(chat===current)status();}
    if (needsText && speech?.url) convertVoice(chat,part,convert);
  }
  const cancelRecording=window.installVoice({
    target:()=>!panel.open && !selected && !pending.has(current) && !chats.get(current)?.wait &&
      $('home').dataset.view==='detail' ? current:null,
    store:stageVoice,toast,busy:value=>{recording=value;status();}
  });
  document.addEventListener('play',e=>{
    if (e.target.tagName==='AUDIO') {
      for (const audio of document.querySelectorAll('audio')) if (audio!==e.target) audio.pause();
    }
  },true);
  $('shot').onclick = async () => {
    const chat=chats.get(current);
    try {await tools.screenshot(chat,selectedItems(chat));}
    catch {toast('请减少消息数量，或检查图片能否打开。');}
  };
  $('copy').onclick=()=>copy(selectedItems(chats.get(current)).map(copyText).filter(Boolean).join('\n'));
  $('save').onclick = async () => {
    const id = current, ids = new Set(selected);
    const saved = $('save').textContent === '收入小录';
    try {
      await change(id, c => { c.messages = c.messages.map(m => ids.has(m.id) ? { ...m, saved } : m); });
      if (current === id) { selected = null; renderRoom(); toast(saved ? '已收入小录' : '已移出小录'); }
    } catch (err) { problem(err); }
  };
  $('cancel').onclick = () => { selected = null; renderRoom(); };
  $('record').onclick = () => {
    if(recording) cancelRecording();
    voiceMode($('talk').hidden);
  };
  $('more').onclick=()=>{ $('tray').hidden=!$('tray').hidden; $('more').setAttribute('aria-expanded',!$('tray').hidden); };
  $('garden-entry').onclick=()=>tools.garden(); $('album').onclick=gallery;
  $('avatars').onclick=customize;
  input.onfocus=()=>{$('tray').hidden=true;};
  $('attach').onclick = () => pickFile('image');
  $('emoji').onclick = stickers;
  $('menu').onclick = menu;
  $('preferences').onclick=()=>tools.settings();
  $('dismiss').onclick = () => panel.close();
  panel.onclose = () => {
    if (panel.open) return;
    document.body.append($('toast'));
    content.replaceChildren();
  };
  window.addEventListener('pagehide', () => panel.close());
  $('add').onclick = () => editChat(true);
  $('filter').oninput = renderList;
  $('back').onclick = () => { controls.close();cancelRecording(); positions.set(current, stage.scrollTop); $('home').dataset.view='list';$('room').inert=true;$('rail').inert=false;renderList(); };
  $('latest').onclick = () => { stage.scrollTop = stage.scrollHeight; };
  stage.onscroll = refreshLatest;
  $('composer').onsubmit = sendText;
  input.oninput = () => { draft(current, input.value); resizeInput(); status(); };
  input.onkeydown = e => {
    if (!matchMedia('(pointer: coarse)').matches && e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault(); $('composer').requestSubmit();
    }
  };
  document.title = config.title;
  $('home').inert = true;
  try {
    tools=window.chatTools({speechChanged:()=>renderRoom(),node,button,content,show,panel,toast,currentChat:()=>chats.get(current),change,readLocal,writeLocal});
    await tools.init();
    mode=config.reply?'custom':tools.config.mode!=='local'?'api':'local';
    scope=config.storage+':'+(tools.enabled?'api':mode);
    // 沿用旧版本在这个浏览器最后使用的本机库，不复制或合并两套记录。
    if (tools.enabled) {
      const [localKey,apiKey]=['local','api'].map(m=>config.storage+':'+m);
      try {
        if (localStorage.getItem(config.storage+':service-store')==='local' ||
          (!readLocal('current') && localStorage.getItem(localKey+':current'))) {
          localStorage.setItem(config.storage+':service-store','local');
          scope=localKey;
        } else scope=apiKey;
      } catch { /* Storage preference is optional. */ }
    }
    $('mode').onclick=tools.settings;
    $('privacy').lastElementChild.textContent=mode==='custom'?'自定义接入':tools.label+' · 记录保存在本机';
    store = await window.openChatStore(scope);
    const first = { ...blank(config.name, tools.config.mode==='local' && mode!=='custom' && config.sample), revision: 0 };
    for (const chat of await store.readOrCreate(first)) chats.set(chat.id, chat);
    const last = readLocal('current');
    openChat(chats.has(last) ? last : chats.keys().next().value);
    $('home').inert = false;
    const refresh = (resume=false) => {
      if (document.hidden) return;
      for (const c of chats.values()) {
        if (c.wait || retryReads.has(c.id) || (desktopEvents() &&
            (c.checkUntil>Date.now() || (resume && (c.issue || c.id===current)) || (c.id===current && tools.config.mode==='webhook')))) poll(c.id);
      }
    };
    setInterval(refresh,2500);
    for (const c of chats.values()) if (c.id!==current && (c.wait || c.issue)) poll(c.id);
    document.addEventListener('visibilitychange',()=>refresh(true));
    window.addEventListener('online',()=>refresh(true));
  } catch {
    $('home').replaceChildren(node('p', '无法打开本机记录。请允许浏览器使用 IndexedDB，或在此目录运行 node serve.mjs 后访问本机地址。', 'empty'));
  }
})();
