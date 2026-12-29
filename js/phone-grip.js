// Both standing visitors use the same left-hand grip. Work in the
// phone's frame (mm), +Z toward the back of the case. The screen,
// thumb and the four fingers share the sleeve's wrist weights.
import {Vector3} from '../lib/three.module.min.js'
const V=(x,y,z)=>new Vector3(x,y,z)
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
const c=Math.cos(.27),s=Math.sin(.27)
export function phoneGrip({p,g,n,idx,base,sc}){
 function put(pos,N,material=0,brightness=1){
  const {x,y,z}=pos,f=1/(sc*1000)
  p.push(Math.round((x+95)*f),Math.round((1216+c*y+s*z)*f),Math.round((276-s*y+c*z)*f),material)
  n.push(Math.round(127*N.x),Math.round(127*(c*N.y+s*N.z)),Math.round(127*(c*N.z-s*N.y)),121)
  g.push(4,31,31,Math.round(brightness*200))
  return base+p.length/4-1
 }
 phoneMesh(put,idx)
}

// In the phone's own frame, before mounting the grip on an actor.
// Keep the same palm and finger landmarks even on a seated passenger.
export function phoneMesh(put,idx,level=0){
 function join(a,b,count){
  for(let j=0;j<count;j++){
   const i=(j+1)%count
   idx.push(a+j,a+i,b+j,a+i,b+i,b+j)
  }
 }
 // Round the edge into the display. Two lenses, a flash and a narrow
 // bezel still read clearly in the few pixels taken up by the phone.
 function casePart(z,x,y,w,h,r,mat,br=1){
  let a
  for(let i=0;i<4;i++){
   const dx=(i===0||i===3?1:-1)*(w*.5-r),dy=(i<2?1:-1)*(h*.5-r)
   for(let j=0;j<(level===2?1:3);j++){
    const t=i*Math.PI/2+(level===2?1:j)*Math.PI/4
    const k=put(V(x+dx+r*Math.cos(t),y+dy+r*Math.sin(t),z),z>0?Z:V(0,0,-1),mat,br)
    if(a===undefined)a=k
   }
  }
  for(let i=1;i<=(level===2?2:10);i++)if(z>0)idx.push(a,a+i,a+i+1)
  else idx.push(a,a+i+1,a+i)
  return a
 }
 const back=casePart(5,0,0,72,144,8,9,1.17)
 join(casePart(-5,0,0,72,144,8,9),back,level===2?4:12)
 casePart(-5.7,0,0,65,135,6,10,.41)
 if(level!==2){
  casePart(-6.2,0,65,21,6,3,9)
  casePart(5.7,-18,49,27,39,7,9,.5)
  for(const y of [42,56]){
   casePart(6.4,-21,y,12,12,6,10,.52)
   casePart(7,-21,y,9,9,4.5,9)
   casePart(7.4,-23,y+2,2.6,2.6,1.3,10)
  }
  casePart(6.5,-10,49,4,4,2,10)
 }
 function tube(path,guide,count){
  if(level)count=level===2?4:count===12?7:4
  const points=path.map(([x,y,z])=>V(x,y,z))
  let previous
  for(let k=0;k<path.length;k++){
   const centre=points[k],[,,,r,h=r]=path[k]
   const axis=points[Math.min(path.length-1,k+1)].clone().sub(points[Math.max(0,k-1)]).normalize()
   const u=guide.clone().addScaledVector(axis,-axis.dot(guide)).normalize()
   const v=V().crossVectors(axis,u)
   let start
   for(let j=0;j<count;j++){
    const a=j*2*Math.PI/count,A=Math.cos(a),B=Math.sin(a)
    const N=u.clone().multiplyScalar(A/r).addScaledVector(v,B/h).normalize()
    if(k===path.length-1)N.addScaledVector(axis,3).normalize()
    const id=put(centre.clone().addScaledVector(u,r*A).addScaledVector(v,h*B),N,0,1-.046*Math.abs(B))
    if(start===undefined)start=id
   }
   if(k)join(previous,start,count)
   previous=start
  }
  for(let j=1;j<count-1;j++)idx.push(previous,previous+j,previous+j+1)
 }
 tube([[20,-72,-72,18,15],[15,-64,-57,22,19],[5,-50,-38,32,18],
  [-2,-29,-28,36,16],[-5,-11,-27,32,13],[-7,1,-27,21,7],[-8,5,-27,9,2]],X,12)
 if(level===2){
  tube([[-22,-26,-26,27,11],[-46,-25,-12,28,8],[-45,-24,9,28,7],
   [-31,-23,16,29,10],[4,-22,13,23,6]],Y,4)
  return
 }
 for(let i=0;i<4;i++){
  const y=-3-16*i,len=[5,9,5,-7][i],r=7.65-.32*i
  tube([[-22,y-3,-26,r,9],[-36,y,-20,r,9],[-45,y,-10,r,r+.7],[-45,y+1,4,r],
   [-39,y+2,13,r],[-24,y+3,15,r-.4],[len-6,y+5,13,r-1],[len,y+5,12.6,r-2.6],[len+3,y+5,12.4,1.5]],Y,7)
 }
 tube([[16,-52,-37,12],[27,-42,-27,13],[35,-28,-20,11],
  [34,-14,-16,9.5],[26,1,-15,9],[17,12,-14,7],[14,15,-14,3]],Z,8)
}
