import assert from 'node:assert/strict'
import {Matrix4,Vector4} from '../lib/three.module.min.js'
import {Bends} from '../js/gatefx.js'
import {SEA,swell} from '../js/surface.js'
import {load} from './steady.js'

function build({K,t}){
 const sh={uTide:{value:new Vector4()},uVeil:{value:new Vector4()},uHail:{value:new Vector4()}}
 return new Bends(K,t,sh,{U:{uBoxK:{value:0},uBox:{value:new Matrix4()}}})
}

// A mountain ford uses the windshield but must not allocate a coastal breaker.
const ford=build(await load('beiheng'))
assert.equal(ford.sea,null)
assert.equal(ford.beads,undefined)
assert.equal(ford.runoff,undefined)
ford.dispose()

const route=await load('suhua')
const live=build(route),replay=build(route)
// Cabin and exterior views share the spray. Follow the active seat's
// transform at draw time rather than baking a box around the start grid.
for(const k of ['uBoxK','uBox'])assert.equal(live.beads.material.uniforms[k],live.fx.U[k])
const near=route.t.pos(live.sea.m,0)
const strike=SEA.first+12*SEA.every+SEA.land
function seek(b,clock,position=near){
 b.update({position},0,{clock,cut:true})
 return [b.crest,b.wave,b.beads].map(m=>m.visible)
}
const hidden=[false,false,false],active=[true,true,true]
assert.deepEqual(seek(live,SEA.first-.04),hidden)
assert.equal(live.runoff.visible,false)
// Run-up only follows the crest once the water reaches the road, and
// should follow the same phase after a cut or rewind.
assert.deepEqual(seek(live,SEA.first+.34),active)
assert.equal(live.runoff.visible,false)
assert.deepEqual(seek(live,strike),active)
assert.equal(live.runoff.visible,true)
assert.deepEqual(seek(live,strike,{x:near.x+700,z:near.z}),hidden)
assert.equal(live.runoff.visible,false)
assert.deepEqual(seek(live,strike+2.3),hidden)
assert.equal(live.runoff.visible,false)
assert.deepEqual(seek(live,strike),active)
assert.deepEqual(seek(replay,strike),active)
assert.equal(live.runoff.visible,true)
for(const pass of ['wave','crest','beads','runoff']){
 const {geometry,material}=live[pass]
 assert.equal(material.depthWrite,false)
 assert.equal(material.uniforms.uWv,live.wu.uWv)
 const {age,size}=swell(strike)
 assert.deepEqual(material.uniforms.uWv.value.toArray().slice(0,2),[age,size])
 for(const [key,attribute] of Object.entries(geometry.attributes)){
  assert.ok(attribute.array.every(Number.isFinite))
  assert.deepEqual(attribute.array,replay[pass].geometry.attributes[key].array)
  if(attribute.isInstancedBufferAttribute)assert.equal(attribute.count,geometry.instanceCount)
 }
}
// Separate the tall spray and the short bursts landing at road level.
const {aS}=live.beads.geometry.attributes
let early=0,late=0
for(let i=0;i<aS.count;i++){
 if(aS.getX(i)<SEA.land-.16)early++
 if(aS.getX(i)>SEA.land)late++
}
assert.ok(early>1000&&late>200)
live.dispose()
replay.dispose()
console.log('Coastal spray, replay, range culling and inland ford separation passed')
