// Touchscreen model. Pressure is optional. On many phones 0.5 just
// means a finger is down. A downward roll controls either pedal.
import assert from 'node:assert/strict'
import {Input} from '../js/input.js'
globalThis.innerWidth=420
globalThis.innerHeight=960
globalThis.addEventListener=()=>{}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' != '+b)
function rig(rot=false,drive='flow',street=true,full=true){
 globalThis.document=new EventTarget()
 const input=new Input(new EventTarget())
 const opt=Object.assign(input.o,{rot,drive,street,full})
 const pedal=x=>Object.assign(new EventTarget(),{
  classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},
  getBoundingClientRect:()=>opt.rot?{top:x,right:180,width:140,height:86}:{top:240,left:x,width:86,height:140},
  contains(q){return q===this}
 })
 const B=pedal(720),G=pedal(830)
 input.bindPedals(B,G)
 const send=(kind,y=300,value=.5,id=2,el=G,x=el===G?866:762,device='touch',stamp=Date.now())=>{
  const e=Object.assign(new Event(kind),{
   pointerType:device,pointerId:id,pressure:value,
   clientX:opt.rot?420-y:x,clientY:opt.rot?x:y})
  Object.defineProperty(e,'timeStamp',{value:stamp})
  el.dispatchEvent(e)
 }
 return {T:input.touch,B,G,send,input,opt}
}
let steps=0
for(const rot of [false,true])for(const hz of [20,30,60,90,120])for(const speed of [0,14,33]){
 for(const value of [NaN,0,.5,1]){
  const {send,T,input}=rig(rot)
  input.poll(1/hz,speed)
  send('pointerdown',300,value)
  assert.ok(T.thr>=.25&&T.thr<=.48)
  let prev=T.thr,time=0
  for(let j=0;j<hz*.4;j++){
   send('pointermove',300+(j%2?2:-2),value)
   input.poll(1/hz,speed)
   assert.ok(input.thr>=prev&&input.thr<=1)
   if(!time&&input.thr===1)time=(j+1)/hz
   prev=input.thr
   steps++
  }
  assert.ok(time>=.129&&time<=.27)
  send('pointermove',351,0)
  assert.ok(T.thr>.32&&T.thr<.85)
  const low=T.thr
  for(let j=0;j<180;j++)input.poll(1/hz,speed)
  close(T.thr,low)
  send('pointermove',300,.5)
  close(T.thr,1)
  send('pointercancel')
  close(T.thr,0)
 }
}
for(const rot of [false,true]){
 const {send,T,input,opt,B,G}=rig(rot)
 send('pointerdown',300,.1,2,G,860,'touch',performance.now())
 input.poll(.10,6)
 assert.ok(T.thr<.45)
 send('pointermove',300,.27)
 assert.ok(T.thr<.45)
 send('pointermove',300,.69)
 close(T.thr,1)
 send('lostpointercapture')
 close(T.thr,0)
 // Downward movement just after contact never produces a power spike.
 input.poll(.016,8)
 send('pointerdown')
 input.poll(.026,8)
 const start=T.thr
 send('pointermove',317)
 const low=T.thr
 assert.ok(low<start&&start<.59)
 opt.rot=!opt.rot
 send('pointermove',317)
 close(T.thr,low)
 send('pointermove',319)
 assert.ok(T.thr<low)
 send('pointermove',205)
 close(T.thr,1)
 send('pointerdown',300,.3,3,G)
 send('pointerup',300,0,3,G)
 close(T.thr,1)
 // Two independent thumbs, even when one has left its button.
 send('pointerdown',300,.1,1,B)
 close(T.brk,1)
 send('pointermove',340,.1,1,B)
 const soft=T.brk
 assert.ok(soft>.5&&soft<.9)
 send('pointermove',300,.6,2,G,742)
 close(T.brk,soft)
 close(T.thr,1)
 send('pointerup',300,0,1,B)
 close(T.brk,0)
 send('pointermove',300,.6,2,G,742)
 close(T.thr,0)
 close(T.brk,1)
 send('pointermove',300,.6,2,G,870)
 close(T.brk,0)
 assert.ok(T.thr>0&&T.thr<1)
 input.check([{target:B}])
 close(T.thr,0)
 send('pointerdown')
 for(let i=0;i<6;i++)send('pointermove',300-i*3)
 close(T.thr,1)
 input.free()
 close(T.thr,0)
 for(const mode of ['direct','ease','flow']){
  const a=rig(rot,mode,mode!=='flow')
  a.send('pointerdown')
  a.send('pointermove',360)
  close(a.T.thr,1)
 }
 const man=rig(rot,'flow',true,false)
 man.send('pointerdown',300,.21,1,man.B)
 man.send('pointermove',300,.4,1,man.B,800)
 assert.deepEqual(man.input.take(),['heel1'])
 man.input.free()
 assert.deepEqual(man.input.take(),['heel0'])
 close(man.T.brk,0)
}
console.log(steps,'pedal frames, fixed and changing pressure, rotated controls, lift, regrip, heel, multitouch')
