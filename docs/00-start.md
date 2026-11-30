# 先搭一个可以安心聊天的空间

本手册面向会读 HTML、CSS 和 JavaScript，或能借助编码 Agent 实现局部功能的人。你需要准备自己的 Agent 与消息服务；这里集中说明用户能看到、能操作的个人空间。

已有可直接复制的 [聊天页面模板](../templates/chat-layout/README.md)，可以先打开它，再逐项实现下文的数据与状态。模板保留列表、分组、双头像、详情、输入区和抽屉布局。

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

聊天完成后，若想加入日记、打卡、兴趣花园、共读或独立记忆展示，再阅读 [DLC 扩展区](../dlc/README.md)。聊天核心的数据层、示例和界面不依赖这些扩展。
