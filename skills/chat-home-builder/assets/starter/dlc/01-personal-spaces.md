# DLC：把聊天延伸为个人空间

以下模块位于聊天主线之外，可在核心聊天完成后独立加入。每个模块给出最小数据与实现骨架，不作为聊天示例的运行依赖。返回 [DLC 索引](README.md) 或 [聊天主线](../README.md)。

## 日记、动态与评论

记录采用自己的 ID，正文与聊天来源分别保存。示例：

```js
const entry = {
  id: 'entry-demo-1', date: '2030-06-01', timezone: 'Asia/Shanghai',
  title: '整理角落', body: '今天给窗边留了一块空地。',
  photoIds: [], sourceMessageIds: [], visibility: 'private'
};
const comment = {
  id: 'comment-demo-1', entryId: entry.id,
  authorId: 'member-demo', text: '下次可以加一盏小灯。'
};
```

按月 → 按日 → 详情展示，返回时保留展开月份。评论是该记录的独立讨论，不自动混入主聊天，也不自动授予 Agent 改写日记的权限。

验收：空日、跨时区日期、长文、删除草稿、评论失败与返回列表均正确；未保存的编辑不会因打开其他模块丢失。

## 打卡与日历

```js
const checkInKey = (habitId, localDate) => `${habitId}:${localDate}`;
const checkIn = { habitId: 'habit-demo', localDate: '2030-06-01', done: true };
```

在存储层为 `(ownerId, habitId, localDate)` 加唯一约束，重复点击只更新同一项。日界线使用习惯约定的时区。连续天数是记录的投影，撤销打卡后重新计算，不只维护一个容易失真的累计数字。

验收：重复点击不重复计数；午夜前后按约定日期归属；撤销后月历与统计一致。

## 兴趣花园、项目与发现

成品在聊天列表外层的「兴趣花园」中。本机共享主题与手记，可手动探索和按日调度。参见[使用说明](../frontend/README.md)。以下是进一步扩展成多项目界面的参考。

把想法作为项目，步骤记录推进，发现记录途中见到的东西，作品记录产出：

```js
const project = { id: 'project-demo', title: '做一个小书架', createdAt: null };
const step = { id: 'step-demo', projectId: project.id, order: 1, title: '量尺寸' };
const discovery = { id: 'discovery-demo', projectId: project.id, text: '窄架更适合角落' };
const work = { id: 'work-demo', projectId: project.id, assetId: 'asset-demo-drawing' };
```

项目列表若展示“第几颗种子”，按真实创建时间排序后编号；缺失日期放到末尾，同日保持来源顺序。不要用最近更新时间猜测项目年龄。[projects.mjs](examples/projects.mjs) 给出稳定排序且不改原数组的示例。

排序示例按 UTC 日期分组；实际应用应把用户约定的时区日期函数传入 `orderProjects()`，让排序、月历和日期标签使用同一约定。

发现可按月份、日期展开，再链接到项目。图上的点和连线只是展示投影，详情仍由稳定 ID 查找。返回时保留列表展开状态。

如果来自另一端同步，先校验完整快照，再原子替换本地快照；失败保留上次内容并显示同步状态。计数只计算有效记录，不能把锁文件、辅助文件也算进去。

验收：未知日期不伪造；增加新发现不改变项目创建顺序；空项目可打开；同步失败不清空原有花园。

## 共读与书架

```js
const readingNote = {
  id: 'note-demo', bookId: 'book-demo',
  locator: { chapter: 'chapter-2', paragraphId: 'p-18' },
  quote: '一段有权使用的示例文字', discussionId: 'discussion-demo'
};
```

用稳定定位描述摘录位置，避免仅保存页面像素坐标。书架、阅读进度、摘录与讨论分开。用户主动选段后再发起讨论；进入阅读器不自动向 Agent 上传整本书。

公开仓库只放虚构或明确允许分发的材料。阅读器与聊天之间返回时保存定位，并释放旧页面的监听资源。

验收：字体改变后仍能定位摘录；返回仍在原章节；讨论绑定正确书目；删除书架项不连带删除用户笔记。

## 记忆展示

```js
const memoryCard = {
  id: 'memory-demo', title: '书架偏好',
  summary: '喜欢浅色、窄一些的书架。',
  sourceIds: ['entry-demo-1'], revision: 1
};
```

展示用户授权的记忆摘要、来源和修订时间。前端不扫描 Agent 文件夹，也不把向量索引当作可公开内容。修改、删除与“纠正记忆”是独立操作，必须有确认结果，不能仅改一张卡片就声称 Agent 已更新记忆。

验收：没有授权的条目不可见；卡片能追溯来源；未知状态显示未知；删除展示投影与删除原始记忆的含义清楚。

聊天随记、未读和连接状态仍属于 [聊天核心工具](../docs/10-chat-tools.md)，不随生活模块一起迁移。
