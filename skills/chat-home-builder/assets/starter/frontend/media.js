'use strict';
window.chatMedia=function({node,button,show,content,panel,current,change,toast,tools,uid,stamp,picture,resource,jump,addMedia,stage,problem,channel,mode,copy}) {
  const MiB=1024*1024;
  const imageType=/^image\/(jpeg|png|webp|gif)$/;
  const size=n=>n>=MiB?(n/MiB).toFixed(1)+' MiB':Math.ceil(n/1024)+' KiB';
  const filesAllowed=()=>tools.config.mode==='webhook'||mode()==='custom';
  const kindLabel={image:'图片',file:'文件',sticker:'表情包'};
  const expired=m=>m.expiresAt && m.expiresAt<=Date.now();
  function attachment(m) {
    const card=node('div',undefined,'file-card');
    card.append(node('strong',m.name),node('small',size(m.blob.size)+(expired(m)?' · 已过期':m.expiresAt?' · '+stamp(m.expiresAt)+' 到期':'')));
    return card;
  }
  function preview(m) {
    show(kindLabel[m.kind]);
    const file=m.kind==='file';
    if(file)content.append(attachment(m));
    else {const img=picture(m);img.className='full';img.onclick=()=>img.classList.toggle('zoomed');content.append(img);}
    if(m.meaning)content.append(node('small',m.meaning));
    content.append(button('定位到消息',()=>jump(m.id)));
    if(!expired(m))content.append(tools.download(m.blob,file?'下载文件':'保存图片',file?m.name:'chat-'+m.id+'.'+m.blob.type.split('/')[1],file));
  }
  function gallery(kind='image') {
    const file=kind==='file';
    show(file?'文件记录':'聊天图片',true);
    const all=current().messages.filter(m=>m.kind===kind).reverse();
    const query=node('input'),list=node('div');
    if(file){query.type='search';query.placeholder='搜索文件名';content.append(query);}
    content.append(list);
    function draw(){
      const matches=all.filter(m=>!file||m.name.toLowerCase().includes(query.value.trim().toLowerCase()));
      let start=0,block,previous;
      list.replaceChildren();
      const more=button('加载更早记录',next);
      function next(){
        more.remove();
        for(const m of matches.slice(start,start+36)){
          const d=new Date(m.time),month=d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月';
          if(previous!==month){
            block=node('div',undefined,file?'files':'grid');
            list.append(node('h3',month),block);previous=month;
          }
          const item=button('',()=>preview(m));
          if(file)item.append(attachment(m),node('small',stamp(m.time)));
          else {const img=picture(m);img.loading='lazy';item.append(img);}
          block.append(item);
        }
        start+=36;if(start<matches.length)list.append(more);
      }
      if(matches.length)next();
      else list.append(node('p',query.value?'没有匹配文件':'这个会话里还没有'+kindLabel[kind]+'。','empty'));
    }
    query.oninput=draw;draw();
  }
  async function photo(file,max) {
    if(!file.size || file.size>max*MiB || !imageType.test(file.type))throw new Error('请选择 '+max+' MiB 内的 JPEG、PNG、WebP 或 GIF');
    const data=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const head=String.fromCharCode(...data);
    const type=head.startsWith('\xff\xd8\xff')?'jpeg':head.startsWith('\x89PNG\r\n\x1a\n')?'png':
      /^GIF8[79]a/.test(head)?'gif':head.startsWith('RIFF')&&head.endsWith('WEBP')?'webp':'';
    if(file.type!=='image/'+type)throw new Error('图片格式与内容不符');
    const blob=file.slice(0,file.size,file.type);
    const image=await createImageBitmap(blob);
    const width=image.width,height=image.height;image.close();
    if(width*height>64000000)throw new Error('图片像素太大，请缩小后重试');
    return {blob,width,height};
  }
  function limits(parts) {
    const media=parts.filter(m=>['image','file'].includes(m.kind));
    if(media.filter(m=>m.kind==='image').length>5)throw new Error('每轮最多 5 张图片');
    if(media.length>12)throw new Error('每轮最多 12 个文件和图片');
    if(media.reduce((n,m)=>n+m.blob.size,0)>25*MiB)throw new Error('每轮附件合计不超过 25 MiB，请分批添加');
  }
  function pick(kind) {
    const input=document.getElementById('file'),chat=current();
    input.multiple=kind!=='sticker';input.accept=kind==='file'?'':'image/jpeg,image/png,image/webp,image/gif';
    input.value='';
    input.onchange=()=>{
      if(!input.files.length || current().id!==chat.id)return;
      if(kind==='sticker')editSticker(input.files[0]);
      else prepare([...input.files],kind);
    };
    input.click();
  }
  async function prepare(files,kind) {
    const chat=current();
    if(!files.length)return;
    const file=kind==='file';
    try {
      if(files.some(f=>!f.size || f.size>25*MiB))throw new Error('文件不能为空，单个文件不能超过 25 MiB');
      limits([...(chat.buffer||[]),...files.map(blob=>({kind,blob}))]);
    }catch(e){toast(e.message);return;}
    show(file?'添加文件':'添加图片');
    const list=node('div',undefined,'attachment-list');
    const caption=node('textarea');caption.rows=2;caption.maxLength=1000;caption.placeholder=file?'附上一句说明（可选）':'想问这些图片什么？';
    const ready=[];
    const stageLocal=button('仅暂存到本机',()=>save(false));
    const canSend=file?filesAllowed():mode()!=='local';
    const submit=button(canSend?'暂存，点 ✓ 后发给服务':'加入待发送区',()=>save(canSend),'primary');
    const error=node('small');submit.disabled=stageLocal.disabled=true;
    content.append(list,caption,error,submit);
    if(canSend)content.append(stageLocal);
    if(files.length===1)content.append(button('添加到聊天',()=>{
      if(ready[0])addMedia(chat.id,ready[0]);
    }));
    content.append(node('small',canSend?'点 ✓ 才上传所选附件。添加到聊天只保存在本机。':
      file?'当前接入只在本机保存文件。发给服务需要支持文件的 Webhook 或自定义接入。':'当前为本机记录，图片不会上传。'));
    async function save(send) {
      if(submit.disabled||current().id!==chat.id)return;
      submit.disabled=stageLocal.disabled=true;
      const parts=ready.map(m=>({...m,localOnly:!send,channel:channel()}));
      const text=caption.value.trim();
      if(text)parts.push({kind:'text',id:uid(),text,channel:channel()});
      if(await stage(chat.id,parts))panel.close();
      else submit.disabled=stageLocal.disabled=false;
    }
    for (const f of files) {
      if(!list.isConnected || !panel.open)return;
      const name=f.name||kindLabel[kind];
      try {
        const data=file?{blob:f.slice(0,f.size,'application/octet-stream'),mime:f.type||'application/octet-stream'}:await photo(f,10);
        const part={...data,name,id:uid(),kind};
        ready.push(part);
        if(file)list.append(attachment(part));
        else {
          const img=node('img');img.alt=name;img.src=URL.createObjectURL(part.blob);
          panel.addEventListener('close',()=>URL.revokeObjectURL(img.src),{once:true});list.append(img);
        }
      }catch(e){
        error.textContent=name+' 无法读取。'+(e.name==='Error'?e.message:'请检查图片内容。');
        content.append(button('重试读取',()=>prepare(files,kind)),button('重新选择',()=>pick(kind)));
        return;
      }
    }
    submit.disabled=stageLocal.disabled=false;
  }
  // A sticker keeps its original image in history. Catalog edits only affect future selections.
  function catalog(chat) {
    const entries=new Map();
    for(const m of chat.messages)if(m.kind==='sticker' && m.blob){
      const id=m.source||m.id;
      if(!entries.has(id))entries.set(id,{id,blob:m.blob,title:m.title||'自定义表情',meaning:m.meaning||''});
    }
    for(const item of chat.stickers||[])entries.set(item.id,item);
    return [...entries.values()].filter(i=>!i.hidden);
  }
  async function editSticker(file,old=null) {
    const chat=current();
    let data=old;
    try {if(file)data=await photo(file,5);}catch{toast('请选择 5 MiB 以内的有效图片');return;}
    if(current().id!==chat.id||!panel.open||!data)return;
    show(old?'编辑表情说明':'添加表情包');
    const img=node('img',undefined,'full');img.src=URL.createObjectURL(data.blob);
    panel.addEventListener('close',()=>URL.revokeObjectURL(img.src),{once:true});
    const title=node('input'),meaning=node('textarea');
    title.value=data.title||'';title.placeholder='表情名称';title.maxLength=40;
    meaning.value=data.meaning||'';meaning.placeholder='表达的含义、适合的场景';meaning.rows=3;meaning.maxLength=240;
    const save=button(old?'保存':'保存并添加',async()=>{
      if(!title.value.trim())return title.focus();
      save.disabled=true;
      const next={...data,id:data.id||uid(),title:title.value.trim(),meaning:meaning.value.trim()};
      try {await change(chat.id,c=>{c.stickers=[...(c.stickers||[]).filter(s=>s.id!==next.id),next];});stickers();}
      catch(e){save.disabled=false;problem(e);}
    },'primary');
    content.append(img,title,meaning,node('small','修改说明不会替换历史表情。'),save,button('取消',stickers));
  }
  function stickers() {
    show('表情包');
    const chat=current(),items=catalog(chat),chosen=new Set();
    const grid=node('div',undefined,'grid stickers'),bar=node('div',undefined,'tool-line');
    let managing=false;
    const manage=button('选择',()=>{managing=!managing;chosen.clear();draw();});
    const edit=button('编辑',()=>editSticker(null,items.find(i=>chosen.has(i.id))));
    const hide=button('下架',async()=>{
      if(!chosen.size || !confirm('下架所选表情？历史消息仍会保留。'))return;
      try{
        await change(chat.id,c=>{c.stickers=[...(c.stickers||[]).filter(m=>!chosen.has(m.id)),
          ...[...chosen].map(id=>({id,hidden:true}))];});
        stickers();
      }catch(e){problem(e);}
    },'danger');
    const label=node('small');
    bar.append(label,edit,hide,manage);
    const info=node('small','点选后先暂存。表情原图留在本机。');
    content.append(bar,grid,button('从图片添加表情包',()=>pick('sticker'),'primary'),info);
    if(filesAllowed()){
      const share=node('label','与当前接入共享本会话表情说明');
      const check=node('input');check.type='checkbox';check.checked=chat.shareStickers===(channel()||mode());
      check.onchange=async()=>{
        try{await change(chat.id,c=>{c.shareStickers=check.checked?(channel()||mode()):null;});}
        catch(e){check.checked=!check.checked;problem(e);}
      };
      share.append(check);content.append(share,node('small','开启后，后续请求可携带最多 60 个素材编号、名称与说明，接入方可按编号回复表情。'));
    }
    function count(){edit.disabled=chosen.size!==1;hide.disabled=!chosen.size;label.textContent=managing?'已选 '+chosen.size+' 项':'我的表情';}
    function draw(){
      manage.hidden=!items.length;manage.textContent=managing?'取消':'选择';edit.hidden=hide.hidden=!managing;
      grid.replaceChildren();count();
      const add=async item=>{
        const m=item.blob?{kind:'sticker',id:uid(),source:item.id,blob:item.blob,title:item.title,meaning:item.meaning}:
          {kind:'sticker',text:item.text,id:uid()};
        if(await stage(chat.id,[{...m,channel:channel()}]))panel.close();
      };
      if(!managing)for(const text of ['🌱','☕','🌷','🥳','🥹','🫶','🐱','🌥️','🌙'])grid.append(button(text,()=>add({text})));
      for(const item of items){
        const tile=button('',()=>{
          if(!managing)return add(item);
          if(chosen.has(item.id))chosen.delete(item.id);else chosen.add(item.id);
          tile.setAttribute('aria-pressed',chosen.has(item.id));count();
        });
        const img=picture(item);img.alt=item.title;
        tile.title=item.meaning;tile.append(img,node('small',item.title));grid.append(tile);
      }
    }
    draw();
  }
  return {attachment,preview,gallery,stickers,catalog,prepare,pick,limits,filesAllowed};
};
