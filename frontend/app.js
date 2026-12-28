'use strict';
(async () => {
  const config = window.ChatHomeConfig;
  const mode = config.reply ? 'custom' : window.chatHomeBridge ? 'api' : 'local';
  const labels = { local: '本地示例', api: '模型接口 · 仅文字', custom: '自定义接口 · 仅文字' };
  const scope = config.storage + ':' + mode;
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
    panel.classList.toggle('drawer', drawer);
    if (!panel.open) panel.showModal();
  }
  function problem(error) {
    toast(error.message?.startsWith('此聊天') ? error.message : '本机保存失败，请检查浏览器存储空间与权限。');
  }
  function blank(name, sample = false) {
    const now = Date.now();
    const chat = { id: uid(), revision: -1, name, group: '', theme: 'green', updated: now, messages: [] };
    if (sample) {
      const turn = uid();
      chat.messages = ['今天想聊点什么？', '我想做一本春天的手账。', '第一张，贴一片刚长出来的新叶。', '再留一页，写今天最想记住的事。']
        .map((text, i) => ({ id: uid(), role: i === 1 ? 'user' : 'agent', kind: 'text', text,
          turnId: i ? turn : uid(), partIndex: i === 3 ? 1 : 0, time: now - (3 - i) * 120000 }));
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
  function renderList() {
    const all = [...chats.values()].sort((a, b) => b.updated - a.updated);
    const groups = [...new Set(all.map(c => c.group).filter(Boolean))];
    if (!groups.includes(group)) group = '';
    $('tabs').hidden = !groups.length;
    $('tabs').replaceChildren(...['', ...groups].map(g => {
      const tab = button(g || '全部', () => { group = g; renderList(); });
      tab.setAttribute('aria-pressed', g === group);
      return tab;
    }));
    const query = $('filter').value.trim().toLowerCase();
    const rows = all.filter(c => (!group || group === c.group) && c.name.toLowerCase().includes(query)).map(c => {
      const row = button('', () => openChat(c.id), 'chat');
      if (current === c.id) row.setAttribute('aria-current', 'true');
      const last = c.messages.at(-1);
      row.append(node('span', initial(c.name), 'avatar'), node('strong', c.name),
        node('time', last ? shortTime(last.time) : ''), node('span', last ? describe(last) : '还没有消息', 'preview'));
      return row;
    });
    $('chats').replaceChildren(...(rows.length ? rows : [node('p', '没有匹配的会话', 'empty')]));
  }
  function openChat(id) {
    if (current && chats.has(current) && stage.clientHeight) positions.set(current, stage.scrollTop);
    current = id;
    writeLocal('current', id);
    selected = null;
    $('home').classList.remove('listing');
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
  function renderRow(m, chat) {
    const mine = m.role === 'user';
    const row = node('div', undefined, 'row' + (mine ? ' mine' : ''));
    row.id = 'msg-' + m.id;
    const stack = node('div', undefined, 'stack');
    const bubble = node('div', undefined, 'bubble ' + m.kind);
    if (m.kind === 'voice') {
      const audio = node('audio');
      audio.controls = true;
      audio.preload = 'metadata';
      audio.src = resource(m);
      bubble.append(audio);
    } else if (m.blob) {
      const view = button('', () => preview(m));
      view.append(picture(m));
      bubble.append(view);
    } else bubble.textContent = m.text;
    const time = node('time', (m.saved ? '★ ' : '') + shortTime(m.time) + (m.role === 'user' && m.kind !== 'text' ? ' · 仅本机' : ''));
    time.dateTime = new Date(m.time).toISOString();
    stack.append(bubble, time);
    row.append(node('span', mine ? '我' : initial(chat.name), 'avatar'), stack);
    if (selected) {
      const pick = button(selected.has(m.id) ? '●' : '○', null, 'pick');
      pick.setAttribute('aria-label', '选择消息');
      pick.setAttribute('aria-pressed', selected.has(m.id));
      row.classList.toggle('chosen', selected.has(m.id));
      row.append(pick);
      row.addEventListener('click', event => {
        event.preventDefault(); event.stopPropagation();
        if (selected.has(m.id)) selected.delete(m.id); else selected.add(m.id);
        renderRoom();
      }, true);
      bubble.inert = true;
    } else {
      let timer;
      const choose = () => { clearTimeout(timer); selected = new Set([m.id]); renderRoom(); };
      bubble.oncontextmenu = event => {
        if (m.kind === 'voice') return;
        event.preventDefault(); choose();
      };
      bubble.onpointerdown = event => {
        if (event.pointerType === 'touch' && m.kind !== 'voice') timer = setTimeout(choose, 550);
      };
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) bubble.addEventListener(type, () => clearTimeout(timer));
    }
    return row;
  }
  const atBottom = () => stage.scrollHeight - stage.clientHeight - stage.scrollTop < 52;
  function refreshLatest() { $('latest').hidden = atBottom(); }
  function status() {
    const chat = chats.get(current);
    const busy = pending.has(current);
    $('send').disabled = busy || !input.value.trim();
    for (const id of ['attach', 'record', 'emoji']) $(id).disabled = busy;
    const info = busy ? '正在等待回复…' : chat?.issue;
    $('notice').hidden = !info;
    $('notice').textContent = info || '';
  }
  function renderRoom() {
    const chat = chats.get(current);
    const top = stage.scrollTop, follow = atBottom();
    document.body.dataset.theme = chat.theme;
    $('name').textContent = chat.name;
    $('initial').textContent = initial(chat.name);
    $('mode').textContent = labels[mode];
    const nodes = [];
    let previous;
    for (const m of chat.messages) {
      if (day(m.time) !== previous) {
        previous = day(m.time);
        nodes.push(node('div', previous === day(Date.now()) ? '今天' : previous, 'day'));
      }
      nodes.push(renderRow(m, chat));
    }
    if (!nodes.length) nodes.push(node('p', '写下第一句话吧', 'empty'));
    $('messages').replaceChildren(...nodes);
    $('composer').hidden = !!selected;
    $('selection').hidden = !selected;
    if (selected) {
      const items = chat.messages.filter(m => selected.has(m.id));
      $('selection').firstElementChild.textContent = '已选 ' + items.length;
      $('copy').disabled = !items.some(m => m.text);
      $('save').disabled = !items.length;
      $('save').textContent = items.length && items.every(m => m.saved) ? '取消收藏' : '收藏';
    }
    status();
    stage.scrollTop = follow && !selected ? stage.scrollHeight : top;
    refreshLatest();
  }
  function resizeInput() {
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
  }
  // 一个请求只带当前会话最近的文字。图片、语音和表情包只写入本机。
  async function reply(chat, text, clientInputId) {
    if (mode === 'local') {
      if (/表情|分段/.test(text)) return [{ kind: 'text', text: '先说一句。' }, { kind: 'sticker', text: '🌱' }, { kind: 'text', text: '换个气泡，接着说。' }];
      if (/手账|春天/.test(text)) return '第一张，贴一片刚长出来的新叶。\n\n再留一页，写今天最想记住的事。';
      return '这句话已经记在当前会话里。\n\n试试发「分段」，看看文字和表情怎样一起出现。';
    }
    const history = chat.messages.filter(m => m.kind === 'text').slice(-20)
      .map(m => ({ role: m.role === 'agent' ? 'assistant' : 'user', content: m.text }));
    const signal = AbortSignal.timeout(60000);
    const args = { conversationId: chat.id, clientInputId, text, history };
    if (mode === 'custom') {
      const timeout = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
      return Promise.race([config.reply({ ...args, signal }), timeout]);
    }
    const res = await fetch('./reply', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal, redirect: 'error' });
    if (!res.ok) throw new Error('reply unavailable');
    return (await res.json()).reply;
  }
  function normalize(value) {
    // 普通段落只按空行分泡。含代码围栏的整条保留，语义顺序由上游片段决定。
    const parts = typeof value === 'string'
      ? (value.includes('```') ? [value] : value.split(/\r?\n[ \t]*\r?\n+/)).filter(s => s.trim()).map(text => ({ kind: 'text', text }))
      : value;
    if (!Array.isArray(parts) || !parts.length || parts.length > 128) throw new Error('invalid reply');
    return parts.map(({ kind, text, blob }) => {
      if ((kind === 'text' || kind === 'sticker') && typeof text === 'string' && text.trim()) return { kind, text };
      if (blob instanceof Blob && blob.size && blob.size <= limit &&
        ((['image', 'sticker'].includes(kind) && isPhoto(blob)) || (kind === 'voice' && blob.type.startsWith('audio/')))) return { kind, blob };
      throw new Error('invalid part');
    });
  }
  async function sendText(event) {
    event.preventDefault();
    const id = current, original = input.value, text = original.trim();
    if (!text || selected || pending.has(id)) return;
    const turnId = uid();
    pending.set(id, turnId);
    status();
    try {
      await change(id, chat => {
        chat.updated = Date.now();
        chat.messages.push({ id: turnId, turnId, partIndex: 0, role: 'user', kind: 'text', text, time: chat.updated });
        chat.issue = '上次回复未确认，请先核对，页面不会自动重发。';
      });
      if ((drafts.get(id) ?? readLocal('draft-' + id)) === original) {
        draft(id, '');
        if (current === id) { input.value = ''; resizeInput(); }
      }
      if (current === id) stage.scrollTop = stage.scrollHeight;
      let parts;
      try { parts = normalize(await reply(chats.get(id), text, turnId)); }
      catch {
        await change(id, chat => { chat.issue = '回复未确认。文字已留在本机，请检查接口，页面不会自动重发。'; });
        return;
      }
      await change(id, chat => {
        chat.updated = Date.now();
        chat.issue = '';
        parts.forEach((part, partIndex) => {
          chat.messages.push({ ...part, id: uid(), turnId, partIndex, role: 'agent', time: chat.updated });
        });
      });
    } catch (e) { problem(e); }
    finally {
      pending.delete(id);
      if (current === id) status();
    }
  }
  async function addMedia(id, part) {
    if (pending.has(id)) return toast('请等本轮回复结束后再添加。');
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
    show(create ? '新建会话' : '会话设置');
    const form = node('form');
    function field(name, value, max) {
      const label = node('label', name), el = node('input');
      el.value = value; el.maxLength = max; label.append(el); form.append(label);
      return el;
    }
    const name = field('会话名称', create ? '' : chat.name, 32);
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
    show(saved ? '我的收藏' : '查找聊天记录', true);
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
      if (!matches.length) results.append(node('p', term ? '未找到匹配的消息' : saved ? '多选消息后点「收藏」即可保存。' : '还没有消息', 'empty'));
    }
    query.oninput = refresh; refresh(); query.focus();
  }
  function preview(m) {
    show(m.kind === 'sticker' ? '表情包' : '图片');
    const img = picture(m); img.className = 'full';
    const download = node('a', '保存图片');
    download.href = resource(m); download.download = 'chat-' + m.id + '.' + m.blob.type.split('/')[1];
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
  function appearance() {
    show('聊天外观');
    const chat = chats.get(current);
    for (const [key, label] of Object.entries({ green: '新叶', sea: '海盐', plum: '梅子', stone: '石墨' })) {
      content.append(button(label + (chat.theme === key ? ' ✓' : ''), async () => {
        try { await change(chat.id, c => { c.theme = key; }); panel.close(); } catch (e) { problem(e); }
      }));
    }
  }
  function removeChat() {
    const chat = chats.get(current);
    if (pending.has(chat.id)) return toast('请等本轮回复结束。');
    show('删除会话');
    content.append(node('p', '将从本机移除「' + chat.name + '」的记录、图片、录音、收藏与草稿，无法撤销。'),
      button('取消', () => panel.close()), button('确认删除', async event => {
        event.currentTarget.disabled = true;
        try {
          await store.put(chat, true);
          draft(chat.id, ''); chats.delete(chat.id); positions.delete(chat.id);
          for (const m of chat.messages) {
            if (urls.has(m.id)) { URL.revokeObjectURL(urls.get(m.id)); urls.delete(m.id); }
          }
          if (!chats.size) {
            const next = { ...blank(config.name), revision: 0 };
            for (const item of await store.readOrCreate(next)) chats.set(item.id, item);
          }
          group = ''; $('filter').value = ''; panel.close(); openChat(chats.keys().next().value);
        } catch (err) { panel.close(); problem(err); }
      }, 'danger'));
  }
  function menu() {
    show('会话菜单', true);
    const star = node('a', '去 GitHub 点一个 Star ↗');
    star.href = 'https://github.com/birdisleeee/personal-ai-chat-home';
    star.target = '_blank'; star.rel = 'noopener noreferrer';
    content.append(button('名称与分组', () => editChat(false)), button('查找聊天记录', () => find()),
      button('多选消息', () => { panel.close(); selected = new Set(); renderRoom(); }),
      button('我的收藏', () => find(true)), button('聊天图片', gallery), button('聊天外观', appearance),
      button('删除会话', removeChat, 'danger'),
      node('p', mode === 'local' ? '本地示例用固定规则回复。消息、图片和语音保存在此浏览器。' :
        '文字会连同当前会话最近 20 条文字（含本次）发给已配置的接口。图片、表情和录音只存本机。', 'hint'), star);
  }
  const isPhoto = file => /^image\/(jpeg|png|webp|gif)$/.test(file.type);
  let fileTarget;
  function pickFile(kind) {
    fileTarget = { id: current, kind };
    $('file').value = '';
    $('file').click();
  }
  $('file').onchange = async () => {
    const file = $('file').files[0], { id, kind } = fileTarget;
    if (!file || id !== current) return;
    if (!isPhoto(file) || file.size > limit) return toast('请选择 8 MiB 以内的 JPEG、PNG、WebP 或 GIF。');
    const photo = new Image(), url = URL.createObjectURL(file);
    try {
      photo.src = url;
      await photo.decode();
      if (id !== current) return;
      show(kind === 'image' ? '添加图片' : '添加表情包');
      photo.className = 'full';
      // 预览关闭后立即释放临时 URL，正式消息使用自己的引用。
      panel.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
      content.append(photo, node('small', '只添加到本机，不上传给模型。'),
        button('添加到聊天', () => addMedia(id, { kind, blob: file }), 'primary'));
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
  let cancelRecording;
  async function record() {
    show('录制语音');
    const id = current, note = node('p', '请允许使用麦克风。');
    content.append(note);
    let stream, recorder, timer, url, closed = false;
    const stopTracks = () => stream?.getTracks().forEach(t => t.stop());
    cancelRecording = () => {
      closed = true;
      clearTimeout(timer);
      if (recorder?.state === 'recording') recorder.stop();
      stopTracks();
      if (url) URL.revokeObjectURL(url);
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (closed || !panel.open || current !== id) return stopTracks();
      recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = event => chunks.push(event.data);
      recorder.onerror = () => { cancelRecording(); note.textContent = '录音中断，请重试。'; };
      recorder.onstop = () => {
        clearTimeout(timer); stopTracks();
        if (closed || !panel.open || current !== id) return;
        const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type });
        if (!blob.size || blob.size > limit) { content.replaceChildren(node('p', '录音为空或超过 8 MiB，请重新录制。')); return; }
        const audio = node('audio'); audio.controls = true;
        url = URL.createObjectURL(blob); audio.src = url;
        content.replaceChildren(audio, node('small', '试听后添加到本机，不上传或转写。'),
          button('添加到聊天', () => addMedia(id, { kind: 'voice', blob }), 'primary'));
      };
      recorder.start();
      note.textContent = '正在录音，最长 60 秒。关闭可取消。';
      const stop = button('停止录音', () => { if (recorder.state === 'recording') recorder.stop(); }, 'primary');
      content.append(stop);
      timer = setTimeout(() => stop.click(), 60000);
    } catch {
      stopTracks();
      if (!closed) note.textContent = '无法录音，请检查浏览器的麦克风权限。';
    }
  }
  $('copy').onclick = async () => {
    const text = chats.get(current).messages.filter(m => selected.has(m.id) && m.text).map(m => m.text).join('\n');
    try { await navigator.clipboard.writeText(text); toast('已复制所选文字'); }
    catch {
      show('手动复制');
      const area = node('textarea'); area.value = text; area.readOnly = true; area.rows = 6;
      content.append(area); area.select();
    }
  };
  $('save').onclick = async () => {
    const id = current, ids = new Set(selected);
    const saved = $('save').textContent === '收藏';
    try {
      await change(id, c => { c.messages = c.messages.map(m => ids.has(m.id) ? { ...m, saved } : m); });
      if (current === id) { selected = null; renderRoom(); toast(saved ? '已收藏' : '已取消收藏'); }
    } catch (err) { problem(err); }
  };
  $('cancel').onclick = () => { selected = null; renderRoom(); };
  $('record').hidden = !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder;
  $('record').onclick = record;
  $('attach').onclick = () => pickFile('image');
  $('emoji').onclick = stickers;
  $('menu').onclick = menu;
  $('search').onclick = () => find();
  $('dismiss').onclick = () => panel.close();
  panel.onclose = () => {
    cancelRecording?.(); cancelRecording = null;
    document.body.append($('toast'));
    content.replaceChildren();
  };
  window.addEventListener('pagehide', () => { cancelRecording?.(); panel.close(); });
  $('add').onclick = () => editChat(true);
  $('filter').oninput = renderList;
  $('back').onclick = () => { positions.set(current, stage.scrollTop); $('home').classList.add('listing'); };
  $('latest').onclick = () => { stage.scrollTop = stage.scrollHeight; };
  stage.onscroll = refreshLatest;
  $('composer').onsubmit = sendText;
  input.oninput = () => { draft(current, input.value); resizeInput(); status(); };
  input.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault(); $('composer').requestSubmit();
    }
  };
  document.title = config.title;
  if (mode !== 'local') $('privacy').lastElementChild.textContent = '仅文字发往已配置的接口';
  $('home').inert = true;
  try {
    store = await window.openChatStore(scope);
    const first = { ...blank(config.name, mode === 'local' && config.sample), revision: 0 };
    for (const chat of await store.readOrCreate(first)) chats.set(chat.id, chat);
    const last = readLocal('current');
    openChat(chats.has(last) ? last : chats.keys().next().value);
    $('home').inert = false;
  } catch {
    $('home').replaceChildren(node('p', '无法打开本机记录。请允许浏览器使用 IndexedDB，或在此目录运行 node serve.mjs 后访问本机地址。', 'empty'));
  }
})();
