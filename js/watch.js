// Local axes: +X points to the hand (crown), +Y to twelve o'clock,
// +Z out of the dial. All dimensions below are millimetres.
import * as T from '../lib/three.module.min.js'
import {watchOffset,watchRadius} from './hand-style.js'
const V=(...v)=>new T.Vector3(...v), TAU=2*Math.PI
const steel=0, polish=1, dial=2, enamel=3, stripe=4, lume=5, gasket=6, edge=7
const cache=new Map()
function build(style){
 const verts=[],normals=[],codes=[],parts=[],indices=[]
 let part=0
 const R=style===8?19:18, radius=watchRadius(style)*1000
 const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
 function add(g,code,centre,axis=Z,angle=0){
  g.applyQuaternion(new T.Quaternion().setFromAxisAngle(axis,angle))
  const {position:p,normal:n}=g.attributes
  const off=verts.length/3
  for(let i=0;i<p.count;i++){
   verts.push((centre[0]+p.getX(i))*.001,(centre[1]+p.getY(i))*.001,(centre[2]+p.getZ(i))*.001)
   normals.push(n.getX(i),n.getY(i),n.getZ(i));codes.push(code);parts.push(part)
  }
  for(const i of g.index.array)indices.push(off+i)
  g.dispose()
 }
 // Flat faces, with independent bevel normals along the polished edges.
 function link(w,h,d,b){
  const g=new T.BufferGeometry(),p=[],ix=[]
  for(const layer of [-1,1]){
   const z=layer*d/2
   p.push(-w/2+b,-h/2,z,w/2-b,-h/2,z,w/2,-h/2+b,z,w/2,h/2-b,z,w/2-b,h/2,z,-w/2+b,h/2,z,-w/2,h/2-b,z,-w/2,-h/2+b,z)
  }
  for(let i=0;i<8;i++){
   const j=(i+1)%8
   ix.push(i,j,i+8,j,j+8,i+8)
   if(i>0&&i<7)ix.push(0,i+1,i,8,i+8,i+9)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(ix);g.computeVertexNormals()
  return g
 }
 const box=(w,h,d,code,x,y,z,a=0)=>add(new T.BoxGeometry(w,h,d),code,[x,y,z],Z,a)
 const ring=(profile,code)=>add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),code,[0,0,radius],X,Math.PI/2)
 // Recessed back, mid-case, polished chamfers and gasket around the glass.
 ring([[0,-2],[R-3,-2],[R-1.7,-.6],[R,1],[R,5.3]],steel)
 ring([[R,5.3],[R+.42,6.1],[R+.42,7.1],[R-.72,8.3],[R-2,8.6],[R-2.6,8]],polish)
 ring([[R-2.6,8],[R-2.6,6.9],[R-3.2,6.5]],gasket)
 ring([[R-3.2,6.5],[0,6.5]],dial)
 const z=radius+6.65
 for(let i=0;i<60;i++){
  const a=TAU*i/60, r=R-(i%5?3.94:5.06)
  const tick=(w,h,t,code,dx=0)=>box(w,h,.24,code,dx*Math.cos(a)-r*Math.sin(a),r*Math.cos(a)+dx*Math.sin(a),z+t,a)
  if(i%5)tick(.26,1,0,enamel)
  else {
   tick(i?1.34:2.42,3.52,.14,polish)
   tick(.66,2.93,.32,lume,i?0:-.55)
   if(!i)tick(.66,2.93,.32,lume,.55)
  }
 }
 // Separate heights prevent coincident hands, markers and print.
 for(const [h,w,code,d] of [[8.1,1.35,polish,.67],[11,.92,polish,1.03],[13,.32,stripe,1.32]]){
  part++
  box(w,h+3,.28,code,0,h*.5-1.5,z+d)
  if(code===polish)box(w*.55,h-2,.1,lume,0,h*.55,z+d+.19)
 }
 part=0
 add(new T.CylinderGeometry(1.12,1.12,.62,18),polish,[0,0,z+1.62],X,Math.PI/2)
 add(new T.CylinderGeometry(2.62,2.62,3.3,24),steel,[R+1,0,radius+3.3],Z,-Math.PI/2)
 for(let i=0;i<12;i++){
  const a=TAU*i/12
  add(new T.BoxGeometry(2.7,.41,.33),polish,[R+1,2.63*Math.sin(a),radius+3.3+2.63*Math.cos(a)],X,-a)
 }
 for(const s of [-1,1]){
  for(const x of [-10.35,10.35])
   add(link(3.95,10,4,1.2),steel,[x,s*(R-.3),radius+.2],X,-s*.55)
  add(new T.CylinderGeometry(1,1,24.7,12),polish,[0,s*(R+2),radius-2],Z,Math.PI/2)
 }
 // A curved bracelet of staggered rows around the forearm. Extend the
 // end links up to the spring bars instead of leaving a gap at the lugs.
 const first=.82,step=(TAU-2*first)/18
 for(let i=0;i<=18;i++){
  const a=first+i*step, d=radius+1.39
  part=4+Math.sin(Math.PI*i/18)
  const width=5.65+.55*Math.abs(9-i)/9
  add(link(width*3+.63,d*step-.23,2.95,.62),steel,[0,d*Math.sin(a),d*Math.cos(a)],X,-a)
  const b=a+(i===18?0:.42*step)
  add(link(width+.18,d*step-.30,1.46,.56),polish,[0,(d+1.13)*Math.sin(b),(d+1.13)*Math.cos(b)],X,-b)
  if(i===0||i===18){
   const s=i? -1:1
   add(link(16.7,9.6,3.4,.6),steel,[0,s*(R+1),radius-4.26],X,-s*1.41)
  }
 }
 part=5
 box(17.7,15,2,edge,0,0,-radius-3.45)
 box(11,4,1,polish,0,3,-radius-4.55)
 const g=new T.BufferGeometry()
 for(const [name,v,n] of [['position',verts,3],['normal',normals,3],['finish',codes,1],['part',parts,1]])
  g.setAttribute(name,new T.Float32BufferAttribute(v,n))
 g.setIndex(indices)
 return g
}

// Both live and replay use elapsed race seconds, including the countdown.
// Angles are clockwise from twelve. Rewinding restores all three hands.
export function dialTime(t,tod,v){
 const seconds=({day:8,dusk:17,eve:18,night:22}[tod]??8)*3600+10*60+t
 v.set(-TAU*(seconds%43200)/43200,-TAU*(seconds%3600)/3600,-TAU*(seconds%60)/60)
}
export function poseWatch(cab,material,o,dt){
 const style=cab.look.style, gold=style===8
 if(style!==4&&style!==5&&!gold){
  if(cab.watch)cab.watch.visible=false
  return
 }
 if(!cache.has(style))cache.set(style,build(style))
 if(!cab.watch){
  const mesh=cab.watch=new T.Mesh(cache.get(style),material())
  mesh.name='Wristwatch.L'
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=mesh.frustumCulled=false
  mesh.renderOrder=-5;cab.g.add(mesh)
 }
 const w=cab.watch, {handL,slL}=cab.p, cup=cab.props?.cup
 // Retain the wrist roll from the incoming hand through the cup swap.
 // Use the very same elbow and wrist that bend the currently visible arm.
 const held=cup?.visible&&cup.material.uniforms.handSide.value<0
 w.visible=!!held||!handL.material.uniforms.hiddenHand.value
 if(!w.visible)return
 w.geometry=cache.get(style)
 const clock=w.material.uniforms
 dialTime(o.driveTime??0,o.tod,clock.uClock.value)
 // The case stays seated. The free links lag behind the wrist by up
 // to 1.1 mm at the clasp. The spring bars are pinned to the case.
 if(!cab.chain||cab.cutHands||dt===0)cab.chain={x:0,v:0}
 const chain=cab.chain
 const force=-.0011*Math.tanh(.11*cab.stVelocity+.041*(o.ay||0)-.018*(o.ax||0))
 for(let t=Math.min(.1,dt);t>1e-9;t-=1/120){
  const step=Math.min(t,1/120)
  chain.v+=step*(1080*(force-chain.x)-39*chain.v)
  chain.x=Math.max(-.0011,Math.min(.0011,chain.x+step*chain.v))
 }
 clock.uChain.value=chain.x
 const arm=(held?cup:slL).material.uniforms.pickupArm.value.elements
 const wrist=V().fromArray(arm),axis=wrist.clone().sub(V().fromArray(arm,3)).normalize()
 // The hand's +X points out of the back of the hand. Remove only
 // the component along the forearm, keeping the clasp on the palm side.
 const back=V().setFromMatrixColumn(handL.matrix,0)
 const across=V().crossVectors(back,axis).normalize()
 const up=V().crossVectors(axis,across)
 const mat=new T.Matrix4().makeBasis(axis,across,up).setPosition(wrist.addScaledVector(axis,-watchOffset))
 cab.set(w,mat)
}
