// The lower faces of shop roofs are also used by the on-foot camera.
// Reuse their packed indices. A small moving height field serves the
// walker, shopkeepers and individual rain streaks on both sides of a lip.
// No scene traversal at draw time. No geometry or extra render pass.
import {DataTexture,RedFormat,LinearFilter} from '../lib/three.module.min.js'
const N=96,texel=.20,width=N*texel,inverse=1/texel
const {abs,floor,ceil,min,max}=Math
export class Arcade{
 constructor(parts,packed=null){
  // In surveyed towns the player, crowd and camera share the same
  // ground pack. Only unsurveyed towns rasterise the close shop fronts.
  this.packed=packed
  this.active=!!packed
  if(packed)return
  this.parts=parts
  this.cx=this.cz=Infinity
  this.data=new Uint8Array(N*N)
 }
 refresh(x,y,z){
  if(this.packed)return
  if(!Number.isFinite(x+y+z))return
  if(abs(x-this.cx)<2&&abs(z-this.cz)<2&&abs(y-this.floor)<.79)return
  this.cx=Math.round(x*inverse)*texel
  this.cz=Math.round(z*inverse)*texel
  this.floor=y
  this.x=this.cx-width*.5;this.z=this.cz-width*.5
  const D=this.data
  D.fill(0)
  this.active=false
  for(let m=0;m<this.parts.length;m++){
   const {o,sc,r,P,I,over}=this.parts[m]
   if(abs(o[0]-this.cx)>r+width*.5||abs(o[2]-this.cz)>r+width*.5)continue
   const ox=(o[0]-this.x)*inverse-.5,oz=(o[2]-this.z)*inverse-.5,s=sc*inverse
   for(let j=0;j<over.length;j++){
    const k=over[j],a=I[k]*4
    // Ignore the paving underfoot and the floor of an unrelated storey.
    const h=o[1]+sc*P[a+1]-y
    if(h<1.83||h>10)continue
    const b=I[k+1]*4,c=I[k+2]*4
    const ax=ox+s*P[a],az=oz+s*P[a+2],bx=ox+s*P[b],bz=oz+s*P[b+2],cx=ox+s*P[c],cz=oz+s*P[c+2]
    const x0=max(0,ceil(min(ax,bx,cx))),x1=min(N-1,floor(max(ax,bx,cx)))
    const z0=max(0,ceil(min(az,bz,cz))),z1=min(N-1,floor(max(az,bz,cz)))
    if(x0>x1||z0>z1)continue
    const u=bx-ax,v=bz-az,w=cx-ax,t=cz-az,det=u*t-v*w
    if(abs(det)<1e-6)continue
    const code=Math.round(10*h)
    for(let row=z0;row<=z1;row++){
     const dz=row-az
     for(let col=x0;col<=x1;col++){
      const dx=col-ax,A=(dx*t-dz*w)/det,B=(dz*u-dx*v)/det
      if(min(A,B,1-A-B)<-1e-5)continue
      // The highest cover blocks droplets from all floors beneath it.
      const cell=row*N+col
      D[cell]=max(D[cell],code);this.active=true
     }
    }
   }
  }
  if(this.texture)this.texture.needsUpdate=true
 }
 at(x,y,z){
  if(this.packed)return Number.isFinite(x+y+z)&&this.packed.dry(x,y+1.81,z)?1:0
  if(!this.active||!Number.isFinite(x+y+z)||abs(y-this.floor)>1.2)return 0
  const u=(x-this.x)*inverse-.5,v=(z-this.z)*inverse-.5
  if(u<0||v<0||u>=N-1||v>=N-1)return 0
  const i=floor(u),j=floor(v),k=j*N+i,a=u-i,b=v-j,D=this.data
  // Masks interpolate coverage, never height across a missing tile.
  const h=(y+1.81-this.floor)*10
  return ((D[k]>=h)*(1-a)+(D[k+1]>=h)*a)*(1-b)+
    ((D[k+N]>=h)*(1-a)+(D[k+N+1]>=h)*a)*b
 }
 shoulder(x,y,z){
  if(!Number.isFinite(x+y+z))return 0
  this.refresh(x,y,z)
  if(!this.active)return 0
  return .4*this.at(x,y,z)+.15*(this.at(x-.22,y,z)+this.at(x+.22,y,z)+
   this.at(x,y,z-.22)+this.at(x,y,z+.22))
 }
 bind(U){
  if(this.packed||!this.active)return
  if(!this.texture){
   const t=this.texture=new DataTexture(this.data,N,N,RedFormat)
   t.minFilter=t.magFilter=LinearFilter
   t.needsUpdate=true
  }
  U.roofMap.value=this.texture
  U.roofAt.value.set(this.x,this.z,1/width,this.floor)
 }
 dispose(){this.texture?.dispose()}
}
// Blend a sleeve crossing the drip line. Give it a longer release to
// avoid playing a sequence of reactions at a row of very narrow gaps.
export function roofAt(w,dt,cut){
 const map=w?.people?.street?.arcade,b=w?.body
 if(!map||!b)return 0
 const target=map.shoulder(b.x,b.y,b.z)
 const a=w.cover
 const next=w.cover=cut||a==null?target:a+(target-a)*(1-Math.exp(-dt*(target>a?13:7)))
 return next<.015?0:next>.985?1:next
}
