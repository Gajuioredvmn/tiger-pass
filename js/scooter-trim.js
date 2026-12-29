// The lamp cutouts in the two moving scooters need different caps. This
// extends the existing compressed chassis buffers once, never per vehicle.
// Coordinates are in the local frame (+x forward, y up, z to the right).
export function scooterTrim(mesh,mats,l,round,near){
 const g=mesh.geometry,P=g.attributes.position,N=g.attributes.aN,I=g.index
 const xyz=[],ns=[],tri=[]
 const point=([x,y,z],n,material,ao=122)=>{
  const k=P.count+xyz.length/4,s=127/Math.hypot(...n)
  xyz.push(Math.round(x/l.sc),Math.round(y/l.sc),Math.round(z/l.sc),mats.indexOf(material))
  ns.push(Math.round(n[0]*s),Math.round(n[1]*s),Math.round(n[2]*s),ao)
  return k
 }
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
  rim(1.005,a,b,'black')
  rim(1.005,b,c,'chrome')
  rim(1.005,c,d,'rubber')
  rim(1.005,d,e,'headr')
  cap(1.005,e,.538,'headr')
 }else{
  // Close the open handlebar fairing on the twin-lamp machine. The
  // little badge belongs to the cowl, the two lamps to the fixed apron.
  const a=[.486,.069,.061,2.8],b=[.508,.062,.050,.76],c=[.517,.048,.033,.32]
  rim(1.001,a,b,'paint')
  rim(1.001,b,c,'paint')
  cap(1.001,c,.524,'paint')
  for(const side of [-1,1]){
   const strip=(x,y,z,k)=>point([x,y,side*z],[1,.13,.18*side],k)
   quad(strip(.525,.992,0,'gap'),strip(.518,1.014,.044,'gap'),
    strip(.518,1.026,.044,'gap'),strip(.525,1.007,0,'gap'),side<0)
   quad(strip(.527,.996,0,'chromed'),strip(.520,1.017,.044,'chromed'),
    strip(.520,1.022,.044,'chromed'),strip(.527,1.003,0,'chromed'),side<0)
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
 if(near){
  // Follow the moulded side panel with a narrow double pinstripe, then
  // terminate it at the rear grab rail. The delivery case has a latch.
  for(const side of [-1,1]){
   const pin=(x,y,z,k)=>point([x,y,side*z],[0,.2,side],k)
   for(const [y,k] of [[0,'black'],[.014,'chromed']]){
    const row=[[-.313,.536,.163],[-.398,.564,.166],[-.46,.589,.165],[-.535,.616,.159],[-.61,.645,.149]]
    let prev
    for(const [j,[x,h,z]] of row.entries()){
     const lip=j===0||j===row.length-1?.001:k==='black'?.016:.005
     const a=pin(x,h+y,z,k),b=pin(x,h+y+lip,z,k)
     if(prev)quad(prev[0],prev[1],b,a,side<0)
     prev=[a,b]
    }
   }
  }
  if(round){
   const latch=(x,y,z,k)=>point([x,y,z],[-1,0,0],k)
   for(const [x,y,w,h,k] of [[-.976,1.028,.044,.038,'black'],[-.979,1.029,.037,.031,'chromed'],[-.98,1.031,.019,.006,'gap']]){
    quad(latch(x,y-h,-w,k),latch(x,y-h,w,k),latch(x,y+h,w,k),latch(x,y+h,-w,k))
   }
  }
 }
 const append=(a,tail,offset=a.array.length)=>{
  const array=new a.array.constructor(a.array.length+tail.length)
  array.set(a.array.subarray(0,offset))
  array.set(tail,offset)
  array.set(a.array.subarray(offset),offset+tail.length)
  return new a.constructor(array,a.itemSize,a.normalized)
 }
 // A squeezed lever still needs clearance ahead of the fingers.
 // Keep the brake pivot at the housing and sweep the outer end out.
 const coords=append(P,xyz)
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
 g.setAttribute('position',coords)
 g.setAttribute('aN',append(N,ns))
 // Keep every occupant after the chassis cut. Parked bikes and moving
 // bikes with articulated riders can still share the same instance list.
 g.setIndex(append(I,tri,l.frame))
 mesh.frame=l.frame+tri.length
}
