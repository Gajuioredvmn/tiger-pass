// Use the actual posed meshes and shadow atlas, recording just the
// renderer calls. Two fireworks should follow the same moving driver.
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {Rig} from '../js/light.js'
import {evening} from './terrace-scene.js'
const {w,t,sh,cv,cam,tick}=await evening()
const draws=[]
const rig=Object.assign(Object.create(Rig.prototype),{
 sh,sc:new T.Scene(),cam:new T.OrthographicCamera(-2.75,2.75,2.75,-2.75,1,46),
 r:{setRenderTarget(){},setClearColor(){},clear(){},
  render(scene,c){
   const slot=rig.rt.viewport.x/1024
   assert(c.zoom>.13&&c.zoom<=1)
   draws.push({slot,who:scene.children.slice()})
  }}
})
rig.slots(3)
let triangles=0
for(const s of [111,99,93,87,63,40,23,100,111]){
 const q=t.pos(s,s===111?12.54:18.41),p=w.local(q.x,q.z,{})
 w.go=w.still=w.seat=w.from=null;w.mode='walk';w.settle();w.bl=1;w.sw=0
 w.stood([p.x,p.z,w.psi-t.th_(s)])
 w.move(0,0);tick(1/30)
 const parent=cv.g.parent
 const {shadow}=w.parkedView(cam,'low')
 const {g,alone,focus,half}=shadow
 assert.ok(g&&focus)
 if(s<80)assert(alone)
 const count=m=>m.geometry.index.count/3
 triangles=g.children.reduce((z,k)=>z+count(k),0)
 assert(triangles<16000)
 for(let k=0;k<2;k++){
  sh.uFwP.value[k].set(45+k*80,323,220,26)
  sh.uFwC.value[k].set(.5,.7,.05,.8)
 }
 sh.uFwK.value=1
 sh.uSunDir.value.set(.15,.75,.5).normalize()
 draws.length=0
 rig.shadows([cv],shadow)
 rig.blaze(cv,shadow)
 assert.deepEqual(draws.map(d=>d.slot),[0,1,2])
 for(const {who} of draws){
  assert.equal(who.length,alone?1:2)
  assert.equal(who.at(-1),g)
  if(!alone)assert.equal(who[0],cv.g)
 }
 assert.equal(cv.g.parent,parent)
 assert.equal(rig.sc.children.length,0)
 assert.equal(sh.uFwS.value.x,2)
 for(let k=0;k<2;k++){
  const m=sh.uFwM.value[k]
  const f=new T.Vector3(focus.x,focus.y+.7,focus.z).applyMatrix4(m)
  assert.ok(Math.abs(f.x-(k+1.5)/3)<1e-7&&Math.abs(f.y-.5)<1e-7)
  const foot=new T.Vector3(w.body.x,w.body.y,w.body.z).applyMatrix4(m)
  assert.ok(foot.x>(1+k)/3+.004&&foot.x<(2+k)/3-.004&&foot.y>.007&&foot.y<.993)
 }
 assert(Math.abs(sh.uFwS.value.w*half-4.25*2.75/.52)<1e-6)
 sh.uFwC.value[1].set(0,0,0,0)
 rig.blaze(cv,shadow)
 assert.equal(sh.uFwS.value.x,1)
 sh.uFwK.value=0
 rig.blaze(cv,shadow)
 assert.equal(sh.uFwS.value.x,0)
}
const parent=cv.g.parent
rig.r.render=()=>{throw Error('draw interrupted')}
sh.uFwK.value=1
assert.throws(()=>rig.blaze(cv,null),/draw interrupted/)
assert.equal(cv.g.parent,parent)
assert.equal(rig.sc.children.length,0)
rig.rt.dispose()
w.dispose()
console.log({triangles,samples:9})
