'use strict';
// One active press owns one stream. Late grants belong to that press only.
window.installVoice = function({target, store, toast, busy}) {
  const $ = id=>document.getElementById(id);
  const talk=$('talk'), layer=$('voice-layer'), action=$('voice-action');
  const available=!!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  $('record').hidden=!available;
  let press=null;
  const time=ms=>'0'+Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
  function choose(state,zone) {
    if (state.zone===zone) return;
    state.zone=zone;
    layer.dataset.zone=zone;
    action.textContent=zone==='cancel'?'松手取消':zone==='text'?'松手编辑':'松手暂存';
  }
  function hit(state,e) {
    const rect=$('voice-tray').getBoundingClientRect();
    const dx=e.clientX-rect.left, dy=e.clientY-rect.top;
    // Keep a neutral corridor over the original press, including at narrow widths.
    if (Math.hypot(e.clientX-state.x,e.clientY-state.y)<24) return 'voice';
    if (dy<rect.height*.54 || Math.abs(e.clientX-state.x)>rect.width*.24) {
      if (dx<rect.width*.43) return 'cancel';
      if (dx>rect.width*.57) return 'text';
    }
    return 'voice';
  }
  function stopTracks(s) { s.stream?.getTracks().forEach(t=>t.stop()); }
  function reset(s) {
    if (press!==s) return;
    press=null;
    layer.hidden=true;
    talk.setAttribute('aria-pressed','false');
    clearInterval(s.timer);
    cancelAnimationFrame(s.frame);
    if (s.context) s.context.close().catch(()=>{});
    if (s.pointer!=null && talk.hasPointerCapture(s.pointer)) talk.releasePointerCapture(s.pointer);
    stopTracks(s);
    busy(false);
  }
  function cancel(s=press) {
    if (!s || press!==s) return;
    s.discard=true;
    if (s.recorder?.state==='recording') s.recorder.stop();
    reset(s);
  }
  function finish(s,zone) {
    if (s!==press || s.ending) return;
    if (zone==='cancel' || !s.start) return cancel(s);
    s.duration=Math.min(60000,Math.round(performance.now()-s.start));
    if (s.duration<800) { cancel(s); toast('录音太短，请按住至少 0.8 秒'); return; }
    s.ending=true;
    s.zone=zone;
    clearInterval(s.timer);
    if (s.recorder.state==='recording') s.recorder.stop();
    stopTracks(s);
  }
  function meter(s) {
    // Draw measured samples only. A timer is enough without Web Audio.
    s.peaks=[];
    const canvas=$('voice-meter');
    try {
      const ctx=s.context=new AudioContext();
      const input=ctx.createMediaStreamSource(s.stream), analyser=ctx.createAnalyser();
      analyser.fftSize=1024;
      input.connect(analyser);
      const data=new Uint8Array(analyser.fftSize), pen=canvas.getContext('2d');
      canvas.hidden=false;
      function draw(){
        if (s!==press) return;
        analyser.getByteTimeDomainData(data);
        pen.clearRect(0,0,400,96);
        pen.strokeStyle='#fff';pen.lineWidth=6;pen.lineCap='round';
        let volume=0;
        pen.beginPath();
        for(let i=0;i<32;i++){
          let peak=0;
          for(let j=i*32;j<(i+1)*32;j++) peak=Math.max(peak,Math.abs(data[j]-128));
          const h=Math.min(43,peak*1.7);
          volume=Math.max(volume,h);
          pen.moveTo(14+i*12,48-h);pen.lineTo(14+i*12,48+h+.1);
        }
        pen.stroke();
        if (!s.sample || performance.now()-s.sample>=65) {
          s.sample=performance.now();s.peaks.push(Math.round(volume/3));
        }
        s.frame=requestAnimationFrame(draw);
      }
      draw();
    } catch { canvas.hidden=true; }
  }
  async function begin(e,key) {
    if (press || !available || talk.hidden || document.hidden) return;
    const chat=target();
    if (!chat) return;
    const s=press={chat,pointer:e.pointerId,key,x:e.clientX,y:e.clientY,chunks:[]};
    if (s.pointer!=null) {
      try {talk.setPointerCapture(s.pointer);} catch { /* window listeners still track the release */ }
    }
    $('toast').hidden=true;
    busy(true);
    layer.hidden=false;
    $('voice-meter').hidden=true;
    talk.setAttribute('aria-pressed','true');
    $('voice-time').textContent='00:00';
    $('voice-tip').textContent='正在打开麦克风…';
    choose(s,'voice');
    try {
      s.stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if (s!==press || document.hidden || target()!==chat) {stopTracks(s);cancel(s);return;}
      const recorder=s.recorder=new MediaRecorder(s.stream);
      recorder.ondataavailable=e=>{if (!s.discard && e.data?.size) s.chunks.push(e.data);};
      recorder.onerror=()=>{if (s===press) {cancel(s);toast('录音中断，请重试');}};
      recorder.onstop=async()=>{
        if (s.discard || s!==press) return;
        if (!s.ending) {cancel(s);toast('录音中断，请重试');return;}
        const blob=new Blob(s.chunks,{type:recorder.mimeType || s.chunks[0]?.type || ''});
        reset(s);
        if (!blob.size || blob.size>8388608) return toast('录音为空或超过 8 MiB，请重新录制');
        await store(chat,blob,s.duration,s.zone==='text',s.peaks);
      };
      recorder.start();
      s.start=performance.now();
      $('voice-tip').textContent=key?'← 取消　↓ 语音　→ 转文字　Esc 退出':'向左滑动取消 · 向右滑动转文字';
      meter(s);
      s.timer=setInterval(()=>{
        const elapsed=performance.now()-s.start;
        $('voice-time').textContent=time(Math.min(60000,elapsed));
        if (elapsed>=60000) finish(s,s.zone);
      },100);
    } catch (err) {
      if (s!==press) return;
      cancel(s);
      toast(err.name==='NotAllowedError'?'请允许使用麦克风后再试':'无法录音，请检查麦克风和浏览器');
    }
  }
  talk.oncontextmenu=e=>e.preventDefault();
  talk.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    e.preventDefault();begin(e);
  };
  const same=e=>press && !press.ending && press.pointer===e.pointerId;
  window.addEventListener('pointermove',e=>{if(same(e))choose(press,hit(press,e));},true);
  window.addEventListener('pointerup',e=>{if(same(e))finish(press,hit(press,e));},true);
  for (const event of ['pointercancel','lostpointercapture'])
    window.addEventListener(event,e=>{if(same(e))cancel();},true);
  talk.onkeydown=e=>{
    if (!['Enter',' '].includes(e.key)) return;
    e.preventDefault();
    if(!e.repeat) begin(e,e.key);
  };
  window.addEventListener('keydown',e=>{
    if (!press) return;
    if (e.key==='Escape') {e.preventDefault();cancel();return;}
    if(e.key==='Tab') {cancel();return;}
    const zone={ArrowLeft:'cancel',ArrowRight:'text',ArrowDown:'voice',ArrowUp:'voice'}[e.key];
    if (zone) {e.preventDefault();choose(press,zone);}
  },true);
  window.addEventListener('keyup',e=>{
    if(press && press.key===e.key) {e.preventDefault();finish(press,press.zone);}
  },true);
  window.addEventListener('blur',()=>cancel());
  window.addEventListener('pagehide',()=>cancel());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  return ()=>cancel();
};
