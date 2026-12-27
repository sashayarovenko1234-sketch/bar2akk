// The additional collection has a single cut-out for each bottle. Measure the
// contour, revolve the profile and project the front only once. The unseen
// back is an approximation in tinted glass, without invented back labels.
import * as THREE from './vendor/three.module.min.js';

const glassTints = {
  kahlua:0x26130c, malibu:0xf5f2ee, disaronno:0x9c461d, midori:0x419c15,
  'molinari-sambuca':0xd9e4dc, frangelico:0xa25219, 'st-germain':0xdfb66f,
  'bacardi-carta-blanca':0xc4d2bc, 'tanqueray-london-dry':0x105627,
  jameson:0x414620, 'hennessy-vs':0x802d0e
};

function measure(image,id) {
  const w=image.naturalWidth,h=image.naturalHeight;
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0);
  const rgba=ctx.getImageData(0,0,w,h).data;
  // Skip the gift box to the right of Hennessy and the loose cord on Frangelico.
  const axis=id==='hennessy-vs'?Math.round(w*.224):id==='frangelico'?Math.round(w*.408):null;
  const rows=[];
  for(let y=0;y<h;y++) {
    const start=4*w*y;
    let left=0,right=w-1;
    while(left<w && rgba[start+4*left+3]<120)left++;
    if(axis)right=2*axis-left;
    else while(right>left && rgba[start+4*right+3]<120)right--;
    // The white side panels on the Espolòn packshot are part of the
    // backdrop. Bound the clear shoulder by its actual width.
    if(id==='espolon-blanco'){
      const v=y/h;
      if(v<.21||v>.78)continue;
      const radius=w*(v<.324 ? .065:v<.42 ? .065+(v-.324)*1.01:.162);
      left=Math.max(left,Math.round(w*.5-radius));
      right=Math.min(right,Math.round(w*.5+radius));
    }
    if(right-left<6)continue;
    rows.push({y,center:(left+right)/2,radius:(right-left)/2});
  }
  if(rows.length<h*.42)throw new Error('Bottle outline unavailable');
  return {rows,rgba,w};
}

export function buildPhotoBottle(l,image,envMap) {
  const {rows,rgba,w}=measure(image,l.id);
  const h=rows.length,segments=72,texWidth=segments*10;
  const tint=glassTints[l.id]??(parseInt(l.accent?.slice(1),16)||0x60381d);
  const rear=[tint>>16,(tint>>8)&255,tint&255];
  const canvas=document.createElement('canvas');
  canvas.width=texWidth; canvas.height=h;
  const ctx=canvas.getContext('2d'),out=ctx.createImageData(texWidth,h);
  // A single linear texture carries clearcoat (R), roughness (G) and
  // metallic cap foil (B). Match the label to the visible side of the wrap.
  const mw=texWidth/4,mh=Math.ceil(h/4);
  const surface=new Uint8Array(mw*mh*4);
  const ramp=(a,b,x)=>Math.min(1,Math.max(0,(x-a)/(b-a)));
  const square=/^(disaronno|cointreau|jim-beam-.*|beefeater-gin|jagermeister|jack-daniels|johnnie-walker-black|bombay-sapphire|altos-plata|don-julio-reposado|patron-silver)$/.test(l.id),sides=l.id==='st-germain'?8:l.id==='roku'?6:0;
  const power=square?7:2;
  // Keep the square shoulders and the facets of polygonal bottles.
  function ring(t) {
    const a=2*Math.PI*(t-.5),s=Math.sin(a),c=Math.cos(a);
    const step=2*Math.PI/(sides||1);
    const scale=sides?Math.cos(step/2)/Math.cos(a-Math.round(a/step)*step):
      1/Math.pow(Math.abs(s)**power+Math.abs(c)**power,1/power);
    return {x:s*scale,z:c*scale,blend:Math.max(0,Math.min(1,-c*4))};
  }
  const lookup=Array.from({length:texWidth},(_,i)=>ring((i+.5)/texWidth));
  // Unwrap the visible face. Continue the colour at the sides into the back.
  for(let y=0;y<h;y++) {
    const row=rows[y],r=row.radius*.965;
    const source=x=>4*(w*row.y+Math.round(row.center+r*x));
    const a=source(-.89),b=source(.89);
    const mix=y<h*.18?0:.78;
    const back=rear.map((v,k)=>(rgba[a+k]+rgba[b+k])*.5*(1-mix)+v*mix);
    for(let i=0;i<texWidth;i++) {
      const {x,blend}=lookup[i],p=source(x),q=4*(y*texWidth+i);
      for(let k=0;k<3;k++)out.data[q+k]=rgba[p+k]*(1-blend)+back[k]*blend;
      out.data[q+3]=255;
      if(!(i%4||y%4)){
        const index=((mh-1-y/4)*mw+i/4)*4,t=y/h;
        const cap=1-ramp(.105,.12,t),front=(1-blend)*(1-ramp(.82,1,Math.abs(x)));
        const edge=Math.abs(rgba[p+1]-rgba[source(x*.965)+1]);
        const light=Math.max(rgba[p],rgba[p+1],rgba[p+2])/255;
        const band=ramp(.36,.43,t)*(1-ramp(.84,.9,t))*front;
        const print=band*Math.min(1,.55+.25*light+edge/180);
        const grain=Math.sin(y*63+i*37)*.025;
        surface[index]=255*(.93-.74*print-.51*cap);
        surface[index+1]=255*(.18+.59*print+.29*cap+grain);
        surface[index+2]=255*cap*.47;
        surface[index+3]=255;
      }
    }
  }
  ctx.putImageData(out,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;

  const step=Math.max(2,Math.round(h/144)),scale=3/h;
  const profile=[],v=[];
  function point(y,radius) {
    profile.push(new THREE.Vector2(radius*scale,-1.42+(h-1-y)*scale));
    v.push(1-(y+.5)/h);
  }
  point(h-1,0);
  for(let y=h-1;y>0;y-=step) {
    const radii=rows.slice(Math.max(0,y-2),y+3).map(row=>row.radius).sort((a,b)=>a-b);
    point(y,radii[Math.floor(radii.length/2)]);
  }
  point(0,rows[0].radius); point(0,0);
  const geometry=new THREE.LatheGeometry(profile,segments,-Math.PI,2*Math.PI);
  const {position,uv}=geometry.attributes;
  for(let i=0;i<=segments;i++) {
    const {x,z}=ring(i/segments);
    profile.forEach(({x:r,y},j)=>{
      const idx=i*profile.length+j;
      position.setXYZ(idx,x*r,y,z*r*(square ? .73 : 1));
      uv.setY(idx,v[j]);
    });
  }
  geometry.computeVertexNormals();
  const finish=new THREE.DataTexture(surface,mw,mh,THREE.RGBAFormat);
  finish.magFilter=THREE.LinearFilter;
  finish.minFilter=THREE.LinearMipmapLinearFilter;
  finish.generateMipmaps=true;
  finish.needsUpdate=true;
  const material=new THREE.MeshPhysicalMaterial({
    map:texture,ior:1.52,roughness:.8,roughnessMap:finish,
    metalness:.76,metalnessMap:finish,clearcoat:.74,clearcoatMap:finish,
    clearcoatRoughness:.34,clearcoatRoughnessMap:finish,envMap,envMapIntensity:.55
  });
  material.userData.isGlass=true;
  material.userData.baseRoughness=material.roughness;
  const group=new THREE.Group();
  group.add(new THREE.Mesh(geometry,material));
  return group;
}
