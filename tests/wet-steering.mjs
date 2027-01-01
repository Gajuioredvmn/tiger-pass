// Run from the project root with node tests/wet-steering.mjs.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {CARS,AR} from '../js/cars.js'
import {TRACKS} from '../js/tracks.js'
import {steeringAngle,steeringPulse,frontAngle,gear} from '../js/steering.js'

const kit=TRACKS.suhua
const read=file=>readFile(new URL('../'+kit.dir+file,import.meta.url))
const bytes=await read('world.png')
const tr=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64'))))
tr.kit=kit
const line=new Line(tr,JSON.parse(await read('line.json')))
// Five bends on each side. Measure where the car goes, not just body yaw.
const stations=[-1553,-3811,-2717,-813,-3379,2561,1699,1819,3221,661]
function turn(c,rain,kph,axis){
 const result=[]
 for(const station of stations){
  const sign=Math.sign(station)
  c.reset(Math.abs(station),0,kph/(3.6*AR.show))
  c.rainTime=rain?65:null
  c.kT=9
  c.thr=.8
  c.gear=kph<75?2:kph<118?3:4
  const start=c.psi
  const controls={st:axis*sign,thr:.8,brk:0,hb:0}
  let scraped=false
  for(let j=1;j<=Math.round(.86/DT);j++){
   c.step(DT,controls)
   scraped ||= !!c.scr
   if(j!==Math.round(.5/DT)&&j!==Math.round(.86/DT))continue
   assert.ok(sign*steeringAngle(c)>0,'wheel must not reverse under load')
   const delta=Math.atan2(c.vz,c.vx)-start
   result.push({station,seconds:j*DT,scraped,heading:sign*Math.atan2(Math.sin(delta),Math.cos(delta))})
  }
 }
 return result
}
for(const car of Object.keys(CARS))for(const rain of [true,false]){
 const {p}=new Race(tr,line,{car,rival:'tsubame',mode:'normal',rain})
 for(const kph of [60,85,102,120,140,160]){
  const [medium,high,full]=[.6,.85,1].map(st=>turn(p,rain,kph,st))
  // Compare each individual bend at entry and after the slide has
  // started. A full-lock test cannot pass by bouncing off the rail.
  full.forEach(({station,seconds,scraped,heading},i)=>{
   const label=JSON.stringify({car,rain,kph,station,seconds,heading,medium:medium[i],high:high[i]})
   assert.ok(!scraped && !high[i].scraped,label)
   // Half a wheel that ended on the slope was turned round by the slope, not by the wheel: nothing to compare with.
   assert.ok(heading>=Math.max(medium[i].scraped?0:medium[i].heading,high[i].heading)-.002,label)// a tenth of a degree nobody feels
  })
 }
 if(rain){
  const exit=kit.tun[1]
  p.reset(exit-9,0,25)
  p.thr=.62
  p.gear=3
  let wet=false
  for(let i=0;i<Math.round(.75/DT);i++){
   p.rainTime=65+i*DT
   p.step(DT,{st:0,thr:.62,brk:0,hb:0})
   for(const wheel of p.w){
    if(wheel.s<=exit)assert.equal(wheel.pool,0)
    else if(wheel.pool>0)wet=true
   }
  }
  assert.ok(wet && Number.isFinite(p.steerA) && !p.scr,car+' tunnel exit')
 }
}
const loaded={spd:25,beta:.32}
assert.ok(steeringPulse(loaded,1)>0)
assert.equal(steeringPulse(loaded,1),steeringPulse(loaded,-1))
assert.equal(steeringPulse(loaded,.5),0)
assert.equal(steeringPulse({...loaded,spd:2},1),0)
assert.equal(steeringPulse({...loaded,scr:1},1),0)
assert.equal(steeringPulse({spd:25},1),0)
// What he sees in his hands is what the front wheels do, times one number, whatever the speed: a light touch is a few degrees at
// speed, never a quarter turn, and the rim comes round smoothly, frame after frame.
{
 const {p}=new Race(tr,line,{car:'tsubame',rival:'okami',mode:'normal',rain:false}),deg=180/Math.PI
 const held=(v,st)=>{
  p.reset(900,-1.5,v);p.gear=3
  let last=0,jump=0,top=0
  for(let j=1;j<=.42/DT;j++){
   p.step(DT,{st,thr:.35,brk:0,hb:0})
   const a=steeringAngle(p)*deg
   if(Math.abs(a)<300)assert.ok(Math.abs(a-gear(frontAngle(p))*deg)<8,'one gear between the two')
   if(j%4===0){jump=Math.max(jump,Math.abs(a-last));last=a}
   top=Math.max(top,Math.abs(a))
  }
  return {top,jump}
 }
 const at=(v,st)=>held(v,st).top
 assert.ok(at(22,.2)>14&&at(22,.2)<26,'a light touch at speed '+at(22,.2))
 assert.ok(at(22,1)>90&&at(22,1)<160,'full thumb at speed '+at(22,1))
 assert.ok(at(8,1)>200&&at(8,1)<360,'hairpin '+at(8,1))
 for(const st of [.2,.5,1]){
  assert.ok(at(32,st)<at(22,st)&&at(22,st)<at(14,st)&&at(14,st)<at(8,st),'less the faster he goes')
  for(const v of [8,14,22,32])assert.ok(held(v,st).jump<26,'jumped '+[v,st,held(v,st).jump])
 }
 // Sliding: held into the bend the wheel stays on that side, let go it runs to opposite lock by itself.
 p.reset(900,-1.5,24);p.gear=3
 let loose=0
 for(let j=1;j<=1.5/DT;j++){const t=j*DT;p.step(DT,{st:t<.9?1:0,thr:t>.5?.8:0,brk:t<.5?.6:0,hb:t<.4?1:0});if(t>.2&&t<.9)assert.ok(steeringAngle(p)>-.02,'crossed over under his thumb');if(t>.9)loose=Math.min(loose,steeringAngle(p)*deg)}
 assert.ok(loose<-12,'no opposite lock '+loose)
}
console.log('Suhua turn-in and steering feedback passed')

// Keep a single pointer captured through overshoot, easing off, neutral
// and opposite lock. The other thumb stays on the throttle.
import {Input} from '../js/input.js'
import {StreetSense} from '../js/street-sense.js'
import {wheelMotion,rack} from '../js/steering.js'
globalThis.innerWidth=960
const area=new EventTarget()
const input=Object.assign(Object.create(Input.prototype),{
 touch:{thr:1,brk:0,hb:0},o:{steer:'slide'},steerR:60,k:{},ks:0,bs:0,noPad:true,kind:'touch'
})
input.bindSteer(area)
function slide(type,x){
 area.dispatchEvent(Object.assign(new Event(type),{pointerType:'touch',pointerId:7,clientX:x,clientY:180}))
 return input.poll(DT,30)
}
for(const sens of [1,.75,1.3])for(const sign of [-1,1]){
 input.o.sens=sens
 const radius=60/Math.max(1,sens),end=190+sign*100
 slide('pointerdown',190)
 assert.equal(slide('pointermove',end).st,sign)
 const eased=slide('pointermove',end-sign*5).st*sign
 assert.ok(eased<1&&eased>.75,'back off 5px at sensitivity '+sens+': '+eased)
 assert.ok(Math.abs(slide('pointermove',end-sign*radius).st)<.00001)
 const {p}=new Race(tr,line,{car:'okami',rival:'tsubame',mode:'normal',rain:true})
 for(const kph of [112,174,216])for(const hb of [0,1]){
  p.reset(sign<0?1553:2561,0,kph/(3.6*AR.show))
  p.rainTime=65;p.gear=kph<120?3:4;p.thr=1;p.kT=9
  const cab={st:0}
  input.touch.hb=hb
  let axis,front,visual,yaw
  for(let j=-Math.round(.36/DT);j<.34/DT;j++){
   const t=j*DT,I=slide('pointermove',end-sign*2*radius*Math.min(1,Math.max(0,t/.13)))
   assert.ok(I.touch.on&&I.thr===1&&I.hb===hb)
   p.step(DT,I)
   wheelMotion(cab,{car:p,steer:steeringAngle(p)},DT,true)
   if(!j){if(process.env.TRACE)console.log(cab.st*sign,p.steerA*sign,p.beta*sign);assert.ok(cab.st*sign>.1&&p.steerA*sign>.09)}
   if(j>0){
    if(I.st*sign<0)axis??=t
    if(p.steerA*sign<0)front??=t
    if(cab.st*sign<0)visual??=t
    if(p.r*sign<0)yaw??=t
   }
  }
  if(process.env.TRACE)console.log(sens,sign,kph,hb,[axis,front,visual,yaw].map(t=>Math.round(1000*t)))
  assert.ok(axis<.09&&front<.12&&visual<.20&&Math.abs(visual-yaw)<.14&&yaw<.27,'steering reversal '+[sign,kph,hb,axis,front,visual,yaw])
 }
 slide('pointerup',end-sign*2*radius)
}

// Resting on centre while sliding and physically releasing the wheel
// are different controls. The same input object is reused by the game.
for(const sign of [-1,1]){
 const race=new Race(tr,line,{car:'okami',rival:'tsubame',mode:'normal',rain:true})
 const sense=new StreetSense('okami')
 race.phase='race';race.solo=true;race.time=8
 race.p.reset(3511,1.35,27)
 const moving={asst:race.p.asst,sp:race.p.sp,spd:25,fwd:25,aS:14,
  r:.52*sign,beta:.34*sign,kd:1,steerA:0,wheelA:0,wheelV:0}
 input.o.sens=1
 input.touch.hb=0
 slide('pointerdown',190)
 slide('pointermove',190-60*sign)
 for(const [type,dx,pressed] of [['pointermove',0,true],['pointermove',.085,true],['pointerup',0,false]]){
  const event=slide(type,190-sign*dx*60)
  assert.equal(event.steeringHeld,pressed)
  const I=sense.step(DT,event,race.p,0,race,null)
  race.step(DT,I)
  const q=race.I
  assert.equal(q.steeringHeld,pressed)
  assert.equal(q.st,event.st)
  for(let i=0;i<96;i++)rack(moving,DT,q.st,q.steeringHeld)
  const angle=steeringAngle(moving)*sign
  if(!pressed)assert.ok(angle>.5,'no self-steer on release')
  else if(!dx)assert.ok(Math.abs(angle)<1e-6,'steered under centred touch')
  else assert.ok(angle<-.005,'yaw overruled a fine correction')
 }
}

// Parking and driving blend at walking speed. Self-steer must not leak
// across that boundary while the thumb stays in physical contact.
for(const sign of [-1,1])for(const speed of [2.5,4,5,6,7.5,9.5,10,11,17]){
 const c={asst:{lim:1,arc:1},sp:{wb:2.5},spd:speed,fwd:speed,
  r:.44*sign,beta:.35*sign,kd:1,steerA:0,wheelA:.04*sign,wheelV:0}
 for(let j=0;j<360;j++)rack(c,DT,0,true)
 assert.ok(Math.abs(c.wheelA)<1e-7,'auto yaw pulled against a held centre at '+speed)
 c.steerA=-sign*.012
 for(let j=0;j<360;j++)rack(c,DT,-sign*.031,true)
 assert.ok(c.wheelA*sign<-.0001,'fine control was reversed at '+speed)
}

// Verify the actual rim travel including the steep change in ratio
// either side of zero. The maximum speed applies within every physics
// step, not just to an average over an animation frame.
for(const direction of [-1,1])for(const spd of [0,14]){
 const car={spd,steerA:direction*.71}
 const max=(spd?17.6:18.8)*DT
 for(let sample=-7200;sample<=7200;sample++){
  car.wheelV=direction*1.4
  car.wheelA=sample/10000
  const angle=steeringAngle(car)
  assert.equal(Math.sign(angle),Math.sign(sample))
  rack(car,DT,direction,true)
  const delta=direction*(steeringAngle(car)-angle)
  if(Math.abs(sample)<=7000)assert.ok(delta>=-1e-10)
  assert.ok(Math.abs(delta)<=max+1e-10)
 }
 assert.ok(steeringAngle({wheelA:direction*1e-12})*direction>0)
}
