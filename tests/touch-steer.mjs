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
