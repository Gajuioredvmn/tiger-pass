import * as T from '../lib/three.module.min.js'

// Both rear cameras see layer 3. The reflected meshes borrow the paint,
// lights, transforms, indices and coarsest vertex buffers from the street.
// Only their short lists of visible instances belong to the mirror.
const CAP=7

function subset(source,capacity){
 const g=new T.InstancedBufferGeometry(),src=source.geometry
 // Light and shadow positions are screen quads (xy). Their source
 // sphere avoids a 3D scan of a two-component vertex attribute.
 g.boundingSphere=src.boundingSphere
 g.setIndex(src.index)
 for(const k in src.attributes){
  const b=src.attributes[k]
  const a=b.isInstancedBufferAttribute?
   new T.InstancedBufferAttribute(new Float32Array(b.itemSize*capacity),b.itemSize).setUsage(T.DynamicDrawUsage):b
  g.setAttribute(k,a)
 }
 g.instanceCount=0
 const mesh=new T.Mesh(g,source.material)
 mesh.layers.set(3)
 mesh.matrixAutoUpdate=false
 mesh.matrix.copy(source.matrix)
 // Scene graph updates are disabled. Keep the scale that decodes
 // each compressed mesh, including when it is visible here first.
 mesh.matrixWorld.copy(source.matrixWorld)
 mesh.matrixWorldAutoUpdate=false
 mesh.renderOrder=source.renderOrder
 mesh.frustumCulled=false
 mesh.visible=false
 return mesh
}

function commit(m){
 const n=m.geometry.instanceCount
 m.visible=n>0
 if(!n)return
 const attrs=m.geometry.attributes
 for(const k in attrs){
  const a=attrs[k]
  if(!a.isInstancedBufferAttribute)continue
  a.clearUpdateRanges()
  a.addUpdateRange(0,n*a.itemSize)
  a.needsUpdate=true
 }
}

// Copy only instances for the chosen rows. In particular each wheel
// retains this frame's spring offset and each light its actual lens.
function append(source,target,mask){
 const src=source.geometry,geo=target.geometry
 const attrs=src.attributes,idx=attrs.aI.array
 // Visible rows are in the prefix. Off-screen wheels are written in
 // reverse order at the other end so they cost no main-camera upload.
 const end=src.instanceCount,extra=source.rearCount||0
 for(let n=0;n<end+extra;n++){
  const i=n<end?n:idx.length-1-(n-end)
  if(!mask[idx[i]])continue
  const j=geo.instanceCount++
  for(const k in attrs){
   const a=attrs[k]
   if(!a.isInstancedBufferAttribute)continue
   const b=geo.attributes[k].array,s=a.itemSize
   for(let z=0;z<s;z++)b[j*s+z]=a.array[i*s+z]
  }
 }
}

export class TrafficMirror{
 constructor(tv,rows){
  this.tv=tv
  this.mask=new Uint8Array(rows)
  this.group=new T.Group()
  this.group.layers.set(3)
  this.group.visible=false
  this.kinds={}
  this.effects=[]
  const add=(src,n)=>{
   const m=subset(src,n)
   this.group.add(m)
   return m
  }
  for(const id in tv.parts){
   const p=tv.parts[id]
   this.kinds[id]={body:add(p.body[2],CAP),tyres:p.wheel.map(a=>add(a[2],CAP*6))}
  }
  for(const src of [tv.sh,tv.pool,tv.glow])this.effects.push([src,add(src,CAP*(src===tv.glow?10:1))])
  tv.g.add(this.group)
 }
 prepare(cam){
  const {O,parts,v}=this.tv,mask=this.mask
  mask.fill(0)
  for(const m of this.group.children)m.geometry.instanceCount=0
  const low=v.qn==='low',limit=low?4:CAP,range=low?86:136
  const P=cam.projectionMatrix.elements,V=cam.matrixWorldInverse.elements
  const eye=cam.position
  let count=0
  // The main list is already distance-sorted. Use the rear camera's
  // own depth, field of view and road pitch. Prefer moving vehicles.
  for(let parked=0;parked<2&&count<limit;parked++){
   for(let i=0;i<O.length&&count<limit;i++){
    const b=O[i],K=b.K
    if(b.gone||!!b.parked!==!!parked)continue
    const x=b.x-eye.x,y=b.y+K.H*.5-eye.y,z=b.z-eye.z
    const depth=-(V[2]*x+V[6]*y+V[10]*z)
    if(depth<.2||depth>range)continue
    const width=Math.abs(V[0]*x+V[4]*y+V[8]*z)
    if(width>depth/P[0]+.5*(K.L+K.W))continue
    const height=Math.abs(V[1]*x+V[5]*y+V[9]*z)
    if(height>depth/P[5]+.5*K.H+.15*K.L)continue
    const geo=this.kinds[b.kind].body.geometry
    geo.attributes.aI.array[geo.instanceCount++]=i
    mask[i]=1
    count++
   }
  }
  if(count){
   for(const id in this.kinds){
    const m=this.kinds[id]
    if(!m.body.geometry.instanceCount)continue
    const wheels=parts[id].wheel
    for(let wi=0;wi<wheels.length;wi++){
     for(const batch of wheels[wi])append(batch,m.tyres[wi],mask)
    }
   }
   for(const [s,d] of this.effects)append(s,d,mask)
  }
  for(const m of this.group.children)commit(m)
  this.group.visible=count>0
  return count
 }
}
