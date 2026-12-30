// Walk through both ends of the turnout and come back to it. No
// unfinished or stale field may be sampled, even on a quick U-turn.
import assert from 'node:assert/strict'
import {Solids} from '../js/solid.js'
import {evening} from './terrace-scene.js'

const {land,t,w}=await evening()
const S=land.S,hub=S.tile
const ref=new Solids(S.M,S.ground)
const buffers=new Set(),active=new Set(),times=[]
let changes=0,sync=0,checks=0,slices=0,reuse=0
const draw=S.draw,build=S.build
S.draw=function(...args){sync++;return draw.apply(this,args)}
S.build=function*(tile){
 const steps=build.call(this,tile)
 for(const step of steps){slices++;yield step}
}
const edge=(s,d)=>{
 const {x,z}=t.pos(s,d)
 const old=S.tile,tt=performance.now()
 const moved=S.near(x,z,land.hub)
 times.push(performance.now()-tt)
 assert.equal(moved,old!==S.tile)
 assert(!S.tile.work)
 if(old!==S.tile){
  changes++
  if(S.tile===hub)reuse++
  // The exact same field as a synchronous cold build.
  ref.draw(S.x,S.z)
  assert.deepEqual(S.D,ref.D,'mismatched terrain')
  assert.deepEqual(S.h,ref.h)
  assert.equal(S.tris,ref.tris)
 }
 if(S.next)assert.notEqual(S.next.D,S.D)
 buffers.add(S.D)
 active.add(S.tile)
 assert(Math.max(Math.abs(x-S.x),Math.abs(z-S.z))<44.41)
 if(Math.max(Math.abs(x-hub.x),Math.abs(z-hub.z))<42)assert.equal(S.tile,hub)
 for(const d of [-.65,0,.8]){
  assert(Number.isFinite(S.sd(x+d,z-d)))
  checks++
 }
}
let a=111.5
const drive=(b,v=.25,d=13)=>{
 const dir=Math.sign(b-a)
 while(Math.abs(a-b)>1e-7){
  a+=dir*Math.min(Math.abs(a-b),v)
  edge(a,d)
 }
}
for(const s of [96,80,28,91,42,21,35,103])drive(s,.185,17.5)
assert.equal(changes,0)
for(const s of [128,102,120,93,7,19,7,114,130,211,177,109,55,12,38])drive(s)
assert.equal(sync,0)
assert(changes>=8&&reuse>=3)
assert(buffers.size<=3)
const origin=S.tile
edge(880,1)
assert.equal(sync,1)
edge(85,18)
assert.equal(S.tile,origin)
assert.equal(sync,1)
w.dispose()
times.sort((x,y)=>x-y)
const q=k=>+times[Math.floor(k*times.length)].toFixed(4)
console.log({changes,slices,reuse,buffers:buffers.size,steps:times.length,checks,p95:q(.95),p99:q(.99)})
