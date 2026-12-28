# 你的 Chat Home 项目

这是离线创建的聊天搭建工具包，包含[可独立使用的前端](frontend/README.md)、逻辑参考、契约和实施说明。直接打开 frontend/index.html 或按下方命令运行。

先读 [AGENT_GUIDE.md](AGENT_GUIDE.md)、[BUILDING.md](BUILDING.md) 与 [当前范围](BUILD_STATUS.md)。

运行参考检查：

```sh
node frontend/check.mjs
node tools/check-reference.mjs
node frontend/serve.mjs
```

默认示例回复由本地规则生成，记录仅在浏览器保存。服务端持久受理与真实 Agent 需要单独验证。把实际进度写入 build-state.json，不继承原项目的验收。

来源为 Chat Home，保留 [MIT License](LICENSE)。
