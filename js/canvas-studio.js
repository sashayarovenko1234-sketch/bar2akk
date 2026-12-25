// Fallback for phones and browsers without WebGL 2. Draw the same indexed
// bottle profile in perspective, with a CPU depth buffer and UV interpolation.
export function canvasStudio(){
  const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d');
  const layer=document.createElement('canvas'),surface=layer.getContext('2d');
  let width,height,depth,image,x,y,invZ,bright,shine,tex,tw,th;
  let previous='',previousTime=0;
  function setSize(w,h){
    const scale=Math.min(1.7,680/h,Math.sqrt(525000/(w*h)));
    width=domElement.width=layer.width=Math.ceil(w*scale);
    height=domElement.height=layer.height=Math.ceil(h*scale);
    image=surface.createImageData(width,height);
    depth=new Float32Array(width*height);
    previous='';
  }
  function prepare(mesh){
    const map=mesh.material.map.image;
    tw=map.width;th=map.height;
    tex=map.getContext('2d').getImageData(0,0,tw,th).data;
    const size=mesh.geometry.attributes.position.count;
    [x,y,invZ,bright,shine]=Array.from({length:5},()=>new Float32Array(size));
  }

  function render(scene,camera,group,mode,glints,frost,time){
    const angle=group.rotation;
    const stamp=[angle.x.toFixed(4),angle.y.toFixed(4),camera.position.z.toFixed(3),mode,glints,frost].join('/');
    if(previous===stamp||previous&&time-previousTime<32)return;
    previous=stamp;previousTime=time;
    const mesh=group.children[0],geo=mesh.geometry;
    if(!tex)prepare(mesh);
    const {position,normal,uv}=geo.attributes,idx=geo.index.array;
    const f=height*.5*camera.projectionMatrix.elements[5];
    group.updateMatrix();
    const m=group.matrix.elements;
    const bar=mode==='bar',sun=mode==='sunset';
    const palette=bar?[1.1,.94,.87]:sun?[1.12,.91,.74]:[1,1,1];
    let bottom=0;
    for(let i=0;i<position.count;i++){
      const a=position.getX(i),b=position.getY(i),c=position.getZ(i);
      const z=1/(camera.position.z-m[2]*a-m[6]*b-m[10]*c);
      invZ[i]=z;
      x[i]=width*.5+f*(m[0]*a+m[4]*b+m[8]*c)*z;
      y[i]=height*.5-f*(m[1]*a+m[5]*b+m[9]*c-camera.position.y)*z;
      bottom=Math.max(bottom,y[i]);
      const p=normal.getX(i),q=normal.getY(i),r=normal.getZ(i);
      const nx=m[0]*p+m[4]*q+m[8]*r,ny=m[1]*p+m[5]*q+m[9]*r,nz=m[2]*p+m[6]*q+m[10]*r;
      const light=Math.max(0,.68*nz-.3*nx+.74*ny);
      bright[i]=.68+.46*light;
      const edge=(1-Math.max(nz,0))**3;
      const strip=Math.exp(-250*(nx+.76)**2)+.84*Math.exp(-355*(nx-.84)**2);
      shine[i]=(glints?1:.32)*(99*strip+88*edge+17*Math.max(0,ny));
    }
    const out=image.data;
    out.fill(0);depth.fill(0);
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k],b=idx[k+1],c=idx[k+2];
      const x0=x[a],y0=y[a],dx1=x[b]-x0,dy1=y[b]-y0,dx2=x[c]-x0,dy2=y[c]-y0;
      const area=dx1*dy2-dy1*dx2;
      if(area>=-.00001)continue;
      const l=Math.max(0,Math.ceil(Math.min(x0,x[b],x[c]))),r=Math.min(width-1,Math.floor(Math.max(x0,x[b],x[c])));
      const t=Math.max(0,Math.ceil(Math.min(y0,y[b],y[c]))),d=Math.min(height-1,Math.floor(Math.max(y0,y[b],y[c])));
      for(let py=t;py<=d;py++)for(let px=l;px<=r;px++){
        const w1=((px-x0)*dy2-(py-y0)*dx2)/area;
        const w2=((py-y0)*dx1-(px-x0)*dy1)/area;
        const w0=1-w1-w2;
        if(Math.min(w0,w1,w2)<-1e-5)continue;
        const u0=w0*invZ[a],u1=w1*invZ[b],u2=w2*invZ[c],z=u0+u1+u2;
        const key=py*width+px;
        if(z<=depth[key])continue;
        depth[key]=z;
        const u=(u0*uv.getX(a)+u1*uv.getX(b)+u2*uv.getX(c))/z;
        const v=1-(u0*uv.getY(a)+u1*uv.getY(b)+u2*uv.getY(c))/z;
        const offset=4*(Math.round(u*(tw-1))+tw*Math.round(v*(th-1)));
        const energy=w0*bright[a]+w1*bright[b]+w2*bright[c];
        const glint=w0*shine[a]+w1*shine[b]+w2*shine[c];
        const ice=frost ? .14+.18*((Math.imul(offset,2654435761)>>>0)/4294967296):0;
        for(let channel=0;channel<3;channel++){
          const ray=glint*(channel===2?(bar?1.35:.8):1);
          const base=tex[offset+channel]*energy*palette[channel];
          out[key*4+channel]=(base+ray)*(1-ice)+(221+channel*16)*ice;
        }
        out[key*4+3]=255;
      }
    }
    surface.putImageData(image,0,0);
    ctx.drawImage(scene.background.image,0,0,width,height);
    ctx.save();ctx.translate(width/2,bottom);ctx.scale(1,.11);
    const shade=ctx.createRadialGradient(0,0,0,0,0,height*.27);
    shade.addColorStop(0,'#000000ba');shade.addColorStop(1,'#00000000');
    ctx.fillStyle=shade;ctx.fillRect(-width,-height,width*2,height*2);ctx.restore();
    ctx.drawImage(layer,0,0);
  }
  function dispose(){domElement.width=layer.width=1;tex=depth=image=null;}
  return {domElement,setSize,render,dispose};
}
