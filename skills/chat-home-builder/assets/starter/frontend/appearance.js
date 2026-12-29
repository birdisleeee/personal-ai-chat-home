'use strict';
// Crop from the original on each edit. Only a confirmed change replaces the preview.
window.chatAppearance=function({node,button,field,action,content,panel,toast,change,preferences,savePreferences,uid}) {
  function effective(chat) {
    return {...preferences().theme,...chat.custom};
  }
  function customize(chat,global,host=content,saved=()=>{}) {
    const finish=()=>{saved();if(host.isConnected)panel.close();};
    const custom=global?preferences().theme||{}:effective(chat);
    const fields=node('div',undefined,'fields');
    const drafts=new Map(),crops=new Map();
    host.append(node('small',global?'作为所有聊天的基础样式。各聊天的单独设置优先。':'仅影响当前会话。点图片可重新调整范围。'),fields);
    let editing=false;
    function picture(key,label,round) {
      const container=node('div',undefined,'image-field');
      const input=field(container,label,'','file');
      input.accept='image/png,image/jpeg,image/webp';
      const preview=node('canvas'),adjust=button(round?'调整头像':'调整背景',()=>open(source));
      const original=round?custom[key]?.blob:custom[key];
      let source=custom.sources?.[key] || original;
      const remove=button('移除',()=>{
        source=null;drafts.set(key,null);crops.set(key,null);input.value='';refresh(null);
      });
      preview.className=round?'crop-thumb round':'crop-thumb';
      preview.onclick=()=>open(source);
      const tools=node('div',undefined,'tool-line');tools.append(preview,adjust,remove);
      container.append(tools);fields.append(container);
      async function refresh(blob) {
        tools.hidden=!blob;
        if(!blob)return;
        try {
          const bitmap=await createImageBitmap(blob);
          preview.width=128;preview.height=round?128:172;
          preview.getContext('2d').drawImage(bitmap,0,0,preview.width,preview.height);bitmap.close();
        }catch{toast('图片已失效，请重新选择');}
      }
      refresh(original);
      input.onchange=()=>{const file=input.files[0];input.value='';if(file)open(file);};
      async function open(file){
        if(!file||editing)return;
        if(!/^image\/(jpeg|webp|png)$/.test(file.type)||file.size>8388608)return toast('请选择 8 MiB 内的 PNG、JPEG 或 WebP');
        editing=true;
        try {
          const result=await crop(file,round,key=== 'self'?'调整我的头像':round?'调整对方头像':'调整背景');
          if(result){source=file.slice(0,file.size,file.type);drafts.set(key,source);crops.set(key,result);refresh(result);}
        }catch{toast('图片无法处理，请更换图片。');}
        finally{editing=false;}
      }
    }
    if(!global){picture('self','我的头像',true);picture('peer','对方头像',true);}
    picture('wallpaper',global?'统一聊天壁纸':'选择本机壁纸',false);
    const clear=field(fields,'移除壁纸',false,'checkbox');
    const mine=field(fields,'我的气泡',custom.mine||'#747474','color');
    const other=field(fields,'对方气泡',custom.other||'#ffffff','color');
    const bg=field(fields,'聊天背景',custom.bg||'#f2f2f0','color');
    const size=field(fields,'字号（12–26）',custom.size||13,'number');
    const radius=field(fields,'圆角（0–32）',custom.radius??16,'number');
    const opacity=field(fields,'气泡不透明度（35–100）',custom.opacity??100,'range');
    opacity.min=35;opacity.max=100;opacity.value=custom.opacity??100;
    const blur=field(fields,'气泡磨砂程度',custom.blur??0,'range');
    blur.min=0;blur.max=24;blur.value=custom.blur??0;
    const controls={mine,other,bg,size,radius,opacity,blur};
    const initial=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value]));
    const apply=action(global?'保存统一外观':'应用外观',async()=>{
      if(editing)return;
      const next={...(global?preferences().theme:chat.custom)};
      for(const [key,el] of Object.entries(controls)){
        if(!global && el.value===initial[key] && !(key in next))continue;
        next[key]=el.type==='color'?el.value:+el.value;
      }
      if('size' in next)next.size=Math.min(26,Math.max(12,next.size));
      if('radius' in next)next.radius=Math.min(32,Math.max(0,next.radius));
      if(clear.checked){crops.set('wallpaper',null);drafts.set('wallpaper',null);}
      next.sources={...next.sources,...Object.fromEntries(drafts)};
      for(const [key,blob] of crops)next[key]=key==='wallpaper'?blob:blob?{blob,id:uid()}:null;
      if(global)await savePreferences({theme:next});
      else await change(chat.id,c=>{c.custom=next;});
      finish();
    },'primary');
    host.append(apply,action(global?'恢复统一外观默认':'恢复默认外观',async()=>{
      if(global)await savePreferences({theme:{}});
      else await change(chat.id,c=>{delete c.custom;});
      finish();
    }));
  }
  async function crop(file,round,title) {
    const bitmap=await createImageBitmap(file);
    if(!panel.open || bitmap.width*bitmap.height>64000000){bitmap.close();throw new Error('image');}
    const box=node('dialog',undefined,'crop-dialog');
    const canvas=node('canvas',undefined,round?'round':'');
    const stage=document.getElementById('stage');
    const ratio=round?1:Math.max(.35,Math.min(3,stage.clientWidth/stage.clientHeight||.6));
    const side=round?512:1600;
    const w=canvas.width=Math.round(side*Math.min(1,ratio)), h=canvas.height=Math.round(side/Math.max(1,ratio));
    const ctx=canvas.getContext('2d'),zoom=node('input');
    zoom.type='range';zoom.min=1;zoom.max=5;zoom.step=.01;zoom.value=1;zoom.setAttribute('aria-label','缩放');
    const base=Math.max(w/bitmap.width,h/bitmap.height);
    let x=0,y=0;
    const clamp=(v,l)=>Math.max(-l,Math.min(l,v));
    function draw(){
      const width=bitmap.width*base*zoom.value,height=bitmap.height*base*zoom.value;
      x=clamp(x,(width-w)/2);y=clamp(y,(height-h)/2);
      ctx.clearRect(0,0,w,h);ctx.drawImage(bitmap,(w-width)/2+x,(h-height)/2+y,width,height);
    }
    const points=new Map();
    function distance(){
      const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;
    }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});};
    canvas.onpointermove=e=>{
      const prev=points.get(e.pointerId);if(!prev)return;
      const before=distance(),rect=canvas.getBoundingClientRect();
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(before>2)zoom.value=+zoom.value*distance()/before;
      else {x+=(e.clientX-prev.x)*w/rect.width;y+=(e.clientY-prev.y)*h/rect.height;}
      draw();
    };
    canvas.onlostpointercapture=e=>points.delete(e.pointerId);
    zoom.oninput=draw;draw();
    return new Promise(resolve=>{
      const actions=node('div',undefined,'tool-line');
      let result=null;
      actions.append(button('取消',()=>box.close()),button('居中',()=>{x=y=0;zoom.value=1;draw();}),
        button('使用裁剪',()=>canvas.toBlob(blob=>{
          if(box.open){result=blob;box.close();}
        },round?'image/png':'image/webp',.94),'primary'));
      box.append(node('strong',title),canvas,node('small','拖动调整位置，双指或滑杆缩放'),zoom,actions);
      panel.append(box);
      box.onclose=()=>{bitmap.close();box.remove();resolve(result);};
      box.showModal();
    });
  }
  return {customize,effective};
};
