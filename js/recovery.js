// Recover on the street the driver was using, including when looking
// back along a side street. Distances here are in world metres.
import {bodyBounds} from './cars.js'
import {Streets} from './traffic.js'
import {visitPedestrians} from './foot-traffic.js'

const nets=new WeakMap()
function lanes(t,traffic){
 const base=t.fwd||t
 if(traffic?.net?.t===base)return traffic.net
 if(!nets.has(base))nets.set(base,new Streets(base))
 return nets.get(base)
}

// Only during the short map-to-road and road-to-map camera moves.
// Keep the original lane through a taper. Never pull a car towards
// the yellow line or switch lanes as the surface narrows.
export function cameraLane(t,p,traffic,o){
 const j=t.pi?.[p.s|0]||0,net=lanes(t,traffic)
 if(o.car!==p||o.track!==t||o.reset!==p.resetId||o.piece!==j){
  const s=t.fwd?t.mir(p.s):p.s
  o.car=p;o.track=t;o.reset=p.resetId;o.piece=j
  const inner=net.off(j,s,{quick:1,W:p.sp.W}),outer=net.off(j,s,p.sp)
  o.lane=Math.abs(inner-p.d)<Math.abs(outer-p.d)?{quick:1,W:p.sp.W}:p.sp
 }
 const v=Math.max(4,p.spd),s=p.s+v*.3
 const aim=net.off(j,t.fwd?t.mir(s):s,o.lane)
 const k=t.at(t.k,p.s+v*.15),slip=Math.atan2(p.vz,p.vx)-t.th_(p.s)
 const lateral=v*Math.sin(slip)
 const a=v*v*k-8*(p.d-aim)-4.55*lateral-.38*v*(p.r-v*k)
 const u=a/Math.max(12,p.aS||14)
 return Math.sign(u)*Math.pow(Math.min(.94,Math.abs(u)),.78)
}

// Sweep the full width of the car out past its front bumper. A position
// on the route spline can be in a central planter or under a viaduct.
function clear(t,s,d,one,body,traffic,street){
 const p=t.pos(s,d),c=Math.cos(p.th),sn=Math.sin(p.th)
 const [nose,tail,,w]=body,l=Math.max(nose,tail),front=nose+3.5,o={}
 const slices=Math.ceil(l/.8)
 for(let i=-slices;i<=slices+5;i++){
  const u=i<0?tail*i/slices:i<=slices?nose*i/slices:nose+(i-slices)*.7
  for(const v of [-w,0,w]){
   const x=p.x+u*c-v*sn,z=p.z+u*sn+v*c
   t.locate(x,z,s,o)
   if(o.d>t.at(t.hr,o.s)-.13||o.d<(one?-t.at(t.hl,o.s)+.13:.07))return false
   if((t.free(o.s,true)||t.free(o.s,false))&&t.land.sd(x,z)<.25)return false
  }
 }
 // Check oblique and cross traffic too, not just cars in this lane.
 for(const b of traffic?.L||[]){
  if(b.gone||Math.abs(b.y-p.y)>2.4)continue
  const dx=b.x-p.x,dz=b.z-p.z
  const a=Math.abs(Math.cos(b.psi-p.th)),h=Math.abs(Math.sin(b.psi-p.th))
  const side=(a*b.sp.W+h*b.sp.L)*.5
  if(Math.abs(dz*c-dx*sn)>w+side+.32)continue
  const reach=(a*b.sp.L+h*b.sp.W)*.5,x=dx*c+dz*sn
  const v=(b.vx||0)*c+(b.vz||0)*sn
  if(x<=front+reach+Math.max(0,-v)*.55&&x>=-tail-reach-1.6-Math.max(0,v)*.75)return false
 }
 let occupied=false
 visitPedestrians(street,traffic,p.x,p.y,p.z,(_,x,y,z,a,k,u,r)=>{
  const dx=x-p.x,dz=z-p.z,margin=Math.max(.55,r)+.28
  const along=dx*c+dz*sn
  if(along>=-tail-margin&&along<=front+margin&&Math.abs(dz*c-dx*sn)<=w+margin)occupied=true
 },null,front+2)
 return !occupied
}

export function roadRecovery(t,sp,s,want,traffic,street){
 const net=lanes(t,traffic),j=t.pi?.[s|0]||0
 const [start,end]=t.P?.[j]||[0,t.L]
 const body=bodyBounds[sp.id]||[sp.L/2,sp.L/2,sp.W/2,sp.W/2]
 const reach=Math.max(body[0],body[1])+4
 const left=start+reach,right=end-reach
 const preferred=Math.max(left,Math.min(s,right))
 // Prefer a short rollback over gaining distance. Never jump to a
 // different road just because two roads are close in the scene.
 for(let n=0;n<=32;n++){
  const here=preferred+(n%2?-(n+1):n)
  if(here<left||here>right)continue
  const raw=t.fwd?t.mir(here):here,one=net.oneway(j,raw)
  const flip=!!(one&&t.fwd),road=flip?t.fwd:t,u=flip?raw:here
  if(net.S.some(l=>Math.abs(l.s-raw)<6))continue
  const a=net.off(j,raw,sp),b=net.off(j,raw,{quick:1,W:sp.W})
  const aim=flip?-want:want
  const offsets=a===b?[a]:Math.abs(aim-b)<Math.abs(aim-a)?[b,a]:[a,b]
  for(const d of offsets)if(clear(road,u,d,one,body,traffic,street))return {s:u,d,flip}
 }
 return null // wait for a gap, rather than spawning inside somebody
}
