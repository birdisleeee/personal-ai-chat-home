# 消息、回合与可靠展示

**一轮输入可以产生多条可见消息。** 文字、表情和语音属于同一轮时共享 `turnId`，每个可见片段仍有自己的 `id` 和 `partIndex`。

跨模块的字段约定、应用端口和固定回放统一见 [搭建契约](../contracts/README.md)。本章说明概念，搭建时以该契约统一模块之间的接口。

## 最小消息结构

```ts
type Message = {
  id: string;
  conversationId: string;
  serverSeq: number;        // 服务端在同一聊天内分配的递增序号
  turnId: string;
  partIndex: number;        // 从 0 开始，同轮片段顺序
  role: 'user' | 'agent' | 'system';
  kind: 'text' | 'voice' | 'sticker' | 'image' | 'file' | 'system';
  payload: {
    text?: string;
    assetId?: string;
    transcript?: { status: 'ready' | 'pending' | 'failed'; text?: string };
  };
};
```

服务端校验文本长度、媒体归属、类型、字段组合及权限。这个结构只展示公共概念，不能直接替代完整的服务端输入校验。

`serverSeq` 决定整个聊天的历史顺序；`partIndex` 决定同轮片段关系；时间戳用于显示时间。不要用浏览器当前时间或 WS 到达时间排序。媒体下载完成的先后也不应改变消息顺序。

## 输入状态与回复状态分别保存

```text
本地输入：editing → uploading → ready → submitting → saved
                                  ↘ failed / unknown
回复回合：accepted → processing → replying → completed
                            ↘ failed / cancelled / expired
```

消息服务保存成功只能证明 `saved`。`completed` 来自本轮真实完成事实；有文字已显示，也可能还有语音等待交付。

请求超时后，`unknown` 表示是否已保存尚不明确。用原 `clientInputId` 查询或重试幂等提交，避免为同一输入创建第二轮。主动再次说同一句话则是新的用户意图，应产生新 ID。

## WS 事件与历史接口共用一个归并入口

可运行的 [timeline.mjs](../examples/timeline.mjs) 接收不可变的 `message.created` 事件：同 ID 同内容忽略，同 ID 不同内容拒绝，同序号不同消息拒绝，其他聊天的消息拒绝。

```js
import { createTimeline } from '../examples/timeline.mjs';

const timeline = createTimeline('chat-demo');
// 历史分页和实时事件都调用 timeline.apply(event)。
// 页面只按 timeline.list() 返回的顺序渲染。
```

示例只处理创建事件。转写完成、已读、编辑和删除需要独立的带版本更新事件；不要通过复用 `message.created` 静默改写旧消息。

## 缺失与完成

先收到片段 2、后收到片段 1 时，按服务端顺序归并并显示“正在补齐”。收到 `turn.completed` 也应核对声明的最终片段数或最终游标；缺片段就补读，不能直接丢弃迟到内容。缺口不应让另一个聊天永久停住。

验收：重复事件只显示一次；乱序事件最终顺序一致；刷新后状态一致；失败能结束等待；两个聊天不串消息；服务端已保存但客户端超时不会重复执行。
