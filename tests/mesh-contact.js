// Offline only. Bind the trees once to the game's actual indexed clothing.
// Refit in the current pose, including hand curl, folds, apron and bag.
import {walkingSkin} from './posed-driver.js'
import {Vector3} from '../lib/three.module.min.js'
const {min,max,abs}=Math
// segment v0 -> v1 against triangle a,b,c. Multiplication by the determinant
// lets us discard misses without normalizing a vector or taking any square roots.
function hit(p,v0,v1,a,b,c){
 const x=p[v1]-p[v0],y=p[v1+1]-p[v0+1],z=p[v1+2]-p[v0+2]
 const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2],l=p[c]-p[a],m=p[c+1]-p[a+1],n=p[c+2]-p[a+2]
 const X=y*n-z*m,Y=z*l-x*n,Z=x*m-y*l
 const det=X*u+Y*v+Z*w
 if(abs(det)<1e-14)return 0
 const dx=p[v0]-p[a],dy=p[v0+1]-p[a+1],dz=p[v0+2]-p[a+2]
 const d1=(dx*X+dy*Y+dz*Z)/det
 if(d1<0||d1>1)return 0
 const U=dy*w-dz*v,V=dz*u-dx*w,W=dx*v-dy*u
 const d2=(x*U+y*V+z*W)/det
 if(d2<0||d1+d2>1)return 0
 const t=(l*U+m*V+n*W)/det
 if(t<.0001||t>.9999)return 0
 return t
}
// Median splits in bind space only affect cost, never the set of
// candidates. Unlike a fixed grid this also works far from the car.
function tree(geo,faces,positions){
 const idx=geo.index.array,rest=geo.attributes.position.array
 const mids=new Float32Array(idx.length)
 for(const i of faces)for(let d=0;d<3;d++)
  mids[i+d]=rest[3*idx[i]+d]+rest[3*idx[i+1]+d]+rest[3*idx[i+2]+d]
 const nodes=[]
 const build=list=>{
  const node={n:list.length,faces:null,a:null,b:null,
   x:0,X:0,y:0,Y:0,z:0,Z:0}
  if(node.n<=7)node.faces=list
  else{
   let axis=0,best=-1
   for(let d=0;d<3;d++){
    let lo=Infinity,hi=-Infinity
    for(const k of list){lo=min(lo,mids[k+d]);hi=max(hi,mids[k+d])}
    if(hi-lo>best){best=hi-lo;axis=d}
   }
   list.sort((a,b)=>mids[a+axis]-mids[b+axis])
   const cut=list.length>>1
   node.a=build(list.slice(0,cut));node.b=build(list.slice(cut))
  }
  nodes.push(node)
  return node
 }
 const root=build(faces)
 function fit(){
  for(const n of nodes){
   const {a,b,faces}=n
   if(faces){
    let x=Infinity,y=x,z=x,X=-x,Y=-x,Z=-x
    for(const k of faces)for(let i=k;i<k+3;i++){
     const j=3*idx[i],u=positions[j],v=positions[j+1],w=positions[j+2]
     x=min(x,u);X=max(X,u);y=min(y,v);Y=max(Y,v);z=min(z,w);Z=max(Z,w)
    }
    n.x=x;n.X=X;n.y=y;n.Y=Y;n.z=z;n.Z=Z
   }else{
    n.x=min(a.x,b.x);n.X=max(a.X,b.X);n.y=min(a.y,b.y);n.Y=max(a.Y,b.Y);n.z=min(a.z,b.z);n.Z=max(a.Z,b.Z)
   }
  }
  return root
 }
 return fit
}

function overlap(a,b,cross){
 if(a.x>b.X||b.x>a.X||a.y>b.Y||b.y>a.Y||a.z>b.Z||b.z>a.Z)return false
 if(a.faces&&b.faces){
  for(const i of a.faces)for(const j of b.faces)if(cross(i,j))return true
  return false
 }
 if(!a.faces&&(b.faces||a.n>b.n))return overlap(a.a,b,cross)||overlap(a.b,b,cross)
 return overlap(a,b.a,cross)||overlap(a,b.b,cross)
}
// Independent ground truth. Keep full triangles from the rendered
// shop, pillar, stall and glass buffers, including the thin trim the
// broad-phase walking map does not know about. The car stays parked.
export function shopSlice(w,props,centre,radius){
 const inverse=w.space.clone().invert(),p=[],idx=[],tags=[]
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(const m of props.group.children){
  const {o:[x,y,z],sc}=m.userData
  if(Math.hypot(x-centre.x,z-centre.z)>m.userData.r+radius*1.42)continue
  const P=m.geometry.attributes.position.array,I=m.geometry.index.array
  const at=(v,i)=>v.set(x+sc*P[i],y+sc*P[i+1],z+sc*P[i+2])
  for(let j=0;j<I.length;j+=3){
   at(a,I[j]*4);at(b,I[j+1]*4);at(c,I[j+2]*4)
   if(min(a.y,b.y,c.y)>w.body.y+3||max(a.y,b.y,c.y)<w.body.y-1)continue
   if(min(a.x,b.x,c.x)>centre.x+radius||max(a.x,b.x,c.x)<centre.x-radius)continue
   if(min(a.z,b.z,c.z)>centre.z+radius||max(a.z,b.z,c.z)<centre.z-radius)continue
   tags.push({material:P[I[j]*4+3],face:j/3,glass:!!m.userData.t})
   for(const v of [a,b,c]){
    idx.push(idx.length)
    v.applyMatrix4(inverse).toArray(p,p.length)
   }
  }
 }
 const positions=Float32Array.from(p)
 const geo={index:{array:idx},attributes:{position:{array:positions}}}
 return {positions,tags,root:tree(geo,tags.map((_,i)=>3*i),positions)()}
}

export function contactProbe(w,shops){
 const {points,pose}=walkingSkin(w),f=w.figure,g=f.skin.geometry
 const p=shops?new Float32Array(points.length+shops.positions.length):points
 if(shops)p.set(shops.positions,points.length)
 const {arms,chest,carry,legs}=f.actor.h.body.spans,idx=g.index.array
 const {position,bones,weights,paint}=g.attributes
 const body=[],left=[],right=[],seams=[]
 const pad=i=>{
  const b=bones.getX(i),top=b>=14?14:8
  return b>=top&&b<=top+2&&f.actor.joints[top][0].y-position.getY(i)/16000>.095
 }
 for(let i=chest[2];i<arms[2];i+=3)body.push(i)
 for(let i=arms[2];i<arms[2]+arms[3];i+=3){
  if(pad(idx[i])&&pad(idx[i+1])&&pad(idx[i+2]))(bones.getX(idx[i])>=14?right:left).push(i)
  else if(shops)seams.push(i)
 }
 const torso=tree(g,body,p),L=tree(g,left,p),R=tree(g,right,p)
 const shoulder=shops&&tree(g,seams,p)
 const socket=(i,b)=>bones.getX(i)===2&&bones.getY(i)===b&&weights.getY(i)>0
 let result
 function contact(a,b,c,d,e,h){
  for(let k=0;k<3;k++)if(min(p[a+k],p[b+k],p[c+k])>max(p[d+k],p[e+k],p[h+k])||
   max(p[a+k],p[b+k],p[c+k])<min(p[d+k],p[e+k],p[h+k]))return false
  return hit(p,a,b,d,e,h)||hit(p,b,c,d,e,h)||hit(p,c,a,d,e,h)||
         hit(p,d,e,a,b,c)||hit(p,e,h,a,b,c)||hit(p,h,d,a,b,c)
 }
 function outside(i,j){
  const d=points.length+3*j
  if(!contact(3*idx[i],3*idx[i+1],3*idx[i+2],d,d+3,d+6))return false
  result={bone:bones.getX(idx[i]),triangle:i/3,prop:shops.tags[j/3]}
  return true
 }
 function cross(i,j){
  if(f.U.mailAway?.value&&paint.getW(idx[j])>=4)return false
  const arm=bones.getX(idx[i])
  // The upper sleeve is sewn into the shoulder. Exclude only the
  // matching weighted armhole. Wrists and fingers have no such exemption.
  if((arm===8||arm===14)&&j<chest[2]+chest[3]&&
    (socket(idx[j],arm)||socket(idx[j+1],arm)||socket(idx[j+2],arm)))return false
  if(!contact(3*idx[i],3*idx[i+1],3*idx[i+2],3*idx[j],3*idx[j+1],3*idx[j+2]))return false
  const part=j>=arms[2]?'other arm':j>=legs[2]?'lower body':carry&&j>=carry[2]?'satchel':'shirt'
  result={bone:arm,part,triangles:[i/3,j/3],vertices:[idx[i],idx[j]]}
  return true
 }
 return ()=>{
  pose()
  if(shops)p.set(points)
  result=null
  const t=torso(),l=L(),r=R()
  overlap(l,t,cross)||overlap(r,t,cross)||overlap(l,r,cross)
  if(shops&&!result){
   const wall=shops.root
   overlap(t,wall,outside)||overlap(l,wall,outside)||overlap(r,wall,outside)||overlap(shoulder(),wall,outside)
  }
  return result
 }
}

// Also used by the parking test. The two meshes share a position array.
export {tree as faceTree,overlap as treeOverlap,hit as faceHit}
