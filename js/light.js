// Per-frame lighting rig for the two cars: headlight projector, tail glow, sun shadow map, live reflection cube
import * as T from '../lib/three.module.min.js';
/* leaf gaps: tileable noise, ranked so that every grey is equally common (a threshold t lets through 1-t of the light) */
export function makeDapple(){const N=256,a=new Float32Array(N*N);let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;},sm=t=>t*t*(3-2*t);for(const[c,w]of[[14,1],[29,.85],[61,.40]]){const g=new Float32Array(c*c).map(rnd);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*c,v=y/N*c,i=u|0,j=v|0,f=sm(u-i),h=sm(v-j),i1=(i+1)%c,j1=(j+1)%c;a[y*N+x]+=w*((g[j*c+i]*(1-f)+g[j*c+i1]*f)*(1-h)+(g[j1*c+i]*(1-f)+g[j1*c+i1]*f)*h);}}
 const o=Uint32Array.from(a.keys()).sort((p,q)=>a[p]-a[q]),d=new Uint8Array(N*N);o.forEach((k,r)=>{d[k]=r/(N*N)*255.99;});const t=new T.DataTexture(d,N,N,T.RedFormat,T.UnsignedByteType);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.needsUpdate=true;return t;}
export function makeCookie(){const w=256,h=128,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');const im=x.createImageData(w,h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const u=(i+.5)/w*2-1,v=(j+.5)/h*2-1;// v: +1 top of the beam
   let s=0;for(const o of[-.045,.045]){const a=u-o;const cut=.10+(a<0?.0:.0)+Math.max(0,-a)*.10;const e=Math.min(1,Math.max(0,(cut-v)/.055));const hot=Math.exp(-(a*a)/.018-((v+.02)**2)/.010)*1.0,mid=Math.exp(-(a*a)/.12-((v+.12)**2)/.05)*.42,wide=Math.exp(-(a*a)/.42-((v+.34)**2)/.12)*.16;s+=(hot+mid+wide)*e+Math.exp(-(a*a)/.10-(v*v)/.10)*.022;}
   const ed=Math.max(0,1-Math.max(Math.abs(u),Math.abs(v))**8);const q=Math.min(255,Math.round(s*ed*150));const k=(j*w+i)*4;im.data[k]=im.data[k+1]=im.data[k+2]=q;im.data[k+3]=255;}
 x.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.colorSpace=T.NoColorSpace;return t;}
export class Rig{
 constructor(ren,sh,cube){this.r=ren;this.sh=sh;sh.uCookie.value=makeCookie();sh.uDap.value=this.dap=makeDapple();this.slots(2);this.cam=new T.OrthographicCamera(-2.75,2.75,2.75,-2.75,1,46);this.sc=new T.Scene();this.sc.matrixWorldAutoUpdate=false;
  this.pc=new T.PerspectiveCamera(74,2,.2,200);this.cube=new T.WebGLCubeRenderTarget(cube,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});this.cc=new T.CubeCamera(.3,380,this.cube);this.cc.coordinateSystem=ren.coordinateSystem;this.cc.updateCoordinateSystem();this.cc.children.forEach(c=>{c.layers.set(1);});this.base=new T.WebGLCubeRenderTarget(32,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});this.face=0;this.mips=Math.log2(cube)-1.2;this.first=true;}
 head(i,cv,on,k=1){const sh=this.sh,p=sh.uHP.value[i],c=sh.uHC.value[i];if(!on){c.w=0;return;}const h=cv.geo.head[0];const w=new T.Vector3(h[0]+.12,h[1]+.02,0).applyMatrix4(cv.body.matrixWorld),d=new T.Vector3(1,-.030,0).transformDirection(cv.body.matrixWorld);this.pc.position.copy(w);this.pc.up.set(0,1,0);this.pc.lookAt(w.x+d.x,w.y+d.y,w.z+d.z);this.pc.updateMatrixWorld();this.pc.matrixWorldInverse.copy(this.pc.matrixWorld).invert();sh.uHM.value[i].multiplyMatrices(this.pc.projectionMatrix,this.pc.matrixWorldInverse);p.set(w.x,w.y,w.z,0);c.set(1,.93,.82,4300*k*(.16+.84*Math.pow(sh.uNight.value,2.2)));}
 tail(i,cv,k){const g=cv.geo.tail;const w=new T.Vector3(g[0]-.25,g[1]-.1,0).applyMatrix4(cv.body.matrixWorld);this.sh.uTailP.value[i].set(w.x,w.y,w.z,0);this.sh.uTailK.value.setComponent(i,k);}
 /** one square of the shadow picture for every car: two, or three when a second lorry is about */
 slots(n){
  if(this.n===n)return
  this.n=n
  if(this.rt){this.rt.depthTexture.dispose();this.rt.dispose()}
  const dt=new T.DepthTexture(1024*n,1024,T.UnsignedIntType)
  dt.compareFunction=T.LessEqualCompare
  dt.minFilter=dt.magFilter=T.LinearFilter
  // Every receiver samples the depth comparison, never the colour
  // attachment. R8 only needs 1 MiB per slot instead of 4 MiB.
  this.rt=new T.WebGLRenderTarget(1024*n,1024,{
   depthTexture:dt,depthBuffer:true,format:T.RedFormat,type:T.UnsignedByteType
  })
  this.sh.uShT.value=dt
  this.sh.uCarN.value.set(n,1/n)
  for(let i=n;i<3;i++)this.sh.uBlob.value[i].y=-999
 }
 blob(i,cv){
  // Wheel centres already include body roll, track adjustment and suspension travel.
  const E=cv.geo.reach,W=cv.wheels;
  for(let j=0;j<4;j++){
   const hub=W[j].g.position,two=W[j+2]&&j>1&&W[j+2].g.position;/* a pair of axles counts as one long footprint */
   if(two)this.sh.uContact.value[4*i+j].set((hub.x+two.x)/2,(hub.y+two.y)/2-cv.geo.R,(hub.z+two.z)/2,cv.geo.W*2.2);
   else this.sh.uContact.value[4*i+j].set(hub.x,hub.y-cv.geo.R,hub.z,cv.geo.W);
  }
  const g=cv.g,b=this.sh.uBlob.value[i];b.set(g.position.x,g.position.y+.02,g.position.z,E?26:0);const a=-g.rotation.y;this.sh.uBlobF.value[i].set(Math.cos(a),Math.sin(a),E?E[0]-1.72:0,E?E[1]-.62:0);}
 shadows(cars,runner){
  const r=this.r,L=this.sh.uSunDir.value,n=this.n,c=this.cam
  r.setRenderTarget(this.rt);r.setClearColor(0xffffff,1)
  this.rt.scissorTest=false;this.rt.viewport.set(0,0,1024*n,1024)
  r.setRenderTarget(this.rt);r.clear(true,true,false)
  cars.forEach((cv,i)=>{
   if(!cv)return
   const moving=i===0?runner:null
   const p=moving?.focus||cv.g.position,h=cv.geo.reach?5.1:2.75
   if(c.right!==h){c.left=c.bottom=-h;c.right=c.top=h}
   c.position.set(p.x+L.x*20,p.y+.6+L.y*20,p.z+L.z*20)
   c.up.set(0,1,0);c.lookAt(p.x,p.y+.6,p.z);c.updateMatrixWorld()
   c.zoom=moving?h/moving.half:(cv.walker ? .52 : 1)
   c.updateProjectionMatrix()
   const M=this.sh.uShM.value[i]
   M.set(.5/n,0,0,(i+.5)/n,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
   M.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse.copy(c.matrixWorld).invert())
   this.rt.viewport.set(i*1024,0,1024,1024);r.setRenderTarget(this.rt)
   this.cast(cv,moving,c)
  })
 }
 // The same pose casts the directional shadow and both bursts. Once
 // the driver walks away we only need their welded silhouette, even
 // when the camera still sees a distant car across the street.
 cast(cv,moving,c){
  const car=!moving?.alone,walker=moving?.g||cv.walker
  if(car)cv.shadow(true)
  if(car)this.sc.children.push(cv.g)
  if(walker)this.sc.children.push(walker)
  try{this.r.render(this.sc,c)}
  finally{
   this.sc.children.length=0
   if(car)cv.shadow(false)
  }
 }
 // The two brightest shells share the atlas with the moon. Match
 // penumbra width to the world-space coverage of one shadow square.
 blaze(cv,runner){
  const {sh,n,r}=this,S=sh.uFwS.value
  S.x=0
  if(n<3||!cv||!sh.uFwK.value)return
  const P=sh.uFwP.value,C=sh.uFwC.value
  const p=runner?.focus||cv.g.position
  const c=this.fcam??=new T.OrthographicCamera(-2.75,2.75,2.75,-2.75,1,46)
  const d=this.fd??=new T.Vector3()
  c.zoom=runner?2.75/runner.half:.52
  c.updateProjectionMatrix()
  sh.uCarN.value.x=1
  S.set(0,1/n,1,4.25*c.zoom/.52)
  for(let k=0;k<2;k++){
   if(C[k].x+C[k].y+C[k].z<=.012)break
   d.set(P[k].x-p.x,P[k].y-p.y,P[k].z-p.z).normalize()
   c.position.set(p.x+d.x*20,p.y+.7+d.y*20,p.z+d.z*20)
   c.up.set(0,1,0)
   c.lookAt(p.x,p.y+.7,p.z)
   c.updateMatrixWorld()
   const M=sh.uFwM.value[k]
   M.set(.5/n,0,0,(k+1.5)/n,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
   M.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse.copy(c.matrixWorld).invert())
   this.rt.viewport.set((k+1)*1024,0,1024,1024)
   r.setRenderTarget(this.rt)
   this.cast(cv,runner,c)
   S.x=k+1
  }
 }
 // one face per frame keeps reflections moving for a sixth of the cost
 // plain sky cube for the other car while the live cube is being drawn
 skyCube(sky,p){this.cc.position.copy(p);this.cc.updateMatrixWorld(true);const s=new T.Scene();s.matrixWorldAutoUpdate=false;s.children=[sky.mesh];const par=sky.mesh.parent;for(let f=0;f<6;f++){const c=this.cc.children[f];this.r.setRenderTarget(this.base,f);this.r.setClearColor(0,1);this.r.clear(true,true,false);c.matrixWorldInverse.copy(c.matrixWorld).invert();this.r.render(s,c);}s.children=[];sky.mesh.parent=par;}
 reflect(scene,cv,other,all,more,detail,chunks,low){
  if(other)other.u.uEnv.value=this.base.texture
  if(more)more.u.uEnv.value=this.base.texture
  const p=cv.g.position
  this.cc.position.set(p.x,p.y+1.0,p.z)
  this.cc.updateMatrixWorld(true)
  const v=cv.g.visible
  cv.g.visible=false
  const n=all||this.first?6:1
  this.first=false
  try{
   for(let k=0;k<n;k++){
    const f=this.face
    this.face=(f+1)%6
    const c=this.cc.children[f]
    this.r.setRenderTarget(this.cube,f)
    this.r.setClearColor(0,1)
    this.r.clear(true,true,false)
    c.matrixWorldInverse.copy(c.matrixWorld).invert()
    try{
     detail?.begin(chunks,c,true,low,this.cc.position)
     this.r.render(scene,c)
    }finally{
     detail?.end()
    }
   }
  }finally{
   cv.g.visible=v
   if(other)other.u.uEnv.value=this.cube.texture
   if(more)more.u.uEnv.value=this.cube.texture
  }
 }
}
