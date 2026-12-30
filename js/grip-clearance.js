// Metres in the driver's frame. Read each bind mesh once, never read
// vertices back from the GPU in play. Both hands use the same mesh.
import {FINGERS,TIP} from './finger-joints.js'

const {max,min,sqrt,abs}=Math
const limit=(v,lo,hi)=>max(lo,min(hi,v))
const wheels=new WeakMap(),hands=new WeakMap(),sleeves=new WeakMap()
function measured(cache,mesh,attribute,scan){
 const data=mesh?.geometry?.attributes?.[attribute]
 if(!data)return
 const scale=mesh.material.uniforms.sc.value
 let profile=cache.get(data)
 if(profile?.scale!==scale){
  profile=scan(data,scale)
  profile.scale=scale
  cache.set(data,profile)
 }
 return profile
}
function palm(v,k){
 let minY=1,maxY=-1
 const pad=[0,0,0,0]
 for(let i=0;i<v.count;i++){
  const x=v.getX(i)*k,y=v.getY(i)*k,z=v.getZ(i)*k
  // Metacarpals only, excluding the thumb and the flared cuff.
  if(z>=-.008&&z<.012&&x>.039){
   minY=min(minY,y)
   maxY=max(maxY,y)
  }
  if(y>.036||z>=-.013)continue
  let j=0,nearest=1
  for(let n=0;n<4;n++){
   const line=FINGERS[n].line
   const d=abs(y-line[0]-z*line[1])
   if(d<nearest){nearest=d;j=n}
  }
  // Cross section centred 13 mm beyond the last knuckle. Keep the
  // outer radius for clearance, not the compressed contact surface.
  const f=FINGERS[j],p=f.joints[2],d=f.way
  const a=x-p[0],b=y-p[1],c=z-p[2]
  const along=a*d[0]+b*d[1]+c*d[2]
  if(along>.010&&along<.016)pad[j]=max(pad[j],a*a+b*b+c*c-along*along)
 }
 return {width:maxY>minY?maxY-minY:.084,pad:pad.map((n,i)=>n?limit(sqrt(n),.005,.012):TIP[i])}
}
function sleeve(v,k){
 let bound=0
 for(let i=0;i<v.count;i++){
  const z=v.getZ(i)*k
  if(z>.010&&z<.072)bound=max(bound,v.getX(i)**2+v.getY(i)**2)
 }
 return {radius:bound?sqrt(bound)*k:.046}
}
function wheel(v,k){
 let outer=0,bottom=1,top=-1,front=-1
 for(let i=0;i<v.count;i++){
  const x=v.getX(i)*k,y=v.getY(i)*k,r=x*x+y*y
  outer=max(outer,r)
  // Between the hub and the leather. Preserve the actual offset of
  // the crossbar, which can be below the axle on older wheels.
  if(abs(x)>.090&&r<.151*.151){
   bottom=min(bottom,y)
   top=max(top,y)
   front=max(front,v.getZ(i)*k)
  }
 }
 return {radius:sqrt(outer),bottom,top,front}
}
export function hoopProfile(cab){
 return measured(wheels,cab.p?.wheel,'position',wheel)
}
export function gripProfile(cab){
 const shape=cab.hands?.handShape?.value
 const fingers=measured(hands,cab.p?.handL,'aP3',palm)
 const cloth=measured(sleeves,cab.p?.slL,'position',sleeve)
 const rim=hoopProfile(cab)
 if(!shape||!fingers||!cloth||!rim)return
 const cached=cab.gripFit
 if(cached&&cached.fingers===fingers&&cached.cloth===cloth&&cached.rim===rim&&cached.shape.equals(shape))return cached
 const width=fingers.width*shape.x
 const cuff=cloth.radius*shape.z
 const pads=fingers.pad.map(n=>n+.001*shape.y)
 const pad=max(...pads)
 const lip=limit(rim.radius-cab.h.RR,.014,.018)
 return cab.gripFit={rim,cloth,fingers,shape:shape.clone(),width,cuff,pads,pad,lip}
}
