[中文](README.md) | [English](README.en.md)

# Chat Home · 个人 AI 聊天前端与搭建手册

给自己的 Agent 搭一个日常聊天的「家」。装到安卓手机上，或在电脑里解压运行。聊天界面、接入服务、兴趣花园和搭建说明都在这个仓库里。

## 第一次使用，怎么接入 API 或 Webhook？

已经装好了？直接看 [设置入口](#2-从这里进入设置) · [兼容 API 填法](#兼容-api) · [Webhook 填法](#webhook) · [测试连接](#4-保存并测试)

### 1. 选一个适合你的下载包

- **安卓手机**　[下载 Chat-Home.apk](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home.apk)。在 Android 10 或更高版本上安装后直接打开，手机自带接入服务，无需电脑。
- **Windows 电脑**　[下载 Windows x64 免安装包 ZIP](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home-Windows-x64.zip)。先全部解压，再双击 `start.cmd`，保持启动窗口开着。浏览器没有自动打开时，复制窗口里显示的网址访问。
- **macOS、Linux 或想改代码**　[下载前后端源码 ZIP](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home-frontend.zip)。安装 Node.js 22.13 或更高版本，在解压目录打开终端，运行 `node serve.mjs`，再打开终端显示的网址。
- **只想试试界面**　[下载单文件 HTML](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.7.0/Chat-Home.html)。直接打开就能体验固定回复，试着发一句「分段」。

> **找不到「接入方式」？** 直接打开 `Chat-Home.html` 或 `index.html` 只能离线体验。要连接自己的 AI，请安装 APK，或在电脑上启动服务后打开它提供的网址。

### 2. 从这里进入设置

打开聊天，点联系人名字下面的 **「本地示例」**，也可以点右上角 **☰ → 设置**。如果你在聊天列表，点左上角的滑杆图标。下图红圈中的两个入口都能打开设置。

<img src="assets/setup-chat.png" width="340" alt="聊天界面，点联系人名字下面的本地示例"> <img src="assets/setup-list.png" width="340" alt="聊天列表，点左上角的滑杆按钮">

在设置里往下滑，找到 **「接入方式」**，点显示「本地示例」的下拉框。上方的「聊天辅助」可以先跳过。

<img src="assets/setup-mode.png" width="320" alt="接入方式下拉框，默认选中本地示例">

### 3. 按你手里的资料选一种

- 拿到模型服务商提供的 API Key 和模型名，选 **「兼容 API」**。
- 拿到 Agent 或工作流提供的消息接收地址，选 **「Webhook」**。

图中的 `example.org` 和 `demo-chat` 只演示格式，请换成自己的地址和模型名。Chat Home 不附带模型或密钥。「上下文窗口上限」可以先留空。

#### 兼容 API

1. **完整请求地址**　填服务商提供的 Chat Completions 完整地址。如果服务商给的基础地址是 `https://example.org/v1`，对应的聊天接口通常是 `https://example.org/v1/chat/completions`。已经有完整地址就直接粘贴。
2. **模型名**　从服务商的模型列表复制模型 ID，保留大小写和版本号。
3. **密钥或 Bearer 令牌**　粘贴 API Key 本身，省略 `Bearer` 前缀。服务无需密钥时留空。

<img src="assets/setup-api.png" width="330" alt="兼容 API 填写示例，包括完整请求地址、模型名、密钥和保存设置按钮">

#### Webhook

1. **完整请求地址**　填 Agent 或工作流接收消息的 HTTPS 地址，例如 `https://example.org/webhook`。请使用能接收 JSON POST 的接口，聊天网页地址无法接收这类请求。
2. **密钥或 Bearer 令牌**　如果服务要求验证，填它提供的令牌本身，否则留空。这里不用填模型名。
3. **检查返回格式**　测试连接时，服务会收到 `connection.test` 请求，需直接返回带文字的 JSON，例如 `{"reply":"你好"}`。安卓聊天也需要直接返回，电脑还支持异步回调。[查看 Webhook 的收发示例](frontend/README.md#webhook-示例)

<img src="assets/setup-webhook.png" width="330" alt="Webhook 填写示例，包括完整请求地址、可选令牌和保存设置按钮">

已在电脑上安装 Ollama 的用户也可以选「Ollama」。[查看本机接入说明](frontend/README.md#在设置中接入)

### 4. 保存并测试

点 **「保存设置」**，页面会自动刷新。重新进入设置，点 **「测试已保存的连接」**。看到 **「已收到测试回复」** 就可以回去聊天了。测试和聊天可能消耗服务商额度。

<img src="assets/setup-test.png" width="320" alt="保存并重新进入设置后，点测试已保存的连接">

**测试失败时**，先核对完整地址、模型名和密钥。远程地址要用 HTTPS，不能带 `?key=…` 这类参数。手机上的 `127.0.0.1` 指向手机自己，连接电脑上的服务时请填写手机能访问的地址。

**发第一条消息**　输入一段话，点 **→** 暂存。还想补充就继续输入，等输入框为空时点 **✓**，把这一轮一起发出。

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
