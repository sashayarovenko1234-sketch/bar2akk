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
    if(right-left<6)continue;
    rows.push({y,center:(left+right)/2,radius:(right-left)/2});
  }
  if(rows.length<h*.6)throw new Error('Bottle outline unavailable');
  return {rows,rgba,w};
}

export function buildPhotoBottle(l,image,envMap) {
  const {rows,rgba,w}=measure(image,l.id);
  const h=rows.length,segments=72,texWidth=segments*10;
  const tint=glassTints[l.id]??0x60381d;
  const rear=[tint>>16,(tint>>8)&255,tint&255];
  const canvas=document.createElement('canvas');
  canvas.width=texWidth; canvas.height=h;
  const ctx=canvas.getContext('2d'),out=ctx.createImageData(texWidth,h);
  const square=l.id==='disaronno',faceted=l.id==='st-germain';
  const power=square?7:2;
  // Keep the square shoulders and the facets of the two decanters.
  function ring(t) {
    const a=2*Math.PI*(t-.5),s=Math.sin(a),c=Math.cos(a);
    const scale=faceted?Math.cos(Math.PI/8)/Math.cos(a-Math.round(a*4/Math.PI)*Math.PI/4):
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
  const material=new THREE.MeshPhysicalMaterial({
    map:texture,roughness:.42,clearcoat:.65,clearcoatRoughness:.11,envMap,envMapIntensity:.46
  });
  material.userData.isGlass=true;
  material.userData.baseRoughness=material.roughness;
  const group=new THREE.Group();
  group.add(new THREE.Mesh(geometry,material));
  return group;
}
