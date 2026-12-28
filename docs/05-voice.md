# 语音：录制、播放与转写

## 现成的录音交互

[录音控制](../frontend/voice.js)支持长按、左滑取消、右滑转文字和退回中间，松手后在待发送区试听或编辑。手势结束不会自动提交聊天。右滑转成文字后可编辑。长按待发或历史语音，在[气泡菜单](../frontend/bubbles.js)中选择「转文字」可以保留原声、展开和复制文字，已有结果不会重新请求。录音与转写结果按会话和片段标识对应，移除后的迟到结果不再添加。未配置或转写失败时可以保留原声。安卓与桌面的转写协议、密钥处理和上传时机见[转写设置](../frontend/README.md#语音转文字)。

## 扩展消息模型

把音频文件、语音消息和转写结果分开。已有音频可作为本轮的一个片段，不要求所有文字都转成语音。

```js
const voicePayload = {
  assetId: 'voice-demo-1',
  durationMs: 3200,
  mime: 'audio/webm;codecs=opus',
  transcript: { status: 'ready', text: '这个角落可以放一盏灯。' }
};
```

`pending`、`failed`、尚未请求转写和 `ready` 需要区分。打开已有转写只读结果，不应每次展开都调用识别。

## 录制骨架

以下函数在浏览器中由用户点击触发，返回录制器与音轨。调用方负责收集 `dataavailable`、处理错误、停止录制并在结束或取消时关闭音轨。

```js
async function beginRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  try {
    const candidates = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const mimeType = candidates.find(type => MediaRecorder.isTypeSupported(type));
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);
    recorder.start();
    return { recorder, stream };
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    throw error;
  }
}
```

先做 API 存在性检查，再展示录音入口。`isTypeSupported()` 可以探测格式，但结果为真仍可能因资源等原因录制失败。[MDN 格式探测说明](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)

最终 Blob 使用录制器的实际 MIME。不能把 WebM 改后缀或改标签伪装成 WAV；识别服务不支持当前格式时，应实际解码、重采样、编码为兼容格式。保留原音频，转换结果另存。

## 处理链与播放

```text
录制 → 本地可回听 → 上传 → 已保存
                         ↘ 转写中 → 已转写 / 转写失败
```

上传成功与转写成功分别反馈。失败说明“权限未开放”“音频上传失败”“格式不支持”“识别服务失败”等实际阶段，避免所有错误都变成同一句“识别失败”。

播放时同页只维持一个活动播放器。先暂停上一条，再加载并播放当前资源；处理 `play()` Promise 被拒绝的情况。不要假定浏览器允许收到新语音后自动发声。

切换聊天、关闭页面时释放事件监听和临时 Blob URL。重绘消息时尽量保留播放器节点，避免播放位置重置。简单进度条即可；没有真实波形时，不把随机线条称为真实音频波形。

已有转写可以复制。没有转写时操作菜单应明确表示不可用或提供独立的“转文字”，不能在用户点击复制时悄悄调用 ASR。

验收：拒绝麦克风权限、录制中取消、无声短录音、上传失败、转写失败、播放失败、切换聊天与页面重入均有正确状态。手机录音格式和播放行为要在目标设备上另行验证。
