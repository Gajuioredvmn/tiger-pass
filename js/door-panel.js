// Surface of a relaxed / half-closed / wrapped hand, sampled from
// the same finger tracks as the vertex shader. Keep only the outside
// points. No mesh raycast or full-body deformation required per frame.
import * as T from '../lib/three.module.min.js'
import {doorArm,doorElbow} from './door-arm.js'
import {steeringArm} from './door-motion.js'
const hands=new WeakMap()
const V=()=>new T.Vector3()
const {clamp,smoothstep}=T.MathUtils
function palm(actor,n){
 let set=hands.get(actor)
 if(!set){set={};hands.set(actor,set)}
 if(set[n])return set[n]
 const {bones,weights,position,grip,arc}=actor.body.attributes
 const rays=[]
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)
  if(x||y||z)rays.push({x,y,z})
 // Also keep the edge of the knuckle above the fingertips. These
 // finer rays only affect the hand reaching towards the driver's door.
 if(n===10)for(const x of [-.6,-.2,0,.2,.6])for(const y of [-.5,-.2,.2,.5])rays.push({x,y,z:-1})
 const peak=new Float32Array(3*rays.length).fill(-Infinity)
 const best=new Int32Array(peak.length).fill(-1)
 const relax=[.09,.42,.81]
 for(let i=0;i<bones.count;i++){
  if(bones.getX(i)!==n||weights.getX(i)<232)continue
  let k=0
  for(const t of relax){
   const a=t*.001,b=t*(1-t)*4/3000
   const x=position.getX(i)/16000+a*grip.getX(i)+b*arc.getX(i)
   const y=position.getY(i)/16000+a*grip.getY(i)+b*arc.getY(i)
   const z=position.getZ(i)/16000+a*grip.getZ(i)+b*arc.getZ(i)
   for(const r of rays){
    const d=r.x*x+r.y*y+r.z*z
    if(d>peak[k]){peak[k]=d;best[k]=i}
    k++
   }
  }
 }
 const hull=[]
 for(const i of new Set(best))if(i>=0)hull.push([
   V().fromBufferAttribute(position,i).multiplyScalar(1/16000),
   V().fromBufferAttribute(grip,i).multiplyScalar(.001),
   V().fromBufferAttribute(arc,i).multiplyScalar(4/3000)
 ])
 return set[n]=hull
}

// Approach the inside of the moving door with the pads of the fingers.
// Re-solve the elbow with the same length and keep the wrist relaxed.
export function reachPanel(w,n,wrist,pole,hand,limit,meet,guard,t,out=false){
 const f=w.figure
 if(n===14)pole=steeringArm(f,wrist,pole,t,out)
 const solve=aim=>{
  const elbow=doorElbow(f,n,aim,pole,t,out)
  f.limb(n,aim,elbow,hand.clone(),limit)
  doorArm(f,n,t,out)
 }
 if(guard<=0)return solve(wrist)
 const d=w.door.spec,axis=V().set(-Math.sin(w.angle),0,Math.cos(w.angle))
 const finger=f.U.handBend.value.getComponent(+(n===14))
 const samples=palm(f.actor,n+2),v=V()
 // Beltline strip and armrest project inboard of the door card.
 // Their heights follow the actual glass base, including the low coupe.
 const belt=w.car.geo.cab[1],sn=Math.sin(w.angle),cs=Math.cos(w.angle)
 const lower=d.width-.13,split=lower<.706?d.bottom+.8125*(d.top-d.bottom)+.018:d.top-.179
 const o=d.pivot.z-axis.dot(d.pivot)
 const tab=out&&n===8?smoothstep(t,.431,.573)*(1-smoothstep(t,.701,1.041)):0
 const pad=!out&&n===8?smoothstep(t,2.941,3.176)*(1-smoothstep(t,3.891,4.219)):0
 const height=d.top-d.bottom,spanX=d.front-d.rear
 const ribbon=pad&&w.view.cabin?.p?.race?.visible
 const press=pad*(ribbon&&w.car.id==='okami'?.006:.009)+tab*(w.car.id==='tsubame'?.009:w.car.id==='rusa'?.0145:.0125)
 const aim=wrist.clone(),shoulder=f.actor.joints[n][0].clone().applyMatrix4(f.m[2])
 const length=f.actor.lengths[n]+f.actor.lengths[n+1]
 for(let i=0;i<3;i++){
  solve(aim)
  if(i===2)break
  let gap=1
  for(const [p,g,a] of samples){
   v.copy(p).addScaledVector(g,finger).addScaledVector(a,finger*(1-finger)).applyMatrix4(f.m[n+2])
   const x=d.front+(v.x-d.front)*cs+(v.z-d.pivot.z)*sn
   const strip=Math.abs(v.y-belt+.012)
   const armrest=Math.max(Math.abs(v.y-belt+.17)-.018,x-.29,-.39-x)
   const card=lower+(.706-lower)*smoothstep(v.y,split-.016,split+.016)
   const depth=Math.min(card,.687+.022*smoothstep(strip,.018,.087),.675+.049*smoothstep(armrest,.006,.074))
   // Depth in the door frame. The recessed release is above the
   // stock armrest. The lightweight trim has a bowed pull instead.
   let metal=depth
   if(ribbon){
    const dx=x-d.rear-.505*spanX,dy=Math.abs(v.y-d.bottom-.779*height)
    metal=.695+Math.min(.008,3.5*dx*dx+.49*Math.max(0,dy-.017))
   }else if(pad)metal=.673
   else if(tab){
    const arm=Math.max(v.y-d.bottom-.742*height,d.bottom+.648*height-v.y,x-d.rear-.57*spanX,d.rear+.159*spanX-x)
    const slot=Math.max(Math.abs(v.y-d.bottom-.774*height)-.011,Math.abs(x-d.rear-.473*spanX)-.083)
    metal=Math.min(.721-.016*smoothstep(v.y-d.bottom-.805*height,.030,.049),
     .673+.048*smoothstep(arm,-.006,.019),w.car.id==='tsubame'?.686+.035*smoothstep(slot,-.007,.017):1)
   }
   gap=Math.min(gap,o+v.dot(axis)+depth+(tab+pad)*(metal-depth))
  }
  // A cuff on the short four-door passes over the armrest while
  // the palm settles. Keep room for the fabric as well as the skin.
  const cuff=!out&&w.car.id==='rusa'?.012*smoothstep(t,1.66,1.929)*(1-smoothstep(t,2.166,2.396)):0
  const pull=clamp(.011+cuff-press-gap,-.085,.077)
  aim.addScaledVector(axis,pull*(pull<0?meet:guard))
  // Let go when the moving pull would straighten the elbow. Ease
  // into the reach limit to keep a small bend even at full extension.
  const span=v.copy(aim).sub(shoulder).length()
  const excess=span-length+.024
  if(excess>0){
   const cut=excess<.03?excess*excess/.06:excess-.015
   aim.addScaledVector(v,-cut/span)
  }
 }
}
