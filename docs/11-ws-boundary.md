# WebSocket 的职责边界

本章只说明前端需要什么，不提供 Agent 框架适配、连接代码、凭据配置或具体部署教程。自己的 Agent 通过 WebSocket 与消息服务交换事件，前端消费统一的消息与状态。

## 前端消费的事件概念

```ts
type HomeEvent =
  | { type: 'message.created'; message: Message }
  | { type: 'turn.status'; conversationId: string; turnId: string; revision: number; status: string }
  | { type: 'media.ready'; conversationId: string; messageId: string; revision: number; assetId: string };
```

`Message` 在 [消息模型](02-messages.md) 定义。这里是概念类型，具体协议由自己的服务决定，`status` 在正式实现中应收窄为明确枚举。

WebSocket 解决实时通知，不自动解决消息落盘、幂等、授权、丢失补齐和应用级确认。重新连上后，需要依据服务端游标补齐历史，再归并实时事件。连接建立成功不等于旧消息已经补齐。

浏览器传统 `WebSocket` API 不提供自动接收背压。接收侧需要有界队列、批量渲染与补读策略，避免每个细小状态都立即重绘整页。[MDN WebSocket 说明](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)

## 界面不承担的工作

Agent 的模型、人格、工具、记忆和会话策略由其运行环境管理。前端保存 `conversationId` 与 Agent 绑定，不因刷新页面创建新 Agent 会话。

浏览器不保存模型供应商密钥，不直接操纵 Agent 内部目录。服务端完成身份和资源权限检查；客户端的隐藏按钮不构成授权控制。

## UI 可以独立验证

先用合成事件验证消息归并、分段、图片加载、语音入口和失败状态。等自己的消息服务准备好，只替换事件来源和数据接口，保留同一个状态归并入口。

验收：离线时界面明确提示；恢复后不重复消息；一个聊天的事件不更新另一个聊天；状态过期或未知时有补齐入口；不会因为页面重复挂载而重复订阅。
