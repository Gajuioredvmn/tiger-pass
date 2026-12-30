// A town block or hillside is one indexed mesh, often extending far behind
// the camera. Trim only contiguous runs at its two ends. Interior gaps stay
// in the draw so there is no extra batch, upload, or change of blend order.
import {Box3,Frustum,Matrix4,Sphere} from '../lib/three.module.min.js'

const batch=128*3,buildBudget=24000*3
const pad=.35  // room for compressed coordinates and the GPU's float transforms

// All packs supplied by View.cull use diagonal object transforms. Road
// sections also use the last row to store chainage, so transform XYZ only.
function extend(spans,mesh,limit){
 const {index,attributes}=mesh.geometry
 const I=index.array,P=attributes.position.array,M=mesh.matrixWorld.elements
 const bounds=spans.bounds
 const start=spans.ready
 const end=Math.min(I.length,start+limit-limit%batch)
 for(let n=start;n<end;n+=batch){
  const last=Math.min(n+batch,I.length)
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
  for(let j=n;j<last;j++){
   const p=4*I[j],x=P[p],y=P[p+1],z=P[p+2]
   if(x<x0)x0=x
   if(y<y0)y0=y
   if(z<z0)z0=z
   if(x>x1)x1=x
   if(y>y1)y1=y
   if(z>z1)z1=z
  }
  const i=n/batch*6
  bounds[i]=x0*M[0]+M[12]-pad
  bounds[i+1]=y0*M[5]+M[13]-pad
  bounds[i+2]=z0*M[10]+M[14]-pad
  bounds[i+3]=x1*M[0]+M[12]+pad
  bounds[i+4]=y1*M[5]+M[13]+pad
  bounds[i+5]=z1*M[10]+M[14]+pad
 }
 spans.ready=end
 return end-start
}
function intersects(clip,box,bounds,i,p,limit){
 box.min.fromArray(bounds,i)
 box.max.fromArray(bounds,i+3)
 return clip.intersectsBox(box)&&(!(limit>0)||box.distanceToPoint(p)<=limit+pad)
}

export class StaticSpans{
 constructor(){
  this.clip=new Frustum()
  this.vp=new Matrix4()
  this.sphere=new Sphere()
  this.box=new Box3()
  this.cache=new WeakMap()
  this.touched=[]
  this.original=[]
  this.hidden=[]
 }
 begin(chunks,camera){
  if(!chunks)return
  const {box,sphere,cache,touched}=this,p=camera.position
  const clip=this.clip.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  // Bound the extra work when the camera jumps to a completely new area.
  // An incomplete bounds table always draws in full.
  let budget=buildBudget
  for(let j=0;j<chunks.length;j++){
   const group=chunks[j],m=group[0]
   if(!m.visible)continue
   const g=m.geometry,length=g.index?.count
   // The town LOD keeps a prefix of the index buffer. Cache the complete
   // buffer once, then intersect the camera cut with this frame's prefix.
   const previous=g.drawRange.count,count=Math.min(length,previous)
   if(!(count>=batch*3)||g.drawRange.start!==0)continue
   const u=m.userData
   if((!u.k&&!u.sc)||g.attributes.position.itemSize!==4)continue
   const o=group[1]
   sphere.center.fromArray(o)
   sphere.radius=group[2]+pad
   if(!clip.intersectsSphere(sphere))continue // renderer already skips it
   const ranges=m.material.uniforms.uRange?.value
   const limit=u.k==='terrain'?0:u.k==='road'?ranges?.z:u.k==='strip'?ranges?.w:ranges?.x
   if(!limit||sphere.center.distanceTo(p)+sphere.radius<limit){
    let k=0
    while(k<6&&clip.planes[k].distanceToPoint(sphere.center)>sphere.radius)k++
    if(k===6)continue
   }
   let spans=cache.get(g)
   // The same geometry can swap indices as a lookout changes from
   // race traffic to the parked cars one can approach on foot.
   if(spans&&spans.index!==g.index)spans=null
   if(!spans||spans.ready<length){
    if(budget<batch)continue
    if(!spans){
     spans={index:g.index,bounds:new Float32Array(Math.ceil(length/batch)*6),ready:0}
     cache.set(g,spans)
    }
    budget-=extend(spans,m,budget)
    if(spans.ready<length)continue
   }
   const a=spans.bounds
   const stop=Math.ceil(count/batch)*6
   let first=0,end=stop
   while(first<end&&!intersects(clip,box,a,first,p,limit))first+=6
   while(first<end&&!intersects(clip,box,a,end-6,p,limit))end-=6
   if(!first&&end===stop)continue
   if(first===end){
    // A zero index count still enters the render list and can switch
    // programs. Skip the batch entirely, just for this camera.
    m.visible=false
    this.hidden.push(m)
    continue
   }
   const start=first/6*batch
   g.setDrawRange(start,Math.min(count,end/6*batch)-start)
   this.original.push(previous)
   touched.push(g)
  }
 }
 end(){
  for(let i=0;i<this.touched.length;i++)this.touched[i].setDrawRange(0,this.original[i])
  for(let i=0;i<this.hidden.length;i++)this.hidden[i].visible=true
  this.original.length=this.touched.length=this.hidden.length=0
 }
}
