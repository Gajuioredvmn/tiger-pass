// The upholstered and sport seat meshes include their backs, rails,
// head rests and the whole bench behind the driver. Preserve all of
// them for walking, door views, replays and over-the-shoulder looks.
// In a forward view the GPU never needs the part *behind* the eyes.
import {BufferAttribute,Matrix4} from '../lib/three.module.min.js'

const horizon=.080, origin=.405, width=2.25, up=.85, down=1.36
function outside(x,y,z){
 const d=origin-z,h=y-horizon
 return (x< -width*d?1:0)|(x>width*d?2:0)|(h>up*d?4:0)|(h< -down*d?8:0)
}

// Classify once per fitted kit, in local metres. Cull a triangle only
// if all three corners are outside the SAME plane. Do not reorder any
// vertex, mutate the shared pack, add draws or change the cabin shader.
export function prepareSeatTrim(mesh){
 const g=mesh.geometry,src=g.index.array
 const p=g.attributes.position,s=mesh.material.uniforms.sc.value
 const mask=new Uint8Array(p.count)
 for(let i=0;i<mask.length;i++)mask[i]=outside(p.getX(i)*s,p.getY(i)*s,p.getZ(i)*s)
 const indices=new src.constructor(src.length)
 let front=0,back=src.length
 for(let i=0;i<src.length;i+=3){
  const a=src[i],b=src[i+1],c=src[i+2]
  const skip=mask[a]&mask[b]&mask[c]
  const k=skip?(back-=3):front
  indices[k]=a;indices[k+1]=b;indices[k+2]=c
  if(!skip)front+=3
 }
 g.setIndex(new BufferAttribute(indices,1))
 g.userData.forward=front
}

const inverse=new Matrix4()
// A perspective frustum is inside this convex cone when its origin
// and all four infinite rays are inside. Checking the actual seat
// projection also covers aspect changes, roll, road bank and head lean.
export function forwardSeat(cam,frame){
 if(!cam?.isPerspectiveCamera)return false
 const view=inverse.copy(frame).invert().multiply(cam.matrixWorld)
 const v=view.elements
 if(outside(v[12],v[13],v[14]+.008))return false
 const p=cam.projectionMatrix.elements
 for(let u=-1;u<=1;u+=2)for(let w=-1;w<=1;w+=2){
  const a=(u+p[8])/p[0],b=(w+p[9])/p[5]
  const x=v[0]*a+v[4]*b-v[8],y=v[1]*a+v[5]*b-v[9],z=v[2]*a+v[6]*b-v[10]
  if(outside(x,y+horizon,z+origin+.001))return false
 }
 return true
}

// Use only around the main colour pass. Never affect a hidden kit
// sharing the vertex data, or strand a range after a lost context.
export function seatTrim(cab,cam){
 const p=cab.p
 const g=(p.race?.visible?p.race:p.soft)?.geometry
 if(!g?.userData.forward||g.drawRange.count!==Infinity||g.drawRange.start!==0)return
 if(!forwardSeat(cam,cab.U.uCab.value))return
 g.setDrawRange(0,g.userData.forward)
 return g
}
