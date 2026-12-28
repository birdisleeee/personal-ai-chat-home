// 可选的单用户本机服务。浏览器只读取白名单静态文件，密钥只在此进程里使用。
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const assets = new Map([
  ['/', 'text/html'], ['/index.html', 'text/html'], ['/style.css', 'text/css'],
  ['/config.js', 'text/javascript'], ['/store.js', 'text/javascript'], ['/app.js', 'text/javascript']
]);
const local = '127.0.0.1';
export function createChatServer({ endpoint, model, key, request = fetch } = {}) {
  const enabled = !!endpoint;
  if ((enabled && !model) || (!enabled && (model || key))) throw new Error('请同时设置 CHAT_ENDPOINT 和 CHAT_MODEL，或清除全部 CHAT_ 变量后用本地示例。');
  if (enabled) {
    const url = new URL(endpoint);
    if (url.username || url.password || (url.protocol !== 'https:' &&
        !(url.protocol === 'http:' && ['localhost', local, '[::1]'].includes(url.hostname)))) {
      throw new Error('模型地址应为 HTTPS，或本机 HTTP。');
    }
  }
  const server = createServer(async (req, res) => {
    const origin = 'http://' + local + ':' + server.address().port;
    function answer(status, body = '', type = 'text/plain') {
      res.writeHead(status, {
        'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer'
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    }
    if ('http://' + req.headers.host !== origin) return answer(403);
    if (req.url === '/reply' && enabled) {
      if (req.method !== 'POST' || req.headers.origin !== origin ||
          req.headers['content-type']?.split(';')[0] !== 'application/json') return answer(403);
      let messages;
      try {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 1024 * 1024) return answer(413);
          chunks.push(chunk);
        }
        const { history } = JSON.parse(Buffer.concat(chunks).toString());
        if (!Array.isArray(history) || !history.length || history.length > 20 || history.at(-1)?.role !== 'user') return answer(400);
        messages = history.map(({ role, content }) => {
          if (!['user','assistant'].includes(role) || typeof content !== 'string' || !content.trim()) throw new Error();
          return { role, content };
        });
      } catch { return answer(400); }
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (key) headers.Authorization = 'Bearer ' + key;
        const upstream = await request(endpoint, { method: 'POST', headers, redirect: 'error',
          body: JSON.stringify({ model, messages, stream: false }), signal: AbortSignal.timeout(55000) });
        if (!upstream.ok) return answer(502);
        const reply = (await upstream.json()).choices?.[0]?.message?.content;
        if (typeof reply !== 'string' || !reply.trim()) return answer(502);
        return answer(200, JSON.stringify({ reply }), 'application/json');
      } catch { return answer(502); }
    }
    const type = assets.get(req.url);
    if (!type) return answer(404);
    if (!['GET', 'HEAD'].includes(req.method)) return answer(405);
    const filename = req.url === '/' ? 'index.html' : req.url.slice(1);
    try {
      const source = readFileSync(new URL(filename, import.meta.url), 'utf8');
      const flag = enabled && filename === 'config.js' ? '\nwindow.chatHomeBridge = true;\n' : '';
      return answer(200, source + flag, type);
    } catch { return answer(500); }
  });
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { CHAT_ENDPOINT: endpoint, CHAT_MODEL: model, CHAT_KEY: key, CHAT_PORT: port = '4317' } = process.env;
  const server = createChatServer({ endpoint, model, key });
  server.on('error', err => {
    console.error(err.code === 'EADDRINUSE' ? '端口已占用。请关闭旧实例，或设置 CHAT_PORT 改用另一端口。' : '启动失败，请检查配置。');
    process.exitCode = 1;
  });
  server.listen(Number(port), local, () => {
    console.log('Chat Home  http://' + local + ':' + server.address().port + '/');
    console.log(endpoint ? '已启用文字接口。按 Ctrl+C 停止。' : '本地示例，不调用模型。按 Ctrl+C 停止。');
  });
}
