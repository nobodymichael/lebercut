/* NØBODY MONO — przesuwanie okna od dowolnego miejsca jego treści.
 * W dół od góry przewijanej treści; ruch poziomy i wielodotyk pozostają natywne.
 */
(() => {
  'use strict';
  const initialized = new WeakSet();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = () => matchMedia('(pointer:coarse)').matches;
  const interactive = 'input,textarea,select,[contenteditable=true],[role=slider],canvas,.board-svg';
  function atTop(target, dialog) {
    for(let n=target; n && dialog.contains(n); n=n.parentElement) {
      const style=getComputedStyle(n);
      if(/auto|scroll|overlay/.test(style.overflowY) && n.scrollHeight>n.clientHeight+1 && n.scrollTop>1) return false;
      if(n===dialog) break;
    }
    return true;
  }
  function install(dialog) {
    if(initialized.has(dialog)||dialog.id==='optimizing')return;
    initialized.add(dialog);
    const chart=dialog.id==='results';
    let button;
    if(!chart) {
      dialog.dataset.nbModal='';
      button=document.createElement('button');
      button.type='button';button.className='nb-modal-dismiss';
      button.setAttribute('aria-label','Zamknij okno');
      dialog.prepend(button);
      button.addEventListener('click',()=>{if(dialog.open)dialog.close()});
    }
    let gesture=null, timer=0, motion=null, backdrop=false;
    function reset(){
      gesture=null;clearTimeout(timer);timer=0;
      if(motion){motion.cancel();motion=null;}
      dialog.removeAttribute('data-nb-dragging');
      dialog.style.removeProperty('transform');
    }
    function finish(close){
      const g=gesture;gesture=null;
      if(!g?.active)return;
      if(reduce.matches){reset();if(close&&dialog.open)dialog.close();return;}
      if(motion)motion.cancel();
      const from=g.dy;
      const to=close?Math.max(dialog.offsetHeight+32,from):0;
      motion=dialog.animate([{transform:'translateY('+from+'px)'},{transform:'translateY('+to+'px)'}],{duration:close?200:180,easing:'ease-out',fill:'forwards'});
      timer=setTimeout(()=>{if(close&&dialog.open)dialog.close();reset()},close?200:180);
    }
    dialog.addEventListener('touchstart',e=>{
      if(!dialog.open||!mobile()||timer)return;
      if(e.touches.length!==1){finish(false);gesture=null;return;}
      const target=e.target instanceof Element?e.target:e.target.parentElement;
      if(!target||target.closest(interactive)||!atTop(target,dialog))return;
      const t=e.touches[0];
      gesture={id:t.identifier,x:t.clientX,y:t.clientY,t:performance.now(),dy:0,active:false};
    },{passive:true,capture:true});
    dialog.addEventListener('touchmove',e=>{
      const g=gesture;if(!g)return;
      if(e.touches.length!==1){finish(false);gesture=null;return;}
      const t=Array.from(e.touches).find(t=>t.identifier===g.id);if(!t)return;
      const dx=t.clientX-g.x,dy=t.clientY-g.y;
      if(!g.active){
        if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
        if(dy<=0||Math.abs(dx)>dy*.85||!e.cancelable){gesture=null;return;}
        g.active=true;dialog.dataset.nbDragging='';
      }
      if(e.cancelable)e.preventDefault();
      g.dy=Math.max(0,dy);
      dialog.style.transform='translateY('+g.dy+'px)';
    },{passive:false,capture:true});
    dialog.addEventListener('touchend',e=>{
      const g=gesture;if(!g||!Array.from(e.changedTouches).some(t=>t.identifier===g.id))return;
      if(g.active&&e.cancelable)e.preventDefault();
      finish(g.active&&(g.dy>=80||(g.dy>=40&&g.dy/Math.max(1,performance.now()-g.t)>.55)));
    },{passive:false,capture:true});
    dialog.addEventListener('touchcancel',()=>finish(false),{passive:true,capture:true});
    const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
    {
      dialog.addEventListener('pointerdown',e=>{backdrop=e.pointerType==='mouse'&&outside(e)});
      dialog.addEventListener('click',e=>{if(backdrop&&outside(e)&&dialog.open)dialog.close();backdrop=false});
    }
    dialog.addEventListener('close',()=>{reset();backdrop=false});
  }
  function scan(){document.querySelectorAll('dialog').forEach(install)}
  scan();
  new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('dialog')||n.querySelector('dialog')))))scan()}).observe(document.body,{childList:true,subtree:true});
})();
