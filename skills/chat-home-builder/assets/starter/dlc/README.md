# DLC：可选扩展

手册主线是聊天架构。这个目录保存聊天之外的生活模块，方便在需要时参考。

| 扩展 | 当前资料 |
| --- | --- |
| 日记、动态与评论 | [最小数据与展示骨架](01-personal-spaces.md) |
| 打卡与日历 | [最小数据与日期规则](01-personal-spaces.md) |
| 兴趣花园、项目、发现与作品 | [模块骨架](01-personal-spaces.md)、[排序示例](examples/projects.mjs) |
| 共读与书架 | [定位、摘录与讨论骨架](01-personal-spaces.md) |
| 独立记忆展示 | [摘要投影与来源骨架](01-personal-spaces.md) |

兴趣花园已有可直接使用的手记、手动探索与每日任务，详见[使用说明](../frontend/README.md)。此目录里的多项目示例和其他生活模块仅供扩展参考，聊天页只显示能用的功能。

## 依赖方向

DLC 可以引用聊天 ID、消息 ID 和经过授权的媒体接口；聊天核心不导入 DLC。扩展维护自己的数据，不为安装扩展而重写消息事实、Agent 会话或原始记忆。

核心验证命令 `node examples/check.mjs` 不加载本目录。项目排序示例可以单独运行：

```sh
node dlc/examples/check-projects.mjs
```

返回 [聊天主线](../README.md)。
