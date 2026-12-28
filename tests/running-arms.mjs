// node tests/running-arms.mjs
// Exercise the packaged characters. The wrist joint can be clear of
// the hip while several fingers are still inside the trousers.
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {CARS} from '../js/cars.js'
import {ids,streetView,joint} from './foot-scene.js'

const {PI,sin,cos,ceil,floor,round,min,max,abs,hypot}=Math
const {smoothstep,clamp}=T.MathUtils
// CPU counterpart of the on-foot paths in driver-model.js. Use the
// actual uploaded dual quaternions, sleeve folds and finger curl.
function probe(w){
 const f=w.figure,u=f.U,g=f.skin.geometry
 const spans=f.actor.h.body.spans
 const {position,bones,weights,arc,grip,paint}=g.attributes
 const [first,count]=spans.arms
 const points=new Float32Array(position.count*3)
 const inv=new T.Matrix4(),pt=new T.Vector3()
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
 function pose(){
  f.skin.onBeforeRender()
  inv.copy(f.m[0]).invert()
  const qr=u.qr.value,qd=u.qd.value
  for(let i=spans.chest[0];i<first+count;i++){
   const a=bones.getX(i),b=bones.getY(i),c=bones.getZ(i)
   const tag=paint.getW(i),apron=w.car.id==='shihu'&&tag===2
   const r=a===10?u.handBend.value.x:a===16?u.handBend.value.y:0
   let x=position.getX(i)/16000,y=position.getY(i)/16000,z=position.getZ(i)/16000
   if(r){
    const k=4*r*(1-r)/3000
    x+=grip.getX(i)*r/1000+arc.getX(i)*k
    y+=grip.getY(i)*r/1000+arc.getY(i)*k
    z+=grip.getZ(i)*r/1000+arc.getZ(i)*k
   }
   if(apron){
    const d=u.drape.value,side=smoothstep(z,-.14,.14)
    const l=d.x+(d.y-d.x)*side,curl=d.z+(d.w-d.z)*side
    const k=4*l*(1-l)*smoothstep((.9665-y)/.432,.12,1)
    x+=(grip.getX(i)*256+arc.getX(i))*l/16000+.076*k
    y+=(grip.getY(i)*256+arc.getY(i))*l/16000-.043*k+l*curl*smoothstep((.9665-y)/.432,.25,1)
    z+=(grip.getZ(i)*256+arc.getZ(i))*l/16000
   }
   // The moving pouch and the slack in the strap have different pivots.
   if(u.satchel&&(tag===4||tag===5)){
    const bag=u.satchel.value,x0=x,y0=y
    const turn=bag*(tag===5?1-smoothstep(y,.867,1.3):1)
    const c=cos(1.26*turn),s=sin(1.26*turn),l=cos(.963*turn),m=sin(.963*turn)
    const dx=x-.031,dy=y-.804,dz=z-.205,t=c*dx+s*dz
    x=t*l-dy*m+c*.031+s*.205
    y=t*m+dy*l+.804+.343*turn
    z=c*dz-s*dx+c*.205-s*.031
    if(tag===5){
     const d=bag*smoothstep(y0,.85,.957)*(1-smoothstep(y0,1.197,1.307))
     if(x0<0){
      const f=1/max(.42,hypot((x-.014)/.128,z/.184))
      x+=(x-.014)*(f-1)*d;z+=z*(f-1)*d
     }else{
      x+=max(0,.142-x)*d;y-=.149*d;z+=.084*d
     }
    }
   }
   const q=qr[a],t=qd[a],wa=weights.getX(i)
   let X=q.x,Y=q.y,Z=q.z,W=q.w,D=t.x,E=t.y,F=t.z,G=t.w
   if(wa!==255){
    const wb=weights.getY(i)*(q.dot(qr[b])<0?-1:1)
    const wc=weights.getZ(i)*(q.dot(qr[c])<0?-1:1)
    X=X*wa+qr[b].x*wb+qr[c].x*wc;Y=Y*wa+qr[b].y*wb+qr[c].y*wc
    Z=Z*wa+qr[b].z*wb+qr[c].z*wc;W=W*wa+qr[b].w*wb+qr[c].w*wc
    const m=1/Math.sqrt(X*X+Y*Y+Z*Z+W*W)
    X*=m;Y*=m;Z*=m;W*=m
    D=m*(D*wa+qd[b].x*wb+qd[c].x*wc);E=m*(E*wa+qd[b].y*wb+qd[c].y*wc)
    F=m*(F*wa+qd[b].z*wb+qd[c].z*wc);G=m*(G*wa+qd[b].w*wb+qd[c].w*wc)
   }
   const tx=Y*z-Z*y+W*x+D,ty=Z*x-X*z+W*y+E,tz=X*y-Y*x+W*z+F
   x+=2*(Y*tz-Z*ty+W*D-G*X)
   y+=2*(Z*tx-X*tz+W*E-G*Y)
   z+=2*(X*ty-Y*tx+W*F-G*Z)
   if(apron){
    pt.set(x,y,z).applyMatrix4(inv)
    for(const side of [-1,1]){
     const axis=(side<0?u.thighL:u.thighR).value
     const dx=pt.x,dy=pt.y-.76871,dz=pt.z-side*.10352
     const t=clamp(dx*axis.x+dy*axis.y+dz*axis.z,0,.357)
     const a=dx-t*axis.x,b=dy-t*axis.y,c=dz-t*axis.z
     const scale=max(0,(.153-.049*smoothstep(t,.008,.354))/max(.0001,hypot(a,b,c))-1)
     pt.x+=scale*a;pt.y+=scale*b;pt.z+=scale*c
    }
    pt.applyMatrix4(f.m[0])
    x=pt.x;y=pt.y;z=pt.z
   }
   if((a===8&&b===9)||(a===9&&b===8)||(a===14&&b===15)||(a===15&&b===14)){
    const fold=(a>=14?u.foldR:u.foldL).value,k=wa*weights.getY(i)*4/65025
    x+=fold.x*k;y+=fold.y*k;z+=fold.z*k
   }
   points[i*3]=x;points[i*3+1]=y;points[i*3+2]=z
  }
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
