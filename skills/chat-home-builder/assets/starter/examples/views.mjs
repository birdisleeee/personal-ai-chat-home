// 输入应来自已鉴权、已归并的消息状态，不读取 DOM 或触发外部服务。
export function copyableText(message) {
  if (!['user', 'agent'].includes(message.role)) return '';
  if (message.kind === 'text') return message.payload.text || '';
  if (message.kind === 'voice' && message.payload.transcript?.status === 'ready') {
    return message.payload.transcript.text || '';
  }
  return '';
}

export function selectedText(loadedMessages, selectedIds, conversationId) {
  return loadedMessages
    .filter(message => message.conversationId === conversationId && selectedIds.has(message.id))
    .slice().sort((a, b) => a.serverSeq - b.serverSeq)
    .map(copyableText).filter(text => text.length > 0).join('\n\n');
}

export function galleryFromMessages(loadedMessages, conversationId) {
  const byAsset = new Map();
  for (const message of loadedMessages) {
    if (message.conversationId !== conversationId || message.kind !== 'image') continue;
    const assetId = message.payload.assetId;
    if (typeof assetId !== 'string' || !assetId) continue;
    if (!byAsset.has(assetId)) byAsset.set(assetId, { assetId, sources: [] });
    byAsset.get(assetId).sources.push({ conversationId, messageId: message.id });
  }
  return [...byAsset.values()];
}
