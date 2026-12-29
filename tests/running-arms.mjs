// node tests/running-arms.mjs
// Exercise the packaged characters. The wrist joint can be clear of
// the hip while several fingers are still inside the trousers.
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {CARS} from '../js/cars.js'
import {ids,streetView,joint} from './foot-scene.js'

import {walkingSkin} from './posed-driver.js'

const {PI,sin,cos,ceil,floor,round,min,max,abs,hypot}=Math
const {smoothstep,clamp}=T.MathUtils
function probe(w){
 const f=w.figure,u=f.U,g=f.skin.geometry
 const spans=f.actor.h.body.spans
 const {position,bones,weights,paint}=g.attributes
 const [first,count]=spans.arms
 const {pose,points}=walkingSkin(w)
 const pt=new T.Vector3()
 // Each side mirror projects beyond the door cut. Derive its core
 // from the actual car, excluding the bevels at the four corners.
 const {mesh,original}=w.door.leaves[0],panel=original.attributes.position
 const mirror=new T.Box3()
 for(let i=0;i<panel.count;i++){
  pt.fromBufferAttribute(panel,i).multiplyScalar(mesh.scale.x)
  pt.z=abs(pt.z)
  if(pt.z>w.hull.w+.061&&pt.y>.78&&abs(pt.x-w.door.spec.front)<.4)mirror.expandByPoint(pt)
 }
 assert.ok(!mirror.isEmpty(),w.car.id+' mirror missing')
 const lower=mirror.min,upper=mirror.max
 const pads=[]
 for(let i=first;i<first+count;i++){
  const bone=bones.getX(i)
  // Omit the armpit seam that deliberately joins the upper sleeve.
  const top=f.actor.joints[bone>=14?14:8][0].y
  if(((bone>=8&&bone<=10)||(bone>=14&&bone<=16))&&top-position.getY(i)/16000>.095)pads.push(i)
 }
 // A narrow fold can clip the shirt between grid samples. Test both
 // sets of triangle edges at the elbow, excluding the sewn armhole
 // where the torso itself carries upper-arm weights.
 const idx=g.index.array
 function elbowCheck(label){
  const vertex=new T.BufferAttribute(points,3)
  const load=(t,i)=>t.setFromAttributeAndIndices(vertex,idx[i],idx[i+1],idx[i+2])
  const ray=new T.Ray(),p=new T.Vector3()
  function pierces(a,b,t){
   ray.origin.copy(a)
   ray.direction.subVectors(b,a).normalize()
   return ray.intersectTriangle(t.a,t.b,t.c,false,p)&&
    a.distanceToSquared(p)>1e-10&&a.distanceToSquared(p)<a.distanceToSquared(b)-1e-10
  }
  const crosses=(t,u)=>pierces(t.a,t.b,u)||pierces(t.b,t.c,u)||pierces(t.c,t.a,u)
  const socket=i=>bones.getX(i)===2&&(bones.getY(i)===8||bones.getY(i)===14)&&weights.getY(i)>0
  for(const j of [9,15]){
   const region=new T.Box3().expandByPoint(joint(w,j)).expandByScalar(.095)
   const a=new T.Triangle(),b=new T.Triangle(),box=new T.Box3(),shirt=[]
   const bounds=()=>box.makeEmpty().expandByPoint(a.a).expandByPoint(a.b).expandByPoint(a.c)
   const [,,start,n]=spans.chest
   for(let i=start;i<start+n;i+=3){
    if(socket(idx[i])||socket(idx[i+1])||socket(idx[i+2]))continue
    load(a,i)
    if(region.intersectsBox(bounds()))shirt.push({i,box:box.clone()})
   }
   const [,,arm,length]=spans.arms
   for(let k=arm;k<arm+length;k+=3){
    if(bones.getX(idx[k])!==j&&bones.getY(idx[k])!==j)continue
    load(a,k)
    if(!region.intersectsBox(bounds()))continue
    for(const t of shirt)if(t.box.intersectsBox(box)){
     load(b,t.i)
     if(crosses(a,b)||crosses(b,a))assert.fail(w.car.id+' '+label+' elbow '+j+' inside shirt')
    }
   }
  }
 }
 // Project each article separately onto a 5 mm grid from the side.
 // Require the point and its immediate neighbours to be well inside
 // the depth interval. Tangent contact with fabric is intentional.
 const width=270,height=250
 const lo=new Float32Array(width*height),hi=lo.slice()
 const around=[0,-1,1,-width,width]
 return (label,elbows=false)=>{
  pose()
  if(elbows)elbowCheck(label)
  const c=cos(w.yaw),s=sin(w.yaw),P=points
  if(abs(w.pos.x)<1.4&&abs(w.pos.z)<2.1){
   const side=Math.sign(w.pos.z)
   for(const i of pads){
    const x=P[3*i],y=P[3*i+1]
    if(x<lower.x+.012||x>upper.x-.012||y<lower.y+.013||y>upper.y-.013)continue
    assert.ok(side*P[3*i+2]>upper.z-.006,w.car.id+' '+label+' arm in mirror')
   }
  }
  for(let i=spans.chest[0]*3;i<(first+count)*3;i+=3){
   const x=P[i]-w.pos.x,z=P[i+2]-w.pos.z
   P[i]=(c*x-s*z)*200+95
   P[i+1]=P[i+1]*200-80
   P[i+2]=s*x+c*z
  }
  if(w.armSpeed>.8&&!w.acting.action){
   let left=-Infinity,right=Infinity
   for(const i of pads){
    if(bones.getX(i)<14)left=max(left,P[3*i+2])
    else right=min(right,P[3*i+2])
   }
   assert.ok(right>left,w.car.id+' '+label+' arm paths crossed')
  }
  for(const part of ['chest','legs','carry']){
   if(!spans[part])continue
   lo.fill(Infinity);hi.fill(-Infinity)
   const [,,start,n]=spans[part]
   for(let i=start;i<start+n;i+=3){
    if(u.mailAway?.value&&paint.getW(idx[i])>=4)continue
    const a=idx[i]*3,b=idx[i+1]*3,d=idx[i+2]*3
    const x=P[a],y=P[a+1],z=P[a+2]
    const bx=P[b]-x,by=P[b+1]-y,dx=P[d]-x,dy=P[d+1]-y
    const det=bx*dy-dx*by
    if(abs(det)<1e-7)continue
    const left=max(0,ceil(min(x,P[b],P[d]))),right=min(width-1,floor(max(x,P[b],P[d])))
    const bottom=max(0,ceil(min(y,P[b+1],P[d+1]))),top=min(height-1,floor(max(y,P[b+1],P[d+1])))
    for(let j=bottom;j<=top;j++)for(let k=left;k<=right;k++){
     const u=((k-x)*dy-(j-y)*dx)/det,v=((j-y)*bx-(k-x)*by)/det
     if(u<0||v<0||u+v>1)continue
     const depth=z+(P[b+2]-z)*u+(P[d+2]-z)*v,h=j*width+k
     lo[h]=min(lo[h],depth);hi[h]=max(hi[h],depth)
    }
   }
   for(const i of pads){
    const x=round(P[3*i]),y=round(P[3*i+1]),z=P[3*i+2]
    if(x<=0||x>=width-1||y<=0||y>=height-1)continue
    const cell=y*width+x
    if(lo[cell]>=z||hi[cell]<=z)continue
    if(around.every(k=>lo[cell+k]+.004<z&&z<hi[cell+k]-.004))
     assert.fail([w.car.id,label,'joint',bones.getX(i),'vertex',i,'inside',part].join(' '))
   }
  }
 }
}

for(const id of ids){
 const {actor,view,car}=await streetView(id)
 car.sp=CARS[id]
 {
  const a=new OnFoot(view,actor,()=>{},{car,stand:[-2,-56,0]})
  const check=probe(a)
  a.settle()
  a.stood([-4,-56,0])
  // Also exercise the courier's asymmetric swing on a gradual
  // acceleration through the five positions of the phone stick.
  const courier=id==='tsubame',brake=courier?285:144
  for(let i=0;i<=brake+68;i++){
   const t=i/60,go=+(i<=brake)
   if(courier){
    const j=smoothstep(t,1.16,1.57),r=smoothstep(t,2.07,2.55)
    const k=go*smoothstep(t,.015,.22)
    a.move(k*(.59+.31*j+.1*r),0,k*(.72*j+.28*r),k*smoothstep(t,2.98,3.48),k*smoothstep(t,4.22,4.46))
   }else a.move(go,0,go,go,go)
   a.step(1/60)
   a.draw({},1/60)
   if(i%6===0||i===275)check('sprint and brake '+i,true)
  }
  a.dispose()
 }
 const w=new OnFoot(view,actor,()=>{},{car,stand:[-4,-30,0]})
 const check=probe(w),cam={}
 for(let i=0;i<316;i++){
  const a=i<107?sin(i/21):i<162?PI:i<225?-PI/2:0
  const go=i<230?1:0
  w.move(go*cos(a),go*sin(a),go,i>97&&go,i>120&&go)
  w.step(1/60)
  w.draw(cam,1/60)
  for(const j of [8,9,14,15]){
   const l=joint(w,j).distanceTo(joint(w,j+1))
   assert.ok(abs(l-actor.lengths[j])<.00001,id+' changed arm length')
  }
  if(i%5===0)check('run '+i)
 }
 // Near either flank, the car's contact solver also affects the
 // dangling arm. It must not squeeze the forearm into the waist.
 for(const side of [-1,1]){
  w.settle()
  w.stood([-7,side*(w.hull.w+.306),0])
  for(let i=0;i<96;i++){
   w.move(1,0,1,1,1)
   w.step(1/30)
   w.draw(cam,1/30)
   if(i%5===0)check('pass '+side+' '+i)
  }
  for(const across of [false,true]){
   w.settle()
   const x=across?.79:-.41,z=w.hull.w+(across?4.5:.412)
   w.stood([x,side*z,across?side*PI/2:0])
   w.cy=w.psi
   for(let i=0;i<(across?116:38);i++){
    w.move(+!across,across?-side:0,1,1,1)
    w.step(1/30);w.draw(cam,1/30)
    if(abs(w.pos.x-.55)<.68&&abs(w.pos.z)<1.65&&(i<35||i%4===0))
     check('side mirror '+side+' '+i)
   }
  }
 }
 // A shoulder can lean inwards over the belt as the runner coasts
 // to a stop, while the bag is still swinging in the other direction.
 for(const direction of [-1,1]){
  w.settle()
  w.stood([-4,-56,0])
  w.cy=w.psi
  w.mail?.place(direction===-1)
  for(let i=0;i<=160;i++){
   const go=+(i<54||i>=138),angle=i>120?.9:0
   w.street({g:1,k:.82},.8,.8,false,.4,.2,false,false,0,i/30+1.2)
   w.wind.x=0;w.wind.z=direction
   w.move(go*cos(angle),go*sin(angle),go,go,go)
   w.step(1/30);w.draw(cam,1/30)
   if(i>=75&&i%3===0)check('crosswind '+direction+' '+i)
  }
 }
 w.dispose()
 // Coming to a stop doesn't end a personal gesture. The watch and
 // beard gestures sweep opposite palms down past the passenger mirror.
 if(id==='rusa'||id==='okami'){
  const watch=id==='rusa',key=watch?'watch':'beard'
  const a=new OnFoot(view,actor,()=>{},{car,stand:[-3,-1.4,0]})
  const verify=probe(a)
  a.settle()
  a.stood([a.door.spec.front+(watch?.06:-.26),a.hull.w+4.5,PI/2])
  a.cy=a.psi
  a.acting.m={...a.acting.m,moves:[key]}
  a.acting.count=watch?0:3
  a.acting.delay=10
  for(let i=0;i<135;i++){
   if(i===(watch?45:57))a.acting.delay=-.59
   a.move(0,-1,1,1,1)
   a.step(1/30);a.draw(cam,1/30)
   if(i===78)assert.equal(a.acting.action?.key,key)
   if(i>48)verify(key+' '+i)
  }
  a.dispose()
 }
}
console.log('Both sleeves and fingers clear the moving clothing through runs, turns, close passes and stops')
