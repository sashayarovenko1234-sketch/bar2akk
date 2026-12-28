// The full-screen menu works on a snapshot of the results, including the
// recipes below "Show more". Going back keeps the original query and scroll.
const Gallery=(()=>{
  const dialog=nightEl('atlasGallery');
  const at=s=>dialog.querySelector(s);
  const number=n=>String(n).padStart(2,'0');
  let matches=[],items=[],index=0,source=null,returnHash='',hasEntry=false;
  const opened=()=>dialog.hasAttribute('open');
  const find=id=>COCKTAILS.find(c=>c.id===id)||ARCHIVE_COCKTAILS.find(c=>c.id===id);
  const active=()=>items[index];
  const jump=n=>(n+items.length)%items.length;
  const coverOrder=()=>[...coverRecipes.map(r=>find(r.id)),...COCKTAILS.filter(c=>!houseNotes.has(c.id))];
  function results(list){
    matches=list;
    nightEl('browseGallery').disabled=!list.length;
  }
  const selection=id=>matches.some(c=>c.id===id)?matches:null;
  function draw(direction=0){
    const c=active(),length=items.length;
    const pos=number(index+1);
    const color=recipeLight(c);
    dialog.style.setProperty('--beam',color);
    dialog.style.setProperty('--meter',((index+1)/length*100)+'%');
    const portrait=at('.cinema-photo');
    const incoming=new Image();
    incoming.fetchPriority='high';
    incoming.src=recipePhoto(c);
    incoming.alt=c.name+' · подача';
    incoming.draggable=false;
    incoming.decoding='async';
    const old=portrait.querySelector('img');
    // Keep the preceding picture until the next is decoded. A later swipe
    // invalidates this replacement, including when the close button was used.
    const request=++draw.token;
    const show=()=>{
      if(request!==draw.token)return;
      portrait.replaceChildren(incoming);
      if(!reducedMotion.matches&&incoming.animate){
        const dx=direction*38;
        incoming.animate([{opacity:.22,transform:'translateX('+dx+'px) scale(1.055)'},{opacity:1,transform:'none'}],
          {duration:485,easing:'cubic-bezier(.16,.76,.14,1)'});
      }
    };
    if(old&&incoming.decode)incoming.decode().then(show,()=>{
      if(request!==draw.token)return;
      // The next photo was decoded off-DOM. Its errors don't reach document.
      recoverPhoto(incoming);
      incoming.decode().then(show,()=>{incoming.src=c.img;show();});
    });
    else show();
    at('.cinema-count').textContent=pos+' / '+number(length);
    at('.cinema-spirit').textContent=c.mainLiqueur==='multi'?'Классика':getLiqueur(c.mainLiqueur).shortName;
    const title=at('h2');
    title.textContent=c.name;
    title.classList.toggle('long-title',c.name.length>17);
    at('.cinema-notes').textContent=tasteLine(c);
    at('.cinema-facts').textContent=[c.method,'≈ '+knownNumber(c.abv,'%'),prepTime(c).replace('≈ ','')].join('   ·   ');
    const heartBtn=at('.cinema-save');
    heartBtn.dataset.favRecipe=c.id;
    heartBtn.setAttribute('aria-label','Избранное · '+c.name);
    heartBtn.setAttribute('aria-pressed',String(isCocktailFav(c.id)));
    at('.cinema-nav').hidden=length===1;
    const strip=at('.cinema-strip');
    const offset=Math.min(2,Math.floor((length-1)/2));
    const selected=strip.contains(document.activeElement);
    strip.innerHTML=Array.from({length:Math.min(length,5)},(_,slot)=>{
      const step=slot-offset,other=items[jump(index+step)];
      return `<button type="button" class="cinema-mini" data-delta="${step}" aria-label="Показать · ${other.name}" aria-current="${step===0}">
        <img src="${other.img}" draggable="false" alt=""></button>`;
    }).join('');
    if(selected)strip.querySelector('[aria-current=true]').focus({preventScroll:true});
    if(!reducedMotion.matches){
      at('.cinema-caption').animate?.([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],
        {duration:330,easing:'ease-out'});
    }
    if(!currentModalCocktailId&&location.hash.startsWith('#gallery')&&location.hash!=='#gallery/'+c.id){
      history.replaceState(history.state,'','#gallery/'+c.id);
    }
  }
  draw.token=0;
  function shift(step){
    if(!opened()||items.length<2||!step)return;
    index=jump(index+step);draw(Math.sign(step));
  }
  function show(trigger,routeId){
    if(!window.__ATLAS_READY__)return;
    const inside=Boolean(currentModalCocktailId);
    const menu=trigger?.dataset.gallery;
    const id=routeId||currentModalCocktailId;
    if(menu==='results')items=matches.slice();
    else if(menu==='collection')items=Stories.recipes(state.collectionId);
    else if(inside){
      if(state.view==='cocktails'&&selection(id))items=matches.slice();
      else items=recipeSequence(id).map(entry=>{
        const c=find(entry.id);
        return c&&Pantry.decode(c,entry.swap);
      }).filter(Boolean);
      if(displayedRecipe?.id===id)items=items.map(c=>c.id===id?displayedRecipe:c);
    }else if(id&&ARCHIVE_COCKTAILS.some(c=>c.id===id))items=ARCHIVE_COCKTAILS.slice();
    else items=coverOrder();
    if(!items.length)return;
    source=trigger||document.activeElement;
    index=Math.max(0,items.findIndex(c=>c.id===id));
    hasEntry=!inside&&!routeId;
    returnHash=routeId?'#cocktails':location.hash||'#home';
    if(hasEntry)updateUrlHash('#gallery/'+active().id,{atlasGallery:true});
    document.documentElement.classList.add('in-gallery');
    dialog.classList.remove('only-photo');
    at('[data-cinema="expand"]').setAttribute('aria-pressed','false');
    at('[data-cinema="expand"]').setAttribute('aria-label','Только фотография');
    dialog.scrollTop=0;
    draw();
    dialog.showModal();
    at('[data-cinema="close"]').focus({preventScroll:true});
  }
  function hide(){
    draw.token++;
    dialog.close();
    document.documentElement.classList.remove('in-gallery');
    at('.cinema-photo').replaceChildren();at('.cinema-strip').replaceChildren();
    if(source?.isConnected)source.focus({preventScroll:true});
    source=null;items=[];
  }
  function close(){
    if(!opened())return;
    if(hasEntry&&history.state?.atlasGallery){history.back();return;}
    hide();
    if(location.hash.startsWith('#gallery'))history.replaceState(null,'',returnHash);
  }
  function route(raw){
    if(opened()){
      const back=raw===(returnHash.slice(1))||(!raw&&returnHash==='#home');
      hide();
      if(back)return true;
    }
    if(!/^gallery(\/|$)/.test(raw))return false;
    if(currentModalCocktailId)closeCocktailModal({skipHash:true});
    if(state.view!=='cocktails')navigateTo('cocktails',null,{skipHash:true});
    show(null,raw.split('/')[1]||coverRecipes[0].id);
    return true;
  }
  function recipe(play){
    const c=active(),id=c.id;
    const same=currentModalCocktailId===id;
    const replace=Boolean(currentModalCocktailId)||location.hash.startsWith('#gallery');
    hide();
    if(replace&&!currentModalCocktailId&&hasEntry)history.replaceState({atlasRecipe:id},'',location.hash);
    if(!same)openCocktailModal(id,{replace,swap:Pantry.encode(c)});
    if(play){
      nightEl('cocktailModal').firstElementChild.scrollTop=0;
      document.querySelector('#cocktailModalBody .pour-preview')?.click();
    }
  }
  function expand(){
    const full=dialog.classList.toggle('only-photo');
    const button=at('[data-cinema="expand"]');
    button.setAttribute('aria-pressed',String(full));
    button.setAttribute('aria-label',full?'Показать описание':'Только фотография');
  }
  document.addEventListener('click',e=>{
    const trigger=e.target.closest?.('[data-gallery]');
    if(trigger)show(trigger);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();e.stopPropagation();shift(e.key==='ArrowRight'?1:-1);
    }
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
  });
  dialog.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if('delta' in btn.dataset)shift(+btn.dataset.delta);
    if(btn.dataset.cinema==='close')close();
    if(btn.dataset.cinema==='recipe')recipe(false);
    if(btn.dataset.cinema==='play')recipe(true);
    if(btn.dataset.cinema==='expand')expand();
  });
  at('.cinema-save').innerHTML=heart;
  onSwipe(dialog,shift);
  return {results,selection,route};
})();
// The visible bottles and the stock form use the same local inventory.
const Cabinet=(()=>{
  const box=nightEl('myBarShelfBottles'),root=nightEl('bottleCabinet');
  const label=nightEl('cabinetLabel');
  const buttons=[...root.querySelectorAll('[data-shelf-dir]')];
  let owned=[],spot=null;
  function select(id,open=true,move=true){
    const l=owned.find(item=>item.id===id);
    if(!l)return;
    spot=id;
    if(open)renderStock(l);
    root.style.setProperty('--shelf-tone',tint(l));
    for(const b of box.querySelectorAll('[data-stock]')){
      const picked=b.dataset.stock===id;
      b.setAttribute('aria-pressed',String(picked));
      b.setAttribute('aria-expanded',String(picked&&selectedBottle===id));
      if(picked&&move){
        const x=b.offsetLeft+(b.offsetWidth-box.clientWidth)/2;
        if(box.scrollTo)box.scrollTo({left:Math.max(0,x),behavior:reducedMotion.matches?'instant':'smooth'});
        else box.scrollLeft=Math.max(0,x);
      }
    }
    const ml=state.myBar.stock?.[id];
    label.innerHTML=`<div><h4 class="font-serif-ed">${l.shortName}</h4>
        <span>${knownNumber(l.general.abv,'%')} · ${Number.isFinite(ml)?'Осталось '+knownNumber(ml)+' мл':ATLAS_CATEGORIES[l.category]}</span></div>
        <button type="button" class="cabinet-open" data-open-detail="${l.id}">Обзор ${arrowUp}</button>
        <button type="button" class="cabinet-stock" aria-controls="stock" aria-expanded="${selectedBottle===id}">Остаток ${Pour.icon('next')}</button>`;
    label.querySelector('.cabinet-stock').onclick=()=>{
      renderStock(selectedBottle===id?null:l);
      select(id,false,false);
      if(selectedBottle)nightEl('stock').scrollIntoView({block:'nearest',behavior:reducedMotion.matches?'instant':'smooth'});
      label.querySelector('.cabinet-stock').focus({preventScroll:true});
    };
  }
  function advance(dir,focus){
    if(owned.length<2)return;
    const i=owned.findIndex(l=>l.id===spot),l=owned[(i+dir+owned.length)%owned.length];
    select(l.id,Boolean(selectedBottle));
    if(focus)box.querySelector('[data-stock="'+l.id+'"]').focus({preventScroll:true});
  }
  buttons.forEach(b=>b.onclick=()=>advance(+b.dataset.shelfDir,false));
  box.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      spot=e.target.closest('[data-stock]')?.dataset.stock||spot;
      advance(e.key==='ArrowRight'?1:-1,true);
    }
  });
  function render(ids){
    owned=LIQUEURS.filter(l=>ids.has(l.id));
    root.classList.toggle('is-empty',!owned.length);
    nightEl('shelfCountBadge').textContent=(state.myBar.demo?'Пример · ':'Всего · ')+owned.length;
    buttons.forEach(b=>b.disabled=owned.length<2);
    if(!owned.length){
      spot=null;
      box.innerHTML='<button type="button" class="cabinet-add">＋ Выбрать напитки</button>';
      box.querySelector('button').onclick=()=>nightEl('myBarLiqueursGrid').scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
      label.textContent='Выбранные напитки появятся на полке.';
      return;
    }
    const oldScroll=box.scrollLeft;
    box.innerHTML=owned.map(l=>{
      // Normalize the transparent margins in the original pack shots.
      const wide=['disaronno','jagermeister','cointreau','espolon-blanco'].includes(l.id);
      const short=['olmeca-gold','olmeca-silver','jack-daniels','jim-beam-apple','jim-beam-honey','jim-beam-bourbon'].includes(l.id);
      const img=`<img draggable="false" alt="" src="${l.bottleImg||l.img}">`;
      return `<button type="button" data-stock="${l.id}" class="bottle-slot" aria-label="${l.shortName} · остаток и рецепты"
        title="${l.shortName}" aria-controls="stock"
        style="--lift:${wide ? .82 : short ? .89 : 1};--trim:${l.bottlePhotoSource?'1.45%':'4.7%'};--hue:${tint(l)}">
        <span class="bottle-shadow"></span><span class="bottle-standing">${img}</span>
        <span class="bottle-mirror">${img}</span></button>`;
    }).join('');
    const current=selectedBottle||spot;
    const keep=owned.some(l=>l.id===current);
    if(keep)box.scrollLeft=oldScroll;
    select(keep?current:owned[Math.min(Math.floor(owned.length/2),2)].id,false,!keep||Boolean(selectedBottle));
  }
  return {render,select};
})();
// The six axes use the original editorial scores. The measured ABV is
// converted to the same 0–10 scale for the plot only.
const Palate=(()=>{
  function profile(pair){
    const plot=nightEl('tastePlot');
    const chosen=pair.filter(hasProfile);
    const point=(v,i)=>{
      const a=i*Math.PI/3;
      return [180+v*10.4*Math.sin(a),145-v*10.4*Math.cos(a)];
    };
    const points=vals=>vals.map((v,i)=>point(v,i).join(',')).join(' ');
    const labels=[[180,19],[307,84],[307,211],[180,278],[53,211],[53,84]];
    const legends=pair.map((l,i)=>`<details class="chart-key ${i?'other':''}">
        <summary>${l.shortName} · ${knownNumber(l.general.abv,'%')}</summary>
        <p>${hasProfile(l)?valuesFor(l).map((v,j)=>axes[j]+' '+knownNumber(v)).join(' · '):l.taste.mainProfile}</p>
      </details>`).join('');
    if(!chosen.length){plot.innerHTML=legends;return;}
    const paths=pair.map((l,i)=>{
      if(!hasProfile(l))return '';
      const values=valuesFor(l);
      return `<g class="plot-layer ${i?'contrast':''}">
          <polygon class="shape ${i?'other':''}" points="${points(values)}"/>
          ${values.map((v,k)=>{
            const [x,y]=point(v,k);
            return `<circle cx="${x}" cy="${y}" r="3.6" data-axis="${k}"/>`;
          }).join('')}
        </g>`;
    }).join('');
    plot.style.setProperty('--first',tint(pair[0]));
    plot.innerHTML=`<svg viewBox="0 0 360 292" aria-hidden="true">
        <defs>
          <linearGradient id="tasteWash" x1="0" x2=".8" y1="0" y2="1">
            <stop stop-color="var(--trace)" stop-opacity=".54"/><stop offset="1" stop-color="var(--trace)" stop-opacity=".06"/>
          </linearGradient>
        </defs>
        ${[10,8,6,4,2].map(n=>`<polygon points="${points(axes.map(()=>n))}" class="plot-grid"/>`).join('')}
        ${axes.map((name,i)=>{
          const [x,y]=point(10,i);
          return `<path data-axis="${i}" class="spoke" d="M180 145L${x} ${y}"/>`;
        }).join('')}
        ${paths}
        ${axes.map((name,i)=>`<text x="${labels[i][0]}" y="${labels[i][1]}" data-axis="${i}">${name}</text>`).join('')}
      </svg>
      <div class="profile-axis">
        <div>${axes.map((name,i)=>`<button type="button" data-axis="${i}">${name}</button>`).join('')}</div>
        <output></output>
        <div class="score-lines" aria-hidden="true">${chosen.map(()=>'<i></i>').join('')}</div>
      </div>${legends}<small>${profileNote}</small>`;
    function pick(i){
      plot.querySelectorAll('[data-axis]').forEach(node=>{
        const on=+node.dataset.axis===i;
        node.classList.toggle('is-axis',on);
        if(node.tagName==='BUTTON')node.setAttribute('aria-pressed',String(on));
      });
      plot.querySelector('output').textContent=chosen.map(l=>{
        const value=i===3?knownNumber(l.general.abv,'%'):knownNumber(valuesFor(l)[i])+' / 10';
        return l.shortName+'  '+value;
      }).join('   ·   ');
      plot.querySelectorAll('.score-lines i').forEach((el,k)=>el.style.setProperty('--level',valuesFor(chosen[k])[i]*10+'%'));
    }
    plot.querySelectorAll('[data-axis]').forEach(el=>el.onclick=()=>pick(+el.dataset.axis));
    pick(0);
  }

  const modes={
    sweet_bitter:['Сладость','Горечь',l=>l.taste.scores.sweetness,l=>l.taste.scores.bitterness],
    sweet_acidity:['Сладость','Кислотность',l=>l.taste.scores.sweetness,l=>l.taste.scores.acidity],
    abv_intensity:['Крепость, %','Насыщенность',l=>l.general.abv,l=>l.taste.scores.flavorIntensity]
  };
  // Use the nearest clear patch of the plot, keeping all other dots usable.
  function placeLabel(points,cx,cy,w,right,bottom){
    let best;
    for(let dy=34;dy<bottom;dy+=12){
      for(const y of [cy-dy,cy+dy]){
        if(y<29||y>bottom-6)continue;
        for(const shift of [0,-.25,.25,-.47,.47,-.7,.7]){
          const x=Math.max(24+w/2,Math.min(right+12-w/2,cx+shift*w));
          const overlaps=points.filter(p=>Math.abs(p.cx-x)<w/2+10&&Math.abs(p.cy-y)<24).length;
          const cost=overlaps*1000+dy+Math.abs(x-cx)*.74;
          if(!best||best.cost>cost)best={x,y,cost};
        }
      }
      if(best&&best.cost<=dy+12)break;
    }
    return best;
  }
  function map(){
    const svg=nightEl('tasteMapSvg'),info=nightEl('tasteMapInfo');
    const mode=nightEl('tasteMapAxisSelect').value||'sweet_bitter';
    const [xLabel,yLabel,X,Y]=modes[mode];
    const maxX=mode==='abv_intensity'?50:10;
    const compact=innerWidth<660;
    const width=compact?362:620,height=compact?320:387;
    const left=34,right=width-24,top=43,bottom=height-43;
    const mapX=v=>left+v/maxX*(right-left);
    const mapY=v=>bottom-v*(bottom-top)/10;
    const positions=[];
    // The thin leader goes to the exact value when the dots coincide.
    for(const l of LIQUEURS){
      if(!Number.isFinite(X(l))||!Number.isFinite(Y(l)))continue;
      const x=mapX(X(l)),y=mapY(Y(l));
      let cx=x,cy=y;
      for(let j=1;j<=360;j++){
        if(positions.every(p=>Math.hypot(cx-p.cx,cy-p.cy)>(compact?21:26)))break;
        const r=Math.sqrt(j)*6.5;
        cx=Math.min(right,Math.max(left,x+Math.cos(j*2.4)*r));
        cy=Math.min(bottom,Math.max(top,y+Math.sin(j*2.4)*r));
      }
      positions.push({l,x,y,cx,cy});
    }
    function choose(id,focus){
      const p=positions.find(p=>p.l.id===id)||positions[0];
      if(!p)return;
      const {l:cur,x,y,cx,cy}=p;
      selectedTasteMapId=cur.id;
      const label=cur.shortName;
      const w=Math.min(width-20,Math.max(label.length*7.7+24,80));
      const {x:tagX,y:tagY}=placeLabel(positions,cx,cy,w,right,bottom);
      const nx=v=>knownNumber(v,maxX===50?'%':' / 10');
      svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
      svg.innerHTML=`<defs>
          <radialGradient id="mapGlow"><stop stop-color="${tint(cur)}" stop-opacity=".23"/><stop offset="1" stop-color="${tint(cur)}" stop-opacity="0"/></radialGradient>
        </defs>
        <circle cx="${x}" cy="${y}" r="110" fill="url(#mapGlow)"/>
        <text x="8" y="16">${yLabel} ↑</text><text x="${right}" y="${height-4}" text-anchor="end">${xLabel} →</text>
        ${[0,2,4,6,8,10].map(v=>`<path class="map-grid" d="M${mapX(v*maxX/10)} ${top} V${bottom} M${left} ${mapY(v)} H${right}"/>
          <text x="${left-17}" y="${mapY(v)+4}" text-anchor="middle">${v}</text>
          <text x="${mapX(v*maxX/10)}" y="${bottom+21}" text-anchor="middle">${v*maxX/10}</text>`).join('')}
        <path class="crosshair" d="M${left} ${y}H${x}V${bottom}"/>
        <path class="map-guide" d="M${cx} ${cy}L${tagX} ${tagY}"/>
        ${positions.map(o=>o.x===o.cx&&o.y===o.cy?'':`<path class="map-line" d="M${o.x} ${o.y}L${o.cx} ${o.cy}"/>`).join('')}
        ${positions.map(o=>{
          const on=o===p;
          return `<g class="taste-dot" data-taste-dot="${o.l.id}" role="button" tabindex="0" aria-pressed="${on}"
            aria-label="${o.l.shortName} · ${xLabel} ${knownNumber(X(o.l))} · ${yLabel} ${knownNumber(Y(o.l))}">
            <title>${o.l.shortName}</title>
            <circle cx="${o.cx}" cy="${o.cy}" r="${compact?11:13}" fill="transparent"/>
            <circle cx="${o.cx}" cy="${o.cy}" r="${on?8.5:compact?6:7}" fill="${tint(o.l)}" class="map-dot"/>
          </g>`;
        }).join('')}
        <g pointer-events="none" class="map-selection">
          <circle cx="${cx}" cy="${cy}" r="11.5"/>
          <rect x="${tagX-w/2}" y="${tagY-13}" width="${w}" height="26" rx="13"/>
          <text x="${tagX}" y="${tagY+4}" text-anchor="middle">${label}</text>
        </g>`;
      svg.querySelectorAll('[data-taste-dot]').forEach(dot=>{
        dot.onclick=()=>choose(dot.dataset.tasteDot,'dot');
        dot.onkeydown=e=>{
          if(e.key==='Enter'||e.key===' '){e.preventDefault();dot.onclick();}
        };
      });
      const neighbors=positions.map(o=>o.l).filter(l=>l!==cur).map(l=>{
        const a=l.taste.scores,b=cur.taste.scores;
        return {l,dist:Math.hypot(...['sweetness','bitterness','acidity','spiciness'].map(k=>a[k]-b[k]),(l.general.abv-cur.general.abv)/8)};
      }).sort((a,b)=>a.dist-b.dist).slice(0,2);
      info.innerHTML=`<div class="map-choice">
          <img alt="" src="${cur.bottleImg||cur.img}">
          <div><select aria-label="Напиток на карте">${positions.map(({l})=>`<option value="${l.id}" ${l===cur?'selected':''}>${l.shortName}</option>`).join('')}</select>
          <div class="map-values"><span>${xLabel}<b>${nx(X(cur))}</b></span><span>${yLabel}<b>${knownNumber(Y(cur))} / 10</b></span></div></div>
        </div><p>Близкие по вкусу</p>
        ${neighbors.map(({l})=>`<button type="button" data-taste-pick="${l.id}"><i style="background:${tint(l)}"></i>${l.shortName}<span>${knownNumber(l.general.abv,'%')}</span></button>`).join('')}
        <button type="button" data-open-detail="${cur.id}">Обзор ${cur.shortName} ${arrowUp}</button>`;
      info.querySelector('select').onchange=e=>choose(e.target.value,'list');
      info.querySelectorAll('[data-taste-pick]').forEach(b=>b.onclick=()=>choose(b.dataset.tastePick,'list'));
      if(focus==='dot')svg.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      if(focus==='list')info.querySelector('select').focus({preventScroll:true});
    }
    choose(selectedTasteMapId);
  }
  return {profile,map};
})();
