[中文](README.md) | [English](README.en.md)

# Chat Home · 个人 AI 聊天前端与搭建手册

给自己的 Agent 搭一个日常聊天的「家」。下载就能打开，名字、颜色和回复来源由你决定。前端使用原生 HTML、CSS 和 JavaScript，无需安装依赖或构建。

**[下载单文件 HTML](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.3.0/Chat-Home.html)**　·　**[下载可修改的前端 ZIP](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.3.0/Chat-Home-frontend.zip)**　·　[搭建手册](BUILDING.md)　·　[交给编码 Agent](AGENT_GUIDE.md)

| 想做什么 | 从这里开始 |
| --- | --- |
| 马上试用 | 下载 HTML，用浏览器打开。发送「分段」，观察文字、表情、文字，再刷新查看记录 |
| 套到自己的项目 | 解压前端 ZIP，双击 `index.html`，修改 [config.js](frontend/config.js) 和 [style.css](frontend/style.css) |
| 让模型回复 | 有兼容的文字接口时，按 [前端使用说明](frontend/README.md) 配置本机服务。已有后端可直接替换 `reply` 回调 |
| 只取轻量布局 | [原版布局模板](templates/chat-layout/README.md) 保留双头像、气泡与分组，使用内存数据，刷新重置 |
| 继续开发可靠聊天服务 | [搭建 Skill](skills/chat-home-builder/SKILL.md) 附独立前端、契约与回放，按 [阶段说明](AGENT_GUIDE.md) 接续 |

## 打开后能用什么

<img src="assets/chat-home.png" width="300" alt="Chat Home 手机聊天页面，虚构的手账对话与本机图片、表情、语音入口">

- **会话与记录**　新建、改名、分组、切换会话，分别保存草稿、聊天记录和配色。
- **消息与收藏**　按段显示回复，搜索并跳回原消息，多选复制文字、收藏和取消收藏。
- **图片与语音**　查看当前会话相册、保存图片、复用自制表情包、录音、试听和播放。

默认「本地示例」用固定规则回复，离线可用。记录保存在当前浏览器。启用本机文字代理后，模型会收到当前聊天最近 20 条文字（含本次），图片、语音和表情包留在本机。真实 Agent 的工具与记忆、跨设备同步、语音转写和合成需要自己的服务。详见 [功能范围](BUILD_STATUS.md)。

如果用它搭起了自己的聊天空间，记得在 [GitHub](https://github.com/birdisleeee/personal-ai-chat-home) 点一个 **Star**。

## 从源码启动

下载仓库后，直接打开 `frontend/index.html`，或使用 Node.js 22+ 运行以下命令。固定地址便于下次找回相同浏览器中的记录。

```sh
git clone https://github.com/birdisleeee/personal-ai-chat-home.git
cd personal-ai-chat-home
node frontend/serve.mjs
```

访问终端打印的 `http://127.0.0.1:4317/`。如果只下载了前端 ZIP，在解压目录运行 `node serve.mjs`。停止时按 Ctrl+C。

## 让编码 Agent 按步骤搭建

把仓库交给编码 Agent，或安装整个 [chat-home-builder](skills/chat-home-builder) 目录。下面这段可以直接发给它。

```text
先读 AGENTS.md 和 AGENT_GUIDE.md，复用 frontend/，保留现有会话与草稿隔离。
先用本地示例验证分段、刷新恢复、搜索、多选和媒体，再按我的需求修改配色与回复来源。
不要给我放还不能使用的按钮。把已验证的功能、缺口和下一步写到 build-state.json。
```

按 [搭建手册](BUILDING.md) 可以创建独立项目、运行 [契约回放](contracts/README.md)，或将前端迁到已有应用。主线专注于聊天。[DLC](dlc/README.md) 中的日记、打卡、花园和共读按需阅读，前端运行不依赖它们。

## 从哪里开始

先读 [搭建路线](docs/00-start.md)，再读 [聊天结构与模块地图](docs/01-architecture.md) 和 [消息模型](docs/02-messages.md)。随后按你正在做的聊天功能选择章节。

| 想实现的体验 | 章节 | 代码入口 |
| --- | --- | --- |
| 消息按序展示，重连不重复 | [消息与回合](docs/02-messages.md) | [timeline.mjs](examples/timeline.mjs) |
| 自然的气泡、连续消息、手机布局 | [聊天气泡](docs/03-bubbles.md) | [chat.css](examples/chat.css) |
| 文字、语音、表情穿插，按表达意图分段 | [分段与混合表达](docs/04-expression.md) | [segments.mjs](examples/segments.mjs) |
| 录音、播放、已有转写的展开与复制 | [语音](docs/05-voice.md) | 章节内代码 |
| 当前聊天图片、私有素材与原消息跳转 | [图片与相册](docs/06-album.md) | [views.mjs](examples/views.mjs) |
| 长按、复制、多选、摘录 | [消息操作](docs/07-selection.md) | [views.mjs](examples/views.mjs) |
| 自建表情目录，按语义选择表情 | [表情包](docs/08-stickers.md) | 章节内代码 |
| 主题、壁纸、不同聊天的外观 | [外观与阅读位置](docs/09-appearance.md) | [chat.css](examples/chat.css)、[follow-bottom.mjs](examples/follow-bottom.mjs) |
| 会话备注、分组、查记录、片段收藏与上下文用量 | [聊天管理与工具抽屉](docs/10-chat-tools.md) | [chat-tools.mjs](examples/chat-tools.mjs) |
| 理解前端和 Agent 的职责划分 | [WebSocket 边界](docs/11-ws-boundary.md) | 仅边界，不含接线实现 |
| 保存消息、媒体、设置与导出 | [存储与私密数据](docs/12-storage.md) | 数据与查询骨架 |
| 把章节交给编码 Agent 逐模块实现 | [按手册搭建](docs/13-build-with-agent.md) | 任务模板与验收要求 |

## 运行关键示例

安装支持 ES modules 与 `structuredClone` 的 Node.js 后，在本目录运行：

```sh
node examples/check.mjs
```

它检查乱序、重复事件、冲突检测、会话隔离、分段文字完整性、聊天工具与展示投影。聊天示例可独立运行，不加载 DLC。它不会启动网站，也不会连接任何网络。浏览器相关片段需要在自己的页面里集成；检查通过不代表录音、触摸和手机布局已经验收。

## 阅读约定

- **参考设计**：可按需求取舍，不代表某个现成产品的完整实现。
- **可运行示例**：位于 `examples/`，可运行其局部逻辑检查。
- **实现骨架**：章节内展示的局部代码；未提供的存储、鉴权、界面由读者实现。
- **验收情景**：用于判断自己的实现是否符合预期。

文档默认个人私用、同一账号管理多个聊天。多人共享、多账号和公开社区需要额外设计数据隔离与权限。

供工具读取的精简索引见 [llms.txt](llms.txt)，自动读取的仓库入口为 [AGENTS.md](AGENTS.md)。

## 检索词

个人AI聊天前端、AI陪伴聊天前端、聊天界面前端、个人AI前端、AI陪伴、AI伴侣聊天、Agent聊天界面、聊天气泡、语音气泡、消息分段、表情包、多模态聊天。

技术方向：Personal AI chat frontend、AI companion UI、chat UI template、vanilla JavaScript、HTML/CSS、WebSocket architecture、semantic message segmentation、voice messages、stickers、private media、message selection、responsive design。

## 参与整理与许可证

参与整理见 [CONTRIBUTING.md](CONTRIBUTING.md)。代码、模板和文档使用 [MIT License](LICENSE)。所有样本均为虚构，未附带私人聊天或个人媒体。新增图片、字体、表情和书籍时，请核实其分发许可。
