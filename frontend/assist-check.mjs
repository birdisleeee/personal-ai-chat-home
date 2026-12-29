// Isolated transport tests. Never call a provider or touch an existing profile.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {createChatServer} from './serve.mjs';
import {publicNotes,separate} from './assist.mjs';

const dir=mkdtempSync(join(tmpdir(),'home-companion-')), requests=[];
const mainKey=randomUUID(),secondKey=randomUUID();
let service,base,conf,opts,pause,started,decision='send',resultMode='normal';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const later=()=>new Date(Date.now()+360000);
const answer=content=>Response.json({choices:[{message:{content}}]});
async function request(url,init){
  const b=JSON.parse(init.body),s=b.instruction||b.messages?.find(m=>m.role==='system')?.content;
  requests.push({url,b,auth:init.headers.Authorization});
  if(b.type==='chat.message')return new Response(null,{status:202});
  if(s?.includes('判断这次对话')){
    return answer(JSON.stringify({action:'wait',topic:'去看展',minutes:1}));
  }
  if(s?.includes('适合主动联系')){
    if(started){started();await pause;}
    return answer(JSON.stringify({action:decision,text:'看展顺利吗？',minutes:1}));
  }
  if(s){
    if(started){started();await pause;}
    if(resultMode==='error')return new Response('',{status:503});
    if(b.type==='summary.rewrite')return Response.json({reply:'Agent 摘要'});
    return answer('整理好的随记');
  }
  if(url.endsWith('ollama'))return Response.json({message:{content:'回复',thinking:'explicit'}});
  return Response.json({choices:[{message:{content:'正文',reasoning_summary:resultMode==='absent'?'':'source note'}}]});
}
async function run(){
  service=createChatServer({dir,request});
  service.listen(0,'127.0.0.1');await once(service,'listening');
  base='http://127.0.0.1:'+service.address().port;
  conf=await rpc('settings');opts=conf.companion;
}
async function stop(){service.close();await once(service,'close');}
async function rpc(op,args={},expected=200){
  const r=await fetch(base+'/rpc',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Chat-Home':'1'},
     body:JSON.stringify({op,rev:conf?.rev,...args})});
  const data=await r.json();
  assert.equal(r.status,expected,op+' '+JSON.stringify(data).slice(0,60));
  assert(!JSON.stringify(data).includes(mainKey)&&!JSON.stringify(data).includes(secondKey));
  return data;
}
async function configure(mode){
  await rpc('configure',{mode,model:'main',key:mainKey,url:base+'/'+mode});
  conf=await rpc('settings');opts=conf.companion;
}
async function save(patch){opts=await rpc('configureCompanion',{version:opts.rev,...patch});}
const state=(chat='room')=>rpc('companionState',{chat});
const send=(id,data={})=>rpc('chat',{conversationId:'room',clientInputId:id,text:'这个周末去看展',history:[{role:'user',content:'private-message'}],...data});
async function read(){
  const event=await rpc('events',{chat:'room'});
  assert(event.eventId);
  await rpc('ack',{eventId:event.eventId,chat:'room'});
  return event;
}
async function until(pred){
  for(let i=0;i<60;i++){const s=await state();if(pred(s))return s;await delay(30);}
  assert.fail('state did not converge');
}
try {
  assert.equal(publicNotes({message:{reasoning:{summary:[{text:'point'}]}}}),'point');
  const meta={};assert.equal(separate('<think>note</think>answer',meta),'answer');assert.equal(meta.notes,'note');
  assert.throws(()=>separate('<think>partial',{}));
  const split={};
  assert.deepEqual(separate([{kind:'text',text:'<think>note</think>'},{kind:'text',text:'answer'}],split),[{kind:'text',text:'answer'}]);
  assert.equal(split.notes,'note');
  const box={window:{}};
  runInNewContext(readFileSync(new URL('./companion.js',import.meta.url),'utf8'),box);
  const msg={kind:'text',text:'旧书市找画册',channel:'a',time:Date.now(),role:'user',turnId:'original'};
  const older=[{...msg,channel:'b',text:'画册 outside'},{...msg,kind:'voice',text:'画册 unsent'},msg,
    ...Array.from({length:19},(_,i)=>({...msg,text:'最近对话',turnId:String(i)}))];
  const recall=box.chatRecall(older,'a','new','想找画册');
  assert.equal(recall.length,1);assert(recall[0].includes('旧书市'));
  assert.equal(box.chatRecall(older,'a','new','无关').length,0);
  console.log('PASS explicit notes and local recall scope');
  await run();await configure('api');
  assert(!opts.summary&&!opts.follow&&!opts.recall);
  await send('off');assert.equal((await read()).reply,'正文');assert.equal(requests.length,1);
  await save({summary:true,recall:true});
  const before=requests.length;
  await send('on',{memories:['旧书市'],companionRev:opts.rev});
  assert.equal((await read()).reply,'正文');
  await until(s=>s.summaries[0]?.state==='ready');
  assert.equal(requests.length,before+2);
  assert(requests.at(-2).b.messages[0].content.includes('旧书市'));
  assert.equal(requests.at(-1).b.messages[0].content,opts.defaultPrompt);
  assert.equal(requests.at(-1).b.messages[1].content,'source note');
  assert(!JSON.stringify(requests.at(-1)).includes('private-message'));
  assert.equal((await state('different')).summaries.length,0);
  await send('on',{memories:['旧书市'],companionRev:opts.rev});assert.equal(requests.length,before+2);
  resultMode='absent';
  await send('absent');await read();assert.equal((await state()).summaries[0].state,'missing');assert.equal(requests.length,before+3);
  resultMode='normal';
  console.log('PASS default off, current model, missing notes, replay, chat isolation');
  await save({route:'api',model:'second',url:base+'/separate',key:secondKey,prompt:'测试提示词'});
  const stale=opts.rev;
  let release;pause=new Promise(r=>release=r);
  const busy=new Promise(r=>started=r);
  await send('slow');await busy;
  assert.equal((await read()).reply,'正文');assert.equal((await state()).summaries[0].state,'pending');
  const sent=requests.at(-1);
  assert.equal(sent.auth,'Bearer '+secondKey);assert.equal(sent.b.model,'second');assert.equal(sent.b.messages[0].content,'测试提示词');
  assert(!JSON.stringify(sent).includes(mainKey));
  await save({summary:false});
  started=null;release();
  await rpc('configureCompanion',{version:stale,summary:true},400);
  await save({route:'webhook',url:base+'/agent',prompt:'中文随记',summary:true});
  assert(!opts.hasKey);
  await send('agent');await read();
  await until(s=>s.summaries[0]?.text==='Agent 摘要');
  const agent=requests.at(-1);
  assert(!agent.auth&&!agent.b.callbackUrl&&!agent.b.conversationId);
  assert.equal(agent.b.type,'summary.rewrite');
  assert.equal(agent.b.text,'source note');
  assert(!JSON.stringify(agent).includes('private-message'));
  assert(!(await state()).summaries.find(t=>t.id==='slow').text);
  resultMode='error';await send('error');assert.equal((await read()).reply,'正文');
  await until(s=>s.summaries[0]?.state==='failed');resultMode='normal';
  console.log('PASS isolated credentials, custom prompt, Agent, disabled late result and failure');
  await save({summary:false,follow:true});
  for(const id of ['observe1','observe2']){
    await send(id);await read();
    const s=await until(s=>s.status!=='observing');assert.equal(s.plans.length,1);
  }
  await stop();await run();
  assert.equal((await state()).plans.length,1);
  decision='wait';await service.tick(later());assert.equal((await state()).inbox.length,0);
  decision='send';await Promise.all([service.tick(later()),service.tick(later())]);
  const s=await state();assert.equal(s.inbox.length,1);assert.equal(s.plans.length,0);
  await rpc('ackFollow',{chat:'room',id:s.inbox[0].id});await service.tick(later());assert.equal((await state()).inbox.length,0);
  await send('observe3');await read();const plan=(await until(s=>s.plans.length===1)).plans[0];
  await rpc('cancelFollow',{chat:'room',id:plan.id});await service.tick(later());assert.equal((await state()).inbox.length,0);
  await send('observe4');await read();await until(s=>s.plans.length===1);
  pause=new Promise(r=>release=r);const entered=new Promise(r=>started=r);
  const tick=service.tick(later());await entered;await save({follow:false});started=null;release();await tick;
  await save({follow:true});assert.equal((await state()).inbox.length,0);
  console.log('PASS follow up dedup, restart, wait, deliver once, ack, cancel, late response');
  await configure('webhook');assert(!opts.summary&&!opts.recall&&!opts.follow&&!opts.hasKey);
  await save({summary:true,route:'api',url:base+'/second',model:'api2',prompt:''});
  await send('callback');
  const token=(await rpc('token')).token;
  const callback=()=>fetch(base+'/hooks/message',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({conversationId:'room',clientInputId:'callback',eventId:'push',reply:'Webhook 正文',thinking_summary:'returned material'})});
  const count=requests.length;
  for(let i=0;i<2;i++)assert.equal((await callback()).status,200);
  assert.equal((await read()).reply,'Webhook 正文');assert.equal(requests.length,count+1);
  assert.equal(requests.at(-1).b.messages[1].content,'returned material');
  await configure('ollama');await save({summary:true,route:'api',url:base+'/second',model:'demo',prompt:''});
  await send('ollama');await read();assert.equal(requests.at(-1).b.messages[1].content,'explicit');
  console.log('PASS channel reset, asynchronous Webhook callback and Ollama');
}finally{
  if(service?.listening)await stop();
  rmSync(dir,{recursive:true,force:true});
}
