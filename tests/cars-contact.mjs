// Run with node tests/cars-contact.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {buildSpec,CARS} from '../js/cars.js'
import {collide,separateCars} from '../js/sim.js'

const ids=Object.keys(CARS),packs={}
for(const id of ids){
 const bytes=await readFile(new URL(`../data/cars/${id}.png`,import.meta.url))
 packs[id]=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
}
function car(id,psi){
 const sp=buildSpec(id)
 return {x:0,y:0,z:0,psi,sp,Iz:sp.m*2,r:0,vx:0,vz:0}
}
for(const id of ids){
 const a=car(id,0),b=car(id,0)
 b.z=1;b.vz=-4
 const hit=collide(a,b)
 assert(hit.v>0&&b.vz>a.vz)
 const hull=separateCars(car(id,0),car(id,0)).a.points
 for(const mesh of packs[id].h.cars[id].body){
  const data=packs[id].get(mesh.p)
  for(let j=0;j<data.length;j+=4){
   const x=data[j]*mesh.sc,z=data[j+2]*mesh.sc
   for(let i=0;i<hull.length;i++){
    const p=hull[i],q=hull[(i+1)%hull.length]
    const cross=(q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0])
    if(cross< -1e-6)assert.fail(id+' uncovered vertex '+[x,z])
   }
  }
 }
}
for(const first of ids)for(const second of ids){
 for(let i=0;i<72;i++){
  const a=car(first,.4),b=car(second,i*Math.PI/36)
  b.x=1.2*Math.cos(i);b.z=1.2*Math.sin(i)
  assert(separateCars(a,b))
  assert.equal(separateCars(a,b),null)
  assert.equal(a.vx,0)
  b.x+=10
  assert.equal(collide(a,b),null)
 }
}
console.log('Body coverage and separation passed for all car pairs')
