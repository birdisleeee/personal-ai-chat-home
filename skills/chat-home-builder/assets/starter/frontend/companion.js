'use strict';
// Only the current service's sent text can be recalled. Never copy media, drafts or summaries.
function chatRecall(messages,channel,turn,text) {
  const words=s=>{
    const a=s.normalize('NFKC').toLowerCase().match(/[\p{Script=Han}]+|[a-z0-9]{2,}/gu)||[];
    const set=new Set();
    for(const w of a) {
      if(/^[a-z0-9]/.test(w))set.add(w);
      else for(let i=0;i<w.length-1;i++){
        const pair=w.slice(i,i+2);
        if(!/^(我的|你的|我们|你们|什么|今天|之前|上次|这个|那个|时候|知道|还有|一下|记得|可以|怎么|想要)$/.test(pair))set.add(pair);
      }
    }
    return set;
  };
  const query=words(text.slice(-1200));
  if(!query.size)return [];
  const old=messages.filter(m=>m.channel===channel && m.turnId!==turn &&
    (!m.eventId||m.originKnown||m.turnId!==m.eventId) && (m.kind==='text' || (m.kind==='voice'&&m.sent)) && m.text)
    .slice(-519,-19);
  const scores=new Map();
  for(let i=0;i<old.length;i++){
    const m=old[i], s=m.text.slice(0,4000);
    let best=0;
    const found=words(s);
    for (const k of query) if(found.has(k))best+=1;
    if(!best)continue;
    const item=scores.get(m.turnId);
    if(!item||best>=item.score)scores.set(m.turnId,{score:best,index:i});
  }
  return [...scores.values()].sort((a,b)=>b.score-a.score||b.index-a.index).slice(0,3).map(({index})=>{
    const m=old[index], who=m.role==='user'?'用户':'助手';
    return new Date(m.time).toLocaleDateString()+' '+who+'：'+m.text.slice(0,420);
  });
}

window.chatCompanion=function({tools,node,button,content,panel,show,current,get,change,render,receive,toast}) {
  const cfg=()=>tools.config.companion;
  const routes={current:'当前模型',api:'独立 API',webhook:'Agent'};
  const labels={summary:'显示并生成思考摘要',recall:'自动联想记忆',follow:'自主跟踪'};
  const reads=new Set(),again=new Set();
  let saving=false;
  function warn(err){
    toast(({url:'请填写完整的 HTTPS 地址，本机可用 HTTP',model:'请填写模型名称',key:'请检查密钥格式',
      stale:'设置已变化，请刷新页面',disabled:'请先保存聊天接入'})[err.message]||'未能保存，请检查设置和连接');
  }
  async function save(patch){
    if(saving)throw new Error('busy');
    saving=true;
    try{
      tools.config.companion=await tools.call('configureCompanion',{version:cfg().rev,...patch});
      render();
    }finally{saving=false;}
  }
  function toggle(key,name=labels[key],onChange,manual=false){
    const label=node('label',name,'assist-switch');
    const el=node('input');el.type='checkbox';el.role='switch';el.checked=cfg()[key];
    el.setAttribute('aria-label',name);
    if(!manual)el.onchange=async()=>{
      if(tools.config.mode==='local'){el.checked=false;return toast('请在设置中先保存聊天接入');}
      if(key==='follow'&&!el.checked&&!confirm('关闭后将取消所有会话中尚未发送的跟踪。确定关闭？')){el.checked=true;return;}
      el.disabled=true;
      try{
        await save({[key]:el.checked});onChange?.();
        if(key==='summary'&&el.checked)toast('有可展示内容时，每轮额外调用一次');
        if(key==='follow'&&el.checked)toast('已启用后台评估，可能产生额外费用');
        refresh(current().id);
      }catch(err){el.checked=cfg()[key];warn(err);}
      finally {el.disabled=false;}
    };
    label.append(el);return label;
  }
  function switches(){
    const box=node('div',undefined,'assist-switches');
    if(tools.enabled && cfg() && tools.config.mode!=='local')
      for(const key of Object.keys(labels))box.append(toggle(key));
    else box.hidden=true;
    return box;
  }
  function entry(label,detail,run){
    const row=button('',run,'assist-link');
    row.append(node('span',label),node('small',detail),node('span','›'));
    return row;
  }
  function settings(){
    if(!cfg())return;
    const group=node('section',undefined,'assist-settings');
    const draw=()=>{
      const opt=cfg();
      group.replaceChildren(node('h3','聊天辅助'),
        entry('思考摘要',opt.summary?routes[opt.route]:'未开启',()=>summaryPanel()),
        entry('自动联想记忆',opt.recall?'已开启':'未开启',()=>details('recall')),
        entry('自主跟踪',opt.follow?'已开启':'未开启',()=>details('follow')));
    };
    draw();content.append(group);
  }
  function page(title){
    show(title,true);panel.classList.add('assist-panel');
    const back=button('‹',()=>tools.settings(),'assist-back');
    back.setAttribute('aria-label','返回设置');
    document.getElementById('panel-title').before(back);
  }
  const hint=text=>node('small',text,'assist-hint');
  function summaryPanel(){
    page('思考摘要');
    const opt=cfg(),body=node('section',undefined,'assist-body');
    const modes=node('div',undefined,'assist-routes'),details=node('div',undefined,'assist-fields');
    let route=opt.route,fields={};
    const input=(label,key,placeholder,type='text')=>{
      const el=node('input');el.type=type;el.autocomplete='off';el.placeholder=placeholder;
      el.value=route===opt.route&&key!=='key'?opt[key]||'':'';
      const item=node('label',label);item.append(el);details.append(item);fields[key]=el;
    };
    function choose(value){
      route=value;body.classList.toggle('assist-other',value!=='current');fields={};details.replaceChildren();
      for(const el of modes.children)el.setAttribute('aria-pressed',String(el.dataset.route===route));
      if(route==='current'){
        const info=tools.config.model || (tools.config.mode==='webhook'?'当前 Agent':'先在设置中保存聊天接入');
        details.append(hint('沿用聊天接入 · '+info));return;
      }
      const api=route==='api';
      input(api?'接口地址':'Agent 地址','url',api?'https://…/v1/chat/completions':'https://…/webhook','url');
      if(api)input('模型名称','model','填写服务商提供的模型名');
      input('密钥或令牌（可选）','key',route===opt.route&&opt.hasKey?'留空沿用原地址的密钥':'只填密钥，不加 Bearer','password');
      if(route===opt.route&&opt.hasKey){
        const clear=node('label','移除已保存的密钥');
        fields.clear=node('input');fields.clear.type='checkbox';clear.append(fields.clear);details.append(clear);
      }
      details.append(hint(api?'仅将上游返回的思考内容和提示词发往这个接口。':'接收 summary.rewrite 请求，同步返回含 reply 的 JSON。'));
    }
    for(const [key,label] of Object.entries(routes)){
      const el=button(label,()=>choose(key));el.dataset.route=key;modes.append(el);
    }
    choose(route);
    const prompt=node('textarea');prompt.value=opt.prompt||opt.defaultPrompt;prompt.maxLength=12000;
    prompt.setAttribute('aria-label','译写提示词');prompt.spellcheck=false;
    const head=node('div',undefined,'assist-head');
    head.append(node('h3','译写提示词'),button('恢复默认',()=>{prompt.value=opt.defaultPrompt;prompt.scrollTop=0;}));
    const commit=button('保存设置',async()=>{
      const data={route,prompt:prompt.value.trim()||opt.defaultPrompt,summary:enabled.checked};
      if(data.prompt===opt.defaultPrompt)data.prompt='';
      for(const [key,input] of Object.entries(fields))data[key]=key==='clear'?input.checked:input.value.trim();
      if(data.summary&&tools.config.mode==='local')return warn(new Error('disabled'));
      if(route!=='current'&&!data.url)return warn(new Error('url'));
      commit.disabled=true;
      try{await save(data);if(commit.isConnected){tools.settings();toast('已保存思考摘要设置');}refresh(current().id);}
      catch(err){warn(err);}finally{commit.disabled=false;}
    },'primary assist-save');
    const top=toggle('summary',labels.summary,null,true),enabled=top.lastElementChild;
    body.append(top,hint('仅处理模型返回的可展示内容。每轮最多译写一次，不影响正文，可能产生额外费用。'),
      node('h3','译写方式'),modes,details,head,prompt,hint('只保存译写结果，摘要不进入后续聊天。'),commit);
    content.append(body);
  }
  async function details(key){
    const chat=current().id;
    page(labels[key]);
    const box=node('section',undefined,'assist-body');
    content.append(box);
    const draw=async()=>{
      if(!box.isConnected)return;
      box.replaceChildren(toggle(key,labels[key],draw));
      if(key==='recall'){
        box.append(hint('发送前，从同一会话、同一接入的旧消息中查找相近词语。最多补充 3 条相关文字给当前模型。不会读取其他聊天、草稿、附件或思考摘要。'));
        return;
      }
      box.append(hint('每次对话后由当前模型判断是否值得跟进。到时再判断要不要发消息。后台评估会产生额外调用。'),
        hint(tools.native?'后台检查由安卓调度，可能延迟。':'请保持电脑上的聊天服务运行。关掉网页后仍可评估。'));
      if(!cfg().follow)return;
      try{
        const result=await tools.call('companionState',{chat});
        if(!box.isConnected||!cfg().follow)return;
        box.append(node('h3','当前会话'));
        if(result.status==='error')box.append(hint('最近一次评估未完成，请检查当前接入及返回格式。'));
        if(!result.plans.length)box.append(hint(result.status==='observing'?'正在判断是否需要跟进…':'暂无待跟进的事'));
        for(const plan of result.plans){
          const item=node('article');item.append(node('p',plan.topic),hint('下次评估 · '+new Date(plan.due).toLocaleString()),
            button('结束跟踪',async()=>{
              try{await tools.call('cancelFollow',{chat,id:plan.id});draw();}
              catch{toast('未能结束，请重试');}
            }));
          box.append(item);
        }
      }catch{box.append(hint('暂时无法读取，请重新打开。'));}
    };
    draw();
  }
  function card(m){
    if(!cfg()?.summary || !m.summary || m.channel!==tools.config.channel)return;
    const row=m.summary;
    const label=({missing:'本轮没有可展示的摘要',pending:'正在整理…',failed:'本轮未能完成译写'})[row.state];
    const el=button('',()=>{
      if(!row.text)return toast(label);
      show('思考摘要');
      content.append(node('div',row.text,'assist-note'));
    },'assist-note-link');
    el.append(node('span','思考摘要'),node('span',label||'· ₍૮˶- ˕ -˵ა₎  ›'));
    return el;
  }
  async function refresh(id){
    if(!cfg() || !(cfg().summary||cfg().follow)||!get(id))return;
    if(reads.has(id)){again.add(id);return;}
    reads.add(id);
    const opt=cfg(),channel=tools.config.channel;
    try{
      const data=await tools.call('companionState',{chat:id});
      if(opt!==cfg())return;
      const byId=new Map(data.summaries.map(v=>[v.id,v]));
      const changed=m=>{
        const row=byId.get(m.turnId);
        return row&&m.channel===channel&&m.role==='agent'&&m.partIndex===0&&
          (row.state!==m.summary?.state || row.text!==m.summary?.text);
      };
      if(get(id).messages.some(changed))await change(id,c=>{
        c.messages=c.messages.map(m=>changed(m)?{...m,summary:byId.get(m.turnId)}:m);
      });
      for(const item of data.inbox){
        if(opt!==cfg())break;
        await receive(id,{channel,eventId:'follow-'+item.id,conversationId:id,reply:item.text,followTime:item.time});
        await tools.call('ackFollow',{chat:id,id:item.id});
      }
    }catch(err){if(err.message==='stale')toast('接入已更改，请刷新页面');}
    finally{reads.delete(id);if(again.delete(id))setTimeout(()=>refresh(id),60);}
  }
  async function checkInbox(){
    if(!cfg()?.follow || document.hidden)return;
    try{
      const data=await tools.call('followInbox');
      for(const id of data.chats)if(get(id))await refresh(id);
    }catch{ /* The next visible check can read the same durable inbox. */ }
  }
  return {switches,settings,card,refresh,checkInbox};
};
