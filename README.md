[中文](README.md) | [English](README.en.md)

# Chat Home · 个人 AI 聊天前端与搭建手册

给自己的 Agent 搭一个日常聊天的「家」。装到安卓手机上，或在电脑里解压运行。聊天界面、接入服务、兴趣花园和搭建说明都在这个仓库里。

**[下载安卓 APK](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home.apk)**　·　**[下载 Windows x64 免安装包](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home-Windows-x64.zip)**　·　[前后端源码 ZIP](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home-frontend.zip)　·　[单文件离线体验](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home.html)

## 第一次打开

1. **安卓**　在 Android 10 或更高版本安装 APK，打开 Chat Home。应用内置手机端服务，可独立使用。建议先更新系统 WebView。
2. **Windows**　完整解压免安装包，双击 `start.cmd`。浏览器会打开聊天页。保留启动窗口，按 Ctrl+C 可退出服务。其他桌面系统可用下方源码启动。
3. **配置回复**　点右上角菜单里的「设置」，选择兼容 API、Webhook 或 Ollama，填完整请求地址、模型名和所需密钥。保存后重新打开设置，点「测试已保存的连接」。服务由你提供，测试和聊天可能计费。

第一次发送时，输入一段点 **→** 暂存，再写下一段。输入框留空时点 **✓** 整轮发出。没有接口也能用「本地示例」试发“分段”。单文件 HTML 使用固定回复。完整设置需要 APK 或随包启动的服务。

<img src="assets/chat-home.png" width="280" alt="原模板双头像、气泡和底部输入栏"> <img src="assets/chat-drawer.png" width="280" alt="会话抽屉里的备注、分组、文件记录、小录、图片、外观和设置">

## 聊天里可以做什么

- **聊天辅助**　可在设置里用当前模型、独立 API 或 Agent 译写上游提供的思考摘要，编辑提示词或恢复默认。自动联想从本会话的旧消息找相关片段。自主跟踪让当前模型判断是否需要稍后再问。三项默认关闭，开启后可能增加用量。详见[配置与示例](frontend/README.md#聊天辅助)。请使用 APK 或带服务的版本，单文件 HTML 只提供离线体验。
- **聊天和记录**　创建空组、调整成员、恢复原名，按日期或文字查找聊天。长按多选可复制、保存长图或收入小录。小录保留当时的片段和原消息入口。右上抽屉里的「当前信息窗口」显示接入返回的用量与剩余比例。
- **分段消息**　输入时用空行分泡，整轮发起一次主聊天请求。回复可按空行展示，Webhook 可指定语义顺序，穿插文字、图片、语音和表情。支持原位编辑、排队、表格、代码和引用。
- **图片、表情与文件**　多选或粘贴图片，查看相册和文件记录，给表情写说明、批量下架。看图需要视觉服务。文件传送、共享表情说明和插话需要[支持这些字段的接入](frontend/README.md#附件和插话)。
- **按住说话**　左滑取消，右滑转文字，松手先放入待发送区。可试听或修改文字，点 ✓ 提交。长按语音气泡可在原声下方展开文字、复制或多选。录音默认只留本机，安卓和桌面服务可在「设置 → 语音转文字」[配置独立接口](frontend/README.md#语音转文字)。
- **自定义美化**　默认沿用[原聊天模板](templates/chat-layout/README.md)的中性灰白。在手机底栏点「主页 → 统一外观」，设置界面背景、图标和文字。点聊天里的双头像或「当前聊天外观」，单独调整背景、头像、气泡、标题栏和文字。支持实时预览、拖动裁图和本机预设。
- **兴趣花园**　返回聊天列表，点手机底栏「主页」里的「兴趣花园」就能写手记。接入后可以探索一次或开启每天探索。只发送主题，手机系统或电脑服务负责调度，生成结果保存在花园。

记录保存在当前设备的应用或浏览器里。手机与电脑各自独立。安卓支持同步 Webhook，电脑还可接异步回调和主动推送。详见[接入与隐私说明](frontend/README.md)、[安卓构建](android/README.md)和[功能范围](BUILD_STATUS.md)。

## 从源码启动

用 Node.js 22.13 或更高版本，推荐 24。无需安装 npm 依赖。

```sh
git clone https://github.com/birdisleeee/personal-ai-chat-home.git
cd personal-ai-chat-home
node frontend/serve.mjs
```

访问终端打印的 `http://127.0.0.1:4317/`。前后端源码 ZIP 在解压目录直接运行 `node serve.mjs`。只取布局可用[轻量模板](templates/chat-layout/README.md)。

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
| 双头像、壁纸、不同聊天的外观 | [外观与阅读位置](docs/09-appearance.md) | [chat.css](examples/chat.css)、[follow-bottom.mjs](examples/follow-bottom.mjs) |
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

还可搜索 Android APK、Node.js、SQLite、Webhook、Ollama、Personal AI chat frontend、AI companion UI、chat UI template、vanilla JavaScript、HTML/CSS、WebSocket architecture、semantic message segmentation、voice messages、stickers、private media、message selection、responsive design。

## 参与整理与许可证

参与整理见 [CONTRIBUTING.md](CONTRIBUTING.md)。Windows 包的内置 Node.js 运行时附独立许可。项目代码、模板和文档使用 [MIT License](LICENSE)。所有样本均为虚构，未附带私人聊天或个人媒体。新增图片、字体、表情和书籍时，请核实其分发许可。
