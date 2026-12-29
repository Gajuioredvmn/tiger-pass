// The forms in the two cars are different. Cut the felt around the
// defogger, instrument pods, original speaker grilles and figurine foot.
// Coordinates below are in millimetres in the driver's eye frame.
import * as T from '../lib/three.module.min.js'

function outline(points){
 const loop=[]
 for(const [i,[x,z,r]] of points.entries()){
  const p=points[(i+points.length-1)%points.length],q=points[(i+1)%points.length]
  const dx=Math.sign(p[0]-x)*r,dz=Math.sign(p[1]-z)*r
  const ex=Math.sign(q[0]-x)*r,ez=Math.sign(q[1]-z)*r
  for(let j=0;j<=5;j++){
   const u=1-Math.cos(j*Math.PI/10),v=1-Math.sin(j*Math.PI/10)
   loop.push(new T.Vector2(x+dx*v+ex*u,z+dz*v+ez*u))
  }
 }
 return loop
}
function ring(x,z,r){
 return Array.from({length:32},(_,i)=>{
  const a=i*Math.PI/16
  return new T.Vector2(x+Math.cos(a)*r,z+Math.sin(a)*r)
 })
}

// Subdivide the cut at the same stations, so the binding follows
// the curved top even on a long edge. The felt is only 4-5 mm thick.
function clip(poly,z,above){
 const out=[]
 let a=poly[poly.length-1]
 for(const b of poly){
  if((a.y-z)*(b.y-z)<0)out.push(new T.Vector2(a.x+(b.x-a.x)*(z-a.y)/(b.y-a.y),z))
  if(above?b.y>=z:b.y<=z)out.push(b)
  a=b
 }
 return out
}
const stations=[-970,-940,-890,-840,-790,-740,-690,-665,-640,-615]
export function cutMat(id,d){
 const tea=id==='okami'
 if(!tea&&id!=='shihu')return
 const top=tea?[-205,-203,-199,-198,-197,-196,-197,-199,-201,-207]:
               [-207,-205,-203,-202,-201,-200,-200,-201,-202,-206]
 const tone=tea?[76,58,49]:[53,51,57],cord=tea?[150,101,60]:[146,39,47]
 const left=tea?-289:-282,right=tea?521:490
 const outer=outline([[-519,-962,37],[1059,-962,37],[1059,-644,40],
  [right,-644,19],[right,-832,18],[left,-832,18],[left,-644,17],[-519,-644,32]])
 const holes=[ring(-435,tea?-840:-830,tea?67:63),ring(965,tea?-840:-830,tea?67:63),
  tea?ring(655,-800,25):ring(640,-775,27)]
 const faces=T.ShapeUtils.triangulateShape(outer,holes)
 const pts=[outer,...holes].flat()
 const P=[],N=[],C=[],U=[],I=[]
 function vertex(p,up,col,material,a,b,nx=0,ny=1,nz=0){
  const x=p.x,z=p.y
  let i=1
  while(i<stations.length-1&&stations[i]<z)i++
  const slope=(top[i]-top[i-1])/(stations[i]-stations[i-1])
  const height=top[i]+slope*(z-stations[i])+up
  P.push(Math.round(x/(1000*d.sc)),Math.round(height/(1000*d.sc)),Math.round(z/(1000*d.sc)),235)
  nz-=slope*ny
  const f=127/Math.hypot(nx,ny,nz)
  N.push(Math.round(nx*f),Math.round(ny*f),Math.round(nz*f),material)
  C.push(...col,14)
  U.push(Math.round(a/d.us),Math.round(b/d.us))
  return P.length/4-1
 }
 const cache=new Map()
 function surface(p){
  const key=Math.round(p.x*10000)*1e8+Math.round(p.y*10000)
  if(!cache.has(key))cache.set(key,vertex(p,4.6,tone,tea?15:16,p.x*.007,p.y*.007))
  return cache.get(key)
 }
 for(const face of faces){
  let poly=face.map(i=>pts[i])
  for(const z of stations.slice(1)){
   const band=clip(poly,z,false)
   if(band.length>=3){
    const a=surface(band[0])
    for(let j=2;j<band.length;j++){
     const b=surface(band[j]),c=surface(band[j-1])
     if(a!==b&&a!==c&&b!==c)I.push(a,b,c)
    }
   }
   poly=clip(poly,z,true)
   if(poly.length<3)break
  }
 }
 // The soft edge rolls down to the grain of the dashboard. Distance
 // down the edge drives the small line of thread on the inside lip.
 for(const loop of [outer,...holes]){
  const path=[]
  for(let i=0;i<loop.length;i++){
   const a=loop[i],b=loop[(i+1)%loop.length]
   path.push(a)
   for(const z of b.y<a.y?[...stations].reverse():stations){
    if((a.y-z)*(b.y-z)<0)path.push(new T.Vector2(a.x+(b.x-a.x)*(z-a.y)/(b.y-a.y),z))
   }
  }
  const width=loop===outer?4.4:2.65
  let distance=0
  for(let i=0;i<=path.length;i++){
   const p=path[i%path.length],prev=path[(i+path.length-1)%path.length]
   if(i)distance+=p.distanceTo(prev)
   const a=p.clone().sub(prev).normalize(),b=path[(i+1)%path.length].clone().sub(p).normalize()
   const axis=a.add(b).normalize(),side=new T.Vector2(-axis.y,axis.x)
   if(loop!==outer)side.negate()
   const edge=(offset,h,c,tilt)=>vertex(p.clone().addScaledVector(side,width*offset),h,
    cord.map(v=>Math.round(v*c)),17,distance*.001,offset,side.x*tilt,1,side.y*tilt)
   const m=edge(-.85,-.4,.40,-4)
   edge(-.82,4,.67,-1)
   edge(-.24,6.9,1.16,-.15)
   edge(.86,6,1,.43)
   edge(1.31,3.8,.54,2)
   if(i)for(let j=m;j<m+4;j++){
    if(loop===outer)I.push(j-5,j-4,j,j,j-4,j+1)
    else I.push(j-5,j,j-4,j,j+1,j-4)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Int16BufferAttribute(P,4))
 g.setAttribute('aN',new T.Int8BufferAttribute(N,4,true))
 g.setAttribute('aC',new T.Uint8BufferAttribute(C,4,true))
 g.setAttribute('aU',new T.Int16BufferAttribute(U,2))
 g.setIndex(I)
 return g
}

export function fitMat(cab,k){
 const g=cutMat(k.id,k.h.parts.shell)
 const p=cab.p
 if(p.dashMat){
  p.dashMat.geometry.dispose()
  cab.g.remove(p.dashMat)
  delete p.dashMat
 }
 if(!g)return
 const panel=p.dashMat=new T.Mesh(g,p.shell.material)
 panel.frustumCulled=panel.matrixAutoUpdate=panel.matrixWorldAutoUpdate=false
 panel.layers.mask=p.shell.layers.mask
 panel.renderOrder=p.shell.renderOrder
 cab.g.add(panel)
}
