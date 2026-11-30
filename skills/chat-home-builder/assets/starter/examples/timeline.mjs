// 教学范围：不可变 message.created 事件；不包含服务端、网络和可变状态更新。
const roles = new Set(['user', 'agent', 'system']);
const kinds = new Set(['text', 'voice', 'sticker', 'image', 'file', 'system']);

function stableJSON(value) {
  if (Array.isArray(value)) return `[${value.map(stableJSON).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key =>
      `${JSON.stringify(key)}:${stableJSON(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function validate(message, conversationId) {
  for (const field of ['id', 'conversationId', 'turnId']) {
    if (typeof message[field] !== 'string' || !message[field].length) {
      throw new Error(`invalid ${field}`);
    }
  }
  if (message.conversationId !== conversationId) throw new Error('wrong conversation');
  if (!Number.isSafeInteger(message.serverSeq) || message.serverSeq < 1) {
    throw new Error('invalid serverSeq');
  }
  if (!Number.isSafeInteger(message.partIndex) || message.partIndex < 0) {
    throw new Error('invalid partIndex');
  }
  if (!roles.has(message.role) || !kinds.has(message.kind)) throw new Error('invalid type');
  if (!message.payload || typeof message.payload !== 'object' || Array.isArray(message.payload)) {
    throw new Error('invalid payload');
  }
  if (message.kind === 'text' && typeof message.payload.text !== 'string') {
    throw new Error('invalid text');
  }
}

export function createTimeline(conversationId) {
  const byId = new Map();
  const bySequence = new Map();
  const byPart = new Map();
  return {
    apply(event) {
      if (event?.type !== 'message.created' || !event.message) {
        throw new Error('unsupported event');
      }
      const message = event.message;
      validate(message, conversationId);
      const previous = byId.get(message.id);
      if (previous) {
        if (stableJSON(previous) !== stableJSON(message)) throw new Error('message conflict');
        return false;
      }
      if (bySequence.has(message.serverSeq)) throw new Error('sequence conflict');
      const partKey = JSON.stringify([message.turnId, message.role, message.partIndex]);
      if (byPart.has(partKey)) throw new Error('part conflict');
      byId.set(message.id, structuredClone(message));
      bySequence.set(message.serverSeq, message.id);
      byPart.set(partKey, message.id);
      return true;
    },
    list() {
      return [...byId.values()].sort((a, b) => a.serverSeq - b.serverSeq)
        .map(message => structuredClone(message));
    }
  };
}
