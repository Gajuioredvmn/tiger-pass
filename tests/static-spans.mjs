// Remove only entire triangles proven invisible, even with a pitched, rolled
// or very wide camera. Check the actual terrain, props and both sets of road
// indices, rather than relying on the boxes built by the renderer.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../lib/three.module.min.js'
import {Lots} from '../js/lots.js'
import {StaticSpans} from '../js/static-spans.js'
import {parsePack,fetchBuf} from '../js/pack.js'
import {buildWorld} from '../js/world.js'
import {buildProps} from '../js/props.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {PLACES} from '../js/places.js'
import {View,QUAL} from '../js/view.js'
import {Hide} from '../js/hide.js'

const vp=new T.Matrix4(),inv=new T.Matrix4(),frustum=new T.Frustum()
const b=new T.Box3(),point=new T.Vector3()
const read=async path=>parsePack(await fetchBuf('data:image/png;base64,'+
 (await readFile(new URL('../'+path+'.png',import.meta.url))).toString('base64')))
let total=0,removed=0,batches=0,exercised=new Set(),views=0
const scope=new StaticSpans()
function validate(m,camera,label,original){
 const g=m.geometry,{start,count}=m.visible?g.drawRange:{start:0,count:0}
 const I=g.index.array,P=g.attributes.position.array,M=m.matrixWorld.elements,k=m.userData.k
 assert.equal(start%3,0)
 if(!Number.isFinite(count)){assert.equal(start,0);return}
 const length=Math.min(original,I.length)
 const end=start+count
 assert(end<=length)
 assert.equal(count%3,0)
 assert(start>=0&&end<=I.length&&count>=0)
 const range=m.material.uniforms.uRange.value
 const limit=k==='terrain'?Infinity:k==='road'?range.z:k==='strip'?range.w:range.x
 // Road meshes store extra data in the usually zero last row. Only
 // the affine part participates in their actual vertex shader.
 inv.copy(m.matrixWorld)
 inv.elements[3]=0
 const q=new T.Vector4()
 for(let i=0;i<length;){
  if(i===start&&count>0){i=end;continue}
  b.makeEmpty()
  let reject=63
  for(let j=0;j<3;j++){
   const t=4*I[i+j]
   point.fromArray(P,t).applyMatrix4(inv)
   b.expandByPoint(point)
   q.set(point.x,point.y,point.z,1).applyMatrix4(vp)
   reject&=(q.x<-q.w?1:0)|(q.x>q.w?2:0)|(q.y<-q.w?4:0)|(q.y>q.w?8:0)|(q.z<-q.w?16:0)|(q.z>q.w?32:0)
  }
  if(!reject&&b.distanceToPoint(camera.position)<=limit)
   assert.fail(label+' visible '+(k||'scenery')+' triangle removed at '+i/3)
  i+=3
 }
 if(length>count)exercised.add(k||'props')
 removed+=(length-count)/3
 if(!count)batches++
}
const full=process.argv.includes('--full')
for(const kit of full?[...Object.values(TRACKS),...Object.values(PLACES)]:[TRACKS.suhua,PLACES.tp]){
 const wp=await read(kit.dir+'world')
 const track=trackFromPack(wp).dress(kit)
 const q=QUAL.low
 const U={uRange:{value:new T.Vector4(q.prop,q.far,kit.rf||950,kit.sf||950)}}
 const world=buildWorld(null,wp,U,null,null,{},null)
 const props=buildProps(await read(kit.dir+'props'),U,{city:kit.city,sky:{}})
 const cam=new T.PerspectiveCamera(65,2.2,.07,1150)
 const data=kit.open?await read(kit.dir+'ground'):null
 const scene={cam,post:{h:420},world,props,kit,q,hide:data?.h?.V?new Hide(data):null}
 const lots=kit.id==='suhua'?new Lots(kit.id,props.group,track):null
 const samples=full?17:6
 const saved=removed
 for(let n=0;n<samples;n++){
  // Reusing the old per-batch bounds would drop visible pieces of
  // scenery when the street traffic replaces the low-detail cars.
  if(lots)lots.show(n===1)
  const s=lots&&n<3?72:n===0&&kit.id==='tp'?4480:20+(track.L-40)*(n+.3)/samples
  const side=lots&&n<3?-1:n%2?1:-1,eye=track.pos(s,side*2,1.28+n%3),at=track.pos(s+side*10,2*side,1.2)
  cam.position.set(eye.x,eye.y,eye.z);cam.lookAt(at.x,at.y,at.z)
  if(n%3===1)cam.rotateY(Math.PI*.37)
  cam.rotateZ(.086*Math.sin(n))
  cam.fov=[73,50,90][n%3];cam.aspect=[2.21,1.33,1.79,1][n%4]
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  frustum.setFromProjectionMatrix(vp)
  View.prototype.cull.call(scene)
  const list=scene._cl.filter(([m])=>m.visible&&frustum.intersectsObject(m))
  const original=new Map(list.map(([m])=>[m,m.geometry.drawRange.count]))
  for(const [m] of list)total+=Math.min(original.get(m),m.geometry.index.count)/3
  // On a cold cache the CPU budget may not permit all of this area
  // to be prepared at once. Unfinished index lists stay untouched.
  for(let j=0;j<9;j++){
   scope.begin(scene._cl,cam)
   if(!j||j===8)for(const [m] of list){
    if(!j&&(!m.visible||m.geometry.drawRange.count!==original.get(m)))
     assert.equal(scope.cache.get(m.geometry).ready,m.geometry.index.count)
    if(j===8){
     validate(m,cam,kit.id+' '+n,original.get(m))
     if(!m.visible||m.geometry.drawRange.count!==original.get(m))
      assert.equal(scope.cache.get(m.geometry).index,m.geometry.index)
    }
   }
   scope.end()
   for(const [m] of list){
    assert.ok(m.visible,'main camera must release hidden batches')
    assert.deepEqual(m.geometry.drawRange,{start:0,count:original.get(m)})
   }
  }
  views++
 }
 console.log(kit.id,'outside frustum or faded',removed-saved)
}
assert(removed>total*.04)
assert(exercised.has('terrain')&&exercised.has('props'))
assert(batches)
console.log({views,total,removed,batches,exercised})
