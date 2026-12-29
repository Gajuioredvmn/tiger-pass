import assert from 'node:assert/strict'
import {Input} from '../js/input.js'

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
