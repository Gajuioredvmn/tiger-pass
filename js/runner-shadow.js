import * as T from '../lib/three.module.min.js'

// The outline pass and fine details don't need to be drawn into the
// sun shadow. Weld vertices within a few cm in the bind
// pose. Keep the original weights and shader, so a swinging sleeve and
// the moving head cast the same pose as the colour pass.
function silhouette(source,cell){
 const {geometry:g,material}=source
 const {position:p,bones}=g.attributes
 const cells=new Map(),index=new Uint32Array(p.count),keep=[]
 for(let i=0;i<p.count;i++){
  const x=Math.round(p.getX(i)/cell),y=Math.round(p.getY(i)/cell),z=Math.round(p.getZ(i)/cell)
  // Don't weld the wrist to the pocket when the bind poses touch.
  const k=((bones?bones.getX(i):0)*256+x)*65536+y*256+z
  let slot=cells.get(k)
  if(slot===undefined){
   slot=keep.length
   cells.set(k,slot)
   keep.push(i)
  }
  index[i]=slot
 }
 const geo=new T.BufferGeometry(),faces=[]
 // Several strands and their ink can weld to exactly the same triangle.
 // Index by cyclic rotations only, preserving winding and all pose data.
 const src=g.index.array,seen=new Set(),n=keep.length
 for(let i=0;i<src.length;i+=3){
  const a=index[src[i]],b=index[src[i+1]],c=index[src[i+2]]
  if(a===b||b===c||c===a)continue
  const key=a<b&&a<c?(a*n+b)*n+c:b<c?(b*n+c)*n+a:(c*n+a)*n+b
  if(seen.has(key))continue
  seen.add(key)
  faces.push(a,b,c)
 }
 geo.setIndex(faces)
 for(const [key,attr] of Object.entries(g.attributes)){
  const {array,itemSize,normalized}=attr
  const data=new array.constructor(keep.length*itemSize)
  for(let i=0;i<keep.length;i++){
   const offset=keep[i]*itemSize
   for(let j=0;j<itemSize;j++)data[i*itemSize+j]=array[offset+j]
  }
  geo.setAttribute(key,new T.BufferAttribute(data,itemSize,normalized))
 }
 const mesh=new T.Mesh(geo,material)
 mesh.frustumCulled=mesh.matrixAutoUpdate=false
 mesh.onBeforeRender=source.onBeforeRender
 return mesh
}

// Reframe the parked car's existing shadow tile. While the driver is
// close, include the car as well. At distance keep the tile on the
// runner, including on a slope and when looking back towards the car.
export class RunnerShadow{
 constructor(f){
  this.g=new T.Group()
  this.skin=silhouette(f.skin,600) // 37.5 mm at 16,000 units/m
  this.head=silhouette(f.head,2400) // 24 mm at 100,000 units/m
  this.g.add(this.skin,this.head)
  this.focus=new T.Vector3()
 }
 update(w,behind){
  const {figure,body}=w,p=w.o.car
  this.skin.matrixWorld.copy(figure.skin.matrixWorld)
  this.head.matrixWorld.copy(figure.head.matrixWorld)
  const d=Math.hypot(body.x-p.x,body.y-p.y,body.z-p.z)
  const follow=.5*(T.MathUtils.smoothstep(d,1.5,4)+T.MathUtils.smoothstep(d,20,30))
  this.focus.copy(p).lerp(body,follow)
  this.half=Math.max(2.75/.52,d*(1-follow)+2.8)
  this.alone=behind||d>=26
  return this
 }
 dispose(){
  for(const m of this.g.children)m.geometry.dispose()
 }
}
