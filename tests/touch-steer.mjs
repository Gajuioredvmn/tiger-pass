import assert from 'node:assert/strict'
import {Input,thumbOffset} from '../js/input.js'

import {NOTCH} from '../js/notch.js'

globalThis.innerWidth=960
const area=Object.assign(new EventTarget(),{
 getBoundingClientRect:()=>({left:0,width:420}),
 classList:{toggle(){}}
})
const input=Object.assign(Object.create(Input.prototype),{touch:{},o:{steer:'slide'},steerR:60})
input.bindSteer(area)
function send(type,x,id=1){
 area.dispatchEvent(Object.assign(new Event(type),{pointerType:'touch',pointerId:id,clientX:x,clientY:300}))
}
send('pointerdown',140)
send('pointermove',170)
assert.equal(input.touch.st,.5)
send('pointermove',80,2)
assert.equal(input.touch.st,.5)
send('pointermove',65)
assert.equal(input.touch.st,-1)
send('pointercancel',65)
assert.equal(input.touch.st,0)
assert.equal(input.touch.on,false)
input.o.steer='btn'
send('pointerdown',70)
assert.equal(input.touch.dir,-1)
send('pointermove',300)
assert.equal(input.touch.dir,1)
send('pointerup',300)
assert.equal(input.touch.dir,0)
console.log('Invisible steering area, pointer isolation, cancel and arrow mode OK')

// A second finger landing in the same zone cannot steal the first pointer.
for(const mode of ['slide','btn']){
 input.o.steer=mode
 send('pointerdown',120,7)
 send('pointermove',60,7)
 send('pointerdown',350,9)
 send('pointerup',350,9)
 const key=mode==='slide'?'st':'dir'
 assert.equal(input.touch[key],-1)
 send('pointermove',300,7)
 assert.equal(input.touch[key],1)
 send('pointerup',300,7)
 assert.equal(input.touch[key],0)
}

// Full thumb travel and full tilt must work even on low sensitivity.
Object.assign(input,{k:{},ks:0,bs:0,noPad:true,kind:'touch',tilt:{on:true,z:0}})
Object.assign(input.touch,{thr:0,brk:0,hb:0})
for(const sens of [.75,1,1.3])for(const sign of [-1,1]){
 input.o.sens=sens
 input.o.steer='slide'
 send('pointerdown',160)
 send('pointermove',160+60*sign)
 assert.equal(input.poll(1/60,30).st,sign)
 assert.equal(input.steeringHeld,true)
 send('pointerup',160+60*sign)
 input.o.steer='tilt'
 input.tilt.raw=24*sign
 assert.equal(input.poll(1/60,30).st,sign)
 assert.equal(input.steeringHeld,true)
}

// A centred finger may be actively holding a sliding car straight.
// A brake, a different pointer or the return spring do not own the rack.
const held=()=>input.poll(1/60,30).steeringHeld
input.tilt.raw=0
input.o.sens=1
assert.equal(held(),false)
input.o.steer='slide'
input.touch.thr=input.touch.hb=1
send('pointerdown',170,11)
assert.equal(held(),true)
send('pointerdown',220,12)
send('pointermove',110,11)
assert.equal(held(),true)
assert.equal(input.st,-1)
send('pointermove',170,11)
send('pointerup',220,12)
assert.equal(held(),true)
assert.equal(input.st,0)
send('pointercancel',170,11)
assert.equal(held(),false)
input.o.steer='btn'
send('pointerdown',90,33)
assert.equal(held(),true)
send('pointermove',330,33)
assert.equal(held(),true)
send('pointerup',330,33)
assert.equal(held(),false)
input.k.KeyD=1
assert.equal(held(),true)
input.k.KeyD=0
assert.equal(held(),false)
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>[pad]}})
const pad={connected:true,axes:[.86,0],buttons:[]}
input.noPad=false
assert.equal(held(),true)
pad.axes[0]=.05
assert.equal(held(),false)

// Touches are measured in the landscape game coordinates. Check the
// inverse guide at every notch, in both physical device orientations.
input.noPad=true
input.o.steer='slide'
input.touch.thr=input.touch.hb=0
input.ks=input.bs=0
for(const rot of [false,true]){
 input.o.rot=rot
 const box={left:20,top:12,width:440,height:300,right:460}
 area.getBoundingClientRect=()=>box
 const move=(type,x)=>area.dispatchEvent(Object.assign(new Event(type),{
  pointerType:'touch',pointerId:5,clientX:rot?290:x,clientY:rot?x:213}))
 for(const radius of [42,60,98])for(const sens of [.75,.85,1,1.15,1.3]){
  input.steerR=radius
  input.o.sens=sens
  move('pointerdown',200)
  for(const side of [-1,1])for(const x of [0,...NOTCH,1]){
   const dx=radius*thumbOffset(side*x,sens)
   move('pointermove',200+dx)
   assert.ok(Math.abs(input.poll(1/60,28).st-side*x)<.00002)
   assert.ok(Math.abs(input.touch.x0+input.touch.bx+input.touch.st*radius-200-dx)<1e-6)
  }
  for(const x of [420,237,194,23,91,352]){
   move('pointermove',x)
   const u=input.poll(1/60,28)
   assert.ok(u.steeringHeld)
   assert.ok(Math.abs(u.touch.x0+u.touch.bx+radius*thumbOffset(u.st,sens)-x)<.002)
  }
  move('pointerup',300)
  assert.equal(held(),false)
 }
}

// Browser toolbars and orientation changes may resize an active touch.
// Keep the axis on resize, rebase only the first sample on actual rotation.
input.steerLayout(false,60)
input.o.sens=1
send('pointerdown',120)
send('pointermove',150)
const before=input.poll(1/60,21).st
input.steerLayout(false,48)
send('pointermove',150)
assert.equal(input.poll(1/60,21).st,before)
input.steerLayout(true,51)
input.steerLayout(true,54)
const turn=y=>area.dispatchEvent(Object.assign(new Event('pointermove'),{
 pointerType:'touch',pointerId:1,clientX:180,clientY:y}))
turn(380)
assert.equal(input.poll(1/60,21).st,before)
turn(353)
assert.ok(input.poll(1/60,21).steeringHeld)
assert.equal(input.st,0)
turn(326)
assert.equal(input.poll(1/60,21).st,-before)
input.steerLayout(false,60)
send('pointercancel',0)
assert.equal(held(),false)
send('pointerdown',94)
send('pointermove',154)
assert.equal(input.poll(1/60,21).st,1)
send('pointerup',154)
assert.equal(held(),false)
console.log('Notch calibration, saturation, captured turns and rotation OK')
