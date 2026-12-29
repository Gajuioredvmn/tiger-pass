// CPU mirror of the model-to-world transform in party-pose.js. Sample
// conservative volumes along both sleeves, forearms, palms and fingers.
// Only the offline test pays the cost of evaluating every close pair.
import assert from 'node:assert/strict'
import {ROW} from '../js/spectator.js'
const {sin,cos}=Math
function samples(crowd,e,row,q){
 const k=crowd.by[e.name],g=row*ROW,h=g+48,pivot=crowd.A[k].ja[0]-.36
 const c=cos(q[h]),s=sin(q[h]),r=cos(q[h+1]),b=sin(q[h+1])
 const a=cos(e.yaw),m=sin(e.yaw),pts=[]
 function ball(x,y,z,radius,part){
  const X=(x*c+z*s+q[h+2])*e.sc,Y=z*c-x*s
  const Z=(Y*r-(y-pivot)*b)*e.sc
  pts.push({x:e.x+X*a+Z*m,y:e.y+(pivot+(y-pivot)*r+Y*b+q[h+3])*e.sc,
            z:e.z+Z*a-X*m,radius:radius*e.sc,part})
 }
 ball(0,pivot+.54,.02,.152,'head')
 ball(0,pivot+.345,.006,.178,'chest')
 for(let i=0;i<2;i++){
  if(!crowd.arms[k].F[i])continue
  const side=i?' L':' R',p=g+24*i
  for(let t=0;t<2;t++){
   const j=p+4*t
   for(let n=0;n<7;n++){
    const f=n/7,at=d=>q[j+d]*(1-f)+q[j+d+4]*f
    const rad=t?(n<4?.041:.031):(n<5?.063:.042)
    ball(at(0),at(1),at(2),rad,(t?'forearm':'sleeve')+side)
   }
  }
  for(let n=0;n<3;n++){
   const step=n*.041*(1-q[p+3]*.74)
   ball(q[p+8]+q[p+20]*step,q[p+9]+q[p+21]*step,q[p+10]+q[p+22]*step,.036,'hand'+side)
  }
 }
 return pts
}
// Sample every 30 Hz update, including the exact frame on which a
// spectator switches activities. The limb can stay well clear of the
// next spectator but still jump from an unfinished cue to its end.
export function checkContinuity(scene,previous){
 const {L,C}=scene,q=C.party.uPose.value.image.data
 if(!previous)return q.slice()
 for(let j=0;j<L.length;j++){
  const e=L[j],arms=C.arms[C.by[e.name]]
  for(let side=0;side<2;side++)if(arms.F[side]){
   for(let at=4;at<=8;at+=4){
    const r=j*ROW+side*24+at
    const x=q[r]-previous[r],y=q[r+1]-previous[r+1],z=q[r+2]-previous[r+2]
    if(!(x*x+y*y+z*z<.126**2))
     assert.fail([scene.T,e.name,e.was,e.act,side,at===4?'elbow':'palm',Math.hypot(x,y,z)].join(' '))
   }
  }
 }
 previous.set(q)
 return previous
}
export function checkNeighbours(scene){
 const {L,C}=scene,q=C.party.uPose.value.image.data
 const points=L.map((e,j)=>samples(C,e,j,q))
 for(let j=1;j<L.length;j++)for(let i=0;i<j;i++){
  const a=L[i],b=L[j]
  if((a.x-b.x)**2+(a.z-b.z)**2>1.7**2)continue
  for(const x of points[i])for(const y of points[j]){
   const dx=x.x-y.x,dy=x.y-y.y,dz=x.z-y.z
   const r=x.radius+y.radius,d=dx*dx+dy*dy+dz*dz
   if(d<r*r)assert.fail([scene.T,a.name,i,x.part,b.name,j,y.part,r-Math.sqrt(d)].join(' '))
  }
 }
}
