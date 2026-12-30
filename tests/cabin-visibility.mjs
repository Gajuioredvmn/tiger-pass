import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {ids,streetView,packed} from './foot-scene.js'
import {locateCabin} from '../js/view.js'
import {seated,EYE,FP,SEAT} from '../js/cam.js'
import {Cabin} from '../js/cabin.js'
import {seatTrim} from '../js/cabin-visibility.js'

const V=(...a)=>new T.Vector3(...a)
const base=await packed('data/cabin.png')
const cam=new T.PerspectiveCamera(64,2.22,.018,2000)
let wide=0,skip=0,margins=0
for(const id of ids){
 const {cv,sh}=await streetView(id)
 const cab=new Cabin(sh,base,{}),pk=await packed('data/cab/'+id+'.png')
 cab.dress({pk,h:pk.h,id,face:{}})
 const m=locateCabin(new T.Matrix4(),cv,base.h,V(1,0,0),V(0,1,0),V(0,0,1))
 const eye=V(...seated(EYE[id],cv.geo),SEAT+FP.z)
 // The eye and column are in the car's frame. Keep the driver's
 // reach consistent across different dashboards and windshields.
 const reach=cv.parts.steer.position.x-eye.x
 assert.ok(reach>.65&&reach<.72,id+' longitudinal eye to column '+reach)
 cab.place(m)
 for(const [weight,key] of [[0,'soft'],[2,'race']]){
  cab.tune({weight})
  const g=cab.p[key].geometry,I=g.index.array
  const p=g.attributes.position,s=cab.p[key].material.uniforms.sc.value
  const mask=new Uint8Array(p.count),q=V()
  assert.equal(g.drawRange.count,Infinity)
  assert.ok(I.length-g.userData.forward>30500)
  const src=pk.get(pk.h.parts[key].i)
  let begin=0,end=src.length-3
  for(let i=0;i<src.length;i+=3){
   if(src[i]===I[begin]&&src[i+1]===I[begin+1]&&src[i+2]===I[begin+2])begin+=3
   else{
    assert.ok(src[i]===I[end]&&src[i+1]===I[end+1]&&src[i+2]===I[end+2])
    end-=3
   }
  }
  for(const [fov,aspect,yaw,pitch,lean,back] of [
   [64,2.22,FP.yw,FP.lp,0,0],[64,2.22,-.20,-.15,-.051,.04],
   [68,1.78,.20,-.06,.11,-.02],[62,2.3,.00,-.112,0,.06],
   [70,1.385,-.066,-.042,.023,-.01],[79,3.5,1.4,-.34,.09,-.08],
   [65,2.14,Math.PI,0,0,0],[63,1.79,0,-1.3,.02,0]
  ]){
   cam.position.copy(eye).add(V(back,0,lean))
   cam.aspect=aspect;cam.fov=fov;cam.updateProjectionMatrix()
   cam.lookAt(cam.position.clone().add(V(Math.cos(yaw),pitch,Math.sin(yaw))))
   cam.updateMatrixWorld(true)
   const trim=seatTrim(cab,cam)
   if(Math.abs(yaw)>1||pitch< -1)assert.equal(trim,undefined)
   if(yaw===FP.yw)assert.ok(trim)
   if(!trim){wide++;continue}
   assert.equal(g,trim)
   // Independent test in clip coordinates, including off-axis views.
   const M=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).multiply(m)
   for(let i=0;i<p.count;i++){
    q.fromBufferAttribute(p,i).multiplyScalar(s)
    const v=new T.Vector4(q.x,q.y,q.z,1).applyMatrix4(M)
    mask[i]=(v.x>v.w?1:0)|(v.x< -v.w?2:0)|(v.y>v.w?4:0)|(v.y< -v.w?8:0)|(v.z< -v.w?16:0)
   }
   for(let i=g.drawRange.count;i<I.length;i+=3){
    assert.ok(mask[I[i]]&mask[I[i+1]]&mask[I[i+2]],id+' '+key+' visible triangle '+i)
    margins++
   }
   if(yaw===FP.yw)skip+=(I.length-g.drawRange.count)/3
   trim.setDrawRange(0,Infinity)
  }
  assert.equal(g.drawRange.count,Infinity)
 }
}
console.log('Six production cabins, two seats, eight projections each,',wide,'wide views restored,',
 margins,'triangle omissions verified, average of',Math.round(skip/12),'saved per straight view.')
