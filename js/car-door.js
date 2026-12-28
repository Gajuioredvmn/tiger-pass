// The original, parked cars have a single welded bodyshell. Separate only
// the driver's door while boarding. The race mesh is never edited in place.
import * as T from '../lib/three.module.min.js'
const V=(...a)=>new T.Vector3(...a)

// x along car, y up, -z driver side. Rear seam, hinge, sill, glass base,
// outer skin, centre of handle. The four-door's B pillar is further forward.
const seams={
 tsubame:[-.512,.545,.233,.892,.816,-.385,.757,.813],
 kitsune:[-.544,.590,.213,.884,.844,-.407,.752,.842],
 okami:[-.519,.599,.233,.968,.853,-.400,.828,.850],
 shihu:[-.515,.689,.230,.936,.824,-.388,.800,.824],
 mikado:[-.547,.599,.209,.866,.837,-.406,.760,.830],
 rusa:[-.332,.659,.236,.966,.840,-.225,.840,.831]
}
export function doorSpec(id,passenger=false){
 const [rear,front,bottom,top,width,x,y,z]=seams[id]
 const sign=passenger?-1:1
 return {rear,front,bottom,top,width,sign,pivot:V(front,0,sign*(-width+.045)),handle:V(x,y,-sign*z)}
}

// Keep the window, seal, mirror housing and mouldings whole. Their bevels
// share positions but not normals, so weld by position only for labelling.
function fittings(p,ix,scale,d){
 const side=d.sign||1
 const remap=new Map(),root=[],node=new Int32Array(p.length/4).fill(-1)
 const find=i=>{
  while(root[i]!==i){root[i]=root[root[i]];i=root[i]}
  return i
 }
 for(let i=0;i<node.length;i++){
  const j=i*4,m=p[j+3]
  if((m!==2&&m!==4&&m!==26&&m!==27)||side*p[j+2]*scale>-.42)continue
  const key=[p[j],p[j+1],p[j+2],m].join(',')
  if(!remap.has(key)){remap.set(key,root.length);root.push(root.length)}
  node[i]=remap.get(key)
 }
 for(let i=0;i<ix.length;i+=3){
  const a=node[ix[i]],b=node[ix[i+1]],c=node[ix[i+2]]
  if(a<0||b<0||c<0)continue
  root[find(b)]=root[find(c)]=find(a)
 }
 const boxes=[]
 for(let i=0;i<node.length;i++){
  if(node[i]===-1)continue
  const j=i*4,key=find(node[i])
  const b=boxes[key]??=new T.Box3()
  b.expandByPoint(V(p[j],p[j+1],side*p[j+2]).multiplyScalar(scale))
 }
 const moving=boxes.map(({min:l,max:h})=>
   l.x>=d.rear-.008&&h.x<=d.front+.04&&l.y>d.bottom+.02&&
   (h.z<-.657||l.z<-.708&&h.y>d.top+.02))
 return i=>node[i]!==-1&&!!moving[find(node[i])]
}

export function cutDoor(source,scale,d){
 const attrs=Object.entries(source.attributes)
 const p=source.attributes.position.array,ix=source.index.array
 const withDoor=fittings(p,ix,scale,d)
 const data=attrs.map(([,v])=>Array.from(v.array))
 const fixed=[],door=[]
 // Preserve packed normals, material codes and UVs across the cut.
 const split=(i,j,t)=>{
  const n=data[0].length/attrs[0][1].itemSize
  attrs.forEach(([,v],a)=>{
   const dst=data[a],k=v.itemSize
   for(let c=0;c<k;c++){
    const from=dst[i*k+c],to=dst[j*k+c]
    dst.push(from+(to-from)*t)
   }
  })
  return n
 }
 const emit=(list,poly)=>{
  for(let j=2;j<poly.length;j++)list.push(poly[0],poly[j-1],poly[j])
 }
 // Clip only the paint, the seam, and the inner door card. Crossing
 // polygons get matching intersection vertices on both sides.
 // Reflect just the cutting plane. Keep the original door's paint,
 // UVs, glass, triangle winding and all asymmetric details intact.
 const side=d.sign||1
 const planes=[[2,-.664*side,-side],[0,d.rear,1],[0,d.front,-1],[1,d.bottom,1],[1,d.top+.002,-1]]
 const coord=data[attrs.findIndex(([name])=>name==='position')]
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i],b=ix[i+1],c=ix[i+2],m=p[a*4+3]
  if(m!==0&&m!==3&&m!==21&&m!==22){
   const target=withDoor(a)&&withDoor(b)&&withDoor(c)?door:fixed
   target.push(a,b,c);continue
  }
  if((m===21||m===22)&&Math.max(side*p[a*4+2],side*p[b*4+2],side*p[c*4+2])*scale>-.65){
   fixed.push(a,b,c);continue
  }
  let poly=[a,b,c]
  for(const [k,limit,sign] of planes){
   const dist=n=>(coord[n*4+k]*scale-limit)*sign
   if(poly.every(n=>dist(n)>=0))continue
   if(poly.every(n=>dist(n)<=0)){emit(fixed,poly);poly=[];break}
   const keep=[],out=[]
   let u=poly.at(-1),du=dist(u)
   for(const v of poly){
    const dv=dist(v)
    if(du*dv<0){
     const j=split(u,v,du/(du-dv))
     keep.push(j);out.push(j)
    }
    if(dv>=0)keep.push(v)
    if(dv<=0)out.push(v)
    u=v;du=dv
   }
   emit(fixed,out)
   poly=keep
  }
  emit(door,poly)
 }
 const a=new T.BufferGeometry(),b=new T.BufferGeometry()
 attrs.forEach(([key,v],i)=>{
  const arr=v.array.constructor.from(data[i],Math.round)
  const attr=new T.BufferAttribute(arr,v.itemSize,v.normalized)
  a.setAttribute(key,attr);b.setAttribute(key,attr)
 })
 a.setIndex(fixed);b.setIndex(door)
 return {fixed:a,moving:b}
}


// Return the latch at any fraction of the opening arc, in vehicle space.
// The approach and hand target use the same contact point as the hinge.
export function onDoor(d,point,angle){
 return point.clone().sub(d.pivot).applyAxisAngle(V(0,1,0),-angle*(d.sign||1)).add(d.pivot)
}

function leafMaterial(mat,uObj){
 const m=new T.RawShaderMaterial({
  glslVersion:T.GLSL3,uniforms:{...mat.uniforms,uObj},side:T.DoubleSide,
  vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader,
  transparent:mat.transparent,depthWrite:mat.depthWrite
 })
 for(const key of ['blending','blendSrc','blendDst','blendSrcAlpha','blendDstAlpha'])m[key]=mat[key]
 return m
}

// Dark returns behind the exposed skin. These pieces exist only while
// walking up to the car. Interior cockpit assets stay independent.
export function doorTrim(boxes,material){
 const p=[],n=[],i=[]
 for(const [x,y,z,w,h,t,m] of boxes){
  const a=new T.BoxGeometry(w,h,t),k=p.length/4
  const {position:l,normal:v}=a.attributes
  for(let j=0;j<l.count;j++){
   p.push(x+l.getX(j),y+l.getY(j),z+l.getZ(j),m)
   n.push(v.getX(j),v.getY(j),v.getZ(j),.72)
  }
  for(const j of a.index.array)i.push(k+j)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,4))
 g.setAttribute('aN',new T.Float32BufferAttribute(n,4))
 g.setIndex(i)
 return new T.Mesh(g,material)
}

export class DriverDoor{
 constructor(cv,passenger=false){
  this.cv=cv
  this.wasBoarding=!!cv.boarding
  const d=this.spec=doorSpec(cv.id,passenger)
  const group=this.group=new T.Group(),uObj=this.uObj={value:new T.Matrix4()}
  group.position.copy(d.pivot)
  const leaves=this.leaves=[]
  for(const mesh of [cv.meshL[0],cv.glassL[0]]){
   const original=mesh.geometry
   const {moving,fixed}=cutDoor(original,mesh.scale.x,d)
   const leaf=new T.Mesh(moving,leafMaterial(mesh.material,uObj))
   leaf.scale.copy(mesh.scale)
   leaf.position.copy(d.pivot).negate()
   leaf.frustumCulled=false
   leaf.renderOrder=mesh.renderOrder
   leaf.layers.mask=mesh.layers.mask
   group.add(leaf)
   leaves.push({mesh,original,leaf,fixed})
  }
  const {front:f,rear:r,top:t,bottom:b,width:w}=d
  const x=(f+r)/2,h=t-b
  const back=this.back=doorTrim([
   [x,b+h*.41,-w+.096,f-r-.019,h*.805,.068,21],
   [x,t-.089,-.73,f-r-.024,.144,.048,2],
   [r+.022,b+h*.425,-w+.081,.020,h*.82,.098,2],
   [r+.010,b+h*.525,-w+.075,.006,.071,.043,9],
   [r+.009,b+h*.525,-w+.075,.015,.030,.028,2]
  ],leaves[0].leaf.material)
  if(passenger)back.scale.z=-1
  back.position.copy(d.pivot).negate()
  group.add(back)
  const sill=this.sill=doorTrim([
   [x,b-.018,-.740,f-r+.012,.058,.107,21],
   [x,b+.007,-.738,f-r-.015,.014,.069,9],
   [r-.021,b+h*.45,-w+.086,.046,h*.90,.123,21],
   [f+.020,b+h*.45,-w+.086,.046,h*.90,.123,21]
  ],cv.mat.solid)
  if(passenger)sill.scale.z=-1
  for(const e of leaves)e.mesh.geometry=e.fixed
  cv.body.add(group,sill)
  this.driver=cv.parts.driver
  this.occupied=this.driver.visible
  this.driver.visible=false
  cv.boarding=true
  cv.u.uWindow.value=0
  this.set(0)
 }
 set(angle,travel=0){
  this.group.position.z=this.spec.pivot.z-travel
  this.group.rotation.y=-angle*this.spec.sign
  this.group.updateWorldMatrix(true,true)
  this.uObj.value.makeTranslation(...this.spec.pivot.toArray())
    .multiply(this.group.matrixWorld.clone().invert())
  this.sill.visible=this.back.visible=angle>.008
 }
 dispose(){
  for(const {mesh,original,fixed,leaf} of this.leaves){
   mesh.geometry=original
   leaf.geometry.dispose();leaf.material.dispose();fixed.dispose()
  }
  this.sill.geometry.dispose()
  this.back.geometry.dispose()
  this.group.removeFromParent()
  this.sill.removeFromParent()
  this.driver.visible=this.occupied
  this.cv.boarding=this.wasBoarding
 }
}
