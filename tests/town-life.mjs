// Play both towns using their production instance tables. Exercise all
// roles, even the people that happen to be far from a starting grid.
import assert from 'node:assert/strict'
import {buildFolk} from '../js/folk.js'
import {sharedUniforms} from '../js/env.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Traffic} from '../js/traffic.js'
import {routePhase,lanePosition} from '../js/street-people.js'
import {actingStrip,beats} from '../js/street-scenes.js'
import {contact} from '../js/pedestrian-step.js'
import {packed} from './foot-scene.js'

const close=(a,b,e=.0001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const seeded=x=>()=>((x=(16807*x)%2147483647)/2147483647)
const strip=actingStrip()
for(const {id} of Object.values(beats)){
 let range=0
 for(let channel=0;channel<3;channel++){
  const start=(3*id+channel)*strip.width*4
  for(let j=0;j<strip.width;j++)for(let i=0;i<4;i++){
   const v=strip.data[start+4*j+i]
   if(j===0||j===strip.width-1)assert.equal(v,128,'clip endpoints return to rest')
   range=Math.max(range,Math.abs(v-128))
  }
 }
 assert.ok(range>=26)
}
const seen=new Set()
const counters={people:0,walks:0,families:0,orders:0,visits:0,crossings:0}
const cp=await packed('data/crowd.png')
for(const key of ['tp','nfa']){
 const K=TRACKS[key],t=trackFromPack(await packed(K.dir+'world.png'))
 t.dress(K,false);lie(t,new Ground(await packed(K.dir+'ground.png')))
 const sh=sharedUniforms()
 const f=buildFolk(await packed(K.dir+'folk.png'),sh,{U:sh,mat:{fragmentShader:''}},cp)
 f.tidy(t);f.hour('day')
 const s=f.street,life=s.life,b=s.base,task=f.U.uTask.value.image.data
 const cast=life.plans.filter(p=>p&&!s.off[p.i])
 const roles=new Map(),controls=new Set(),done=new Set()
 const tick=(t,force=false)=>{sh.uTime.value=t;life.tick(t,force)}
 for(const p of cast){
  life.visit(p.i);counters.people++
  assert.ok(p.duty.label&&p.period>7)
  if(!roles.has(p.name))roles.set(p.name,new Set())
  roles.get(p.name).add(p.duty.label)
  for(const action of p.duty.steps){
   assert.ok(beats[action],p.name+' '+action)
   if(action==='phone'||action==='directions')assert.match(p.name,/^(tourist|auntie|sitgirl)$/)
   if(action==='basket')assert.equal(p.name,'granny')
   if(action==='taste')assert.equal(p.name,'sitman')
   if(action==='bag')assert.equal(p.name,'lady')
  }
  if(p.lane){
   const i=p.i,j=i*8,r=16*i,a=b[j+4],speed=b[j+5],steps=s.da[r+4]
   assert.ok(s.da[r+5]>9&&s.da[r+6]>9)
   const one=2*a/speed,period=2*one+.1*(s.da[r+5]+s.da[r+6])
   const at=u=>routePhase(b,s.da,i,u-b[j+6]*period)
   const pos=u=>lanePosition(a,steps,at(u))
   close(pos(.39*one+.01)-pos(.39*one),.01*speed)
   close(pos(one+.25),pos(one+.75))
   close(pos(period-.21),pos(period-.64))
   close(pos(period),pos(0))
   counters.walks++
  }
  if(p.job===6){
   assert.ok(p.chat&&p.chat.a===p.i)
   assert.equal(s.family[p.i],p.chat.b)
   counters.families++
  }
  if(p.service){
   const q=life.plans[p.service.b]
   assert.equal(q.stops[p.service.end],p.service)
   assert.equal(p.job,1)
   assert.ok(!q.chat&&!s.off[q.i])
   assert.ok(Math.abs(p.service.aimA)<.77&&Math.abs(p.service.aimB)<.9)
  }
 }
 for(const [name,set] of roles)assert.ok(set.size>1,name+' needs a second occupation')
 assert.ok(roles.size>=21)
 // A glance at a shop lasts a real amount of time on the same spot.
 // Both the order and the reply are timed to the same beat.
 for(let step=0;step<216;step++){
  sh.uRain.value=step>135?1:0
  tick(step*.25)
  for(const p of cast){
   const j=p.i*4
   assert.equal(task[j],beats[p.key].id)
   assert.ok(Number.isFinite(task[j+1])&&task[j+2]>0&&Math.abs(task[j+3])<=1)
   seen.add(p.key)
   if(p.key==='offer'&&p.service){
    const q=life.plans[p.service.b]
    assert.equal(q.key,'choose');close(p.start,q.start);close(p.span,q.span)
    controls.add(p)
    if(q.lane){
     assert.ok(q.spent>=q.travel)
     done.add(q)
    }
   }
  }
 }
 assert.equal(controls.size,cast.filter(p=>p.service).length)
 counters.orders+=controls.size;counters.visits+=done.size

 // An interruption pauses both members of an exchange. They retain
 // their line in the conversation and resume from that point.
 const family=cast.find(p=>p.job===6),adult=life.plans[family.chat.b]
 const j=family.i*8
 const when=54
 tick(when)
 const start=family.start,action=family.key
 s.pa[j+4]=contact({look:.66,nod:.62})
 for(let i=1;i<=20;i++){
  tick(when+i*.1)
  assert.equal(family.key,action)
  close(family.start,start+i*.1);close(adult.start,family.start)
 }
 assert.ok(family.paused>.99&&adult.paused>.99)
 s.pa[j+4]=0;tick(57)
 assert.ok(family.paused<.1&&adult.paused<.1)

 const server=cast.find(p=>p.job===1&&!p.service),k=server.i*8
 s.visitor={x:b[k]+3.2*Math.sin(b[k+3]),z:b[k+2]+3.2*Math.cos(b[k+3]),y:b[k+1],spd:0}
 for(let i=0;i<8;i++)tick(58+i*.1)
 assert.ok(server.greeted)
 const greeting=server.welcome
 for(let i=0;i<8;i++)tick(60+i*.7)
 assert.equal(server.welcome,greeting)
 s.visitor=null

 const guest=cast.find(p=>p.service&&!life.plans[p.service.b].lane)
 const q=guest.service.b
 assert.ok(f.take(q));assert.equal(guest.service,null)
 f.hour('night');f.hour('day')
 assert.equal(s.off[q],2)
 assert.ok(!life.plans[guest.i].service||life.plans[guest.i].service.b!==q)

 // Different people can reuse an instance slot without inheriting
 // the previous person's action. Each keeps an independent intention.
 const actor={id:'lady',seed:28,step:1,roll:0,pitch:0,k:1,x:1,y:0,z:1,yaw:.2}
 const taxi={business:'pick'},signal={g:{},check:true}
 sh.uTime.value=70
 f.free(0,actor,taxi);assert.equal(taxi.intent.key,'hail')
 sh.uTime.value=70.3;f.free(0,{...actor},signal)
 assert.equal(signal.intent.key,'checkTraffic')
 f.free(1,actor,taxi);assert.equal(taxi.intent.start,70)
 assert.equal(task[4*f.n],beats.checkTraffic.id);assert.equal(task[4*f.n+4],beats.hail.id)
 signal.go=1;f.free(0,actor,signal);assert.equal(signal.intent.state,'cross')
 const guide={who:'lady',go:1,off:-.54,g:{},style:.75,hold:0}
 const young={who:'child',go:1,off:.54,g:guide.g,partner:guide,hold:0}
 guide.partner=young
 for(const side of [1,-1]){
  guide.go=young.go=side
  const junior={...actor,id:'child',seed:17,k:.72}
  f.free(0,junior,young)
  sh.uTime.value+=.05
  f.free(1,actor,guide)
  assert.equal(guide.intent.key,'guide')
  assert.equal(young.intent.key,'lookUp')
  assert.equal(guide.intent.start,young.intent.start)
  assert.equal(guide.intent.span,young.intent.span)
  assert.ok(side*guide.intent.aim>0&&young.intent.aim===-guide.intent.aim)
  guide.go=young.go=0
  sh.uTime.value+=15
  f.free(0,actor,guide);f.free(1,junior,young)
  sh.uTime.value+=14
 }
 if(key==='nfa')testLights(t)
 f.dispose()
}
assert.ok(counters.families>=17&&counters.people>=4100&&counters.walks>300)
assert.ok(counters.visits>0&&counters.orders>=26&&seen.has('shelter'))
console.log('Street routines',counters,'actions',seen.size)

function testLights(t){
 const me={x:1e6,z:1e6,spd:0,sp:{W:1.8,L:4},psi:0}
 // A hatch stops on the first stripe just after a pair steps off
 // the kerb. Neither the child nor the adult should be marooned.
 {
  const w=new Traffic(t,{n:0,rnd:seeded(12),land:t.land}).walk
  const g=w.G.find(g=>Math.abs(g.s-3137.5)<1)
  const kid=g.P.find(p=>p.who==='child'),guide=kid.partner
  w.G=[g]
  for(const p of [kid,guide]){
   p.go=-1
   p.d=p===kid?g.b+.01:g.b-.68
   p.off=p.right
   w.pose(p,0)
  }
  const stopped={...me,x:kid.x+1.94*g.t-1.21*g.c,z:kid.z-1.94*g.c-1.21*g.t,psi:g.h}
  for(let i=0;i<3100;i++){
   w.step(1/60,i/60-g.l.off+18.5,me,i<230?[stopped]:[],g)
   assert.ok(Math.hypot(kid.x-guide.x,kid.z-guide.z)>=kid.room+guide.room)
   if(i===190||i===314)for(const p of [kid,guide]){
    assert.ok(!p.go&&p.d>g.b,'return together and wait out this signal')
   }
  }
  for(const p of [kid,guide])assert.ok(!p.go&&p.d<-g.a,'cross on the next clear signal')
 }
 for(const seed of [1,4,14,91,42]){
  const w=new Traffic(t,{n:0,rnd:seeded(seed),land:t.land}).walk
  const groups=w.G
  assert.equal(groups.length,10)
  for(const g of groups){
   const bus=seed===42
   const truck={...me,x:g.x,z:g.z,psi:g.h,sp:bus?{W:2.50,L:10.59}:{W:1.81,L:4.24}}
   const cars=seed===91?[]:[truck]
   w.G=[g]
   const start=g.P.map(p=>p.side)
   for(let i=0;i<(bus?56:21)*24;i++){
    if(bus&&i===24*13)cars.length=0
    w.step(1/24,i/24-g.l.off+14,me,cars,g)
    for(const p of g.P){
     assert.ok(t.land.sd(p.x,p.z)>=p.room-.002)
     if(bus&&i<24*32)assert.ok(!p.go,'wait for a full signal once the bus clears')
     else if(cars.length)assert.ok(Math.hypot(Math.max(0,Math.abs(p.off)-2.12),
       Math.max(0,Math.abs(p.d)-.905))>p.room-.01)
     for(const v of g.P)if(v.id>p.id)
      assert.ok(Math.hypot(p.x-v.x,p.z-v.z)>=p.room+v.room)
    }
   }
   g.P.forEach((p,i)=>{
    assert.equal(p.side,-start[i],'stuck at '+g.s)
    assert.equal(p.go,0)
    counters.crossings++
   })
  }
 }
}
