# 你的 Chat Home 项目

这是离线创建的聊天搭建工具包，包含可运行布局、逻辑参考、契约和实施说明。

先读 [AGENT_GUIDE.md](AGENT_GUIDE.md)、[BUILDING.md](BUILDING.md) 与 [当前范围](BUILD_STATUS.md)。

运行参考检查：

```sh
node tools/check-reference.mjs
node templates/chat-layout/serve.mjs
```

布局数据保存在内存；持久应用与真实 Agent 仍需按阶段实现。把实际进度写入 build-state.json，不继承原项目的验收。

来源为 Chat Home，保留 [MIT License](LICENSE)。
