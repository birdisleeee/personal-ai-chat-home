/* 零依赖界面模板：默认只在内存里演示，不连接 Agent、存储或网络。 */
(() => {
  'use strict';
  const conversations = [
    { id: 'contact-a', avatar: 'A', name: '联系人 A', group: 'family' },
    { id: 'contact-b', avatar: 'B', name: '联系人 B', group: 'agents' },
    { id: 'contact-c', avatar: 'C', name: '联系人 C', group: 'friends' }
  ];
  const groups = [
    { id: 'family', avatar: '家', name: '家人' },
    { id: 'agents', avatar: 'AI', name: '外部 Agent' }
  ];
  const messages = new Map([
    ['contact-a', [
      { id: 'demo-1', side: 'peer', text: '这里显示对方发来的消息', time: '12:28' },
      { id: 'demo-2', side: 'mine', text: '这里显示我发送的消息', time: '12:29' },
      { id: 'demo-3', side: 'peer', text: '聊天内容、图片或语音组件可以放在这个区域。', time: '12:30' },
      { id: 'demo-4', side: 'mine', text: '明白了', time: '12:31' }
    ]]
  ]);
  const drafts = new Map();
  const attempts = new Map();
  const submitting = new Set();
  const app = document.querySelector('#chat-app');
  const card = document.querySelector('#conversation-card');
  const composer = document.querySelector('#composer');
  const input = document.querySelector('#message-input');
  const stage = document.querySelector('#message-stage');
  const drawer = document.querySelector('#conversation-drawer');
  const backdrop = document.querySelector('#drawer-backdrop');
  const listScreen = document.querySelector('.conversation-screen');
  const detailScreen = document.querySelector('.detail-screen');
  const list = document.querySelector('#template-conversation');
  let activeGroup = 'chat';
  let activeConversationId = 'contact-a';
  let returnFocus;
  let onSend;
  let onAction;
  let demoCounter = 0;

  function conversation(id) {
    const found = conversations.find(item => item.id === id);
    if (!found) throw new Error('unknown conversation');
    return found;
  }
  function status(text) { document.querySelector('#template-status').textContent = text; }
  function syncComposer() {
    composer.classList.toggle('has-text', Boolean(input.value.trim()));
    const busy = submitting.has(activeConversationId);
    composer.querySelector('.send-button').disabled = busy;
    input.disabled = busy;
  }
  function rowButton(item, isGroup = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'conversation-row';
    button.dataset[isGroup ? 'groupId' : 'conversationId'] = item.id;
    button.setAttribute('aria-label', isGroup ? `打开分组 ${item.name}` : `打开与 ${item.name} 的聊天`);
    const avatar = document.createElement('span');
    avatar.className = 'conversation-avatar'; avatar.textContent = item.avatar;
    const copy = document.createElement('span'); copy.className = 'conversation-copy';
    const title = document.createElement('span'); title.className = 'conversation-name'; title.textContent = item.name;
    const preview = document.createElement('span'); preview.className = 'conversation-preview';
    const items = messages.get(item.id) || [];
    preview.textContent = isGroup
      ? `${conversations.filter(chat => chat.group === item.id).length} 个演示会话`
      : items.at(-1)?.text || '还没有消息';
    const time = document.createElement('span'); time.className = 'conversation-time';
    time.textContent = isGroup ? '' : items.at(-1)?.time || '';
    copy.append(title, preview); button.append(avatar, copy, time);
    return button;
  }
  function renderConversations() {
    let rows = conversations;
    if (activeGroup === 'group') rows = groups;
    else if (activeGroup !== 'chat') rows = conversations.filter(item => item.group === activeGroup);
    card.replaceChildren(...rows.map(item => rowButton(item, activeGroup === 'group')));
    if (!rows.length) {
      const empty = document.createElement('div'); empty.className = 'conversation-empty';
      empty.textContent = '这个分组还没有会话'; card.append(empty);
    }
  }
  function renderMessages() {
    const items = messages.get(activeConversationId) || [];
    list.replaceChildren(...items.map(message => {
      const row = document.createElement('div');
      row.className = `message-row ${message.side === 'mine' ? 'is-mine' : 'is-received'}`;
      row.dataset.messageId = message.id;
      const bubble = document.createElement('div'); bubble.className = 'message-bubble'; bubble.textContent = message.text;
      const time = document.createElement('time'); time.textContent = message.time || '';
      row.append(bubble, time); return row;
    }));
    document.querySelector('#empty-chat').hidden = items.length > 0;
  }
  function updateLocation(view) {
    try {
      const url = new URL(location.href);
      url.searchParams.set('view', view);
      if (view === 'detail') url.searchParams.set('conversation', activeConversationId);
      else url.searchParams.delete('conversation');
      history.replaceState(null, '', url);
    } catch { /* 受限文件预览环境中，页面切换仍可使用。 */ }
  }
  function openConversation(id) {
    const item = conversation(id);
    if (app.dataset.view === 'detail') drafts.set(activeConversationId, input.value);
    closeDrawer();
    activeConversationId = id;
    app.dataset.conversationId = id; app.dataset.view = 'detail';
    listScreen.inert = true; detailScreen.inert = false;
    document.querySelector('#contact-name').textContent = item.name;
    document.querySelector('.avatar-front').textContent = item.avatar;
    input.value = drafts.get(id) || '';
    syncComposer(); renderMessages(); updateLocation('detail');
    stage.scrollTop = stage.scrollHeight;
  }
  function closeDetail() {
    drafts.set(activeConversationId, input.value); closeDrawer();
    app.dataset.view = 'list'; listScreen.inert = false; detailScreen.inert = true;
    renderConversations(); updateLocation('list');
    document.querySelector('#add-conversation').focus();
  }
  function openDrawer() {
    returnFocus = document.activeElement;
    drawer.inert = false; drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false'); backdrop.hidden = false;
    for (const node of detailScreen.querySelectorAll('.detail-header-shell, .message-stage, .composer')) node.inert = true;
    document.querySelector('#close-menu').focus();
  }
  function closeDrawer() {
    const wasOpen = drawer.classList.contains('is-open');
    drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true');
    drawer.inert = true; backdrop.hidden = true;
    for (const node of detailScreen.querySelectorAll('.detail-header-shell, .message-stage, .composer')) node.inert = false;
    if (wasOpen) returnFocus?.focus();
  }
  function validateMessages(items) {
    const ids = new Set();
    for (const item of items) {
      if (typeof item.id !== 'string' || !item.id || ids.has(item.id) ||
          !['mine', 'peer'].includes(item.side) || typeof item.text !== 'string') throw new Error('invalid view message');
      ids.add(item.id);
    }
    return structuredClone(items);
  }
  function setMessages(id, items) {
    conversation(id); messages.set(id, validateMessages(items)); renderConversations();
    if (activeConversationId === id) renderMessages();
  }
  function appendMessage(id, message) {
    conversation(id);
    const existing = messages.get(id) || [];
    if (existing.some(item => item.id === message.id)) return false;
    const following = stage.scrollHeight - stage.clientHeight - stage.scrollTop < 48;
    setMessages(id, [...existing, message]);
    if (activeConversationId === id && following) stage.scrollTop = stage.scrollHeight;
    return true;
  }
  card.addEventListener('click', event => {
    const row = event.target.closest('.conversation-row');
    if (!row) return;
    if (row.dataset.groupId) {
      activeGroup = row.dataset.groupId;
      document.querySelectorAll('.group-tab').forEach(item => item.classList.toggle('is-active', item.dataset.group === 'group'));
      renderConversations();
    }
    else openConversation(row.dataset.conversationId);
  });
  document.querySelectorAll('.group-tab').forEach(tab => tab.addEventListener('click', () => {
    activeGroup = tab.dataset.group;
    document.querySelectorAll('.group-tab').forEach(item => item.classList.toggle('is-active', item === tab));
    renderConversations();
  }));
  document.querySelector('#add-conversation').addEventListener('click', () => {
    const id = `local-${++demoCounter}`;
    conversations.push({ id, name: '新会话', avatar: '+', group: 'friends' }); openConversation(id);
  });
  document.querySelector('#back-to-list').addEventListener('click', closeDetail);
  document.querySelector('#open-menu').addEventListener('click', openDrawer);
  document.querySelector('#close-menu').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', event => {
    if (!drawer.classList.contains('is-open')) return;
    if (event.key === 'Escape') { closeDrawer(); event.preventDefault(); }
    if (event.key === 'Tab') {
      const nodes = [...drawer.querySelectorAll('button, a[href]')].filter(node => !node.hidden);
      const first = nodes[0], last = nodes.at(-1);
      if (event.shiftKey && document.activeElement === first) { last.focus(); event.preventDefault(); }
      else if (!event.shiftKey && document.activeElement === last) { first.focus(); event.preventDefault(); }
    }
  });
  document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => {
    const action = button.dataset.action;
    if (onAction && !button.hidden) onAction({ action, conversationId: activeConversationId });
  }));
  input.addEventListener('input', () => { drafts.set(activeConversationId, input.value); syncComposer(); });
  composer.addEventListener('submit', async event => {
    event.preventDefault();
    const id = activeConversationId, text = input.value.trim();
    if (!text || submitting.has(id)) return;
    submitting.add(id); syncComposer();
    const previous = attempts.get(id);
    const clientInputId = previous?.text === text ? previous.id
      : globalThis.crypto?.randomUUID?.() || `demo-${Date.now()}-${++demoCounter}`;
    attempts.set(id, { id: clientInputId, text });
    try {
      if (onSend) await onSend({ conversationId: id, clientInputId, text });
      else appendMessage(id, { id: clientInputId, side: 'mine', text, time: '本地演示' });
      drafts.set(id, '');
      attempts.delete(id);
      if (activeConversationId === id) input.value = '';
    } catch {
      status('发送未确认，草稿仍保留。请由自己的数据层核对原输入状态。');
      if (activeConversationId === id && app.dataset.view === 'detail') openDrawer();
    } finally { submitting.delete(id); syncComposer(); }
  });
  window.ChatLayout = {
    openConversation, setMessages, appendMessage,
    configure(options = {}) {
      if (options.onSend !== undefined && typeof options.onSend !== 'function') throw new TypeError('onSend must be a function');
      if (options.onAction !== undefined && typeof options.onAction !== 'function') throw new TypeError('onAction must be a function');
      if (options.onSend) onSend = options.onSend;
      if (options.onAction) onAction = options.onAction;
      if (options.actions !== undefined) {
        if (!Array.isArray(options.actions) || (options.actions.length && !onAction)) throw new TypeError('actions require onAction');
        document.querySelectorAll('[data-action]').forEach(button => {
          button.hidden = !options.actions.includes(button.dataset.action);
        });
      }
      if (options.projectUrl !== undefined) {
        const link = document.querySelector('#project-star-link');
        link.hidden = true; link.removeAttribute('href');
        if (options.projectUrl) {
          const url = new URL(options.projectUrl);
          if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password ||
              !/^\/[^/]+\/[^/]+\/?$/.test(url.pathname) || url.search || url.hash) throw new Error('expected GitHub repository URL');
          link.href = url.href; link.hidden = false;
        }
      }
    }
  };
  window.ChatLayout.configure({ projectUrl: 'https://github.com/birdisleeee/personal-ai-chat-home' });
  renderConversations();
  const params = new URLSearchParams(location.search);
  if (params.get('view') === 'detail') {
    const id = params.get('conversation');
    openConversation(conversations.some(item => item.id === id) ? id : 'contact-a');
  }
})();
