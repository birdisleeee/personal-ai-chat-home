// 从公开源打出单文件离线版，输出到新文件，不覆盖已有资料。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../frontend/', import.meta.url));
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const out = process.argv[2];
assert(out?.endsWith('.html'), 'node tools/build-html.mjs <new-file.html>');
const scripts = [];
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>')
  .replace('<link rel="stylesheet" href="mobile.css">', () => '<style>\n' + read('mobile.css') + '</style>')
  .replace(/<script defer src="([a-z]+\.js)"><\/script>/g, (_, file) => {
    scripts.push(file);
    return '';
  })
  .replace('</body>', () => scripts.map(name => {
    const code = read(name);
    assert(!/<\/script/i.test(code), 'unexpected closing script tag');
    return '<script>\n' + code + '\n</script>';
  }).join('\n') + '\n</body>');
assert.deepEqual(scripts, ['config.js', 'store.js', 'extras.js','voice.js','bubbles.js','library.js','appearance.js','media.js','delivery.js','companion.js','mobile.js', 'app.js']);
assert(html.includes('<style>') && !html.includes('src="'));
fs.writeFileSync(out, html + '\n<!--\n' + read('../LICENSE') + '\n-->\n', { flag: 'wx' });
console.log('Created ' + out);
