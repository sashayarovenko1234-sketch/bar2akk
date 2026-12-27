// Glass profiles in design units. The cross sections are integrated once so a
// measured volume fills a tapered bowl more slowly as it widens towards the rim.
const Pour=(()=>{
  const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>x*x*(3-2*x);
  const lerp=(a,b,t)=>a+(b-a)*t;
  function profile(type,points,surface,base,stem,ice=0) {
    const top=points[0][0],bottom=points.at(-1)[0],r=points[0][1];
    const radius=y=>{
      if(y<=top)return r;
      for(let j=1;j<points.length;j++){
        const [y0,r0]=points[j-1],[y1,r1]=points[j];
        if(y<=y1)return lerp(r0,r1,(y-y0)/(y1-y0));
      }
      return points.at(-1)[1];
    };
    let volume=0;
    const table=[0];
    for(let y=bottom-.5;y>surface;y--){
      volume+=Math.max(0,radius(y)-4)**2;
      table.push(volume);
    }
    function height(fraction){
      const amount=clamp(fraction)*volume;
      let a=0,b=table.length-1;
      while(b-a>1){
        const m=(a+b)>>1;
        if(table[m]>amount)b=m;else a=m;
      }
      return bottom-a-(amount-table[a])/(table[b]-table[a]||1);
    }
    return {type,points,top,bottom,r,surface,base,stem,ice,radius,height};
  }
  const shapes={
    highball:profile('highball',[[65,68],[318,65],[334,64],[338,61]],94,359,0,3),
    rocks:profile('rocks',[[147,104],[310,98],[326,96],[332,92]],175,359,0,1),
    wine:profile('wine',[[64,74],[98,82],[142,88],[162,87],[183,82],[200,72],[217,56],[231,31],[238,9]],103,359,65,3),
    coupe:profile('coupe',[[107,126],[119,125],[143,119],[162,109],[179,92],[191,72],[201,37],[208,9]],123,359,76),
    flute:profile('flute',[[50,43],[127,42],[192,38],[215,32],[231,18],[236,7]],72,359,55),
    shot:profile('shot',[[157,72],[317,54],[326,51]],177,359,0),
    hot:profile('hot',[[95,87],[289,82],[304,77],[314,69],[322,40]],123,359,71),
    shaker:profile('shaker',[[61,96],[334,64],[341,61]],109,350,0,2)
  };
  const sparkling=/содов|газиров|кола|тоник|имбирн.*(эль|пиво)|шампан|просекко|prosecco|игрист|брют|лимонад|сидр/i;
  const isIce=i=>/л[её]д(?![а-яё])/i.test(i.name);
  const isSide=i=>/отдельно|в шоте/i.test(i.name);
  function shape(c) {
    const glass=c.glass.toLowerCase();
    if(/айриш|термостойк|горячий|горячее/.test(glass+' '+c.name.toLowerCase()))return shapes.hot;
    if(/^купе/.test(glass))return shapes.coupe;
    if(/^рокс/.test(glass))return shapes.rocks;
    if(/^винный/.test(glass))return shapes.wine;
    return shapes[detectGlassType(glass)];
  }
  function millilitres(ing) {
    const p=parseAmount(ing.amount);
    return p.unit==='мл'?(p.val||p.min||0):0;
  }
  function iceCount(c,g) {
    if(g.type==='hot'||!g.ice)return 0;
    const steps=c.steps.join(' ').toLowerCase();
    if(/без льда|безо льда/.test(steps)&&!/(добавьте|заполните|со свежим|наполните).{0,30}л[еёь]д/.test(steps))return 0;
    return g.ice;
  }
  function ingredientTint(ing,main) {
    const n=ing.name.toLowerCase();
    if(/chambord|каркаде|гренадин|малиновый/.test(n))return '#b21d47';
    if(/фиалков/.test(n))return '#ae86d8';
    if(/cuervo|reposado|marnier|drambuie|appleton|eclipse/.test(n))return '#de8b38';
    if(/roku|hendrick|bombay|monkey 47|altos plata|luxardo/.test(n))return '#d9eee1';
    if(/кофе|колд-брю|эспрессо|kahl/.test(n))return '#924724';
    if(/cola|кола|вермут|martini rosso/.test(n))return '#aa4d19';
    if(/молоко|сливки|baileys|белок/.test(n))return '#fff3cf';
    if(/клюкв|вишн|гранат|campari|кампари|гренадин/.test(n))return '#f43d26';
    if(/лайм|лимон|ананас/.test(n))return '#e7dc83';
    if(/midori/.test(n))return '#acc619';
    if(/апельсин|aperol/.test(n))return '#ff9226';
    if(/водка|серебр|джин|gin|трипл|cointreau|silver|blanco|absolut|havana|bacardi|triple sec|сахарн/.test(n)||sparkling.test(n))return '#d9eee1';
    return main;
  }
  function recipe(c) {
    const glass=shape(c),ice=iceCount(c,glass);
    const amounts=c.ingredients.map(i=>isSide(i)?0:millilitres(i));
    const total=amounts.reduce((sum,n)=>sum+n,0);
    const tint=recipeLight(c);
    const recipeColors=getCocktailLiquidColors(c);
    const colors=c.ingredients.map(i=>ingredientTint(i,tint));
    const hot=glass.type==='hot',fizz=c.ingredients.some(i=>sparkling.test(i.name)&&!isSide(i));
    return {c,glass,ice,total,amounts,colors,tint,hot,fizz,layered:recipeColors.layered};
  }

  // This is a visual assembly guide for one serving. Keep carbonation, floats
  // and a side shot out of the shaking vessel.
  function timeline(data){
    const {c,glass,ice,total,amounts,tint,colors,hot,layered}=data;
    const frames=[];
    const strain=!layered&&!hot&&(c.method==='Shake'||c.method==='Blend'||(c.method==='Stir'&&glass.stem));
    let g=strain?shapes.shaker:glass;
    let level=0,cubes=0,fizz=false;
    const garnish=c.garnish&&!/^(нет|без украшения|не требуется)/i.test(c.garnish);
    function scene(kind,label,detail,ms,next=level,count=cubes,color=tint){
      frames.push({kind,label,detail,ms,g,start:level,end:next,from:cubes,to:count,color,fizz,decor:false});
      level=next;cubes=count;
    }
    const addIce=n=>scene('ice',n===1?'Крупный кубик льда':'Добавьте лёд',g===shapes.shaker?'В ёмкость для смешивания':c.glass,1200,level,n);
    if(hot)scene('warm','Прогрейте бокал',c.glass,1250);
    else if(strain&&c.method!=='Blend'&&!/сухо[йг]|без льда/i.test(c.steps.join(' ')))addIce(2);
    else if(!strain&&ice)addIce(ice);
    const after=[],side=[];
    function add(i) {
      const ing=c.ingredients[i];
      if(isIce(ing))return;
      const weight=total?amounts[i]/total:1/c.ingredients.length;
      fizz=fizz||sparkling.test(ing.name);
      scene(weight?'pour':'add',ing.name,ing.amount,weight?1230+Math.round(weight*730):1050,level+weight,cubes,colors[i]);
    }
    // The catalog groups ingredients by base. Use the actual pour order
    // when the recipe explicitly lists what goes in and what tops it off.
    const instructions=c.steps.join(' ').toLowerCase();
    const order=c.ingredients.map((ing,i)=>i);
    if(!strain&&!layered&&instructions.includes('долейте:')){
      const topUp=instructions.split('долейте:')[1].split('.')[0];
      const rank=i=>Number(topUp.includes(c.ingredients[i].name.toLowerCase()));
      order.sort((a,b)=>rank(a)-rank(b));
    }else if(!strain&&!layered&&/долейте|долить/.test(instructions)&&!/(сначала|влейте) (сухое )?(просекко|игрист)/.test(instructions)){
      const rank=i=>sparkling.test(c.ingredients[i].name)?1:0;
      order.sort((a,b)=>rank(a)-rank(b));
    }
    if(c.id==='crimson-sunset-fizz')order.splice(0,4,0,2,3,1);
    if(c.id==='passoa-spritz')order.splice(0,3,1,0,2);
    order.forEach(i=>{
      const ing=c.ingredients[i];
      if(isSide(ing))side.push(ing);
      else if(strain&&(sparkling.test(ing.name)||/красное вино|сверху|флоат/i.test(ing.name)))after.push(i);
      else add(i);
    });
    if(strain){
      if(!cubes&&c.method==='Shake'){
        scene('mix','Взбейте без льда','Шейкер',1050);
        addIce(2);
      }
      const label={Shake:'Взбейте со льдом',Stir:'Перемешайте',Blend:'Взбейте в блендере'}[c.method];
      scene('mix',label,c.method,1700);
      const measured=level;
      g=glass;level=0;cubes=0;
      if(ice)addIce(ice);
      scene('pour',c.method==='Blend'?'Перелейте в бокал':'Процедите в бокал',c.glass,1540,measured,ice,tint);
      after.forEach(add);
    }else if(!layered&&/перемеш|размеш|оборот|ложкой/i.test(c.steps.join(' '))&&!/не перемеш|перемешивать не нужно/.test(c.steps.join(' '))){
      scene('mix','Аккуратно перемешайте',c.method,1450);
    }
    side.forEach(i=>scene('side',i.name,i.amount,1500));
    scene('finish',garnish?'Украсьте бокал':'Готово',garnish?c.garnish:c.name,2000,1);
    frames.at(-1).decor=Boolean(garnish);
    return frames;
  }

  // Shared geometry and drawing primitives. The backing buffer is bounded,
  // independent of the screen's device pixel ratio.
  function grad(ctx,x,y,u,v,stops){
    const paint=ctx.createLinearGradient(x,y,u,v);
    for(const [t,col] of stops)paint.addColorStop(t,col);
    return paint;
  }
  function glow(ctx,x,y,w,h,center,edge='#00000000'){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,center);g.addColorStop(1,edge);
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function ellipse(ctx,x,y,w,h,fill,stroke,lw=1,a=0,b=TAU){
    ctx.beginPath();ctx.ellipse(x,y,Math.max(.001,w),Math.max(.001,h),0,a,b);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.lineWidth=lw;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function path(ctx,points,color,lw=1,fill=null){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    if(color){ctx.lineWidth=lw;ctx.strokeStyle=color;ctx.stroke();}
  }
  function outline(ctx,g,inset=0){
    ctx.beginPath();
    for(const [y,r] of g.points)ctx.lineTo(200+r-inset,y);
    for(let j=g.points.length-1;j>=0;j--){
      const [y,r]=g.points[j];ctx.lineTo(200-r+inset,y);
    }
    ctx.closePath();
  }
  function random(index){
    const r=Math.sin(index*127.1+311.7)*43758.5453;
    return r-Math.floor(r);
  }
  const silver=[[0,'#fff5d4'],[.075,'#79968c70'],[.23,'#fffdee'],[.35,'#c9e6d54d'],[.59,'#dae4dc25'],[.81,'#7c9686b0'],[.9,'#fffae5'],[1,'#be854f']];
  function foundation(ctx,g,tint,level){
    glow(ctx,200,g.base+9,159,16,'#000000cb');
    glow(ctx,204,g.base+11,127,11,tint+'70');
    const r=g.stem||g.radius(g.bottom)+4;
    const chrome=grad(ctx,200-r,0,200+r,0,silver);
    const rim=grad(ctx,200-g.r,0,200+g.r,0,silver);
    if(g.stem){
      ellipse(ctx,200,g.base,r,10,'#c2ffef14',chrome,2);
      ellipse(ctx,200,g.base-4,r-3,7,null,'#ffedc282',1);
      const stem=grad(ctx,189,0,211,0,silver);
      ctx.beginPath();ctx.moveTo(176,g.bottom-6);
      ctx.bezierCurveTo(199,g.bottom+5,195,g.bottom+9,195,g.base-24);
      ctx.quadraticCurveTo(195,g.base-5,143,g.base);
      ctx.quadraticCurveTo(200,g.base+6,257,g.base);
      ctx.quadraticCurveTo(205,g.base-5,205,g.base-24);
      ctx.bezierCurveTo(205,g.bottom+9,201,g.bottom+5,224,g.bottom-6);
      ctx.fillStyle=stem;ctx.fill();
      path(ctx,[[197,g.bottom+3],[197,g.base-10]],'#fffdedc4',1.8);
    }else{
      const b=g.bottom,base=g.base;
      ctx.beginPath();ctx.roundRect(200-r,b-7,2*r,base-b+9,[0,0,10,10]);
      ctx.fillStyle=chrome;ctx.fill();
      ctx.strokeStyle='#fffbda82';ctx.lineWidth=1.2;ctx.stroke();
      ellipse(ctx,200,base-4,r-2,7,'#162b2544',chrome,2);
      ellipse(ctx,200,b+2,r-2,7,level?tint+'a0':'#bccbc32e',chrome,1.2);
    }
    if(g.type==='hot'){
      ctx.beginPath();ctx.moveTo(283,139);ctx.bezierCurveTo(372,125,344,260,280,265);
      ctx.lineWidth=13;ctx.strokeStyle=grad(ctx,284,140,317,261,silver);ctx.stroke();
      ctx.lineWidth=1.4;ctx.strokeStyle='#fff9cd';ctx.stroke();
    }
    ellipse(ctx,200,g.top,g.r,9,'#cfeff00c',rim,1.65);
    outline(ctx,g);
    ctx.fillStyle=grad(ctx,200-g.r,0,200+g.r,0,[[0,'#ddfff473'],[.06,'#102b2780'],[.17,'#f8ffed25'],[.45,'#5d857f09'],[.84,'#e5e3d615'],[.98,'#dbe1d769'],[1,'#141c22a0']]);ctx.fill();
    // Cylindrical glass bends strips of the room behind it. The liquid has
    // a different refractive index and a different mapped horizon.
    ctx.save();ctx.clip();
    ctx.globalAlpha=.6;
    if(room?.complete&&room.naturalWidth){
      const width=room.naturalWidth,height=room.naturalHeight;
      for(let i=0;i<78;i++){
        const t=(i+.5)/78*2-1;
        const theta=Math.asin(t),bend=Math.asin(t/1.52);
        const sx=.5+.46*Math.sin(2*(bend-theta)+bend*.17);
        const lift=height*(.06+.16*t*t);
        ctx.drawImage(room,Math.floor(sx*(width-24)),lift,22,height-lift,
          200-g.r+2*g.r*i/78,g.top,2*g.r/78+1,g.bottom-g.top);
      }
    }
    ctx.restore();
  }
  function liquid(ctx,g,y,amplitude,phase,level,data,frame,clock){
    const {tint,c}=data;
    const r=g.radius(y)-4;
    const wave=u=>Math.sin(phase+u*4.4)*amplitude*(1-u*u*.28)+Math.sin(phase*1.53-u*8)*amplitude*.35;
    const surface=[];
    for(let i=0;i<=36;i++){
      const u=i/18-1;
      surface.push([200+u*r, y+wave(u)-2.5*Math.pow(Math.abs(u),8)]);
    }
    ctx.save();ctx.beginPath();
    for(const [x,sy] of surface)ctx.lineTo(x,sy);
    ctx.lineTo(360,g.bottom+12);ctx.lineTo(30,g.bottom+12);
    ctx.closePath();ctx.clip();
    const topTint=c.id==='atlas-kahlua-03'?'#461509':tint;
    const lowTint=c.id==='atlas-kahlua-03'?'#fbbb49':shadeCocktail(tint);
    const wet=grad(ctx,0,y,0,g.bottom,[[0,topTint+'ea'],[.56,tint+'df'],[.94,lowTint+'ea'],[1,tint+'fa']]);
    ctx.fillStyle=wet;ctx.fillRect(45,g.top-5,310,320);
    if(data.layered){
      const h=g.bottom-g.surface;
      const tones=['#3c1508','#ebcca9','#ee9f41'];
      tones.forEach((col,i)=>{
        const py=g.bottom-h*(i+1)/3;
        ctx.fillStyle=col;ctx.fillRect(100,py,200,h/3+1);
        ellipse(ctx,200,py,g.radius(py),4,col,'#fedb925c');
      });
    }
    if(room?.complete&&room.naturalWidth){
      const W=room.naturalWidth,H=room.naturalHeight;
      ctx.globalCompositeOperation='screen';ctx.globalAlpha=.48;
      for(let i=0;i<60;i++){
        const u=(i+.5)/30-1;
        const sx=.52+.448*Math.sin(-2.3*Math.asin(u)+.65*Math.asin(u/1.33));
        const drop=8*wave(u)+H*.09*u*u+90;
        ctx.drawImage(room,Math.floor(sx*(W-34)),drop,30,H-drop,200-g.r+2*g.r*i/60,g.top,2*g.r/60+1,g.bottom-g.top);
      }
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    }
    if(frame.kind==='pour'&&!data.layered){
      glow(ctx,200+wave(.1),y+14,63,Math.max(46,(g.bottom-y)*.65),frame.color+'a4');
    }
    const a=200-g.r,b=200+g.r;
    ctx.fillStyle=grad(ctx,a,0,b,0,[[0,'#0000008c'],[.065,'#ffd77c31'],[.135,'#482b1480'],[.46,'#fffa910e'],[.75,'#04180960'],[.95,'#ffd67d48'],[1,'#0c090383']]);
    ctx.fillRect(a,g.top,2*g.r,350);
    glow(ctx,183,g.bottom-10,74,47,'#ffe9ac50');
    if(frame.fizz&&level>.015){
      for(let i=0;i<60;i++){
        const seed=random(i);
        const t=(seed+clock*(.15+.32*random(i+20)))%1;
        const py=lerp(g.bottom,y,ease(t)*.5+t*.5);
        const px=200+(random(i*37)-.5)*(g.radius(py)-7)*1.91+2.7*Math.sin(t*12+i);
        const size=(.6+random(i+35)*1.9)*(.5+t*.57);
        ellipse(ctx,px,py,size,size,'#1916073d','#ffffdfad',.62);
        if(size>1.3)ellipse(ctx,px-size*.4,py-size*.45,.68,.58,'#ffffffcd');
      }
    }
    ctx.restore();
    // An elliptical meniscus and travelling surface ripple, clipped to the vessel.
    const mirror=grad(ctx,200-r,y,200+r,y,[[0,'#ffffdab0'],[.27,'#f3dbb871'],[.6,tint+'9d'],[1,'#fffcddc0']]);
    ctx.beginPath();
    surface.forEach(([x,yy],i)=>ctx.lineTo(x,yy-6*Math.sin(i/36*Math.PI)));
    [...surface].reverse().forEach(([x,yy],i)=>ctx.lineTo(x,yy+6*Math.sin(i/36*Math.PI)));
    ctx.closePath();ctx.fillStyle=mirror;ctx.fill();ctx.strokeStyle='#fffbca81';ctx.lineWidth=1.2;ctx.stroke();
    if(frame.fizz){
      const foam=c.id==='atlas-kahlua-03';
      for(let j=0;j<(foam?86:25);j++){
        const t=random(j)*2-1;
        const py=y+wave(t)+4*Math.cos(t*1.57)+random(j+23)*(foam?5:3);
        ellipse(ctx,200+t*r,py,random(j+18)*2.1+.5,1.6,foam?'#ffcd86c2':'#fffdeaaa');
      }
    }
  }

  // Project bevelled transparent cubes in three dimensions. Edges roll into
  // a soft bevel and cut surfaces catch opposite reflections of the backlight.
  function cube(ctx,x,y,side,roll,pitch,yaw,col) {
    ctx.save();ctx.translate(x,y);ctx.rotate(roll);
    const pts=[];
    for(let i=0;i<8;i++){
      const a=i&1?1:-1,b=i&2?1:-1,c=i&4?1:-1;
      const px=a*Math.cos(yaw)-c*Math.sin(yaw);
      const z=c*Math.cos(yaw)+a*Math.sin(yaw);
      const py=b*Math.cos(pitch)+z*Math.sin(pitch),pz=z*Math.cos(pitch)-b*Math.sin(pitch);
      const k=side*.47/(1-pz*.045);
      pts.push([px*k,py*k,pz]);
    }
    const faces=[[0,1,3,2],[6,7,5,4],[5,1,0,4],[6,2,3,7],[0,2,6,4],[7,3,1,5]];
    const grey=['#bbd7e9','#fffcce','#fff4dc','#736441','#deffff','#d9f9ff'];
    for(let i=0;i<6;i++){
      const face=faces[i].map(index=>pts[index]);
      if(face.reduce((sum,p)=>sum+p[2],0)<0)continue;
      const [a,b,c,d]=face;
      ctx.beginPath();ctx.moveTo((a[0]+d[0])/2,(a[1]+d[1])/2);
      for(let j=0;j<4;j++){
        const p=face[j],q=face[(j+1)%4];
        ctx.quadraticCurveTo(p[0],p[1],lerp(p[0],q[0],.17),lerp(p[1],q[1],.17));
        ctx.lineTo(lerp(p[0],q[0],.84),lerp(p[1],q[1],.84));
      }
      ctx.closePath();
      const tone=grey[i];
      ctx.fillStyle=grad(ctx,a[0],a[1],c[0],c[1],[[0,'#fcfffecd'],[.12,tone+'94'],[.33,'#31413759'],[.6,tone+'61'],[.82,col+'63'],[.96,'#ffffff81'],[1,'#fff6bbdb']]);
      ctx.fill();ctx.strokeStyle='#fffcecaf';ctx.lineWidth=1.3;ctx.stroke();
      ctx.save();ctx.clip();
      const mid=[(a[0]+c[0])*.5,(a[1]+c[1])*.5];
      glow(ctx,mid[0],mid[1],side*.45,side*.4,'#e1fff954');
      path(ctx,[[lerp(a[0],b[0],.12),lerp(a[1],b[1],.12)],mid,[lerp(c[0],b[0],.2),lerp(c[1],b[1],.2)]],'#ffffff3f',.82);
      path(ctx,[a,b],'#fffde0cc',3);
      path(ctx,[a,d],'#f4fcfba8',1.8);
      for(let j=0;j<13;j++){
        const u=random(i*42+j),v=random(i*45+j+30);
        const axis=k=>lerp(lerp(a[k],b[k],u),lerp(d[k],c[k],u),v);
        ellipse(ctx,axis(0),axis(1),random(j)*1.2,random(j)*1.2,'#ffffff99');
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function crystal(ctx,g,y,frame,progress,t,wave,tint) {
    const n=frame.to;
    for(let i=0;i<n;i++){
      const size=n===1?101:g.type==='wine'?53:49;
      const drop=i<frame.from?1:clamp((progress-i*.14)*2.15);
      if(!drop)continue;
      const rest=g.bottom-size*.6-i*size*.86;
      const equilibrium=y+size*(.35+(n-1-i)*.8);
      const dest=Math.min(rest,equilibrium);
      const bounce=Math.max(0,drop-.75)*4;
      const py=lerp(-size,dest,Math.min(1,drop*drop/.5625))-Math.sin(Math.PI*bounce)*12;
      const dy=Math.sin(t*2.7+i)*2+wave*.5;
      const px=200+(i%2===0?-1:1)*(n===1?2:23)+Math.sin(t*1.7+i)*2;
      cube(ctx,px,py+dy,size,(i%2?-.25:.16)+.04*Math.sin(t*2)+.53*(1-drop),.32+.04*dy,.27+i*.32,tint);
    }
  }
  function shell(ctx,g,light){
    ctx.save();
    outline(ctx,g);ctx.clip();
    for(const [side,thickness,color] of [[-.94,2,'#181e2077'],[-.88,5,'#fffff569'],[-.81,1.7,'#ffffede3'],[-.74,9,'#fcfff927'],[.76,3,'#ffebc781'],[.9,6,'#ffe9b563'],[.96,2,'#fdfcf8be']]){
      const shine=grad(ctx,0,g.top,0,g.bottom,[[0,'#ffffff09'],[.13,color],[.6,color],[1,'#ffffff14']]);
      path(ctx,g.points.map(([y,r])=>[200+r*side,y]),shine,thickness);
    }
    if(g.type==='rocks'){
      for(let q=-4;q<=4;q++){
        const x=200+q*21;
        path(ctx,[[x-11,329],[x,282+Math.abs(q)*1.7],[x+11,329]],'#ffeeb879',1,'#fce4c51a');
        path(ctx,[[x-6,299],[x+6,326]],'#51371d7a',2);
      }
    }
    if(light){
      for(let i=0;i<72;i++){
        const v=random(i+10),yy=lerp(g.top+14,g.bottom-12,v);
        const x=200+(random(i+18)*2-1)*(g.radius(yy)-6),k=random(i*27)*2.3+.28;
        ellipse(ctx,x,yy,k,k*1.1,'#06242132','#fff9da44',.58);
        ellipse(ctx,x-k*.24,yy-k*.43,k*.41,k*.23,'#fff9dfab');
      }
    }
    ctx.restore();
    const sheen=grad(ctx,200-g.r,g.top,200+g.r,g.bottom,silver);
    const side=g.points.map(([y,r])=>[200-r,y]);
    path(ctx,[...side,...[...side].reverse().map(([x,y])=>[400-x,y])],sheen,2.4);
    ellipse(ctx,200,g.top,g.r,9,null,grad(ctx,200-g.r,0,200+g.r,0,silver),2.6,0,Math.PI);
    ellipse(ctx,200,g.top,g.r-3,7,null,'#ffffdbad',1.15);
  }
  function garnish(ctx,text,g,amount) {
    if(!amount||!text||/^(нет|без украшения)/i.test(text))return;
    const label=text.toLowerCase(),lime=/лайм|огур/.test(label);
    const peel=/цедр|твист/.test(label);
    const lemon=/лимон/.test(label);
    const rind=lime?'#789924':lemon?'#ffcd1b':'#ef6407';
    const fruit=lime?'#daf362':lemon?'#ffea70':/грейпфрут/.test(label)?'#ff8f54':'#ffb033';
    ctx.save();ctx.globalAlpha=amount;
    ctx.translate(200+g.r*(peel ? .38 : .73),g.top+4-47*(1-amount)**2);
    ctx.rotate(.3*(1-amount));
    if(/сол[её]н|соль|соли|ободок/.test(label)){
      for(let j=0;j<93;j++){
        const a=random(j)*Math.PI-1.57;
        ctx.fillStyle=j%3?'#fffce7c9':'#ffffffe6';ctx.fillRect(g.r*(Math.cos(a)-.73),9*Math.sin(a)-5+random(j+33)*5,1.8+random(j+72)*3,2.4);
      }
    }else if(peel){
      ctx.rotate(-.16);
      const shell=grad(ctx,-30,-16,34,8,[[0,rind],[.3,fruit],[.7,rind],[1,fruit]]);
      for(let i=0;i<13;i++){
        ctx.beginPath();ctx.moveTo(-44,2+i*.4);
        ctx.bezierCurveTo(-15,20+i*1.1,-19,-54+i,21,-45+i);
        ctx.quadraticCurveTo(39,-38+i*.42,38,-24+i*.2);
        ctx.lineWidth=2;ctx.strokeStyle=i===12?'#fff1c4':shell;ctx.stroke();
      }
    }else if(/лайм|лимон|апельсин|грейпфрут|огур|мандарин/.test(label)){
      ctx.rotate(-.52);ctx.scale(.86,1);
      ellipse(ctx,0,0,37,37,rind);ellipse(ctx,0,0,33,33,'#fff9c9');
      for(let i=0;i<10;i++){
        ctx.rotate(TAU/10);
        ctx.beginPath();ctx.moveTo(2,1);ctx.arc(0,0,31,.02,TAU/10-.02);ctx.closePath();
        ctx.fillStyle=grad(ctx,0,0,30,6,[[0,fruit],[.76,fruit],[1,rind]]);ctx.fill();
        path(ctx,[[7,3],[28,10]],'#fffdc780',1.8);
      }
      ellipse(ctx,0,0,3,3,'#ffffce');
    }else if(/вишн|ягод|малин|смородин|клюкв|оливк/.test(label)){
      ctx.beginPath();ctx.moveTo(0,1);ctx.quadraticCurveTo(-7,-25,19,-43);ctx.strokeStyle='#779455';ctx.lineWidth=3;ctx.stroke();
      ellipse(ctx,0,1,16,16,/оливк/.test(label)?'#828327':'#9c1020');
      glow(ctx,-6,-6,9,7,'#fff6e2b9');
    }else if(/кофе|з[её]рн/.test(label)){
      ctx.translate(-g.r*.73,20);
      for(let j=0;j<3;j++){
        const x=(j-1)*16,y=j%2?7:-5;
        ellipse(ctx,x,y,10,6,'#492214','#ab6d32');path(ctx,[[x-7,y],[x,y+1],[x+7,y-1]],'#e5b585',1);
      }
    }else if(/мят|базилик|розмарин|лист/.test(label)){
      for(let a=-1;a<=1;a++){
        ctx.save();ctx.rotate(a*.8);ctx.beginPath();ctx.moveTo(0,7);ctx.quadraticCurveTo(-30,-18,0,-46);ctx.quadraticCurveTo(25,-20,0,7);
        ctx.fillStyle=grad(ctx,-12,-30,10,-20,[[0,'#2b8a21'],[.47,'#9bcd45'],[.5,'#488619'],[1,'#214b0e']]);ctx.fill();ctx.restore();
      }
    }
    ctx.restore();
  }

  function paint(ctx,data,frame,progress,clock,still=false) {
    const {g}=frame;
    const t=ease(clamp((progress-.06)/.83));
    const level=lerp(frame.start,frame.end,t),y=g.height(level);
    const motion=still?0:Math.sin(progress*Math.PI);
    const force=frame.kind==='mix'?9:frame.kind==='pour'?6:frame.kind==='ice'?5:.36;
    const wave=motion*force*Math.sin(clock*10.4),amp=still?0:Math.min(g.bottom-y,force*motion+.9);
    const tint=data.tint;
    ctx.save();ctx.scale(ctx.canvas.width/400,ctx.canvas.height/400);
    ctx.clearRect(0,0,400,400);ctx.lineJoin='round';ctx.lineCap='round';
    glow(ctx,200,356,195,40,tint+'5a');
    if(frame.kind==='mix'&&data.c.method==='Shake'){
      ctx.translate(200+wave*3,202+Math.cos(clock*21)*motion*14);
      ctx.rotate(.14*wave/9);ctx.translate(-200,-202);
    }
    foundation(ctx,g,tint,level);
    ctx.save();
    outline(ctx,g,3);ctx.clip();
    if(level>.0003)liquid(ctx,g,y,amp,clock*10,level,data,frame,clock);
    if(frame.kind==='mix'&&data.c.method!=='Shake'&&data.c.method!=='Blend'){
      const u=clock*6;
      path(ctx,[[200+g.r*.53*Math.cos(u),g.bottom-23],[200+g.r*.8*Math.cos(u),g.top-50]],'#e9d39f9c',5);
    }
    ctx.restore();
    // Falling cubes are visible above the rim before impact. Clip their
    // submerged edges to the bowl, keeping the open part above it.
    if(frame.to){
      ctx.save();ctx.beginPath();ctx.moveTo(200-g.r,0);ctx.lineTo(200+g.r,0);
      g.points.forEach(([py,r])=>ctx.lineTo(200+r-2,py));
      [...g.points].reverse().forEach(([py,r])=>ctx.lineTo(200-r+2,py));ctx.closePath();ctx.clip();
      crystal(ctx,g,y,frame,progress,clock,wave,tint);
      if(level>0){ctx.fillStyle=tint+'38';ctx.fillRect(76,y,248,g.bottom-y);}
      ctx.restore();
    }
    if(!still&&frame.kind==='pour'&&progress<.955){
      const x=197+Math.sin(clock*4)*4;
      const bottom=lerp(-8,y+wave*.3,ease(clamp(progress/.12)));
      const start=ease(clamp((progress-.77)/.19))*y;
      const jet=grad(ctx,x-7,0,x+6,0,[[0,'#fff0bb66'],[.13,frame.color],[.44,'#ffffffc0'],[.6,frame.color],[1,'#fff8d865']]);
      if(bottom>start){
        path(ctx,[[x-7,start],[x+6,start],[x+3,bottom],[x-3.5,bottom]],null,0,jet);
        path(ctx,[[x-3,start],[x-2,bottom]],'#fffcd47d',1.2);
      }
      if(progress>.12){
        for(let i=0;i<11;i++){
          const p=(clock*3+random(i))%1;
          const u=(i%2?1:-1)*random(i+16)*g.r*.62;
          ellipse(ctx,x+p*u,y-4*p*(1-p)*random(i+5)*27,.8+random(i)*1.6,1.9,'#fffae0b0');
        }
        ellipse(ctx,x,y,28*motion,4*motion,null,'#fffad693',1.5);
      }
    }
    shell(ctx,g,level&&!data.hot);
    if(frame.kind==='mix'&&data.c.method==='Shake')shakerLid(ctx);
    if(data.hot&&level>.3&&!still){
      for(let i=0;i<4;i++){
        const p=(i/4+clock*.33)%1;
        ctx.save();ctx.globalAlpha=.16*Math.sin(p*Math.PI);ctx.beginPath();ctx.moveTo(166+22*i,y);
        ctx.quadraticCurveTo(212+Math.cos(clock*4+i)*35,y-72*p,189+45*Math.sin(i+clock),y-141*p);
        ctx.lineWidth=7;ctx.strokeStyle='#fff9ec';ctx.stroke();ctx.restore();
      }
    }
    if(frame.decor)garnish(ctx,data.c.garnish,g,ease(clamp(progress*2.7)));
    ctx.restore();
  }
  let room;
  function loadRoom() {
    if(!room){room=new Image();room.src='./assets/room/lounge.webp';}
  }
function shakerLid(ctx){
    const metal=grad(ctx,105,0,295,0,[[0,'#2a342c'],[.04,'#effbef'],[.12,'#8e8d77'],[.21,'#344240'],[.36,'#c7c4a0'],[.41,'#fcf5dd'],[.56,'#828978'],[.77,'#242f2f'],[.9,'#876340'],[.97,'#ffecb6'],[1,'#394639']]);
    ctx.beginPath();ctx.moveTo(105,65);ctx.quadraticCurveTo(117,31,162,28);
    ctx.lineTo(162,9);ctx.quadraticCurveTo(200,2,238,9);ctx.lineTo(238,28);
    ctx.quadraticCurveTo(281,30,295,65);ctx.closePath();
    ctx.fillStyle=metal;ctx.fill();
    ellipse(ctx,200,9,38,4,metal,'#faf1cb',1);
    for(const [w,y,h] of [[40,27,6],[97,59,12],[66,325,15]]){
      ctx.beginPath();ctx.roundRect(200-w,y,2*w,h,3);ctx.fillStyle=metal;ctx.fill();
      path(ctx,[[202-w,y+1],[198+w,y+1]],'#fffae78c',1);
      path(ctx,[[202-w,y+h],[198+w,y+h]],'#231a15',1.8);
    }
  }

  const paths={
    play:'M8 5L19 12L8 19Z', pause:'M9 5V19M15 5V19',
    replay:'M3.5 9A9 9 0 1 1 4 16 M3 3v6h6',
    back:'M15 6l-6 6 6 6', next:'M9 6l6 6-6 6', close:'M6 6l12 12M6 18L18 6'
  };
  const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="${id==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${id==='pause'?3:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
  function controls(){
    return `<button type="button" class="pour-preview" aria-expanded="false">${icon('play')}Приготовление</button>
      <section hidden class="pour-screen" aria-label="Приготовление одной порции">
        <div class="pour-top"><span></span><button type="button" aria-label="Вернуться к фото">${icon('close')}</button></div>
        <canvas aria-hidden="true" width="560" height="560"></canvas>
        <div class="pour-footer">
          <div class="pour-caption" aria-live="polite" aria-atomic="true"><strong></strong><span></span></div>
          <div class="pour-keys">
            <button type="button" aria-label="Предыдущий этап">${icon('back')}</button>
            <button type="button" aria-label="Пауза">${icon('pause')}</button>
            <button type="button" aria-label="Следующий этап">${icon('next')}</button>
          </div>
        </div>
        <div class="pour-segments"></div>
      </section>`;
  }
  let player=null,mini=null,bartender=null;
  function stopLive(){bartender?.stop();bartender=null;}
  function stop(){
    player?.destroy();player=null;
    mini?.stop();mini=null;
    stopLive();
  }
  function context(canvas){
    const ctx=canvas?.getContext?.('2d');
    if(!ctx?.roundRect)return null;
    loadRoom();
    return ctx;
  }
  // The ingredient list and the small recipe diagram use finite, cancellable
  // transitions. Start a new tap at the visible water line, even mid-pour.
  function diagram(box,data){
    const holder=box?.querySelector('.mix-art')?.parentElement;
    if(!holder)return;
    const canvas=document.createElement('canvas');
    const ctx=context(canvas);
    if(!ctx)return;
    canvas.width=canvas.height=352;
    canvas.className='mix-optics';canvas.setAttribute('aria-hidden','true');
    holder.append(canvas);holder.classList.add('has-optics');
    let raf=0,level=0,ice=0;
    function update(end,to,fizz,decor,color,animate){
      cancelAnimationFrame(raf);
      const frame={g:data.glass,start:level,end,from:ice,to,fizz,decor,color,kind:end>level?'pour':'add'};
      const start=performance.now(),ms=Math.abs(end-level)*450+660;
      let last=0;
      function tick(now){
        if(!canvas.isConnected)return;
        const p=animate&&!reducedMotion.matches?clamp((now-start)/ms):1;
        if(p<1)raf=requestAnimationFrame(tick);
        if(p<1&&now-last<32)return;
        last=now;
        paint(ctx,data,frame,p,p*ms*.001,p===1);
        level=lerp(frame.start,end,ease(clamp((p-.06)/.83)));
        if(p>=.75)ice=to;
      }
      tick(start);
    }
    return {update,stop:()=>cancelAnimationFrame(raf)};
  }
  function live(box,c){
    stopLive();
    const data=recipe(c);
    bartender=diagram(box,data);
    const current=bartender,decor=timeline(data).at(-1).decor;
    let last=[];
    return (level,checked,complete,adding)=>{
      if(!current||current!==bartender)return;
      const i=checked.findIndex((v,j)=>v&&!last[j]);
      const fizz=c.ingredients.some((v,j)=>checked[j]&&sparkling.test(v.name)&&!isSide(v));
      const cubes=level||c.ingredients.some((v,j)=>checked[j]&&isIce(v))?data.ice:0;
      const decorated=complete&&decor;
      current.update(level,cubes,fizz,decorated,data.colors[i]||data.tint,adding||last.length>0);
      last=checked;
    };
  }
  function mount(root,c,step){
    stop();
    const data=recipe(c),frames=timeline(data);
    mini=diagram(root.querySelector('#animatedGlassHolder'),data);
    const ratio=step/c.steps.length;
    mini?.update(ratio,data.ice,data.fizz,ratio===1&&frames.at(-1).decor,data.tint,step>1);
    const button=root.querySelector('.pour-preview'),screen=root.querySelector('.pour-screen');
    const ctx=context(screen.querySelector('canvas'));
    if(!ctx){button.hidden=true;return;}
    const get=s=>screen.querySelector(s),close=get('.pour-top button');
    const [back,toggle,next]=screen.querySelectorAll('.pour-keys button');
    const shadowed=[...root.querySelectorAll('.recipe-photo,.photo-arrow,.pour-preview')];
    const bars=frames.map((frame,i)=>{
      const segment=document.createElement('button');
      segment.type='button';
      segment.setAttribute('aria-label',(i+1)+'. '+frame.label);
      segment.onclick=()=>seek(i);
      get('.pour-segments').append(segment);
      return segment;
    });
    let pos=0,elapsed=0,clock=0,raf=0,last=0,playing=false,previousDraw=0;
    const ended=()=>pos===frames.length-1&&elapsed>=frames[pos].ms;
    function draw(){
      const frame=frames[pos],p=clamp(elapsed/frame.ms);
      paint(ctx,data,frame,p,clock,reducedMotion.matches);
      bars[pos].style.setProperty('--played',(p*100).toFixed(1)+'%');
    }
    function sync(){
      const f=frames[pos];
      get('.pour-top span').textContent=`1 порция  ·  ${pos+1} / ${frames.length}`;
      get('.pour-caption strong').textContent=f.label;
      get('.pour-caption span').textContent=f.detail;
      back.disabled=pos===0;next.disabled=pos===frames.length-1;
      bars.forEach((bar,i)=>{
        bar.style.setProperty('--played',i<pos?'100%':'0%');
        bar.setAttribute('aria-current',i===pos?'step':'false');
      });
    }
    function state(on){
      cancelAnimationFrame(raf);playing=on;
      toggle.innerHTML=icon(playing?'pause':ended()?'replay':'play');
      toggle.setAttribute('aria-label',playing?'Пауза':ended()?'Повторить':'Продолжить');
      toggle.hidden=reducedMotion.matches;
      if(on){last=previousDraw=performance.now();raf=requestAnimationFrame(tick);}
    }
    function tick(now){
      if(!playing||!screen.isConnected||screen.hidden)return;
      const dt=Math.max(0,Math.min(now-last,100));
      last=now;clock+=dt/1000;elapsed+=dt;
      if(elapsed>=frames[pos].ms){
        if(ended()){draw();state(false);return;}
        elapsed-=frames[pos].ms;pos++;sync();
      }
      if(now-previousDraw>=32){draw();previousDraw=now;}
      raf=requestAnimationFrame(tick);
    }
    function seek(index){
      if(index<0||index>=frames.length)return;
      pos=index;elapsed=playing?0:frames[pos].ms;
      sync();draw();state(playing);
    }
    back.onclick=()=>seek(pos-1);next.onclick=()=>seek(pos+1);
    toggle.onclick=()=>{
      if(!playing&&ended()){clock=0;pos=0;elapsed=0;sync();draw();}
      state(!playing);
    };
    screen.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close.click();}
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();e.stopPropagation();seek(pos+(e.key==='ArrowRight'?1:-1));
      }
    };
    function visible(show){
      screen.hidden=!show;
      screen.parentElement.classList.toggle('watching',show);
      button.setAttribute('aria-expanded',String(show));
      shadowed.forEach(el=>{el.inert=show;});
    }
    button.onclick=()=>{
      stopRecipeTransition();visible(true);
      clock=0;state(!reducedMotion.matches);seek(0);
      (playing?toggle:close).focus({preventScroll:true});
    };
    close.onclick=()=>{state(false);visible(false);button.focus({preventScroll:true});};
    function pause(){if(playing)state(false);}
    function motion(){if(!screen.hidden){pause();seek(pos);}}
    root.querySelector('#openBartenderModeBtn')?.addEventListener('click',pause);
    document.addEventListener('visibilitychange',pause);
    reducedMotion.addEventListener?.('change',motion);
    player={destroy(){
      cancelAnimationFrame(raf);playing=false;
      document.removeEventListener('visibilitychange',pause);
      reducedMotion.removeEventListener?.('change',motion);
    }};
  }
  document.addEventListener('click',e=>{
    const preview=e.target.closest?.('[data-watch]');
    if(!preview)return;
    openCocktailModal(preview.dataset.watch);
    document.querySelector('#cocktailModalBody .pour-preview')?.click();
  });
  return {mount,live,controls,stop,stopLive,icon};
})();
