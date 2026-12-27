import assert from 'node:assert/strict'
import {load} from './steady.js'
import {Recorder,Player} from '../js/replay.js'
import {Race,DT} from '../js/race.js'
import {roadHands} from '../js/game.js'
import {driversStep,toggleWindow} from '../js/driver-response.js'
import {DRAW,transferTimes,takeTime,handoff,routine,handsAtRim} from '../js/routine.js'

// The last bend left the stick in the mouth with both hands on the
// rim. Reserve the next stretch for the drink, even when an earlier
// reach was interrupted on its way back. Do not swap hands in midair.
for(const id of ['kitsune','okami'])for(const hz of [30,60,120])for(const kind of ['offer','retrieve']){
 const h=1/hz,lips=transferTimes[id].lips
 let bend=true,reads=0,t=0
 const c={sp:{id,eng:{red:8000},gears:[4,3,2,1]},s:100,spd:32,gear:3,resetId:0,
  brk:0,thr:.84,rpm:3900,ax:2,beta:0,steerA:0,
  tr:{k:true,at(_,s){reads++;return bend&&s>132?.010:0}}}
 const step=()=>routine(c,t+=h,h)
 step()
 Object.assign(c.routine,{due:0,i:0,cornerOnly:true})
 Object.assign(c,{activity:kind,actTime:kind==='offer'?lips:takeTime})
 const pose=()=>handoff(id,c.activity,c.actTime)
 const held=()=>{
  step()
  assert.equal(c.activity,kind)
  assert.equal(pose().left,1)
  assert.equal(pose().right,0)
 }
 for(let i=0;i<hz;i++)held()
 assert.ok(reads<850,'expensive per-tick curve checks')
 bend=false
 // Town gearing shifts sooner than at racing speed.
 c.calm=1;c.rpm=5100;c.easeUp=.42
 for(let i=0;i<hz/2;i++)held()
 c.calm=0;c.rpm=7700
 for(let i=0;i<hz/2;i++)held()
 c.rpm=4100
 c.response={pressAt:-1,stickUntil:t+.42}
 for(let i=0;i<.27*hz;i++)held()
 for(let i=0;i<hz&&pose().right<.25;i++)step()
 assert.equal(c.activity,'offer')
 assert.ok(pose().right>=.25)
 const before=pose()
 c.brk=.86
 step()
 assert.equal(c.activity,'retrieve')
 assert.equal(pose().left,1)
 assert.ok(Math.abs(pose().right-before.right)<1e-6)
 for(let i=0;i<hz;i++)step()
 assert.equal(pose().right,0)
 c.brk=0
 let sip=0
 for(let i=0;i<hz*8&&c.activity;i++){
  step()
  if(c.activity!=='drink')continue
  assert.ok(pose().right>=takeTime-1e-6)
  if(c.actTime>=1.19&&c.actTime<=1.51)sip+=h
 }
 assert.ok(sip>.27&&sip<.36)
 assert.equal(c.routine.i,1)
 assert.equal(c.activity,'')
}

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
  let draw=false,chewing=true,spits=0,bites=0,lastBite=-30,sipped=false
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
   driversStep([r],[],now,DT,rain)
   if(r.activity==='drink'&&!r.actExit&&r.actTime>=1.29){
    assert.ok(!r.shT&&!r.hs&&!r.scr&&r.brk<=.22&&Math.abs(r.beta)<=.115)
    sipped=true
   }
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
  assert.ok(sipped,id+' missed drink on '+track+' rain='+rain)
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

// The driver may start a turn from either side of a handoff. Slide
// the hairpin across the pickup, sip and return. At low speed the
// first bend can already be too close to lift anything.
for(const id of ['okami','kitsune'])for(const hz of [30,60,120])for(const spd of [11,14,24,32,52]){
 for(const bend of [1.05,1.65,2.55,3,3.55,3.9,4.15,5.25,7.5,8]){
  const c={sp:{id},spd,brk:0,beta:0,steerA:0,tr:{k:[],at:(_,s)=>s/spd>=bend?.037:0}}
  for(let j=0;j/hz<bend+.8;j++){
   const t=j/hz
   c.s=spd*t;c.steerA=t>=bend?.22:0
   roadHands(c,t,1/hz)
   if(!j)c.routine.due=0
   if(t>=bend-.15)assert.ok(handsAtRim(id,c.activity,c.actTime,c.roadGesture),
    [id,hz,spd,bend,t,c.activity,c.actTime])
  }
 }
}

// Seeking to the newest sample by subtracting one tick can produce
// 863.9999999999999 for frame 864. The cloud starts on that exact tick.
{
 const rec=new Recorder(16)
 rec.clear()
 const c={sp:{id:'okami'},brkT:[0,0],w:Array.from({length:4},()=>({sf:{}}))}
 for(let i=0;i<=864;i++){
  c.exhaleTime=i===864?1/240:0
  rec.step(1/60,[c,c])
 }
 const player=new Player(rec,[c,c])
 for(const time of [rec.len-1/60,864/60]){
  player.seek(time-.00001)
  assert.equal(player.c[0].exhaleTime,0)
  player.seek(time)
  assert.ok(player.c[0].exhaleTime>0)
 }
}
