// Run from the project root with node tests/handoff.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Cabin} from '../js/cabin.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Vector3} from '../lib/three.module.min.js'

const bytes=await readFile(new URL('../data/cabin.png',import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
for(const fps of [30,60,120]){
  const cabin=new Cabin({},pack,{})
  const hands=[cabin.p.handL,cabin.p.handR]
  let shifted=false
  const stages=new Set()
  function drive(seconds,steer,beta=0,reach=0){
    for(let i=0;i<Math.round(seconds*fps);i++){
      cabin.pose({dt:1/fps,steer,car:{beta},reach,a:1,b:-1,ax:0,ay:0})
      const points=hands.map(hand=>{
        assert(hand.matrix.elements.every(Number.isFinite))
        const u=hand.material.uniforms
        assert([...u.fingers.value.toArray(),u.thumb.value].every(Number.isFinite))
        return new Vector3().setFromMatrixPosition(hand.matrix).applyMatrix4(cabin.U.rimInv.value)
      })
      assert(points[0].distanceTo(points[1])>.10,'hands too close')
      assert(points.some(({x,y,z},j)=>{
        const distance=Math.hypot(Math.hypot(x,y)-pack.h.RR,z)
        return distance<.0001 && hands[j].material.uniforms.releaseGrip.value===0
      }),'at least one hand must stay on the wheel')
      if(Math.abs(cabin.phase)===1)assert(points[0].x>points[1].x,'arms must cross')
      if(Number.isInteger(cabin.phase))stages.add(cabin.phase)
      if(hands[1].material.uniforms.m2.value.x===1)shifted=true
    }
  }
  drive(.5,1)
  assert.equal(cabin.phase,0)
  drive(.6,1,.36)
  assert.equal(cabin.phase,1)
  drive(.6,3)
  drive(.9,-3,-.35)
  drive(.1,-3,-.35,1)
  drive(1.5,0)
  assert(shifted,'shift request lost during handoff')
  assert.equal(cabin.phase,0)
  assert.equal(cabin.reach,0)
  assert.deepEqual(stages,new Set([0,1,2,-1,-2]))
  console.log('Handoff and shift passed at',fps,'fps')
}
