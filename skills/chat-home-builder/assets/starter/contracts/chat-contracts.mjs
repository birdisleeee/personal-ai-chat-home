// 参考字段校验；资源权限、认证、数据库事务和更新事件由应用实现。
const kinds = new Set(['text', 'voice', 'image', 'sticker', 'file', 'system']);
function requireValue(condition, code) { if (!condition) throw new TypeError(code); }
function id(value) { return typeof value === 'string' && value.length > 0 && value.length <= 128; }
export function validateCreatedEvent(event) {
  requireValue(event?.type === 'message.created', 'CONTRACT_EVENT_TYPE');
  const message = event.message;
  requireValue(message && typeof message === 'object', 'CONTRACT_MESSAGE');
  for (const field of ['id', 'conversationId', 'turnId']) requireValue(id(message[field]), 'CONTRACT_' + field);
  requireValue(Number.isSafeInteger(message.serverSeq) && message.serverSeq > 0, 'CONTRACT_SEQUENCE');
  requireValue(Number.isSafeInteger(message.partIndex) && message.partIndex >= 0, 'CONTRACT_PART');
  requireValue(['user', 'agent', 'system'].includes(message.role), 'CONTRACT_ROLE');
  requireValue(kinds.has(message.kind), 'CONTRACT_KIND');
  const payload = message.payload;
  requireValue(payload && typeof payload === 'object' && !Array.isArray(payload), 'CONTRACT_PAYLOAD');
  if (message.kind === 'text' || message.kind === 'system') {
    requireValue(typeof payload.text === 'string' && payload.text.length <= 100000, 'CONTRACT_TEXT');
  } else requireValue(id(payload.assetId), 'CONTRACT_ASSET');
  if (payload.durationMs !== undefined) requireValue(Number.isSafeInteger(payload.durationMs) && payload.durationMs >= 0, 'CONTRACT_DURATION');
  if (payload.transcript !== undefined) {
    const transcript = payload.transcript;
    requireValue(transcript && ['pending', 'ready', 'failed'].includes(transcript.status), 'CONTRACT_TRANSCRIPT');
    if (transcript.status === 'ready') requireValue(typeof transcript.text === 'string', 'CONTRACT_TRANSCRIPT_TEXT');
  }
  return message;
}
