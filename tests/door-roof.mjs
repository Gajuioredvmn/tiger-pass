// Check the exposed roof and fixed header against actual face + hair
// vertices, including the second lift when settling into the seat.
// The slope at the open door matters more than the overall car height.
// The doors and the fingers use separate tests in door-motion / door-flow.
import assert from 'node:assert/strict'
import {streetView,ids} from './foot-scene.js'
import {OnFoot} from '../js/onfoot.js'

// Vertical queries in 3 cm bins. Two adjacent strips of paint can
// occupy the same column, so use the outermost surface of the mesh.
function table(mesh,limit){
 const {position:P}=mesh.geometry.attributes,I=mesh.geometry.index.array,scale=mesh.scale.x
 const key=(x,z)=>Math.floor(x*32)*100+Math.floor(z*32)+5000,map=[]
 const V=i=>[P.getX(i)*scale,P.getY(i)*scale,P.getZ(i)*scale]
 for(let j=0;j<I.length;j+=3){
  const A=V(I[j]),B=V(I[j+1]),C=V(I[j+2])
  if(Math.max(A[1],B[1],C[1])<limit||Math.min(A[2],B[2],C[2])>-.12)continue
  const minX=Math.min(A[0],B[0],C[0]),maxX=Math.max(A[0],B[0],C[0]),minZ=Math.min(A[2],B[2],C[2]),maxZ=Math.max(A[2],B[2],C[2])
  if(minX>.5||maxX< -1.1)continue
  const x1=B[0]-A[0],z1=B[2]-A[2],x2=C[0]-A[0],z2=C[2]-A[2],det=x1*z2-x2*z1
  if(Math.abs(det)<1e-8)continue
  const tri=[A[0],A[1],A[2],z2/det,-x2/det,-z1/det,x1/det,B[1]-A[1],C[1]-A[1]]
  for(let i=Math.floor(minX*32);i<=Math.floor(maxX*32);i++)for(let k=Math.floor(minZ*32);k<=Math.floor(maxZ*32);k++){
   (map[i*100+k+5000]??=[]).push(tri)
  }
 }
 return function(x,z){
  const L=map[key(x,z)]
  if(!L)return -1
  let r=-1
  for(const q of L){
   const dx=x-q[0],dz=z-q[2]
   const a=dx*q[3]+dz*q[4],b=dx*q[5]+dz*q[6]
   if(a>=0&&b>=0&&a+b<=1)r=Math.max(r,q[1]+q[7]*a+q[8]*b)
  }
  return r>=limit?r:-1
 }
}

for(const id of ids){
 const {view,actor,car}=await streetView(id)
 const P=actor.face.attributes.position,head=[]
 for(let j=0;j<P.count;j++){
  if(P.getY(j)<-7000)continue
  head.push(P.getX(j)*1e-5,P.getY(j)*1e-5,P.getZ(j)*1e-5)
 }
 for(const out of [true,false]){
  const w=new OnFoot(view,actor,()=>{},{car})
  const base=w.car.geo.cab[2],top=table(w.door.leaves[0].mesh,base-.074)
  if(!out){
   w.stood([w.start.x,w.start.z,0])
   w.enter=true;w.follow=0;w.age=1.9
  }
  w.street({g:0,k:0},.78,.85,false,0,.5)
  const dt=1/60
  let gap=Infinity,at=0,frames=0
  for(let j=0;j<420;j++){
   if(j)w.step(dt)
   if(out?!w.leaving:w.done)break
   w.draw({},dt)
   const e=w.figure.head.matrix.elements
   if(e[14]<-1||e[13]<base-.35)continue
   let hits=0
   for(let i=0;i<head.length;i+=3){
    const u=head[i],v=head[i+1],q=head[i+2]
    const y=e[1]*u+e[5]*v+e[9]*q+e[13]
    if(y<base-.18)continue
    const x=e[0]*u+e[4]*v+e[8]*q+e[12]
    const z=e[2]*u+e[6]*v+e[10]*q+e[14]
    const roof=top(x,z)
    if(roof<0)continue
    hits++
    if(roof-y<gap){gap=roof-y;at=out?w.exitTime:w.elapsed}
   }
   if(hits)frames++
  }
  const key=id+(out?' exit':' entry')
  assert.ok(frames>12,key+' missing roof samples')
  console.log(key,frames,'frames',Math.round(gap*1e4)/10,'mm')
  assert.ok(gap>.004,key+' crown above / too close to roof at '+at)
  w.dispose()
 }
}
