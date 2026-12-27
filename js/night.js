const nightEl = id => document.getElementById(id);
const normalizeText = s => s.toLowerCase().replaceAll('ё', 'е').trim();
// Search labels independently from pantry matching, which needs the original spelling.
const searchKey = value => normalizeText(value).normalize('NFD')
  .replace(/[\u0300-\u0308]/g,'').normalize('NFC').replace(/[’'ʼ]/g,'')
  .replace(/[-‑–]/g,' ').replace(/\s+/g,' ').trim();
const bottleTerms = l => [l.name,l.shortName,l.aliases,l.general.type,
  l.category==='whiskey'?'виски':ATLAS_CATEGORIES[l.category]];
const drinkWords = l => searchKey([...bottleTerms(l),l.general.country,l.taste.aroma,
  l.taste.mainProfile,l.taste.aftertaste].join(' '));
// Short category names also occur inside unrelated words like «аромат» and «ориджинал».
function matchesWords(text,q) {
  if(q==='ром')return /(?:^|[^а-я])ром(?:а|ом|е|ов)?(?:$|[^а-я])/.test(text);
  if(q==='джин')return /(?:^|[^а-я])джин(?:а|ом|е)?(?:$|[^а-я])/.test(text);
  return text.includes(q);
}
const recipeIndex = new WeakMap();
function recipeWords(c) {
  if (!recipeIndex.has(c)) {
    const labels = c.liqueurs.flatMap(id => {
      const drink = LIQUEURS.find(item => item.id === id);
      return drink ? bottleTerms(drink) : [];
    });
    recipeIndex.set(c,searchKey([c.name,c.flavor,...c.ingredients.map(i=>i.name),...labels].join(' ')));
  }
  return recipeIndex.get(c);
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function paintCatalog(list) {
  const q = searchKey(nightEl('drinkSearch').value);
  const mode = nightEl('drinkOrder').value;
  const items = list.filter(l => matchesWords(drinkWords(l),q) &&
    (mode !== 'saved' || savedDrinks.has(l.id)) && (mode !== 'bar' || state.myBar.liqueurs.includes(l.id)));
  if (mode === 'az') items.sort((a,b) => a.name.localeCompare(b.name));
  if (['light','strong'].includes(mode)) items.sort((a,b) =>
    (mode === 'light' ? 1 : -1) * (a.general.abv - b.general.abv));
  nightEl('catalogGrid').innerHTML = items.map(buildLiqueurCard).join('') ||
    '<p>Нет совпадений. Измените категорию или параметры поиска.</p>';
}

function recipeRows(items) {
  return items.map(c => `<button class="night-recipe" data-open-cocktail="${c.id}">
    <img loading="lazy" src="${c.img}" alt=""><span>${c.name}<small>${c.flavor}</small></span>›</button>`).join('');
}

function discover() {
  const box = nightEl('matches');
  const q = searchKey(nightEl('discover').value);
  box.hidden = !q;
  box.scrollTop = 0;
  if (!q) { box.replaceChildren(); return; }
  const drinks = LIQUEURS.filter(l => matchesWords(drinkWords(l),q));
  const recipes = COCKTAILS.filter(c => matchesWords(recipeWords(c),q));
  box.innerHTML = `<p role="status">Напитки · ${drinks.length}　 Рецепты · ${recipes.length}</p>
    ${drinks.map(l=>`<button class="night-recipe" data-open-detail="${l.id}"><img loading="lazy" src="${l.bottleImg || l.img}" alt=""><span>${l.name}</span>›</button>`).join('')}
    ${recipeRows(recipes)}`;
}

let selectedBottle;
function refreshShelf(owned) {
  nightEl('homeShelf').innerHTML = `<span>Мой бар　›</span><div>${owned.slice(0,6).map(l =>
    `<img loading="lazy" decoding="async" alt="" src="${l.bottleImg || l.img}">`).join('') || 'Добавить напитки'}</div>`;
  SmartBar.home();
  renderStock(owned.find(l=>l.id === selectedBottle));
}

function renderStock(l) {
  const panel = nightEl('stock');
  panel.hidden = !l;
  if (!l) { panel.replaceChildren(); selectedBottle = null; return; }
  selectedBottle = l.id;
  const ml = state.myBar.stock?.[l.id];
  const known = Number.isFinite(ml);
  const recipes = COCKTAILS.filter(c => c.mainLiqueur === l.id);
  const ready = recipes.filter(c => evaluateCocktailForBar(c).canMakeNow);
  panel.innerHTML = `<button class="stock-profile" data-open-detail="${l.id}"><img src="${l.bottleImg || l.img}" alt="">${l.shortName} ›</button>
    <form><label>Осталось, мл <input type="number" inputmode="numeric" min="1" max="10000" placeholder="Не задано" value="${known ? ml : ''}"></label>
    <button class="gold">Сохранить</button></form>
    ${known ? `<meter value="${ml}" max="${Math.max(1000,ml)}"></meter><p>${ml} мл · по 50 мл × ${Math.floor(ml/50)}</p>` : ''}
    <p>Подходит по составу · ${ready.length} из ${recipes.length}</p>
    <small>Остаток учитывается для одной порции, когда в рецепте указана конкретная бутылка. Обновляйте его вручную.</small>
    ${recipeRows(ready.slice(0,3))}
    <button class="stock-link" data-open-detail="${l.id}">Все рецепты и обзор ›</button>
    <button class="stock-link" data-bar-liq="${l.id}">Убрать с полки</button>`;
  panel.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const field = panel.querySelector('input');
    state.myBar.stock ||= {};
    if (field.value) state.myBar.stock[l.id] = field.valueAsNumber;
    else delete state.myBar.stock[l.id];
    saveMyBarState();
    renderMyBar();
    showToast('Остаток обновлён');
  };
}

window.addEventListener('atlas-ready', () => {
  nightEl('discover').addEventListener('input', frameSearch(discover));
  nightEl('drinkSearch').addEventListener('input', frameSearch(renderHomeAndCatalog));
  nightEl('drinkOrder').addEventListener('change', renderHomeAndCatalog);
  discover();
});

document.addEventListener('click', event => {
  const shelf = event.target.closest('[data-stock]');
  if (shelf) {
    Cabinet.select(shelf.dataset.stock);
  }
  const detailAdd = event.target.closest('#detailToggleMyBarBtn');
  const add = event.target.closest('[data-bar-liq]');
  const addingId = detailAdd ? state.detailId : add?.dataset.barLiq;
  if (addingId && !state.myBar.liqueurs.includes(addingId) && !reducedMotion.matches) {
    flyBottle(addingId, detailAdd || add);
  }
  if (add && !state.myBar.liqueurs.includes(add.dataset.barLiq)) {
    const id = add.dataset.barLiq;
    requestAnimationFrame(() => {
      const bottle = document.querySelector('[data-stock="'+id+'"]');
      if (!bottle) return;
      Cabinet.select(id);
      if (!reducedMotion.matches) bottle.animate([{opacity:0,transform:'translateY(-28px)'},{opacity:1,transform:'none'}],450);
      showToast(getLiqueur(id).shortName + ' · на полке');
    });
  }
}, true);

window.addEventListener('atlas-navigate', ({detail}) => {
  if (reducedMotion.matches || switchingDrink || pageTurn) return;
  const section = nightEl('view-'+detail.view);
  section?.animate([{opacity:.12,transform:'translateY(14px) scale(.992)'},{opacity:1,transform:'none'}],
    {duration:390,easing:'cubic-bezier(.2,.8,.2,1)'});
  if (detail.view === 'detail') {
    section.querySelector('.winelab-bottle-img')?.animate([
      {transform:'translateY(24px) scale(.69)',opacity:.12},
      {transform:'scale(1.055)',opacity:1,offset:.7},
      {transform:'none',opacity:1}
    ],{duration:640,easing:'cubic-bezier(.18,.7,.25,1)'});
  }
});

let switchingDrink = false;
let pageTurn;
function transitionTo(view){
  if(view===state.view||switchingDrink||!document.startViewTransition||reducedMotion.matches)return false;
  const order=['home','catalog','detail','cocktails','collection','smart','mybar','compare','prices','guide','guest'];
  const root=document.documentElement;
  pageTurn?.skipTransition();
  root.dataset.turn=order.indexOf(view)<order.indexOf(state.view)?'back':'next';
  const turn=document.startViewTransition(()=>navigateTo(view));
  pageTurn=turn;
  turn.finished.finally(()=>{
    if(pageTurn===turn){pageTurn=null;delete root.dataset.turn;}
  });
  return true;
}
function openDrink(button) {
  const img = button.querySelector('img') || button.closest('.cover-bottle')?.querySelector('img');
  const open = () => navigateTo('detail', button.dataset.openDetail);
  if (!img?.naturalWidth || !document.startViewTransition || reducedMotion.matches || switchingDrink) {
    open();
    return;
  }
  switchingDrink = true;
  document.documentElement.dataset.zoom = 'bottle';
  img.style.viewTransitionName = 'bottle';
  let target;
  const transition = document.startViewTransition(async () => {
    img.style.viewTransitionName = '';
    open();
    target = document.querySelector('.winelab-bottle-img');
    if (target) {
      target.style.viewTransitionName = 'bottle';
      // The detail art is already in cache. Let its intrinsic width settle before capture.
      if (target.decode) await target.decode().catch(()=>{});
    }
  });
  transition.finished.finally(() => {
    img.style.viewTransitionName = '';
    if (target) target.style.viewTransitionName = '';
    delete document.documentElement.dataset.zoom;
    switchingDrink = false;
  });
}

// Original cutouts include a 37px transparent margin on an 820px plate.
// Align the reflected base with the glass edge on both generations of photos.
document.addEventListener('load',event=>{
  const img=event.target;
  if(img instanceof HTMLImageElement && img.matches('.atlas-bottle-tile img,.winelab-bottle-img,.cover-bottle img')){
    img.parentElement.classList.toggle('padded-bottle',img.naturalHeight===820);
  }
},true);

function flyBottle(id, source) {
  const drink = getLiqueur(id);
  const from = source.getBoundingClientRect();
  const to = nightEl('quickMyBarTopBtn').getBoundingClientRect();
  const img = new Image();
  img.alt = '';
  img.src = drink.bottleImg || drink.img;
  img.className = 'flying-bottle';
  document.body.append(img);
  const position = (r, scale) => `translate(${r.x+r.width/2}px,${r.y+r.height/2}px) scale(${scale})`;
  const flight = img.animate([
    {transform:position(from,.4),opacity:0},
    {transform:position(from,1),opacity:1,offset:.24},
    {transform:position(to,.24),opacity:.7}
  ],{duration:650,easing:'cubic-bezier(.36,.1,.35,1)'});
  flight.onfinish = flight.oncancel = () => img.remove();
}

const favoriteKey = 'atlas_drinks_saved_v1';
let savedDrinks = new Set();
try { savedDrinks = new Set(JSON.parse(localStorage.getItem(favoriteKey) || '[]')); } catch {}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-save-drink]');
  if (!button) return;
  const id = button.dataset.saveDrink;
  if (savedDrinks.has(id)) savedDrinks.delete(id);
  else savedDrinks.add(id);
  document.querySelectorAll('[data-save-drink="'+id+'"]').forEach(el =>
    el.setAttribute('aria-pressed',String(savedDrinks.has(id))));
  if (nightEl('drinkOrder').value === 'saved') renderHomeAndCatalog();
  SmartBar.onFavorites();
  try { localStorage.setItem(favoriteKey,JSON.stringify([...savedDrinks])); }
  catch { showToast('Избранное доступно только до перезагрузки'); }
});
nightEl('allDrinks').onclick = () => {
  state.catalogCategory = 'all';
  nightEl('drinkSearch').value = nightEl('drinkOrder').value = '';
  navigateTo('catalog');
};
