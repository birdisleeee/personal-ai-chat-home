// 保守的纯文本兜底；规则不声称理解语义。所有输出拼接后与输入逐字符一致。
export function splitPlainText(text, { shortLimit = 160, target = 100 } = {}) {
  if (typeof text !== 'string') throw new TypeError('text must be a string');
  if (!Number.isSafeInteger(shortLimit) || shortLimit < 1 ||
      !Number.isSafeInteger(target) || target < 1) throw new RangeError('invalid limits');
  if (text === '') return [];

  // 有保护结构时，整个输入保持为一块。扩展到 Markdown 时应改用语法树。
  const protectedContent = /`|(?:^|\n)[ \t]*~{3,}|https?:\/\/|\[[^\]\n]*\]\(|(?:^|\n)(?: {4}|\t|[ \t]*[-*+][ \t]+|[ \t]*\d+[.)、][ \t]*|[ \t]*>)/u;
  if (protectedContent.test(text)) return [text];

  // 分隔换行归前一段所有，不 trim、不重写 CRLF。
  const paragraphs = text.match(/[\s\S]+?(?:\r?\n[ \t]*\r?\n|$)/gu) || [text];
  const result = [];
  for (const paragraph of paragraphs) {
    if ([...paragraph].length <= shortLimit) {
      result.push(paragraph);
      continue;
    }
    const sentences = paragraph.match(/[^。！？]*[。！？]+[”’」』）】]*|[^。！？]+$/gu) || [paragraph];
    let pending = '';
    for (const sentence of sentences) {
      pending += sentence;
      if ([...pending].length >= target) {
        result.push(pending);
        pending = '';
      }
    }
    if (pending) result.push(pending);
  }
  if (result.join('') !== text) throw new Error('text preservation failed');
  return result;
}
