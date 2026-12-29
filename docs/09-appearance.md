# 外观与阅读位置

一个空间可以有自己的配色、壁纸和字体。让外观通过变量覆盖，比给每个气泡写一份条件样式容易维护。

## 在手机模板里改外观

进入「主页 → 统一外观」。选一张界面背景，切换「外层」和「组件内部」，分别调图片和卡片透明度。切到「图标」或「文字」看预览，保存后回到主页。再点「聊天」打开某个会话，点双头像，或在右侧抽屉选「当前聊天外观」。这里有背景、头像、气泡、标题栏和文字五栏。打开「跟随我方气泡样式」可以让标题栏使用同种材质。

[手机编辑器](../frontend/mobile.js) 通过 [页面控件](../frontend/index.html) 上的 `data-appearance-field` 读取字段，在 `CHAT_APPEARANCE_SCHEMA` 校验后由 `appearanceSetStyleTokens` 写入 [样式变量](../frontend/mobile.css)。`commonFields` 写入本机偏好，`chatFields` 随会话保存。新增控件时把字段放进对应范围，同时检查即时预览、保存后刷新、取消和恢复默认。宽屏模板继续使用 [桌面外观编辑器](../frontend/appearance.js)。

「保存预设」会打开与当前范围对应的预设卡片。右上角可保存当前草稿。预设和所用图片保存在本机，聊天预设排除双方头像，换会话应用后保留该会话的人物。清除站点数据会删除本机预设。

## 外观设置分层

```js
const defaults = {
  background: '#f5f3ee',
  ownBubble: '#d8e7dd', otherBubble: '#ffffff',
  text: '#26322d', radius: '18px'
};
const effective = { ...defaults, ...devicePreferences, ...conversationOverrides };
```

`devicePreferences` 和 `conversationOverrides` 由自己的设置模块提供。保存时只接受白名单字段。颜色做格式校验，长度与透明度设范围；壁纸使用经过授权的资源引用，不能允许任意 CSS 文本注入。

[chat.css](../examples/chat.css) 用 CSS 变量实现两侧气泡和标题色。语音播放条可沿用标题材质，转写文字则使用该侧文字气泡的实底。深色、浅色、透明、渐变背景需要分别检查文字和图标对比。

转写区可组合 `class="bubble voice-transcript"`，同时取得气泡底色与独立的材质规则。

默认先保存当前设备。只有实现账号级同步后，才称为跨设备设置。字体和壁纸需要自己的素材授权与降级方案。

## 自动贴底服从阅读意图

判断应在插入新消息前完成。如果用户原本贴底，就继续跟随；用户正在上翻，就显示“有新消息”入口。

```js
const nearBottom = box.scrollHeight - box.clientHeight - box.scrollTop < 48;
// 48px 是可调整的交互起点，不是通用标准。
```

[follow-bottom.mjs](../examples/follow-bottom.mjs) 演示粘在底部时跟随内容变化、用户上滑时退出。它要求把滚动容器与内部内容容器分开，并在卸载时断开观察器和监听器。

图片尺寸变化、字体加载、语音转写展开都可能晚于消息插入。用 `ResizeObserver` 观察内容，比无条件启动多轮定时滚到底更容易服从用户意图。示例仅展示贴底；历史阅读还需锚点恢复。

## 加载旧消息时保留锚点

记录第一条可见消息的稳定 ID 和顶部偏移，插入历史后找到它，修正差值：

```js
const before = anchor.getBoundingClientRect().top;
// 在这里把一页旧消息插入列表顶部，保留 anchor 节点。
const after = anchor.getBoundingClientRect().top;
box.scrollTop += after - before;
```

以上是同步布局骨架。后续媒体变高也要围绕同一阅读锚点处理；预设图片比例可以减少变化。不要在使用浏览器原生滚动锚定的同时重复做相同修正。

每个聊天保存独立阅读位置。只在用户点击“回到最新”、自己明确发送新输入或重新进入最新视图时启用跟随，历史日期视图不强制贴底。

验收：底部收回复继续跟随；上翻后新消息、迟到图片、转写展开均不拉走页面；切换聊天保留位置；主题变化不改变消息正文；窄屏键盘弹起后输入区可见。
