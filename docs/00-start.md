# 先搭一个可以安心聊天的空间

只想拿到可运行的页面，直接用 [独立前端](../frontend/README.md)。双击打开，输入「分段」点 → 暂存，输入框留空点 ✓ 发送，刷新检查记录。需要改名、换配色或接自己的 API、Webhook 或 Ollama，看 [搭建手册](../BUILDING.md)。只想保留页面骨架时，可以用 [轻量布局](../templates/chat-layout/README.md)。

下面介绍从头搭建或把本机版升级为持久聊天服务的顺序。浏览器里已有的功能可以直接复用，服务端历史和回合状态按自己的系统实现。

## 第一阶段：只有文字，也能成立

先做聊天列表、单个聊天、输入框、文字气泡和历史分页。给消息稳定 ID，把“发出”“已保存”“对方处理完成”区分开。切换聊天后，草稿与滚动位置应分别保留。

最小界面可以拆成以下组件。名称只是示意：

```text
Home
  ChatList
  Conversation
    ChatHeader
    ChatDrawer
      Conversation / Remark / Groups
      HistorySearch / SavedSlips / Images / Appearance
      ContextUsage
    MessageList
      MessageRow
        Avatar / Bubble / MessageMeta
    Composer
  Settings
```

先用虚构消息驱动页面：

```js
const sample = {
  id: 'msg-demo-1', conversationId: 'chat-demo', serverSeq: 1,
  turnId: 'turn-demo-1', partIndex: 0,
  role: 'agent', kind: 'text',
  payload: { text: '今天想先整理书架，还是先聊一会儿？' }
};
```

文字能够保存、重载、去重、按序出现后，再加多媒体。先证明消息可靠，可以避免之后在每一种气泡里重复处理故障。

## 第二阶段：表达有层次

加入一轮多片段，允许文字 → 表情 → 语音 → 文字。录音、媒体上传和转写各有状态。较长文字可自然分泡，短句保留完整。详见 [分段与混合表达](04-expression.md)。

## 第三阶段：补齐日常聊天工具

加入会话备注与分组、查找记录、消息多选、聊天片段收藏、聊天图片、当前聊天外观及上下文用量。这些都围绕同一个聊天展开，属于手册主线。抽屉负责组织入口，消息、媒体、收藏与设置分别保存各自的数据。

建议按以下顺序实现：

1. 文字聊天与历史保存。
2. 消息状态、重连补齐、阅读位置保持。
3. 分段、表情、图片与语音。
4. 备注与分组、记录查找、消息选择与片段收藏。
5. 聊天图片、外观、抽屉与真实上下文用量。

不必等所有模块齐全才开始使用。每章都可独立交给编码 Agent，要求它先遵循消息模型，再实现该章的验收情景。

## DLC 在主线之外

兴趣花园已内置。聊天完成后，若想加入日记、打卡、共读或独立记忆展示，再阅读 [DLC 扩展区](../dlc/README.md)。聊天核心的数据层、示例和界面不依赖这些扩展。
