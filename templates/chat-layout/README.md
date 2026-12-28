# 可直接使用的聊天页面模板

一套原生 HTML、CSS 和 JavaScript 页面，零第三方依赖。包含会话列表、分组、聊天详情、凸出双头像顶栏、文字气泡、输入区、返回与右侧菜单。

**如果你用这个模板搭建了自己的聊天页面，请记得在 [GitHub 仓库](https://github.com/birdisleeee/personal-ai-chat-home) 点一个 Star，支持后续维护。**

## 直接打开

下载本目录，双击 [index.html](index.html)。也可以在项目根目录运行：

```sh
node templates/chat-layout/serve.mjs
```

终端会打印一个只绑定本机的地址，点击即可预览。端口自动选择，按 Ctrl+C 停止。

列表入口为 `/`，详情入口为 `/?view=detail`，指定演示会话可用 `/?view=detail&conversation=contact-b`。这些是本机页面路径，不是远程 API。

## 文件与改法

| 文件 | 可修改的内容 |
| --- | --- |
| [index.html](index.html) | 页面结构、图标、菜单入口、Star 提示 |
| [styles.css](styles.css) | 根部颜色变量、圆角、间距、手机安全区与桌面边框 |
| [app.js](app.js) | 顶部的虚构联系人与分组、演示消息、界面渲染回调 |
| [serve.mjs](serve.mjs) | 可选的本机静态服务器 |

可以把前三个文件复制进自己的项目，也可以拆成自己框架中的组件。字体来自系统，图标直接写在 HTML 中，未加载外部字体、图片或脚本。

## 已有的本地交互

- 列表切换与分组筛选、进入与返回会话、新建本地演示会话。
- 文字输入与本地气泡插入；不同会话的消息和草稿分别保存。
- 菜单打开、关闭、遮罩点击、Escape 关闭与菜单键盘焦点限制。
- 空会话、长文字换行、手机安全区、桌面居中与减少动态效果。

本目录只演示布局，刷新会重置。需要保存记录、录音、图片、搜索、收藏或换色时，直接复制 [独立前端](../../frontend/README.md)。

## 将自己的消息映射到界面

把真实消息先交给 [消息归并层](../../docs/02-messages.md)，再按服务端顺序映射成视图模型：

```js
window.ChatLayout.setMessages('contact-a', [
  { id: 'view-demo-1', side: 'peer', text: '一条虚构的示例消息', time: '10:00' },
  { id: 'view-demo-2', side: 'mine', text: '另一条虚构的示例消息', time: '10:01' }
]);
```

`side` 为 `mine` 或 `peer`；`text` 按纯文本渲染；`time` 仅用于显示。`setMessages()` 保留传入顺序，调用方负责先归并、排序。`appendMessage(chatId, message)` 追加一条，同 ID 会忽略；这不代替服务端冲突检测与幂等。

模板提供 `configure({ onSend, onAction, actions, projectUrl })`：

- `onSend({ conversationId, clientInputId, text })`：提供函数后替代本地演示发送；返回 Promise，在自己的数据层确认受理后再完成。失败会保留草稿，相同文字重试沿用该次输入 ID。超时和不确定结果应由数据层按原 ID 核对。
- 扩展按钮默认隐藏。实现回调后，传入 `onAction({ conversationId, action })` 并用 `actions` 显式列出已实现的按钮。可选值为 `voice`、`attachment`、`search`、`gallery`、`saved-slips` 和 `appearance`。传入空数组可全部隐藏。
- `projectUrl`：菜单里的 GitHub 仓库地址。默认指向本项目；派生项目可通过配置替换，欢迎同时为原项目点 Star。

这里仅描述界面回调，WebSocket 和 Agent 接线不在模板中实现。自己的服务确认成功后，仍需显式调用视图接口显示正式消息；回调完成不会凭空生成 Agent 回复。

## 按手册继续构建

- [聊天气泡](../../docs/03-bubbles.md)：消息分组、状态与多种气泡。
- [分段与混合表达](../../docs/04-expression.md)：有序文字、语音、图片和表情片段。
- [语音](../../docs/05-voice.md)、[聊天图片](../../docs/06-album.md)、[消息操作](../../docs/07-selection.md)。
- [聊天管理与工具抽屉](../../docs/10-chat-tools.md)：记录查找、片段收藏与上下文用量。

模板仍是前端起点。登录、持久化、私有媒体授权、可靠投递和生产服务需要自行实现。使用项目的 [MIT License](../../LICENSE)，Star 提示不要求提供账号、登录或任何使用数据。
