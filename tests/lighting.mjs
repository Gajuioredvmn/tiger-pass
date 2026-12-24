import assert from 'node:assert/strict'
import {Group,Vector3} from '../lib/three.module.min.js'
import {GEO,placeHub} from '../js/carview.js'
import {Rig} from '../js/light.js'
import {sharedUniforms} from '../js/env.js'

const sh=sharedUniforms()
for(const geo of Object.values(GEO)){
 const g=new Group(),body=new Group()
 g.rotation.y=-1.2
 body.rotation.set(.04,0,-.03,'YZX')
 const wheels=Array.from({length:4},(_,j)=>({
  g:{position:placeHub(new Vector3(),body,geo,j,.014*j,.018)}
 }))
 Rig.prototype.blob.call({sh},1,{g,wheels,geo})
 wheels.forEach(({g:{position:p}},j)=>{
  const hub=sh.uContact.value[j+4]
  assert.deepEqual(hub.toArray(),[p.x,p.y-geo.R,p.z,geo.W])
  assert.equal(sh.uContact.value[j].w,0)
  const world=p.clone().applyQuaternion(g.quaternion)
  const f=sh.uBlobF.value[1]
  assert(Math.abs(world.x*f.x+world.z*f.y-hub.x)<1e-6)
  assert(Math.abs(-world.x*f.y+world.z*f.x-hub.z)<1e-6)
 })
}
console.log('Contact shadows follow all four hubs on each chassis')
