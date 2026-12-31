// Use the real Taipei and Kaohsiung roads, steering, tyres, gearbox and traffic.
// The lane change belongs ONLY to this test driver, never to the game.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {packed,ids} from './foot-scene.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {Traffic} from '../js/traffic.js'
import {Ground,lie,hand} from '../js/open.js'
import {Line,Auto} from '../js/ai.js'
import {Race,DT} from '../js/race.js'
import {Input,thumbOffset} from '../js/input.js'
import {steeringAngle,wheelMotion} from '../js/steering.js'
import {Game} from '../js/game.js'
import {shiftCalm,MANNER} from '../js/mood.js'

async function map(K){
 const t=trackFromPack(await packed(K.dir+'world.png'))
 t.dress(K,false)
 lie(t,new Ground(await packed(K.dir+'ground.png')))
 const line=new Line(t,JSON.parse(await readFile(new URL('../'+K.dir+'line.json',import.meta.url))))
 return {t,line}
}
const taipei=await map(TRACKS.tp)

function city(car,{v=26,s=1893,d=5.34,rain=false,drive='flow',route=taipei}={}){
 const {t,line}=route
 const race=new Race(t,line,{car,rival:'okami',rain,mode:'normal',level:1,seed:5})
 race.solo=true;race.phase='race';race.time=14
 race.r.reset(26,-2,0)
 const p=race.p
 p.tr=hand(t,p);p.reset(s,d,v);p.spd=p.fwd=v
 const tf=new Traffic(t,{n:0,land:t.land,rnd:()=>.48})
 return Object.assign(Object.create(Game.prototype),{
  ro:{},state:'race',S:{mode:'normal',opt:{drive}},race,t,tf,emit(){},pass:{},pev:[],
  cam:{p:{x:0,z:0}},I:{st:0,thr:1,brk:0,hb:0,steeringHeld:true}
 })
}

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
function turn(t,p,goal){
 const v=p.spd,k=t.at(t.k,p.s+.16*v)
 const a=Math.atan2(p.vz,p.vx)-t.th_(p.s)
 const slip=Math.atan2(Math.sin(a),Math.cos(a))
 const u=(v*v*k-15*(p.d-goal)-6.2*v*slip-.38*v*(p.r-v*k))/Math.max(12,p.aS||14)
 // the inverse of the soft start round the middle (steering.js, ask)
 return Math.sign(u)*Math.pow(Math.min(1,Math.abs(u)),.70)
}

// Send an uninterrupted pointer stream, including the return lane
// change. Only the test driver sees the desired lane or van's position.
function finger(){
 globalThis.innerWidth=960
 const area=Object.assign(new EventTarget(),{
  getBoundingClientRect:()=>({left:0,width:420,top:0,height:320}),classList:{toggle(){}}})
 const input=Object.assign(Object.create(Input.prototype),{
  touch:{st:0,thr:1,brk:0,hb:0},o:{steer:'slide',sens:1},steerR:60,k:{},
  ks:0,bs:0,noPad:true,kind:'touch',tilt:{on:false,z:0}})
 input.bindSteer(area)
 const move=(type,x)=>area.dispatchEvent(Object.assign(new Event(type),
  {pointerType:'touch',pointerId:7,clientX:x,clientY:190}))
 move('pointerdown',140)
 return (st,dt,v)=>{
  move('pointermove',140+60*thumbOffset(st,1))
  const held=input.poll(dt,v)
  assert.ok(held.touch.on&&held.steeringHeld&&Math.abs(st-held.st)<.0001)
  return held
 }
}

let leastClose=9
let swaps=0,followed=0,outer=Infinity,median=Infinity
let passes=0,impacts=0,steps=0,clearance=9
function pass(car,{frames=[8],rain=false,start=.23,quay=false,back=false,route=taipei,close=false}={}){
 const harbor=route!==taipei
 const [s,d,inside,v]=harbor?[quay?4035:545,5.77,3.04,quay?(close?21:19):26]:
  quay?[912,3.7,1.38,19]:[1893,5.34,1.81,26]
 const g=city(car,{s,d,v,rain,route})
 const {race,tf,I,t}=g,p=race.p
 // Test both ends of the boulevard with a moving scooter alongside the bus.
 const scooter=harbor&&tf.add('scoot',0,s+43,1,12)
 const b=tf.add(harbor?'bus':'van',0,s+(quay?34:43),1,quay?9:11)
 const late=start>2
 let hit=false,led=false,min=10,seen=false
 const move=back?finger():null,view={st:0}
 let count=0,side=0
 if(back)wheelMotion(view,{car:p,steer:steeringAngle(p)},0,true)
 for(let n=0,i=0;n<(late?3.3:back?5.7:4.7)*240;i++){
  const ticks=frames[i%frames.length],dt=ticks*DT
  const x=n*DT
  const goal=d-(d-inside)*smooth((x-start)/.72)*(back?1-smooth((p.s-b.s0-20)/25):1)
  I.st=turn(t,p,goal)
  const command=move?move(I.st,dt,p.spd):I
  g.manners(dt)
  seen||=p.passing
  for(let j=0;j<ticks;j++){
   const a=g.sensed(g.steady(command),'race')
   assert.equal(a.thr,1)
   assert.equal(a.brk,0)
   if(move){
    assert.equal(a.steeringHeld,true)
    assert.equal(Math.sign(a.st),Math.sign(command.st))
   }
   race.step(DT,a)
   tf.touch(p,DT)
   if(!late)assert.ok(!race.ev.some(e=>e.w===0&&e.t==='wall'))
   race.ev.length=0
  }
  if(move){
   wheelMotion(view,{car:p,steer:steeringAngle(p)},dt,true)
   assert.equal(view.st,steeringAngle(p))
   assert.ok(Number.isFinite(view.st))
   if(Math.abs(view.st)>.04&&Math.sign(view.st)!==side){
    count+=+!!side
    side=Math.sign(view.st)
   }
   followed++
  }
  hit||=tf.ev.some(e=>e.t==='crash'&&e.me)
  if(hit)break
  // First frame starts far from the previous picture. The camera
  // catches up only AFTER traffic has been updated.
  g.flow(dt)
  g.cam.p.x=p.x;g.cam.p.z=p.z
  const u=b.x-p.x,w=b.z-p.z,c=Math.cos(p.psi),sn=Math.sin(p.psi)
  const dx=u*c+w*sn,sd=w*c-u*sn
  const C=Math.abs(Math.cos(b.psi-p.psi)),S=Math.abs(Math.sin(b.psi-p.psi))
  if(Math.abs(dx)<(p.sp.L+C*b.K.L+S*b.K.W)*.5+.05){
   min=Math.min(min,Math.abs(sd)-.5*(p.sp.W+C*b.K.W+S*b.K.L))
  }
  if(!led)assert.ok(tf.L.includes(b),'the slower vehicle must stay on the road')
  led||=dx< -6
  if(!late){
   assert.ok(p.d>p.sp.W*.5&&p.d+p.sp.W*.5<t.at(t.hr,p.s),car+' stays on its side')
   if(harbor){
    const angle=p.psi-t.th_(p.s)
    const extent=(Math.abs(Math.sin(angle))*p.sp.L+Math.abs(Math.cos(angle))*p.sp.W)*.5
    // Check the rotated footprint against BOTH the painted lane and
    // the ground distance field. No shortcut through the central island.
    const point=t.pos(p.s,p.d-extent,0,{})
    median=Math.min(median,t.land.sd(point.x,point.z))
    outer=Math.min(outer,7.35-p.d-extent)
    assert.ok(median>.1&&outer>0,[car,quay,x,outer,median])
    if(x<2)assert.ok(scooter.d-scooter.K.W*.5>7.35)
   }
   assert.ok(!p.scr&&p.kd<.28&&b.mode==='road')
  }
  n+=ticks;steps+=ticks
 }
 assert.ok(seen,'hold gestures during an overtake')
 assert.equal(hit,late,car+' contact')
 if(late){impacts++;return}
 // Arrive 2 m/s faster with the same 34 m initial gap and late flick.
 // Keep this tighter pass separate from the regular clearance target.
 if(close)leastClose=Math.min(leastClose,min)
 assert.ok(led&&min>(close?.50:.60)&&min<5,car+' lateral clearance '+min)
 if(back){
  assert.ok(Math.abs(p.d-d)<.6&&count>=2,[car,count,p.d,d])
  swaps+=count
 }
 if(!close)clearance=Math.min(clearance,min)
 passes++
}

for(const id of ids){
 const g=city(id),{race,tf,I}=g,p=race.p
 const b=tf.add('van',0,1904,1,9)
 g.manners(1/30)
 assert.equal(p.passing,true)
 b.y+=8
 g.manners(1/30)
 assert.equal(p.passing,false,'road above the player')
 const me=g.me_()
 assert.equal(g.streetEye(me),me)
 g.foot={}
 assert.equal(g.streetEye(me),g.cam.p)
 assert.equal(g.sensed(I,'race'),I)
 g.foot=null
 for(const mode of ['flow','direct',null,'unknown']){
  g.S.opt.drive=mode
  const noRead={get L(){throw Error('normal pedals consulted traffic')}}
  g.tf=noRead
  for(const st of [-1,-.13,.13,1,0]){
   for(const thr of [1,.42,0]){
    Object.assign(I,{st,thr,brk:thr?0:.67})
    const a=g.sensed(I,'race')
    assert.equal(a.thr,thr)
    assert.equal(a.brk,I.brk)
    assert.equal(a.hb,I.hb)
    if(mode==='direct'||!st||Math.abs(st)===1)assert.equal(a.st,st)
    else assert.ok(a.st/st>.65&&a.st/st<1)
   }
  }
 }
 g.tf=tf
 I.thr=1;I.brk=0
 g.S.opt.drive='ease'
 assert.ok(g.sensed(I,'race').thr<.5)
 assert.equal(p.streetDrive,false)
 g.S.mode='expert'
 assert.equal(g.sensed(I,'race').thr,1)
 g.S.mode='normal'
 g.ro=null
 assert.equal(g.sensed(I,'race').thr,1)
 assert.equal(p.streetDrive,false)
 g.ro={fly:1}
 const J=g.steady(I)
 assert.notEqual(J,I)
 assert.equal(g.sensed(J,'race'),J,'departure pilot')
 assert.equal(p.streetDrive,false)
 g.t={kit:{}}
 assert.equal(g.sensed(I,'race'),I)
 assert.equal(g.sensed(I,'grid'),I)
 // Gear selection and the next gesture agree on a strong press.
 p.streetDrive=true;p.calm=.92
 const A=new Auto()
 A.step(DT,p,1,0)
 assert.equal(shiftCalm(p,.75),0)
 A.step(DT,p,.28,.7)
 assert.equal(shiftCalm(p,.28),p.calm)
 for(const opt of [{},{rain:true,frames:[12]},{frames:[4],back:true},{frames:[12,4,8,2,3,6],rain:true,back:true},{frames:[2]},
  {frames:[8,3,12,5,6,9,4]},{quay:true},{start:Infinity},{start:2.4}])pass(id,opt)
}
// A thumb rolling onto the pedal must not cause a calm upshift and
// a kickdown in quick succession. The car may still shift at redline.
let starts=0
for(const id of ids){
 const p=city(id).race.p
 for(const v of [4,8,10,14,18,20,22,23,24,26,28,30,32,35,38,42]){
  const u=smooth((v-1)/26),start=.25+.23*u
  const pull=x=>start+(1-start)*smooth(x/(.22-.09*u))
  for(const pedal of [()=>1,()=>0,pull,()=>.4,x=>.56+.06*Math.sin(8*x)]){
   p.reset(1870,5.3,v)
   p.streetDrive=true;p.calm=MANNER[id].ease;p.easeUp=MANNER[id].up
   const auto=new Auto()
   let direction=0,when=-1
   for(let j=0;j*DT<2.65;j++){
    const x=j*DT,thr=pedal(x),change=auto.step(DT,p,thr,0)
    if(change){
     assert.ok(change*direction>=0||x-when>.77,[id,v,x,when,direction,change])
     direction=change;when=x
     p.shift(change,false)
    }
    p.step(DT,{st:0,thr,brk:0,hb:0})
   }
   starts++
  }
 }
}
const kaohsiung=await map(TRACKS.kh)
for(const id of ids){
 for(const opt of [{frames:[12,4,8,2,3,6],rain:true,back:true},{frames:[4],back:true},
  {frames:[12],back:true,quay:true},{frames:[12],back:true,quay:true,close:true},
  {start:Infinity}])pass(id,{...opt,route:kaohsiung})
}
console.log({passes,impacts,steps,clearance,starts,swaps,followed,outer,median,leastClose})
