import { copyableText } from './views.mjs';

export function conversationDisplayName(conversation, remarks = {}) {
  const value = Object.hasOwn(remarks, conversation.id) ? remarks[conversation.id] : '';
  const remark = typeof value === 'string'
    ? [...value.replace(/[\u0000-\u001f\u007f]/gu, ' ').replace(/\s+/gu, ' ').trim()].slice(0, 24).join('')
    : '';
  return remark || conversation.name;
}

export function groupMembers(conversations, group) {
  const members = new Set(group.conversationIds);
  return conversations.filter(conversation => members.has(conversation.id));
}

// 只搜索调用方当前已加载的数据，不访问网络、不触发 ASR。
export function searchLoadedMessages(messages, conversationId, query) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [];
  return messages.filter(message =>
    message.conversationId === conversationId &&
    copyableText(message).toLocaleLowerCase().includes(needle)
  ).slice().sort((a, b) => a.serverSeq - b.serverSeq);
}

export function contextUsage(measurements, { conversationId, sessionId }) {
  if (typeof conversationId !== 'string' || !conversationId ||
      typeof sessionId !== 'string' || !sessionId) return null;
  const latest = measurements.filter(item =>
    item.conversationId === conversationId && item.sessionId === sessionId &&
    item.status === 'valid' && Number.isSafeInteger(item.sequence) && item.sequence >= 0 &&
    Number.isSafeInteger(item.usedTokens) && item.usedTokens >= 0 &&
    Number.isSafeInteger(item.limitTokens) && item.limitTokens > 0
  ).slice().sort((a, b) => b.sequence - a.sequence)[0];
  if (!latest) return null;
  const percentUsed = Math.min(100, Math.round(latest.usedTokens / latest.limitTokens * 100));
  return {
    conversationId, sessionId, sequence: latest.sequence,
    usedTokens: latest.usedTokens, limitTokens: latest.limitTokens,
    percentUsed, percentRemaining: 100 - percentUsed,
    remainingTokens: Math.max(0, latest.limitTokens - latest.usedTokens),
    isOverLimit: latest.usedTokens > latest.limitTokens
  };
}
