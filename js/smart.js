// Recommendations stay in this browser. The catalog and the saved IDs are the only inputs.
const SmartBar=(()=>{
  const filters={mood:'',budget:null,shelf:false,personal:true,limit:6};
  const records=new WeakMap();
  const choices=[
    ['fresh','Свежесть','Лайм и лёд','atlas-midori-04'],
    ['party','Вечеринка','Фрукты и ягоды','atlas-aperol-03'],
    ['cozy','Уютный вечер','Кофе и десерт','atlas-jameson-02'],
    ['late','После ужина','Пряности и горечь','negroni-classic']
  ];
  function record(c) {
    if(records.has(c))return records.get(c);
    const notes=normalizeText([c.name,c.flavor,...c.ingredients.map(i=>i.name)].join(' '));
    const {flavorTag:flavor,method}=c;
    const hot=/горячий|горячая|термостойк|айриш-бокал/.test(notes+' '+c.glass.toLowerCase());
    const modes={
      fresh:!hot&&flavor!=='creamy'&&(flavor==='citrus'||/мята|огур|тоник|содов|лайм/.test(notes)),
      party:!hot&&(flavor==='fruity'||/просекко|игристое|ананас|маракуй|ягод|малин|spritz|кола/.test(notes)),
      cozy:hot||flavor==='creamy'||/кофе|колд-брю|эспрессо|сливки|какао|шоколад|baileys|frangelico/.test(notes),
      late:!hot&&(['herbal','bitter'].includes(flavor)||method==='Stir'||/ангостура|вермут|негрони|j[aä]germeister/.test(notes))
    };
    const meta={modes,keys:new Set(c.ingredients.map(i=>Pantry.describe(i).key)),
      cost:calcCocktailCostAndVolume(c,1).perGlassCost};
    records.set(c,meta);
    return meta;
  }
  function favorites() {
    const recipes=[...COCKTAILS,...ARCHIVE_COCKTAILS].filter(c=>isCocktailFav(c.id));
    const bottles=LIQUEURS.filter(l=>savedDrinks.has(l.id));
    return {recipes,bottles,any:Boolean(recipes.length||bottles.length)};
  }
  function similarity(c,saved) {
    let score=0,reason='';
    const {keys}=record(c);
    for(const l of saved.bottles){
      if(c.mainLiqueur===l.id||keys.has(l.id)){
        score=12;
        reason='В избранном · '+l.shortName;
        break;
      }
    }
    for(const fav of saved.recipes) {
      if(fav.id===c.id)continue;
      let common=0;
      for(const key of record(fav).keys)if(keys.has(key)&&key!=='basic')common++;
      let weight=(c.mainLiqueur===fav.mainLiqueur?6:0)+(c.flavorTag===fav.flavorTag?5:0)+common*2;
      if(!weight)continue;
      if(fav.method===c.method)weight+=2;
      if(fav.strengthTag===c.strengthTag)weight++;
      if(weight>score){score=weight;reason='Похоже на '+fav.name;}
    }
    return {score,reason};
  }
  // Prefer one result per base on the first pass, without hiding other matches.
  function diversify(list) {
    const used=new Set(),first=[],rest=[];
    for(const row of list){
      const base=row.c.mainLiqueur;
      if(used.has(base))rest.push(row);
      else {used.add(base);first.push(row);}
    }
    return [...first,...rest];
  }
  function rank(f,saved=favorites()) {
    const personal=f.personal&&saved.any;
    const list=[];
    for(const base of COCKTAILS) {
      if(f.mood&&!record(base).modes[f.mood])continue;
      let c=base;
      if(f.shelf){
        c=Pantry.fillMissing(base);
        if(!Pantry.evaluate(c).canMakeNow)continue;
      }
      const meta=record(c);
      if(f.budget!==null&&(c.costUnverified||meta.cost>f.budget))continue;
      const match=personal?similarity(c,saved):{score:0,reason:''};
      const ready=f.shelf||(!state.myBar.demo&&Pantry.evaluate(c).canMakeNow);
      let score=match.score*5+(ready?7:0)+(c.difficulty==='Лёгкая'?1:0);
      if(personal&&isCocktailFav(c.id))score-=100;
      if(!personal&&houseNotes.has(c.id))score+=3;
      const reason=c.swaps?'С заменой · '+c.changes.map(ch=>ch.name).join(', '):
        (match.reason|| (ready?'Всё есть в баре':''));
      list.push({c,score,reason,personal:!!match.reason&&!isCocktailFav(c.id)});
    }
    list.sort((a,b)=>b.score-a.score);
    // Keep relevant picks above unrelated drinks even when they share the same base.
    if(personal)return [...diversify(list.filter(r=>r.personal)),...diversify(list.filter(r=>!r.personal))];
    return diversify(list);
  }

  function home() {
    const box=nightEl('homePicks'),saved=favorites();
    if(saved.any) {
      const picks=rank({personal:true,budget:null},saved).filter(row=>row.personal).slice(0,2);
      if(picks.length){
        box.innerHTML='<div class="smart-row"><h2 class="font-serif-ed">В вашем вкусе</h2><button data-nav="smart">Подбор '+arrowUp+'</button></div>'+
          recipeRows(picks.map(r=>({...r.c,flavor:r.reason})));
        return;
      }
    }
    // Stop at the first available recipe without scanning the entire menu on startup.
    const day=Math.floor(Date.now()/86400000)%COCKTAILS.length;
    const ready=!state.myBar.demo&&COCKTAILS.slice(day).concat(COCKTAILS.slice(0,day)).find(c=>Pantry.evaluate(c).canMakeNow);
    box.innerHTML='<h2 class="font-serif-ed">'+(ready?'Из вашего бара':'Попробуйте ещё')+'</h2>'+recipeRows([ready||COCKTAILS[day]]);
  }
  function results() {
    const saved=favorites(),list=rank(filters,saved);
    const panel=nightEl('view-smart');
    panel.querySelectorAll('[data-mood]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mood===filters.mood)));
    panel.querySelectorAll('[data-cap]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.cap===filters.budget)));
    nightEl('smartShelf').setAttribute('aria-pressed',String(filters.shelf));
    nightEl('smartPersonal').setAttribute('aria-pressed',String(filters.personal&&saved.any));
    nightEl('smartPersonal').disabled=!saved.any;
    nightEl('smartHint').textContent=!saved.any?'Для личной подборки отмечайте любимое сердечком.':
      filters.personal?'Сначала показываем коктейли, похожие на ваши любимые.':'';
    const barNote=nightEl('smartBarNote');
    barNote.hidden=!filters.shelf;
    barNote.innerHTML=(state.myBar.demo?'Сейчас выбран пример бара. ':'Учитываем доступные замены. ')+'<button data-nav="mybar">Изменить запасы ↗</button>';
    nightEl('smartCount').textContent='Подходит · '+list.length;
    nightEl('smartReset').hidden=!(filters.shelf||filters.mood||filters.budget!==null||!filters.personal);
    nightEl('smartGrid').innerHTML=list.slice(0,filters.limit).map(({c,reason})=>recipeCard(c,reason)).join('')||
      `<div class="smart-empty"><h3>Совпадений нет</h3><p>${filters.budget!==null?'Попробуйте увеличить сумму за бокал.':filters.shelf?'Добавьте ингредиенты в «Мой бар» или снимите ограничение.':'Выберите другое настроение.'}</p><button data-smart-reset>Показать все рецепты</button></div>`;
    const more=nightEl('smartMore');
    more.hidden=filters.limit>=list.length;
    more.textContent='Ещё '+Math.min(6,Math.max(0,list.length-filters.limit));
  }
  function refresh() {filters.limit=6;results();}
  function init() {
    const panel=nightEl('view-smart'),field=nightEl('smartBudget');
    nightEl('moods').innerHTML=choices.map(([key,title,desc,id])=>
      `<button type="button" class="mood" data-mood="${key}" aria-pressed="false">
        <img loading="lazy" decoding="async" src="./assets/cocktails/${id}.webp" alt="">
        <span>${title}</span><small>${desc}</small>
      </button>`).join('');
    panel.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.mood)filters.mood=filters.mood===b.dataset.mood?'':b.dataset.mood;
      else if(b.dataset.cap)filters.budget=filters.budget===+b.dataset.cap?null:+b.dataset.cap;
      else if(b.id==='smartShelf')filters.shelf=!filters.shelf;
      else if(b.id==='smartPersonal')filters.personal=!filters.personal;
      else if('smartReset' in b.dataset)Object.assign(filters,{budget:null,mood:'',shelf:false,personal:true});
      else if(b.id==='smartMore'){
        const count=filters.limit;
        filters.limit+=6;results();
        nightEl('smartGrid').children[count]?.querySelector('a')?.focus({preventScroll:true});
        return;
      } else return;
      field.value=filters.budget??'';
      refresh();
    });
    field.addEventListener('input',()=>{
      field.value=field.value.replace(/\D/g,'').slice(0,6);
      filters.budget=field.value===''?null:Number(field.value);
      refresh();
    });
    field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();field.blur();nightEl('smartCount').scrollIntoView({block:'start'});}});
  }
  function onFavorites() {
    home();
    if(state.view==='smart'&&!currentModalCocktailId)results();
  }
  function useShelf() {filters.shelf=true;filters.limit=6;}
  return {init,results,home,rank,record,onFavorites,useShelf};
})();

window.addEventListener('atlas-ready',SmartBar.init);
// Variations are scoped to one open recipe. Share links carry only validated catalog keys.
let displayedRecipe=null;
function swapPanel(c,servings) {
  const base=c.original||c;
  const {indices,missing}=Pantry.evaluate(c,servings);
  const items=[],unavailable=[];
  base.ingredients.forEach((ing,index)=>{
    const absent=indices.includes(index),options=Pantry.choicesFor(c,index,servings);
    if(!options.length){
      if(absent)unavailable.push(ing.name.split(' (')[0]);
      return;
    }
    const selected=c.swaps?.[index];
    const status=selected?(absent?'Замены нет в баре':'Замена есть в баре'):(absent?'Не хватает':'Есть в баре');
    items.push(`<label class="swap-field">
      <span>${ing.name} <small>${status}</small></span>
      <select data-swap="${index}" aria-label="Замена · ${ing.name}">
        <option value="">По рецепту</option>
        ${options.map(o=>`<option value="${o.key}" ${selected===o.key?'selected':''}>${o.name}${o.available?' · есть в баре':''}</option>`).join('')}
      </select>
    </label>`);
  });
  const ready=Pantry.fillMissing(c,servings);
  const auto=Pantry.evaluate(ready,servings).missing.length<missing.length;
  const stats=x=>knownNumber(calcCocktailCostAndVolume(x,1).perGlassCost,' ₽')+' · '+knownNumber(x.abv,'%');
  return `<details class="recipe-fold swap-panel" data-panel="swaps">
    <summary>Замены <small>${c.changes?'Изменено · '+c.changes.length:missing.length?'Не хватает · '+missing.length:'Всё есть'}</small></summary>
    <div class="swap-body">
      <p class="swap-cost" role="status">За бокал ≈ ${c.changes?'<s>'+stats(base)+'</s> → ':''}<strong>${stats(c)}</strong></p>
      ${state.myBar.demo?'<p>Наличие указано для примера бара.</p>':''}
      ${auto?'<button type="button" class="swap-auto">Подставить из моего бара</button>':''}
      ${items.join('')}
      ${unavailable.length?'<p>Без подходящей замены · '+unavailable.join(', ')+'</p>':''}
      ${c.changes?'<button type="button" class="swap-reset">Вернуть исходный рецепт</button>':''}
      <p>Объём сохраняется. Крепость указана до разбавления. Вкус может измениться.</p>
      ${c.changes?'<p>В избранное попадает оригинал. Ссылка сохраняет замены.</p>':''}
    </div>
  </details>`;
}
function bindSwaps(c,servings,step) {
  displayedRecipe=c;
  const root=nightEl('cocktailModalBody');
  function change(next,index) {
    renderCocktailModalContent(next,servings,step);
    const target=index===undefined?root.querySelector('.swap-panel summary'):root.querySelector('[data-swap="'+index+'"]');
    target?.focus({preventScroll:true});
    try{history.replaceState(history.state,'',Pantry.route(next));}catch{}
  }
  root.querySelectorAll('[data-swap]').forEach(select=>{
    select.onchange=()=>change(Pantry.variant(c,{...c.swaps,[select.dataset.swap]:select.value}),select.dataset.swap);
  });
  const auto=root.querySelector('.swap-auto');
  if(auto)auto.onclick=()=>change(Pantry.fillMissing(c,servings));
  const reset=root.querySelector('.swap-reset');
  if(reset)reset.onclick=()=>change(c.original);
}
function changesLine(c) {
  if(!c.changes)return '';
  return '<p class="change-line">Вариант · '+c.changes.map(ch=>ch.old.split(' (')[0]+' → '+ch.name).join(' · ')+'</p>';
}
