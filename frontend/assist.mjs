import { readFileSync } from 'node:fs';
import { randomUUID as uid } from 'node:crypto';

const prompts=JSON.parse(readFileSync(new URL('./prompts.json',import.meta.url),'utf8'));
const valid=id=>typeof id==='string' && /^[\w-]{1,100}$/.test(id);
const fail=msg=>{throw new Error(msg)};
const asText=value=>typeof value==='string'?value.trim():'';
const note=value=>Array.isArray(value)?value.map(v=>asText(v?.text ?? v)).filter(Boolean).join('\n\n'):asText(value);
const when=minutes=>Date.now()+60000*Math.min(43200,Math.max(1,Math.round(Number(minutes)||120)));

// Only explicitly returned material. Never infer a missing note from the final answer.
export function publicNotes(out) {
  const m=out?.choices?.[0]?.message ?? out?.message ?? out;
  for(const v of [m?.reasoning_summary,m?.thinking_summary,m?.reasoning?.summary,out?.reasoning_summary,
                   out?.thinking_summary,m?.reasoning_content,m?.thinking,m?.reasoning]) {
    const s=note(v); if(s)return s;
  }
  return '';
}
export function separate(text,meta) {
  if(Array.isArray(text)){
    return text.flatMap(part=>{
      if(part?.kind!=='text'||typeof part.text!=='string')return [part];
      const body=separate(part.text,meta);
      return body.trim()?[{...part,text:body}]:[];
    });
  }
  if(typeof text!=='string')return text;
  while(/^\s*<think>/i.test(text)){
    const block=text.match(/^\s*<think>([\s\S]*?)<\/think>\s*/i);
    if(!block)fail('incomplete reply');
    meta.notes ||= block[1].trim();
    text=text.slice(block[0].length);
  }
  return text;
}

export function companion({get,put,settings,invoke}) {
  const defaults={rev:'0',summary:false,recall:false,follow:false,route:'current',prompt:'',url:'',model:'',key:''};
  const read=()=>get('companion')||defaults;
  const exposed=()=>{
    const {key,...safe}=read();
    return {...safe,hasKey:!!key,defaultPrompt:prompts.summary};
  };
  const stateKey=chat=>'companion:'+get('settings').channel+':'+chat;
  const state=chat=>get(stateKey(chat)) || {summaries:[],plans:[],inbox:[],status:''};
  const save=(chat,s)=>put(stateKey(chat),s);
  const list=()=>get('followChats')||[];
  let closed=false;
  function stopTracking(){
    for(const chat of list()){
      const s=state(chat);
      save(chat,{...s,plans:[],inbox:[],status:'',epoch:uid(),recent:''});
    }
    put('followChats',[]);
  }
  function reset(){
    stopTracking();
    put('companion',{...defaults,rev:uid()});
  }
  function configure(p,cfg){
    const old=read();
    if (p.version!==old.rev) fail('stale');
    const next={...old,rev:uid()};
    for (const name of ['summary','recall','follow'])if(name in p){
      if(typeof p[name]!=='boolean')fail('format');
      next[name]=p[name];
    }
    if(cfg.mode==='local' && (next.summary||next.follow||next.recall))fail('disabled');
    if('route' in p){
      if (!['current','api','webhook'].includes(p.route) || typeof p.prompt!=='string' || p.prompt.length>12000)fail('format');
      const dest=p.route==='current'?{url:'',model:'',key:''}:settings({...p,mode:p.route},{...old,mode:old.route});
      Object.assign(next,{route:p.route,url:dest.url,model:dest.model,key:dest.key,prompt:p.prompt.trim()});
      next.summaryEpoch=uid();
    }
    if(next.summary!==old.summary)next.summaryEpoch=uid();
    if(next.follow!==old.follow){next.followEpoch=uid();stopTracking();}
    put('companion',next);
    return exposed();
  }
  const current=(cfg,opt,field)=>!closed && get('settings').channel===cfg.channel &&
    read()[field] && read()[field+'Epoch']===opt[field+'Epoch'];
  async function ask(cfg,type,instruction,material){
    const input=typeof material==='string'?material:JSON.stringify({...material,now:new Date().toISOString()});
    const history=[{role:'system',content:instruction},{role:'user',content:input}];
    const value=await invoke(cfg,{type,instruction,text:input,history});
    if(!asText(value))fail('format');
    return value.trim();
  }
  async function summarize(cfg,opt,chat,id,notes){
    if(!current(cfg,opt,'summary'))return;
    let s=state(chat);
    if(s.summaries.some(a=>a.id===id))return;
    const item={id,state:notes?'pending':'missing',time:Date.now(),epoch:opt.summaryEpoch};
    s.summaries=[item,...s.summaries].slice(0,32);save(chat,s);
    if(!notes)return;
    let patch;
    try{
      if(notes.length>100000)fail('length');
      const dest=opt.route==='current'?cfg:{...opt,mode:opt.route};
      const text=await ask(dest,'summary.rewrite',opt.prompt||prompts.summary,notes);
      if(text.length>24000)fail('length');
      patch={state:'ready',text};
    }catch{patch={state:'failed'};}
    if(!current(cfg,opt,'summary'))return;
    s=state(chat);
    const row=s.summaries.find(a=>a.id===id && a.epoch===opt.summaryEpoch);
    if(row){Object.assign(row,patch);save(chat,s);}
  }
  function parse(text){
    const v=JSON.parse(text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
    if(!v || typeof v.action!=='string') fail('format');
    return v;
  }
  const threads=new Map();
  function enqueue(chat,run){
    const task=(threads.get(chat)||Promise.resolve()).then(run).catch(()=>{});
    threads.set(chat,task);
    task.finally(()=>{if(threads.get(chat)===task)threads.delete(chat);});
    return task;
  }
  function observe(cfg,opt,chat,text){
    if(!current(cfg,opt,'follow'))return;
    const ids=list();if(!ids.includes(chat))put('followChats',[...ids,chat]);
    const s=state(chat);
    s.epoch=uid();s.status='observing';s.changed=Date.now();
    save(chat,s);
    const epoch=s.epoch,cancel=s.cancel;
    return enqueue(chat,async()=>{
      if(!current(cfg,opt,'follow'))return;
      let st=state(chat);
      const excerpt=text.slice(-2400);
      let v;
      try{
        v=parse(await ask(cfg,'followup.observe',prompts.observe,{message:excerpt,plans:st.plans}));
      }catch{}
      if(!current(cfg,opt,'follow'))return;
      st=state(chat);
      if(!st.epoch||st.cancel!==cancel)return;
      const topic=asText(v?.topic).slice(0,300);
      const plan=st.plans.find(t=>v?.id?t.id===v.id:t.topic===topic);
      if(v?.action==='wait' && !plan && topic && !v.id && st.plans.length<8)
        st.plans.push({id:uid(),topic:v.topic.trim().slice(0,300),due:when(v.minutes)});
      else if(v?.action==='wait' && plan){
        plan.due=when(v.minutes); if(asText(v.topic))plan.topic=v.topic.trim().slice(0,300);
      }else if(v?.action==='close' && plan)st.plans=st.plans.filter(t=>t!==plan);
      else if(v?.action!=='keep')v=null;
      if(st.epoch===epoch)st.status=v?'':'error';
      st.recent=st.plans.length?excerpt:'';
      save(chat,st);
    });
  }
  async function review(cfg,opt,chat,plan,epoch){
    const still=()=>current(cfg,opt,'follow')&&state(chat).epoch===epoch;
    if(!still())return;
    let v;
    try{
      v=parse(await ask(cfg,'followup.review',prompts.review,{plan,recent:state(chat).recent}));
    }catch{}
    if(!still())return;
    const s=state(chat);
    const item=s.plans.find(t=>t.id===plan.id && t.due===plan.due);
    if(!item)return;
    if(v?.action==='send' && asText(v.text) && v.text.length<=2000 && s.inbox.length<16) {
      s.inbox.push({id:uid(),text:v.text.trim(),time:Date.now()});
      s.plans=s.plans.filter(t=>t!==item);
    }else if(v?.action==='close')s.plans=s.plans.filter(t=>t!==item);
    else if(v?.action==='wait')item.due=when(v.minutes);
    else {item.due=Date.now()+3600000;s.status='error';}
    if(!s.plans.length)s.recent='';
    save(chat,s);
  }
  async function tick(now){
    const opt=read(),cfg=get('settings');
    if(!opt.follow)return;
    for(const chat of list()){
      if(!current(cfg,opt,'follow'))return;
      if(threads.has(chat))continue;
      const s=state(chat);
      const plan=s.plans.filter(t=>t.due<=now.getTime()).sort((a,b)=>a.due-b.due)[0];
      if(plan)await enqueue(chat,()=>review(cfg,opt,chat,plan,s.epoch));
    }
  }
  function dispatch(p,cfg){
    if(p.op==='configureCompanion')return configure(p,cfg);
    if(p.op==='followInbox')return {chats:read().follow?list().filter(chat=>state(chat).inbox.length):[]};
    if(!valid(p.chat))fail('id');
    const s=state(p.chat),opt=read();
    if(p.op==='ackFollow'){
      s.inbox=s.inbox.filter(t=>t.id!==p.id);save(p.chat,s);return {};
    }
    if(p.op==='cancelFollow'){
      s.epoch=uid();s.cancel=uid();s.status='';s.plans=s.plans.filter(t=>t.id!==p.id);
      if(!s.plans.length)s.recent='';
      save(p.chat,s);
    }
    const summaries=opt.summary?s.summaries.map(row=>row.state==='pending' &&
      (row.epoch!==opt.summaryEpoch || Date.now()-row.time>90000)?{id:row.id,state:'failed'}:row):[];
    const status=s.status==='observing'&&Date.now()-s.changed>90000?'error':s.status;
    return {summaries,plans:opt.follow?s.plans:[],inbox:opt.follow?s.inbox:[],status:opt.follow?status:''};
  }
  return {exposed,read,configure,dispatch,summarize,observe,tick,reset,
    forget(chat){save(chat,null);put('followChats',list().filter(id=>id!==chat));},
    close(){closed=true;}};
}
