import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillRoot = path.join(root, 'skills/chat-home-builder');
const targetRoot = path.join(skillRoot, 'assets/starter');
const mode = process.argv[2] || '--check';
assert(['--write', '--check'].includes(mode), 'use --write or --check');
const entries = new Map();
function add(sourcePath, destinationPath = sourcePath) {
  const full = path.join(root, sourcePath);
  assert(fs.lstatSync(full).isFile() && !fs.lstatSync(full).isSymbolicLink(), sourcePath);
  entries.set(destinationPath, fs.readFileSync(full));
}
function tree(relative) {
  for (const entry of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
    assert(!entry.isSymbolicLink(), 'no symlink in source');
    const next = relative + '/' + entry.name;
    if (entry.isDirectory()) tree(next); else add(next);
  }
}
assert(fs.readFileSync(path.join(root,'frontend/style.css'),'utf8').startsWith(
  fs.readFileSync(path.join(root,'templates/chat-layout/styles.css'),'utf8').trimEnd()),'frontend must include the shared layout CSS');
for (const name of ['LICENSE', '.gitattributes', '.gitignore', 'AGENTS.md', 'AGENT_GUIDE.md', 'BUILDING.md', 'BUILD_STATUS.md']) add(name);
add('build-state.example.json', 'build-state.json');
for (const name of ['docs', 'examples', 'contracts', 'templates/chat-layout', 'dlc']) tree(name);
// 只携带公开的前端文件。不要把环境配置或个人导出一起打进 Skill。
for (const file of ['index.html', 'config.js', 'style.css', 'store.js', 'extras.js','voice.js','bubbles.js','library.js','appearance.js','media.js','delivery.js','companion.js','mobile.js','mobile.css','assist.mjs','prompts.json','assist-check.mjs', 'app.js', 'start.cmd', 'serve.mjs', 'check.mjs', 'README.md']) add('frontend/' + file);
for (const file of ['AndroidManifest.xml','build.py','README.md','src/Main.java','src/Home.java','src/GardenJob.java','src/Companion.java','src/FollowJob.java','res/xml/network.xml','res/drawable/icon.xml']) add('android/' + file);
add('tools/build-html.mjs');
add('tools/check-reference.mjs');
entries.set('README.md', Buffer.from(`# 你的 Chat Home 项目\n\n这是离线创建的聊天搭建工具包，包含[可独立使用的前端](frontend/README.md)、逻辑参考、契约和实施说明。直接打开 frontend/index.html 或按下方命令运行。\n\n先读 [AGENT_GUIDE.md](AGENT_GUIDE.md)、[BUILDING.md](BUILDING.md) 与 [当前范围](BUILD_STATUS.md)。\n\n运行参考检查：\n\n\`\`\`sh\nnode frontend/check.mjs\nnode frontend/assist-check.mjs\nnode tools/check-reference.mjs\nnode frontend/serve.mjs\n\`\`\`\n\n默认示例回复由本地规则生成。使用设置选择 API、Webhook 或 Ollama。另附[安卓工程](android/README.md)。真实 Agent 收发与跨设备历史需要单独验证。把实际进度写入 build-state.json，不继承原项目的验收。\n\n来源为 Chat Home，保留 [MIT License](LICENSE)。\n`));
entries.set('llms.txt', Buffer.from('# Chat Home 项目入口\n\n- [独立前端](frontend/README.md)\n- [Agent实施说明](AGENT_GUIDE.md)\n- [搭建手册](BUILDING.md)\n- [当前范围](BUILD_STATUS.md)\n- [契约](contracts/README.md)\n- [模块地图](docs/01-architecture.md)\n- [消息模型](docs/02-messages.md)\n- [模块任务模板](docs/13-build-with-agent.md)\n'));
const files = [...entries].map(([name, bytes]) => ({ path: name, bytes: bytes.length,
  sha256: createHash('sha256').update(bytes).digest('hex') })).sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const manifest = JSON.stringify({ formatVersion: 1, contentVersion: '0.7.0', files }, null, 2) + '\n';
const expected = new Set(files.map(file => file.path));
function actualTree(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  assert(!fs.lstatSync(dir).isSymbolicLink(), 'no symlink in bundle');
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    assert(!entry.isSymbolicLink(), 'no symlink in bundle');
    const relative = prefix + entry.name;
    return entry.isDirectory() ? actualTree(path.join(dir, entry.name), relative + '/') : [relative];
  });
}
for (const actual of actualTree(targetRoot)) assert(expected.has(actual), 'unexpected bundled file: ' + actual);
if (mode === '--write') {
  for (const [name, bytes] of entries) {
    const target = path.join(targetRoot, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
  }
  fs.writeFileSync(path.join(skillRoot, 'assets/starter-manifest.json'), manifest);
} else {
  assert.deepEqual(actualTree(targetRoot).sort(), [...expected].sort(), 'bundle file list differs');
  for (const [name, bytes] of entries) assert(fs.readFileSync(path.join(targetRoot, name)).equals(bytes), 'bundle differs: ' + name);
  assert.equal(fs.readFileSync(path.join(skillRoot, 'assets/starter-manifest.json'), 'utf8'), manifest, 'manifest differs');
}
console.log(JSON.stringify({ status: mode === '--write' ? 'skill-resources-synchronized' : 'skill-resources-match', files: files.length }));
