[中文](README.md) | [English](README.en.md)

# Chat Home · 个人 AI 聊天前端搭建手册

面向个人AI聊天前端、AI陪伴聊天前端和聊天界面前端的开源搭建手册，附可直接使用的零依赖页面模板、设计说明、数据结构和关键算法示例。

想给自己的 Agent 搭一个可以日常聊天的“家”，可以先使用现成界面，再按模块补齐消息、语音、图片、表情和聊天工具。名称、称呼、布局与关系定义由你自己决定。

主线是一套完整的日常聊天体验：会话管理、消息收发、分段表达、文字／语音／表情／图片、消息选择与收藏、聊天图片、外观和上下文用量。名字、配色、布局、称呼及关系定义都由你决定。文中的人物、消息和资源编号均为虚构教学样本。

日记、打卡、兴趣花园、共读、独立记忆展示等放在 [DLC 扩展区](dlc/README.md)，不作为搭建聊天的前置条件。

项目提供可运行的界面模板、局部算法与架构手册。身份认证、可靠消息服务、长期存储、真实 ASR／TTS 和 Agent 接线需要在自己的应用中实现；WebSocket 章节只介绍边界。示例使用原生 JavaScript 和 CSS，方便迁移到自己的框架。

## 让编码 Agent 按步骤搭建

现在将搭建手册、Agent 实施说明和搭建 skill 放在同一个项目中：

- [BUILDING.md](BUILDING.md)：给人的完整搭建路线、创建命令与完成标准。
- [AGENT_GUIDE.md](AGENT_GUIDE.md)：告诉 Agent 各阶段读什么、写什么、怎样验证和接续。
- [chat-home-builder skill](skills/chat-home-builder/SKILL.md)：自带离线资料与空目录创建器，复制整个技能目录后仍可独立使用。
- [契约与逻辑回放](contracts/README.md)：共同的数据约定、应用端口与固定事件的预期结果。
- [BUILD_STATUS.md](BUILD_STATUS.md)：明确模板、逻辑参考、持久应用和真实接入的完成度。

克隆本仓库后，可以先创建自己的项目：

```sh
node skills/chat-home-builder/scripts/create-project.mjs ../my-chat-home
cd ../my-chat-home
node tools/check-reference.mjs
```

这能直接运行模板与逻辑参考。Agent 再依据实施说明完成自己的持久聊天和真实接入；不能把一组参考检查当作整套应用已经开箱接通。

如果这份手册或模板帮你搭起了自己的聊天页面，请记得在 [GitHub](https://github.com/birdisleeee/personal-ai-chat-home) 点一个 **Star**，支持后续维护。

<img src="assets/chat-template.png" width="320" alt="使用虚构数据的手机聊天页面模板预览">

## 先用现成的聊天界面

[聊天页面模板](templates/chat-layout/README.md) 可直接作为构建起点：已有会话列表、分组、聊天详情、双头像顶栏、文字气泡、输入区和右侧菜单。零第三方依赖，双击 [index.html](templates/chat-layout/index.html) 即可打开。

也可以克隆后在本机预览：

```sh
git clone https://github.com/birdisleeee/personal-ai-chat-home.git
cd personal-ai-chat-home
node templates/chat-layout/serve.mjs
```

按终端打印的本机地址预览。模板中的消息、草稿与发送交互只在内存里演示；真实功能按下面各章逐步接入。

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
