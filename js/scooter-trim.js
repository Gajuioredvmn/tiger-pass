// The lamp cutouts in the two moving scooters need different caps. This
// extends the existing compressed chassis buffers once, never per vehicle.
// Coordinates are in the local frame (+x forward, y up, z to the right).
import {roadShell,chassisCut} from './scooter-road.js'
export function scooterTrim(mesh,mats,l,round,near){
 const g=mesh.geometry,P=g.attributes.position,N=g.attributes.aN,I=g.index
 const xyz=[],ns=[],tri=chassisCut(g,mats,l)
 const point=([x,y,z],n,material,ao=122,bits=0)=>{
  const k=P.count+xyz.length/4,s=127/Math.hypot(...n)
  xyz.push(Math.round(x/l.sc),Math.round(y/l.sc),Math.round(z/l.sc),mats.indexOf(material)+bits)
  ns.push(Math.round(n[0]*s),Math.round(n[1]*s),Math.round(n[2]*s),ao)
  return k
 }
 roadShell(round,near,point,tri)
 const quad=(a,b,c,d,swap=false)=>{
  if(swap)tri.push(a,c,b,a,d,c)
  else tri.push(a,b,c,a,c,d)
 }
 const count=near?20:10
 function ring(x,y,w,h,tilt,mat){
  const ids=[]
  for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count,s=Math.sin(a),c=Math.cos(a)
   ids.push(point([x,y+s*h,c*w],[1,tilt*s,tilt*c],mat))
  }
  return ids
 }
 function join(out,inn){
  for(let i=0;i<count;i++){
   const j=(i+1)%count
   quad(out[i],inn[i],inn[j],out[j])
  }
 }
 function rim(y,out,inn,mat){
  join(ring(out[0],y,out[1],out[2],out[3],mat),ring(inn[0],y,inn[1],inn[2],inn[3],mat))
 }
 function cap(y,r,x,mat){
  const ids=ring(r[0],y,r[1],r[2],r[3],mat)
  const c=point([x,y,0],[1,0,0],mat)
  for(let i=0;i<count;i++)tri.push(ids[i],c,ids[(i+1)%count])
 }
 if(round){
  // A domed glass lens, recessed gasket and polished bezel.
  const a=[.492,.074,.074,3],b=[.518,.073,.073,1.08],c=[.527,.066,.066,.20]
  const d=[.528,.061,.061,-.31],e=[.534,.036,.036,.23]
  rim(1.035,a,b,'black')
  rim(1.035,b,c,'chrome')
  rim(1.035,c,d,'rubber')
  rim(1.035,d,e,'headr')
  cap(1.035,e,.538,'headr')
 }else{
  // The two lamp pods stay on the fixed apron below the yoke.
  for(const side of [-1,1]){
   const profile=(scale,dx,k,slope)=>{
    return [[.601,.740,.020],[.551,.800,.15],[.521,.865,.145],[.576,.820,.020]].map(([x,y,z])=>
     point([.562+(x-.562)*scale+dx,.806+(y-.806)*scale,side*(.085+(z-.085)*scale)],[1,.44+slope*(y-.8),(.36+slope*(z-.085))*side],k))
   }
   const strip4=(p,q)=>{
    for(let i=0;i<4;i++){
     const j=(i+1)%4
     quad(p[i],q[i],q[j],p[j],side<0)
    }
   }
   strip4(profile(1.19,-.026,'black',7),profile(1.13,.013,'black',6))
   strip4(profile(1.13,.013,'chromed',6),profile(1.00,.018,'chromed',1))
   const edge=profile(1,.018,'headr',6),center=point([.591,.806,.085*side],[1,.4,.32*side],'headr')
   for(let i=0;i<4;i++){
    const j=(i+1)%4
    if(side>0)tri.push(edge[i],center,edge[j])
    else tri.push(edge[i],edge[j],center)
   }
  }
 }
 // A squeezed lever still needs clearance ahead of the fingers.
 // Keep the brake pivot at the housing and sweep the outer end out.
 // Retain the pack arrays without modifying shared instanced data.
 const coords=new P.constructor(P.array.slice(),4)
 for(let i=0;i<P.count;i++){
  if(P.getY(i)*l.sc<1||P.getX(i)*l.sc<.055||N.getW(i)<0)continue
  const part=mats[P.getW(i)],side=Math.abs(P.getZ(i))*l.sc
  if(part==='steel'||part==='alloy'){
   // The older model had three levers per grip. Align the stem and
   // the thin upper and lower highlights along one swept brake blade.
   const top=part==='alloy'&&P.getY(i)*l.sc>1.05
   const u=part==='steel'?(side>.28?1:0):top?(side>.28?1:.21):(side>.28?1:0)
   const x=part==='steel'?.36+.015*u:top?(u===1?.36:.369):(u===1?.321:.324)
   const y=part==='steel'?1.055-.01*u:top?(u===1?1.058:1.066):(u===1?1.014:1.037)
   const z=part==='steel'?.210+.120*u:top?(u===1?.343:.234):(u===1?.334:.198)
   const w=part==='steel'?1:.73
   coords.setX(i,Math.round(((P.getX(i)*l.sc-x)*w+.355+.038*u)/l.sc))
   coords.setY(i,Math.round(((P.getY(i)*l.sc-y)*w+1.057-.012*u+
    (part==='steel'?0:top?.0028:-.0028))/l.sc))
   coords.setZ(i,Math.sign(P.getZ(i))*Math.round(((side-z)*w+.211+.121*u)/l.sc))
  }else if(part==='rubber'&&side>.28){
   // Terminate the rectangular core inside the round rubber sleeve.
   const z=side-.315
   coords.setX(i,Math.round((.306+.69*(P.getX(i)*l.sc-.306))/l.sc))
   coords.setY(i,Math.round((1.048+.70*(P.getY(i)*l.sc-1.041))/l.sc))
   coords.setZ(i,Math.sign(P.getZ(i))*Math.round((.315+z*.70)/l.sc))
  }
 }
 // Compact the two attributes once. No GPU memory or upload cost for
 // removed cowls, and no freed vertex can be referenced by the rider.
 const order=new I.array.constructor(tri.length+I.count-l.frame)
 order.set(tri)
 order.set(I.array.subarray(l.frame),tri.length)
 const map=new Uint16Array(P.count+xyz.length/4)
 let used=0
 for(let j=0;j<order.length;j++){
  const k=order[j]
  if(!map[k])map[k]=++used
  order[j]=map[k]-1
 }
 function pack(name,attr,added){
  const dst=new attr.array.constructor(used*4)
  for(let k=0;k<map.length;k++)if(map[k]){
   const src=k<P.count?attr.array:added,i=(k<P.count?k:k-P.count)*4,j=(map[k]-1)*4
   for(let h=0;h<4;h++)dst[j+h]=src[i+h]
  }
  g.setAttribute(name,new attr.constructor(dst,4,attr.normalized))
 }
 pack('position',coords,xyz)
 pack('aN',N,ns)
 g.setIndex(new I.constructor(order,1))
 mesh.frame=tri.length
}

// Replace just the legacy left-hand rotor. The disc on a moving scooter
// shares its spin angle and steering axis with the tyre. Bit 7 of the
// wheel material removes the front-only faces on the rear instance.
// One compact surface at load, no draw or geometry updates per bike.
export function roadRotor(g,mats,scale,near){
 const {position:p,aN:n}=g.attributes
 const i=g.index,disc=mats.indexOf('disc'),bridge=mats.indexOf('steel')
 const index=[],position=[],normals=[]
 const map=new Int32Array(p.count)
 for(let j=0;j<i.count;j+=3){
  if(p.getW(i.array[j])===disc)continue
  for(let k=j;k<j+3;k++){
   const old=i.array[k]
   if(!map[old]){
    map[old]=1+position.length/4
    for(let v=old*4;v<old*4+4;v++){
     position.push(p.array[v])
     normals.push(n.array[v])
    }
   }
   index.push(map[old]-1)
  }
 }
 const at=(a,r,z,m)=>{
  position.push(Math.round(Math.cos(a)*r/scale),Math.round(Math.sin(a)*r/scale),Math.round(z/scale),m+128)
  normals.push(0,0,127,m===disc?110:91)
  return position.length/4-1
 }
 const count=near?24:12
 const root=position.length/4
 for(let j=0;j<count;j++){
  const a=j*2*Math.PI/count
  const outer=at(a,.113,.05,disc),inner=at(a,.081,.05,disc)
  const b=root+(j+1)%count*2
  index.push(outer,b,inner,inner,b,b+1)
 }
 for(let k=0;k<5;k++){
  const a=k*2*Math.PI/5
  const b=at(a-.24,.028,.037,bridge),c=at(a+.24,.028,.037,bridge)
  const d=at(a+.084,.085,.0495,bridge),e=at(a+.29,.085,.0495,bridge)
  index.push(b,d,c,c,d,e)
 }
 g.setAttribute('position',new p.constructor(new p.array.constructor(position),4))
 g.setAttribute('aN',new n.constructor(new n.array.constructor(normals),4,true))
 g.setIndex(new i.constructor(new i.array.constructor(index),1))
}
