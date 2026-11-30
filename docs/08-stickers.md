# 表情包目录与语义选择

表情是可引用的素材，不是随机图片。先让目录说明每张图表达什么，再让 Agent 从少量合适的候选里选择。

## 目录结构

```js
const sticker = {
  id: 'sticker-demo-wave', version: 1,
  assetId: 'asset-demo-wave',
  title: '轻轻挥手',
  meaning: '打招呼或轻松告别',
  emotions: ['轻松', '友好'],
  useWhen: ['开始聊天', '结束短暂交谈'],
  avoidWhen: ['严肃说明错误'],
  alt: '一个挥手的示意表情'
};
```

这只是一条虚构元数据，没有附带素材。实际使用时添加你拥有使用与分发权的图片。

基础字段回答“是什么、表达什么、何时适用、何时不适用”。标题方便人管理，语义说明方便检索，`alt` 方便无图模式和辅助阅读。

## 简单检索骨架

```js
function searchStickers(catalog, query) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [];
  return catalog.filter(item =>
    [item.title, item.meaning, ...item.emotions, ...item.useWhen]
      .join(' ').toLocaleLowerCase().includes(needle)
  ).slice(0, 6);
}
```

这是字面匹配，不是向量语义检索。目录增大后可另加关键词索引或向量召回；选择仍应基于本轮表达意图，找不到就不发，不必每轮硬插一张。

## 发送与历史稳定性

Agent 只从已授权的目录候选选 ID，发送前校验存在性。前端不能把模型随意编出的地址当作受信任表情。

消息保存素材引用和目录版本。替换一张图时生成新版本或新资产，避免历史里的表情随着目录更新变成另一张。

上传时检查实际签名、可解码性、字节与尺寸限制；动图需考虑帧数和解码资源。内容哈希可以辅助去重，但不应成为绕过权限的公共下载凭据。

## 管理界面

提供缩略图、搜索、分类、上传、编辑含义与多选管理。预览 URL 只在当前页面使用，关闭后释放。删除目录项可使其不再被新选择；是否同时删除历史引用文件应由用户明确决定。

验收：找不到合适表情时正常只发文字；未知 ID 被拒绝；更新目录不改历史含义；上传失败不留下可被选中的半成品；手机能正常播放或降级展示动图。
