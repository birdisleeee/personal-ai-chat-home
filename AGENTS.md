# Chat Home 搭建入口

本仓库交付可独立使用的聊天前端、桌面服务、安卓应用源码、搭建手册与逻辑参考。

开始搭建或接续时，依次读取：

1. [AGENT_GUIDE.md](AGENT_GUIDE.md)：当前任务怎样拆成实现阶段。
2. [BUILD_STATUS.md](BUILD_STATUS.md)：哪些东西已提供，哪些还需实现。
3. [BUILDING.md](BUILDING.md)：创建项目、运行参考与交付方式。
4. [contracts/README.md](contracts/README.md)：消息、状态、端口及回放约定。
5. 当前阶段对应的 `docs/` 章节；不要一次实现全部 DLC。

新项目默认复用 [独立前端](frontend/README.md)。只需要布局时才选 `templates/chat-layout/`。不要显示尚未实现的入口。已有项目保留用户选定的技术栈。历史与实时事件进入同一个归并入口；`conversationId`、`clientInputId`、`turnId`、`partIndex`、`serverSeq` 分别承担不同职责。新 UI 页面不创建新的 Agent 会话。

每阶段在目标项目更新 `build-state.json`，记录实际完成内容、验证命令和未接通的依赖。参考检查通过不等于持久聊天、真实媒体或 Agent 端到端验收通过。

这份入口规定实现方法，不授予生产账号、发布、外部消息或付费服务的额外权限。完成当前请求已授权的工作即可。
