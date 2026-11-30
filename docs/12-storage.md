# 存储、私密数据与导出

消息正文、媒体字节、聊天收藏与设备偏好具有不同的保存周期。分开保存，才能分别导出、清理与恢复。生活模块另用 DLC 数据，不成为核心聊天表的必填部分。

## 数据分工

| 数据 | 参考存放位置 | 基本约束 |
| --- | --- | --- |
| 消息、回合、幂等标识 | 持久数据库 | 聊天内有序、唯一约束、事务 |
| 图片、音频、文件 | 私有对象或文件存储 | 授权读取、大小限制、独立生命周期 |
| 聊天图片索引、片段收藏、文字摘录 | 结构化数据库 | 聊天归属、稳定 ID、来源引用 |
| 会话备注、分组、可选回合随记 | 本机偏好或已授权的数据服务 | 明确本机与同步、展示与 Agent 身份的边界 |
| 草稿、外观、最近阅读位置 | 本机存储或账号偏好 | 明确本机与同步的区别 |
| 缩略图与临时 Blob URL | 缓存与页面内存 | 可失效、可重新取得、及时释放 |

浏览器存储受配额和清退策略影响，不能作为用户唯一的长期副本。[MDN 存储配额说明](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

## 消息表与分页骨架

```sql
CREATE TABLE messages (
  owner_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  id TEXT NOT NULL,
  server_seq INTEGER NOT NULL,
  turn_id TEXT NOT NULL,
  part_index INTEGER NOT NULL,
  role TEXT NOT NULL,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  PRIMARY KEY (owner_id, conversation_id, id),
  UNIQUE (owner_id, conversation_id, server_seq),
  UNIQUE (owner_id, conversation_id, turn_id, role, part_index)
);

SELECT * FROM messages
WHERE owner_id = ? AND conversation_id = ? AND server_seq < ?
ORDER BY server_seq DESC
LIMIT ?;
```

这是通用 SQL 骨架。`owner_id` 来自认证结果，不能信任浏览器任意传值。返回前把查询结果翻转为正序。每页取 `pageSize + 1` 判断还有没有更早记录，避免为分页另做全量计数。

序号分配、消息写入、输入幂等记录和待投递 outbox 应在相应事务边界内完成。状态更新需要版本控制。大文件字节不放进 `payload_json`，只保存私有 `assetId`。

`clientInputId` 建议在单独的受理表以 `(owner_id, conversation_id, client_input_id)` 唯一约束保存，用来跨请求确认是否已接受。保留周期与重试窗口需一致。

## 媒体生命周期

```js
const asset = {
  id: 'asset-demo-1', ownerId: 'owner-demo',
  mime: 'image/png', size: 2048, width: 64, height: 64,
  retention: 'user-kept', expiresAt: null
};
```

明确区别临时传输副本与用户主动收藏的照片。短期副本过期后消息仍保留占位和文字；用户相册不能因为共用一次下载链接就被临时清理任务一并删除。

## 导出与恢复

```text
export/
  manifest.json       # 格式版本、导出范围、时区、文件校验
  conversations.json
  messages.jsonl
  saved-slips.json
  chat-images.json
  conversation-preferences.json
  media/              # 仅所选范围内、有权导出的资源
```

导出让用户选择范围。文件中不放会话凭据、供应商 Key 或短期授权 URL。恢复先校验格式和资源，再给出数量与冲突报告，不能静默覆盖同 ID 的不同记录。

选用 DLC 后可以另导出相应数据，但核心聊天导出与恢复不要求日记、花园或书架存在。

## 整理公开知识库

公开稿使用重新编写的通用示例与虚构数据。不要把私人项目目录改名后整体提交；旧 Git 历史、截图、日志、表情目录、书籍、导出包和配置可能包含正文或身份线索。

这份目录不含这些材料。扩充时继续检查文档文字、注释、文件名、媒体元数据和链接目标。真实素材还需要单独核实可分发性，匿名处理不能替代素材许可。

验收：未授权资源不可读；过期媒体不使正文消失；重复恢复不会重复记录；导出包含用户选择的范围；浏览器缓存清空后仍能恢复正式数据。
