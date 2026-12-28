'use strict';
// Context actions never submit a message. Long presses suppress the following tap.
window.bubbleControls=function({node,button,stage,toast,resource}) {
  const menu=node('div',undefined,'bubble-actions');
  menu.hidden=true;
  menu.setAttribute('role','group');
  menu.setAttribute('aria-label','消息操作');
  document.body.append(menu);
  let anchor;
  function close() {
    menu.hidden=true;menu.replaceChildren();anchor=null;
  }
  function open(el,actions) {
    if (!el.isConnected) return;
    close();
    anchor=el;
    for(const {icon,label,run} of actions) {
      const item=button(label,()=>{close();run();});
      const glyph=node('span',icon);
      glyph.setAttribute('aria-hidden','true');
      item.prepend(glyph);
      menu.append(item);
    }
    menu.hidden=false;
    const r=el.getBoundingClientRect(), w=menu.offsetWidth,h=menu.offsetHeight;
    const x=r.left+(r.width-w)/2, y=r.top-h-10;
    menu.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+'px';
    menu.style.top=Math.max(8,Math.min(y<8?r.bottom+10:y,innerHeight-h-8))+'px';
  }
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close();},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && anchor){anchor.focus({preventScroll:true});close();}});
  stage.addEventListener('scroll',close,{passive:true});
  window.addEventListener('resize',close);
  window.addEventListener('blur',close);
  function attach(el,actions) {
    let timer,x,y,held=false;
    const stop=()=>clearTimeout(timer);
    const show=()=>{stop();held=true;open(el,actions);};
    el.setAttribute('aria-description','长按或按 Shift + F10 打开消息操作');
    if (el.tabIndex<0) el.tabIndex=0;
    el.oncontextmenu=e=>{e.preventDefault();show();};
    el.addEventListener('keydown',e=>{
      if ((e.shiftKey && e.key==='F10') || e.key==='ContextMenu') {
        e.preventDefault();show();menu.firstElementChild?.focus();
      }
    });
    el.addEventListener('pointerdown',e=>{
      stop();held=false;
      if(!e.isPrimary || e.button!==0 || e.target.closest('.voice-ops,.voice-close'))return;
      x=e.clientX;y=e.clientY;timer=setTimeout(show,500);
    });
    el.addEventListener('pointermove',e=>{if (Math.hypot(e.clientX-x,e.clientY-y)>9)stop();});
    for(const type of ['pointerup','pointercancel','pointerleave']) el.addEventListener(type,stop);
    el.addEventListener('click',e=>{
      if(held && e.detail){e.preventDefault();e.stopImmediatePropagation();held=false;}
    },true);
  }
  function player(m) {
    const audio=node('audio'),bar=node('div',undefined,'voice-bar');
    audio.preload='metadata';audio.src=resource(m);audio.hidden=true;
    const play=button('▶',toggle,'voice-play'),wave=node('div',undefined,'voice-wave');
    const time=node('span','','voice-length');
    const secs=()=>m.duration/1000 || (Number.isFinite(audio.duration)?audio.duration:0);
    play.setAttribute('aria-label','播放语音');
    const seek=node('input',undefined,'voice-seek');
    seek.type='range';seek.max=1000;seek.value=0;
    seek.setAttribute('aria-label','语音进度');
    const peaks=m.peaks || [];
    for(let i=0;i<32;i++) {
      const peak=peaks[Math.floor(i*peaks.length/32)] || 0;
      const line=node('i');
      line.style.height=(peaks.length?Math.min(17,3+peak):7)+'px';
      wave.append(line);
    }
    wave.append(seek);
    function progress() {
      const duration=secs(),at=audio.ended?0:audio.currentTime;
      const fraction=duration?Math.min(1,at/duration):0;
      time.textContent=duration?Math.max(1,Math.round(duration-at))+'″':'—';
      seek.value=String(Math.round(fraction*1000));
      seek.setAttribute('aria-valuetext',Math.floor(at)+' 秒');
      wave.style.setProperty('--progress',fraction*100+'%');
      for(let i=0;i<32;i++)wave.children[i].classList.toggle('played',i<32*fraction);
    }
    function state() {
      play.textContent=audio.paused?'▶':'Ⅱ';
      play.setAttribute('aria-label',audio.paused?'播放语音':'暂停语音');
      progress();
    }
    function toggle() {
      if (!audio.paused) return audio.pause();
      audio.play().catch(()=>{if(bar.isConnected)toast('无法播放，请检查音频格式。');});
    }
    for (const event of ['play','pause','ended','loadedmetadata','durationchange']) audio.addEventListener(event,state);
    audio.ontimeupdate=progress;
    seek.oninput=()=>{if(secs())audio.currentTime=secs()*Number(seek.value)/1000;progress();};
    bar.onclick=e=>{if(!e.target.closest('button,input'))toggle();};
    bar.append(play,wave,time,audio);progress();
    return bar;
  }
  return {attach,close,player};
};
