// Local pedestrian steering and separation. Positions here are world
// metres. A walker at a crossing, a customer leaving a shop and somebody
// on a GPU path all have to reserve space in the same street.
import {terracePass} from './terrace.js'
import {contact,respond,sidestep} from './pedestrian-step.js'
import {roomFor,stepSize,strideRoom} from './street-motion.js'
const {sin,cos,hypot,abs,min,max}=Math
const clip=(a,l,h)=>min(h,max(l,a))
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
const angles=[0,.18,-.18,.39,-.39,.64,-.64,.91,-.91,1.21,-1.21]

export {visit as visitPedestrians}
function visit(street,traffic,x,y,z,take,keep,radius=5.5){
 street?.visit(x,y,z,take,keep,radius)
 if(!traffic)return
 const walker=p=>{
  if(p.gone||abs(p.y-y)>1.37||(p.x-x)**2+(p.z-z)**2>radius*radius&&!keep?.(p))return
  const v=p.spd||0,name=p.who||p.id,scale=p.k_||1
  take(p,p.x,p.y,p.z,p.yaw||0,p.k||0,p.u||0,roomFor(name,scale),
    !!(p.seat||p.c>.002||p.lean>.002),v,false,p.stride||stepSize(name,scale),scale)
 }
 if(traffic.walk&&(!street||street.shown?.()!==false))for(const g of traffic.walk.G){
  if(g.far>130)continue
  for(const p of g.P)walker(p)
 }
 if(traffic.err)for(const p of traffic.err.P)walker(p)
}

// Check before the player commits to opening a door. Never play a
// cut through a shopper, even on skipping the exit sequence.
export function doorOccupied(car,street,traffic){
 const c=cos(car.psi),s=sin(car.psi),w=car.sp.W*.5
 let busy=false
 visit(street,traffic,car.x,car.y-(car.zcg||.5),car.z,(_,x,y,z,a,k,u,width,f,v,idle,len,scale=1)=>{
  const r=strideRoom(width,len||.62,scale,k)
  const dx=x-car.x,dz=z-car.z
  const fore=c*dx+s*dz,side=s*dx-c*dz-w
  if(fore>-.98-r&&fore<.52+r&&side>-.16-r&&side<1.08+r)busy=true
 })
 return busy
}

// First time a swept disc hits another disc along a unit direction.
// A tangent is free, including at the beginning of a retreat.
function reach(a,b,r){
 if(a<=0||abs(b)>=r)return Infinity
 return max(0,a-Math.sqrt(r*r-b*b))
}
// A seated person's shoes extend further forward than the chair.
// Keep the full turn circle for the player approaching from any side,
// but let a neighbour walk *past* a chair rather than bouncing off
// the space behind it. Distances include a margin over the soles,
// elbows and backrests of the six sitting meshes.
function seatEdge(p,x,z){
 return min(p.radius,p.scale*(.34+.29*max(0,x*p.fx+z*p.fz)))
}
// For the short lookahead only. The swept radius is larger than the
// sample spacing. Use the continuous nearest edge for final contact.
function boardRoom(boards,x,y,z,fx,fz,rail,ahead){
 const d=boards(x,y,z,rail)
 for(let m=.14;m<=ahead+.06;m+=.145)
  if(boards(x+m*fx,y,z+m*fz,rail)<d-.001)return m-.12
 return ahead
}
function slideAlong(surface,n,y,was,to,r){
 if(!surface)return
 const d=surface(to.x,y,to.z,r,n)
 if(d>=r||d<=.0001)return
 // Cancel the inward part of this step. Never pull a stopped
 // player along a wall or out of an already tight parking spot.
 const correction=min(r-d,max(0,((was.x-to.x)*n.x+(was.z-to.z)*n.z)/d))
 to.x+=correction*n.x/d;to.z+=correction*n.z/d
}

export class FootTraffic{
 constructor(driver){
  this.w=driver;this.street=driver.o.folk?.street
  this.near=[];this.close=[];this.people=new Map()
  this.tight=this.turn=this.bias=this.sign=this.guard=0
  this.waiting=0
  this.soles=Array.from({length:8},()=>({}))
  this.attention=this.signal=this.nod=0
  this.gap=this.brakeRoom=9;this.timer=0;this.cool=0
  this.radius=driver.car.id==='tsubame'?.392:driver.car.id==='rusa'?.384:.364
  this.wallNormal={x:0,z:0}
  this.sleeve=this.radius+.103
  this.board=this.radius+.008
  this.collect=(key,x,y,z,yaw,k,u,r,fixed,v,stationary=false,stride=.62,scale=1,chair=false,turn=0,counter=false)=>{
   let p=this.people.get(key)
   if(!p){
    this.graphSize=0
    p={key,dx:0,dz:0,side:0,hold:0,step:0,phase:0,look:0,twist:0,row:0}
    this.people.set(key,p)
   }
   // A cook has both hands over the worktop, with just the apron tie
   // behind the heels. Keep the boot mark and hand animation in place.
   p.counter=counter
   p.contactX=counter?.151*scale*sin(yaw):0
   p.contactZ=counter?.151*scale*cos(yaw):0
   if(counter){x+=p.contactX;z+=p.contactZ;r=.381*scale}
   p.prevX=p.x;p.prevZ=p.z
   p.baseX=x;p.baseZ=z;p.y=y
   p.x=x+p.dx;p.z=z+p.dz
   p.yaw=yaw;p.k=k;p.u=u;p.speed=v
   // Do not ask a spectator filming at the rail to back into it.
   // Walk around a settled row, while arrivals can still yield.
   p.fixed=fixed||!!this.w.crowd?.atRail?.has(key)&&abs(p.dx)+abs(p.dz)<.0001
   p.scale=scale;p.chair=chair;p.turn=turn
   p.stationary=stationary&&!p.fixed
   p.stride=stride||.62
   // A little space for a sideways step is reserved before it begins.
   // Changing the radius at every footfall would make a queue pulse.
   p.radius=p.stationary?r+.013*scale:strideRoom(r,p.stride,scale,max(k,p.step))
   p.room=p.radius+this.radius
   p.seen=this.tick
   this.near.push(p)
  }
  this.keep=key=>{
   const p=this.people.get(key),b=this.w.body
   return p&&(b.x-p.x)**2+(b.z-p.z)**2<27.04
  }
  this.tick=0
  this.sinceFrame=0
 }
 // A free-roam start can coincide with a walking path, a stall,
 // or a pillar. Find the nearest clear patch before the first frame.
 place(pos){
  const w=this.w
  this.traffic=w.o.traffic?.()
  if(!this.street&&!this.traffic?.walk&&!this.traffic?.err)return true
  const start=w.world(pos.x,pos.z,{})
  // Probe from the requested mark towards the street. A whole cafe
  // terrace may belong to a single obstacle in the collision map.
  const search=(origin,steps,stride)=>{
   const y=w.high(origin.x,origin.z)
   this.near.length=0;this.tick++
   visit(this.street,this.traffic,origin.x,y,origin.z,this.collect)
   for(let step=0;step<=steps;step++){
    const d=step*stride,n=max(1,step*6)
    for(let i=0;i<n;i++){
     const a=(i+.5*(step%2))*Math.PI*2/n
     const x=origin.x+d*cos(a),z=origin.z+d*sin(a)
     if(!this.clear(x,z,.32))continue
     const foot=w.high(x,z)
     if(this.street?.fronts?.(x,foot,z,this.sleeve)<this.sleeve)continue
     if(d<4&&abs(foot-y)<.28){
      if(this.near.some(p=>hypot(x-p.x,z-p.z)<p.room+.18))continue
     }else{
      let busy=false
      visit(this.street,this.traffic,x,foot,z,(_,u,v,h,a,k,t,r)=>{
       if(hypot(x-u,z-h)<this.radius+r+.27)busy=true
      })
      if(busy)continue
     }
     const at=w.local(x,z)
     pos.set(at.x,0,at.z)
     return true
    }
   }
   return false
  }
  return search(start,17,.224)||search(w.world(0,0,{}),15,.38)
 }
 // Keep a narrow strip along the car and beside the kerb available.
 clear(x,z,r=.25,ground=null){
  const w=this.w,g=w.hull,land=w.land
  const q=w.local(x,z)
  if(q.x>g.x0-r&&q.x<g.x1+r&&abs(q.z)<g.w+r)return false
  if(land.sd(x,z)<r||land.kind(x,z)===5&&!w.onDeck(x,z))return false
  if(this.street?.boards?.(x,ground??land.y(x,z),z,r)<r)return false
  if(ground!==null&&abs(land.y(x,z)-ground)>.39)return false
  const cars=this.traffic?.L
  if(cars)for(const b of cars){
   const dx=x-b.x,dz=z-b.z
   if(b.gone||dx*dx+dz*dz>64||abs(b.y-w.body.y)>2.4)continue
   const c=cos(b.psi),s=sin(b.psi)
   if(abs(dx*c+dz*s)<.5*b.sp.L+r&&abs(dz*c-dx*s)<.5*b.sp.W+r)return false
  }
  return true
 }
 update(dt){
  const w=this.w,b=w.body,x=b.x,z=b.z,street=this.street
  const tf=this.traffic=w.o.traffic?.()
  this.blocked=false
  this.aisle=false
  this.brakeRoom=9
  this.close.length=0
  if(!street&&!tf?.err&&!tf?.walk&&!this.near.length)return
  this.tick++
  this.near.length=0
  visit(street,tf,x,b.y,z,this.collect,this.keep,b.spd>4.2?7:5.5)
  this.sinceFrame+=dt
  for(const [key,p] of this.people)if(p.seen!==this.tick){
   this.people.delete(key)
   this.graphSize=0
  }
  if(!this.near.length)return
  const speed=hypot(b.vx,b.vz)
  const stick=w.input.length(),manual=!w.auto&&stick>.11
  // Keep the aisle aligned with the player's intention. Using the
  // current velocity here sends the next row into the gap while the
  // player makes a small detour around somebody in front of them.
  const c=cos(w.psi),s=sin(w.psi)
  const cx=manual?(w.input.x*c-w.input.z*s)/stick:speed>.36?b.vx/speed:cos(b.psi)
  const cz=manual?(w.input.z*c+w.input.x*s)/stick:speed>.36?b.vz/speed:sin(b.psi)
  const walking=!w.enter&&(speed>.17||manual||w.auto)
  if(walking&&this.street?.family)this.keepTogether(x,z,cx,cz)
  // Make a lane through a group before reaching its first row. Count
  // only standing people near the intended line, with someone directly
  // in the way. A pair chatting across the street should stay there.
  let line=0,first=Infinity
  if(walking&&manual&&this.near.length>=3)for(const p of this.near){
   if(!p.stationary)continue
   const dx=p.baseX-x,dz=p.baseZ-z
   const fore=dx*cx+dz*cz,side=abs(dz*cx-dx*cz)
   if(fore<-.39||fore>2.96||side>p.room+.5)continue
   if(side<p.room+.09)first=min(first,fore)
   line++
  }
  this.aisle=line>=3&&first<2.84
  const dense=this.aisle&&first<1.16+min(1.05,.62*speed)
  for(const p of this.near){
   const dx=p.baseX-x,dz=p.baseZ-z
   const fore=dx*cx+dz*cz,side=dz*cx-dx*cz
   const d=hypot(dx,dz),v=p.speed
   // At walking speed, wait until a planted spectator really needs a
   // step (about 0.65 s to cover 60 cm). Don't vacate a conversation
   // distance while the player is already braking. Keep the longer
   // lookahead for moving traffic, families and fast approaches.
   let horizon=1.85+.31*speed
   if(!dense&&p.stationary&&!p.hold&&p.together!==this.tick)
    horizon=min(horizon,p.room+.08+speed*(manual||w.auto||speed>2?.68:.25))
   const approach=walking&&fore>-.26&&fore<horizon&&abs(side)<p.room+.19
   const vx=sin(p.yaw),vz=cos(p.yaw)
   const inbound=v>.22&&dx*vx+dz*vz<0&&abs(dx*vz-dz*vx)<p.room+.17&&d<1.65+.42*v
   // The eyes follow a person passing at arm's length. Do not rotate
   // a seated worker around the stool, or a pedestrian facing away.
   const gaze=(dz*vx-dx*vz)/max(.01,d)
   const interest=ease((2.23-d)/1.17)*ease((.91-(dx*vx+dz*vz)/max(.01,d))/.63)
   respond(p,d,fore,interest,dt)
   p.look=damp(p.look,clip(gaze*1.58,-1,1)*interest,7.6,dt)
   p.twist=damp(p.twist,p.fixed?0:.38*p.look,4.1,dt)
   p.facing=p.yaw+p.twist
   p.fx=sin(p.facing);p.fz=cos(p.facing)
   let mx=0,mz=0
   if(!p.fixed){
    p.hold=max(0,p.hold-dt)
    if((approach||inbound)&&p.together!==this.tick){
     // Choose once. Keep to that side until the whole shoulder has
     // passed, including the next frame after a change of direction.
     const fx=approach?cx:vx,fz=approach?cz:vz,l=dz*fx-dx*fz
     if(!p.hold||p.row){
      p.side=abs(l)>.06?Math.sign(l):1
      const safe=s=>this.clear(p.baseX-fz*s*.37,p.baseZ+fx*s*.37,.296,p.y)
      if(!safe(p.side)&&safe(-p.side))p.side*=-1
      p.tx=-fz*p.side;p.tz=fx*p.side
      p.row=0
     }
     const gap=p.tx*dx+p.tz*dz
     p.want=clip(p.room+(dense?.169:.116)-gap,0,v>.2?.94:dense?.93:.631)
     p.hold=.49
    }
    // A second row may be yielding on its own already. Honour its
    // neighbour's larger request on a physics tick, never consume it
    // in the zero-time draw pass. Keep the same foot speed.
    if(dt&&p.extra){
     if(dense&&p.hold&&p.together!==this.tick&&p.tx*p.extraX+p.tz*p.extraZ>.78)
      p.want=max(p.want,p.extra)
     p.extra=0
    }
    // A step aside followed by a slightly slower return to the mark.
    const dest=p.hold?p.want:0
    mx=(p.tx||0)*dest-p.dx;mz=(p.tz||0)*dest-p.dz
    const pace=p.hold?(dense?1.09:.96):.54
    const step=min(1-Math.exp(-7*dt),dt*pace/max(.0001,hypot(mx,mz)))
    mx*=step;mz*=step
    if(abs(mx)+abs(mz)>.00001&&this.clear(p.x+mx,p.z+mz,.285,p.y)){
     p.x+=mx;p.z+=mz
    }
    // Do not carry the offset from a sidestep through a corner on the
    // next GPU tick. Retrace the last safe position if the lane ends.
    if(p.prevX!=null&&(p.dx*p.dx+p.dz*p.dz)>.0001&&
      !this.clear(p.x,p.z,.272,p.y)&&this.clear(p.prevX,p.prevZ,.272,p.y)){
     p.x=p.prevX;p.z=p.prevZ
    }
   }
  }
  if(dt&&walking&&this.near.length>2)this.makeRoom(x,z,dense)
  this.reserved=0
  if(!w.enter){
   for(let i=0;i<2;i++){
    const h=w.steps[i],push=-.48*(h.push||0)
    const travel=push?h.footprint.travel(push):0
    this.reserveFoot(h.p,h.yaw,i,travel+.064*sin(h.roll+push))
   }
   // During the airborne part of a run two heels can already have
   // landing targets. Leave room for both until contact.
   if(w.landing)this.reserveFoot(w.landing.to,w.landing.heading,w.landing.i)
   if(w.swing)this.reserveFoot(w.swing.to,w.swing.heading,w.swing.i)
  }
  this.separate(x,z,dt)
  for(const p of this.near){
   if(!dt&&this.sinceFrame>0&&!p.fixed&&p.speed>.2&&p.shownX!=null)
    this.followStep(p,x,z)
   if((p.x-x)**2+(p.z-z)**2<12.25)this.close.push(p)
   // A sprint can take four metres to stop. Look further than the
   // steering neighbourhood and include the incoming pedestrian's
   // travel, even when the stick has just been released.
   if(speed>2.1){
    const ux=b.vx/speed,uz=b.vz/speed
    const dx=p.x-x,dz=p.z-z
    const a=ux*dx+uz*dz
    const vx=p.speed*sin(p.yaw),vz=p.speed*cos(p.yaw)
    const closing=ux*vx+uz*vz
    const t=clip((a-p.room)/max(1.5,speed-closing),0,.84)
    const lane=ux*dz-uz*dx+t*(ux*vz-uz*vx)
    this.brakeRoom=min(this.brakeRoom,reach(a+closing*t,lane,p.room+.35))
   }
   if(w.auto&&!w.enter&&w.far<1.6){
    const g=w.local(p.x,p.z)
    const side=w.mail?.pending||w.mail?.playing?-g.z:g.z
    if(g.x>-.94-p.radius&&g.x<.51+p.radius&&side<.19-w.hull.w&&side>-.995-w.hull.w-p.radius)this.blocked=true
   }
   p.dx=p.x-p.baseX;p.dz=p.z-p.baseZ
   // A blocked procession waits on its feet. Follow the actual
   // travel between presented frames rather than stepping in place
   // or advancing both the GPU path and the yielding step.
   if(p.shownX==null){
    p.shownX=p.x;p.shownZ=p.z;p.phase=p.u;p.step=p.k
   }
   if(!dt&&this.sinceFrame>0){
    const span=min(.16,this.sinceFrame),length=hypot(p.x-p.shownX,p.z-p.shownZ)
    const k=min(1,length/span/max(1,p.speed))
    p.step=damp(p.step,k,k>p.step?16:9,span)
    if(!p.fixed)p.phase+=min(length,2.36*span)*Math.PI/p.stride
    if(p.k>.12){
     const d=p.u-p.phase
     p.phase+=Math.atan2(sin(d),cos(d))*ease(1-hypot(p.dx,p.dz)*2.4)*min(1,span*12)
    }
    p.stepping=p.stationary&&sidestep(p,span,w.land)
    p.shownX=p.x;p.shownZ=p.z
   }
   p.motion=p.stationary?0:p.fixed||p.turn?p.k:p.step
   // Store the stride (mm) and the continuous 0..1 step blend.
   p.motionCode=2*Math.round(1000*p.stride)+p.motion
   p.active=!!p.stepping||p.nod>.001||abs(p.dx)+abs(p.dz)+abs(p.twist)+abs(p.look)+abs(p.step-p.k)>.003
  }
 }
 // Family groups have one common side to step towards. A parent
 // closer to the path shields the child, even if the player's line
 // of travel passes through the middle of the pair.
 keepTogether(x,z,c,s){
  for(const p of this.near){
   if(!p.stationary||typeof p.key!=='number')continue
   const mate=this.street.family[p.key]
   if(!(mate>=0&&mate>p.key))continue
   const q=this.people.get(mate)
   if(!q?.stationary)continue
   const u=p.baseX-x,v=p.baseZ-z,a=q.baseX-x,b=q.baseZ-z
   const left=c*v-s*u,right=c*b-s*a,front=c*u+s*v,back=c*a+s*b
   if(max(front,back)<-.41||min(front,back)>2.85||
      min(abs(left)-p.room,abs(right)-q.room)>.26)continue
   const child=p.scale<q.scale?left:right
   // Keep the chosen side through small changes of heading.
   let side=p.hold&&p.together===this.tick-1&&abs(p.tz*c-p.tx*s)>.66?
      Math.sign(p.tz*c-p.tx*s):Math.sign(left+right+.86*child)||1
   let move=0
   for(let i=0;i<2;i++){
    const d=clip(max(p.room-side*left,q.room-side*right)+.1,0,.97)
    const safe=r=>this.clear(r.baseX-s*d*side,r.baseZ+c*d*side,.275,r.y)
    if(!d||safe(p)&&safe(q)){move=d;break}
    side*=-1
   }
   // A wall can rule out either step. Hold together and let the
   // player's path bend around the outside instead.
   for(const r of [p,q]){
    r.tx=-s*side;r.tz=c*side;r.side=side;r.want=move
    r.together=this.tick;r.hold=.42;r.row=0
   }
  }
 }
 // On a crowded pavement a person in the front row may have no room
 // to yield yet. Let the neighbours beside them take up *only* the
 // missing space, starting on their next tick. No motion is forced on
 // a shopkeeper, occupied chair or somebody walking across the road.
 makeRoom(x,z,dense){
  const L=this.near
  for(const p of L){
   if(!p.hold||p.speed>.2||p.fixed||p.row>=4||p.want<.045)continue
   if((p.x-x)**2+(p.z-z)**2>13.7)continue
   for(const q of L){
    if(q===p||q.speed>.2||q.fixed||q.together===this.tick)continue
    if(q.hold&&(q.tx*p.tx+q.tz*p.tz<.78||(q.row?q.row<=p.row:!dense)))continue
    const dx=q.baseX-p.baseX,dz=q.baseZ-p.baseZ
    const out=dx*p.tx+dz*p.tz,across=dx*p.tz-dz*p.tx
    const gap=p.radius+q.radius+.043
    if(out<.24||out>gap+p.want||abs(across)>=gap)continue
    const need=min(dense?1.17:.611,p.want+Math.sqrt(gap*gap-across*across)-out)
    if(need<.038||q.hold&&q.want>need+.02)continue
    if((!q.hold||q.want<need-.024)&&
       !this.clear(q.baseX+p.tx*need,q.baseZ+p.tz*need,.295,q.y))continue
    if(q.hold&&!q.row){
     if(!q.extra||need>q.extra){q.extra=need;q.extraX=p.tx;q.extraZ=p.tz}
     continue
    }
    q.row=p.row+1;q.tx=p.tx;q.tz=p.tz;q.want=need
    q.hold=min(.48,p.hold)
   }
  }
 }
 // Two circles cover a rolled work boot as well as a flat sneaker.
 // The ankle is behind the midpoint, and each foot turns out slightly.
 reserveFoot(point,yaw,i,offset=0){
  const w=this.w,a=(yaw??w.yaw)+(i?-.082:.082)
  const c=cos(a),s=sin(a)
  for(let j=0;j<2;j++){
   const t=this.soles[this.reserved++],d=(j?.132:-.018)+offset
   w.world(point.x+d*c,point.z-d*s,t)
   t.r=.106
  }
 }
 // Remove the forbidden part of a step. If the kerb blocks a requested
 // displacement, keep its tangent. The queue can slow without nudging
 // the front row through a pillar, across a rail or into a car.
 adjust(p,ax,az,x,z){
  const dx=ax-p.x,dz=az-p.z
  if(abs(dx)+abs(dz)<.00004)return false
  const r=.275
  if(!this.clear(ax,az,r,p.y)){
   const land=this.w.land,edge=land.sd(ax,az)
   if(edge<r&&land.out&&land.out(ax,az,this.normal||(this.normal={}))){
    const n=this.normal,k=clip(r-edge,0,hypot(dx,dz))
    ax+=n.x*k;az+=n.z*k
   }
   if(!this.clear(ax,az,r-.001,p.y)){
    if(abs(dx)>.0001&&this.clear(p.x+dx,p.z,r,p.y)){ax=p.x+dx;az=p.z}
    else if(abs(dz)>.0001&&this.clear(p.x,p.z+dz,r,p.y)){ax=p.x;az=p.z+dz}
    else return false
   }
  }
  // No propagation into the player. If the requested separation is
  // blocked the next row must take up the remaining distance.
  const u=ax-x,v=az-z,limit=p.room+.012
  if(u*u+v*v<limit*limit){
   const l=hypot(u,v)
   if(l<.00001)return false
   ax=x+u*limit/l;az=z+v*limit/l
   if(!this.clear(ax,az,r-.001,p.y))return false
  }
  if(abs(p.x-ax)+abs(p.z-az)<.00004)return false
  p.x=ax;p.z=az
  return true
 }
 reserveDoor(p,dt){
  const w=this.w,l=w.local(p.x,p.z),g=w.hull
  const sign=w.mail?.playing?-1:1,out=g.w+1.08+p.radius+sign*l.z
  const back=l.x+.98+p.radius,front=.54+p.radius-l.x
  if(out<=0||min(back,front)<=0||sign*l.z>=-g.w+.22)return
  const v=out<min(back,front)?w.world(l.x,l.z-sign*out):w.world(l.x+(back<front?-back:front),l.z)
  const ax=v.x-p.x,az=v.z-p.z
  const speed=w.enter?1:min(1,dt*1.09/max(.001,hypot(ax,az)))
  if(this.clear(p.x+ax*speed,p.z+az*speed,.265,p.y)){
   p.x+=ax*speed;p.z+=az*speed
  }
 }
 // In a pinched aisle the two contact circles may separate and leave
 // a much bigger gap in one tick. Walk the remaining arc around the
 // player over the next step, provided that point is still clear.
 followStep(p,x,z){
  const dx=p.x-p.shownX,dz=p.z-p.shownZ
  const reach=(p.speed+1.22)*this.sinceFrame
  if(dx*dx+dz*dz<=reach*reach)return
  const u=.96*reach/hypot(dx,dz)
  let X=p.shownX+dx*u,Z=p.shownZ+dz*u
  const d=hypot(X-x,Z-z),r=p.room+.012
  if(d<r){
   if(d<.001)return
   X=x+(X-x)*r/d;Z=z+(Z-z)*r/d
  }
  if(!this.clear(X,Z,.275,p.y))return
  for(const q of this.near){
   if(q===p)continue
   const a=X-q.x,b=Z-q.z,dist=hypot(a,b)
   const radius=q.chair?seatEdge(q,a/max(dist,.001),b/max(dist,.001)):q.radius
   if(dist<p.radius+radius)return
  }
  for(let i=0;i<this.reserved;i++){
   const t=this.soles[i]
   if(hypot(X-t.x,Z-t.z)<t.r+p.radius)return
  }
  p.x=X;p.z=Z
 }
 // Cache potential contacts. Large gatherings use the same small
 // neighbourhood for many frames and all the separation iterations.
 // Rebuild before the two skin margins can close a gap.
 contacts(){
  const L=this.near,n=L.length
  if(this.graphSize===n&&L.every((p,i)=>
    p.index===i&&abs(p.x-p.cx)<.167&&abs(p.z-p.cz)<.167))return
  this.graphSize=n
  for(let i=0;i<n;i++){
   const p=L[i],pairs=p.pairs||(p.pairs=[])
   pairs.length=0;p.index=i;p.cx=p.x;p.cz=p.z
   for(let j=i+1;j<n;j++){
    const q=L[j]
    if(abs(q.x-p.x)<1.86&&abs(q.z-p.z)<1.86)pairs.push(q)
   }
  }
 }
 // A pedestrian cannot cross the line between two obstacles if the
 // passage has closed. Two independent pushes there can alternate,
 // then eject the walker through the gap in one frame. Solve for the
 // intersection of the two clearances on the side they came from.
 yieldAtSeat(p,q,x,z,r){
  if(p.prevX==null)return false
  const u=q.x-x,v=q.z-z,a=p.room+.012
  const dist2=u*u+v*v
  if(dist2>=(a+r)**2||dist2<.01)return false
  const d=Math.sqrt(dist2),cx=u/d,cz=v/d
  const along=(p.x-x)*cx+(p.z-z)*cz
  if(along<=0||along>=d)return false
  const mid=(dist2+a*a-r*r)/(2*d)
  const side=(p.prevZ-z)*cx-(p.prevX-x)*cz<0?-1:1
  const stop=Math.sqrt(max(.00001,a*a-mid*mid))
  if(side*((p.z-z)*cx-(p.x-x)*cz)>=stop)return false
  return this.adjust(p,x+mid*cx-side*cz*stop,z+mid*cz+side*cx*stop,x,z)
 }
 separate(x,z,dt){
  const w=this.w,L=this.near,door=w.enter||w.auto&&w.far<2.73
  for(const p of L){
   if(p.fixed)continue
   if(door)this.reserveDoor(p,dt)
   const dx=p.x-x,dz=p.z-z,r=p.room+.012
   if(dx*dx+dz*dz>=r*r)continue
   const d=hypot(dx,dz)
   // Use the previous side of contact even when the next frame has
   // a large time step, e.g. the first frame after a phone resumes.
   const a=(p.prevX??p.x)-x,b=(p.prevZ??p.z)-z,l=hypot(a,b)
   const ex=l<.00001?1:a/l,ez=l<.00001?0:b/l
   if(d>.001&&dx*ex+dz*ez>0&&this.adjust(p,x+dx*r/d,z+dz*r/d,x,z))continue
   if(l>=r-.014&&l<r+.24){
    p.x=x+ex*max(r,l);p.z=z+ez*max(r,l)
   }else{
    p.x=x+ex*r;p.z=z+ez*r
   }
  }
  const dense=L.length>14
  for(let iter=0;iter<11;iter++){
   if(dense)this.contacts()
   let changed=false
   for(let k=0;k<L.length;k++){
    const p=L[k]
    const dx=p.x-x,dz=p.z-z,d2=dx*dx+dz*dz
    if(d2>29)continue
    const extent=ease((29-d2)/12)
    const links=dense?p.pairs:L
    for(let j=dense?0:k+1;j<links.length;j++){
     const q=links[j]
     if(p.fixed&&q.fixed)continue
     let sx=p.x-q.x,sz=p.z-q.z
     // A small buffer absorbs the first cm of compression in a long
     // queue. Keep a stopped walker wide enough for the next stride.
     const buffer=(p.chair||q.chair)?.028:.006
     const maxR=p.radius+q.radius+buffer
     if(abs(sx)>=maxR||abs(sz)>=maxR)continue
     const d=hypot(sx,sz)
     if(d>=maxR)continue
     if(d>.00001){sx/=d;sz/=d}else{sx=1;sz=0}
     const a=p.chair?seatEdge(p,-sx,-sz):p.radius
     const b=q.chair?seatEdge(q,sx,sz):q.radius
     const needed=(a+b+buffer)*extent-d
     if(needed<.0001)continue
     if(q.chair&&!p.fixed&&this.yieldAtSeat(p,q,x,z,a+b+buffer)||
        p.chair&&!q.fixed&&this.yieldAtSeat(q,p,x,z,a+b+buffer)){
      changed=true
      continue
     }
     const part=needed*(q.fixed?1:.5)
     if(!p.fixed)changed=this.adjust(p,p.x+sx*part,p.z+sz*part,x,z)||changed
     if(!q.fixed){
      const rest=needed+d-((p.x-q.x)*sx+(p.z-q.z)*sz)
      changed=this.adjust(q,q.x-sx*rest,q.z-sz*rest,x,z)||changed
     }
    }
    if(p.fixed||d2>4)continue
    for(let i=0;i<this.reserved;i++){
     const t=this.soles[i],u=p.x-t.x,v=p.z-t.z,r=p.radius+t.r
     if(abs(u)>=r||abs(v)>=r)continue
     const len=hypot(u,v)
     if(len>=r-.0001||len<.00001)continue
     changed=this.adjust(p,t.x+u*r/len,t.z+v*r/len,x,z)||changed
    }
    if(w.enter||w.mail?.playing)this.reserveDoor(p,dt)
   }
   if(!changed)break
  }
 }
 // Re-read the GPU clock and the crossing signals after this frame's
 // traffic simulation. Paint the actual collision positions.
 present(){
  if(this.street)this.street.visitor=this.w.up>.91&&!this.w.enter?this.w.body:null
  this.street?.restore()
  this.update(0)
  this.sinceFrame=0
  for(const p of this.near)if(p.active){
   // Preserve the authored curb offset (and jump height). Only take
   // the difference in pavement height caused by this sidestep.
   p.floorDelta=0
   if(!p.fixed&&abs(p.dx)+abs(p.dz)>.012){
    const land=this.w.land
    const ground=land.y(p.baseX,p.baseZ)
    if(abs(p.y-ground)<.29){
     const dy=land.y(p.x,p.z)-ground
     if(abs(dy)<.24)p.floorDelta=dy
    }
   }
   if(this.street&&typeof p.key==='number')this.street.paint(p)
  }
 }
 draw(q,o){
  const p=this.people.get(q)
  o.passing=0
  if(!p?.active||q.seat||q.c>.002||q.lean>.002)return
  o.y+=p.floorDelta||0
  o.x=p.x;o.z=p.z;o.yaw=p.facing;o.roll=p.motionCode;o.pitch=p.phase%(2*Math.PI)+8*Math.round(1024*(q.turn||0))
  o.passing=contact(p)
 }
 dispose(){
  if(this.street){
   this.street.visitor=null
   this.street.encounter=null
   this.street.restore()
  }
  this.near.length=0;this.close.length=0;this.people.clear()
 }
 sightline(body,lens,pitch){
  if(!this.near.length||abs(pitch+.1)>.53)return 0
  const x=lens.x-body.x,z=lens.z-body.z,len=hypot(x,z)
  if(len<.68)return 0
  let rise=0
  for(const p of this.near){
   const a=p.x-(p.contactX||0)-body.x,b=p.z-(p.contactZ||0)-body.z
   const along=(a*x+b*z)/len,side=abs(a*z-b*x)/len
   if(along<.17||along>len+.69||side>.91)continue
   const edge=ease((.91-side)/.61)*ease((along-.17)/.64)*ease((len+.69-along)/.6)
   const height=p.y+(p.radius>.51?1.43:1.85)
   const pivot=this.w.body.y+1.27
   const need=clip((height-pivot)*len/max(.67,along)+pivot-lens.y,0,1.08)
   rise=max(rise,edge*need)
  }
  return rise*ease((.53-abs(pitch+.1))/.36)
 }
 // Probe a fan of short paths along the stick. Prefer a straight gap
 // and keep a chosen side until past the obstacle. No stick, no motion.
 steer(input,dt){
  const w=this.w,{x,z,psi}=w.body,l=input.length(),count=this.close.length
  const c=cos(w.psi),s=sin(w.psi)
  const cx=l>.01?(input.x*c-input.z*s)/l:cos(psi)
  const cz=l>.01?(input.z*c+input.x*s)/l:sin(psi)
  const ahead=1.26+.68*w.run
  // A freestanding sign blocks the line of travel below the elbows.
  // Check the next step as well as the current one, so a steady
  // forward stick takes the open side rather than snagging a rail.
  const boards=l>.05&&this.street?.boards
  const foot=w.body.y
  const rail=this.board-.018
  const near=boards&&boards(x,foot,z,2.6)<ahead+rail
  const toBoard=near?boardRoom(boards,x,foot,z,cx,cz,rail,ahead):ahead
  let yielding=this.aisle
  let nearest=9,side=0,forward=0,people=0,direct=9,arms=9,opening=0,left=9,right=9,chairs=0
  for(const p of this.close){
   const dx=p.x-x,dz=p.z-z
   const a=dx*cx+dz*cz,b=dz*cx-dx*cz
   const dist=hypot(dx,dz)-p.room
   if(a>0&&a<ahead+p.room&&abs(b)<p.room+.12&&(!p.stationary||p.together===this.tick))
    yielding=false
   if(p.chair&&a>-.39&&abs(b)<p.room+.43)chairs|=b<0?1:2
   // Read where the pair is going, not the opening they will fill
   // in the next step. Avoid both parties dodging to the same side.
   if(p.together===this.tick&&p.hold&&p.want>.05&&a>0&&a<2.5&&abs(b)<p.room+.26)
    opening+=p.tx*cz-p.tz*cx
   // At a crosswalk both parties can be moving. Start folding the
   // elbows one beat before the bodies have to turn, in either
   // direction. Do not steer on this forecast or restrict the stick.
   const vx=p.speed*sin(p.yaw)-w.body.vx,vz=p.speed*cos(p.yaw)-w.body.vz
   const t=clip(-(dx*vx+dz*vz)/max(.01,vx*vx+vz*vz),0,.19)
   const x1=dx+t*vx,z1=dz+t*vz
   arms=min(arms,dist,hypot(x1,z1)-p.room)
   if(a>-.39){
    if(dist<.43)people++
    if(b<0)left=min(left,dist)
    else right=min(right,dist)
   }
   if(dist<nearest&&a>-.39){nearest=dist;side=b;forward=a}
   direct=min(direct,reach(a,b,p.room+(p.counter?.018:.061)))
  }
  this.count=people
  this.dist=nearest
  this.cool=max(0,this.cool-dt)
  if(nearest<.37&&forward>.14&&l>.11&&this.cool<=0&&!w.auto){
   this.signal=side<0?-1:1
   this.timer=.94;this.cool=3.1+.55*w.behavior.r.beat
  }
  this.timer=max(0,this.timer-dt)
  this.attention=damp(this.attention,this.timer>.33?this.signal:0,12,dt)
  this.nod=ease((.82-this.timer)/.21)*ease((this.timer-.24)/.29)
  // The discs already include both bodies. A passer-by on just one
  // side calls for a small adjustment. Turn the shoulders fully only
  // when there is someone on each side or no clear line ahead.
  const corridor=chairs===3
  const narrow=max(ease((.43-max(left,right))/.29),ease((.72-direct)/.68))
  const close=corridor?ease((.89-nearest)/.79):ease((.36-nearest)/.32)*(.44+.56*narrow)
  const guarded=corridor?ease((.92-arms)/.81):ease((.36-arms)/.31)*(.64+.36*narrow)
  this.guard=damp(this.guard,guarded,guarded>this.guard?11:6,dt)
  if(close>.14&&(this.tight<.2||!this.sign)){
   this.sign=abs(side)>.07?-Math.sign(side):-1
  }
  this.tight=damp(this.tight,close,close>this.tight?8:6.1,dt)
  this.turn=damp(this.turn,close*this.sign,6.9,dt)
  // Don't steer into the very step a row is taking to let us pass.
  // Slow down on measured free space until the aisle opens. If a wall
  // prevents that step, resume ordinary steering around the queue.
  this.waiting=yielding&&l>.11&&direct<ahead&&w.body.spd<.31?this.waiting+dt:0
  const avoid=toBoard<ahead
  let aim=0,room=avoid?min(direct,toBoard):direct
  if(avoid||l>.05&&count&&direct<ahead&&(!yielding||this.waiting>.68)){
   let best=-10
   for(const a of angles){
    if(!w.auto&&abs(a)>1)continue
    const fx=cx*cos(a)-cz*sin(a),fz=cz*cos(a)+cx*sin(a)
    let space=near?boardRoom(boards,x,foot,z,fx,fz,rail,ahead):ahead
    for(const p of this.close){
     const dx=p.x-x,dz=p.z-z
     space=min(space,reach(dx*fx+dz*fz,dz*fx-dx*fz,p.room+(p.counter?.005:.043)))
    }
    if(a){
     const distance=min(.76,space)
     if(!this.clear(x+fx*distance,z+fz*distance,.263,w.body.y))continue
    }
    const merit=space*cos(a*.91)-.156*abs(a)-.239*abs(a-this.bias)
      -.94*max(0,-a*clip(opening,-1,1))
    if(merit>best+.001){best=merit;aim=a;room=space}
   }
  }
  // The 3.5 m neighbourhood is a search radius. A spectator out of
  // the path must not put an artificial speed limit on the whole plaza.
  const pass=w.eve&&terracePass(this,x,z,cx,cz)
  if(pass){
   // Keep the short-range fan for walkers who are still arriving.
   let free=pass.room,fx=cx*cos(pass.aim)-cz*sin(pass.aim),fz=cz*cos(pass.aim)+cx*sin(pass.aim)
   for(const p of this.close)if(!p.fixed){
    const dx=p.x-x,dz=p.z-z
    free=min(free,reach(dx*fx+dz*fz,dz*fx-dx*fz,p.room+.05))
   }
   if(pass.halt||free>.43||free>room){aim=pass.aim;room=free}
  }
  const approach=direct<ahead?min(room,direct+.44):9
  const aisle=ease((1.07-max(left,right))/.63)
  const roomAhead=9-(7.86+.86*this.tight)*aisle
  this.gap=corridor?min(room,direct+.44,1.185-this.tight):
   min(approach,roomAhead,9-8.18*ease((.43-min(nearest,arms))/.34))
  this.bias=damp(this.bias,aim,aim?9.1:12.5,dt)
  if(!count&&!avoid&&!pass&&abs(this.bias)<.002)return input
  const stop=pass?.halt?ease((room-.066)/.45):ease((room-.026)/.405)
  const slow=(1-0.34*this.tight)*stop
  const dx=input.x,dz=input.z,a=this.bias
  const adjusted=input.clone().set((dx*cos(a)-dz*sin(a))*slow,0,(dz*cos(a)+dx*sin(a))*slow)
  return adjusted
 }
 // Slide along the first contact, then re-test ALL discs. Pushing away
 // from a second person must not put us through the first, a wall or a car.
 constrain(was,to){
  const n=this.wallNormal,y=this.w.body.y
  slideAlong(this.street?.boards,n,y,was,to,this.board)
  slideAlong(this.street?.fronts,n,y,was,to,this.sleeve)
  const L=this.close
  if(!L.length)return
  let dx=to.x-was.x,dz=to.z-was.z
  const length=hypot(dx,dz)
  if(length<.000001)return
  let hit=false
  for(let n=0;n<4;n++){
   let k=1,contact
   const d=hypot(dx,dz)
   if(d<1e-6)break
   for(const p of L){
    const x=p.x-was.x,z=p.z-was.z
    if(abs(x)>d+p.room||abs(z)>d+p.room)continue
    const u=reach((x*dx+z*dz)/d,(z*dx-x*dz)/d,p.room)/d
    if(u<k){k=u;contact=p}
   }
   if(!contact)break
   hit=true
   const a=was.x+dx*k-contact.x,b=was.z+dz*k-contact.z
   const q=min(0,dx*a+dz*b)*(1-k)/max(.00001,a*a+b*b)
   dx-=a*q;dz-=b*q
  }
  if(!hit)return
  to.x=was.x+dx;to.z=was.z+dz
  const conflict=L.some(p=>hypot(to.x-p.x,to.z-p.z)<min(p.room,hypot(was.x-p.x,was.z-p.z))-.00001)
  if(conflict||!this.clear(to.x,to.z,.21,this.w.body.y)){
   to.x=was.x;to.z=was.z
  }
 }
 // The foot planner sees the same neighbours as the root. Keep toes
 // back even when the player starts running a step before a queue.
 shoe(at,shoe){
  if(!this.close.length)return
  const w=this.w
  // Start at the planted stance and sweep towards the desired landing.
  // Projecting a single endpoint can put the foot on the opposite side
  // of the queue and make that whole row jump to accommodate it.
  const c=cos(w.yaw),s=sin(w.yaw),u=shoe.rest
  const baseX=w.pos.x+u.x*c+u.z*s,baseZ=w.pos.z+u.z*c-u.x*s
  const origin=w.world(baseX,baseZ,{}),target=w.world(at.x,at.z)
  const dx=target.x-origin.x,dz=target.z-origin.z,d=hypot(dx,dz)
  if(d<.0001)return
  let travel=d
  for(const p of this.close){
   const x=p.x-origin.x,z=p.z-origin.z,r=p.radius+.258
   if(abs(x)>d+r||abs(z)>d+r)continue
   travel=min(travel,reach((x*dx+z*dz)/d,(z*dx-x*dz)/d,r))
  }
  if(travel<d){
   at.x=baseX+(at.x-baseX)*travel/d
   at.z=baseZ+(at.z-baseZ)*travel/d
  }
 }
}
