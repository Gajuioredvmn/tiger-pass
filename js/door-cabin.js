// The parked view borrows the selected cockpit kit, including its display
// shaders. The exterior still supplies glass, posts, roof, hood and the
// compressible driver's seat. Use the factory door hinge, not the camera.
import * as T from '../lib/three.module.min.js'
import {cabinFrame} from './seated-driver.js'
import {doorTrim} from './car-door.js'
import {cups,showDrink} from './refreshments.js'

const M=()=>new T.Matrix4()
const V=(...xyz)=>new T.Vector3(...xyz)
const move=(...xyz)=>M().makeTranslation(...xyz)
const identity=M()

function instance(src,geometry=src.geometry){
 const piece=new T.Mesh(geometry,src.material)
 piece.frustumCulled=piece.matrixAutoUpdate=piece.matrixWorldAutoUpdate=false
 piece.renderOrder=src.renderOrder
 return piece
}

// Share vertex buffers. Only the index of this temporary view is owned.
function section(geometry,indices){
 const part=new T.BufferGeometry()
 for(const [name,a] of Object.entries(geometry.attributes))part.setAttribute(name,a)
 part.setIndex(indices)
 return part
}

// Remove the low-poly dashboard, column and passenger chair where their
// full versions are shown. Retain the firewall, wheel wells and both sills.
function clearDash(d,col,panels,seat){
 const {mesh,fixed}=d.leaves[0],sc=mesh.scale.x
 const p=fixed.attributes.position.array,I=fixed.index.array,list=[]
 for(let i=0;i<I.length;i+=3){
  const a=I[i]*4,b=I[i+1]*4,c=I[i+2]*4,m=p[a+3]
  if(m===2||m===21||m===22){
   const x=Math.min(p[a],p[b],p[c])*sc,y=Math.min(p[a+1],p[b+1],p[c+1])*sc
   const z=Math.min(p[a+2],p[b+2],p[c+2])*sc
   const end=Math.max(p[a],p[b],p[c])*sc,side=Math.max(p[a+2],p[b+2],p[c+2])*sc
   if(panels&&m!==2&&x>-.66&&end<.56&&z>.67&&side<.76&&y>.34)continue
   if(seat&&m===22&&side<-.075&&z>-.66){seat.push(I[i],I[i+1],I[i+2]);continue}
   if(m===21&&x>=col.x+.158&&end<col.x+.527&&y>=col.y-.24&&z>-.72&&side<.72)continue
   if(m===2&&x>col.x+.028&&end<col.x+.247&&z>-.415&&side<.12&&y>.58)continue
   if(m!==21&&x>-.85&&end<-.08&&y>.235&&z>.07&&side<.66)continue
  }
  list.push(I[i],I[i+1],I[i+2])
 }
 return section(fixed,list)
}

// The kit contains the upholstered passenger seat. Reuse its cloth on
// the small, deformable contact surface under the driver's back and hips.
// Keep the bolsters and the seam sewn to the existing compression keys.
function upholstery(d,source,frame,col){
 const {geometry,material}=source,{position,aC,aN}=geometry.attributes
 const sc=material.uniforms.sc.value,p=V()
 const pick=V(col.x-.48,col.y-.40,.395)
 let best=.05**2,at=-1
 for(let i=0;i<position.count;i++){
  const grain=aN.array[4*i+3]
  if(grain<=0||grain>10||(aC.array[4*i+3]&15)!==14)continue
  const e=p.fromBufferAttribute(position,i).multiplyScalar(sc).applyMatrix4(frame).distanceToSquared(pick)
  if(e<best){at=i;best=e}
 }
 if(at<0)return
 const indices=[]
 function bind(){
  const {mesh,fixed}=d.leaves[0],src=fixed.attributes,scale=mesh.scale.x
  const ids=Array.from(new Set(indices)),map=new Map(ids.map((n,i)=>[n,i]))
  const g=new T.BufferGeometry(),allocate=(key,size)=>{
   const a=new T.BufferAttribute(new Float32Array(size*ids.length),size)
   g.setAttribute(key,a)
   return a
  }
  const xyz=allocate('position',4),normal=allocate('aN',4),uv=allocate('aU',2),color=allocate('aC',4)
  const us=material.uniforms.us.value,inv=frame.clone().invert()
  ids.forEach((n,i)=>{
   p.fromBufferAttribute(src.position,n).multiplyScalar(scale)
   // Unroll over both the backrest and seat base. The weave stays
   // anchored to the cloth as the driver loads the cushion.
   uv.setXY(i,(p.z+.36)*4/us,(p.x-p.y)*4/us)
   color.setXYZW(i,aC.getX(at),aC.getY(at),aC.getZ(at),aC.getW(at))
  })
  g.setIndex(indices.map(n=>map.get(n)))
  let version=-1
  function update(){
   if(version===src.position.version)return
   version=src.position.version
   for(let i=0;i<ids.length;i++){
    const n=ids[i]
    p.fromBufferAttribute(src.position,n).multiplyScalar(scale).applyMatrix4(inv)
    xyz.setXYZW(i,p.x/sc,p.y/sc,p.z/sc,184)
    p.fromBufferAttribute(src.aN,n).transformDirection(inv)
    normal.setXYZW(i,p.x,p.y,p.z,aN.getW(at))
   }
   xyz.needsUpdate=normal.needsUpdate=true
  }
  update()
  return {geometry:g,update}
 }
 return {indices,bind}
}

// Behind the fitted panel keep the jamb, latch and rubber seal. The
// existing armrest and window ledge would cover the switches and pull.
function doorParts(d){
 const {front:f,rear:r,top:t,bottom:b,width:w}=d.spec
 const {leaf}=d.leaves[0],p=leaf.geometry.attributes.position,I=leaf.geometry.index.array
 const list=[]
 for(let j=0;j<I.length;j+=3){
  const m=p.getW(I[j])
  if(m!==21&&m!==22)list.push(I[j],I[j+1],I[j+2])
 }
 const arm=section(leaf.geometry,list)
 const x=(f+r)/2,h=t-b,thick=w-.767
 const edge=doorTrim([
  [x,b+h*.485,-w+.011+thick*.5,f-r-.024,h*.943,thick,21],
  [x,t-.034,-.756,f-r-.03,.044,.069,2],
  [r+.018,b+h*.45,-w+.067,.024,h*.85,.107,2],
  [r+.005,b+h*.526,-w+.068,.006,.071,.043,9],
  [r+.003,b+h*.526,-w+.068,.014,.03,.028,2]
 ],leaf.material)
 return {arm,edge:edge.geometry}
}

// Coordinates of the trim and accessories in the uncompressed kit. The
// first-person kit has its own side mirrors and A pillars: leave these
// with that view, so no second set can stick out through the body.
// Locate assembly boundaries in the kit itself. A half-panel picked
// triangle by triangle can leave fragments of a pillar floating in the
// doorway. Split at whole parts before applying the hinge transform.
function select(src,frame,col,cup,b,panels){
 const geo=src.geometry,sc=src.material.uniforms.sc.value
 const attr=geo.attributes.position,v=V()
 let first=-1,middle=-1,end=attr.count
 for(let i=0;i<attr.count;i++){
  v.fromBufferAttribute(attr,i).multiplyScalar(sc).applyMatrix4(frame)
  const x=v.x-col.x,y=v.y-col.y,z=v.z
  if(panels){
   if(first<0&&z<-.924)first=i
   if(first>=0&&middle<0&&z>.60)middle=i
   if(middle>=0&&z<.607){end=i;break}
  }else if(i>=cup[1]){
   if(first<0&&z<-.912&&x>.67&&y>.052)first=i
   if(first>=0&&Math.abs(z)<.17&&y>.37&&y<.475&&x>.024&&x<.14){
    if(middle<0)middle=i
    end=i+1
   }
   if(middle>=0&&y<.35&&end<i){end=i;break}
  }
 }
 if(first<0||middle<=first||end<=middle)return null
 const groups=[[],[],[],[]],I=(b?.original||geo.index).array
 for(let j=0;j<I.length;j+=3){
  const i=I[j]
  let n=0
  if(panels){
   if(i<first||i>=middle)groups[3].push(i,I[j+1],I[j+2])
   if(i>=first&&i<middle)n=1
   else if(i>=middle&&i<end)n=2
   else if(attr.getX(i)*sc<.42)continue
  }else if(i>=first&&i<middle)continue
  else if(i>=middle&&i<end)n=2
  else if(i>=cup[0]&&i<(b?.holderEnd??cup[1])||b?.id==='shihu'&&i>=50682&&i<51441)n=1
  else if(i>=end){
   v.fromBufferAttribute(attr,i).multiplyScalar(sc).applyMatrix4(frame)
   if(v.y<col.y-.55&&Math.abs(v.z)>.215||v.x>col.x+.437||v.x<col.x-.988)continue
  }
  groups[n].push(i,I[j+1],I[j+2])
 }
 return groups.map(ids=>ids.length?section(geo,ids):null)
}
function fit(x,y,z,sx,sy,sz,tx,ty,tz){
 return move(tx,ty,tz).multiply(M().makeScale(sx,sy,sz)).multiply(move(-x,-y,-z))
}

export class DoorCabin{
 constructor(door,cab){
  this.door=door
  this.cab=cab
  const cv=door.cv,p=cab.p,b=cab.beverage
  this.kit=cab.kit
  this.group=new T.Group()
  this.group.visible=false
  cv.body.add(this.group)
  const col=cv.parts.steer.position,d=door.spec
  const frame=this.frame=cabinFrame(cv,cab)
  this.inv=frame.clone().invert()
  this.world=M()
  this.meshes=new Map()
  this.owned=[]
  const add=(name,src,fit=identity,at=identity,g=src.geometry)=>{
   if(!g)return
   const piece=instance(src,g)
   piece.name=name
   this.group.add(piece)
   if(g!==src.geometry)this.owned.push(g)
   this.meshes.set(name,{piece,src,fit,at})
  }
  const [dash,cup,mirrorCase]=select(p.shell,frame,col,cups[cv.id],b,false)??[]
  if(!dash)return
  this.ready=true
  // The forward-view drawing is wider than the steel body. Seat the
  // dash between the posts. Keep the grip and the round cup unscaled.
  const trim=fit(0,col.y,-.09,1,.973,.845,0,col.y,-.013)
  const base=b?b.base.clone().applyMatrix4(frame):V(0,col.y,-.805)
  const drink=move(...base.clone().applyMatrix4(trim).sub(base).toArray())
  add('dash',p.shell,trim,identity,dash)
  if(p.dashMat)add('dash mat',p.dashMat,trim)
  add('cup',p.shell,drink,identity,cup)
  if(b?.top)add('lid',b.top,drink,b.parked)
  if(b?.rack)add('rack',b.rack,drink,b.parked)
  if(cab.live?.m){
   const src=cab.live.m
   add('dials',src,trim)
   const u={...src.material.uniforms,uCab:{value:M()}}
   const {vertexShader,fragmentShader,glslVersion,side,depthWrite,transparent}=src.material
   this.live=new T.RawShaderMaterial({vertexShader,fragmentShader,glslVersion,side,
     depthWrite,transparent,uniforms:u})
   this.meshes.get('dials').piece.material=this.live
  }
  if(p.aux&&cab.kit.h.parts.aux)add('aux',p.aux,trim)
  const fig=cab.kit.h.sty.fig
  if(fig&&p.fig)add('figurine',p.fig,trim,move(...fig))
  const mirror=move(0,cv.geo.cab[2]-col.y-.531,0)
  add('case',p.shell,mirror,identity,mirrorCase)
  add('mirror',p.mir,mirror)
  add('charm',p.charm,mirror,move(...cab.h.mc))
  const {WC,LP,WT}=cab.h
  this.column=move(WC[0],WC[1]+.044,WC[2]).multiply(M().makeRotationX(WT*Math.PI/180))
  const centre=this.wheel=M()
  add('wheel',p.wheel,identity,centre)
  add('horn',p.horn,identity,centre)
  add('lever',p.lever,identity,move(...LP))
  const h=d.top-d.bottom,length=d.front-d.rear
  const doorFit=(z,side)=>fit(col.x-.1775,col.y-.2855,z,
    (length-.041)/1.497,(h-.033)/.845,.84,(d.front+d.rear)*.5,(d.top+d.bottom)*.5+.009,side*.728)
  const passenger=d.sign<0,rightFit=doorFit(.682,1)
  this.driverFit=doorFit(-.862,-1)
  this.hinge=move(-d.pivot.x,0,-d.pivot.z).multiply(passenger?rightFit:this.driverFit)
  this.panel=M()
  const alt=p.race?.visible?'race':'soft'
  const cushion=p[alt]
  if(cushion){
   const [chair,left,right,rest]=select(cushion,frame,col,null,null,true)??[]
   if(rest){this.rest=rest;this.owned.push(rest)}
   add('door',cushion,passenger?this.driverFit:this.panel,identity,left)
   add('passenger door',cushion,passenger?this.panel:rightFit,identity,right)
   add('chair',cushion,fit(0,col.y,.394,1,.926,1,0,col.y,.36),identity,chair)
  }
  if(this.meshes.has(passenger?'passenger door':'door')){
   this.parts=doorParts(door)
   this.owned.push(this.parts.arm,this.parts.edge)
  }
  const fabric=cushion&&upholstery(door,cushion,frame,col)
  this.interior=clearDash(door,col,!!this.parts,fabric?.indices)
  this.owned.push(this.interior)
  if(fabric?.indices.length){
   this.fabric=fabric.bind()
   add('driver seat',cushion,identity,identity,this.fabric.geometry)
  }
 }
 swing(w){
  this.panel.multiplyMatrices(this.door.group.matrix,this.hinge)
  if(w?.panelTravel&&this.door.spec.sign>=0)this.panel.elements[14]-=w.panelTravel
 }
 // The driver is still touching the hinged door as the lens settles
 // into the cockpit. Keep the same panel and register it to the driving
 // kit only when the latch has closed and the fingers are lifting away.
 carry(w){
  const panel=this.meshes.get('door')
  if(!this.ready||!panel||!this.rest||!panel.src.visible||w.panelMix>=1)return
  const {piece,src}=panel
  this.cab.g.add(piece)
  this.saved=src.geometry
  src.geometry=this.rest
  this.swing(w)
  piece.matrixWorld.multiplyMatrices(this.inv,this.panel).multiply(this.frame)
  const a=piece.matrixWorld.elements,b=identity.elements
  for(let j=0;j<16;j++)a[j]+=(b[j]-a[j])*w.panelMix
  return this
 }
 putBack(){
  if(!this.saved)return
  const {src,piece}=this.meshes.get('door')
  src.geometry=this.saved
  this.saved=null
  this.group.add(piece)
 }
 show(rig,car,time){
  const {door,cab}=this,cv=door.cv,u=cab.U,parts=cv.parts
  cab.place(this.world.multiplyMatrices(cv.body.matrixWorld,this.frame))
  // The first-person hand follows the outgoing skeleton while the lens
  // is still outside. Each arm has one visible mesh on both sides of
  // the door. No second scene pass or alpha blend between grips.
  const w=cv.boarder,seated=w?.inSeat
  if(w?.borrowArms&&!seated){
   cab.pose({steer:0,dt:w.handStep,a:0,b:0,reach:0,ax:0,ay:0,
    car:car||cv,habit:cv.id,roam:true,beforeStart:true,boarding:w})
   w.figure.U.armCut.value=w.leftArm?2:1
   const p=cab.p,arms=this.borrow??=new Map()
   for(const src of [p.slR,p.handR,w.leftArm&&p.slL,w.leftArm&&p.handL,w.leftArm&&cab.watch]){
    if(!src?.visible)continue
    let mesh=arms.get(src)
    if(!mesh){
     mesh=instance(src)
     this.group.add(mesh)
     arms.set(src,mesh)
    }
    mesh.geometry=src.geometry
    mesh.matrixWorld.copy(src.matrix)
    mesh.visible=true
   }
  }
  if(!seated){
   u.uWindow.value=0
   u.uMir.value=null
   cab.p.mir.material.uniforms.uHasDriver.value=0
   u.uEnv.value=rig.cube.texture;u.uMip.value=rig.mips
   u.uTrk.value.copy(cv.u.uTrk.value)
   u.uTrk2.value.copy(cv.u.uTrk2.value)
   u.uK.value.set(1,1,u.uNight.value*.9,0)
   showDrink(cab,null)
   if(car)cab.live.step(car,time,u.uNight.value)
  }
  // The column in the parked car turns about its tilted forward axis.
  // In the cockpit that same axis points down -Z.
  const q=parts.steer.quaternion
  const angle=seated?cab.st:2*Math.atan2(q.x/Math.cos(22*Math.PI/180),q.w)
  this.wheel.makeRotationZ(-angle).premultiply(this.column)
  this.swing(w)
  this.fabric?.update()
  const settled=cv.boarder?.settleView||0
  for(const {piece,src,fit,at} of this.meshes.values()){
   piece.visible=src.visible
   piece.matrixWorld.multiplyMatrices(this.inv,fit).multiply(this.frame).multiply(at)
   if(settled&&fit!==this.panel){
    const e=piece.matrixWorld.elements
    for(let j=0;j<16;j++)e[j]+=(at.elements[j]-e[j])*settled
   }
  }
  if(this.live)this.live.uniforms.uCab.value.multiplyMatrices(this.world,this.meshes.get('dials').piece.matrixWorld)
  const {steer,shift}=parts
  this.steer=steer.visible;this.shift=shift.visible
  steer.visible=shift.visible=false
  door.leaves[0].mesh.geometry=this.interior
  if(this.parts){
   this.back=door.back.geometry;this.leaf=door.leaves[0].leaf.geometry
   door.leaves[0].leaf.geometry=this.parts.arm;door.back.geometry=this.parts.edge
  }
  // For the few frames in the doorway the exterior glass and inner
  // steel are still present behind the trim. They share its travel.
  if(w?.panelTravel&&door.spec.sign>0){
   this.holdAngle=w.angle
   door.set(w.angle,w.panelTravel)
  }
  this.group.visible=true
 }
 hide(){
  if(!this.group.visible)return
  if(this.borrow){
   if(this.door.cv.boarder)this.door.cv.boarder.figure.U.armCut.value=0
   for(const mesh of this.borrow.values())mesh.visible=false
  }
  const d=this.door,p=d.cv.parts
  if(this.holdAngle!=null){d.set(this.holdAngle);this.holdAngle=null}
  p.steer.visible=this.steer;p.shift.visible=this.shift
  d.leaves[0].mesh.geometry=d.leaves[0].fixed
  if(this.parts){
   d.back.geometry=this.back;d.leaves[0].leaf.geometry=this.leaf
  }
  this.group.visible=false
 }
 dispose(){
  this.putBack()
  this.hide()
  this.live?.dispose()
  this.group.removeFromParent()
  for(const g of this.owned){
   if(g!==this.parts?.edge&&g!==this.fabric?.geometry)g.attributes={}
   g.dispose()
  }
 }
}
