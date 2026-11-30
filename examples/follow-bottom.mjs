// 浏览器局部示例：box 为滚动容器，content 为内部内容容器。
// env 参数只用于隔离检查；正常集成时省略。
export function createFollowBottom(box, content, env = globalThis) {
  if (!env.ResizeObserver || !env.requestAnimationFrame || !env.cancelAnimationFrame) {
    throw new Error('required browser APIs unavailable');
  }
  const nearBottom = () => box.scrollHeight - box.clientHeight - box.scrollTop < 48;
  let following = nearBottom();
  let previousTop = box.scrollTop;
  let pointerY;
  let frame;
  let disposed = false;

  const schedule = () => {
    if (disposed || !following || frame !== undefined) return;
    frame = env.requestAnimationFrame(() => {
      frame = undefined;
      if (disposed || !following) return;
      box.scrollTop = Math.max(0, box.scrollHeight - box.clientHeight);
      previousTop = box.scrollTop;
    });
  };
  const onScroll = () => {
    if (box.scrollTop < previousTop - 1) following = false;
    else if (nearBottom()) following = true;
    previousTop = box.scrollTop;
  };
  const onWheel = event => { if (event.deltaY < 0) following = false; };
  const onPointerDown = event => { pointerY = event.clientY; };
  const onPointerMove = event => {
    if (pointerY !== undefined && event.clientY > pointerY + 2) following = false;
    if (pointerY !== undefined) pointerY = event.clientY;
  };
  const onPointerEnd = () => { pointerY = undefined; };
  const onKey = event => {
    if (['ArrowUp', 'PageUp', 'Home'].includes(event.key)) following = false;
  };
  const listeners = [
    ['scroll', onScroll], ['wheel', onWheel], ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove], ['pointerup', onPointerEnd],
    ['pointercancel', onPointerEnd], ['keydown', onKey]
  ];
  for (const [type, handler] of listeners) box.addEventListener(type, handler, { passive: true });
  const observer = new env.ResizeObserver(schedule);
  observer.observe(content);
  return {
    resume() { if (!disposed) { following = true; schedule(); } },
    disconnect() {
      disposed = true;
      observer.disconnect();
      if (frame !== undefined) env.cancelAnimationFrame(frame);
      for (const [type, handler] of listeners) box.removeEventListener(type, handler);
    }
  };
}
