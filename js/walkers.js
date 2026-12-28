// At a zebra crossing. Choose the lines from the actual pavement, so a
// lamp post, fence, narrow kerb cut or another person can cost a place.
// Traffic, drawing, and the player on foot all use the same positions.
import {lightAt} from './traffic.js'
import {stepSize,roomFor} from './street-motion.js'
const {min,max,hypot,abs,atan2,sin,cos,PI}=Math
const cl=(v,a,b)=>v<a?a:v>b?b:v
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)
const wrap=a=>atan2(sin(a),cos(a))
export const WHO=['girl','boy','auntie','grandpa','granny','lady','clerk','tourist','uncle','courier','fishman','child']

function clear(t,g,s,d,r){
 if(!t.land)return true
 const h=t.th_(s)
 return t.land.sd(t.at(t.x,s)-sin(h)*d,t.at(t.z,s)+cos(h)*d)>r
}
// The two waiting areas can be offset. A straight line that clears
// the far-side fence can end in the path of a van at the side street.
// Fit each end independently. Interpolate between them in the roadway.
function kerb(t,g,n,side){
 const m=g.l.m,near=m.sd===side,e=Math.sign(g.s-m.s),edge=side<0?g.a:g.b
 const bound=e===m.sd?.36:-.19
 const lanes=[]
 for(let i=-36;i<=36;i++){
  const off=i*.1,s=g.s+off
  let rest=0
  for(let d=-1.02;d<=1.92;d+=.1){
   if(!clear(t,g,s,(edge+d)*side,.482))break
   rest=d
  }
  if(rest<.57)continue
  const short=near?max(0,bound-e*off):0
  if(short>.69||short>.001&&rest<1.09)continue
  lanes.push({off,rest,short})
 }
 const best=lanes.filter(q=>!q.short)
 if(best.length)lanes.splice(0,lanes.length,...best)
 let price=Infinity,spots=[]
 for(let i=0;i<lanes.length;i++){
  const row=[]
  let loss=0
  for(let j=i;j<lanes.length&&row.length<n;j++){
   const q=lanes[j]
   if(row.length&&q.off-row[row.length-1].off<1.031)continue
   loss+=q.off*q.off+max(0,1-q.rest)*.8+q.short*9
   row.push(q)
  }
  if(row.length>spots.length||row.length===spots.length&&loss<price){
   spots=row;price=loss
  }
 }
 return spots
}
function offset(g,p,d){
 return p.left+(p.right-p.left)*ease((d+g.a-1)/(g.a+g.b-2))
}
function marks(t,g,n){
 let a=kerb(t,g,n,-1),b=kerb(t,g,n,1)
 if(a.length>b.length)a=kerb(t,g,b.length,-1)
 if(b.length>a.length)b=kerb(t,g,a.length,1)
 const spots=[]
 for(let i=0;i<a.length;i++){
  const q={left:a[i].off,right:b[i].off,r:min(a[i].rest,b[i].rest),deep:a[i].short||b[i].short}
  let legal=true
  for(let d=-g.a+1;d<g.b-1;d+=.265){
   if(!clear(t,g,g.s+offset(g,q,d),d,.49)){legal=false;break}
  }
  if(legal)spots.push(q)
 }
 return spots
}
function pedestrian(g,id,rnd){
 const side=rnd()<.5?-1:1,who=WHO[rnd()*WHO.length|0],seed=rnd()*999|0
 const p={g,id,who,seed,side,style:rnd(),rest:.75+rnd()*1.14,
  v:1.12+rnd()*.42,late:.3+rnd()*1.57,go:0,hold:0,k:0,u:0,hop:0,
  x:0,y:0,z:0,yaw:0,sp:{L:.5,W:.5},vx:0,vz:0,spd:0,man:1,psi:0,
  speed:0,check:false,turn:0,settle:1.7}
 if(who==='granny'||who==='grandpa')p.v=.95+rnd()*.15
 p.k_=who==='child'?.72:.94+rnd()*.1
 return p
}

// A child crosses with an adult on the adjacent stripe. Keep a
// single-width opening for a solo traveller. This does not change
// the traffic seed (including the cars drawn after the crossing).
function accompany(g){
 const row=g.P
 for(const p of row){
  if(p.who!=='child'||p.partner)continue
  let adult=null
  for(const q of row){
   if(q===p||q.partner||abs(q.off-p.off)>1.27)continue
   if(!adult||q.who!=='child'&&adult.who==='child')adult=q
  }
  if(!adult){
   p.who=p.style<.5?'girl':'boy'
   p.k_=.946+.06*p.style
   continue
  }
  if(['girl','boy','child'].includes(adult.who)){
   adult.who=adult.style>.5?'lady':'uncle'
   adult.k_=.96+.07*adult.style
  }
  p.partner=adult;adult.partner=p
  p.side=adult.side
  const rest=min(p.rest,adult.rest)
  // A short look back and half a step of separation. Match pace
  // through stride frequency, not by sliding two sets of feet.
  adult.rest=rest
  p.rest=max(.54,rest-.18)
  p.v=adult.v=min(p.v,adult.v)
  p.style=adult.style
 }
 for(const p of row){
  p.room=max(.428,roomFor(p.who,p.k_))
  p.d=p.side*((p.side<0?g.a:g.b)+p.rest)
  p.off=offset(g,p,p.d)
  const width=g.a+g.b+2*max(p.rest,p.partner?.rest||0)
  p.pace=max(p.v,width/(12.18-.89*p.style))
  p.stride=stepSize(p.who,p.k_,p.pace)
 }
}

// Plan the detour for a row, not each approaching person separately.
// Preserve the ordering of lanes at both bumpers. Oncoming people
// should not swap lanes into one another as the car starts to move.
function around(g,b){
 const x=b.x-g.x,z=b.z-g.z
 if(abs(x)>16||abs(z)>16||b.spd>.61||hypot(b.vx||0,b.vz||0)>.61)return
 const along=x*g.c+z*g.t,across=z*g.c-x*g.t
 const a=abs(cos(b.psi-g.h)),r=abs(sin(b.psi-g.h))
 const l=(a*b.sp.L+r*b.sp.W)*.5+.62,w=(r*b.sp.L+a*b.sp.W)*.5+.67
 if(abs(along)>l+3.4||across+w<-g.a||across-w>g.b)return
 // A bus or gravel truck can obliterate the entire crossing. Do
 // not lead someone off the stripes and into a blind traffic lane.
 // Wait for the vehicle to clear and a long enough signal instead.
 if(l>4.37&&l-abs(along)>2.48){
  g.blocked=true
  return
 }
 let left=0,right=0,divide=along
 for(const p of g.P){
  const q=p.partner
  if(!q||p.o0>=along||q.o0<along)continue
  // Don't go round opposite ends of the car. Move the split to
  // the gap next to the pair, leaving the other lanes in order.
  divide=along-p.o0>q.o0-along?q.o0+.1:p.o0
 }
 for(const p of g.P){
  if(p.o0<divide)left=max(left,l+p.o0-along)
  else right=max(right,l+along-p.o0)
 }
 for(const p of g.P){
  const d=abs(p.d-across)-w
  const exit=(p.d<0?g.a:g.b)-abs(p.d)
  // Hold the detour all the way past the outside lane (including
  // scooters). Curving back too soon traps a walker at a bumper.
  const blend=ease((3.65-d)/3.48)*ease((exit+.24)/1.30)
  const shift=(p.o0-offset(g,p,p.d)+(p.o0<divide?-left:right))*blend
  if(abs(shift)>abs(p.avoid))p.avoid=shift
 }
}
export class Walkers{
 constructor(t,net,rnd=Math.random){
  this.t=t;this.G=[];this.on=[];this.ev=[]
  let id=0
  for(const l of net.S){
   const m=l.m
   if(!m)continue
   for(const e of [-1,1]){
    const s=m.s+e*(m.h+2.8+((e<0?m.x0:m.x1)||0))
    if(s<8||s>t.L-8)continue
    const h=t.th_(s),g={l,s,a:t.at(t.hl,s),b:t.at(t.hr,s),P:[],red:0,
     x:t.at(t.x,s),z:t.at(t.z,s),h,c:cos(h),t:sin(h)}
    const n=2+(rnd()*3|0),spots=marks(t,g,n)
    for(let i=0;i<n;i++){
     const p=pedestrian(g,id++,rnd)
     if(!spots[i])continue
     p.left=spots[i].left;p.right=spots[i].right
     p.o0=p.off=(p.left+p.right)*.5
     p.rest=min(spots[i].r,max(p.rest,spots[i].deep?1.13:0))
     g.P.push(p)
    }
    accompany(g)
    for(const p of g.P)this.pose(p,0)
    if(g.P.length)this.G.push(g)
   }
  }
 }
 pose(p,dt){
  const t=this.t,g=p.g,s=g.s+p.off,h=t.th_(s),q=this.q||(this.q={})
  const e=p.d<0?g.a:g.b,ad=abs(p.d)
  t.pos(s,cl(p.d,-g.a,g.b),0,q)
  const x=t.at(t.x,s)-sin(h)*p.d,z=t.at(t.z,s)+cos(h)*p.d
  if(dt>0){p.vx=(x-p.x)/dt;p.vz=(z-p.z)/dt}
  p.x=x;p.z=z;p.psi=h
  const up=ease((ad-e+.12)/.31)*.15,f=p.hop/.34
  p.y=q.y+up+.31*4*f*(1-f)
  p.spd=hypot(p.vx,p.vz)
  p.u+=dt*min(p.spd,2.71)*PI/p.stride
  const target=min(1,p.spd/p.pace)
  p.k+=(target-p.k)*(1-Math.exp(-dt*(target>p.k?24:16)))
  const across=(p.go||-p.side)
  let bearing=atan2(-sin(h)*across,cos(h)*across)
  p.turn=0
  if(!p.go){
   // Finish the last step. Plant the inside shoe before turning to
   // look back down the street. Do not spin on two locked heels.
   p.settle+=dt
   const u=cl((p.settle-.22)/(.91+.24*p.style),0,1)
   const sign=p.style<.5?-1:1
   bearing-=sign*PI*(1-ease(u))
   if(u>0&&u<1)p.turn=sign*u
   if(u===1&&!p.check)bearing+=.39*sin(p.seed*1.7)
  }else if(p.spd>.31&&!p.hop){
   bearing+=cl(wrap(atan2(p.vx,p.vz)-bearing),-1.19,1.19)
  }
  const d=wrap(bearing-p.yaw)
  p.yaw+=dt>0?cl(d,-5.8*dt,5.8*dt):d
 }
 // Reserve the next footprint before a manoeuvre around a blocked
 // car. The nearer pedestrian has priority. No overtaking in place.
 available(p,off,d){
  const t=this.t,s=p.g.s+off,h=t.th_(s)
  const x=t.at(t.x,s)-sin(h)*d,z=t.at(t.z,s)+cos(h)*d
  if(t.land&&t.land.sd(x,z)<p.room)return false
  for(const v of p.g.P)if(v!==p){
   const r=p.room+v.room+.041
   if((v.x-x)**2+(v.z-z)**2<r*r)return false
  }
  return true
 }
 step(dt,time,me,L,E){
  const on=this.on;on.length=0
  for(const g of this.G){
   g.far=hypot(g.x-E.x,g.z-E.z)
   if(g.far>170)continue
   const [c,left]=lightAt(time,g.l.off,0)
   g.blocked=false
   for(const p of g.P)p.avoid=0
   around(g,me)
   for(const b of L)around(g,b)
   g.red=c===2&&!g.blocked?g.red+dt:0
   for(const p of g.P){
    const q=p.partner,needed=(g.a+g.b+2*max(p.rest,q?.rest||0))/p.pace
    // A car may have stopped across the stripes after the signal.
    // If still within the first couple of steps, take the child back
    // to the kerb together. Never back up in the middle of traffic.
    if(c!==2)p.yielding=false
    if(p.hold>.69&&p.go===-p.side&&(!q||q.go===p.go)){
     const edge=(p.side<0?g.a:g.b)-1.42
     if(p.d*p.side>edge&&(!q||q.d*p.side>edge)&&!this.block(p,p.side,me,L)&&(!q||!this.block(q,p.side,me,L))){
      p.go=p.side;p.yielding=true;p.hold=p.speed=0
      if(q){q.go=p.side;q.yielding=true;q.hold=q.speed=0}
     }
    }
    p.check=!p.go&&!p.yielding&&!g.blocked&&(c===1&&left<1.18||c===2&&g.red<4.5&&left>needed+.4)
    if(p.check&&c===2&&g.red>p.late&&left>needed+.51&&!this.block(p,-p.side,me,L)
     &&(!q||p.who!=='child'&&p.side===q.side&&!q.go&&!this.block(q,-q.side,me,L))){
     p.go=-p.side;p.hold=0
     if(q){q.go=p.go;q.check=false;q.hold=0}
    }
   }
   for(const p of g.P){
    if(p.go)this.advance(p,dt,c!==2||left<2.8,me,L)
    if(p.hop>0)p.hop=max(0,p.hop-dt)
    this.flee(p,me,dt)
    for(const b of L)if(abs(b.x-p.x)<12&&abs(b.z-p.z)<12)this.flee(p,b,dt)
    this.pose(p,dt)
    if(abs(p.d)<(p.d<0?g.a:g.b)+.1&&(p.go||p.hop>0))on.push(p)
   }
  }
  return on
 }
 advance(p,dt,hurry,me,L){
  const g=p.g,q=this.block(p,p.go,me,L)
  const end=(p.go<0?g.a:g.b)+p.rest,dist=end-p.go*p.d
  let speed=q?0:p.pace*(hurry?1.31:1)*min(1,Math.sqrt(max(0,dist)/.31))
  if(p.partner?.go){
   // Start just behind the adult and glance back if one's companion
   // has been checked by a vehicle. Don't walk on alone.
   const lead=(p.d-p.partner.d)*p.go+(p.who==='child'?.24:-.24)
   speed*=1-ease((lead-.02)/.51)
  }
  p.speed+=cl(speed-p.speed,-dt*9,dt*5.6)
  p.hold=q?p.hold+dt:0
  const d=p.d+p.go*min(max(0,dist),p.speed*dt)
  const off=p.off+cl(offset(g,p,d)+p.avoid-p.off,-1.47*dt,1.47*dt)
  if(this.available(p,off,d)){p.off=off;p.d=d}
  else if(off!==p.off&&this.available(p,p.off,d))p.d=d
  else{
   if(off!==p.off&&this.available(p,off,p.d))p.off=off
   p.speed=0
  }
  if(p.go*p.d+.00001>=end){
   p.side=p.go;p.go=0;p.settle=0;p.speed=0;p.late=.3+((p.late*7.31)%1.57)
  }
 }
 // Is the next step occupied? Include an approaching vehicle's motion.
 block(p,go,me,L){
  const h=p.psi,X=p.x-sin(h)*go*.75,Z=p.z+cos(h)*go*.75
  const hit=b=>{
   const dx=X-b.x,dz=Z-b.z
   if(dx*dx+dz*dz>64)return false
   const c=cos(b.psi),s=sin(b.psi),u=dx*c+dz*s,w=-dx*s+dz*c
   const v=hypot(b.vx||0,b.vz||0)
   const l=b.sp.L/2,r=b.sp.W/2
   if(u>=l+.45+v*1.3||u<=-l-.45||abs(w)>=r+.45)return false
   // The buffer can close round a walker as a vehicle brakes.
   // Let someone already beyond its centre keep stepping *out*
   // of that margin. Never wave somebody in from the other side.
   if(v<.61&&p.go===go){
    const x=p.x-b.x,z=p.z-b.z,a=x*c+z*s,f=-x*s+z*c
    const near=max(0,abs(a)-l),side=max(0,abs(f)-r)
    if(w*f>0&&abs(w)>abs(f)+.21&&
      hypot(max(0,abs(u)-l),max(0,abs(w)-r))>hypot(near,side)+.002)return false
   }
   return true
  }
  if(hit(me))return me
  for(const b of L)if(hit(b))return b
  return null
 }
 flee(p,b,dt){
  const v=b.spd||0
  if(v<1.2)return
  const dx=p.x-b.x,dz=p.z-b.z,h=atan2(b.vz||0,b.vx||0)
  const c=cos(h),s=sin(h),a=dx*c+dz*s,w=-dx*s+dz*c,room=b.sp.W/2+.75
  if(a<-b.sp.L/2-.4||a>b.sp.L/2+.5+v*1.05||abs(w)>=room)return
  const r=-sin(p.psi)*-s+cos(p.psi)*c,e=(w<0?-1:1)*Math.sign(r||1)
  const need=room-abs(w),T=max(.08,(a-b.sp.L/2)/v)
  const m=min(need,cl(need/(T*.8),2,9)*dt)
  const g=p.g,d=cl(p.d+e*m/max(abs(r),.58),-g.a-p.rest,g.b+p.rest)
  if(abs(d-p.d)<.001||!this.available(p,p.off,d))return
  p.d=d
  if(p.hop<=0&&need/T>2.4){
   p.hop=.34
   if(b.me)this.ev.push({t:'jump',x:p.x,y:p.y+1.4,z:p.z})
  }
  if(!p.go){
   const E=p.d<0?g.a:g.b
   if(abs(p.d)<E+p.rest*.6)p.go=p.d<0?-1:1
  }
 }
}
