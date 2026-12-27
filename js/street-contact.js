import {FLAG} from './traffic.js'
import {waterLevel,crosswind,puddle} from './weather.js'
// Contact plane for the visible traffic model. The traffic simulation
// filters centre height for collisions, which can trail a steep road.
// Only the suspension moves with braking and cornering. Both axles,
// the lamp pool and the contact shadow follow the surface beneath it.
function height(t,b,x,out){
 const dx=x-b.K.x0,p=t.locate(b.x+dx*out.cos,b.z+dx*out.sin,b.s0??b.seg.s,out)
 const u=p.s,L=p.d<0?t.hl:t.hr
 return t.at(t.y,u)-t.at(t.e,u)*Math.max(-t.at(L,u),Math.min(t.at(L,u),p.d))
}

export function contactPlane(t,b,ax,distance,out,c=Math.cos(b.psi),sn=Math.sin(b.psi)){
 const nominal=b.gr||0
 out.y=b.y;out.pitch=nominal;out.bank=0;out.travel=0
 if(!t||!t.e||!b.seg||b.mode!=='road'||b.turn||distance>=105)return out
 out.cos=c;out.sin=sn
 const front=ax[0][0],rear=ax.length>2?(ax[1][0]+ax[2][0])*.5:ax[1][0]
 const yf=height(t,b,front,out),sf=out.s,yr=height(t,b,rear,out)
 const slope=(yf-yr)/(front-rear),y=yf-front*slope
 // No shortcuts to another deck or across the gap at a junction.
 if(!Number.isFinite(y)||Math.abs(slope)>.50||Math.abs(y-b.y)>.75)return out
 const s=(out.s+sf)*.5,a=b.psi-t.th_(s)
 const lateral=-t.at(t.e,s)*Math.cos(a)-t.at(t.g,s)*Math.sin(a)
 const k=Math.min(1,(105-distance)/30)
 out.y+=(y-b.y)*k
 out.pitch+=(Math.atan(slope)-nominal)*k
 out.bank=Math.atan(lateral)*k
 if(distance<48&&!b.K.two){
  out.travel=Math.min(1,(48-distance)/20)
  out.cp=Math.cos(out.pitch);out.sp=Math.sin(out.pitch)
  out.cb=Math.cos(out.bank);out.sb=Math.sin(out.bank)
 }
 return out
}


// Resolve a crossfall change or a crest at each individual tyre. This
// is a suspension offset in the tilted frame, never a change of radius.
export function spring(t,b,p,x,z){
 if(!p.travel)return 0
 const h=z*p.sb,u=x*p.cp-h*p.sp-b.K.x0,w=z*p.cb
 const a=t.locate(b.x+u*p.cos-w*p.sin,b.z+u*p.sin+w*p.cos,b.s0??b.seg.s,p)
 const width=t.at(a.d<0?t.hl:t.hr,a.s)
 const target=t.at(t.y,a.s)-t.at(t.e,a.s)*Math.max(-width,Math.min(width,a.d))
 const delta=(target-p.y-h*p.cp-x*p.sp)/(p.cb*p.cp)
 return p.travel*Math.max(-.035,Math.min(.035,delta))
}


// Nearby traffic uses the tyre mist already drawn for the two racers.
// Keep contact releases in world space, so the wake trails a bend. Reserve
// part of the ring for the racers and stop emitting before it fills.
export function sprayBudget(fx,weather,dt,low){
 if(!fx?.mist||!(weather?.x>.02)||!(dt>0&&dt<=.12))return 0
 const {i,n,a}=fx.mist
 const t=a.aT.array,check=(i+Math.min(52,n-1))%n*4
 return fx.t<t[check]+1.05?0:low?2:4
}

// Traffic uses the canonical route even while the player travels in reverse.
// The active lighting tunnel belongs to the player, not to the other cars.
function covered(kit,s){
 const all=kit?.tuns
 if(all){
  for(let i=0;i<all.length;i++)if(s>all[i][0]&&s<all[i][1])return true
  return false
 }
 const tun=kit?.tun
 return !!tun&&s>tun[0]&&s<tun[1]
}

export function roadSpray(fx,weather,t,b,plane,axles,d,dt,low,c,s,drop){
 const s0=b.s0??b.seg?.s
 if(b.parked||b.gone||b.mode!=='road'||b.v<=5||!Number.isFinite(s0))return 0
 const limit=low?36:54,range=1-d/limit
 if(!(range>0))return 0
 const axle=axles[axles.length-1],rear=axle[0],along=rear-b.K.x0
 const dir=b.seg?.dir||1,r=s0+along*dir,lateral=b.d0??b.ld??0
 if(covered(t?.kit,r))return 0
 const fast=Math.min(1,(b.v-5)/18),bike=b.K.two
 const rate=(low?12:18)*(.58+.42*fast)
 b.spray=(b.spray??(b.no%31)/31)+dt*rate
 if(b.spray<1)return 1
 const mist=fx.mist,P=drop.aP,V=drop.aV,T=drop.aT
 const size=bike?.52:b.K.m>5000?1.23:1
 let emitted=false
 while(b.spray>=1){
  const age=--b.spray/rate
  const sAt=r-age*b.v*dir,time=weather.y-age
  if(covered(t?.kit,sAt))continue
  const water=waterLevel(sAt,time)*weather.x
  if(water<.035)continue
  const wind=crosswind(sAt,time)
  const k=water*fast*Math.min(1,range*2.8)*size
  const tail=(b.flags&FLAG.brake) ? .88 : .19
  emitted=true
  const phase=b.no*.73+Math.floor((fx.t-age)*rate)
  const bits=Math.imul(phase*131|0,0x45d9f3b)>>>0
  const jitter=(bits&255)/255
  // Single-track vehicles leave one narrower trail. A puddle on
  // just one track should never raise a matching plume on the other.
  for(let sg=1;sg>=-1;sg-=2){
   const across=bike?0:axle[1]*.5*sg
   const pool=puddle(sAt,lateral+across*dir,water)
   const hor=along-age*b.v
   const out=wind*.34+(bike?(jitter-.5)*1.2:sg*(1.20+fast*1.73+2.35*pool+jitter*.66))
   const velocity=b.v*(.27+.06*jitter)
   P[0]=b.x+c*hor-s*across
   P[1]=plane.y+rear*plane.pitch+across*plane.bank+.103
   P[2]=b.z+s*hor+c*across
   P[3]=Math.min(.51,k*(low?.304:.213)*(1.+pool*.33))
   V[0]=c*velocity-s*out;V[2]=s*velocity+c*out
   V[1]=.14+fast*(.38+jitter*.44)+pool*1.07
   V[3]=.465+size*(fast*.70+pool*.43)
   T[0]=fx.t-age;T[1]=.302+.22*fast+.033*jitter+(b.K.big?.056:0.)
   T[2]=(bits>>>(sg>0?11:16))&3
   // Signed wheel side and tail-light strength use the spare fourth
   // component. Zero keeps the racers' existing plume unchanged.
   T[3]=sg*(1.+tail)
   mist.put(drop)
   if(bike)break
  }
 }
 return emitted?1:0
}
