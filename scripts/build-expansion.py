#!/usr/bin/env python3
"""Build the edition expansion from its reviewed compact recipe source."""
from collections import Counter
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
base = json.loads((root / 'data/catalog.json').read_text())
raw = (root / 'data/atlas-expansion.txt').read_text()
profiles = json.loads((root / 'data/drink-profiles.json').read_text())
# Official bottle packshots; Hennessy's is from the brand's press release.
bottle_photo_sources = {
    'kahlua': 'https://www.pernod-ricard.com/en/brands/kahlua',
    'malibu': 'https://www.pernod-ricard.com/en/brands/malibu',
    'disaronno': 'https://disaronno.com/en-gb/products/disaronno-originale/',
    'midori': 'https://www.midori-world.com/',
    'molinari-sambuca': 'https://www.molinari.it/en/the-new-bottle',
    'frangelico': 'https://frangelico.com/en-us/',
    'st-germain': 'https://www.shopuk.stgermainliqueur.com/products/st-germain-elderflower-liqueur',
    'bacardi-carta-blanca': 'https://www.bacardi.com/de/de/our-rums/Carta-Blanca-rum/',
    'tanqueray-london-dry': 'https://www.tanqueray.com/en-gb/tanqueray-london-dry-gin',
    'jameson': 'https://www.pernod-ricard.com/en/brands/jameson',
    'hennessy-vs': 'https://www.prnewswire.com/news-releases/hennessy-introduces-new-packaging-for-very-special-marque-302230034.html',
}
flavor_words = {'citrus':'Цитрусовый', 'fruity':'Фруктовый', 'creamy':'Десертный, округлый', 'bitter':'С горьковатым акцентом', 'herbal':'Травяной или пряный'}
methods = {'B':('Build','Хайбол','Лёгкая','highball'), 'S':('Shake','Купе','Средняя','coupe'), 'T':('Stir','Рокс','Лёгкая','rocks'), 'H':('Build','Термостойкая кружка','Лёгкая','hot')}
base_map = {d['id']:d for d in base['liqueurs']}
new = {}
groups = {}
gid = None
for line in raw.splitlines():
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    if line.startswith('@'):
        gid = line[1:]
        assert gid not in groups, gid
        groups[gid] = []
        continue
    parts = line.lstrip('!').split('|')
    if len(parts) == 11:
        did, cat, name, short, producer, country, abv, style, aroma, color, official = parts
        assert did not in new and did not in base_map, did
        profile = profiles[did]
        new[did] = dict(profile, id=did, category=cat, name=name, shortName=short,
            accent=color, accentDark=color, accentSoft='#F2ECE1', bottlePhotoSource=bottle_photo_sources[did],
            img=f'./assets/bottle_{did}.webp', bottleImg=f'./assets/bottle_{did}.webp',
            general=dict(profile['general'], producer=producer, country=country, type=style,
                         abv=float(abv), abvLabel=abv.replace('.',',')+'% об.'),
            taste=dict(profile['taste'], aroma=aroma),
            sources=[dict(title='Сайт производителя', url=official), *profile['sources']])
    elif len(parts) == 6 and gid:
        groups[gid].append(parts)
    else:
        raise ValueError(f'Некорректная строка: {line}')

assert len(new) == 11, f'new drinks: {len(new)}'
assert set(profiles) == set(new), set(profiles)^set(new)
drinks = base_map | new

def check_profile(drink):
    """Reject missing values, but allow a legitimate zero, e.g. for sugar."""
    did = drink['id']
    g, taste, ratings = drink['general'], drink['taste'], drink['ratings']
    for key in ('abv','kcal','sugar','priceNum','priceMl'):
        assert isinstance(g[key], (int, float)) and g[key] >= 0, (did, key)
    assert min(g['abv'], g['kcal'], g['priceNum'], g['priceMl']) > 0, did
    assert g['priceRef']['url'].startswith('https://') and g['priceRef']['date'], did
    assert drink['subtitle'] and len(drink['gastronomy']) >= 3 and drink['sources'] and drink['history'], did
    assert all(taste.get(k) or taste.get(alias) for k, alias in (
        ('aroma','aroma'), ('initial','attack'), ('mainProfile','profile'),
        ('textureDesc','texture'), ('aftertaste','finish'))), did
    scales = ('sweetness','acidity','bitterness','spiciness','body','aromaIntensity',
              'flavorIntensity','aftertasteLen','freshness','complexity')
    values = [taste['scores'][k] for k in scales]+[taste['fruitiness'], ratings['gastroScore']]
    for key in ('taste','aroma','versatility','cocktails','neat','value'):
        entry = ratings[key]
        assert entry.get('reason') or entry.get('why'), (did,key)
        values.append(entry['score'])
    assert all(isinstance(n, (int,float)) and 0 <= n <= 10 for n in values), did

for drink in drinks.values():
    check_profile(drink)

assert set(groups) == set(drinks), f'Некорректные группы {set(groups)^set(drinks)}'
abv_references = [(r'водка|белый ром|выдержанный ром|джин|коньяк|текила|виски|бурбон|bénédictine',40),
                  (r'красный вермут|сухой вермут|сухой херес',16),
                  (r'просекко|брют|игристое|сухое белое вино',12), (r'сидр',5),
                  (r'chartreuse',55), (r'мараскино',32),
                  (r'ликёр какао|мятный ликёр|ежевичный ликёр|абрикосовый ликёр',24),
                  (r'биттер|ангостура',35)]
carbon = re.compile('содовая|тоник|имбирный эль|имбирное пиво|просекко|брют|игристое|газировка',re.I)
brand = {x['shortName'].casefold():x for x in drinks.values()}
def concentration(i):
    name = i['name'].casefold()
    if i.get('drinkId'):
        return drinks[i['drinkId']]['general']['abv']
    return next((v for pattern,v in abv_references if re.search(pattern,name)),0)

def recipe(did, n, parts):
    name, met, flav, base_ml, more, garnish = parts
    method, glass, difficulty, _ = methods[met]
    if met == 'B' and ('spritz' in name.lower() or 'sparkler' in name.lower()):
        glass = 'Винный бокал'
    ing = [dict(name=drinks[did]['shortName'],amount=f'{int(base_ml)} мл',drinkId=did)]
    for el in more.split(';'):
        label, qty = el.split('=',1)
        item=dict(name=label,amount=qty+' мл' if qty.isdecimal() else qty)
        if label.casefold() in brand:
            item['drinkId'] = brand[label.casefold()]['id']
        ing.append(item)
    gas = [i['name'] for i in ing if carbon.search(i['name'])]
    without_gas = {i['name'] for i in ing if i['name'] not in gas}
    if met == 'S':
        steps = ['Охладите бокал.', 'Соедините в шейкере: '+', '.join(i['name'] for i in ing if i['name'] in without_gas)+'.']
        if any('яичный' in i['name'] for i in ing):
            steps += ['Сначала взбейте без льда, затем добавьте лёд и взбейте ещё раз.']
        else:
            steps += ['Добавьте лёд и взбейте 10–15 секунд.']
        steps += ['Процедите в бокал.']
        if gas: steps += ['Долейте: '+', '.join(gas)+'.']
    elif met == 'T':
        steps = ['Охладите рокс и подготовьте крупный лёд.', 'Смешайте ингредиенты в стакане со льдом; перемешивайте 15–20 секунд.', 'Процедите в рокс.']
    elif met == 'H':
        steps = ['Прогрейте термостойкую кружку горячей водой и вылейте воду.',
                 'Соедините компоненты в кружке без льда. Слегка взбитые сливки, если они есть в рецепте, выложите сверху.']
    else:
        steps = ['Наполните бокал льдом.',
                 'Влейте: '+', '.join(i['name'] for i in ing if i['name'] in without_gas)+'.']
        if gas: steps += ['Долейте: '+', '.join(gas)+'.']
        steps += ['Аккуратно перемешайте.']
    if garnish != 'Нет':
        steps.append('Гарнир: '+garnish+'.')
    liquid=[(int(i['amount'].split()[0]),concentration(i)) for i in ing if re.fullmatch(r'\d+ мл',i['amount'])]
    abv=round(sum(ml*a for ml,a in liquid)/sum(ml for ml,_ in liquid))
    served=abv*({'S':.78,'T':.8,'B':.9,'H':1}[met])
    return dict(id=f'atlas-{did}-{n:02d}', name=name, status='Рецептура Atlas', mainLiqueur=did,
                liqueurs=list(dict.fromkeys(i['drinkId'] for i in ing if i.get('drinkId'))),
                img=f'./assets/cocktails/atlas-{did}-{n:02d}.webp', editorialImage=True,
                ingredients=ing, steps=steps, method=method, glass=glass, garnish=garnish,
                flavor=flavor_words[flav], flavorTag=flav, abv=abv,
                strengthTag='light' if served<13 else 'medium' if served<20 else 'strong', difficulty=difficulty)

added = [recipe(did,n,parts) for did, rows in groups.items() for n,parts in enumerate(rows,1)]
for did,d in new.items():
    d['serving']['cocktails'] = ', '.join(r['name'] for r in added if r['mainLiqueur']==did) + '.'
original = [c for c in base['cocktails'] if c['mainLiqueur'] != 'multi']
all_recipes = original + added
count = Counter(r['mainLiqueur'] for r in all_recipes)
assert len(added)==205 and len(all_recipes)==300 and set(count)==set(drinks) and set(count.values())=={10}, count
assert len({r['id'] for r in all_recipes})==300
assert len({r["img"] for r in all_recipes}) == 300
assert len({r['name'].casefold() for r in added})==len(added)
for item in list(new.values())+added:
    assert (root / item['img'].removeprefix('./')).is_file(), item['img']
(root/'data/expansion.json').write_text(json.dumps(dict(liqueurs=list(new.values()),cocktails=added),ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(drinks)} drinks / {len(all_recipes)} recipes / {len(added)} new; 10 per drink')
