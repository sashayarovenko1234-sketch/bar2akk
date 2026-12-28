// ==================== LIQUEUR & SPIRITS ATLAS — CORE APP (js/app.js) ====================
let LIQUEURS = [];
let COCKTAILS = [];
let ARCHIVE_COCKTAILS = [];

// Keep the catalog URL for small lists and the gallery strip. Cards and
// full-size views use separate files with exactly the same recipe ID.
const recipePhoto=c=>c.img.replace('/cocktails/','/hd/');
function cardPhoto(c) {
  const medium=c.img.replace('/cocktails/','/cards/');
  // Lazy images can use their rendered width. Older browsers get an
  // estimate based on the single-column layout and the desktop grid.
  return `src="${medium}" srcset="${medium} 704w, ${recipePhoto(c)} 1254w" sizes="auto, (max-width: 600px) 60vw, 260px"`;
}

// A previously cached preview can still be useful on an interrupted download.
function recoverPhoto(img) {
  if(img.srcset && img.srcset.includes('/assets/hd/')){
    img.removeAttribute('srcset');
  }else if(img.src.includes('/assets/hd/')){
    img.src=img.src.replace('/assets/hd/','/assets/cards/');
  }else if(img.src.includes('/assets/cards/')){
    img.src=img.src.replace('/assets/cards/','/assets/cocktails/');
  }
}
document.addEventListener('error',event=>{
  if(event.target instanceof HTMLImageElement)recoverPhoto(event.target);
},true);

const ATLAS_CATEGORIES = {
  liqueur: 'Ликёры', tequila: 'Текила', vodka: 'Водка', whiskey: 'Виски и бурбон',
  gin: 'Джин', rum: 'Ром', aperitif: 'Вермут и биттер', brandy: 'Коньяк и бренди'
};
const knownNumber = (value, suffix = '') =>
  Number.isFinite(value) ? value.toLocaleString('ru-RU') + suffix : '—';
const bottlePrice = (value, prefix = '') => Number.isFinite(value) ? prefix + knownNumber(value, ' ₽') : 'Цена не проверена';
const nutrition = (l,key,unit='') => (l.general[key+'Qualifier'] || '') + knownNumber(l.general[key],unit);
const per700 = l => Math.round(l.general.priceNum * 700 / l.general.priceMl);
const volumeLabel = l => knownNumber(l.general.priceMl / 1000, ' л');
const priceCaveat = l => l.id === 'molinari-sambuca' ? ' · 40%' : '';
const comparePrice = l => '≈' + knownNumber(per700(l), ' ₽') + priceCaveat(l);
const profileScore = value => Number.isFinite(value) ? value.toFixed(2).replace('.', ',') : '—';
const formatCount = (count, label) => label + ' (' + count + ')';
const newDrink = drink => drink.edition === 9;
const newRecipes = new Set();
function collectionPath(view) {
  if (view === 'collection') return 'collection/' + state.collectionId;
  const recent = view === 'catalog' && state.catalogCategory === 'new' ||
    view === 'cocktails' && document.getElementById('fLiqueur').value === 'new';
  return view + (recent ? '/new' : '');
}
function syncCollectionPath(view) {
  if (state.view !== view || isApplyingHash || !['#'+view, '#'+view+'/new'].includes(location.hash)) return;
  const hash = '#' + collectionPath(view);
  if (hash !== location.hash) history.replaceState(history.state, '', hash);
}
function buildCatalogControls() {
  const catOptions = Object.entries(ATLAS_CATEGORIES).map(([id, title]) =>
    [id, title, LIQUEURS.filter(l => l.category === id)]);
  const create = (attr, css) => {
    const rows = [['all', 'Все', LIQUEURS], ...catOptions];
    if (attr === 'cat-filter') rows.splice(1,0,['new','Новинки',LIQUEURS.filter(newDrink)]);
    return rows.filter(([id, , entries]) => id === 'all' || entries.length).map(([id, label, entries]) => {
      const count = entries.length;
      const color = id === 'all' ? 'bg-[#1A1816] text-white' : 'bg-[#F2ECE1] text-[#524C46]';
      return `<button type="button" data-${attr}="${id}" class="${css} ${color}">${formatCount(count,label)}</button>`;
    }).join('');
  };
  document.querySelectorAll('[data-categories]').forEach(box => {
    const attr = box.dataset.categories;
    const css = { 'cat-filter': 'cat-pill px-3.5 py-1.5', 'cmp-cat': 'cmp-cat-btn px-3 py-1', 'price-cat': 'price-cat-btn px-3 py-1' }[attr];
    if (box.closest('#view-home')) {
      const categories = {all:'Все', new:'Новинки', liqueur:'Ликёры', gin:'Джин', whiskey:'Виски', rum:'Ром',
        tequila:'Текила', vodka:'Водка', aperitif:'Аперитивы', brandy:'Бренди'};
      box.innerHTML = Object.entries(categories).map(([id,title]) =>
        `<button class="cat-pill" data-cat-filter="${id}">${title}</button>`).join('');
      return;
    }
    box.innerHTML = create(attr, css + ' rounded-full text-xs font-medium');
  });
  const opt = document.getElementById('fLiqueur');
  const newest = new Set(LIQUEURS.filter(newDrink).map(l => l.id));
  newRecipes.clear();
  for (const recipe of COCKTAILS) if (newest.has(recipe.mainLiqueur)) newRecipes.add(recipe.id);
  opt.innerHTML = `<option value="all">Все рецепты (${COCKTAILS.length})</option>`
    + `<option value="new">Новинки (${newRecipes.size})</option>`
    + catOptions.filter(([, , items]) => items.length).map(([,name,items]) =>
      `<optgroup label="${name}">${items.map(l => `<option value="${l.id}">${l.shortName}</option>`).join('')}</optgroup>`).join('')
    + (ARCHIVE_COCKTAILS.length ? `<option value="multi">Архив смешанных рецептов (${ARCHIVE_COCKTAILS.length})</option>` : '');
}

let PRICES_DATA = [];
let REAL_LABELS = {};

// Four original profiles use the earlier catalog field names.
function normalizeDrinkFields({general,production,taste,serving,prosCons,ratings}) {
  general.rawMaterial ??= general.raw;
  general.sugarLabel ??= general.sugarNote ?? knownNumber(general.sugar, ' г / 100 мл');
  general.kcalLabel ??= knownNumber(general.kcal, ' ккал / 100 мл');
  general.volumes ??= general.volume;
  general.priceRu ??= general.priceRange;
  production.keyFlavorDrivers ??= production.keyDrivers;
  production.technology ??= production.tech;
  production.uniqueness ??= production.feature;
  production.comparisonDiff ??= production.difference;
  taste.initial ??= taste.attack;
  taste.mainProfile ??= taste.profile;
  taste.textureDesc ??= taste.texture;
  taste.aftertaste ??= taste.finish;
  serving.rocks ??= serving.ice;
  serving.glassware ??= serving.glasses;
  serving.pairingsNote ??= serving.pairings;
  prosCons.mayLike ??= prosCons.likes?.join(' ');
  prosCons.mayDislike ??= prosCons.dislikes?.join(' ');
  for (const rating of Object.values(ratings)) {
    if (rating && typeof rating === 'object') rating.reason ??= rating.why;
  }
}

async function bootAtlas() {
  try {
    const responses = await Promise.all(['./data/catalog.json?v=38', './data/expansion.json?v=45'].map(url => fetch(url)));
    if (responses.some(resp => !resp.ok)) throw new Error('Не удалось получить файлы каталога');
    const [catalog, expansion] = await Promise.all(responses.map(resp => resp.json()));
    LIQUEURS = [...(catalog.liqueurs || []), ...expansion.liqueurs];
    const originalRecipes = catalog.cocktails || [];
    COCKTAILS = [...originalRecipes.filter(c => c.mainLiqueur !== 'multi'), ...expansion.cocktails];
    ARCHIVE_COCKTAILS = originalRecipes.filter(c => c.mainLiqueur === 'multi');
    PRICES_DATA = catalog.prices || [];
    REAL_LABELS = catalog.realLabels || {};
    LIQUEURS.forEach(l => {
      if (!l.category) l.category = 'liqueur';
      normalizeDrinkFields(l);
      l.overallScore = calcOverall(l);
    });
    buildCatalogControls();
    window.__ATLAS_READY__ = true;
    window.dispatchEvent(new CustomEvent('atlas-ready'));
    // Apply initial #hash route after all renderers are wired
    applyHashRoute(true);
  } catch (err) {
    console.error('Failed to load catalog.json:', err);
    for (const id of ['catalogGrid', 'homeLiqueurGrid']) {
      const grid = document.getElementById(id);
      if (grid) grid.innerHTML = '<p role="status" class="col-span-full p-6 rounded-2xl border border-[#E5DDD0] text-sm">Не удалось загрузить каталог. Проверьте подключение и перезагрузите страницу.</p>';
    }
  }
}

window.addEventListener('DOMContentLoaded', bootAtlas);

// ==================== STATE & HELPERS ====================
    const state = {
      view: 'home',
      detailId: 'cointreau',
      visualMode: '3d', // 'photo' | '3d'
      selectedCompare: ['cointreau', 'jagermeister'],
      sortCol: 'overall',
      sortDir: 'desc',
      catalogCategory: 'all',
      storeFilter: 'reference',
      priceCat: 'all',
      compareCat: 'all',
      guideTask: 'cocktails',
      onlyMyBar: false,
      myBar: { liqueurs: [], pantry: [] },
      picker: { step: 0, answers: {}, forcedIdx: null }
    };

    let radarChartInst = null;
    let barChartInst = null;
    let bottleStudio = null;

    function calcOverall(l) {
      const r = l.ratings;
      if (['taste', 'aroma', 'versatility', 'cocktails', 'neat', 'value'].some(k => !Number.isFinite(r[k]?.score))) return null;
      const val = r.taste.score * 0.25 + r.versatility.score * 0.20 + r.cocktails.score * 0.20 + r.aroma.score * 0.15 + r.neat.score * 0.10 + r.value.score * 0.10;
      return Math.round(val * 100) / 100;
    }

    // Data initialized asynchronously from ./data/catalog.json in bootAtlas()

    function getLiqueur(id) { return LIQUEURS.find(x => x.id === id) || LIQUEURS[0]; }

    // ==================== NAVIGATION & #HASH ROUTING ====================
    let isApplyingHash = false;
    let currentModalCocktailId = null;
    let cocktailReturnFocus = null;

    function updateUrlHash(hashStr, entry = null) {
      if (isApplyingHash) return;
      const target = hashStr.startsWith('#') ? hashStr : '#' + hashStr;
      if (window.location.hash !== target) {
        try {
          history.pushState(entry, '', target);
        } catch (e) {
          window.location.hash = target;
        }
      }
    }

    function shareAtlasLink(title, text, hashPath) {
      const base = window.location.href.split('#')[0];
      const url = base + (hashPath.startsWith('#') ? hashPath : '#' + hashPath);
      if (navigator.share) {
        navigator.share({ title, text, url }).catch(() => {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          if (typeof showToast === 'function') showToast('Ссылка скопирована');
        }).catch(() => {});
      }
    }

    function navigateTo(view, detailId, opts = {}) {
      if (!window.__ATLAS_READY__) return;
      if (view === 'collection') {
        state.collectionId = opts.collectionId || state.collectionId;
      }
      if (detailId) {
        state.detailId = detailId;
        state.activeLiqueurId = detailId;
      }
      if (view !== 'detail' && bottleStudio) bottleStudio.destroyThree();
      state.view = view;

      document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
      const target = document.getElementById('view-' + view);
      if (target) target.classList.add('active');

      // Update nav highlights
      const navKey = view === 'detail' ? 'catalog' : view === 'collection' ? 'cocktails' : view;
      document.querySelectorAll('.desk-nav').forEach(btn => {
        const active = btn.dataset.nav === navKey;
        btn.classList.toggle('bg-[#1A1816]', active);
        btn.classList.toggle('text-[#FAF7F2]', active);
        btn.classList.toggle('text-[#524C46]', !active);
      });
      document.querySelectorAll('.tab-btn-mobile').forEach(btn => {
        const active = btn.dataset.nav === navKey;
        btn.classList.toggle('active', active);
        if (active) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      if (view === 'collection') Stories.render();
      if (view === 'detail') renderDetail(state.detailId);
      if (view === 'catalog') renderHomeAndCatalog();
      if (view === 'smart') SmartBar.results();
      if (view === 'compare') renderCompare();
      if (view === 'cocktails') renderCocktails();
      if (view === 'prices') renderPrices();
      if (view === 'guide') {
        renderQuickPicker();
        renderGuideTask(state.guideTask);
      }
      if (view === 'mybar') renderMyBar();
      if (view === 'guest' && typeof renderGuestMenu === 'function') renderGuestMenu();

      if (!opts.skipHash) {
        if (view === 'detail' && state.detailId) updateUrlHash('#liqueur/' + state.detailId);
        else if (view === 'guest' && typeof getGuestRouteHash === 'function') updateUrlHash(getGuestRouteHash());
        else updateUrlHash('#' + collectionPath(view));
      }

      if (!opts.preserveScroll) {
        if (window.__LENIS__) { window.__LENIS__.scrollTo(0, { immediate: true }); } window.scrollTo({top:0,left:0,behavior:'instant'});
      }
      if (window.lucide) lucide.createIcons();
      setupReveals();
      window.dispatchEvent(new CustomEvent('atlas-navigate', { detail: { view, detailId: state.detailId } }));
    }

    function applyHashRoute(isInitial = false) {
      if (!window.__ATLAS_READY__) return;
      document.querySelectorAll('dialog.lounge-panel[open]').forEach(dialog=>dialog.close());
      const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
      if (Gallery.route(raw)) return;
      // Returning from a recipe should keep filters, focus and scroll position.
      const parent = state.view === 'detail' ? 'liqueur/' + state.detailId : collectionPath(state.view);
      if (currentModalCocktailId && (raw === parent || (!raw && parent === 'home'))) {
        closeCocktailModal({ skipHash: true });
        return;
      }
      isApplyingHash = true;
      try {
        if (!raw || raw === 'home' || raw === 'home-collection') {
          if (currentModalCocktailId) closeCocktailModal({ skipHash: true });
          navigateTo('home', null, { skipHash: true, preserveScroll: isInitial || raw === 'home-collection' });
          if (raw === 'home-collection') document.getElementById('home-collection').scrollIntoView();
          return;
        }
        const [section, param] = raw.split('/');
        if (section === 'collection') {
          if (currentModalCocktailId) closeCocktailModal({ skipHash: true });
          if (Stories.find(param)) navigateTo('collection', null, { skipHash: true, collectionId: param });
          else {
            history.replaceState(null, '', '#home');
            navigateTo('home', null, { skipHash: true });
          }
          return;
        }
        if (section === 'liqueur' && param) {
          if (currentModalCocktailId) closeCocktailModal({ skipHash: true });
          if (state.view === 'detail' && state.detailId === param) return;
          const exists = LIQUEURS.some(l => l.id === param);
          navigateTo('detail', exists ? param : LIQUEURS[0].id, { skipHash: true });
          return;
        }
        if (section === 'cocktail' && param) {
          const [recipeId,query]=param.split('?');
          const recipe = [...COCKTAILS, ...ARCHIVE_COCKTAILS].find(c => c.id === recipeId);
          const onDrink = state.view === 'detail' && recipe?.mainLiqueur === state.detailId;
          const inStory = state.view === 'collection' && Stories.find(state.collectionId).ids.includes(recipeId);
          if (!onDrink && !inStory && state.view !== 'cocktails') navigateTo('cocktails', null, { skipHash: true });
          if (recipe) {
            const params=new URLSearchParams(query);
            openCocktailModal(recipeId, { skipHash: true, swap:params.get('swap') });
            if(params.get('play')==='1')document.querySelector('#cocktailModalBody .pour-preview')?.click();
          }
          return;
        }
        if (section === 'guest') {
          if (currentModalCocktailId) closeCocktailModal({ skipHash: true });
          if (typeof parseGuestHashParam === 'function') parseGuestHashParam(param || '');
          navigateTo('guest', null, { skipHash: true });
          return;
        }
        const validViews = ['home', 'catalog', 'compare', 'cocktails', 'prices', 'guide', 'mybar', 'guest', 'smart'];
        if (validViews.includes(section)) {
          if (currentModalCocktailId) closeCocktailModal({ skipHash: true });
          if (section === 'catalog') {
            if (param === 'new') state.catalogCategory = 'new';
            else if (state.catalogCategory === 'new') state.catalogCategory = 'all';
          }
          if (section === 'cocktails') {
            const filter = document.getElementById('fLiqueur');
            if (param === 'new') filter.value = 'new';
            else if (filter.value === 'new') filter.value = 'all';
          }
          navigateTo(section, null, { skipHash: true });
          if (section === 'compare' && param === 'table') {
            requestAnimationFrame(() => document.getElementById('tableCard').scrollIntoView({behavior:'instant'}));
          }
        }
      } finally {
        isApplyingHash = false;
      }
    }

    window.addEventListener('hashchange', () => applyHashRoute(false));

    // ==================== HOME & CATALOG CARDS ====================
    function buildLiqueurCard(l) {
      const country = l.general.country.split(' (')[0];
      return `<article class="atlas-drink-card" style="--tint:${tint(l)}">
        <a href="#liqueur/${l.id}" data-open-detail="${l.id}" class="atlas-drink-card-link">
          <div class="atlas-bottle-tile"><span class="bottle-beam"></span><img src="${l.bottleImg || l.img}" alt="" loading="lazy" decoding="async" /></div>
          <div class="atlas-drink-card-copy">
            <h3 class="font-serif-ed">${l.shortName}</h3><span class="tile-type">${ATLAS_CATEGORIES[l.category]}</span>
            <p>${country} · ${knownNumber(l.general.abv,'%')}${l.editorialImage ? ' · иллюстрация' : ''}</p>
          </div>
        </a>
        <button class="save-drink" data-save-drink="${l.id}" aria-label="Избранное · ${l.shortName}" aria-pressed="${savedDrinks.has(l.id)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21 3 12C-3 5 6-1 12 6 18-1 27 5 21 12Z"/></svg>
        </button>
      </article>`;
    }

    function focusAtlasSection(id) {
      const section = document.getElementById(id);
      if (!section) return;
      section.scrollIntoView({ block: 'start' });
      section.querySelector('h2')?.focus({ preventScroll: true });
    }

    function renderHomeAndCatalog() {
      const list = state.catalogCategory === 'all' ? LIQUEURS :
        LIQUEURS.filter(l => state.catalogCategory === 'new' ? newDrink(l) : l.category === state.catalogCategory);
      const featured = ['makers-mark','roku','chambord','patron-silver'];
      syncCollectionPath('catalog');
      const home = state.catalogCategory === 'all' ? featured.map(getLiqueur) : list;
      const html = home.map(buildLiqueurCard).join('');
      document.getElementById('homeLiqueurGrid').innerHTML = html;
      if(state.view==='catalog')paintCatalog(list);
      document.querySelectorAll('.cat-pill').forEach(b => {
        const active = b.dataset.catFilter === state.catalogCategory;
        b.classList.toggle('bg-[#1A1816]', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('bg-white', !active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (window.lucide) lucide.createIcons();
      setupReveals();
    }

    // ==================== FULL LIQUEUR REVIEW (A–Ж + 3D) ====================
    const TASTE_LABELS = [
      ['sweetness', 'Сладость'],
      ['acidity', 'Кислотность'],
      ['bitterness', 'Горечь'],
      ['spiciness', 'Пряность'],
      ['body', 'Плотность и текстура'],
      ['aromaIntensity', 'Интенсивность аромата'],
      ['flavorIntensity', 'Насыщенность вкуса'],
      ['aftertasteLen', 'Длина послевкусия'],
      ['freshness', 'Свежесть'],
      ['complexity', 'Сложность букета']
    ];

    const RATING_LABELS = [
      ['taste', 'Вкусовые качества'],
      ['aroma', 'Аромат'],
      ['versatility', 'Универсальность'],
      ['cocktails', 'Использование в коктейлях'],
      ['neat', 'Употребление в чистом виде'],
      ['value', 'Соотношение цены и качества']
    ];

    function renderDetail(id) {
      if (bottleStudio) bottleStudio.destroyThree();
      const l = getLiqueur(id);

      // Switcher pills
      document.getElementById('detailSwitcherPills').innerHTML = LIQUEURS.map(item => `
        <button type="button" data-open-detail="${item.id}" ${item.id===id?'aria-current="true"':''} class="px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-colors ${item.id === l.id ? 'text-white' : 'bg-white border border-[#D7CEC0] text-[#524C46]'}" style="${item.id === l.id ? 'background:' + item.accent : ''}">
          ${item.shortName}
        </button>`).join('');

      const relatedCocktails = COCKTAILS.filter(c => c.mainLiqueur === l.id);
      document.getElementById('view-detail').style.setProperty('--tint',tint(l));

      const html = `
        <!-- Hero Banner of Liqueur -->
        <div class="card-ed overflow-hidden drink-hero">
          <div class="grid lg:grid-cols-12">
            <div class="lg:col-span-6 p-5 sm:p-8 flex flex-col justify-between soft-bg-tile" data-soft-bg="1" style="background:${l.accentSoft};">
              <div class="space-y-3">
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold text-white" style="background:${l.accent};">
                  <span>${l.general.country}</span>
                </div>
                <h1 class="font-serif-ed text-4xl sm:text-5xl font-semibold leading-tight text-[#1A1816]">${l.name}</h1>
                <div class="proof-line"><span>${l.general.type}</span><meter aria-label="Крепость, процентов" min="0" max="100" value="${l.general.abv}"></meter><b>${knownNumber(l.general.abv,'%')}</b></div>
                <p class="text-sm text-[#4A453F]">${l.subtitle}</p>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3">
                  <div class="bg-white/85 rounded-xl p-2.5 border border-black/5">
                    <div class="text-[10px] uppercase text-[#6B655E]">Крепость</div>
                    <div class="font-semibold text-sm mt-0.5">${knownNumber(l.general.abv,'%')}</div>
                  </div>
                  <div class="bg-white/85 rounded-xl p-2.5 border border-black/5">
                    <div class="text-[10px] uppercase text-[#6B655E]">Ккал / 100 мл</div>
                    <div class="font-semibold text-sm mt-0.5">${nutrition(l,'kcal')}</div>
                  </div>
                  <div class="bg-white/85 rounded-xl p-2.5 border border-black/5">
                    <div class="text-[10px] uppercase text-[#6B655E]">Сахар / 100 мл</div>
                    <div class="font-semibold text-sm mt-0.5">${nutrition(l,'sugar',' г')}</div>
                  </div>
                  <div class="bg-white/85 rounded-xl p-2.5 border border-black/5">
                    <div class="text-[10px] uppercase text-[#6B655E]">Балл Atlas</div>
                    <div class="font-semibold text-sm mt-0.5" style="color:${l.accent};">${Number.isFinite(l.overallScore) ? profileScore(l.overallScore)+' / 10' : '—'}</div>
                  </div>
                </div>
              </div>
              <div class="pt-5 flex flex-wrap gap-2">
                <button type="button" id="shareLiqueurBtn" aria-label="Поделиться ссылкой на напиток" class="px-3.5 py-2 rounded-full border border-[#D7CEC0] bg-white text-xs font-medium hover:border-[#1A1816] transition-colors inline-flex items-center gap-1.5"><i data-lucide="share-2" class="w-3.5 h-3.5"></i><span>Поделиться</span></button>
              <button type="button" id="jumpCocktailsBtn" aria-controls="drinkRecipes" class="px-4 py-2 rounded-full text-xs font-medium text-white flex items-center gap-1.5" style="background:${l.accent};">
                  <i data-lucide="wine" class="w-3.5 h-3.5"></i> Коктейли · ${relatedCocktails.length}
                </button>
                <button type="button" data-nav="prices" data-price-for="${l.id}" class="px-4 py-2 rounded-full text-xs font-medium bg-white border border-[#D7CEC0] hover:border-[#1A1816]">
                  Цены
                </button>
                <button class="detail-profile-link" data-profile>Вкус</button>
              </div>
            </div>

            <!-- Winelab-style Real Bottle Photo Showcase -->
            <div style="--drink-accent:${l.accent}" class="lg:col-span-6 relative bg-white flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-[#E5DDD0] winelab-bottle-card">
              <button type="button" id="studioToggle" aria-expanded="false" aria-controls="studioPanel" class="px-4 py-3 font-medium">Открыть 3D</button>
              <div id="studioPanel" hidden>
                <div id="threeContainer"></div>
                <div class="studio-controls" role="group" aria-label="Управление 3D-моделью">
                  <button type="button" id="threeZoomOut" aria-label="Отдалить">−</button>
                  <button type="button" id="threeZoomIn" aria-label="Приблизить">+</button>
                  <button type="button" id="threeAutoSpin" aria-pressed="false">Вращение</button>
                  <button type="button" id="threeReset">Сброс</button>
                </div>
                <p>Поверните модель пальцем или стрелками на клавиатуре.</p>
              </div>
              <div class="relative flex-1 flex items-center justify-center p-5 sm:p-7 min-h-[320px] sm:min-h-[380px] bg-gradient-to-b from-[#FAF7F2] to-[#F2ECE1] overflow-hidden winelab-stage">
                <span aria-hidden="true" class="bottle-name" style="--letters:${l.shortName.length}">${l.shortName}</span>
                <svg aria-hidden="true" viewBox="0 0 320 220" class="winelab-ribbon-bg pointer-events-none select-none"><path d="M24 148 C 12 72, 128 32, 196 108 C 248 166, 306 132, 294 64 C 282 12, 178 26, 134 114 C 98 184, 38 192, 24 148 Z" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>
                <img draggable="false" tabindex="0" role="button" decoding="async" src="${l.bottleImg || l.img}" alt="${l.name} — ${l.editorialImage ? 'иллюстрация бутылки' : 'фото бутылки'}" class="relative z-10 max-h-[330px] sm:max-h-[360px] w-auto object-contain img-zoomable winelab-bottle-img" data-zoom-caption="${l.name} · ${l.general.abvLabel || (l.general.abv + '% об.')} · ${volumeLabel(l)}" />
                <button data-save-drink="${l.id}" class="save-drink" aria-label="Избранное · ${l.shortName}" aria-pressed="${savedDrinks.has(l.id)}">${heart}</button>
                <span class="zoom-hint">${l.editorialImage?'Иллюстрация':'Увеличить '+arrowUp}</span>
              </div>
              <div class="px-4 py-3 sm:px-5 bg-white border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                <div>
                  <div class="text-[10px] uppercase tracking-[0.14em] text-[#6B655E]">Ориентир цены · ${volumeLabel(l)}</div>
                  <div class="font-serif-ed text-2xl font-bold text-[#1A1816] leading-tight">${bottlePrice(l.general.priceNum, '≈ ') + priceCaveat(l)}</div>
                  ${l.bottlePhotoSource ? `<a class="atlas-photo-credit" href="${l.bottlePhotoSource}" target="_blank" rel="noopener noreferrer">Источник фото</a>` : ''}
                </div>
                <button type="button" id="detailToggleMyBarBtn" class="px-4 py-2 rounded-full text-xs font-medium transition-colors ${state.myBar && state.myBar.liqueurs && state.myBar.liqueurs.includes(l.id) ? 'bg-[#1B4D3E] text-white' : 'bg-[#1A1816] text-white hover:opacity-90'}">
                  ${state.myBar && state.myBar.liqueurs && state.myBar.liqueurs.includes(l.id) ? '✓ В моём баре' : '+ В мой бар'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <section id="drinkRecipes" class="card-ed p-5 sm:p-7 space-y-4" aria-labelledby="drinkRecipesTitle">
          <div class="recipes-heading"><div>
            <h2 id="drinkRecipesTitle" tabindex="-1" class="font-serif-ed text-2xl sm:text-3xl font-semibold">Коктейли с ${l.shortName}</h2>
            <p class="text-sm text-[#6B655E] mt-1">${relatedCocktails.length} рецептов · от пропорций до подачи</p>
          </div><div class="rail-controls">
            <button type="button" aria-label="Предыдущий рецепт" data-rail="-1">‹</button>
            <button type="button" aria-label="Следующий рецепт" data-rail="1">›</button>
          </div></div>
          <div class="recipe-rail">${relatedCocktails.map(recipeCard).join('')}</div>
        </section>
        ${profilePanel(l)}
        ${historyPanel(l)}

        <!-- A. Общая информация -->
        <div class="card-ed p-5 sm:p-7 space-y-4">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full text-xs font-bold text-white flex items-center justify-center" style="background:${l.accent};">А</span>
            <h2 class="font-serif-ed text-2xl sm:text-3xl font-semibold">Общая информация</h2>
          </div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm">
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Производитель</div><div class="font-medium mt-0.5">${l.general.producer}</div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Происхождение</div><div class="font-medium mt-0.5">${l.general.country}</div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Категория напитка</div><div class="font-medium mt-0.5">${l.general.type}</div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Крепость</div><div class="font-medium mt-0.5">${l.general.abvLabel || l.general.abv.toLocaleString('ru-RU') + '% об.'}</div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Содержание сахара</div><div class="font-medium mt-0.5">${l.general.sugarLabel}</div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Калорийность</div><div class="font-medium mt-0.5">${l.general.kcalLabel}</div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Объёмы в каталогах</div><div class="font-medium mt-0.5">${l.general.volumes}</div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Ориентир цены в РФ</div><div class="font-medium mt-0.5">${l.general.priceRu} <small>· ${l.general.priceRef.date}</small></div></div>
            <div class="p-3 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="text-[11px] text-[#6B655E]">Особенности состава</div><div class="font-medium mt-0.5">${l.general.compositionNote || (l.general.vegan ? 'Без молочных продуктов' : l.id === 'baileys' ? 'Содержит молочные сливки.' : 'Содержит мёд.')}</div></div>
          </div>
          <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA] text-xs sm:text-sm">
            <span class="text-[#6B655E] font-medium">Основное сырьё: </span>${l.general.rawMaterial}
          </div>
        </div>

        <!-- Б. Состав и производство -->
        <div class="card-ed p-5 sm:p-7 space-y-4">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full text-xs font-bold text-white flex items-center justify-center" style="background:${l.accent};">Б</span>
            <h2 class="font-serif-ed text-2xl sm:text-3xl font-semibold">Состав и производство</h2>
          </div>
          <div class="grid md:grid-cols-2 gap-3.5 text-xs sm:text-sm leading-relaxed">
            <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="font-semibold mb-1">Ингредиенты</div><p class="text-[#4A453F]">${l.production.ingredients}</p></div>
            <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="font-semibold mb-1">Что формирует вкус</div><p class="text-[#4A453F]">${l.production.keyFlavorDrivers}</p></div>
            <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="font-semibold mb-1">Технология производства</div><p class="text-[#4A453F]">${l.production.technology}</p></div>
            <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA]"><div class="font-semibold mb-1">Главная особенность</div><p class="text-[#4A453F]">${l.production.uniqueness}</p></div>
          </div>
          <div class="p-4 rounded-2xl border text-xs sm:text-sm leading-relaxed" data-soft-bg="1" style="background:${l.accentSoft}; border-color:${l.accent}33;">
            <span class="font-semibold">Отличие от аналогов: </span>${l.production.comparisonDiff}
          </div>
          ${renderLiqueurBotanicalCards(l)}
        </div>

        <!-- В. Подробный вкусовой анализ -->
        <div class="card-ed p-5 sm:p-7 space-y-5">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full text-xs font-bold text-white flex items-center justify-center" style="background:${l.accent};">В</span>
            <h2 class="font-serif-ed text-2xl sm:text-3xl font-semibold">Подробный вкусовой анализ</h2>
          </div>
          <div class="grid md:grid-cols-2 gap-5">
            <div class="space-y-3 text-xs sm:text-sm leading-relaxed">
              <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Аромат при открытии:</b> ${l.taste.aroma}</div>
              <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Первые ощущения:</b> ${l.taste.initial}</div>
              <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Основной профиль:</b> ${l.taste.mainProfile}</div>
              <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Плотность и текстура:</b> ${l.taste.textureDesc}</div>
              <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Послевкусие:</b> ${l.taste.aftertaste}</div>
            </div>
            <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA] space-y-3">
              <div class="text-xs font-semibold uppercase tracking-wider text-[#6B655E]">Вкусовые характеристики · оценка Atlas от 0 до 10</div>
              ${hasProfile(l) ? "" : "<p>Числовых оценок пока нет.</p>"}
              ${TASTE_LABELS.map(([key, label]) => {
                const v = l.taste.scores[key];
                if (!Number.isFinite(v)) return "";
                return `
                  <div class="space-y-1">
                    <div class="flex justify-between text-xs">
                      <span class="text-[#3E3934]">${label}</span>
                      <span class="font-semibold" style="color:var(--tone);">${knownNumber(v, ' / 10')}</span>
                    </div>
                    <div class="h-2 rounded-full bg-[#E6DFD3] overflow-hidden">
                      <div class="scale-fill h-full rounded-full" style="width:${(v ?? 0) * 10}%; background:${l.accent};"></div>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- Г. Как правильно употреблять -->
        <div class="card-ed p-5 sm:p-7 space-y-4">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full text-xs font-bold text-white flex items-center justify-center" style="background:${l.accent};">Г</span>
            <h2 class="font-serif-ed text-2xl sm:text-3xl font-semibold">Как правильно употреблять</h2>
          </div>
          <div class="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div class="p-3.5 rounded-xl border" data-soft-bg="1" style="background:${l.accentSoft}; border-color:${l.accent}33;"><b>Температура подачи:</b> ${l.serving.temp}</div>
            <div class="p-3.5 rounded-xl border" data-soft-bg="1" style="background:${l.accentSoft}; border-color:${l.accent}33;"><b>Подходящие бокалы:</b> ${l.serving.glassware}</div>
          </div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm leading-relaxed">
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>В чистом виде:</b><br/>${l.serving.neat}</div>
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Со льдом:</b><br/>${l.serving.rocks}</div>
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>С миксерами и содовой:</b><br/>${l.serving.mixers}</div>
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA] sm:col-span-2"><b>В составе коктейлей:</b> ${l.serving.cocktails}</div>
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Лучшие партнёры:</b> ${l.serving.pairingsNote}</div>
          </div>
        </div>

        <!-- Д. Гастрономические сочетания -->
        <div class="card-ed p-5 sm:p-7 space-y-4">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full text-xs font-bold text-white flex items-center justify-center" style="background:${l.accent};">Д</span>
            <h2 class="font-serif-ed text-2xl sm:text-3xl font-semibold">Гастрономические сочетания</h2>
          </div>
          <div class="grid sm:grid-cols-2 gap-3.5">
            ${l.gastronomy.map(g => `
              <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA]">
                <div class="font-semibold text-sm">${g.item}</div>
                <p class="text-xs text-[#524C46] mt-1 leading-relaxed">${g.why}</p>
              </div>`).join('')}
          </div>
        </div>

        <!-- Е. Достоинства и недостатки -->
        <div class="card-ed p-5 sm:p-7 space-y-4">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full text-xs font-bold text-white flex items-center justify-center" style="background:${l.accent};">Е</span>
            <h2 class="font-serif-ed text-2xl sm:text-3xl font-semibold">Достоинства и недостатки</h2>
          </div>
          <div class="grid md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div class="p-4 rounded-2xl bg-[#EEF6F2] border border-[#C6E0D3] space-y-2">
              <div class="font-semibold text-[#1B4D3E]">Сильные стороны</div>
              <ul class="list-disc pl-4 space-y-1 text-[#2A3B33]">${l.prosCons.pros.map(p => `<li>${p}</li>`).join('')}</ul>
            </div>
            <div class="p-4 rounded-2xl bg-[#FDF2F2] border border-[#F0CBCB] space-y-2">
              <div class="font-semibold text-[#9B1C1C]">Слабые стороны</div>
              <ul class="list-disc pl-4 space-y-1 text-[#4A2525]">${l.prosCons.cons.map(c => `<li>${c}</li>`).join('')}</ul>
            </div>
          </div>
          <div class="grid md:grid-cols-3 gap-3 text-xs sm:text-sm">
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Может понравиться:</b> ${l.prosCons.mayLike}</div>
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Может не понравиться:</b> ${l.prosCons.mayDislike}</div>
            <div class="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE6DA]"><b>Для кого:</b> ${l.prosCons.audience}</div>
          </div>
        </div>

        <!-- Ж. Итоговая оценка + Источники -->
        <div class="card-ed p-5 sm:p-7 space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="w-6 h-6 rounded-full text-xs font-bold text-white flex items-center justify-center" style="background:${l.accent};">Ж</span>
              <h2 class="font-serif-ed text-2xl sm:text-3xl font-semibold">Редакционная оценка Atlas</h2>
            </div>
            <div class="px-4 py-1.5 rounded-full text-sm font-semibold text-white" style="background:${l.accent};">Итого: ${Number.isFinite(l.overallScore) ? profileScore(l.overallScore)+' / 10' : '—'}</div>
          </div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            ${Number.isFinite(l.overallScore) ? "" : "<p>Напиток пока не оценён по шкале атласа.</p>"}
            ${RATING_LABELS.map(([key, label]) => {
              const item = l.ratings[key];
              if (!Number.isFinite(item.score)) return "";
              return `
                <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA] space-y-1.5">
                  <div class="flex justify-between items-center">
                    <span class="text-xs font-semibold">${label}</span>
                    <span class="font-serif-ed text-xl font-bold" style="color:var(--tone);">${Number.isFinite(item.score) ? item.score.toFixed(1).replace('.', ',') : '—'}</span>
                  </div>
                  <p class="text-xs text-[#524C46] leading-relaxed">${item.reason}</p>
                </div>`;
            }).join('')}
          </div>
          <div class="pt-3 border-t border-[#EDE6DA] space-y-1.5">
            <div class="text-[11px] uppercase tracking-wider text-[#6B655E] font-medium">Источники</div>
            <div class="flex flex-wrap gap-2">
              ${l.sources.map(s => `<a href="${s.url}" target="_blank" rel="noopener" class="text-xs px-3 py-1 rounded-full bg-[#F2ECE1] hover:bg-[#1A1816] hover:text-white transition-colors">${s.title} ↗</a>`).join('')}
            </div>
          </div>
        </div>
      `;

      document.getElementById('detailContent').innerHTML = html;
      formatBottleDetails(l);
      bindProfile(l);

      const toggle = document.getElementById('studioToggle');
      const panel = document.getElementById('studioPanel');
      const photo = panel.nextElementSibling;
      toggle.onclick = async () => {
        if (!panel.hidden) {
          bottleStudio.destroyThree();
          panel.hidden = true;
          photo.style.display = '';
          toggle.setAttribute('aria-expanded','false');
          toggle.textContent = 'Открыть 3D';
          return;
        }
        toggle.disabled = true;
        try {
          const bottlePhoto=photo.querySelector('img');
          bottleStudio = await import('./three-studio.js?v=45');
          await bottlePhoto.decode();
          if (!toggle.isConnected || state.view !== 'detail') return;
          panel.hidden = false;
          bottleStudio.initThreeBottle(l,bottlePhoto);
          photo.style.display = 'none';
          toggle.setAttribute('aria-expanded','true');
          toggle.textContent = 'Показать фото';
        } catch (error) {
          if (!toggle.isConnected || state.view !== 'detail') return;
          bottleStudio?.destroyThree();
          panel.hidden = true;
          showToast('Не удалось открыть 3D. Доступно фото бутылки.');
          console.warn(error);
        } finally {
          toggle.disabled = false;
        }
      };

      // Bind "+ В мой бар" button on Winelab-style bottle card
      const barToggleBtn = document.getElementById('detailToggleMyBarBtn');
      if (barToggleBtn) {
        barToggleBtn.addEventListener('click', () => {
          if (!state.myBar) return;
          const idx = state.myBar.liqueurs.indexOf(l.id);
          if (idx >= 0) {
            state.myBar.liqueurs.splice(idx, 1);
            if (state.myBar.stock) delete state.myBar.stock[l.id];
            if (typeof showToast === 'function') showToast(`${l.shortName} убран из «Моего бара»`);
          } else {
            state.myBar.liqueurs.push(l.id);
            if (typeof showToast === 'function') showToast(`${l.shortName} добавлен в «Мой бар»`);
          }
          saveMyBarState();
          renderMyBar();
          const inBar=state.myBar.liqueurs.includes(l.id);
          barToggleBtn.textContent=inBar?'✓ В моём баре':'+ В мой бар';
          barToggleBtn.classList.toggle('bg-[#1B4D3E]',inBar);
          barToggleBtn.classList.toggle('bg-[#1A1816]',!inBar);
        });
      }

      const shareLiqBtn = document.getElementById('shareLiqueurBtn');
      if (shareLiqBtn) {
        shareLiqBtn.addEventListener('click', () => shareAtlasLink(l.name + ' — LIQUEUR ATLAS', l.subtitle || l.name, '#liqueur/' + l.id));
      }
      document.getElementById('jumpCocktailsBtn').addEventListener('click', () => focusAtlasSection('drinkRecipes'));


      if (window.lucide) lucide.createIcons();
    }

        
// ==================== COMPARE & RATINGS ====================
    const COMPARE_COLS = [
      { key: 'name', label: 'Напиток' },
      { key: 'abv', label: 'Крепость %', get: l => l.general.abv },
      { key: 'kcal', label: 'Ккал / 100 мл', get: l => l.general.kcal, fmt: (_,l) => nutrition(l,'kcal') },
      { key: 'sugar', label: 'Сахар, г / 100 мл', get: l => l.general.sugar, fmt: (_,l) => nutrition(l,'sugar') },
      { key: 'sweetness', label: 'Сладость', get: l => l.taste.scores.sweetness },
      { key: 'acidity', label: 'Кислотн.', get: l => l.taste.scores.acidity },
      { key: 'bitterness', label: 'Горечь', get: l => l.taste.scores.bitterness },
      { key: 'aromaIntensity', label: 'Аромат', get: l => l.taste.scores.aromaIntensity },
      { key: 'flavorIntensity', label: 'Насыщенн.', get: l => l.taste.scores.flavorIntensity },
      { key: 'body', label: 'Плотность', get: l => l.taste.scores.body },
      { key: 'versatility', label: 'Универс.', get: l => l.ratings.versatility.score },
      { key: 'neat', label: 'Чистым', get: l => l.ratings.neat.score },
      { key: 'cocktails', label: 'Коктейли', get: l => l.ratings.cocktails.score },
      { key: 'gastro', label: 'Гастрон.', get: l => l.ratings.gastroScore },
      { key: 'priceNum', label: 'Цена за 0,7 л', get: per700, fmt: (_,l) => comparePrice(l) },
      { key: 'value', label: 'Цена/кач.', get: l => l.ratings.value.score },
      { key: 'overall', label: 'Итог', get: l => l.overallScore, fmt: profileScore }
    ];

    function renderCompare() {
      // Picker pills
      document.getElementById('comparePickerPills').innerHTML = LIQUEURS.map(l => {
        const active = state.selectedCompare.includes(l.id);
        return `
          <button type="button" data-toggle-cmp="${l.id}" class="px-3.5 py-1.5 rounded-full text-xs font-medium transition-all border ${active ? 'text-white border-transparent shadow-sm' : 'bg-white border-[#D7CEC0] text-[#524C46]'}" style="${active ? 'background:' + l.accent : ''}">
            ${active ? '✓ ' : '+ '}${l.shortName}
          </button>`;
      }).join('');

      document.querySelectorAll('[data-toggle-cmp]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.toggleCmp;
          if (state.selectedCompare.includes(id)) {
            if (state.selectedCompare.length > 2) {
              state.selectedCompare = state.selectedCompare.filter(x => x !== id);
            }
          } else {
            state.selectedCompare.push(id);
          }
          renderCompare();
        });
      });

      const chosen = LIQUEURS.filter(l => state.selectedCompare.includes(l.id));
      compareLineup(chosen);
      renderCompareCharts(chosen);
      if (typeof renderTasteMap === 'function') renderTasteMap();
      renderHeadToHead(chosen);
      renderCompareTable();
      renderRankings();
    }

    function renderCompareCharts(chosen) {
      if (typeof Chart === 'undefined') {
        loadAtlasLibrary('chart-4.4.1.min.js').then(()=>{
          if(state.view==='compare' && typeof Chart!=='undefined')renderCompareCharts(LIQUEURS.filter(l=>state.selectedCompare.includes(l.id)));
        }).catch(()=>showToast('График недоступен. Данные есть в таблице.'));
        return;
      }
      if (radarChartInst) radarChartInst.destroy();
      if (barChartInst) barChartInst.destroy();

      const radarCtx = document.getElementById('radarChart').getContext('2d');
      const dim=document.documentElement.classList.contains('speakeasy-mode');
      const ink=dim?'#efe4ce':'#473523';
      const palette=dim?['#ecbe7e','#6ddccc','#f18e90','#92b8fb','#d5a4ec']:['#935020','#086a61','#a33751','#255da8','#704291'];
      const series=i=>palette[i%palette.length];
      radarChartInst = new Chart(radarCtx, {
        type: 'radar',
        data: {
          labels: axes,
          datasets: chosen.filter(hasProfile).map((l,i) => ({
            label: l.shortName,
            data: valuesFor(l),
            borderColor:series(i),backgroundColor:series(i)+'29',borderWidth:2,
            borderDash:i%2?[5,3]:[],pointRadius:3.3,pointHitRadius:12,
            pointBackgroundColor:series(i),pointBorderColor:dim?'#10241e':'#fffbf3',pointBorderWidth:1.5,
            pointHoverRadius:6,pointStyle:['circle','rectRot','triangle','rectRounded'][i%4]
          }))
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: reducedMotion.matches ? false : { duration:570,easing:'easeOutCubic' },
          scales: {
            r: {
              min: 0, max: 10,
              ticks: { stepSize: 2, display: false },
              grid: { color: document.documentElement.classList.contains('speakeasy-mode') ? 'rgba(255,255,255,0.12)' : '#E5DDD0' },
              angleLines: { color: document.documentElement.classList.contains('speakeasy-mode') ? 'rgba(255,255,255,0.12)' : '#E5DDD0' },
              pointLabels: {color:ink,padding:7,font:{family:'Manrope',weight:600,size:11}}
            }
          },
          plugins: { legend: { position: 'bottom', labels:{usePointStyle:true,pointStyleWidth:9,padding:14,boxHeight:7,font:{family:'Manrope',size:12},color:ink} } }
        }
      });

      const metric = document.getElementById('barMetricSelect').value;
      const metricGet = l => {
        if (metric === 'abv') return l.general.abv;
        if (metric === 'kcal') return l.general.kcal;
        if (metric === 'sugar') return l.general.sugar;
        if (metric === 'priceNum') return per700(l);
        return l.overallScore;
      };
      const barCtx = document.getElementById('barChart').getContext('2d');
      barChartInst = new Chart(barCtx, {
        type: 'bar',
        data: {
          labels: chosen.map(l => l.shortName),
          datasets: [{
            label: document.getElementById('barMetricSelect').selectedOptions[0].text,
            data: chosen.map(metricGet),
            backgroundColor: chosen.map((l,i)=>series(i)),
            maxBarThickness:56,
            borderRadius: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: reducedMotion.matches ? false : {duration:485,easing:'easeOutCubic'},
          plugins: {
            legend: { display: false },
            tooltip: {callbacks:{label:ctx=>{
              const l=chosen[ctx.dataIndex];
              if (metric === 'priceNum') return comparePrice(l);
              if (metric === 'sugar' || metric === 'kcal') return nutrition(l,metric,metric==='sugar'?' г':' ккал');
              return knownNumber(ctx.raw,metric==='abv'?'%':' / 10');
            }}}
          },
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: document.documentElement.classList.contains('speakeasy-mode') ? 'rgba(255,255,255,0.10)' : '#EDE6DA' },
              ticks: { color: document.documentElement.classList.contains('speakeasy-mode') ? '#D6CCC0' : '#524C46' }
            },
            x: {
              grid: { display: false },
              ticks: { color: document.documentElement.classList.contains('speakeasy-mode') ? '#D6CCC0' : '#524C46' }
            }
          }
        }
      });
    }

    function renderHeadToHead(chosen) {
      const box = document.getElementById('headToHeadBox');
      if (chosen.length !== 2) {
        box.innerHTML = `<div class="text-xs text-[#6B655E] bg-[#FAF7F2] rounded-xl px-4 py-2.5 border border-[#EDE6DA]">Совет: оставьте выбранными ровно <b>2 напитка</b>, чтобы открыть режим прямой дуэли «1 на 1».</div>`;
        return;
      }
      const [a, b] = chosen;
      const rows = [
        ['Крепость', knownNumber(a.general.abv,'%'), knownNumber(b.general.abv,'%')],
        ['На 100 мл', nutrition(a,'kcal',' ккал'), nutrition(b,'kcal',' ккал')],
        ['Сахар / 100 мл', nutrition(a,'sugar',' г'), nutrition(b,'sugar',' г')],
        ['Цена за 0,7 л', comparePrice(a), comparePrice(b)],
        ['В чистом виде', knownNumber(a.ratings.neat.score, ' / 10'), knownNumber(b.ratings.neat.score, ' / 10')],
        ['Для коктейлей', knownNumber(a.ratings.cocktails.score, ' / 10'), knownNumber(b.ratings.cocktails.score, ' / 10')],
        ['Итоговый балл', profileScore(a.overallScore), profileScore(b.overallScore)]
      ];
      box.innerHTML = `
        <div class="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2] p-4 space-y-3">
          <div class="flex items-center justify-between text-xs uppercase tracking-wider font-semibold">
            <span style="color:${tint(a)};">${a.name}</span>
            <span class="text-[#6B655E]">VS</span>
            <span style="color:${tint(b)};">${b.name}</span>
          </div>
          <div class="divide-y divide-[#E5DDD0]">
            ${rows.map(([lbl, va, vb]) => `
              <div class="py-2 grid grid-cols-3 text-xs sm:text-sm items-center">
                <div class="font-semibold">${va}</div>
                <div class="text-center text-[#6B655E] text-[11px]">${lbl}</div>
                <div class="font-semibold text-right">${vb}</div>
              </div>`).join('')}
          </div>
        </div>`;
    }

    function renderCompareTable() {
      document.getElementById('compareTableHead').innerHTML = `
        <tr>
          ${COMPARE_COLS.map(c => `
            <th scope="col" class="whitespace-nowrap" ${state.sortCol===c.key ? 'aria-sort="'+(state.sortDir==='desc'?'descending':'ascending')+'"' : ''}>
              <button type="button" data-sort-col="${c.key}">${c.label}${state.sortCol===c.key ? (state.sortDir==='desc'?' ↓':' ↑') : ''}</button>
            </th>`).join('')}
        </tr>`;

      const pool = state.compareCat === "all" ? [...LIQUEURS] : LIQUEURS.filter(l => l.category === state.compareCat);
      const sorted = pool.sort((a, b) => {
        if (state.sortCol === 'name') {
          return state.sortDir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        }
        const col = COMPARE_COLS.find(c => c.key === state.sortCol);
        const va = col ? col.get(a) : a.overallScore;
        const vb = col ? col.get(b) : b.overallScore;
        if (va == null) return vb == null ? 0 : 1;
        if (vb == null) return -1;
        return state.sortDir === 'asc' ? va - vb : vb - va;
      });

      document.getElementById('compareTableBody').innerHTML = sorted.map(l => `
        <tr class="hover:bg-[#FAF7F2] transition-colors">
          ${COMPARE_COLS.map(c => {
            if (c.key === 'name') {
              return `<td class="px-3 py-3 font-semibold whitespace-nowrap"><button type="button" data-open-detail="${l.id}" class="flex items-center gap-2 hover:underline text-left"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${l.accent};"></span>${l.shortName}</button></td>`;
            }
            const raw = c.get(l);
            const txt = raw == null ? '—' : c.fmt ? c.fmt(raw, l) : knownNumber(raw);
            return `<td class="px-3 py-3 whitespace-nowrap ${c.key === 'overall' ? 'font-bold text-[#1A1816]' : 'text-[#4A453F]'}">${txt}</td>`;
          }).join('')}
        </tr>`).join('');

      document.querySelectorAll('[data-sort-col]').forEach(th => {
        th.addEventListener('click', () => {
          const k = th.dataset.sortCol;
          if (state.sortCol === k) state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
          else { state.sortCol = k; state.sortDir = 'desc'; }
          const tableWindow=document.querySelector('.table-window');
          const oldLeft=tableWindow.scrollLeft;
          renderCompareTable();
          tableWindow.scrollTop=0;
          tableWindow.scrollLeft=oldLeft;
          document.querySelector('[data-sort-col="'+k+'"]').focus({preventScroll:true});
        });
      });
    }

    function renderRankings() {
      const awards = [
        { title: 'Лучший по вкусу', id: 'cointreau', score: '9,5 / 10', why: 'Кристальная чистота эфирных масел сладкого и горького апельсина без приторности.' },
        { title: 'Лучшая текила 100% агавы', id: 'espolon-blanco', score: '9,0 / 10', why: 'Эталонный баланс чистой голубой агавы, цитрусов и перца для Paloma и Margarita.' },
        { title: 'Лучший для коктейлей', id: 'cointreau', score: '10,0 / 10', why: 'Апельсиновая цедра подчёркивает лайм в Margarita и коньяк в Sidecar.' },
        { title: 'Лучший в чистом виде', id: 'baileys', score: '9,5 / 10', why: 'На льду мягкая сливочная текстура хорошо сочетается с какао и ванилью.' },
        { title: 'Лучший по цене и качеству', id: 'jim-beam-bourbon', score: '9,5 / 10', why: '4-летний кентуккийский бурбон от 1 400 ₽ за 0,7 л — делит первое место с Jägermeister (от 1 390 ₽).' },
        { title: 'Самый интересный профиль', id: 'jagermeister', score: '9,5 / 10 аромат', why: '56 растительных компонентов и дубовая выдержка; среди виски выделяется угольная мягкость Jack Daniel’s.' }
      ];

      document.getElementById('specialRankingsGrid').innerHTML = awards.map(a => {
        const l = getLiqueur(a.id);
        return `
          <div class="card-ed p-5 space-y-2 cursor-pointer" data-open-detail="${l.id}">
            <div class="text-[11px] uppercase tracking-[0.14em] text-[#6B655E]">${a.title}</div>
            <div class="flex items-center justify-between gap-2">
              <div class="font-serif-ed text-2xl font-semibold" style="color:${l.accent};">${l.shortName}</div>
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#E5DDD0] shrink-0">${a.score}</span>
            </div>
            <p class="text-xs text-[#524C46] leading-relaxed">${a.why}</p>
          </div>`;
      }).join('');

      const ranked = LIQUEURS.filter(l => Number.isFinite(l.overallScore)).sort((a, b) => b.overallScore - a.overallScore);
      const reasons = {
        cointreau: 'Абсолютный лидер коллекции: максимум за коктейли (10,0), вкус (9,5) и универсальность (9,5).',
        'espolon-blanco': 'Лучший крепкий релиз (100% голубая агава): 9,5 за коктейли и 9,0 за вкус и аромат.',
        jagermeister: 'Эталонный травяной дижестив: 56 ботаникалов, минимум сахара среди ликёров и цена/качество 9,5.',
        'jack-daniels': 'Узнаваемый теннесси-виски с угольной фильтрацией: высокая универсальность (9,0) и коктейли (9,0).',
        'absolut-vodka': 'Чистейшая пшеничная база без сахара (0 г): универсальность 9,5, коктейли 9,5 и выгодная цена.',
        aperol: 'Безупречный низкоградусный аперитив (11% ABV) с высоким коктейльным потенциалом (9,0).',
        'jim-beam-bourbon': 'Надёжная 4-летняя бурбонная база (9,0 за универсальность и 9,5 за соотношение цены и качества).',
        baileys: 'Лучший напиток в чистом виде (9,5) и к десертам, но ограничен сливочной основой в миксологии.',
        'jim-beam-honey': 'Мягкий медовый бурбон (32,5%): отличный вариант для неспешной подачи со льдом (8,5).',
        'bols-triple-sec': 'Сильная барная 38%-я база (9,0 за коктейли), но уступает Cointreau в глубине и акционной цене.',
        'jim-beam-apple': 'Освежающий яблочно-бурбонный хайбол-формат (32,5%) с хорошим балансом цены и качества (8,5).',
        passoa: 'Яркая звезда Pornstar Martini с живой кислинкой маракуйи, но дороже аналогов в РФ (2 300 ₽).',
        'bols-cassis': 'Классический смородиновый модификатор для Kir Royale, но слишком сладок (более 40 г/100 мл) для соло.',
        'olmeca-gold': 'Доступная миксто-текила с карамельно-дубовым оттенком для вечеринок и шотов.',
        'olmeca-silver': 'Базовая недорогая миксто-текила для массовых коктейлей; проще по букету, чем 100% агава Espolòn.',
        'beefeater-gin': 'Эталонный лондонский сухой джин с ярким можжевельником и цитрусами — база для Negroni и Dry Martini.',
        'havana-club-3': 'Классический кубинский выдержанный белый ром (3 года) для аутентичных Daiquiri, Mojito и Cuba Libre.',
        'martini-rosso': 'Культовый итальянский сладкий вермут с травяной горчинкой — незаменимый партнёр в Negroni и Manhattan.',
        'campari': 'Знаковый рубиновый итальянский биттер с неповторимой горько-апельсиновой структурой для аперитивов.'
      };

      document.getElementById('overallRankingList').innerHTML = ranked.map((l, idx) => `
        <div class="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA] flex flex-col sm:flex-row sm:items-center gap-3 justify-between cursor-pointer hover:border-[#1A1816] transition-colors" data-open-detail="${l.id}">
          <div class="flex items-center gap-3.5">
            <div class="w-9 h-9 rounded-full flex items-center justify-center font-serif-ed text-xl font-bold text-white shrink-0" style="background:${l.accent};">${idx + 1}</div>
            <div>
              <div class="font-semibold text-sm sm:text-base">${l.name}</div>
              <div class="text-xs text-[#524C46] mt-0.5">${reasons[l.id] || l.editorialNote || l.subtitle}</div>
            </div>
          </div>
          <div class="flex items-center gap-3 sm:shrink-0 pl-12 sm:pl-0">
            <div class="w-28 h-2 rounded-full bg-[#E6DFD3] overflow-hidden">
              <div class="h-full rounded-full" style="width:${l.overallScore * 10}%; background:${l.accent};"></div>
            </div>
            <span class="font-serif-ed text-2xl font-bold w-12 text-right">${profileScore(l.overallScore)}</span>
          </div>
        </div>`).join('');
    }

    // ==================== COCKTAILS AND FILTERS ====================
    function renderCocktails() {
      const fLiq = document.getElementById('fLiqueur').value;
      const fFlav = document.getElementById('fFlavor').value;
      const fStr = document.getElementById('fStrength').value;
      const fDiff = document.getElementById('fDifficulty').value;
      const fMeth = document.getElementById('fMethod').value;
      const fIng = searchKey(document.getElementById('fIngredient').value);
      document.getElementById('fNewRecipes').setAttribute('aria-pressed',String(fLiq === 'new'));
      syncCollectionPath('cocktails');

      const pool = fLiq === 'multi' ? ARCHIVE_COCKTAILS : COCKTAILS;
      const filtered = pool.filter(c => {
        if (state.onlyFavorites && typeof isCocktailFav === 'function' && !isCocktailFav(c.id)) return false;
        if (fLiq !== 'all') {
          if (fLiq === 'multi') { if (c.mainLiqueur !== 'multi') return false; }
          else if (fLiq === 'new') { if (!newRecipes.has(c.id)) return false; }
          else if (c.mainLiqueur !== fLiq) return false;
        }
        if (fFlav !== 'all' && c.flavorTag !== fFlav) return false;
        if (fStr !== 'all' && c.strengthTag !== fStr) return false;
        if (fDiff !== 'all' && c.difficulty !== fDiff) return false;
        if (fMeth !== 'all' && c.method !== fMeth) return false;
        if (fIng && !matchesWords(recipeWords(c),fIng)) return false;
        if (state.onlyMyBar && !evaluateCocktailForBar(c).canMakeNow) return false;
        return true;
      });

      Gallery.results(filtered);
      syncFilters(filtered.length);
      document.getElementById('cocktailCountBadge').textContent = `${filtered.length} из ${pool.length}`;

      if (!filtered.length) {
        document.getElementById('cocktailsGrid').innerHTML = `
          <div class="col-span-full card-ed p-8 text-center space-y-2">
            <div class="font-serif-ed text-2xl font-semibold">Рецепты не найдены</div>
            <p class="text-xs text-[#6B655E]">Попробуйте ослабить один из фильтров или очистить поиск по ингредиенту.</p>
          </div>`;
        return;
      }

      const filterSig = [fLiq, fFlav, fStr, fDiff, fMeth, fIng, state.onlyMyBar, state.onlyFavorites].join('|');
      if (state._cockFilterSig !== filterSig) {
        state._cockFilterSig = filterSig;
        state._cockLimit = 24;
      }
      const limit = state._cockLimit || 24;
      const visible = filtered.slice(0, limit);
      const remaining = filtered.length - visible.length;

      const cardsHtml = visible.map(recipeCard).join('');
      const loadMoreHtml = remaining > 0 ? `
        <div class="col-span-full flex justify-center pt-2">
          <button type="button" id="loadMoreCocktailsBtn" class="px-6 py-3 rounded-full bg-[#1A1816] text-[#FAF7F2] text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity">
            Показать ещё (${Math.min(24, remaining)} из ${remaining})
          </button>
        </div>` : '';

      document.getElementById('cocktailsGrid').innerHTML = cardsHtml + loadMoreHtml;
      const moreBtn = document.getElementById('loadMoreCocktailsBtn');
      if (moreBtn) {
        moreBtn.addEventListener('click', () => {
          state._cockLimit = (state._cockLimit || 24) + 24;
          renderCocktails();
        });
      }
    }

    function openCocktailModal(id, opts = {}) {
      const base = [...COCKTAILS, ...ARCHIVE_COCKTAILS].find(x => x.id === id);
      if (!base) return;
      const c=Pantry.decode(base,opts.swap||opts.origin?.dataset.swapCode);
      if (!currentModalCocktailId) cocktailReturnFocus = document.activeElement;
      currentModalCocktailId = c.id;
      const modal = document.getElementById('cocktailModal');
      modal.style.setProperty('--tint',recipeLight(c));
      renderCocktailModalContent(c, 1);
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      modal.firstElementChild.scrollTop = 0;
      document.body.classList.add('cocktail-modal-open');
      document.getElementById('closeCocktailModalBtn')?.focus({ preventScroll: true });
      animateRecipeOpen(opts.origin,modal);
      if (!opts.skipHash) {
        if(opts.replace){
          const entry=history.state?.atlasRecipe?{atlasRecipe:c.id}:history.state;
          history.replaceState(entry,'',Pantry.route(c));
        }else updateUrlHash(Pantry.route(c), { atlasRecipe: c.id });
      }
    }

    function closeCocktailModal(opts = {}) {
      const modal = document.getElementById('cocktailModal');
      if (!opts.skipHash && currentModalCocktailId && history.state?.atlasRecipe === currentModalCocktailId) {
        history.back();
        return;
      }
      stopRecipeTransition();
      Pour.stop();
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      if (document.getElementById('bartenderModal').classList.contains('flex')) document.getElementById('closeBartenderBtn')?.click();
      if (document.getElementById('lightboxModal').classList.contains('flex')) closeLightbox();
      if (cocktailFxRaf) {cancelAnimationFrame(cocktailFxRaf); cocktailFxRaf=0;}
      const closedId = currentModalCocktailId;
      const wasOpen = !!closedId;
      currentModalCocktailId = null;
      displayedRecipe = null;
      if(wasOpen&&state.view==='smart')SmartBar.results();
      document.body.classList.remove('cocktail-modal-open');
      if (wasOpen) {
        let target = cocktailReturnFocus;
        // Favorites and journal updates can replace the original recipe card while the modal is open.
        if (target && !target.isConnected && state.view === 'smart') {
          target = document.querySelector('#smartGrid [data-open-cocktail="'+CSS.escape(closedId)+'"] a') ||
            document.getElementById('smartBudget');
        }
        if (target && !target.isConnected && state.view === 'cocktails') {
          target = document.querySelector('#cocktailsGrid a[href="#cocktail/' + CSS.escape(closedId) + '"]') ||
            document.getElementById('fLiqueur');
        }
        if(state.view==='smart'&&!target?.isConnected)target=document.querySelector('#smartGrid [data-open-cocktail="'+CSS.escape(closedId)+'"] a')||nightEl('smartBudget');
        target?.focus({ preventScroll: true });
      }
      cocktailReturnFocus = null;
      if (wasOpen && !opts.skipHash && window.location.hash.startsWith('#cocktail/')) {
        const backHash = state.view === 'detail' && state.detailId ? '#liqueur/' + state.detailId : '#' + collectionPath(state.view || 'cocktails');
        history.replaceState(null, '', backHash);
      }
    }

    // ==================== PRICES VLADIVOSTOK ====================
    function renderPriceCell(storeName, cell) {
      let badge = '';
      if (cell.status === 'available') {
        badge = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-[#EEF6F2] text-[#1B4D3E] font-medium">В каталоге</span>`;
      } else if (cell.status === 'hidden') {
        badge = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-[#FBF5E6] text-[#855A0C] font-medium">Цена скрыта онлайн</span>`;
      } else {
        badge = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-[#F2ECE1] text-[#6B655E] font-medium">Нет в каталоге</span>`;
      }
      return `
        <div class="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DA] flex flex-col justify-between gap-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold">${storeName}</span>
            ${badge}
          </div>
          <div>
            ${cell.price
              ? `<div class="font-serif-ed text-2xl font-bold text-[#1A1816]">${cell.price}</div>
                 <div class="text-[11px] text-[#6B655E]">${cell.basePrice ? 'Баз. '+cell.basePrice+' · ' : ''}${cell.volume}</div>`
              : `<div class="text-xs font-medium text-[#524C46]">${cell.statusText}</div>
                 <div class="text-[11px] text-[#6B655E]">Объём: ${cell.volume}</div>`
            }
          </div>
          <p class="text-[11px] text-[#6B655E] leading-snug">${cell.note}</p>
          ${cell.url ? `<a href="${cell.url}" target="_blank" rel="noopener" class="text-[11px] font-medium underline underline-offset-2 text-[#1A1816]">Открыть товар на сайте ↗</a>` : ''}
        </div>`;
    }

    function renderPrices() {
      const f = state.storeFilter;
      const available = f === 'reference' ? LIQUEURS : LIQUEURS.filter(l => PRICES_DATA.some(r => r.liqueurId === l.id));
      if (!available.some(l => l.category === state.priceCat)) state.priceCat = 'all';
      document.querySelectorAll('[data-store-filter]').forEach(b => {
        const active = b.dataset.storeFilter === f;
        b.setAttribute('aria-pressed',active);
        b.classList.toggle('bg-[#1A1816]',active);
        b.classList.toggle('text-white',active);
        b.classList.toggle('bg-white',!active);
      });
      document.querySelectorAll('[data-price-cat]').forEach(btn=>{
        const cat = btn.dataset.priceCat;
        const count = available.filter(x => cat === 'all' || x.category === cat).length;
        btn.hidden = !count;
        btn.textContent = formatCount(count, cat==='all'?'Все':ATLAS_CATEGORIES[cat]);
        const active = cat===state.priceCat;
        btn.setAttribute('aria-pressed',active);
        btn.className = 'price-cat-btn px-3 py-1 rounded-full text-xs font-medium ' +
          (active ? 'bg-[#1A1816] text-white' : 'bg-[#F2ECE1] text-[#524C46]');
      });
      const box = document.getElementById('pricesContainer');
      box.classList.toggle('price-index', f === 'reference');
      if(f === 'reference'){
        box.innerHTML = available.filter(l => state.priceCat==='all'||l.category===state.priceCat).map(l=>{
          const g=l.general, ref=g.priceRef;
          return `<article id="price-${l.id}" class="price-row card-ed">
            <button type="button" data-open-detail="${l.id}">
              <img src="${l.bottleImg}" alt="" loading="lazy">
              <strong>${l.shortName}</strong>
              <span>${bottlePrice(g.priceNum,'≈ ')}</span>
            </button>
            <div><span>${volumeLabel(l)}${ref.detail?' · '+ref.detail:''}</span>
              <a href="${ref.url}" target="_blank" rel="noopener noreferrer">${ref.title} ↗</a>
              <time>${ref.date}</time>
            </div>
          </article>`;
        }).join('');
        return;
      }
      const filteredPrices = PRICES_DATA.filter(row => {
        if (state.priceCat === 'all') return true;
        const l = getLiqueur(row.liqueurId);
        return l && l.category === state.priceCat;
      });
      document.getElementById('pricesContainer').innerHTML = filteredPrices.map(row => {
        const l = getLiqueur(row.liqueurId);
        const cells = [];
        if (f === 'all' || f === 'winelab') cells.push(renderPriceCell('ВинЛаб', row.winelab));
        if (f === 'all' || f === 'kb') cells.push(renderPriceCell('Красное и Белое', row.kb));
        if (f === 'all' || f === 'bristol') cells.push(renderPriceCell('Бристоль', row.bristol));
        return `
          <div class="card-ed p-4 sm:p-5 space-y-3.5">
            <div class="flex items-center justify-between gap-2">
              <button type="button" data-open-detail="${l.id}" class="flex items-center gap-2.5 text-left group">
                <span class="w-3 h-3 rounded-full" style="background:${l.accent};"></span>
                <span class="font-serif-ed text-2xl font-semibold group-hover:underline">${row.name}</span>
              </button>
              <span class="text-[11px] text-[#6B655E]">${row.checkedDate || PRICE_CHECK_DATE}</span>
            </div>
            <div class="grid ${f === 'all' ? 'md:grid-cols-3' : 'grid-cols-1'} gap-3">
              ${cells.join('')}
            </div>
          </div>`;
      }).join('') || '<p class="card-ed p-5 text-sm">Для этой категории пока нет проверенных цен.</p>';
    }

    // ==================== GUIDE RECOMMENDER ====================
    const GUIDE_TASKS = {
      cocktails: {
        pick: 'cointreau',
        alt: 'bols-triple-sec',
        headline: 'Ваш выбор №1 — Cointreau L’Unique',
        text: 'Если вы хотите готовить дома настоящие Margarita, Cosmopolitan, Sidecar и White Lady, Cointreau незаменим благодаря 40% крепости и чистейшему апельсиновому маслу. Bols Triple Sec (38%) — достойная альтернатива, но берите его только если найдёте дешевле Cointreau.'
      },
      aperitif: {
        pick: 'aperol',
        alt: 'bols-cassis',
        headline: 'Ваш выбор №1 — Aperol (или Bols Crème de Cassis для Kir Royale)',
        text: 'Aperol (11% ABV) идеален перед ужином или для дневных встреч — 2 части Aperol, 3 части Prosecco и сплеш содовой. Для более ягодного и элегантного французского аперитива возьмите Bols Crème de Cassis к сухому шампанскому.'
      },
      dessert: {
        pick: 'baileys',
        alt: 'cointreau',
        headline: 'Ваш выбор №1 — Baileys Original Irish Cream',
        text: 'Безоговорочный лидер для десертов, эспрессо, мороженого и неспешного вечера со льдом. Мягкие 17% ABV, свежие ирландские сливки и какао-ванильный шлейф.'
      },
      digestif: {
        pick: 'jagermeister',
        alt: 'cointreau',
        headline: 'Ваш выбор №1 — Jägermeister Original',
        text: '56 растительных компонентов, выдержка в дубе и минимальный сахар (13,2 г/100 мл) делают его идеальным дижестивом после сытного ужина и лучшим ледяным шотом (-18 °C).'
      },
      party: {
        pick: 'passoa',
        alt: 'jagermeister',
        headline: 'Ваш выбор №1 — Passoã Passion Fruit',
        text: 'Мгновенно превращает домашнюю вечеринку в коктейльный бар: Pornstar Martini и Passion Spritz любят почти все за яркую маракуйю, рубиновый цвет и живую кислинку.'
      }
    };

    function renderGuideTask(taskKey) {
      state.guideTask = taskKey;
      document.querySelectorAll('.guide-task-btn').forEach(b => {
        const active = b.dataset.task === taskKey;
        b.classList.toggle('bg-[#1A1816]', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('bg-[#F2ECE1]', !active);
        b.classList.toggle('text-[#1A1816]', !active);
      });
      const g = GUIDE_TASKS[taskKey];
      const l = getLiqueur(g.pick);
      document.getElementById('guideTaskResult').innerHTML = `
        <div class="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <img loading="lazy" decoding="async" src="${l.img}" alt="${l.name}" class="w-full sm:w-36 aspect-[4/3] rounded-xl object-cover shrink-0" />
          <div class="space-y-2">
            <h4 class="font-serif-ed text-2xl font-semibold" style="color:${l.accent};">${g.headline}</h4>
            <p class="text-xs sm:text-sm text-[#4A453F] leading-relaxed">${g.text}</p>
            <button type="button" data-open-detail="${l.id}" class="text-xs font-semibold underline underline-offset-4">Открыть полный обзор ${l.shortName} →</button>
          </div>
        </div>`;
    }

    // ==================== LIGHTBOX & SCROLL REVEAL ====================
    function openLightbox(src, caption) {
      document.getElementById('lightboxImg').src = src;
      document.getElementById('lightboxCaption').textContent = caption || '';
      const m = document.getElementById('lightboxModal');
      m.classList.remove('hidden');
      m.classList.add('flex');
      if (window.__LENIS__) window.__LENIS__.stop();
    }
    function closeLightbox() {
      const m = document.getElementById('lightboxModal');
      if (!m) return;
      m.classList.add('hidden');
      m.classList.remove('flex');
      if (window.__LENIS__) window.__LENIS__.start();
    }

    let revealObserver = null;
    function setupReveals() {
      if (revealObserver) revealObserver.disconnect();
      if (!('IntersectionObserver' in window)) {
        document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
        return;
      }
      revealObserver = new IntersectionObserver(entries => {
        entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); revealObserver.unobserve(e.target); } });
      }, { threshold: 0.08 });
      document.querySelectorAll('.reveal:not(.visible)').forEach(el => revealObserver.observe(el));
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        if (document.getElementById('lightboxModal').classList.contains('flex')) closeLightbox();
        else if (document.getElementById('bartenderModal').classList.contains('flex')) document.getElementById('closeBartenderBtn')?.click();
        else if (document.getElementById('rouletteModal').classList.contains('flex')) document.getElementById('closeRouletteBtn').click();
        else if (document.getElementById('partyPlannerModal').classList.contains('flex')) document.getElementById('closePartyModalBtn').click();
        else if (currentModalCocktailId) closeCocktailModal();
      }
    });
