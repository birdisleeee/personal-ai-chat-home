# 搭建契约

这里把各章中需要共同遵循的约定收在一个入口。运行时字段校验见 [chat-contracts.mjs](chat-contracts.mjs)，类型与端口见 [ports.ts](ports.ts)，固定回放见 [replay-cases.json](replay-cases.json)。它们是参考接口，不是已部署的 API。

## 身份与顺序

| 字段 | 由谁决定 | 作用 |
| --- | --- | --- |
| conversationId | 自己的聊天服务 | 聊天归属，不由备注推导 |
| clientInputId | 输入发起方 | 一次逻辑输入的受理与不明状态核对 |
| turnId | 受理服务 | 一轮处理与输出片段的共同身份 |
| id | 消息服务 | 单条可见消息的稳定身份 |
| partIndex | 同轮交付队列 | 同角色、同回合从0起的片段编号 |
| serverSeq | 持久消息服务 | 当前聊天内的历史顺序 |
| sessionId | Agent 运行环境 | 上下文会话，不等于聊天列表或浏览器页面 |

用户和 Agent 可以在同一轮各有 partIndex=0，唯一性需包括 role。正式历史序号不使用客户端时间或媒体下载先后代替。

## 输入与回合

受理键为 `(owner, conversationId, clientInputId)`。同键同内容返回原 accepted 结果；同键异内容冲突。网络超时先查询原键，不能直接创建第二个键让 Agent 再执行。

输入内容、受理结果与 outbox 的持久边界由应用实现。只保存到内存不算 accepted 的持久证明。消息写入或 WS 连接成功也不等于 turn completed。

回合正常状态为 accepted → processing → replying → completed；失败、取消、过期有各自终态。状态更新携带递增 revision，旧事件不覆盖新状态。unknown 是客户端尚不确定，不是服务端可以凭空写入的完成事实。

## 多种消息与更新

text 保存 text；voice、image、sticker、file 保存稳定 assetId。voice 转写有 pending/ready/failed，只有 ready 的 text 可当已有文字复制。大文件字节、签名下载 URL 和供应商 Key 不进入普通消息正文。

`message.created` 不改旧事实；转写、媒体就绪、编辑或删除使用单独带版本的更新。这个版本的回放仅执行 created，更新和权限仍需要目标应用实现。完成事件应带最终片段数或最终游标，缺口需要补读。

## 服务端边界

[ports.ts](ports.ts) 定义受理、查询、分页与授权媒体读取的输入输出。owner 来自服务端认证上下文，不相信浏览器随意提交的 owner 字段。Agent 接收与 WS 连接是可替换适配，不在这里提供特定框架接线。

## 端口错误约定

适配层把自己的服务错误映射为 `ChatPortError`，包含 `code` 和 `retryable`；不要求已有后端改变原来的路由或协议。

| code | 调用方处理 |
| --- | --- |
| INVALID_INPUT | 保留输入，显示需要修正的字段；不循环重试 |
| INPUT_CONFLICT | 同一输入 ID 已对应不同内容；先核对原受理事实 |
| UNAUTHORIZED | 重新取得自己的有效会话，不把失败显示成已发送 |
| FORBIDDEN | 当前主体无权操作；不靠前端隐藏按钮代替服务端校验 |
| NOT_FOUND | 当前授权范围内没有该资源或回合；保留原阅读状态 |
| ASSET_EXPIRED | 保留消息和文件记录，显示资源已过期 |
| TEMPORARY_UNAVAILABLE | 读操作可有界重试；写入结果不明仍按原输入 ID 核对 |

`getInputStatus()` 查无受理记录使用 `{ state: 'not-found' }` 正常返回，不与上面的资源异常混淆。认证或权限失败不能伪装成同一主体的 not-found；服务端也不向其他主体泄露资源存在性。网络断开时尚无端口结果，客户端保持 unknown，不能因 `retryable` 字段就盲目重复执行。

## 回放的证明范围

```sh
node tools/check-reference.mjs
```

回放证明乱序、重复、冲突与聊天隔离的可观察结果，且完整保留文字。持久受理、响应丢失后的业务幂等、数据库恢复、真实媒体与权限不能由这组内存回放证明，按实施阶段另验。
