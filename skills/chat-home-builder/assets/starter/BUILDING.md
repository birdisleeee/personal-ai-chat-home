# 搭建手册：从工具包到自己的聊天应用

本项目现在提供三种配套入口：给人看的本手册，给编码 Agent 的 [实施说明](AGENT_GUIDE.md)，以及可独立携带资料的搭建 skill。它们围绕相同的契约和阶段工作。

## 先知道现在拿到什么

开箱可运行的是聊天布局、局部逻辑参考和项目创建工具。完整的持久聊天服务、真实媒体服务与 Agent 收发仍需在自己的工程实现；详见 [完成范围](BUILD_STATUS.md)。

“逻辑复现”先要求相同输入事件得到相同消息结果，再要求自己实现的存储、UI 与接入遵守相同约定。参考回放通过是起点，不等于所有后端已存在。

## 用整个仓库创建新项目

准备 Node.js 22 或以上，克隆仓库后执行：

```sh
node skills/chat-home-builder/scripts/create-project.mjs ../my-chat-home
cd ../my-chat-home
node tools/check-reference.mjs
node templates/chat-layout/serve.mjs
```

目标目录必须不存在或为空。脚本先核对随包文件摘要，再复制资料；不安装依赖、不联网、不覆盖已有项目。`--plan` 只查看计划，`--verify-only` 只核对随包资料：

```sh
node skills/chat-home-builder/scripts/create-project.mjs ../my-chat-home --plan
node skills/chat-home-builder/scripts/create-project.mjs --verify-only
```

生成项目包含模板、核心示例、契约、回放样本、搭建说明和阶段记录。DLC 只作为可选参考，不会被核心检查加载。生成目录不含原仓库的 Git 历史或任何运行凭据。

## 使用搭建 skill

将下载仓库中的整个 `skills/chat-home-builder/` 目录复制到你的编码工具支持的 skills 目录，保留其中的 `assets/`、`scripts/` 和 `agents/`。skill 已带齐资料，不依赖仓库外的相对路径。

在 Codex 的常见本机布局下，目标为 `~/.codex/skills/chat-home-builder/`。若工具使用自己的技能目录，以该工具的配置为准。没有 skill 功能时，直接把本仓库或生成项目交给 Agent 读取 `AGENTS.md` 和 `AGENT_GUIDE.md`。

安装后可以这样要求 Agent：

```text
使用 $chat-home-builder，读取随包的搭建手册和契约。
在新的空目录创建我的聊天项目，先跑通 layout 和 reference。
之后按 M1 到 M4 实现持久聊天与我选择的媒体模块。
保持我的 Agent、审美与技术栈，不实现生活 DLC。
每阶段更新 build-state.json，告诉我真实完成项和缺口。
```

从安装后的 skill 单独创建时，运行该 skill 自己的 `scripts/create-project.mjs`，把目标目录作为参数；无需重新克隆原仓库。

## 用于已有项目

已有项目不运行空目录创建器覆盖。让 Agent 先读实施说明与 [契约](contracts/README.md)，盘点现有消息、状态、存储和视图，再按阶段映射。可以复用算法，也可以用自己的实现，只要满足同样的可观察结果。

## 阶段完成条件

| 阶段 | 完成必须有的结果 |
| --- | --- |
| M0 页面 | 可运行入口、会话/草稿隔离、虚构数据和设备尺寸检查 |
| M1 消息域 | 统一归并、冲突处理、回放结果，且 UI 使用该状态 |
| M2 持久受理 | 重启保留、幂等查询、响应丢失不重复执行、私有分页 |
| M3 交付恢复 | 有序片段、完成补齐、终态、断线和重启后的交付核对 |
| M4 聊天模块 | 用户所选媒体与工具的成功/空/失败/切换验证 |
| M5 真实接入 | 自己的 Agent 与目标设备真实验证，仍待项明确 |

## 维护随包资料

本仓库的 `docs/`、契约、示例和模板是维护源。修改后用下列命令更新 skill 内的离线副本并核对一致性：

```sh
node tools/package-skill.mjs --write
node tools/package-skill.mjs --check
node tools/check-reference.mjs
```

生成出来的聊天项目不需要再次打包 skill；它只使用已有资料并实现自己的应用。
