// Load large optional libraries only when a screen actually uses them.
const atlasScripts=new Map();
function loadAtlasLibrary(file) {
  if(!['chart-4.4.1.min.js','gsap-3.13.0.min.js'].includes(file))return Promise.reject(new Error('Unknown library'));
  if(!atlasScripts.has(file))atlasScripts.set(file,new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='./js/vendor/'+file;
    script.onload=resolve;
    script.onerror=()=>{atlasScripts.delete(file);script.remove();reject(new Error(file));};
    document.head.appendChild(script);
  }));
  return atlasScripts.get(file);
}
function afterPaint(fn) {
  requestAnimationFrame(()=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:1500}):setTimeout(fn,0));
}
function frameSearch(fn) {
  let frame;
  return function(...args) {
    if(frame)cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{frame=null;fn.apply(this,args);});
  };
}

// Safari owns vertical scrolling, zoom and screen-edge gestures. Only commit
// a horizontal gesture after the finger has clearly chosen an axis.
function onSwipe(el,action) {
  if(!el)return;
  let start,blockUntil=0;
  function reset(){
    if(!start)return;
    el.style.removeProperty('--drag-x');
    el.classList.remove('dragging');
    start=null;
  }
  el.addEventListener('pointerdown',e=>{
    reset();
    if(e.isPrimary===false||e.button!==0||e.clientX<22||e.clientX>innerWidth-22)return;
    if(e.target.closest('button:not(.recipe-photo),input,select,textarea,summary,[contenteditable],.pour-screen,canvas,.overflow-x-auto,video'))return;
    if(e.pointerType==='mouse'&&!e.target.closest('.recipe-photo,#showcase,.winelab-stage,#atlasGallery'))return;
    blockUntil=0;
    start={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,target:e.target};
  });
  el.addEventListener('pointermove',e=>{
    if(!start||e.pointerId!==start.id)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(!start.locked){
      if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
      if(Math.abs(dx)<Math.abs(dy)*1.5){reset();return;}
      start.locked=true;
      el.setPointerCapture?.(start.id);
      el.classList.add('dragging');
    }
    if(!reducedMotion.matches)el.style.setProperty('--drag-x',Math.max(-45,Math.min(45,dx*.32))+'px');
  });
  el.addEventListener('pointerup',e=>{
    if(!start||e.pointerId!==start.id)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y,ms=e.timeStamp-start.time;
    const {target,locked}=start;
    reset();
    if(!locked)return;
    blockUntil=performance.now()+380;
    const far=Math.abs(dx)>=Math.min(78,innerWidth*.16),flick=Math.abs(dx)>32&&Math.abs(dx)>ms*.45;
    if((far||flick)&&Math.abs(dx)>Math.abs(dy)*1.45)action(dx<0?1:-1,target);
  });
  el.addEventListener('pointercancel',reset);
  el.addEventListener('dragstart',e=>{if(start)e.preventDefault();});
  el.addEventListener('click',e=>{
    if(e.detail&&performance.now()<blockUntil){
      e.preventDefault();e.stopImmediatePropagation();blockUntil=0;
    }
  },true);
}

function recipeSequence(id) {
  // The grid renders 24 at a time. Page through the full search, as in the gallery.
  if(state.view==='cocktails'){
    const matches=Gallery.selection(id);
    if(matches)return matches;
  }
  const view=document.querySelector('.view-section.active'),seq=new Map();
  view?.querySelectorAll('[data-open-cocktail]').forEach(node=>{
    if(node.closest('[hidden],.hidden,details:not([open])'))return;
    const key=node.dataset.openCocktail;
    if(!seq.has(key))seq.set(key,{id:key,swap:node.dataset.swapCode||''});
  });
  if(seq.has(id))return [...seq.values()];
  return ARCHIVE_COCKTAILS.some(c=>c.id===id)?ARCHIVE_COCKTAILS:COCKTAILS;
}
function moveRecipe(direction) {
  const items=recipeSequence(currentModalCocktailId);
  if(items.length<2)return;
  const i=items.findIndex(c=>c.id===currentModalCocktailId);
  const next=items[(i+direction+items.length)%items.length];
  openCocktailModal(next.id,{replace:true,swap:next.swap});
}
function recipePager(c) {
  if(recipeSequence(c.id).length<2)return '';
  return [-1,1].map(dir=>`<button type="button" class="photo-arrow" data-recipe-dir="${dir}" aria-label="${dir<0?'Предыдущий':'Следующий'} коктейль"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('');
}
function bindRecipeGestures() {
  const body=nightEl('cocktailModalBody');
  onSwipe(body,(direction,target)=>{
    if(target.closest('.recipe-photo'))moveRecipe(direction);
    else if(direction<0)closeCocktailModal();
  });
  body.addEventListener('click',e=>{
    const button=e.target.closest('[data-recipe-dir]');
    if(button)moveRecipe(Number(button.dataset.recipeDir));
  });
  body.addEventListener('keydown',e=>{
    if(!e.target.closest('.photo-frame')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    moveRecipe(e.key==='ArrowRight'?1:-1);
    body.querySelector('.recipe-photo')?.focus({preventScroll:true});
  });
}
