// No credentials or live model needed. Exercise the HTTP boundary and a real temporary database.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createChatServer } from './serve.mjs';

const dir=mkdtempSync(join(tmpdir(),'chat-home-test-'));
const requests=[];
const secret=randomUUID();
async function request(url,options) {
  const payload=JSON.parse(options.body);
  requests.push({url,payload,headers:options.headers});
  assert.equal(options.redirect,'error');
  if(url.endsWith('/bad')) return new Response('not json');
  if(payload.type==='chat.message') return new Response(null,{status:202});
  if(payload.type==='garden.explore') return Response.json({reply:'试着做一张卡片'});
  if(payload.type==='connection.test') return Response.json({reply:'ok'});
  return Response.json(url.endsWith('/ollama')?{message:{content:'Ollama'},prompt_eval_count:95,eval_count:5}:{usage:{total_tokens:321},choices:[{message:{content:'你好\n\n第二段'}}]});
}
let server,base,rev;
async function start() {
  server=createChatServer({dir,request});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  base='http://127.0.0.1:'+server.address().port;
}
async function stop() {server.close();await once(server,'close');}
async function post(op,data={},status=200,headers={},route='/rpc') {
  const r=await fetch(base+route,{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Chat-Home':'1',...headers},
    body:JSON.stringify({op,rev,...data})});
  const answer=await r.json();
  assert.equal(r.status,status,op+' '+(answer.error||''));
  assert(!JSON.stringify(answer).includes(secret));
  return answer;
}
async function configure(mode,path) {
  await post('configure',{mode,url:base+'/'+path,model:'demo',key:mode==='api'?secret:''});
  const cfg=await post('settings');
  rev=cfg.rev;assert.equal(cfg.mode,mode);return cfg;
}
const chat='chat-1';
const send=(id,extra={})=>post('chat',{conversationId:chat,clientInputId:id,text:'问',history:[{role:'user',content:'问'}],...extra});
async function consume() {
  const event=await post('events',{chat});
  assert(event.eventId);await post('ack',{chat,eventId:event.eventId});return event;
}
try {
  // An unacknowledged proactive event from a pre-channel database stays local.
  const legacy = new DatabaseSync(join(dir,'home.sqlite'));
  legacy.exec('CREATE TABLE events (id TEXT PRIMARY KEY, chat TEXT, payload TEXT);'+
    'CREATE TABLE jobs (id TEXT PRIMARY KEY, chat TEXT, channel TEXT, deadline INTEGER)');
  legacy.prepare('INSERT INTO events VALUES (?,?,?)').run('old',chat,JSON.stringify({
    eventId:'old',conversationId:chat,clientInputId:'',reply:'旧留言'
  }));
  legacy.prepare('INSERT INTO jobs VALUES (?,?,?,?)').run('old-job',chat,'previous',0);
  legacy.prepare('INSERT INTO events VALUES (?,?,?)').run('old-result',chat,JSON.stringify({
    eventId:'old-result',conversationId:chat,clientInputId:'old-job',reply:'旧回复'
  }));
  legacy.close();
  await start();
  assert.equal((await fetch(base+'/serve.mjs')).status,404);
  assert.equal((await fetch(base+'/home.sqlite')).status,404);
  assert((await (await fetch(base+'/config.js')).text()).includes('chatHomeBridge'));
  await post('settings',{},403,{Origin:'https://example.invalid'});
  const first=await post('settings');
  assert.equal(first.mode,'local');rev=first.rev;
  assert.equal((await consume()).channel,null);
  assert.equal((await consume()).channel,'previous');
  await post('configure',{mode:'api',url:'http://example.invalid',model:'demo'},400);
  await post('configure',{mode:'api',url:base+'/api?private=1',model:'demo'},400);
  await post('saveGarden',{version:0,topic:'纸艺',note:'不向模型发送的手记'});
  assert.equal(requests.length,0);
  assert((await configure('api','api')).hasKey);
  await send('msg1');await send('msg1');
  const duplicate={conversationId:chat,clientInputId:'msg1',text:'问',history:[{content:'问',role:'user'}]};
  await post('chat',duplicate);
  for (const delta of [{text:'改写'},{conversationId:'other'},{history:[]},{parts:['改写']}])
    assert.equal((await post('chat',{...duplicate,...delta},409)).error,'conflict');
  assert.equal((await post('receipt',{chat,clientInputId:'msg1'})).state,'finished');
  assert.equal((await post('receipt',{chat:'other',clientInputId:'msg1'})).state,'unknown');
  assert.equal(requests.length,1);
  assert.equal(requests[0].headers.Authorization,'Bearer '+secret);
  const received=await consume();
  assert.equal(received.reply,'你好\n\n第二段');assert.equal(received.usage.used,321);
  await send('msg2',{image:'data:image/png;base64,YQ=='});
  assert.equal(requests.at(-1).payload.messages.at(-1).content[1].type,'image_url');
  await consume();
  assert.equal((await configure('ollama','ollama')).hasKey,false);
  await send('msg3');
  assert.equal(requests.at(-1).headers.Authorization,undefined);
  const viaOllama=await consume();assert.equal(viaOllama.reply,'Ollama');assert.equal(viaOllama.usage.used,100);
  await send('x'.repeat(100));assert.equal((await consume()).reply,'Ollama');
  await configure('api','bad');
  await send('msg4');assert((await consume()).issue);
  const prior = await configure('webhook','webhook');
  await post('test');
  const {token}=await post('token');
  await send('waiting');
  assert.equal((await post('receipt',{chat,clientInputId:'waiting'})).state,'pending');
  await post('configure',{mode:'local'},400);
  assert.deepEqual(await post('events',{chat}),{});
  await stop();await start();
  const headers={Authorization:'Bearer '+token};
  const event={conversationId:chat,clientInputId:'waiting',eventId:'evt',context:{used_tokens:225,limit_tokens:1000},reply:[{kind:'text',text:'a'},{kind:'sticker',text:'🌱'}]};
  const hook=(payload,status=200,auth=headers)=>post('callback',payload,status,auth,'/hooks/message');
  await hook(event,403,{});
  await hook({...event,conversationId:'other'},400);
  await hook(event);await hook(event);
  await hook({...event,reply:'不同回复'},409);
  const viaHook=await consume();assert.deepEqual(viaHook.reply,event.reply);assert.deepEqual(viaHook.usage,{used:225,limit:1000});
  await hook({...event,context:{used_tokens:1}},409);
  await hook(event);assert.deepEqual(await post('events',{chat}),{});
  await hook({conversationId:chat,eventId:'push',reply:'主动消息'});
  assert.equal((await consume()).reply,'主动消息');
  await send('timeout');
  await server.tick(new Date(Date.now()+310000));
  assert((await consume()).issue);
  await hook({...event,clientInputId:'timeout',eventId:'late'},400);
  const g=await post('garden');
  await post('saveGarden',{version:g.rev,topic:g.topic,at:'00:00'});
  const now=new Date();
  await server.tick(now);await server.tick(now);
  await stop();await start();await server.tick(now);
  const calls=requests.filter(r=>r.payload.type==='garden.explore');
  assert.equal(calls.length,1);
  assert(!JSON.stringify(calls).includes('手记'));
  assert.equal((await post('garden')).entries.length,2);
  await hook({conversationId:chat,eventId:'faulty',reply:[{kind:'voice',dataUrl:'data:audio/wav;base64,A'}]},400);
  await hook({conversationId:chat,eventId:'push-2',reply:'来自前一个服务'});
  const current=await configure('webhook','next');
  assert.notEqual(current.channel,prior.channel);
  assert.equal((await consume()).channel,prior.channel);
  assert.equal((await post('receipt',{chat,clientInputId:'waiting'})).state,'unknown');
  await post('chat',duplicate,409);
  await configure('local','');
  assert.equal((await post('garden')).at,'');
  console.log('PASS local, origin, settings, API, vision, Ollama, Webhook, restart, dedup, conflict, migration, source, receipt, timeout, garden');
} finally {
  if(server?.listening) await stop();
  rmSync(dir,{recursive:true,force:true});
}
