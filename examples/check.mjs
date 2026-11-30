// 只运行内存中的虚构数据，无文件写入和网络请求。
import assert from 'node:assert/strict';
import { createTimeline } from './timeline.mjs';
import { splitPlainText } from './segments.mjs';
import { selectedText, galleryFromMessages } from './views.mjs';
import { conversationDisplayName, groupMembers, searchLoadedMessages, contextUsage } from './chat-tools.mjs';
import { createFollowBottom } from './follow-bottom.mjs';

let passed = 0;
function check(name, action) {
  action();
  passed += 1;
  console.log(`PASS ${name}`);
}
const message = (id, serverSeq, partIndex, extra = {}) => ({
  id, serverSeq, partIndex, conversationId: 'chat-demo', turnId: 'turn-demo',
  role: 'agent', kind: 'text', payload: { text: `虚构片段 ${partIndex}` }, ...extra
});
const event = data => ({ type: 'message.created', message: data });

check('out-of-order and repeated delivery converge', () => {
  const timeline = createTimeline('chat-demo');
  const a = message('m1', 1, 0);
  const b = message('m2', 2, 1);
  timeline.apply(event(b));
  timeline.apply(event(a));
  assert.equal(timeline.apply(event(b)), false);
  assert.deepEqual(timeline.list().map(item => item.id), ['m1', 'm2']);
});
check('duplicate JSON key order is immaterial', () => {
  const timeline = createTimeline('chat-demo');
  const a = message('m1', 1, 0);
  timeline.apply(event(a));
  assert.equal(timeline.apply(event(Object.fromEntries(Object.entries(a).reverse()))), false);
});
check('conflicting identity, sequence and part are rejected', () => {
  const timeline = createTimeline('chat-demo');
  timeline.apply(event(message('m1', 1, 0)));
  assert.throws(() => timeline.apply(event(message('m1', 1, 0, { payload: { text: '变更' } }))), /message conflict/);
  assert.throws(() => timeline.apply(event(message('m2', 1, 1))), /sequence conflict/);
  assert.throws(() => timeline.apply(event(message('m2', 2, 0))), /part conflict/);
});
check('conversation scope and integer validation', () => {
  const timeline = createTimeline('chat-demo');
  assert.throws(() => timeline.apply(event(message('m1', 1, 0, { conversationId: 'other' }))), /wrong conversation/);
  assert.throws(() => timeline.apply(event(message('m1', NaN, 0))), /invalid serverSeq/);
  assert.throws(() => timeline.apply(event(message('m1', 1, -1))), /invalid partIndex/);
  assert.equal(timeline.list().length, 0);
});
check('callers cannot mutate stored messages', () => {
  const timeline = createTimeline('chat-demo');
  const a = message('m1', 1, 0);
  timeline.apply(event(a));
  a.payload.text = 'outside mutation';
  timeline.list()[0].payload.text = 'snapshot mutation';
  assert.equal(timeline.list()[0].payload.text, '虚构片段 0');
});
check('text, voice and sticker share stable ordering', () => {
  const timeline = createTimeline('chat-demo');
  timeline.apply(event(message('m3', 3, 2, { kind: 'voice', payload: { assetId: 'voice-demo' } })));
  timeline.apply(event(message('m1', 1, 0)));
  timeline.apply(event(message('m2', 2, 1, { kind: 'sticker', payload: { assetId: 'sticker-demo' } })));
  assert.deepEqual(timeline.list().map(item => item.kind), ['text', 'sticker', 'voice']);
});
check('paragraph, CRLF, short reply and Unicode preservation', () => {
  const samples = ['', '好。', '先整理桌面。\n\n再放一盏灯。', '第一段。\r\n\r\n第二段。', '🌱小角落。'.repeat(100), '\n\n', '   '];
  for (const text of samples) assert.equal(splitPlainText(text).join(''), text);
  assert.equal(splitPlainText('好。').length, 1);
  assert.equal(splitPlainText('第一段。\r\n\r\n第二段。').length, 2);
});
check('protected Markdown and links remain whole', () => {
  const protectedSamples = [
    '```js\nconst a = 1;\n```\n\n下一段。', '~~~\ncode\n~~~\n\n下一段。',
    '打开 https://example.invalid/a。\n\n下一段。', '[例子](demo)\n\n下一段。',
    '- 列表一\n- 列表二\n\n下一段。', '    缩进代码\n\n下一段。', '使用 `code`。\n\n下一段。'
  ];
  for (const text of protectedSamples) assert.deepEqual(splitPlainText(text), [text]);
});
check('plain-text splitting keeps varied inputs byte-for-byte', () => {
  let seed = 7;
  const alphabet = ['字', '。', '！', '？', '\n', '\r', ' ', '🌱', '”'];
  for (let run = 0; run < 200; run += 1) {
    let text = '';
    for (let i = 0; i < 220; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      text += alphabet[seed % alphabet.length];
    }
    assert.equal(splitPlainText(text).join(''), text);
  }
});
check('selection respects history order, loaded scope and ready transcript', () => {
  const loaded = [
    message('m2', 2, 1, { kind: 'voice', payload: { transcript: { status: 'ready', text: '已有转写' } } }),
    message('m1', 1, 0, { payload: { text: '正文' } }),
    message('m3', 3, 2, { kind: 'voice', payload: { transcript: { status: 'pending', text: '不能复制' } } }),
    message('m4', 4, 3, { role: 'system', kind: 'system', payload: { text: '系统卡' } }),
    message('m5', 1, 0, { conversationId: 'other', payload: { text: '另一聊天' } })
  ];
  assert.equal(selectedText(loaded, new Set(['m5', 'm4', 'm3', 'm2', 'm1', 'unloaded']), 'chat-demo'), '正文\n\n已有转写');
});
check('gallery deduplicates assets without losing sources', () => {
  const loaded = [
    message('m1', 1, 0, { kind: 'image', payload: { assetId: 'photo-demo' } }),
    message('m2', 2, 1, { kind: 'image', payload: { assetId: 'photo-demo' } }),
    message('m3', 3, 2, { kind: 'file', payload: { assetId: 'file-demo' } }),
    message('m4', 1, 0, { kind: 'image', conversationId: 'other', payload: { assetId: 'private-other' } })
  ];
  const gallery = galleryFromMessages(loaded, 'chat-demo');
  assert.equal(gallery.length, 1);
  assert.deepEqual(gallery[0].sources.map(source => source.messageId), ['m1', 'm2']);
});
check('local remarks change display without mutating conversation identity', () => {
  const conversation = { id: 'chat-demo', name: '默认名字', sessionId: 'session-demo' };
  const before = structuredClone(conversation);
  assert.equal(conversationDisplayName(conversation, { 'chat-demo': '  聊天\n伙伴  ' }), '聊天 伙伴');
  assert.equal(conversationDisplayName(conversation, { 'chat-demo': '  ' }), '默认名字');
  assert.deepEqual(conversation, before);
});
check('groups refer to existing conversations without duplicates or mutation', () => {
  const conversations = [{ id: 'a' }, { id: 'b' }];
  const group = { conversationIds: ['b', 'missing', 'b'] };
  assert.deepEqual(groupMembers(conversations, group), [{ id: 'b' }]);
  assert.equal(group.conversationIds.length, 3);
  assert.equal(conversations.length, 2);
});
check('loaded search respects conversation, transcript readiness and order', () => {
  const messages = [
    message('m2', 2, 1, { kind: 'voice', payload: { transcript: { status: 'ready', text: '小灯的位置' } } }),
    message('m1', 1, 0, { payload: { text: '给小灯留个位置' } }),
    message('m3', 3, 2, { conversationId: 'other', payload: { text: '小灯' } }),
    message('m4', 4, 3, { kind: 'voice', payload: { transcript: { status: 'pending', text: '小灯' } } })
  ];
  assert.deepEqual(searchLoadedMessages(messages, 'chat-demo', '小灯').map(item => item.id), ['m1', 'm2']);
  assert.deepEqual(searchLoadedMessages(messages, 'chat-demo', ' '), []);
});
check('context usage is scoped to current conversation and session with valid measurements', () => {
  const base = { conversationId: 'chat-demo', sessionId: 'session-demo', status: 'valid', sequence: 1, usedTokens: 100, limitTokens: 1000 };
  const samples = [
    { ...base, sequence: 9, sessionId: 'old-session', usedTokens: 900 },
    { ...base, sequence: 8, conversationId: 'other', usedTokens: 800 },
    { ...base, sequence: 7, status: 'failed', usedTokens: 700 },
    { ...base, sequence: 6, limitTokens: 0 },
    { ...base, sequence: 2, usedTokens: 200 },
    base
  ];
  const scope = { conversationId: 'chat-demo', sessionId: 'session-demo' };
  assert.equal(contextUsage(samples, scope).percentUsed, 20);
  assert.equal(contextUsage(samples, { ...scope, sessionId: 'new-session' }), null);
  assert.equal(contextUsage(samples, { ...scope, sessionId: '' }), null);
  const over = contextUsage([{ ...base, usedTokens: 1100 }], scope);
  assert.equal(over.usedTokens, 1100);
  assert.equal(over.percentUsed, 100);
  assert.equal(over.remainingTokens, 0);
  assert.equal(over.isOverLimit, true);
});

check('bottom following yields to user scroll and releases resources', () => {
  const box = new EventTarget();
  Object.assign(box, { scrollHeight: 1000, clientHeight: 300, scrollTop: 700 });
  let resized;
  let disconnected = false;
  let callback;
  const env = {
    ResizeObserver: class {
      constructor(fn) { resized = fn; }
      observe() {}
      disconnect() { disconnected = true; }
    },
    requestAnimationFrame(fn) { callback = fn; return 1; },
    cancelAnimationFrame() { callback = undefined; }
  };
  const flush = () => { const fn = callback; callback = undefined; fn?.(); };
  const following = createFollowBottom(box, {}, env);
  box.scrollHeight = 1100;
  resized(); flush();
  assert.equal(box.scrollTop, 800);
  box.scrollTop = 600;
  box.dispatchEvent(new Event('scroll'));
  box.scrollHeight = 1200;
  resized(); flush();
  assert.equal(box.scrollTop, 600);
  following.resume(); flush();
  assert.equal(box.scrollTop, 900);
  following.disconnect();
  assert.equal(disconnected, true);
  box.scrollHeight = 1500;
  resized(); following.resume(); flush();
  assert.equal(box.scrollTop, 900);
});

console.log(`${passed} checks passed; browser integration and device acceptance remain separate.`);
