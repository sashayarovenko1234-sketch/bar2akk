// Each story uses the existing recipe IDs for its cover film, menu and gallery.
const Stories=(()=>{
  const list=[
    {
      id:'sunset',title:'Тропический закат',light:'#ff9957',
      notes:'Ямайский ром, ананас и лайм',
      intro:'Ананас и лайм освежают ямайский ром в Nassau Cooler. Дальше — мятный мохито, сливочная пина колада и Jungle Bird с горчинкой кампари.',
      ids:['atlas-appleton-signature-01','mojito-classic','tropical-daiquiri-blend','atlas-appleton-signature-04',
        'atlas-bacardi-carta-blanca-01','mai-tai-atlas','atlas-havana-club-7-10','jungle-bird'],
      glass:{x:924,rx:62,top:143,base:444,fizz:true}
    },
    {
      id:'oak',title:'Дым и дуб',light:'#ef9d45',
      notes:'Торфяной дым, мёд и цедра',
      intro:'Виски с острова Айла даёт торфяной дым, а бурбон раскрывается рядом с инжиром, кофе и лесным орехом.',
      ids:['atlas-laphroaig-10-01','atlas-laphroaig-10-02','atlas-laphroaig-10-03','atlas-jim-beam-bourbon-03',
        'atlas-laphroaig-10-06','jb-boulevardier','atlas-makers-mark-08','atlas-laphroaig-10-08'],
      glass:{x:906,rx:140,top:256,base:423,fizz:false}
    },
    {
      id:'italia',title:'Итальянский вечер',light:'#ff754b',
      notes:'Просекко, биттер и апельсин',
      intro:'Венецианский спритц открывает вечер. Следом идут аперитивы с красным вермутом, а завершает подборку кофе с амаретто.',
      ids:['aperol-spritz','garibaldi','americano-classic','campari-spritz','milano-torino',
        'negroni-sbagliato','negroni-classic','atlas-disaronno-10'],
      glass:{x:952,rx:109,top:128,base:273,fizz:true,bowl:true}
    }
  ];
  const find=id=>list.find(s=>s.id===id);
  const recipes=id=>find(id).ids.map(key=>COCKTAILS.find(c=>c.id===key));
  const folder=()=>document.documentElement.classList.contains('speakeasy-mode')?'room':'terrace';
  const src=id=>'./assets/'+folder()+'/'+id+'.webp';
  function title(s){
    const space=s.title.indexOf(' ');
    return s.title.slice(0,space)+' <em>'+s.title.slice(space+1)+'</em>';
  }
  function links(exclude){
    return list.filter(s=>s!==exclude).map(s=>`
      <a class="story-link" data-story="${s.id}" href="#collection/${s.id}">
        <img data-panorama="${s.id}" src="${src(s.id)}" alt="" loading="lazy" decoding="async">
        <small>№ ${pad(list.indexOf(s)+1)}</small>
        <span>${title(s)}</span>
        ${arrowUp}
      </a>`).join('');
  }
  function cover(s,inside=false){
    const name=recipes(s.id)[0].name.replace(/ \(.+\)$/,'');
    const href=inside?'#cocktail/'+s.ids[0]:'#collection/'+s.id;
    const action=inside?'data-open-cocktail="'+s.ids[0]+'"':'';
    return `<div class="cover-frame story-frame" data-story="${s.id}">
      <a class="story-art" href="${href}" ${action} aria-hidden="true" tabindex="-1" draggable="false">
        <img data-panorama="${s.id}" srcset="${coverSrcset(src(s.id))}" src="${src(s.id)}" alt="" fetchpriority="high" draggable="false">
        <canvas aria-hidden="true"></canvas>
      </a>
      <div class="cover-copy">
        <p class="kicker">Подборка № ${pad(list.indexOf(s)+1)}</p>
        <h1 ${inside?'id="storyTitle" tabindex="-1"':''} class="font-serif-ed">${title(s)}</h1>
        <p class="cover-notes">${s.notes}</p>
        ${inside?'':`<div class="cover-cta">
          <a class="cover-link-main" href="${href}">${s.ids.length} коктейлей ${arrowUp}</a>
          <button type="button" class="watch-recipe" data-watch="${s.ids[0]}" title="Приготовление · ${name}" aria-label="Смотреть приготовление · ${name}">${Pour.icon('play')}</button>
        </div>`}
      </div>
      ${inside?`<a class="story-caption" href="${href}" ${action}>${name} ${arrowUp}</a>`:''}
      <button type="button" class="story-motion" hidden></button>
    </div>`;
  }
  function render(){
    const s=find(state.collectionId);
    const page=nightEl('view-collection');
    const galleryIcon=document.querySelector('[data-gallery="all"] svg').outerHTML;
    page.innerHTML=`
      <header class="story-top">
        <a href="#home"><span aria-hidden="true">←</span> Главная</a>
        <button type="button" data-share-story><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2"/></svg>Поделиться</button>
      </header>
      <div class="story-banner">${cover(s,true)}</div>
      <p class="story-intro">${s.intro}</p>
      <div class="collection-heading">
        <h2 class="story-heading">${s.ids.length} коктейлей</h2>
        <button type="button" data-gallery="collection" class="open-cinema">${galleryIcon} Галерея</button>
      </div>
      <div class="story-recipes">${recipes(s.id).map(recipeCard).join('')}</div>
      <h2 class="story-heading">Другие подборки</h2>
      <nav class="story-links" aria-label="Другие подборки">${links(s)}</nav>`;
    page.querySelector('[data-share-story]').onclick=()=>shareAtlasLink(s.title,'Подборка коктейлей · Liqueur Atlas','#collection/'+s.id);
    nightEl('storyTitle').focus({preventScroll:true});
  }
  window.addEventListener('atlas-ready',()=>{
    document.querySelector('#homeStories nav').innerHTML=links();
  });
  // Only the active, visible panorama owns an animation loop.
  let current=null,stop,paused=false;
  function sync(){
    for(const img of document.querySelectorAll('[data-panorama]:not(.cover-exit img)')){
      const url=src(img.dataset.panorama);
      if(img.getAttribute('src')===url)continue;
      if(img.closest('.story-art'))img.srcset=coverSrcset(url);
      img.src=url;
    }
    const frame=document.querySelector('.view-section.active .story-frame:not(.cover-exit)');
    if(frame===current)return;
    stop?.();
    current=frame;
    stop=frame?illuminate(frame,find(frame.dataset.story).glass):null;
  }
  window.addEventListener('atlas-navigate',sync);
  reducedMotion.addEventListener('change',()=>{current=null;stop?.();stop=null;sync();});

  function illuminate(frame,glass){
    const toggle=frame.querySelector('.story-motion'),canvas=frame.querySelector('canvas');
    const art=canvas.parentElement,img=art.querySelector('img');
    toggle.hidden=true;
    if(reducedMotion.matches)return;
    const ctx=canvas.getContext('2d');
    if(!ctx||!window.IntersectionObserver||!window.ResizeObserver)return;
    // The two exposures share a 1315 × 596 plate. Recreate object-fit:cover,
    // keeping a small transparent canvas over just the chilled glass.
    const {x,rx,top,base,bowl,fizz}=glass;
    const h=base-top;
    function fit(){
      const w=img.clientWidth,height=img.clientHeight;
      if(!w||!height)return;
      const scale=Math.max(w/1315,height/596);
      const crop=parseFloat(getComputedStyle(img).objectPosition)/100;
      const left=(w-1315*scale)*crop+(x-rx)*scale;
      const y=(height-596*scale)/2+top*scale;
      const dpr=Math.min(devicePixelRatio,2);
      canvas.width=Math.ceil(2*rx*scale*dpr);
      canvas.height=Math.ceil(h*scale*dpr);
      Object.assign(canvas.style,{left:left+'px',top:y+'px',width:2*rx*scale+'px',height:h*scale+'px'});
      ctx.setTransform(scale*dpr,0,0,scale*dpr,rx*scale*dpr,0);
      draw();
    }
    const drops=Array.from({length:22},(_,i)=>({
      x:Math.sin(i*12.6+2.7*i)*.93,y:(i*.618)%1,r:1.55+i%5*.58,drift:i%4===0
    }));
    const bubbles=Array.from({length:fizz?38:0},(_,i)=>({
      x:Math.sin(i*1.72)*.80,r:.85+i%4*.4,speed:.16+(i%7)*.035,phase:(i*.382)%1
    }));
    // A spritz bowl narrows to the stem. The other two glasses have straight walls.
    const radiusAt=y=>bowl?rx*Math.sqrt(1-((y-.38)/.70)**2):rx;
    function dot(x,y,r,colour){
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
      ctx.fillStyle=colour;ctx.fill();
    }
    let elapsed=0,request=0,previous=0,visible=false;
    function draw(){
      if(!img.complete||!img.naturalWidth)return;
      ctx.clearRect(-rx,0,2*rx,h);
      for(const b of bubbles){
        const phase=(b.phase+elapsed*b.speed)%1;
        const t=1-(phase*.72+phase*phase*.28);
        const bx=b.x*radiusAt(t)+Math.sin(phase*14+b.phase*45)*2.1;
        const r=b.r*(1.12-.32*t);
        ctx.globalAlpha=Math.min(1,t*10,(1-t)*9)*.85;
        dot(bx,t*h+.6,r+.5,'#69340485');
        dot(bx,t*h,r,'#fff6b977');
        dot(bx-.24*r,t*h-.44*r,.58*r,'#fffdec');
      }
      for(const drop of drops){
        const p=(drop.y+elapsed*(drop.drift ? .079 : .022))%1;
        // A bead grows, breaks free and accelerates down a short wet trail.
        const fall=drop.drift?Math.max(0,(p-.58)/.42)**2:0;
        const t=drop.y*.69+.04+fall*.25;
        const dx=drop.x*radiusAt(t),dy=t*h;
        const r=drop.r*(.75+.48*p);
        ctx.globalAlpha=Math.min(1,p*6,(1-p)*9)*.79;
        if(fall){
          ctx.beginPath();
          ctx.moveTo(dx,dy);ctx.lineTo(drop.x*radiusAt(t-fall*.25),dy-fall*h*.25);
          ctx.lineWidth=r*.76;ctx.strokeStyle='#fff9d64d';ctx.stroke();
        }
        dot(dx,dy+r*.26,r,'#4e220468');
        dot(dx,dy,r*.95,'#ffecb348');
        dot(dx-.27*r,dy-.42*r,r*.37,'#fffef1');
        dot(dx+.24*r,dy+.59*r,r*.31,'#ffdc99de');
      }
      ctx.globalAlpha=1;
    }
    function tick(now){
      request=requestAnimationFrame(tick);
      if(now-previous<40)return;
      elapsed+=Math.min(now-previous,80)/1000;
      previous=now;
      draw();
    }
    function refresh(){
      const running=visible&&!paused&&!document.hidden&&!document.body.classList.contains('cocktail-modal-open')&&!document.querySelector('dialog[open]');
      frame.classList.toggle('illuminated',running);
      if(running&&!request){
        previous=performance.now();
        request=requestAnimationFrame(tick);
      }
      if(!running&&request){cancelAnimationFrame(request);request=0;}
    }
    function controls(){
      const label=paused?'Включить анимацию обложки':'Остановить анимацию обложки';
      toggle.title=label;
      toggle.setAttribute('aria-label',label);
      toggle.innerHTML=paused?Pour.icon('play'):'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><rect x="3" y="2" width="3" height="12" rx="1"/><rect x="10" y="2" width="3" height="12" rx="1"/></svg>';
      toggle.hidden=false;
      refresh();
    }
    toggle.onclick=()=>{paused=!paused;controls();};
    controls();
    const resize=new ResizeObserver(fit);
    resize.observe(img);
    img.addEventListener('load',fit);
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();});
    observer.observe(art);
    const layers=new MutationObserver(refresh);
    layers.observe(document.body,{attributes:true,attributeFilter:['class']});
    document.querySelectorAll('dialog').forEach(el=>layers.observe(el,{attributes:true,attributeFilter:['open']}));
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      visible=false;refresh();
      observer.disconnect();resize.disconnect();layers.disconnect();
      img.removeEventListener('load',fit);
      document.removeEventListener('visibilitychange',refresh);
      toggle.onclick=null;
      canvas.width=0;
    };
  }
  return {list,find,recipes,render,sync,cover};
})();
