// node tests/running-flow.mjs
// Sample both sides of an uninterrupted run, including the moments
// either foot changes from a swinging target into a loaded support.
import assert from 'node:assert/strict'
import {OnFoot} from '../js/onfoot.js'
import {ids,joint,streetView} from './foot-scene.js'

const dt=1/60
for(const id of ids){
 const {view,car,actor}=await streetView(id)
 const w=new OnFoot(view,actor,()=>{},{car,stand:[-10,-18,0]})
 w.street({g:0,k:0},0,0,false,0,.5)
 w.draw({},dt)
 w.stood([-10,-18,0])
 const cam={}
 const sides=[0,1].map(()=>({min:2,max:0,frames:0,bend:0,jump:0}))
 for(let t=0;t<410;t++){
  w.move(1,0,1,1,1)
  w.step(dt)
  w.draw(cam,dt)
  if(t<110)continue
  for(const [i,s] of sides.entries()){
   const leg=5+6*i
   const x=joint(w,leg+2).x-joint(w,leg).x
   if(s.prev!=null){
    const dx=x-s.prev
    if(s.dx!=null)s.jump=Math.max(s.jump,Math.abs(dx-s.dx))
    s.dx=dx
   }
   s.prev=x
   if(w.acting.action||w.behavior.active)continue
   const hand=leg+5,root=joint(w,hand)
   const fore=root.clone().sub(joint(w,hand-1))
   const palm=joint(w,hand,1).sub(root)
   s.bend=Math.max(s.bend,fore.angleTo(palm))
   const digits=w.figure.U.digits.value
   const index=digits[6*i+2],ring=digits[6*i+4]
   assert.ok(index>0&&index<ring&&ring<1.3,id+' fingers')
   s.min=Math.min(s.min,ring)
   s.max=Math.max(s.max,ring)
   s.frames++
  }
 }
 for(const s of sides){
  assert.ok(s.frames>100,id+' free hand')
  assert.ok(s.bend<.28,id+' bent wrist '+s.bend)
  assert.ok(s.max-s.min>.2,id+' fingers locked '+(s.max-s.min))
  assert.ok(s.jump<.060,id+' ankle snapped forward '+s.jump)
 }
 // No running finger override may leak into a door pull or wheel pose.
 w.board(1.55)
 assert.ok(w.figure.U.digits.value.every(n=>n===-9),id+' carried a running grip into the car')
 w.dispose()
}
console.log('Smooth ankle travel, relaxed wrists, independent fingers and clean door handoff')
