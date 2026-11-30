# 聊天管理与工具抽屉

抽屉围绕当前聊天组织入口：对话身份与状态、备注、分组、查找记录、片段收藏、聊天图片、外观及当前上下文用量。打开、关闭这些工具都应回到原聊天状态。

```text
ChatDrawer（绑定当前 conversationId）
  ConversationIdentity / LastMessage / ConnectionState
  LocalRemark / ConversationGroups
  HistorySearch
  SavedSlips
  ChatImages
  CurrentAppearance
  ContextUsage
```

页面名字可以自定。这里用“片段收藏”称呼从多选消息生成并保存的聊天小票。

## 备注与会话分组

显示备注与 Agent 身份分开。本机修改名字，只改变列表、标题和抽屉显示，不改变 Agent 名称、系统提示、会话 ID 或历史角色。

```js
const preferences = {
  remarks: { 'chat-demo': '聊天伙伴' },
  groups: [
    { id: 'group-demo', title: '日常', conversationIds: ['chat-demo'] }
  ]
};
```

这些是虚构标签。备注可以仅存在本机；保存失败应反馈失败。分组保存已有会话 ID 的集合，一条会话可属于多个分组。删除分组不删除聊天，也不把独立 Agent 合并成群聊。

[chat-tools.mjs](../examples/chat-tools.mjs) 提供显示名与分组成员的纯函数示例。实际存储增加格式版本、长度限制和输入校验；加载损坏设置时回落到默认值，不阻止聊天打开。

验收：备注留空恢复默认显示；改备注不改消息身份；重复成员只显示一次；未知会话 ID 被忽略；删除分组后原聊天可继续。

## 查找聊天记录

入口始终携带当前 `conversationId`。按日期查找时固定用户时区，把某日转换为起始包含、结束不包含的范围；不要把“当天”直接等同于服务器 UTC 日期。

```ts
type ChatSearchQuery = {
  conversationId: string;
  query?: string;
  localDate?: string;
  timezone: string;
  beforeSeq?: number;
  limit: number;
};
```

完整历史查询需要服务端索引与有界分页。关键词与日期可按需求分别实现；示例 `searchLoadedMessages()` 仅查询当前加载的文字和已有转写，界面必须标明这个范围。搜索不触发历史语音识别，也不下载所有媒体。

结果保存原消息 ID。点击后读取该消息附近的一页，进入定位阅读状态，保留“返回查找结果”和“回到最新”两个方向。新消息仍可接收，不能把正在查找的历史视图拉回底部。

验收：同样的关键词出现在另一聊天时不串结果；查询为空不扫描全库；历史缺页可补读；返回保留查询条件、月份或日期与结果位置。

## 片段收藏与聊天小票

用户多选消息后，可以复制，也可以生成聊天小票并主动收藏。小票保存选中时的文字、顺序与可见样式，日后主题改变不重写旧小票。

```js
const savedSlip = {
  id: 'slip-demo-1', conversationId: 'chat-demo',
  imageAssetId: 'asset-demo-slip',
  messageIds: ['msg-demo-1', 'msg-demo-3'],
  searchText: '两条虚构消息的文字快照',
  styleSnapshot: { ownBubble: '#d8e7dd', otherBubble: '#ffffff' },
  createdAt: '2030-06-01T10:00:00+08:00'
};
```

生成流程：按原消息顺序取快照 → 准备字体和有权读取的素材 → 计算小票布局 → 渲染 PNG → 展示预览 → 按用户操作下载或保存独立收藏记录。可用 Canvas 自行排版，也可选合适的渲染方案；本手册未提供完整截图渲染器。

设置尺寸和像素总量上限，过长时要求减少选择或分页。不要截取抽屉背后的整屏，也不要把菜单按钮、未选择消息或其他聊天的内容画进去。正文快照用于收藏检索，不能从生成图片里猜回文字。

收藏成功需要资源上传与记录保存均确认。失败保持选择，允许按稳定操作 ID 重试，避免留下重复小票。删除收藏与删除原消息是不同操作。

收藏列表按当前聊天查询，支持预览、下载与已有文字查找；原消息仍存在时可以返回定位。保存到设备时按实际结果提示“已打开保存菜单”或“已请求下载”，不把发起下载称为已确认写入相册。

验收：小票只含所选片段；多选顺序不同不改变历史顺序；切换聊天不串收藏；重复确认不产生重复记录；保存失败后可继续操作；旧主题样式保持。

## 当前聊天图片与外观

“图片”打开当前聊天的媒体索引，见 [图片与相册](06-album.md)。独立个人相册可作为进一步扩展，但当前聊天图片属于主线。

“当前聊天外观”修改当前 `conversationId` 的覆盖设置，见 [外观与阅读位置](09-appearance.md)。标题、语音条、文字气泡和转写框可以共享变量，但各自的材质规则要明确。

## 当前上下文用量

上下文用量来自 Agent 或消息服务提供的有效测量，至少包含聊天 ID、当前 Agent 会话 ID、测量顺序、已用量与上限：

```js
const measurement = {
  conversationId: 'chat-demo', sessionId: 'session-demo',
  sequence: 7, status: 'valid',
  usedTokens: 12000, limitTokens: 128000
};
```

这些是虚构数值。[chat-tools.mjs](../examples/chat-tools.mjs) 的 `contextUsage()` 只挑选同聊天、同当前会话的最新有效测量。失败回合的估值、其他聊天的数据和旧会话测量均不拿来填当前进度。

未取得有效测量时显示“等待更新”，不要展示假 0。新建 Agent 会话后等待新测量，旧的可见聊天记录继续保留；切换 UI 页面本身不创建新 Agent 会话。测量过旧时注明状态，不用当前消息字符数推算精确 token。

验收：两个聊天不串用量；新会话不沿用旧百分比；非法上限与失败测量被忽略；迟到的旧测量不覆盖新测量；超限时仍保留原数值并限制进度条宽度。

## 可选的回合随记与设置

如果提供回合摘要或随记，只展示生成方明确允许用户查看的内容，不读取或暴露模型内部隐藏推理。保存 `turnId + status + text`，同轮在首个适合的位置放一个入口，文字与语音片段都能挂载。

```js
const acceptedTurn = {
  id: 'turn-demo',
  optionsSnapshot: { visibleNoteEnabled: false }
};
```

设置在接受输入时冻结。关闭只影响后续新回合，旧已生成内容仍可读；再开启不自动为关闭期间的历史补生成。可见开关应对应真实可用的服务端能力，不能只在页面上切一个开关就声称改变了 Agent 行为。

验收：同轮双语音只有一个入口；关闭期无新生成；切换聊天不串随记；已有内容展开不触发重新生成。

## 未读、连接与回合状态

```js
const unread = latestServerSeq > lastReadServerSeq;
const preferences = { desktopNotification: false, sound: false };
```

两边游标来自同一聊天的消息服务。阅读位置、未读游标、连接状态和 Agent 的处理状态分别维护。只有用户主动开启后才请求通知权限；系统拒绝权限时保留页面内提示。

先做站内未读入口。跨设备推送需要额外的订阅、权限与服务端投递设计，WS 在线状态不代表已实现后台推送。

验收：离开页面不等于已读；重连不重复提醒同一条消息；静音后仍显示未读；断线不把正在处理的回合误判为完成。
