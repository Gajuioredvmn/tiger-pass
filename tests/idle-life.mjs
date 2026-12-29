// Test the live selector as well as the authored tracks. No gesture
// menu, no automatic greetings just because the lookout has visitors.
import assert from 'node:assert/strict'
import {OnFoot} from '../js/onfoot.js'
import {Behavior} from '../js/driver-behavior.js'
import {ids,streetView,joint} from './foot-scene.js'
const dt=1/60
for(const id of ids){
 const {view,car,actor,sh}=await streetView(id)
 const stand=()=>new OnFoot(view,actor,()=>{},{car,stand:[-10,-18,0]})
 const advance=(w,n)=>{
  for(let frame=0;frame<n;frame++){
   w.step(dt)
   w.pose()
  }
 }
 const quiet=stand()
 const {x,y,z}=quiet.body
 sh.uFwP.value[0].set(x+32,y+52,z-22,40)
 sh.uFwC.value[0].set(0,0,0,0)
 sh.uFwK.value=1
 advance(quiet,45)
 assert.equal(quiet.current?.kind,'arrive',id+' ignored unlit shell')
 sh.uFwP.value[0].x=x-32
 sh.uFwC.value[0].set(.8,.3,.5,.8)
 advance(quiet,66)
 assert.equal(quiet.conditions.flares,null,id+' looked backwards')
 sh.uFwP.value[0].x=x+32
 advance(quiet,80)
 const aim=quiet.behavior.active?.aim
 assert.ok(aim?.yaw>0&&quiet.current?.kind==='fireworks',id+' look up')
 sh.uFwP.value[0].z=z+22
 advance(quiet,18)
 assert.equal(aim,quiet.behavior.active.aim,id+' gaze stays with first burst')
 assert.ok(quiet.current.nod>.1&&quiet.current.headYaw>0,id+' follows light')
 quiet.move(1,0,1,1,1)
 advance(quiet,80)
 assert.equal(quiet.current,null,id+' motion takes priority')
 assert.equal(quiet.conditions.flares,null)
 quiet.dispose()
 sh.uFwK.value=0
 let facing=0
 view.track.land.over=()=>facing
 const w=stand()
 advance(w,36)
 facing=1
 advance(w,110)
 assert.equal(w.current?.kind,'lookout',id+' looking over rail')
 facing=0
 const kinds=new Set()
 let last
 // Includes the slowest driver's full lookout and two quiet pauses.
 for(let n=0;n<60*24;n++){
  advance(w,1)
  if(w.current)kinds.add(w.current.kind)
  const spot=joint(w,0)
  if(last)assert.ok(spot.distanceTo(last)<.009,id+' abrupt weight shift')
  last=spot
 }
 assert.ok(kinds.has('habit')&&kinds.has('personal'),id+' returned to a personal idle')
 w.dispose()
 const repeated=new Set()
 for(let visit=0;visit<4;visit++){
  const b=new Behavior(id)
  if(id==='tsubame')b.noMail=true
  for(let i=0;i<60*140;i++){
   b.advance(dt,{visit})
   if(i===59){
    repeated.add(b.active.label)
    assert.ok(!b.active.hands.some(t=>t.includes('wave')||t.includes('hey')),id+' greeted an empty stop')
   }
   if(!b.active)continue
   if(b.noMail)assert.ok(!b.active.hands.some(t=>t.includes('bag')||t.includes('strap')))
   assert.ok(!['fireworks','lookout'].includes(b.active.cue.kind))
  }
  assert.ok(b.seen.habit>1&&b.seen.personal>1,id+' repeat opportunity')
 }
 assert.equal(repeated.size,4,id+' arrivals vary by stop')
}
console.log('Six natural idle sets, changing stops, lookout, fireworks, no bag, and movement priority')
