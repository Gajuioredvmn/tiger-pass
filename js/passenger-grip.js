// Seated poses are authored in the same space as the figures at the
// food stalls. Frame here is millimetres: +Y up, +Z toward the next row.
// The two palms sit on the front of the case at different heights.
// Fingertip tracks follow its sloped face, clear of the clasp and strap.
import {Vector3} from '../lib/three.module.min.js'
import {phoneMesh} from './phone-grip.js'

const vec=(x,y,z)=>new Vector3(x,y,z)
const up=vec(0,1,0),forward=vec(0,0,1)
const height=id=>id==='sitclerk'?742:id==='sitman'?780:784
const face=dy=>256-.24*dy

// Replace the lunch prop on these town meshes with a closed case.
// Everything from the lip to the bottom follows one shallow slope,
// including the clasp. Scale to the individual's seat and shoulders.
export function satchel(id,emit,far){
 const man=id==='sitman',top=height(id)
 const cloth=man?[.072,.084,.12]:id==='sitlady'?[.29,.109,.06]:[.043,.067,.09]
 const leather=[.038,.026,.024],stitch=[.57,.38,.18]
 function part(x,y,w,h,front,back,c){
  const line=(a,b,r)=>[(x+a*w)*.001,(top+y+b*h)*.001,(face(y+b*h)+r)*.001]
  const corners=[line(-1,-1,back),line(1,-1,back),line(1,1,back),line(-1,1,back),
   line(-1,-1,front),line(1,-1,front),line(1,1,front),line(-1,1,front)]
  for(const rect of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]]){
   if(rect[0]===0&&rect[1]===3&&back>-80)continue
   emit(rect.map(i=>corners[i]),c)
  }
 }
 const h=(top-602)/2
 part(0,-h,149,h,far?0:-9,-110,cloth)
 if(far)return
 part(0,-43,151,44,0,-36,cloth.map(k=>k*.72))
 part(0,-84,151,3,1,-1,leather)
 part(-9,-77,12,10,6,-1,stitch)
 part(-9,-77,7,4,7,5,leather)
}
export function passengerGrip(id,emit,I,far=false){
 const phone=id==='sitgirl',man=id==='sitman',clerk=id==='sitclerk'
 function join(a,b,count){
  for(let i=0;i<count;i++){
   const j=(i+1)%count
   I.push(a+i,b+j,b+i,a+i,a+j,b+j)
  }
 }
 // Sweep a cuff, forearm or individual digit. Elliptical cross-sections
 // flatten at the knuckles and turn with the palm, without rigid seams.
 function tube(rings,guide,count,animate=false,tone=1){
  if(far)count=4
  let last,side=guide
  const points=rings.map(r=>vec(...r))
  for(let i=0;i<points.length;i++){
   const axis=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
   const u=side.clone().addScaledVector(axis,-side.dot(axis)).normalize()
   side=u
   const v=vec().crossVectors(axis,u)
   const [,,,rx,ry=rx]=rings[i]
   let first
   for(let j=0;j<count;j++){
    const a=j*2*Math.PI/count,A=Math.cos(a),B=Math.sin(a)
    const p=points[i].clone().addScaledVector(u,A*rx).addScaledVector(v,B*ry)
    const n=u.clone().multiplyScalar(A/rx).addScaledVector(v,B/ry).normalize()
    if(i===points.length-1)n.addScaledVector(axis,2).normalize()
    const t=emit(p,n,0,tone*(.98+.044*B),animate)
    if(!j)first=t
   }
   if(i)join(last,first,count)
   last=first
  }
  for(let j=1;j<count-1;j++)I.push(last,last+j,last+j+1)
 }
 for(const s of [-1,1]){
  const elbow=s<0?(phone?220:man?231:237):(phone?221:man?237:248)
  const reach=man?1.05:1
  const y=man?708:717
  const z=man?61:44
  if(phone&&s>0){
   tube([[224,776,26,42,42],[221,712,48,47,39],[211,718,94,42,39],
    [172,739,174,34,31],[126,773,248,25,22],[112,782,260,21,18]],up,6,true)
   // The whole case, screen, thumb and four fingers share one wrist
   // transform, including the tilt into the reader's line of sight.
   const c=Math.cos(.38),si=Math.sin(.38)
   phoneMesh((p,n,m=0,light=1)=>{
    const P=vec(98+p.x,873+c*p.y+si*p.z,292-si*p.y+c*p.z)
    return emit(P,vec(n.x,c*n.y+si*n.z,c*n.z-si*n.y),m,light,true)
   },I,far?2:1)
   continue
  }
  if(phone){
   // The free hand rests along the thigh, palm down.
   tube([[-218,772,33,42,40],[-220,705,48,46,40],[-210,678,97,42,39],
    [-176,634,176,34,32],[-136,604,258,27,21],[-120,600,283,24,19]],vec(1,0,0),6)
   tube([[-136,604,260,24,18],[-118,600,290,36,18],[-101,597,318,34,15],
    [-91,592,332,28,11],[-78,580,far?360:338,far?22:18,6]],vec(1,0,0),6)
   if(far)continue
   for(let i=0;i<4;i++){
    const x=-79-14*i,z=303+8*i
    tube([[x,597,z,8],[x+12,592,z+24,7.8],[x+26,578,z+41-i,6.6],[x+31,571,z+46-i,3]],up,4,false,i%2?.9:1)
   }
   tube([[-96,603,287,11],[-77,599,286,11],[-63,590,290,8],[-60,587,297,4]],up,4)
   continue
  }
  const top=height(id),upper=s>0
  const handY=top-(upper?(clerk?37:man?30:29):(clerk?61:man?85:99))
  const midY=.55*y+.45*handY
  const x=man?138:145
  // The lower hand follows the seam. The thumb turns upward from
  // inside the palm. Lift the elbow slightly on the upper side.
  const fore=face(handY-top)
  const slope=upper?(man?-.03:.14):clerk?-.07:.025
  const at=(dx,dy,depth,w,h=w)=>{
   const yy=dy-slope*dx
   return [s*(x+dx*reach),handY+yy,fore-.24*yy+depth,w*reach,h*reach]
  }
  tube([[s*elbow,y+64,z-21,43,42],[s*(elbow+4),y,z,45,42],
   [s*(elbow-9),midY,z+84,44,40],[s*205,handY,fore-60,36,34],
   [s*190,handY,fore+7,29,26],at(10,0,34,23,21)],up,6)
  if(far){
   tube([at(29,0,26,23,20),at(-21,0,25,36,19),at(-72,2,15,28,11),at(-96,4,7.7,16,6)],up,4)
   continue
  }
  tube([at(29,0,22,22,19),at(4,0,29,25,19),at(-20,1,24,35,18),
   at(-47,1,21,34,15),at(-54,1,18,26,11)],up,6)
  for(let i=0;i<4;i++){
   const offset=(1.5-i)*16.4,r=7.9-.3*i,len=[54,61,55,43][i]
   tube([at(-41,offset*.94,21,r+.6,10),at(-64,offset+2,18,r,8),
    at(-43-len*.79,offset+2,12,6.9),at(-43-len,offset,4.9,3.6)],up,4,false,i%2?.90:1)
  }
  tube([at(-4,16,23,13),at(-19,32,23,12),at(-39,39,15,9),at(-54,39,9,5)],forward,4)
 }
}
