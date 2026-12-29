// Door to street on a held stick, at a standstill, and from an
// approach on foot. Exercise the exact handoff, not only the two clips.
import assert from 'node:assert/strict'
import {OnFoot} from '../js/onfoot.js'
import {streetView,joint,ids} from './foot-scene.js'
import {CARS} from '../js/cars.js'

for(const id of ids){
 const {view,actor,car}=await streetView(id)
 car.sp=CARS[id]
 const person=()=>{
  const w=new OnFoot(view,actor,()=>{},{car})
  w.street({g:0,k:0},0,0,false,0,.5)
  return w
 }
 for(const [hz,run] of [[20,0],[30,1],[60,1],[60,0]]){
  const w=person(),dt=1/hz,time=w.left,beats=[]
  assert.ok(time>3.4&&time<=4.22,id+' exit duration '+time)
  w.sound=(cue,p,side)=>{if(cue==='step')beats.push(side)}
  let last
  while(w.leaving){
   w.move(1,0,run,run,run)
   w.step(dt)
   if(w.left>.16)continue
   w.pose()
   const pose=[0,4,6,7,9,10,12,13,15,16].map(i=>joint(w,i))
   if(last)for(let j=0;j<pose.length;j++){
    const speed=pose[j].distanceTo(last[j])*hz
    assert.ok(speed<2.4,id+' '+hz+' discontinuous joint '+j+' at '+w.left+' by '+speed)
   }
   last=pose
  }
  assert.ok(w.input.x>.96,id+' lost the held stick')
  assert.deepEqual(beats,[-1,1,-1,1,-1])
  let feet=false
  for(let i=0;i<hz*1.15;i++){
   w.move(1,0,run,run,run)
   w.step(dt)
   w.pose()
   if(!i)assert.ok(w.velocity.x>0,id+' hesitated')
   if(w.swing)feet=true
   for(const n of [5,6,8,9,11,12,14,15]){
    const len=joint(w,n).distanceTo(joint(w,n+1))
    assert.ok(Math.abs(len-actor.lengths[n])<.0001,id+' stretch '+n)
   }
  }
  assert.ok(feet&&w.pos.x>w.start.x+.9,id+' failed to clear the door')
  assert.deepEqual(beats.slice(5,7),[1,-1],id+' stepped twice on the same foot')
  w.dispose()
 }
 const w=person()
 const dt=1/60
 while(w.leaving){
  w.move(+(w.left>.09),0,1,1,1)
  w.step(dt)
 }
 for(let i=0;i<20;i++)w.step(dt)
 assert.ok(w.input.length()===0&&w.velocity.length()===0&&w.far<.001,id+' ghost step')
 w.use()
 const start=w.age
 while(!w.done&&w.age-start<5.2)w.step(dt)
 assert.ok(w.done&&w.age-start<4.52,id+' entry from door '+(w.age-start))
 console.log(id,'seated in',(w.age-start).toFixed(2),'s, continuous exit at 20, 30 and 60 Hz')
 w.dispose()
}
