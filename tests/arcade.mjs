// Keep the glass of an unattended car and the visitor on different rain
// paths. None of these checks needs the GPU, an atlas or a map download.
import assert from 'node:assert/strict'
import {Arcade,roofAt} from '../js/arcade.js'
import {boreAt,tunnelCover} from '../js/fx.js'
import {Vector4} from '../lib/three.module.min.js'

function roof(cx,y,cz,w=2){
 // Real floor meshes store shorts in four-component, chunk-local records.
 const P=Int16Array.from([-100,0,100,0,100,0,100,0,100,0,-100,0,-100,0,-100,0])
 const I=Uint16Array.from([0,1,2,0,2,3,0,0,0])
 return {o:[cx,y,cz],r:2*w,sc:w*.01,P,I,over:[0,3,6]}
}
const A=new Arcade([roof(10,23.4,13),roof(1,21,13),roof(10,33,18),roof(-3,24,13)])
const U={roofMap:{value:null},roofAt:{value:new Vector4(0,0,0,0)}}
const check=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)
check(A.shoulder(10,20,13),1)
check(A.at(12,20,13),.5)
check(A.at(12.1,20,13),0)
check(A.at(11.9,20,13),1)
check(A.at(10,23.5,13),0)
check(A.at(10,20,18),0)
check(A.at(1,20,13),0)
check(A.at(10,NaN,13),0)
A.bind(U)
const t=A.texture,version=t.version
assert.equal(U.roofMap.value,t)
check(U.roofAt.value.z,1/19.2)
check(U.roofAt.value.w,20)
assert.equal(t.image.data.length,96*96)
for(let x=10;x<11.96;x+=.08)A.shoulder(x,20,13)
assert.equal(t.version,version,'no upload while standing, breathing or taking a step')
check(A.shoulder(-3,20,13),1)
check(A.at(10,20,13),0)
assert.ok(t.version>version)
A.bind(U)
assert.equal(t,A.texture)
check(A.shoulder(1,20,13),0)
check(A.shoulder(10,23.55,13),0)
check(A.shoulder(10,20,18),0)
check(A.shoulder(38,20,13),0)
assert.ok(!A.active&&!A.data.some(Boolean))
let disposed=false
t.addEventListener('dispose',()=>disposed=true)
for(const hz of [20,30,60,90,120]){
 const b={x:10,y:20,z:13},w={body:b,people:{street:{arcade:A}}}
 const sample=()=>roofAt(w,1/hz,false)
 check(sample(),1)
 b.x=13
 let v=1
 for(let i=0;i<hz/2;i++){
  const a=sample()
  assert.ok(a<v&&a>.02)
  v=a
 }
 check(v,Math.exp(-3.5))
 b.x=10
 assert.ok(sample()>v)
 check(roofAt(w,1/hz,true),1)
}
A.dispose()
assert.ok(disposed)
const kit={tuns:[[-9,88],[4656,4760]],tun:[4656,4760]},span=[0,0]
const track={kit,L:4790}
for(const up of [false,true]){
 track.up=up
 for(const [a,b] of kit.tuns){
  const expected=up?[track.L-b,track.L-a]:[a,b]
  for(const delta of [-1,0,1.5,3,8,50]){
   const s=expected[1]+delta,actual=boreAt(track,s,span)
   assert.deepEqual(actual,expected)
   if(up)assert.equal(actual,span)
   check(tunnelCover(actual,s),tunnelCover(expected,s))
  }
 }
}
assert.equal(boreAt({kit:{tun:span}},3),span)
assert.equal(boreAt({kit:{}},4),undefined)
console.log('Arcade drip line, both portals in both directions and 20–120 Hz rain release')
