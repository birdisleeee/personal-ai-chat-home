---
name: chat-home-builder
description: Build a personal AI chat frontend using the bundled Chat Home frontend, Android client, Node.js backend, API and webhook settings, contracts and implementation guide. Use for phased chat construction or adapting its message and media logic to an existing app.
---

# Chat Home Builder

把聊天模板与参考逻辑变成用户自己的应用。随包 [实施说明](assets/starter/AGENT_GUIDE.md)、[搭建手册](assets/starter/BUILDING.md)、[完成范围](assets/starter/BUILD_STATUS.md) 和 [契约](assets/starter/contracts/README.md) 是工作依据；不需要访问原仓库或私人项目。

## 选择方式

- 需要开箱使用时，从[设置和接入](assets/starter/frontend/README.md)或[安卓构建](assets/starter/android/README.md)开始。沿用灰白原模板的双头像、抽屉和输入条，验证逐段暂存与点 ✓ 发出。先用本机模式，选定 API、Webhook 或 Ollama 后再验实际收发。安卓验证同步响应和相册保存，电脑验证重启后回调。兴趣花园默认手动记录，定时仅在用户开启后运行。

- 只需现成页面时，直接复制 [独立前端](assets/starter/frontend/README.md) 所在目录及许可证。按说明验证本机存储，已有接口时按需换回复来源。
- 新项目：使用本 skill 的 `scripts/create-project.mjs` 输出到新的空目录。
- 已有项目：不覆盖文件；按同一契约盘点现有实现，再逐阶段映射。
- 仅解释：按用户问题读取相应资料，不自行启动搭建或接入服务。

先核实用户目标是直接套用本机前端、仅取布局、逻辑参考、持久应用还是接入真实 Agent。未指定技术栈的新项目从 `frontend/` 开始，已有框架按用户选择保留。仅本次选中的聊天模块进入实现，DLC 后置。

## 创建新项目

从这个 skill 所在目录运行，目标路径由用户项目位置决定：

```sh
node scripts/create-project.mjs /path/to/new-chat-home
```

不确定复制范围时加 `--plan`；只检查资源完整性用 `--verify-only`。脚本不安装依赖、不联网、不创建 Git 仓库，不修改非空目标。

随后在目标目录：

```sh
node frontend/check.mjs
node frontend/assist-check.mjs
node tools/check-reference.mjs
node frontend/serve.mjs
```

## 执行路线

先读目标项目的 `AGENTS.md` 和 `AGENT_GUIDE.md`，再按当前阶段读对应章节。不要把所有文档同时加载。

1. M0：跑通独立前端的分段、刷新、会话与草稿隔离，记录真实范围。只需布局时另选内存模板。
2. M1：按契约建立消息域，历史和事件共用归并，UI 使用该状态。
3. M2：实现受理、持久历史、输入状态查询与幂等事务。
4. M3：实现有序片段、回合终态、outbox 和不明回执核对。
5. M4：复用本机语音、图片、表情、选择、收藏、外观与抽屉，按需增加服务端能力和独立小票。
6. M5：接用户自己的 Agent 运行环境，验证真实收发与目标设备。

每阶段更新目标项目 `build-state.json` 的证据、缺口和下一步。参考检查通过不能替代数据库重启、业务幂等、真实媒体或真实 Agent 验收。

持续推进到用户指定的目标层级；不要仅因 M0 或参考检查完成而结束整个应用搭建任务。真正缺少信息或服务授权时，保留现场并具体说明下一步依赖。

## 实施时保留的关键区分

- 用户选用聊天辅助时，按项目内 `frontend/README.md` 的示例区分主请求、译写和两次跟进判断。三项默认关闭。单独配置的译写服务只收提示词和上游材料。自动联想只用同一会话、同一接入已发出的旧记录。验证取消后不投递旧任务，并说明上游费用和设备调度限制。

稳定输入 ID 用于核对一次意图；turnId 表示处理轮次；partIndex 表示同角色同轮片段；serverSeq 表示聊天历史顺序。备注、分组、页面刷新不改变 Agent 身份或会话。

语义分段优先由生成方明确给出，标点规则只是保守兜底。媒体准备与正式投递顺序分开；复制已有转写不启动 ASR。上下文测量必须属于当前聊天和当前 Agent 会话。阅读旧消息时新内容不能强制拉到底。

WS 在本包中只定义边界，不带特定框架连接教程。需要的认证、存储、媒体或接入仍缺失时，明确实现目标和下一步，不能把按钮、假数据或空适配器报告为完成。
