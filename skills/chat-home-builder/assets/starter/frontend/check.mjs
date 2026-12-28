// 不读取本机模型配置，不访问外部网络。检查复制后最容易遗漏的资源和文字代理边界。
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createChatServer } from './serve.mjs';

async function run(options, check) {
  const server = createChatServer(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    await check(origin);
  } finally {
    server.close();
    await once(server, 'close');
  }
}
await run({}, async origin => {
  const index = await (await fetch(origin)).text();
  assert(index.includes('id="composer"'));
  const paths = [...index.matchAll(/(?:href|src)="([\w.-]+\.(?:css|js))"/g)].map(m => m[1]);
  assert.deepEqual(paths.sort(), ['app.js', 'config.js', 'store.js', 'style.css']);
  for (const path of paths) {
    const res = await fetch(origin + '/' + path);
    assert.equal(res.status, 200);
    assert(!(await res.text()).includes('window.chatHomeBridge = true'));
  }
  for (const path of ['/.env', '/serve.mjs', '/reply']) assert.equal((await fetch(origin + path)).status, 404);
});
assert.throws(() => createChatServer({ model: 'example' }));
assert.throws(() => createChatServer({ endpoint: 'http://remote.invalid/chat', model: 'example' }));
const calls = [];
const key = crypto.randomUUID();
await run({ endpoint: 'http://127.0.0.1:1234/v1/chat/completions', key, model: 'sample',
  request: async (url, options) => {
    calls.push({ url, options });
    return calls.length === 1 ? Response.json({ choices: [{ message: { content: '第一段\n\n第二段' } }] })
      : new Response('private upstream failure', { status: 503 });
  }
}, async origin => {
  const config = await (await fetch(origin + '/config.js')).text();
  assert(config.includes('window.chatHomeBridge = true'));
  assert(!config.includes(key));
  const history = [{ role: 'user', content: '测试' }];
  const post = (messages, from = origin) => fetch(origin + '/reply', {
    method: 'POST', headers: { Origin: from, 'Content-Type': 'application/json' },
    body: JSON.stringify({ history: messages, unrelated: 'do not forward' })
  });
  assert.equal((await post(history, 'https://elsewhere.invalid')).status, 403);
  assert.equal((await post([{ role: 'system', content: 'test' }])).status, 400);
  assert.equal((await post(Array(21).fill(history[0]))).status, 400);
  assert.equal(calls.length, 0);
  assert.deepEqual(await (await post(history)).json(), { reply: '第一段\n\n第二段' });
  assert.equal(calls[0].options.headers.Authorization, 'Bearer ' + key);
  assert.equal(calls[0].options.redirect, 'error');
  assert.deepEqual(JSON.parse(calls[0].options.body), { model: 'sample', messages: history, stream: false });
  const failure = await post(history);
  assert.equal(failure.status, 502);
  assert.equal(await failure.text(), '');
  assert.equal(calls.length, 2);
});
console.log('Static assets, local mode, request validation, bounded text history and simulated model responses passed.');
