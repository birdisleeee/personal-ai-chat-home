# 长按、复制、多选与摘录

操作应围绕稳定消息 ID，而非第几个气泡或屏幕坐标。一个消息渲染出多个区域时，菜单仍指向同一条消息。

## 长按只负责打开菜单

一个可调整的起点是按住 500ms、移动超过 10px 取消。以下是事件处理骨架，不含菜单定位与键盘支持：

```js
function bindLongPress(node, openMenu) {
  let timer;
  let start;
  const cancel = () => { clearTimeout(timer); start = undefined; };
  const down = event => {
    cancel();
    if (event.isPrimary === false || event.button !== 0) return;
    if (event.target.closest('button, a, input, audio, [data-no-menu]')) return;
    start = { x: event.clientX, y: event.clientY };
    timer = setTimeout(() => { start = undefined; openMenu(); }, 500);
  };
  const move = event => {
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancel();
  };
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', cancel);
  node.addEventListener('pointercancel', cancel);
  node.addEventListener('pointerleave', cancel);
  return () => {
    cancel();
    node.removeEventListener('pointerdown', down);
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerup', cancel);
    node.removeEventListener('pointercancel', cancel);
    node.removeEventListener('pointerleave', cancel);
  };
}
```

移动取消后保留正常滚动。另设可聚焦的菜单按钮，让桌面、键盘用户也能操作。是否使用系统选择菜单、怎样抑制长按后的额外点击，要在目标设备上验证，不能全局禁用浏览器文本选择。

## 多选状态不放进消息本身

```js
const selection = {
  conversationId: 'chat-demo',
  enabled: true,
  messageIds: new Set(['msg-demo-1', 'msg-demo-3'])
};
```

先提供已选数量、复制和退出，再增加生成聊天小票与收入片段收藏。切换聊天时退出选择，或按聊天分别保存。新收到的消息不自动选中。“全选”必须说明是当前已加载范围，不能让用户误以为选中了全部历史。

## 复制规则

[views.mjs](../examples/views.mjs) 的 `selectedText()` 按传入的历史顺序输出当前已加载消息：文字取正文，语音只取 `ready` 的已有转写，图片和表情不伪造文字。系统卡、授权卡和纯媒体不参与这份最小示例的文字多选。

```js
// 在用户点击“复制”时调用。copyText 由 selectedText() 取得。
try {
  await navigator.clipboard.writeText(copyText);
  // 显示“已复制”。
} catch {
  // 显示可选择的只读文本，让用户手动复制。
}
```

写剪贴板需要安全上下文，并可能被拒绝；成功提示要等 Promise 完成。[MDN 剪贴板说明](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText)

若同轮多段由用户分别选中，按消息实际顺序复制，不按点击次序复制。不要从 DOM `innerText` 提取，否则按钮文字、时间、状态和未展开的隐藏内容都可能混入。

## 摘录是主动保存的新记录

```js
const excerpt = {
  id: 'excerpt-demo-1', text: '先给这个角落留一点空白。',
  sources: [{ conversationId: 'chat-demo', messageId: 'msg-demo-3' }],
  note: '布局想法'
};
```

可以保留选中时的文本快照，避免原消息日后编辑导致摘录悄悄变化。删除摘录不删除原消息。

若要生成带头像和气泡样式的小票并收入当前聊天收藏，见 [片段收藏的数据与流程](10-chat-tools.md)。文字摘录与小票可以共享消息来源，但图片生成、持久保存和下载各有独立结果。

验收：长按播放键不打开菜单；上滑不误触；跨聊天不串选；语音未转写时不会触发付费识别；复制失败有反馈；复制内容不含时间与按钮文案。
