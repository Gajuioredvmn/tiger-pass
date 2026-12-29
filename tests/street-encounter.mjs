// Use the full on-foot driver, selector, street scheduler and the cue
// texture sent to the shader. No UI is needed for a reply.
import assert from 'node:assert/strict'
import {OnFoot} from '../js/onfoot.js'
import {TownLife} from '../js/town-life.js'
import {beats} from '../js/street-scenes.js'
import {ids,streetView} from './foot-scene.js'

const step=1/30
function scene(driver,name,option={}){
 const {view,actor,car}=driver
 const x=-10,z=-12,d=option.distance??(name==='tourist'?2.41:1.95)
 const stamp={value:0},task={image:{data:new Float32Array(4)}}
 const s={U:{uTime:stamp,uTask:{value:task},uDat:{value:{}}},
  groups:[{a:0,m:1,kind:0}],base:[x+d,0,z,-Math.PI/2,0,0,0,1],
  actors:[{n:name}],cast:[0],off:[false],partner:[-1],pa:new Float32Array(8),
  da:new Uint8Array(16),moved:new Map(),
  paint(){},restore(){},
  visit(X,Y,Z,take){
   take(0,x+d,0,z,option.away?Math.PI/2:-Math.PI/2,0,0,.37,false,0,true,.58,1)
   if(option.interposed)take(7,x+d*.51,0,z+.11,0,0,0,.34,true,0,true,.58,1)
  }}
 const life=s.life=new TownLife(s)
 life.plan('day');life.visit(0)
 const traffic={L:[]}
 if(option.vehicle)traffic.L.push({x:x+d*.5,y:0,z,psi:Math.PI/2,spd:0,sp:{L:3.6,W:1.4}})
 const w=new OnFoot(view,actor,()=>{},{car,folk:{street:s},traffic:()=>traffic,stand:[x,z,option.turn?Math.PI:0]})
 assert.equal(w.noSpace,false)
 if(option.wall)w.land={...w.land,sd:q=>Math.abs(q-x-d*.5)-.08}
 const poses=new Set(),clips=new Set(),start={...w.body}
 function run(frames){
  for(let j=0;j<frames;j++){
   stamp.value+=step
   w.step(step)
   w.people.present()
   life.tick(stamp.value)
   const active=w.behavior.active
   if(active?.partner)poses.add(active.label)
   const cue=Math.floor(task.image.data[0])
   if(cue===beats.photo.id||cue===beats.recognise.id)clips.add(cue)
  }
 }
 return {s,w,run,poses,clips,task,start,traffic}
}

const replies=new Set()
for(const id of ids){
 const driver=await streetView(id)
 for(const [host,script] of [['tourist','photo'],['clerk','recognise']]){
  // A stop in front of a person should not send them 60 cm to the
  // side before the greeting. Include the natural last half-step.
  const stopAt=host==='tourist'?2.52:1.95
  const walk=scene(driver,host,{distance:stopAt+1.06})
  walk.w.move(.93,0)
  let walked=0,shift=0
  for(let i=0;i<129;i++){
   if(walk.s.base[0]-walk.w.body.x<stopAt){walk.w.move(0,0);walked++}
   walk.run(1)
   const person=walk.w.people.near[0]
   if(person)shift=Math.max(shift,Math.hypot(person.dx,person.dz))
  }
  assert.ok(walked>80&&walked<115,id+' walked up')
  assert.ok(shift<.025,id+' early sidestep '+host)
  assert.ok(walk.clips.has(beats[script].id)&&walk.poses.size===1,id+' responds after walking up')
  walk.w.dispose()
  const t=scene(driver,host)
  t.run(12)
  assert(!t.s.encounter)
  t.run(197)
  assert.equal(t.clips.size,1,id+' visitor '+host)
  assert(t.clips.has(beats[script].id))
  assert.equal(t.poses.size,1,id+' reply '+host)
  if(host==='tourist')replies.add([...t.poses][0])
  assert(Math.hypot(t.start.x-t.w.body.x,t.start.z-t.w.body.z)<.004)
  assert.equal(t.s.encounter,null)
  // No extra request just because we have stayed on this spot.
  t.run(90)
  assert.equal(t.s.encounter,null)
  t.w.dispose()
 }
 // An exposed driver is waved in by the person under an awning.
 // Only three conversations are available and none moves the player.
 const invite=scene(driver,'tourist')
 invite.w.conditions.rain=true
 invite.s.arcade={at:()=>.91}
 invite.run(70)
 assert.equal(invite.s.encounter?.key,'comeIn',id)
 assert.equal(Math.floor(invite.task.image.data[0]),beats.comeIn.id)
 assert.ok(invite.w.behavior.active?.partner)
 assert.ok(Math.hypot(invite.start.x-invite.w.body.x,invite.start.z-invite.w.body.z)<.002)
 invite.w.move(.83,0)
 invite.run(28)
 assert.equal(invite.s.encounter,null)
 invite.w.dispose()
 const shower=scene(driver,'tourist',{distance:2.07})
 shower.run(67)
 assert.equal(shower.s.encounter?.key,'photo')
 shower.w.conditions.rain=true
 shower.run(2)
 assert.ok(shower.s.encounter?.end!=null)
 shower.run(25)
 assert.equal(shower.s.encounter,null)
 assert.ok(!shower.w.behavior.active?.partner)
 shower.w.dispose()
 const option={}
 const leave=scene(driver,'tourist',option)
 leave.run(87)
 assert.equal(leave.s.encounter?.key,'photo')
 assert(leave.w.behavior.active?.partner)
 option.interposed=true
 leave.run(2)
 assert(leave.s.encounter.end!=null)
 leave.run(25)
 assert.equal(leave.s.encounter,null)
 assert(!leave.w.behavior.active?.partner)
 assert.notEqual(Math.floor(leave.task.image.data[0]),beats.photo.id)
 const stop=scene(driver,'tourist')
 stop.run(81)
 assert(stop.w.behavior.active?.partner)
 stop.w.move(-1,0,1,1,1)
 stop.run(23)
 assert(!stop.w.behavior.active?.partner)
 assert(stop.w.body.spd>1)
 if(id==='tsubame'){
  for(const cfg of [{distance:3.36},{away:true},{turn:true},{interposed:true},{wall:true},{vehicle:true}]){
   const t=scene(driver,'tourist',cfg)
   t.run(133)
   assert(!t.clips.size&&!t.poses.size,JSON.stringify(cfg))
  }
  for(const cfg of ['party','taxi']){
   const t=scene(driver,'tourist')
   if(cfg==='party')t.s.life.party=new Set([0])
   else t.s.life.taxi(0,{x:-8,z:-12})
   t.run(135)
   assert(!t.clips.size&&!t.poses.size)
  }
 }
}
assert.equal(replies.size,6)
console.log('Six replies, two-way gaze, obstructions, spectator and taxi exclusions, walking away and interruption:',[...replies])
