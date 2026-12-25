// The same recipes power the home selection, menu and bartender view.
const coverRecipes = [
  {id:'atlas-kahlua-03', title:'Café Tonic', notes:'Эспрессо и цедра апельсина', light:'#e98938'},
  {id:'atlas-midori-04', title:'Melon Tonic', notes:'Дыня и свежий лайм', light:'#9ec953'},
  {id:'negroni-classic', title:'Negroni', notes:'Можжевельник, горечавка и апельсин', light:'#e1502e'},
  {id:'margarita', title:'Margarita', notes:'Текила, лайм и морская соль', light:'#e6c46c'}
];
const coverItems = [...coverRecipes,...spotlight.map(([id,type,notes,light,hue])=>({id,type,notes,light,hue}))];
const houseNotes=new Map(coverRecipes.map(r=>[r.id,r.notes]));
function tasteLine(c) {
  return houseNotes.get(c.id) || c.flavor;
}

function recipeLight(c) {
  const special=coverRecipes.find(r=>r.id===c.id);
  if(special)return special.light;
  const mix=c.ingredients.map(i=>i.name).join(' ').toLowerCase();
  if(/клюкв|малин|гранат|вишн|гибискус|смородин|cassis/.test(mix))return '#e94568';
  if(/campari|кампари|грейпфрут/.test(mix))return '#fe7753';
  if(/midori|огур|мят|базилик/.test(mix))return '#8ccf73';
  if(/кофе|колд-брю|эспрессо|kahlúa|шоколад/.test(mix))return '#b97848';
  if(/ананас|маракуй|манго/.test(mix))return '#f1b020';
  const col=getCocktailLiquidColors(c);
  return col.c1||col.layers?.[2]||'#e4b46a';
}

function drawCover(index,direction) {
  const item=coverItems[index], box=nightEl('showcase'), slide=nightEl('coverSlide');
  const drink=item.type ? getLiqueur(item.id) : null;
  const recipe=drink ? null : COCKTAILS.find(c=>c.id===item.id);
  const title=drink ? drink.shortName : item.title;
  const action=drink ? 'data-open-detail' : 'data-open-cocktail';
  const link='#'+(drink?'liqueur':'cocktail')+'/'+item.id;
  const facts=drink
    ? item.type+' · '+knownNumber(drink.general.abv,'%')
    : '≈ '+knownNumber(recipe.abv,'%')+' <i></i> '+prepTime(recipe).replace('≈ ','');
  const image=drink ? drink.bottleImg : './assets/room/'+item.id+'.webp';
  const prev=slide.querySelector('.cover-frame');
  const motion=!reducedMotion.matches && !!slide.animate;
  // Retire outgoing slides even if another swipe interrupts the first transition.
  box.querySelectorAll('.cover-exit').forEach(el=>el.remove());
  if(prev && motion) {
    prev.inert=true;
    prev.setAttribute('aria-hidden','true');
    prev.classList.add('cover-exit');
    box.append(prev);
    const out=prev.animate([{opacity:1},{opacity:0,transform:'translateX('+(-direction*25)+'px)'}],
      {duration:255,fill:'forwards',easing:'ease-out'});
    out.onfinish=out.oncancel=()=>prev.remove();
  }
  box.dataset.kind=drink?'bottle':'cocktail';
  box.style.setProperty('--shift',(item.hue||0)+'deg');
  box.style.setProperty('--cover-ink',item.light);
  document.documentElement.style.setProperty('--featured',item.light);
  const size=title.length>12?7.2:title.length>10?8.7:10.1;
  slide.innerHTML=`
    <div class="cover-frame ${drink?'cover-bottle':'cover-cocktail'}">
      <a class="cover-art" href="${link}" ${action}="${item.id}" aria-hidden="true" tabindex="-1" draggable="false">
        <img src="${image}" alt="" fetchpriority="high" draggable="false">
      </a>
      <div class="cover-copy">
        <p class="kicker">${drink?'Выбор атласа':'Коктейль вечера'}</p>
        <h1 class="font-serif-ed" style="--size:${size}vw">${title}</h1>
        <p class="cover-notes">${item.notes}</p>
        <p class="cover-facts">${facts}</p>
        <div class="cover-cta"><a class="cover-link-main" href="${link}" ${action}="${item.id}">${drink?'О напитке':'<b class="recipe-link-text"><span>Открыть </span>рецепт</b>'} ${arrowUp}</a>
        ${recipe?`<button type="button" class="watch-recipe" data-watch="${recipe.id}" aria-label="Смотреть приготовление · ${title}">${Pour.icon('play')}</button>`:''}</div>
        ${drink?`<button class="cover-more" data-recipes="${item.id}">Коктейли</button>`:''}
      </div>
      ${recipe?favoriteRecipeButton(recipe):`<button type="button" class="save-drink" data-save-drink="${item.id}" aria-label="Избранное · ${title}" aria-pressed="${savedDrinks.has(item.id)}">${heart}</button>`}
    </div>`;
  nightEl('slideCount').innerHTML=pad(index+1)+'<i style="--position:'+((index+1)*100/coverItems.length)+'%"></i>'+pad(coverItems.length);
  if(motion) {
    const easing='cubic-bezier(.18,.8,.25,1)';
    slide.querySelector('.cover-art img').animate([
      {opacity:0,transform:'translateX('+direction*36+'px) scale(1.055)'},{opacity:1,transform:'none'}
    ],{duration:540,easing});
    slide.querySelectorAll('.cover-copy>*').forEach((el,i)=>el.animate([
      {opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}
    ],{duration:380,delay:i*36,easing,fill:'backwards'}));
  }
}

function formatBottleDetails(l) {
  const body=nightEl('detailContent');
  for(const block of body.querySelectorAll(':scope > div.card-ed:not(.drink-hero)')) {
    const heading=block.querySelector('h2');
    if(!heading)continue;
    const title=heading.textContent;
    const section=document.createElement('details');
    section.className='profile-fold';
    const summary=document.createElement('summary');
    summary.textContent=title;
    section.append(summary);
    block.replaceWith(section);
    if(heading.parentElement===block)heading.remove();
    else heading.parentElement.remove();
    section.append(block);
  }
  const axesButtons=nightEl('tastePlot');
  const update=()=>{
    const svg=axesButtons.querySelector('svg');
    if(!svg || svg.parentNode.querySelector('.profile-axis'))return;
    const part=document.createElement('div');
    part.className='profile-axis';
    part.innerHTML='<div></div><output aria-live="polite"></output>';
    const other=nightEl('profileCompare').value;
    const pair=other?[l,getLiqueur(other)]:[l];
    function pick(i) {
      const axesList=part.querySelectorAll('button');
      axesList.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      part.querySelector('output').textContent=pair.map(x=>x.shortName+'  '+knownNumber(valuesFor(x)[i])+' / 10').join('   ·   ');
      svg.querySelectorAll('text').forEach((el,j)=>el.classList.toggle('is-axis',j===i));
    }
    axes.forEach((name,i)=>{
      const b=document.createElement('button');
      b.type='button'; b.textContent=name; b.onclick=()=>pick(i);
      part.firstElementChild.append(b);
      const label=svg.querySelectorAll('text')[i];
      if(label)label.onclick=()=>pick(i);
    });
    svg.after(part); pick(0);
  };
  // bindProfile redraws the plot before the bubbled change event reaches its parent.
  nightEl('tasteProfile').addEventListener('change', update);
  queueMicrotask(update);
}

let recipeFlight;
function stopRecipeTransition() {
  if(!recipeFlight)return;
  recipeFlight.cancel();
  recipeFlight=null;
}
function animateRecipeOpen(origin,modal) {
  stopRecipeTransition();
  if(reducedMotion.matches)return;
  const lead=modal.querySelector('.recipe-lead');
  lead?.animate?.([{opacity:0,transform:'translateY(17px)'},{opacity:1,transform:'none'}],
    {duration:420,delay:140,easing:'cubic-bezier(.15,.83,.3,1)',fill:'backwards'});
  const photo=modal.querySelector('.photo-frame');
  photo?.animate?.([{opacity:.55,clipPath:'inset(5% 7% 9% round 28px)'},{opacity:1,clipPath:'inset(0 round 0px)'}],
    {duration:540,easing:'cubic-bezier(.16,.88,.25,1)'});
  if(!origin || !origin.animate)return;
  const source=origin.closest('.cover-frame')?.querySelector('.cover-art img') || origin.querySelector('img');
  const target=modal.querySelector('.recipe-photo img');
  if(!source || !target || !source.complete || !source.naturalWidth)return;
  const from=source.getBoundingClientRect(),to=target.getBoundingClientRect();
  if(!from.width || !from.height || !to.width || !to.height)return;
  const wide=origin.closest('.cover-cocktail');
  const cx=wide ? (from.width<from.height*1.5 ? .77 : .69) : .5;
  const x=from.left+from.width*cx-to.left-to.width/2;
  const y=from.top+from.height/2-to.top-to.height/2;
  const scale=Math.min(from.width/to.width,from.height/to.height)*(wide ? .58 : 1);
  const ghost=(wide?target:source).cloneNode();
  ghost.className='flying-glass';
  Object.assign(ghost.style,{left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'});
  document.body.append(ghost);
  target.style.opacity='0';
  const flight=ghost.animate([
    {transform:`translate(${x}px,${y}px) scale(${scale})`,opacity:wide ? .2:1,borderRadius:wide?'50%':'16px'},
    {transform:'none',borderRadius:'0px'}
  ],{duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});
  recipeFlight=flight;
  flight.onfinish=flight.oncancel=()=>{
    ghost.remove();target.style.opacity='';
    if(recipeFlight===flight)recipeFlight=null;
  };
  modal.firstElementChild.onscroll=stopRecipeTransition;
}

function shadeCocktail(hex) {
  return '#'+hex.slice(1).match(/../g).map(channel=>
    Math.round(parseInt(channel,16)*.45).toString(16).padStart(2,'0')).join('');
}

// Bar mode is driven by measured amounts, independent of the order of taps.
// Ice, herbs and other unmeasured items count toward completion, never toward ml.
function bindLivePour(body,c,servings) {
  const box=body.querySelector('#livePour');
  const svg=box.querySelector('svg');
  const buttons=[...body.querySelectorAll('[data-bt-ing]')];
  const weights=c.ingredients.map(ing=>{
    const a=parseAmount(ing.amount);
    return a.unit==='мл'?(a.val||a.min||0):0;
  });
  const total=weights.reduce((a,b)=>a+b,0);
  const isRange=c.ingredients.some(ing=>parseAmount(ing.amount).type==='range');
  const depth=Number(svg.dataset.depth);
  const stream=svg.querySelector('.pour-stream');
  const surface=Pour.live(box,c);
  let previous=0;
  function refresh(adding) {
    const checked=buttons.map(b=>b.getAttribute('aria-pressed')==='true');
    const count=checked.filter(Boolean).length;
    const ml=weights.reduce((sum,w,i)=>checked[i]?sum+w:sum,0);
    const level=total?ml/total:count/buttons.length;
    const offset=level?(1-level)*depth:depth+6;
    const complete=count===buttons.length;
    box.classList.toggle('has-volume',level>0);
    box.classList.toggle('complete',complete);
    svg.style.setProperty('--drop',offset+'px');
    if(adding && level>previous && !reducedMotion.matches && stream.animate) {
      stream.getAnimations?.().forEach(a=>a.cancel());
      stream.animate([{transform:'scaleY(0)',opacity:0},{transform:'scaleY(1)',opacity:.85,offset:.24},
        {transform:'scaleY(1)',opacity:.85,offset:.66},{transform:'scaleY(1)',opacity:0}],
        {duration:540,easing:'ease-in-out'});
    }
    surface(level,checked,complete,adding);
    previous=level;
    box.querySelector('#btMeasure').textContent=total ?
      (isRange?'≈ ':'')+knownNumber(Math.round(ml*servings*10)/10)+' / '+knownNumber(Math.round(total*servings*10)/10)+' мл'
      : count+' из '+buttons.length;
    box.querySelector('#btProgress').textContent=complete ?
      (/^нет|^без украшения/i.test(c.garnish)?'Все ингредиенты добавлены':'Украшение · '+c.garnish) :
      'Добавлено '+count+' из '+buttons.length;
  }
  refresh(false);
  return refresh;
}
