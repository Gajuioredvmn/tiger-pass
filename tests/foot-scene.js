// Exercise the production actor, steering column and shoe binding in Node.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from '../lib/three.module.min.js'
import {CarView,carMaterials} from '../js/carview.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {decodeActor} from '../js/driver-model.js'
import {sharedUniforms} from '../js/env.js'

export const ids=['tsubame','shihu','kitsune','mikado','rusa','okami']
const read=name=>readFileSync(new URL('../'+name,import.meta.url))
export const packed=async name=>parsePack(await fetchBuf('data:image/png;base64,'+read(name).toString('base64')))
export const joint=(w,i,end=0)=>w.figure.actor.joints[i][end].clone().applyMatrix4(w.figure.m[i])
// Evaluate the driver's actual finger tracks against a surface on the
// hinged panel. Use all the weighted pads, independently of the IK hull.
export function doorContact(actor,bone){
 const {position,bones,weights,grip,arc}=actor.body.attributes
 const points=[]
 for(let k=0;k<position.count;k++)if(bones.getX(k)===bone&&weights.getX(k)>232){
  const get=(a,s)=>new T.Vector3().fromBufferAttribute(a,k).multiplyScalar(s)
  points.push([get(position,1/16000),get(grip,.001),get(arc,4/3000)])
 }
 const m=new T.Matrix4(),v=new T.Vector3()
 return (w,surface,hinged=true)=>{
  const p=w.door.spec.pivot,r=w.figure.U.handBend.value.getComponent(+(bone===16))
  m.makeRotationY(hinged?w.angle:0)
  m.setPosition(v.copy(p).applyMatrix4(m).negate().add(p))
  m.multiply(w.figure.m[bone])
  let gap=Infinity
  for(const [base,curl,lift] of points){
   v.copy(base).addScaledVector(curl,r).addScaledVector(lift,r*(1-r)).applyMatrix4(m)
   gap=Math.min(gap,surface(v))
  }
  return gap
 }
}
export async function streetView(id){
 const sh=sharedUniforms()
 const bytes=gunzipSync(read('data/drivers/'+id+'.bin'))
 const actor=decodeActor(id,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const cv=new CarView(id,await packed('data/cars/'+id+'.png'),carMaterials(sh,{sg:{value:null}}),0)
 const land={y:()=>0,sd:()=>100,kind:()=>0}
 const track={land,locateFull:(x,z)=>({s:x,d:z}),at:()=>20,pos:()=>({y:0})}
 const view={scene:new T.Scene(),cars:[cv],sh,track}
 const car={sp:{L:4.3,W:1.81},x:0,y:.5,z:0,psi:0,zcg:.5}
 return {view,actor,car,cv,sh}
}
