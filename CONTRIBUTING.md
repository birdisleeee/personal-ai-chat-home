# 参与整理

这个知识库分享个人聊天空间的搭建方法。新增章节应让读者能够独立实现一个具体体验。

主线限定聊天架构及其内部工具。日记、打卡、花园、共读等放进 `dlc/`；核心示例不导入 DLC，扩展不成为聊天的前置依赖。

## 文档与示例

- 先写用户会看到的结果，再解释数据、状态与关键代码。
- 说明代码是可运行示例还是局部骨架，列出未提供的依赖。
- 给出正常、空数据、失败、切换聊天与页面重入的验收情景。
- 使用虚构人名、对话、日期和资源编号；示例不得连接真实服务。
- WebSocket 只保留边界概念，不加入具体 Agent 接线教程。
- 新增模块不要求重写已有消息结构。

## 验证

```sh
node frontend/check.mjs
node tools/check-reference.mjs
node tools/package-skill.mjs --check
```

这些命令分别检查本机静态文件与模拟文字接口、参考回放及 Skill 资料一致性。更新前端、文档或示例后，用 `node tools/package-skill.mjs --write` 同步，再检查变更。在可用的 Playwright 与 Chromium 环境运行浏览器回归 `node tools/check-browser.mjs`。用 `node tools/check-voice.mjs` 检查模拟麦克风、触摸、转写与待发送区。用 `node tools/check-workflows.mjs` 验证分组、日历、小录、外观、混合附件与排队。使用本机 Chrome 时可设置环境变量 `CHAT_TEST_BROWSER=chrome`。测试使用内存数据库和模拟接入，覆盖切换服务、确认中断、迟到回复和大量积压。手机触摸、录音、自动播放、键盘和安全区域需要真实设备验收。

## 许可证与素材

项目代码、模板和文档使用 [MIT License](LICENSE)。新增素材与第三方代码需保留适用的许可和署名。不要提交私人仓库历史、凭据文件、聊天导出或未获许可的媒体。
