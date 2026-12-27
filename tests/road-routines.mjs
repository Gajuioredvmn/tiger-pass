import assert from 'node:assert/strict'
import {load} from './steady.js'
import {Race,DT} from '../js/race.js'
import {roadHands} from '../js/game.js'
import {driversStep,toggleWindow} from '../js/driver-response.js'
import {DRAW,transferTimes,takeTime} from '../js/routine.js'

// Queue while both hands are steering, including on the long hold
// between a pickup and a drink. Keep the prop at the lips through contact.
for(const id of ['kitsune','okami'])for(const stage of ['offer','retrieve','drag']){
 if(stage==='drag'&&id!=='okami')continue
 const c={sp:{id},spd:23,brk:0,gear:3,beta:0,r:0,steerA:.18,resetId:0}
 const h=1/120
 let j=0
 const step=()=>{
  const t=++j*h
  roadHands(c,t,h,false)
  driversStep([c],[],t,h,true)
 }
 step()
 const drag=stage==='drag',at=stage==='offer'?transferTimes[id].lips:takeTime
 if(drag){
  c.roadGesture=DRAW.wait
  c.handRoutine.due=0
 }else{
  c.activity=stage
  c.actTime=at
 }
 assert.equal(toggleWindow(c),1)
 for(let i=0;i<420;i++)step()
 assert.equal(c.response.button,0)
 c.steerA=.02
 let pressed=false
 for(let i=0;i<174;i++){
  step()
  if(c.response.button>.01){
   if(drag)assert.equal(c.roadGesture,DRAW.wait)
   else{
    assert.equal(c.activity,stage)
    assert.equal(c.actTime,at)
   }
   if(c.response.button>.99)pressed=true
  }
  if(c.response.vent>0)assert.ok(pressed)
 }
 assert.ok(c.response.vent>.98)
 assert.ok(drag?c.roadGesture>DRAW.wait:c.actTime>at||c.activity!==stage)
}

// Race the real lines, including shifts and braking. Isolate the driver
// from passing/traffic so the same bends interrupt the same hand motions.
for(const track of ['suhua','beiheng']){
 const {t,L}=await load(track)
 for(const id of ['okami','rusa'])for(const rain of [false,true]){
  const race=new Race(t,L,{car:'tsubame',rival:id,level:id==='okami'?5:4,seed:11,rain})
  race.go()
  const {r,p,ai}=race
  p.reset(20,3,0)
  let draw=false,chewing=true,spits=0,bites=0,lastBite=-30
  const clouds=[]
  while(r.s<t.finish&&race.time<240){
   const now=race.time+=DT
   r.clock=now
   if(rain)r.rainTime=now
   Object.assign(ai,{press:0,gain:1,ease:0,offT:0,side:0,block:0})
   r.step(DT,ai.step(DT,p))
   r.ev.length=0
   const age=r.exhaleTime
   roadHands(r,now,DT,!rain)
   if(id==='okami'){
    if(r.lipDraw>.95)draw=true
    if(r.exhaleTime&&(!age||age>r.exhaleTime))clouds.push(now)
   }else{
    if(r.roadGesture< -1.025&&!r.roadExit&&r.spits===spits)assert.ok(!chewing)
    if(r.spits!==spits){
     assert.ok(chewing&&r.roadGesture< -1&&now-lastBite>=22)
     assert.equal(r.spits,++spits)
     chewing=false
     assert.equal(r.chewTime,0)
    }
    if(r.bites!==bites){
     assert.ok(!chewing&&r.roadGesture>=1.62)
     assert.equal(r.bites,++bites)
     lastBite=now
     chewing=true
     assert.ok(r.chewTime>0)
    }
   }
  }
  assert.ok(r.s>=t.finish)
  if(id==='okami'){
   assert.ok(draw&&clouds.length>=4&&clouds.at(-1)>.75*race.time)
  }else assert.ok(bites>=2&&spits>=2)
  console.log(track,id,rain?'wet':'dry',{spits,bites,clouds:clouds.length})
 }
}

// Interrupt between leaving the mouth and landing in the cup, then
// respawn before picking up another roll. The six-pack cannot refill.
for(const hz of [30,60,120]){
 const c={sp:{id:'rusa'},spd:20,brk:0,beta:0,steerA:0,resetId:0}
 let reset=false,exited=false
 for(let i=0;i<250*hz;i++){
  if(!reset&&c.roadGesture< -1.045)c.brk=.9
  roadHands(c,i/hz,1/hz)
  if(!reset&&c.brk&&!c.roadGesture){
   assert.equal(c.spits,1)
   c.resetId++;c.brk=0;reset=true
  }
  if(reset&&!exited&&c.roadGesture){
   assert.ok(c.roadGesture>0)
   exited=true
  }
  assert.ok(c.spits>=c.bites&&c.spits<=1+c.bites)
 }
 assert.ok(reset&&exited)
 assert.deepEqual([c.bites,c.spits,c.roadGesture],[5,6,0])
}
