import assert from 'node:assert/strict'
import {Sound} from '../js/audio.js'
import {project,localSound,direction,point} from '../js/space.js'

const cam={p:{x:0,y:0,z:0},q:{x:1,y:0,z:0}}
const back={...cam,q:{x:-1,y:0,z:0}}
assert.deepEqual(project(cam,4,2,-3),[-3,2,-4])
assert.deepEqual(project(back,4,2,-3),[3,2,4])
assert.ok(Math.abs(project({...cam,roll:Math.PI/2},4,2,-3)[0]+2)<1e-8)
assert.ok(direction(localSound(cam,{psi:0},.5,.34,-.2,true))>0)
const node=point({createStereoPanner:()=>({pan:{},connect(){}})},null,[-1,0,-1])
assert.ok(node.pan.value<0)

const car=()=>({sp:{Rw:.3},thr:.5,spd:30,rpm:5200,beta:0,
 x:5,y:0,z:-8,s:0,psi:0,vx:0,vz:17,
 w:Array.from({length:4},()=>({skid:0,Fz:2400,sf:{rough:0}}))})
const s=new Sound(),cs=[car(),car()]
let params
const param={setTargetAtTime(v){assert.ok(Number.isFinite(v))}}
Object.assign(s,{ok:true,ctx:{currentTime:0},on:[1,1],n:{port:{postMessage:m=>{params=m}}},
 f0:{frequency:param},f1:{frequency:param},f2:{frequency:param},tun:{gain:param},val:{gain:param}})
const frame=(cam,focus=0)=>{
 s.frame(cs,cam,'cockpit',1/60,{focus})
 assert.equal(params.ear,focus)
 return params.c
}
// Music cannot mask the engine if the first gesture came before bank loading.
let radio
s.radio={gain:{setTargetAtTime:v=>radio=v}}
s.want=['okami','rusa']
frame(cam)
assert.equal(radio,0)
s.voices=['okami','rusa']
const [driver,left]=frame(cam)
assert.ok(radio>0&&radio<=.16)
const indoor=radio
s.frame(cs,cam,'chase',1/60,{focus:0})
assert.ok(radio>0&&radio<indoor)
s.frame(cs,cam,'cockpit',1/60,{focus:0,mute:true})
assert.equal(radio,0)
frame(cam)
assert.ok(driver.pan>0&&driver.tail<0&&driver.gear>0)
assert.ok(left.pan<-.5&&left.tail<-.5&&left.tyrePan<-.5&&left.dop>1)
cs[1].z=8
for(let j=0;j<10;j++)frame(cam)
const right=frame(cam)[1]
assert.ok(right.pan>.5&&right.tyrePan>.5&&right.dop<1)
assert.ok(frame(back)[1].pan<0)
cs[1].z=60
assert.ok(frame(cam)[1].vol<right.vol)
assert.equal(frame(cam,1)[1].vol,driver.vol)
let effect
s.play=(k,o)=>effect=o.at
s.event({t:'wall',w:0,x:1,z:-2,v:2},cs,cam,'cockpit')
assert.ok(effect[0]<0)
s.event({t:'shift',w:1,dir:1},cs,cam,'cockpit')
assert.ok(effect[0]>0)

// Test the actual processor, including independent exhaust and gearbox
// channels. A direction placed in a message but ignored by the mixer fails.
let Synth
globalThis.sampleRate=48000
globalThis.AudioWorkletProcessor=class {constructor(){this.port={}}}
globalThis.registerProcessor=(key,klass)=>Synth=klass
await import('../js/synth-worklet.js')
for(const sign of [-1,1]){
 for(const source of ['pan','tail','gear','tyrePan']){
  const synth=new Synth(),C=synth.cars[0]
  const input={pan:-sign,tail:-sign,gear:-sign,tyrePan:-sign,[source]:sign,vol:.9,
   wind:0,spd:source==='tyrePan'?25:0,wr:0,air:1,whine:0}
  Object.assign(C.c,input)
  synth.msg({t:'p',ear:1,c:[input,{vol:0}]})
  C.bank=[]
  C.engine=()=>{C.tailSample=source==='tail'?.2:0;return source==='pan'?.2:0}
  if(source==='gear')synth.msg({t:'clack',i:0,a:.6,k:1})
  const outputs=Array.from({length:3},()=>[new Float32Array(128),new Float32Array(128)])
  synth.process([],outputs)
  const [l,r]=outputs[source==='tyrePan'?2:0].map(a=>a.reduce((v,x)=>v+x*x,0))
  assert.ok((sign>0?r-4*l:l-4*r)>0,source+' '+[l,r])
 }
}
console.log('Listener rotation, Doppler, cockpit swaps, impact, gear, intake, pipe and tyres passed')

// The pane, unlike general road noise, sits at the driver's left ear.
// An outside camera, mute, or a different listener must not inherit it.
cs[0].glassOpen=.94
assert.ok(frame(cam)[0].panePan<-.8&&frame(back)[0].panePan>.8)
assert.equal(frame(cam)[0].pane,.94)
assert.equal(frame(cam)[1].pane,0)
assert.equal(frame(cam,1)[0].pane,0)
for(const mode of ['cockpit','chase']){
 s.frame(cs,cam,mode,1/60,{focus:0,mute:mode==='cockpit'})
 assert.equal(params.c[0].pane,0)
}
function sideEnergy(pane,spd,ear=0,pan=-.94){
 const synth=new Synth()
 const c=[{wind:0,vol:0},{wind:0,vol:0}]
 Object.assign(c[ear],{spd,pane,panePan:pan})
 synth.msg({t:'p',ear,c})
 const out=c.concat({}).map(()=>[new Float32Array(128),new Float32Array(128)])
 const energy=[0,0]
 for(let j=0;j<240;j++){
  out[2].forEach(buffer=>buffer.fill(0))
  synth.process([],out)
  if(j<48)continue
  for(const i of [0,1])for(const x of out[2][i]){
   assert.ok(Number.isFinite(x)&&Math.abs(x)<1)
   energy[i]+=x*x
  }
 }
 return energy
}
assert.deepEqual(sideEnergy(0,54),[0,0])
assert.deepEqual(sideEnergy(1,0),[0,0])
const [full,rHalf]=sideEnergy(1,25)
assert.ok(full>rHalf*4&&full>sideEnergy(.39,25)[0])
assert.ok(full>sideEnergy(1,12)[0]&&full<sideEnergy(1,50)[0])
assert.deepEqual(sideEnergy(1,25,1,.94),[rHalf,full])
console.log('Window stereo follows glass travel, speed and the selected ear')
