// Little actions ride on the actual steps. No extra root motion, input
// delay, or second animation clock for the supporting foot.
import {topOf} from './wardrobe.js'
import {rise,mix,limit,roles} from './driver-manner.js'
import {adjustPose,performArm} from './gesture.js'
import {contacts} from './reach-points.js'
import {RunnerBreath} from './runner-breath.js'

const damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt))
const pass=(t,a,b,c,d)=>rise(a,b,t)*(1-rise(c,d,t))
// Between the larger gestures let the eyes find a resting point, then
// the chin and finally the shoulders. Keep the feet planted. A runner
// taking a breath or a player reaching for the car has priority.
export function atRest(w,amount){
 const a=w.acting
 const free=a.pause*(1-amount)*(1-a.squeeze)*(1-w.portrait)
 if(free<.001)return null
 const {id,beat,i}=a.r
 const local=a.time/beat+.74*i+w.behavior.visit*.63
 const u=local%7.81,side=(Math.floor(local/7.81)+i)%2?1:-1
 const eyes=pass(u,.10,.23,2.13,2.57)-.66*pass(u,4.1,4.32,5.7,6.34)
 const head=pass(u,.23,.73,2.34,2.94)-.58*pass(u,4.26,4.88,5.87,6.74)
 const hold=pass(u,.37,1.19,2.32,3.22)-pass(u,4.45,5.31,5.74,7.26)
 const beat1=pass(u,.94,1.17,1.24,1.51),beat2=pass(u,1.47,1.61,1.68,1.92)
 const tick=beat1+.61*beat2
 let nod=0,tilt=0,flick=0,grasp=0,lid=0,hand=1,focus=1
 switch(id){
 case 'tsubame': // Check the street, catch the weight of the paper bag.
  nod=-.039*beat1;flick=.066*hold;grasp=.15*beat1;focus=1.22;break
 case 'shihu': // Roll a shoulder back, count lightly on one hand.
  tilt=.044*hold;nod=.029*beat1;flick=.047*head;grasp=.16*tick;hand=-1;break
 case 'kitsune': // Stifle a sleepy nod, then look out from under the fringe.
  lid=.53*pass(u,.81,1.09,1.37,1.81);nod=-.073*pass(u,.67,1.29,1.56,2.28)
  tilt=-.04*head;grasp=.086*hold;focus=.69;break
 case 'mikado': // A two-beat pickup and a delayed head bob.
  nod=-.045*tick;tilt=.033*hold;grasp=.174*tick;flick=.064*(beat1-beat2);hand=-1;break
 case 'rusa': // Survey the ridge. Uncurl the fingers on the exhale.
  nod=.061*head;flick=.027*hold;grasp=-.137*hold;focus=1.23;break
 case 'okami': // Let the shoulders fall a fraction after the chin.
  nod=-.048*head;lid=.22*beat1;flick=-.05*hold;grasp=.098*beat2;hand=-1;break
 }
 return {gaze:free*side*.39*eyes*focus,turn:-free*side*head*focus*.134,
  twist:-free*side*hold*.055,nod:nod*free,tilt:tilt*free,lid:lid*free,
  hand,flick:free*flick,grasp:free*grasp,free}
}
const manners={
 // Time before first opportunity, weight on the resting hip, returned
 // nod, upper-body turn in a gap, and gestures appropriate in motion.
 tsubame:{delay:.57,hip:-.82,nod:.083,turn:.95,moves:['strap','bag','hem','pocket'],quick:'strap'},
 shihu:  {delay:.71,hip:1.1,nod:.139,turn:.86,moves:['apron','hem','count','belt'],quick:'apron'},
 kitsune:{delay:1.08,hip:-.73,nod:.048,turn:.99,moves:['hem','pocket','zip','fringe']},
 mikado: {delay:.82,hip:.82,nod:.102,turn:.88,moves:['phones','tap','neck']},
 rusa:   {delay:1.19,hip:-.58,nod:.072,turn:.78,moves:['watch','cuff','check']},
 okami:  {delay:1.06,hip:.78,nod:.089,turn:.74,moves:['belt','collar','hem','beard']}
}
const right=new Set(['bag','apron','pocket','phones','collar','zip','tap','beard'])
const high=new Set(['phones','collar','zip','neck','strap','watch','fringe','beard'])

// Hitting a pose with every joint at the same time reads as a puppet.
// Lead with the eyes, catch up at the ribs, let the free arm settle last.
// Each person also has a distinct, close-to-the-chest acknowledgement.
const accents={
 //                 reach  settle  head   hand  brow   upper, out, elbow, inward, wrist, roll, curl
 tsubame:{twist:.11,  lag:.82, nod:.06,  hand:.61, brow:.24, palm:[22,14,115,52,4,16,.27]},
 shihu:  {twist:.166, lag:1.1, nod:.10,  hand:.94, brow:.34, palm:[32,20,109,40,5,36,.08]},
 kitsune:{twist:.077, lag:1.2, nod:.032, hand:.33, brow:.07, palm:[14,11,108,57,6,-7,.31]},
 mikado: {twist:.143, lag:.95, nod:.089, hand:.82, brow:.26, palm:[31,18,118,39,3,21,.13]},
 rusa:   {twist:.091, lag:.88, nod:.047, hand:.59, brow:.10, palm:[19,14,107,43,4,27,.19]},
 okami:  {twist:.122, lag:1.3, nod:.076, hand:.48, brow:.14, palm:[16,15,102,48,6,15,.24]}
}

// Direction in the driver's frame. Ignore the car behind the player
// when it is already receding, on a bridge, or parked.
export function passingCar(w){
 const b=w.body,cars=w.people?.traffic?.L
 if(!cars?.length)return null
 let time=2.65,notice=null
 for(const car of cars){
  const v=car.spd||0
  if(car.gone||v<1.45||Math.abs(car.y-b.y)>2.45)continue
  const dx=car.x-b.x,dz=car.z-b.z
  if(dx*dx+dz*dz>13*13)continue
  const c=Math.cos(car.psi),s=Math.sin(car.psi)
  const along=-dx*c-dz*s-.5*car.sp.L
  const across=Math.abs(dx*s-dz*c)-.5*car.sp.W
  const t=along/v
  if(t<-.11||t>=time||across>4.8)continue
  time=t
  notice=car
 }
 return notice
}
function gesture(id,key,quick){
 const side=+right.has(key)
 let pin=contacts[id][side][key]
 // A runner steadies the load with the elbow tucked. Rotate the fingers
 // about the strap contact so the sleeve still clears the ribs. The
 // walking grip and the shared reach table must stay unchanged.
 if(quick&&key==='strap'&&pin){
  const grip=pin[1].slice()
  grip[5]-=11
  pin=[pin[0],grip,pin[2],pin[3]]
 }
 const angles=pin?pin[1]:adjustPose(id,side,key)
 const elbow=key==='apron'?(quick?[.075,-.14,.06]:[.19,0,.14]):
  quick&&key==='strap'?[0,-.18,0]:null
 // Reach past the moving cloth before crossing to the strap or tie.
 const sweep=key==='apron'?[.115,.059,.105]:
  key==='strap'?[.095,.044,-.17]:null
 // Lift through a bent-elbow passing pose before turning the palm
 // in towards the body. A straight interpolation from the back swing
 // to the cuff, zip or ear can cut right through the near thigh.
 const lift=pin?.[0]===4||key==='neck'||key==='phones'||(!pin&&angles[2]>=80)
 return {key,side,pin,angles:angles.slice(),arc:lift?angles:null,
  elbow,sweep,dial:+(key==='watch'),strength:1,weight:0,wristLimit:.42}
}
const halfway=[14,26,60,26,4,0,.27]
function tuck(id,side,front){
 // Leading palm over the ribs, trailing hand alongside the hip.
 // Keep the newspaper bag and the apron inside the elbows.
 const room=id==='shihu'?13:id==='tsubame'&&side?6:id==='rusa'?3:0
 // Pass the fingers around the hip on both lift and release. The arc
 // vanishes at either end and preserves the two original bone lengths.
 // On the trailing side the palm instead turns in away from the
 // neighbour. Keep the arc short on the broad or loaded silhouettes.
 const wide=id==='rusa'||id==='mikado'||id==='shihu'
 const arc=id==='mikado'?.06:id==='shihu'?.064:id==='okami'?.032:.052
 const outward=!front&&wide?.023:arc
 // The lowest part of the leading arc must clear the trousers before
 // the shoulder turns. A hand already high on the ribs needs much
 // less room, especially with a neighbour on the other side.
 const hem=id==='tsubame'?.133:id==='shihu'?.11:id==='okami'?.093:.114
 return {outward,hem,angles:front?
  [18,14+room,111,25,5,-5,.35]:
  [-13,17+room,83,wide?12:6,5,10,.28]}
}
export class StrideActing{
 constructor(id){
  this.r=roles[id];this.m=manners[id]
  this.accent=accents[id]
  this.runner=new RunnerBreath(id)
  this.lean=this.drag=this.late=this.check=this.carry=this.pulse=0
  this.roll=this.sweep=this.offer=this.courtesy=this.releaseTurn=0
  this.time=0;this.load=0;this.breath=0;this.lung=.86*this.r.i
  this.air=this.airSpeed=0
  this.delay=this.m.delay;this.count=0
  this.ready=this.idle=this.release=this.recovery=this.first=this.pause=0
  this.eyes=this.head=this.dip=this.watch=this.shoulder=this.rest=0
  this.glance=this.glanceWait=0;this.notice=null
  this.hands=[null,null]
  this.close=[0,1].map(i=>[tuck(id,i,0),tuck(id,i,1)])
  this.front=[0,0];this.squeeze=0
 }
 advance(w,dt){
  const r=this.r,m=this.m,o=w.conditions,p=w.people
  const speed=w.stride,run=w.run
  const moving=speed>.14||w.input.length()>.12
  const manual=!w.auto&&!w.inspecting
  const crowd=Math.max(p?.tight||0,p?.guard||0)
  const space=manual?1-rise(.02,.7,crowd):0
  this.time+=dt
  this.runner.advance(w,dt)
  const effort=limit(.58*this.runner.effort+.42*run*speed+.048*speed)
  this.load=damp(this.load,effort,effort>this.load?.46/r.beat:.32/(r.beat*r.effort),dt)
  this.lung+=dt*(1.52/r.beat+1.96*this.load+.44*speed+.12*Math.sin(.67*this.time))
  this.breath=(Math.sin(this.lung)+.13*Math.sin(2*this.lung+.56))*
    (1-Math.max(this.runner.pant,this.runner.recover))
  this.recovery=damp(this.recovery,moving?0:this.load,3.7,dt)
  if(moving){
   if(this.idle>.78||!this.ready)this.first=1
   this.ready=1
   this.idle=0
  }else this.idle+=dt
  this.first=Math.max(0,this.first-dt)
  const stopped=rise(.13,1.16,this.idle)*space
  const relax=this.runner.hold||w.enter||w.nearDoor||w.mail?.playing||this.action?0:stopped
  this.pause=damp(this.pause,relax,relax>this.pause?4.2:16,dt)
  const pressure=.63*Math.sin(.72*this.time/r.beat+r.i)+.37*Math.sin(1.41*this.time+.53)
  this.rest=damp(this.rest,stopped*(m.hip+.82*pressure),2.65,dt)
  this.squeeze=damp(this.squeeze,crowd,11,dt)
  // Blend which arm is in front if another passer-by takes the
  // opposite side. Keep the arm with a load closer to the body.
  for(let i=0;i<2;i++)this.front[i]=damp(this.front[i],+(i===+((p?.sign||0)>0)),8,dt)

  this.glanceWait=Math.max(0,this.glanceWait-dt)
  if(manual&&w.approaching&&this.glanceWait===0&&this.notice!==w.approaching){
   const b=w.body,c=w.approaching
   const side=(c.z-b.z)*Math.cos(b.psi)-(c.x-b.x)*Math.sin(b.psi)
   this.direction=side<0?-1:1
   this.notice=c;this.glance=1.07;this.glanceWait=2.61*r.beat
  }
  if(!this.glanceWait&&!w.approaching)this.notice=null
  this.glance=Math.max(0,this.glance-dt)
  const watch=pass(this.glance,0,.38,.94,1.071)*(this.direction||0)
  const first=r.id==='okami'?pass(this.first,.12,.53,.88,1.001)*.61:0
  const look=manual?(watch||.8*(p?.attention||0)||first):0
  this.eyes=damp(this.eyes,look,23,dt)
  this.head=damp(this.head,this.eyes,5.6/r.beat,dt)
  const clear=!w.behavior.active&&!w.nearDoor&&space>.94&&!(w.byScooter>.04)
  const quiet=Math.abs(w.anticipation)<.4
  if(moving&&manual&&speed>.24&&quiet&&crowd<.18)this.delay-=dt
  // A squall can bring a hand up while walking or jogging. Keep the
  // off arm free to counterbalance. At speed hold only loose cargo.
  const bluster=w.wind.press>.34
  const quick=run>.29&&(!bluster||w.lengthen>.18)
  const early=bluster&&this.delay<(this.count?3.64:1.1)
  if(!this.action&&(this.delay<=0||early)&&clear&&moving&&quiet&&speed>.32&&this.idle===0){
   let key=quick?m.quick:bluster?w.wind.touch:m.moves[this.count%m.moves.length]
   if((w.mail?.stowed||topOf(r.id))&&(key==='strap'||key==='bag'||key==='apron'))key=quick?null:'hem'
   if(!bluster&&!quick&&o.rain&&r.id==='kitsune'&&this.count===0)key='zip'
   if(key&&key===w.behavior.touched&&w.behavior.age-w.behavior.lastTouch<7)key=null
   // Start on the upswing, with one hand always free. At a sprint
   // the only hand actions are to hold loose cargo against the body.
   if(key&&(!quick||run<.69||this.load>.32)){
    const side=right.has(key)?1:-1
    if(side*Math.cos(w.beat-.74*run)>-.29||this.delay<-.56){
     const a=this.action=gesture(r.id,key,quick)
     this.hands[a.side]=a
     a.t=0;a.out=0
     a.reach=(a.arc?.773:high.has(key)?.655:.548)*Math.sqrt(r.beat)
     a.hold=(quick?.427:key==='watch'?.53:.74+.23*Math.sin(this.count*1.75+r.i))*r.beat
     this.count++
     this.delay=(5.73+1.62*Math.cos(1.74*this.count+2.45*r.i))*r.beat
    }
   }
  }
  let dip=0,check=0,wind=0,carry=0
  if(this.action){
   const a=this.action
   a.t+=dt
   const unsafe=!clear||!moving||!quiet||quick&&a.key!==m.quick
   if(unsafe||a.out>0)a.out+=dt/((crowd>.3?.415:.52)+(a.arc?.126:0))
   const release=a.reach+a.hold
   const end=release+(a.arc?.712:.58)*r.beat
   const amount=pass(a.t,0,a.reach,release,end)*(1-rise(0,1,a.out))
   const side=a.side?1:-1
   // Small preparation in the opposite direction, then a hold.
   // Never make the player wait for this to relinquish control.
   const ready=pass(a.t,0,.12,.16,.36)
   const follow=pass(a.t,release-.065,release+.19,end-.134,end)
   const releaseGesture=1-rise(0,.82,a.out)
   wind=side*(amount+(.148*follow-.246*ready)*releaseGesture)
   check=side*pass(a.t,.013,.22,a.reach-.005,release+.118)*releaseGesture
   if(a.key==='bag'||a.key==='strap'||a.key==='apron')carry=amount
   a.weight=amount
   if(a.arc){
    // A swinging hand can point exactly opposite to the same palm
    // at the brow. Bend the elbow first so neither forearm nor palm
    // interpolates through an ambiguous half turn.
    const bend=rise(.114,1,amount)
    for(let i=0;i<7;i++)a.angles[i]=mix(halfway[i],a.arc[i],bend)
    a.weight=rise(0,.486,amount)
    a.strength=rise(.624,1,amount)
   }
   if(a.key==='watch'||a.key==='check'||a.key==='cuff')
    dip=pass(a.t,.066,a.reach-.14,release-.086,release+.253)*(1-rise(0,.79,a.out))*(a.key==='watch'?1:.55)
   if(amount>.76){
    w.behavior.touched=a.key
    w.behavior.lastTouch=w.behavior.age
   }
   if(a.key==='tap')a.angles[6]=.44+.28*Math.sin(a.t*16)
   if(a.key==='count')a.angles[6]=.47+.18*Math.sin(a.t*9.5)
   if(a.out>=1||a.t>=end){
    this.hands[a.side]=null;this.action=null
   }
  }
  this.watch=damp(this.watch,dip,12,dt)
  this.check=damp(this.check,check,13,dt)
  this.carry=damp(this.carry,carry,11,dt)
  const accent=this.accent
  this.sweep=damp(this.sweep,wind,10/accent.lag,dt)
  this.roll=damp(this.roll,this.sweep,7/accent.lag,dt)
  this.releaseTurn=damp(this.releaseTurn,w.anticipation,6/accent.lag,dt)

  // The silhouettes have different authored strand lengths. Drive
  // those existing locks on the step, then allow the ends to settle
  // after a foot plants or a quick change of direction. Integrate on
  // the locomotion tick, never on the number of frames drawn.
  const wave=Math.sin(2*w.beat-.68*run)
  const ends=speed*(.207+.154*run+(.141+.12*run)*wave)
  const rush=(o.wind?.082+.041*Math.sin(2.76*this.time):0)+.19*w.pitch
  const trail=.26*Math.abs(w.anticipation-this.releaseTurn)+.063*Math.abs(this.sweep)
  const gust=limit(ends+trail+rush)*(1-.63*this.squeeze)*(1-.8*this.watch)
  const response=24/accent.lag
  this.airSpeed+=dt*response*((gust-this.air)*response-1.18*this.airSpeed)
  this.air+=dt*this.airSpeed

  // Absorb starts and stops at the shoulders. Follow-through is
  // driven by actual speed change rather than a second walk cycle.
  this.lean=damp(this.lean,w.pitch,11/accent.lag,dt)
  this.drag=damp(this.drag,this.lean,6/accent.lag,dt)
  this.late=damp(this.late,this.drag,4.3/accent.lag,dt)
  this.pulse=damp(this.pulse,manual&&!w.nearDoor?1:0,9,dt)
  const t=p?.timer||0
  const salute=pass(t,.05,.4,.58,.846)
  const echo=r.id==='shihu'||r.id==='mikado'?pass(t,.024,.12,.175,.327):0
  const room=manual&&!w.nearDoor?1:0
  this.courtesy=damp(this.courtesy,room*(.91*salute+.37*echo),14,dt)
  this.offer=damp(this.offer,room*accent.hand*salute,10/accent.lag,dt)
  const dampRoad=o.rain||o.cold?1:o.wetRoad?.45:0
  this.dip=damp(this.dip,space*dampRoad*speed*(.54+.46*Math.sin(.83*this.time+r.i)),5,dt)
  this.shoulder=damp(this.shoulder,space*dampRoad,3,dt)
 }
 arm(f,a,chest){
  const side=+(a===14)
  if(this.hands[side])performArm(f,a,chest,this.hands)
  const t=this.squeeze*(this.hands[side]?.arc?1-this.hands[side].weight:1)
  if(t<.001)return
  const [back,front]=this.close[side]
  // Use one solve as the two arms trade places.
  const target=this.fold||(this.fold={angles:Array(7),wristLimit:.34,sweep:[0,0,0],orbit:true})
  const offer=this.offer*(1-.52*this.squeeze)
  for(let i=0;i<7;i++){
   const lead=mix(front.angles[i],this.accent.palm[i],offer)
   target.angles[i]=mix(back.angles[i],lead,this.front[side])
  }
  if(this.r.id==='kitsune'){
   // Leave room for the oversized hoodie even at full shoulder turn.
   target.angles[0]+=2;target.angles[1]+=5;target.angles[3]-=3
  }else if(this.r.id==='mikado'){
   // His free hand swings past the raised thigh when checking the headphones.
   target.angles[0]+=2;target.angles[1]+=2;target.angles[3]-=7
  }else if(this.r.id==='tsubame'||this.r.id==='rusa'){
   target.angles[0]+=3;target.angles[3]-=2
  }else if(this.r.id==='shihu'){
   // Keep the forward hand above the top of the apron pocket.
   target.angles[0]+=3*this.front[side];target.angles[3]-=4*this.front[side]
  }
  const arc=mix(front.hem,front.outward,rise(.29,.58,t))
  target.sweep[2]=(side?1:-1)*mix(back.outward,arc,this.front[side])
  target.weight=t
  const pair=this.pair||(this.pair=[])
  pair[side]=target
  performArm(f,a,chest,pair)
 }
}
