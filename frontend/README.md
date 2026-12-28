# 直接使用 Chat Home

解压后双击 [index.html](index.html)。不需要安装依赖。初次打开有一段虚构对话，标题下写着「本地示例」。发一句「分段」，应该依次出现文字、🌱 和文字。刷新后再查找刚才的消息，就能验证浏览器是否允许保存。

手机点左上角返回列表。点加号新建会话。聊天右上角的菜单可以改名、设分组、搜索、选消息、看收藏和图片、切换配色、删除当前会话。长按文字或右键可以进入多选，也可以走菜单。多选后按聊天顺序复制文字。收藏是原消息的星标，取消收藏不删除原消息。

## 哪些文件需要复制

| 用法 | 文件 |
| --- | --- |
| 双击或放进自己的静态目录 | 同目录保留 [index.html](index.html)、[style.css](style.css)、[config.js](config.js)、[store.js](store.js)、[app.js](app.js)，随发布内容保留 MIT 许可证 |
| 固定本机地址，或让文字接入模型 | 再保留 [serve.mjs](serve.mjs)，需要 Node.js 22+ |
| 检查复制是否完整 | 另带 [check.mjs](check.mjs)，在本目录运行 `node check.mjs`。只访问回环地址，使用模拟上游，不消耗模型额度 |

在 [config.js](config.js) 把 `title` 换成网页标题，`name` 换成默认会话名，`sample` 设成 `false` 可让新资料库从空白开始。已有聊天沿用保存的名字和内容。修改现有会话请用菜单。配色在 [style.css](style.css) 顶部，`--ink` 控制我方气泡，`--canvas` 控制背景。

## 需要固定地址时

在解压出的前端目录打开终端，执行以下命令，再访问终端打印的 `http://127.0.0.1:4317/`。停止时按 Ctrl+C。

```sh
node serve.mjs
```

本机服务只绑定 127.0.0.1。用终端打印的地址打开，其他主机名会被拒绝。端口占用可设置 `CHAT_PORT`。如果要在手机上使用，把五个静态文件放在自己的 HTTPS 站点，或让已有应用托管。手机的 127.0.0.1 指向手机自身。

## 已有文字模型接口

可选的本机代理适用于接受 `{ model, messages, stream: false }` 并返回 `choices[0].message.content` 字符串的 HTTP 服务。它不负责模型安装、工具调用、流式输出或 Agent 会话管理。

1. 在前端目录**外**创建自己的 `chat.env`。将以下示例的完整地址与模型名换成服务实际值。下例假定你已有一个在本机 1234 端口运行的兼容服务。
2. 若服务要求 Bearer 鉴权，在同一文件另起一行填写 `CHAT_KEY=` 后接自己的值。无需鉴权时省略。不要把密钥放进网页、Git 或静态资源目录。
3. 在前端目录运行下面的命令。看到「模型接口 · 仅文字」后，发一句不含隐私的测试文字，检查是否有回复。配置变化后重启服务并刷新页面。

```dotenv
CHAT_ENDPOINT=http://127.0.0.1:1234/v1/chat/completions
CHAT_MODEL=your-model-name
```

```sh
node --env-file=../chat.env serve.mjs
```

连远程服务时地址必须为 HTTPS。本机代理只转发当前会话最近 20 条文字，包含本次输入。图片、录音、表情、草稿和其他聊天不会传给模型。服务失败时保留我方文字并显示「回复未确认」。刷新不重发。重新输入属于新的请求，可能再次计费。按 Ctrl+C 停止服务后，不带配置重新启动可回到本地示例。

## 已经有自己的聊天应用

在 [config.js](config.js) 末尾设置 `reply` 函数就能替换文字回复来源。它优先于本机代理。先用下面的离线例子检验自己的修改。刷新后应显示「自定义接口 · 仅文字」。发一条文字，会得到三个按顺序排列的气泡。

```js
window.ChatHomeConfig.reply = async ({ text }) => [
  { kind: 'text', text: '收到「' + text + '」' },
  { kind: 'sticker', text: '🌱' },
  { kind: 'text', text: '这三条属于同一轮。' }
];
```

接入已有后端时，用下面的函数替换上例。假设你的站点已提供同源 `POST /api/chat` 并返回 `{ "reply": "一段话" }` 或 `{ "reply": [ ... ] }`。这个路由由你的站点实现。示例中的路径、请求和返回字段按现有接口调整。已有后端自己管理历史时，可以省略 `history`，避免末条输入重复加入上下文。

```js
window.ChatHomeConfig.reply = async ({ conversationId, clientInputId, text, history, signal }) => {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationId, clientInputId, text, history }),
    signal
  });
  if (!response.ok) throw new Error('未确认回复');
  return (await response.json()).reply;
};
```

- `history` 由 `{ role: 'user' | 'assistant', content }` 组成，末项就是 `text`。回调最长等待 60 秒，网络调用应传入 `signal`。
- 字符串按空行分泡，含三反引号代码围栏时整条保留。语义分段由生成方决定，回复数组的每个元素对应一个气泡，最多 128 段。先准备齐所有片段，再按数组顺序显示。
- 自定义回调可以返回 `{ kind: 'image' | 'sticker' | 'voice', blob }`。这里的 `blob` 是浏览器 Blob 对象。后端若返回媒体 ID，请在回调中经自己的授权接口取回文件并调用 `response.blob()`，再组成数组。JSON 字符串、未校验的远端 URL 不能直接代替 Blob。
- 每个聊天一次等待一轮，期间可以写下一条草稿、切换聊天。异步回复回到原会话。只在远端确认受理后，才可将本地输入映射为正式历史消息。

## 本机数据和使用边界

- 文字、收藏、主题、分组和媒体保存在 IndexedDB。草稿与上次打开的会话保存在 localStorage。使用同一个浏览器、资料目录、地址和端口。不同的本地文件路径、浏览器和端口可能各有一份数据。文件模式若禁止存储，改用固定本机地址。
- 本地示例、模型接口和自定义回调各有独立资料库。同一模式更换模型或收件服务时，请先修改 `storage` 使用新名字，避免把旧聊天发往新服务。改回原名字可再打开原资料库。清理站点数据、隐私窗口关闭或浏览器清退空间可能使记录丢失。此版本没有云备份。
- 图片支持 JPEG、PNG、WebP、GIF，单个文件上限 8 MiB。点笑脸可导入图片做表情包，之后可在当前聊天复用。点麦克风录音，停止后先试听再添加，关闭弹窗取消，最长 60 秒。麦克风需要浏览器支持、权限与安全环境，录音格式由浏览器决定。
- 每次启动会读取本机所有会话，每次写入保存当前聊天快照，适合小规模个人使用。大量历史应迁移到按消息分页的存储。删除会话会一同清除该聊天的收藏与媒体。并发修改冲突时会阻止较旧页面覆盖新内容，请先保留草稿再刷新。
- 仅供单人本机使用。公开部署涉及登录、数据隔离、限流与媒体授权，需要自己的服务端。请勿将此本机代理转发到公网。

用这个前端搭起自己的聊天空间后，欢迎到 [GitHub](https://github.com/birdisleeee/personal-ai-chat-home) 点一个 Star。
