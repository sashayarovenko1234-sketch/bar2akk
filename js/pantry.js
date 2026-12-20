// Resolve the two catalog formats once. Availability is evaluated against the current shelf.
const Pantry = (() => {
  const groups = [
    ['cointreau','bols-triple-sec'],
    ['olmeca-silver','espolon-blanco','olmeca-gold'],
    ['beefeater-gin','tanqueray-london-dry'],
    ['bacardi-carta-blanca','havana-club-3'],
    ['jim-beam-bourbon','jack-daniels','jameson'],
    ['jim-beam-apple','jim-beam-honey','jim-beam-bourbon'],
    ['aperol','campari'],
    ['frangelico','disaronno'],
    ['lime-juice','lemon-juice'],
    ['orange','grapefruit','pineapple'],
    ['tonic','soda','ginger'],
    ['cold-brew','coffee'],
    ['simple','honey','agave','vanilla','maple'],
    ['cranberry','pomegranate','cherry','currant'],
    ['apple','pear'],
    ['bubbles','white-wine']
  ];
  // Substitutions preserve millilitres. Only a curated pair can be selected or deep-linked.
  const mixers = {
    'lime-juice':['Сок лайма','lime'], 'lemon-juice':['Сок лимона','lemon'],
    orange:['Апельсиновый сок','orange'], grapefruit:['Грейпфрутовый сок','grapefruit'],
    pineapple:['Ананасовый сок','pineapple'], cranberry:['Клюквенный морс','cranberry'],
    apple:['Яблочный сок','apple'], pear:['Грушевый сок','pear'],
    cherry:['Вишнёвый сок','cherry'],currant:['Черносмородиновый морс','currant'],maple:['Кленовый сироп','maple'],
    pomegranate:['Гранатовый сок','pomegranate'], tonic:['Тоник','tonic'],
    soda:['Содовая','soda'], ginger:['Имбирный эль','ginger_beer'],
    'cold-brew':['Колд-брю','cold-brew'], coffee:['Эспрессо','espresso'],
    simple:['Сахарный сироп','syrup'], honey:['Медовый сироп','honey'],
    agave:['Сироп агавы','agave'], vanilla:['Ванильный сироп','vanilla'],
    bubbles:['Просекко','prosecco',12], 'white-wine':['Сухое белое вино','white_wine',12]
  };
  const names = [
    [/cointreau/,'cointreau'],[/bols triple sec/,'bols-triple-sec'],[/crème de cassis/,'bols-cassis'],
    [/olmeca silver/,'olmeca-silver'],[/olmeca gold/,'olmeca-gold'],[/espol[oò]n/,'espolon-blanco'],
    [/absolut/,'absolut-vodka'],[/jim beam (white|bourbon)/,'jim-beam-bourbon'],
    [/jim beam honey/,'jim-beam-honey'],[/jim beam apple/,'jim-beam-apple'],[/jack daniel/,'jack-daniels'],
    [/havana club/,'havana-club-3'],[/beefeater/,'beefeater-gin'],[/martini rosso/,'martini-rosso'],
    [/campari|кампари/,'campari'],[/baileys/,'baileys'],[/passo[aã]/,'passoa'],[/aperol/,'aperol'],
    [/j[aä]germeister/,'jagermeister'],[/kahl[uú]a/,'kahlua'],[/malibu/,'malibu'],[/амаретто/,'disaronno']
  ];
  const generics = [
    [/текила/,'tequila',40,['olmeca-silver','espolon-blanco','olmeca-gold']],
    [/трипл-сек/,'triple-sec',40,['cointreau','bols-triple-sec']],
    [/водка/,'vodka',40,['absolut-vodka']],
    [/джин/,'gin',40,['beefeater-gin','tanqueray-london-dry']],
    [/(^| )ром($| )/,'rum',40,['havana-club-3','bacardi-carta-blanca']],
    [/коньяк/,'cognac',40,['hennessy-vs']],
    [/виски|бурбон/,'whiskey',40,['jim-beam-bourbon','jack-daniels','jameson']],
    [/красный.*вермут/,'vermouth',16,['martini-rosso']]
  ];
  const secondary = [
    [/amaro nonino/,'amaro'],[/мескаль/,'mezcal'],[/желтый шартрез/,'yellow-chartreuse'],[/зеленый chartreuse/,'green-chartreuse'],
    [/вустерский/,'worcester'],[/табаско/,'tabasco'],[/цветочный мед/,'raw-honey'],[/maraschino|мараскино/,'maraschino'],
    [/мятный ликер/,'mint-liqueur'],[/горячее какао/,'cocoa'],[/персиковое пюре/,'peach-puree'],[/грушевое пюре/,'pear-puree'],
    [/вишневый сок/,'cherry'],[/абрикосовый ликер/,'apricot-liqueur'],[/ликер какао/,'cocoa-liqueur'],
    [/ежевичный ликер/,'blackberry-liqueur'],[/benedictine|bénédictine/,'benedictine'],[/херес/,'sherry'],
    [/нектар гуавы/,'guava'],[/черносмородиновый морс/,'currant'],[/мандариновый сок/,'mandarin'],
    [/персиковый нектар/,'peach'],[/lillet/,'vermouth'],[/пломбир/,'ice-cream'],[/кленовый сироп/,'maple'],
    [/имбирный сироп/,'ginger-syrup'],[/инжирный сироп/,'fig'],[/ревеневый сироп/,'rhubarb'],
    [/сок лайма/,'lime-juice'],[/сок лимона|лимонный сок/,'lemon-juice'],
    [/сок.*грейпфрута|грейпфрутовый сок/,'grapefruit'],[/апельсиновый сок|сок красного апельсина/,'orange'],
    [/ананасовый сок/,'pineapple'],[/клюквенный морс/,'cranberry'],[/яблочный сок/,'apple'],
    [/грушевый сок/,'pear'],[/гранатовый сок/,'pomegranate'],[/тоник/,'tonic'],
    [/грейпфрутовая (содовая|газировка)/,'grapefruit_soda'],[/содовая|газированная.*вода/,'soda'],
    [/имбирн.*(пиво|эль)/,'ginger'],[/колд-брю/,'cold-brew'],[/эспрессо/,'coffee'],
    [/сахарный сироп/,'simple'],[/медовый сироп/,'honey'],[/сироп агавы/,'agave'],[/ванильный сироп/,'vanilla'],
    [/просекко|брют|шампан|игристое|prosecco/,'bubbles'],[/белое вино/,'white-wine'],
    [/^(горячая |чистая )?вода($| )|лед$|^соль|морская соль|цедра|опц/,'basic'],
    [/каркаде|чай/,'tea'],[/кофе/,'espresso'],[/молоко/,'milk'],[/базилик/,'basil'],
    [/розмарин/,'rosemary'],[/^кола/,'cola'],[/виноград/,'grapes'],[/кокосовые сливки/,'coconut'],
    [/пюре маракуйи/,'passion'],[/меланж|белок/,'egg'],[/ангостура|биттер/,'bitters'],
    [/миндальный сироп/,'orgeat'],[/малиновый сироп/,'raspberry'],[/гренадин/,'grenadine'],[/сироп/,'other-syrup'],[/огуречный сок/,'cucumber'],
    [/томатный сок/,'tomato'],[/цветочная вода/,'flower-water'],[/лимонно-лаймов/,'lemonade'],
    [/сидр/,'cider'],[/красное вино/,'red-wine'],[/абсент/,'absinthe']
  ];
  const descriptors=new WeakMap();
  function describe(ing) {
    if(descriptors.has(ing))return descriptors.get(ing);
    const text=normalizeText(ing.name);
    const exact=ing.drinkId||names.find(([re])=>re.test(text))?.[1];
    const spirit=!exact && generics.find(([re])=>re.test(text));
    const key=exact||spirit?.[1]||secondary.find(([re])=>re.test(text))?.[1]||
      ALL_PANTRY_ITEMS.find(p=>p.match.some(m=>text.includes(normalizeText(m))))?.id||text;
    const qty=parseAmount(ing.amount),ml=qty.unit==='мл'?(qty.val||qty.min||0):0;
    const bottles=exact?[exact]:spirit?spirit[3]:[];
    const pantry=exact?(exact==='kahlua'?'kahlua':null):(mixers[key]?.[1]||key);
    const abv=exact?getLiqueur(exact).general.abv:spirit?.[2]||mixers[key]?.[2]||0;
    const alternatives=ml ? [...new Set(spirit?bottles:groups.filter(g=>g.includes(key)).flat())].filter(k=>k!==key) : [];
    const result={key,ml,bottles,pantry,abv,alternatives,optional:key==='basic'||text.includes('опц')};
    descriptors.set(ing,result);
    return result;
  }

  function replacement(key,amount) {
    if(mixers[key])return {name:mixers[key][0],amount};
    const bottle=getLiqueur(key);
    return {name:bottle.shortName,drinkId:bottle.id,amount};
  }

  function inventory(servings=1) {
    const bottles=new Set(state.myBar.liqueurs),pantry=new Set(state.myBar.pantry);
    const used=new Map();
    return ing=>{
      const d=describe(ing);
      if(d.optional||pantry.has(d.pantry))return true;
      for(const id of d.bottles){
        if(!bottles.has(id))continue;
        const needed=(used.get(id)||0)+d.ml*servings;
        const stock=state.myBar.stock?.[id];
        if(Number.isFinite(stock)&&needed>stock)continue;
        used.set(id,needed);
        return true;
      }
      return false;
    };
  }
  function evaluate(c,servings=1) {
    const has=inventory(servings),missing=[],indices=[];
    c.ingredients.forEach((ing,index)=>{
      if(!has(ing)){missing.push(ing.name.split(' (')[0]);indices.push(index);}
    });
    return {missing,indices,canMakeNow:!missing.length,almostReady:missing.length===1};
  }

  function variant(source,choices={}) {
    const base=source.original||source;
    const swaps={},changes=[];
    let delta=0,volume=0;
    const ingredients=base.ingredients.map((ing,i)=>{
      const d=describe(ing);
      volume+=d.ml;
      const key=choices[i];
      if(!d.alternatives.includes(key))return ing;
      const next=replacement(key,ing.amount);
      swaps[i]=key;
      delta+=d.ml*(describe(next).abv-d.abv);
      changes.push({old:ing.name,name:next.name});
      return next;
    });
    if(!changes.length)return base;
    // Keep the published ABV as reference and apply only the difference in pure alcohol.
    const abv=Math.max(0,Math.round((base.abv+delta/volume)*10)/10);
    const steps=base.steps.map(step=>changes.reduce((s,ch)=>{
      const old=ch.old.split(' (')[0].replace(/^свежий |^свежая |^свежевыжатый /i,'');
      const at=s.toLowerCase().indexOf(old.toLowerCase());
      return at===-1?s:s.slice(0,at)+ch.name+s.slice(at+old.length);
    },step));
    return {...base,original:base,swaps,changes,ingredients,steps,abv,
      liqueurs:[...new Set(ingredients.map(i=>i.drinkId||describe(i).bottles[0]).filter(Boolean))]};
  }

  function choicesFor(c,index,servings=1) {
    const base=c.original||c,ing=base.ingredients[index];
    return describe(ing).alternatives.map(key=>{
      const alt=replacement(key,ing.amount);
      const has=inventory(servings);
      c.ingredients.forEach((other,i)=>{if(i!==index)has(other);});
      return {key,name:alt.name,available:has(alt),cost:estimateIngredientCost(alt,1)};
    }).sort((a,b)=>Number(b.available)-Number(a.available)||a.cost-b.cost);
  }

  function fillMissing(c,servings=1) {
    let candidate=c;
    for(const i of evaluate(c,servings).indices) {
      const match=choicesFor(candidate,i,servings).find(option=>option.available);
      if(match)candidate=variant(candidate,{...candidate.swaps,[i]:match.key});
    }
    return candidate;
  }
  function encode(c) {return Object.entries(c.swaps||{}).map(([i,k])=>i+'.'+k).join(',');}
  function decode(c,code) {
    const choices={};
    for(const token of (code||'').slice(0,320).split(',')) {
      if(!/^\d{1,2}\.[a-z0-9-]+$/.test(token))continue;
      const [i,key]=token.split('.');
      choices[i]=key;
    }
    return variant(c,choices);
  }
  function route(c) {
    const code=encode(c);
    return '#cocktail/'+c.id+(code?'?swap='+code:'');
  }
  return {describe,evaluate,variant,choicesFor,fillMissing,encode,decode,route};
})();
