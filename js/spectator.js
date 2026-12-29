// Once per spectator (including the phone & sparkler), not once per
// vertex and again for the ink pass. Metres in the standing figure's
// frame. +Z is ahead. Each arm keeps its own measured bone lengths.
import {Vector3} from '../lib/three.module.min.js'
import {ACT,SPOT} from './party-pose.js'
const V=()=>new Vector3()
const {hypot,sin,cos,abs,PI,max,min,sqrt}=Math
const sat=x=>max(0,min(1,x))
const ease=x=>(x=sat(x),x*x*(3-2*x))
const mix=(x,y,k)=>x+(y-x)*k
export const POSE_COLUMNS=13
export const ROW=4*POSE_COLUMNS
const S=V(),E=V(),H=V(),D=V(),X=V(),Y=V(),Z=V(),pole=V(),along=V()
const goal=()=>({p:V(),palm:V(),axis:V(),curl:0,spread:0,index:0,guide:0})
const A=goal(),B=goal()
// Get both hands around the phone before lifting it. Lower it back
// to the waist before a hand goes off to point, wave or clap.
const pickup=.51,lower=.46
export const holdingCamera=(e,dt)=>e.act===ACT.film?dt>=pickup:e.was===ACT.film&&dt<lower
function travel(was,act){
 if(act===ACT.film)return .48
 if(act===ACT.cheer||was===ACT.cheer)return .653
 if(act===ACT.wave||was===ACT.wave)return .596
 return act===ACT.wow?.46:.48
}
// An interruption must start at the pose currently on screen. Wait
// until the trailing hand has arrived before handing off to a new cue.
export function readyAfter(was,act){
 return act===ACT.film?pickup+.54:(was===ACT.film?lower:0)+travel(was,act)+.024
}

function target(out,e,act,side,m,clock,T,turn,size){
 const {p,palm,axis}=out,s=side,r=m/.56
 const b=sin(T*6.2),seed=e.seed,up=e.gp
 const pose=(i,j,k)=>p.set(S.x+s*i*r,S.y+j*r,S.z+k*r)
 axis.set(0,1,0);palm.set(-s,0,.08)
 out.curl=.11;out.spread=.25;out.guide=.3;out.fist=0;out.pump=0
 if(s>0&&(act===ACT.wave||act===ACT.pump||act===ACT.point||act===ACT.sparkle))act=ACT.rest
 switch(act){
  case ACT.cheer:{
   // A cheer travels from a leading shoulder to the other arm. Avoid
   // two identical upright palms, especially in a group at the railing.
   const elder=/^(?:sit)?(?:grandpa|granny|uncle)$/.test(e.name)
   const lead=seed<.52?-1:1
   const beat=T*(5.1+2.3*seed)+lead*s*(.46+.45*seed)
   const lift=sin(beat),sway=sin(.54*beat+.7*seed)
   const reach=(s===lead?.031:-.013)+(e.kid?.015:elder?-.031:0)
   pose(.091+.031*sway+.034*seed,.49+reach+.04*lift,.13+.038*seed+.024*sway)
   axis.set(s*(.18+.14*lift)+.21*sway,1,.19+.08*cos(beat))
   palm.set(-s*(.28+.19*lift),-.1,1)
   out.spread=.45+.14*lift+.13*seed
   out.curl=.15+.06*cos(beat-.66)+(elder?.09:0)
   if(seed<.18&&lead===s){
    palm.set(-s*.82,-.02,-.39)
    out.curl=.93;out.spread=.04;out.fist=1
   }
   out.guide=.64
   break
  }
  case ACT.pump:{
   const f=clock-Math.floor(clock),hit=ease(f/.163)*(1-ease((f-.16)/.48))
   pose(.076,.298+.171*hit,.219-.053*hit)
   axis.set(.08,.98,.15)
   palm.set(.66,-.05,-.79)
   out.guide=.78;out.curl=.97;out.spread=.04;out.fist=1;out.pump=1
   break
  }
  case ACT.clap:{
   // Independent shoulder widths, common contact plane and finger angle.
   const t=abs(sin(T*(8.3+1.45*seed)))
   p.set(s*(.019*size+.115*t*t),S.y-.012+.056*seed,.297+.032*(1-t))
   axis.set(s*(.038+.02*t),.69,.75);palm.set(-s,0,.09*t)
   out.guide=1;out.spread=.10;out.curl=.041
   break
  }
  case ACT.film:{
   p.set(s*.091,S.y-.172+out.lift*(.31+.087*up),out.span*(.735+.115*out.lift))
   const angle=mix(.11,max(.27,up*.52+.26),out.lift)
   axis.set(0,sin(angle),cos(angle));palm.set(-s,0,0)
   out.guide=1;out.curl=.59;out.spread=.08
   break
  }
  case ACT.point:{
   // Keep the finger on the shell while the upper arm points higher
   // and stays over its own side of the rail in a group.
   const aim=max(-.6,min(.64,turn)),pitch=max(.18,min(up+.18,.83))
   const near=(e.closeR||0)*ease(-aim*3.5)
   const yaw=aim+.52*near,lift=pitch+.24*near
   axis.set(sin(aim)*cos(pitch),sin(pitch),cos(aim)*cos(pitch))
   p.set(sin(yaw)*cos(lift),sin(lift),cos(yaw)*cos(lift)).multiplyScalar((.958-.076*near)*m).add(S)
   palm.set(.94,-.52,.13)
   out.guide=.83;out.curl=.88;out.spread=.10;out.fist=1
   break
  }
  case ACT.wow:
   pose(-.079,.091,.218)
   p.x=s*max(.104*size,s*p.x)
   palm.set(-s*.34,.07,-1);axis.set(-s*.28,.95,.12)
   out.spread=.31;out.curl=.20;out.guide=.64
   break
  case ACT.rail:
   p.set(s*(.128+.055*seed),1.193/e.sc,e.gap/e.sc)
   axis.set(-s*.15,-.46,.87);palm.set(-s*.3,-1,-.18)
   out.guide=.80;out.curl=.52;out.spread=.08
   break
  case ACT.sparkle:
   pose(SPOT.sparkle[0]+.085*sin(T*2.9),SPOT.sparkle[1]+.068*sin(T*5.8),SPOT.sparkle[2])
   axis.set(.19,.22,.96);palm.set(1,-.18,0)
   out.curl=.87;out.spread=.03;out.fist=.946
   break
  case ACT.wave:
   pose(.127+.087*b,.445-.038*b*b,.15)
   axis.x=sin(T*6.2-.51)*.49
   palm.set(-s*.07,-.05,1);out.guide=.8
   out.spread=.56+.11*b;out.curl=.13+.06*b
   break
  default:{
   const stride=(e.K||0)*cos((e.ph||0)-.28)*s
   if(e.sit||e.job===1)pose(-.033,-.28,.304)
   else pose(.048+.008*seed,-.525+.018*stride*stride,.081+.132*stride+.012*sin(T*1.8+s))
   out.guide=0;out.curl=.38+.077*sin(T*1.47);out.spread=.09
  }
 }
 out.index=act===ACT.point?.055:out.curl
}
function write(a,i,v,k){a[i]=v.x;a[i+1]=v.y;a[i+2]=v.z;a[i+3]=k}
export function poseRow(a,row,e,bones,now,party){
 const {J,F,lengths}=bones,base=row*ROW,act=e.act||0,was=e.was||0
 const seed=e.seed,T=now+seed*7,age=now-(e.t0??-10)
 const dt=age-(was===ACT.film?lower:0)
 if(act===ACT.film||was===ACT.film){
  A.span=B.span=min(lengths[0]+lengths[1],lengths[2]+lengths[3])
  A.lift=act===was?1:1-ease(age/lower)
  B.lift=act===was?1:ease((age-pickup)/.54)
 }
 const b=party.y*Math.exp(-max(0,now-party.z-.15*seed)*1.1)
 const duration=travel(was,act)
 const t=ease(dt/duration)
 const rail=mix(+(was===ACT.rail),+(act===ACT.rail),t)
 const chest=e.sit?.12:mix(.36,.12,rail)
 const jump=mix(+(was===ACT.cheer),+(act===ACT.cheer),t)
 const f=(now*(1.39+.32*seed)+seed)%1
 a[base+48]=e.gy*chest
 a[base+49]=(.05*ease((e.gp-.1)*2)+.05*b)*(1-2.4*rail)
 a[base+50]=(e.sit?.004:.012)*sin(now*3.27+seed*6.3)
 a[base+51]=!e.sit&&seed>.32?jump*.074*(.5-.5*cos(2*PI*f)):0
 for(let arm=0;arm<2;arm++){
  if(!F[arm])continue
  const s=arm*2-1,i=arm*3,o=base+arm*24
  const close=(arm?e.closeL:e.closeR)||0
  const l1=lengths[arm*2],l2=lengths[arm*2+1],m=l1+l2
  S.fromArray(J[i])
  const k=ease((dt-(arm?.024:0))/duration)
  target(A,e,was,s,m,party.x,T,e.gy*(1-chest),bones.hand)
  target(B,e,act,s,m,party.x,T,e.gy*(1-chest),bones.hand)
  H.lerpVectors(A.p,B.p,k)
  // Move round the ribs on the way up, not straight through the shirt.
  const bow=sin(PI*k)*min(1,A.p.distanceTo(B.p)*2.5)
  const reach=ease(abs(A.p.y-B.p.y)/m-.55)
  H.x+=s*(.052+.066*reach)*bow*(1-.60*close)
  H.z+=(.085+.15*reach+.038*close)*bow
  // Preserve centred claps and both corners of the phone. On the
  // crowded side the hand rises closer to the ear, then above it.
  H.x-=s*close*.052*ease((s*H.x-.192)/.167)
  const raise=ease((H.y-S.y+.02)/.44)
  S.y+=.039*raise
  S.x-=s*.014*raise
  S.z+=.009*raise
  D.subVectors(H,S)
  const d=max(abs(l1-l2)+.06,min(m*.989,D.length()))
  D.normalize();H.copy(S).addScaledVector(D,d)
  const high=ease((D.y-.11)/.71)
  pole.set(s*mix(.72,.95,high)*(1-.18*close),mix(-.74,.01,high),-.405-.059*close)
  // Beside another person the palm comes nearer the cheek. Keep
  // the elbow beneath it, away from the shoulder-to-palm axis.
  const wow=mix(+(was===ACT.wow),+(act===ACT.wow),k)
  if(wow)pole.lerp(X.set(s*.58,-.97,.094),wow)
  // Arms hanging between neighbours bend slightly back. Otherwise
  // the wider shirts can put two resting elbows on the same spot.
  if(close)pole.x*=1-.46*close*ease((-D.y-.38)/.52)
  // Bend under a raised fist. Otherwise the elbow swings out to the
  // side and the hand hangs down like a hook between countdown beats.
  const pump=mix(A.pump,B.pump,k)
  if(pump)pole.lerp(X.set(s*.61*(1-.37*close),-.67,.27),pump)
  const clap=mix(+(was===ACT.clap),+(act===ACT.clap),k)
  if(clap)pole.lerp(X.set(s*.37,-.88,-.31),clap)
  const film=mix(+(was===ACT.film),+(act===ACT.film),k)
  if(film)pole.lerp(X.set(s*.02,-1,-.16),film)
  pole.addScaledVector(D,-D.dot(pole)).normalize()
  const u=(l1*l1-l2*l2+d*d)/(2*d)
  E.copy(S).addScaledVector(D,u).addScaledVector(pole,sqrt(max(0,l1*l1-u*u)))
  // X is common to both sections. This makes a single closed elbow
  // ring perpendicular to the bisector even on a tightly folded arm.
  X.crossVectors(pole,D).normalize()
  along.subVectors(H,E).normalize()
  Z.lerpVectors(A.axis,B.axis,k).normalize()
  const guide=mix(A.guide,B.guide,k)
  Z.lerp(along,1-guide).normalize()
  if(Z.dot(along)<.82){
   Z.addScaledVector(along,-Z.dot(along)).normalize().multiplyScalar(.57236).addScaledVector(along,.82).normalize()
  }
  // Roll around the pointing direction, via a neutral handshake.
  // Interpolating two opposed normals can flip a hand inside out.
  const roll=mix(Math.atan2(A.palm.z,-s*A.palm.x),Math.atan2(B.palm.z,-s*B.palm.x),k)
  Y.set(-s,mix(A.palm.y,B.palm.y,k),0)
  Y.addScaledVector(Z,-Z.dot(Y)).normalize()
  D.crossVectors(Z,Y)
  Y.multiplyScalar(cos(roll)).addScaledVector(D,s*sin(roll))
  write(a,o,S,mix(A.curl,B.curl,k))
  write(a,o+4,E,mix(A.spread,B.spread,k))
  write(a,o+8,H,mix(A.index,B.index,k))
  // Unroll the difference between the elbow plane and palm across
  // the forearm. Interpolating the axes directly pinched the wrist
  // completely shut on an open wave (a half-turn).
  pole.crossVectors(Y,Z)
  D.crossVectors(along,X)
  const twist=Math.atan2(D.dot(pole),X.dot(pole))
  write(a,o+12,X,twist)
  write(a,o+16,Y,mix(A.fist,B.fist,k))
  write(a,o+20,Z,clap-film)
 }
}
// Action props read the very same palms, including the lift, chest turn
// and shift of weight. A small camera movement must not dislodge them.
export function propFrame(a,row,e,pivot,film,out){
 const i=row*ROW,u=i+48,k=film?.5:0
 const x=mix(a[i+8],a[i+32],k)+(film?0:.009)
 const y=mix(a[i+9],a[i+33],k)+(film?.055*a[i+21]:0)-pivot
 const z=mix(a[i+10],a[i+34],k)+(film?.055*a[i+22]:.036)
 const yaw=a[u],cs=cos(yaw),sn=sin(yaw),r=a[u+1]
 const X=(x*cs+z*sn+a[u+2])*e.sc,Y=z*cs-x*sn
 const Z=(Y*cos(r)-y*sin(r))*e.sc
 out[0]=e.x+X*cos(e.yaw)+Z*sin(e.yaw)
 out[1]=e.y+(pivot+y*cos(r)+Y*sin(r)+a[u+3])*e.sc
 out[2]=e.z+Z*cos(e.yaw)-X*sin(e.yaw)
 out[3]=film?e.yaw:e.yaw+yaw
 return out
}
