# 从打开页面到接入自己的聊天服务

## 先选最短路径

| 手里的材料 | 第一步 | 成功的标志 |
| --- | --- | --- |
| 单文件 HTML | 用浏览器打开，发「分段」 | 文字、🌱、文字依次出现，刷新后仍在 |
| 前端 ZIP 或源码 | 打开 [独立前端说明](frontend/README.md)，复制整个 `frontend/` 或解压 ZIP | 单独放在空目录也能打开，浏览器无需加载外部资源 |
| 已有文字接口 | 按前端说明配置本机代理或替换 `reply` | 标题下显示接口模式，使用自己的测试回复验证来源 |
| 自己的 UI 和服务 | 取 [契约](contracts/README.md) 与 [回放样本](contracts/replay-cases.json) | 同一批乱序事件在现有页面得出一致顺序与冲突结果 |
| 打算交给 Agent 持续开发 | 读 [实施说明](AGENT_GUIDE.md)，按下节生成项目 | 工程内含可运行前端、文档和 `build-state.json` |

单文件适合试用，后续改造建议保留拆分源码。只需要页面骨架可选 [轻量布局](templates/chat-layout/README.md)，其中的数据在刷新时重置。双击文件没有固定来源保证，长期本机使用建议一开始就用固定地址。不同地址与不同模式的记录不会自动迁移。

## 第一次改成自己的页面

1. 在 [config.js](frontend/config.js) 修改 `title`、`name`，设置 `sample: false`，再选择一个新的 `storage` 名字。打开时应该只有一个空白聊天。要保留原记录就保持原资料库名，用会话菜单改名。
2. 在 [style.css](frontend/style.css) 调整 `--ink` 和 `--canvas`，同时检查文字与背景的对比度。新建第二个聊天，修改它的外观，回到第一个确认互不影响。
3. 需要远端回复时，在 [前端说明](frontend/README.md) 选一种文字接口。普通文本按空行分段，结构化数组严格按返回顺序渲染。媒体与文字混排要由自己的回调准备好有权读取的 Blob。浏览器端不保存模型密钥。
4. 需要跨设备、可靠重试或完整 Agent 会话时，按 M1 至 M5 补服务端。保留原页面，把聊天快照替换为服务端历史和事件归并后的投影。不要直接给本机消息补造 `serverSeq`。

## 用三组操作验收

| 操作 | 预期 |
| --- | --- |
| 在 A 留下未发草稿，切到 B 发送，再刷新并返回 A | A 的草稿还在，B 的回复只在 B |
| 在 A 添加图片、录音和表情，搜索一条文字，倒序选两条复制、收藏，刷新 | 图片能从相册定位，录音能播放，复制按历史顺序，收藏仍可回到原文 |
| 让测试接口延迟，切到 B 写草稿，再让 A 返回。下一次故意返回错误 | 原回复回到 A，B 的输入不变。错误可见，刷新无自动重试，界面不切换成示例回复 |

在目标设备复核键盘、录音权限、返回、滚动与长按。没有麦克风条件时，记录为未验。桌面浏览器模拟不能代替真机。

## 常见问题

- **刷新后记录像是丢了。** 核对浏览器资料、文件路径、端口、`storage` 与回复模式。打开旧地址再判断。不要先清除站点数据。
- **只能看到固定回复。** 双击打开默认走本地示例。启动配置好的本机服务后，用终端打印的链接访问。自定义 `reply` 会优先于本机代理。
- **收到「回复未确认」。** 检查接口完整路径、模型名、鉴权与返回结构。先到自己的服务核对上一轮，避免重复请求。用 `node frontend/check.mjs` 可以单独检查静态资源和代理协议。
- **录音按钮未显示。** 检查 HTTPS 或本机地址、MediaRecorder 与麦克风权限。图片和录音仅存于浏览器，文字代理不会把它们发给模型。

## 用整个仓库创建新项目

准备 Node.js 22 或以上，克隆仓库后执行：

```sh
node skills/chat-home-builder/scripts/create-project.mjs ../my-chat-home
cd ../my-chat-home
node frontend/check.mjs
node tools/check-reference.mjs
node frontend/serve.mjs
```

目标目录必须不存在或为空。脚本先核对随包文件摘要，再复制资料；不安装依赖、不联网、不覆盖已有项目。`--plan` 只查看计划，`--verify-only` 只核对随包资料：

```sh
node skills/chat-home-builder/scripts/create-project.mjs ../my-chat-home --plan
node skills/chat-home-builder/scripts/create-project.mjs --verify-only
```

生成项目包含独立前端、轻量模板、核心示例、契约、回放样本、搭建说明和阶段记录。DLC 只作为可选参考，不会被核心检查加载。生成目录不含原仓库的 Git 历史或任何运行凭据。

## 使用搭建 skill

将下载仓库中的整个 `skills/chat-home-builder/` 目录复制到你的编码工具支持的 skills 目录，保留其中的 `assets/`、`scripts/` 和 `agents/`。skill 已带齐资料，不依赖仓库外的相对路径。

在 Codex 的常见本机布局下，目标为 `~/.codex/skills/chat-home-builder/`。若工具使用自己的技能目录，以该工具的配置为准。没有 skill 功能时，直接把本仓库或生成项目交给 Agent 读取 `AGENTS.md` 和 `AGENT_GUIDE.md`。

安装后可以这样要求 Agent：

```text
使用 $chat-home-builder，读取随包的搭建手册和契约。
在新的空目录创建我的聊天项目，先跑通 frontend 和 reference。
之后按 M1 到 M4 实现持久聊天与我选择的媒体模块。
保持我的 Agent、审美与技术栈，不实现生活 DLC。
每阶段更新 build-state.json，告诉我真实完成项和缺口。
```

从安装后的 skill 单独创建时，运行该 skill 自己的 `scripts/create-project.mjs`，把目标目录作为参数；无需重新克隆原仓库。

## 用于已有项目

已有项目不运行空目录创建器覆盖。让 Agent 先读实施说明与 [契约](contracts/README.md)，盘点现有消息、状态、存储和视图，再按阶段映射。可以复用算法，也可以用自己的实现，只要满足同样的可观察结果。

## 阶段完成条件

| 阶段 | 完成必须有的结果 |
| --- | --- |
| M0 页面 | 可运行入口、会话/草稿隔离、虚构数据和设备尺寸检查 |
| M1 消息域 | 统一归并、冲突处理、回放结果，且 UI 使用该状态 |
| M2 持久受理 | 重启保留、幂等查询、响应丢失不重复执行、私有分页 |
| M3 交付恢复 | 有序片段、完成补齐、终态、断线和重启后的交付核对 |
| M4 聊天模块 | 用户所选媒体与工具的成功/空/失败/切换验证 |
| M5 真实接入 | 自己的 Agent 与目标设备真实验证，仍待项明确 |

## 生成自己的单文件版

在仓库或生成工程的根目录运行以下命令。输出文件必须不存在。生成器把本地的样式、配置和脚本内嵌到一个 HTML 文件，不包含浏览器里的聊天记录或本机代理。发布前检查自己的配置和静态内容是否适合公开。

```sh
node tools/build-html.mjs ../My-Chat.html
```

## 维护随包资料

原仓库的 `frontend/`、`docs/`、契约、示例和模板是维护源。修改后用下列命令更新 skill 内的离线副本并核对一致性：

```sh
node tools/package-skill.mjs --write
node tools/package-skill.mjs --check
node tools/check-reference.mjs
```

生成出来的聊天项目不需要再次打包 skill；它只使用已有资料并实现自己的应用。
