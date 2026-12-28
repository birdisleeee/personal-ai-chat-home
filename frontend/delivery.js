'use strict';
window.chatDelivery=function({node,button,toast,uid,describe,current,get,change,ready,tools,media,transmit,receive,reconcile,poll,mode,status,problem,latest}) {
  const locks=new Set(),inFlight=new Set();
  const waiting=c=>!!(c?.wait || c?.interrupts?.length);
  const active=c=>c.wait || c.interrupts?.[0];
  const label=m=>m.kind==='sticker'?(m.text||'[表情包：'+m.title+']'):m.text;
  const wire=parts=>parts.map(label).filter(Boolean);
  function validate(pieces){
    if(pieces.length>128 || wire(pieces).join('\n\n').length>12000)throw new Error('每轮最多 128 段、12000 字，请拆开发送。');
    media.limits(pieces);
  }
  async function stage(id,added) {
    if(locks.has(id))return false;
    const time=Date.now();
    try{
      await change(id,c=>{
        const next=[...(c.buffer||[]),...added.map(m=>({...m,time}))];
        validate(next);c.buffer=next;
      });
      if(current().id===id)latest();
      return true;
    }catch(e){if(e.message.startsWith('每轮'))toast(e.message);else problem(e);return false;}
  }
  const matches=item=>item.channel===tools.config.channel && item.revision===tools.config.rev;
  async function commit(id,item=null,join=false) {
    if(locks.has(id))return;
    locks.add(id);
    let dispatch;
    try{
      await ready(id);
      const chat=get(id);
      if(!chat)return;
      const queue=chat.queue||[];
      if(item && (!queue.some(t=>t.id===item.id) || !matches(item) ||
          (join ? !waiting(chat) || chat.issue : waiting(chat)||chat.issue)))return;
      if(!item && current().id!==id)return;
      const pieces=item?item.pieces:chat.buffer||[];
      if(!pieces.length || pieces.some(m=>m.needsText))return;
      validate(pieces);
      if(pieces.some(m=>m.kind==='file' && !m.localOnly) && !media.filesAllowed())return toast('请使用文件接入或移除待发文件。');
      if(pieces.some(m=>m.kind==='image' && !m.localOnly) && mode()==='local')return toast('待发送图片需要可看图的服务。请先接入或移除图片。');
      const channel=tools.config.channel;
      if(!item && pieces.some(v=>v.channel!==channel && !v.localOnly) && !confirm('接入已变化，将待发送内容交给当前服务？'))return;
      const requestId=item?.id||uid();
      const parts=wire(pieces);
      const text=parts.join('\n\n') || (pieces.some(m=>m.kind==='image'&&!m.localOnly)?'请描述这些图片。':
        pieces.some(m=>m.kind==='file'&&!m.localOnly)?'请查看附件。':'');
      await change(id,c=>{
        if(!item && (c.buffer?.length!==pieces.length || pieces.some((v,i)=>c.buffer[i]!==v)))throw new Error('changed');
        if(item && !c.queue?.some(t=>t.id===item.id))throw new Error('changed');
        if(item)c.queue=c.queue.filter(t=>t.id!==item.id);else c.buffer=[];
        if(!item && (waiting(c) || c.queue?.length)) {
          c.queue=[...(c.queue||[]),{id:requestId,pieces,channel,revision:tools.config.rev}];
          return;
        }
        if(item && (c.issue || join!==waiting(c)))throw new Error('changed');
        const parent=join?active(c)?.id:null;
        c.updated=Date.now();
        const base={turnId:requestId,channel,role:'user',time:c.updated};
        let partIndex=0;
        for(const part of pieces){
          const {kind}=part;
          if(kind==='text' || !kind){
            c.messages.push({...base,id:part.id,partIndex:partIndex++,kind:'text',text:part.text});
            continue;
          }
          const sent=kind==='voice'?!!part.text:!part.localOnly;
          c.messages.push({...part,...base,text:kind==='image'?'':part.text,partIndex:partIndex++,sent});
          // Preserve captions from earlier versions alongside their original picture.
          if(kind==='image' && part.text)c.messages.push({...base,id:uid(),partIndex:partIndex++,kind:'text',text:part.text});
        }
        if(!text)return;
        const wait={id:requestId,until:Date.now()+(mode()==='api'&&!tools.native?310000:80000)};
        if(parent)c.interrupts=[...(c.interrupts||[]),wait];else c.wait=wait;
        c.issue='';c.issueTurn=null;delete c.checkUntil;
        dispatch={id:requestId,text,pieces,parts,parent};
      });
      if(current().id===id)latest();
    }catch(e){
      if(e.message==='changed')toast('消息刚有变化，请核对后再提交');
      else if(e.message.startsWith('每轮'))toast(e.message);
      else problem(e);
      return;
    }finally{
      locks.delete(id);if(current().id===id)status();
    }
    if(!dispatch){drain(id);return;}
    inFlight.add(dispatch.id);
    try{
      const result=await transmit(get(id),dispatch);
      if(result.queued)await poll(id);
      else await receive(id,{clientInputId:dispatch.id,reply:mode()==='local'?result:result.reply,usage:result.usage});
    }catch(error){await reconcile(id,dispatch.id,error).catch(problem);}
    finally{inFlight.delete(dispatch.id);drain(id);}
  }
  function drain(id) {
    const c=get(id),item=c?.queue?.[0];
    if(item && !waiting(c) && !c.issue && !locks.has(id) && matches(item))void commit(id,item);
  }
  async function restore(id,item,remove=false){
    if(locks.has(id))return;
    try{
      await change(id,c=>{
        if(!c.queue.some(q=>q.id===item.id))return;
        if(!remove && c.buffer?.length)throw new Error('buffer');
        c.queue=c.queue.filter(q=>q.id!==item.id);
        if(!remove)c.buffer=item.pieces;
      });
      if(!remove && current().id===id)latest();
      drain(id);
    }catch(e){if(e.message==='buffer')toast('请先处理当前待发送的消息');else problem(e);}
  }
  function paint(c,host) {
    const queue=c.queue||[];
    host.hidden=!queue.length;
    host.replaceChildren(...queue.map(item=>{
      const row=node('div',undefined,'queued');
      const state=!matches(item)?'接入已变化':c.issue?'等待核对':'排队中';
      row.append(node('span',state+' · '+item.pieces.map(describe).join(' ')));
      if(!waiting(c)&&c.issue&&item===queue[0]&&matches(item)){
        row.append(button('继续排队发送',async()=>{
          if(locks.has(c.id))return;
          try{
            await change(c.id,next=>{
              if(next.issueTurn!==c.issueTurn || next.queue?.[0]?.id!==item.id || waiting(next))return;
              next.issue='';next.issueTurn=null;
            });
            drain(c.id);
          }catch(e){problem(e);}
        }));
      }
      if(waiting(c)&&!c.issue&&matches(item)&&media.filesAllowed())row.append(button('插话',()=>commit(c.id,item,true)));
      row.append(button('移回待发送',()=>restore(c.id,item)),button('移除',()=>restore(c.id,item,true)));
      return row;
    }));
  }
  return {commit,stage,drain,paint,waiting,inFlight};
};
