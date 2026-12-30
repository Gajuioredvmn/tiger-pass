// Taiwanese step-throughs, in metres. +Z faces the shop, the number
// plate faces the road. All trims share the original street instance,
// paint, sun mask, AO, wet reflections and contact shadow. Build once
// per design, not once per parking space.
import {chassis} from './scooter-frame.js'
import {running} from './scooter-running.js'
import {apron} from './scooter-front.js'
import {deck,rearBody} from './scooter-rear.js'

const cache=new Map()
export function parkedScooters(kind,trim=0){
 if(!/^sc[ABC]$/.test(kind))return null
 const alt=trim===1&&kind!=='scC',id=alt?kind+'+':kind
 if(!cache.has(id))cache.set(id,[build(kind,0,alt),build(kind,1,alt),
  alt?parkedScooters(kind)[2]:build(kind,2,false)])
 return cache.get(id)
}

// The original atlas has eight plate variants. Parked types are batched
// separately, so their instance IDs are unrelated even in the same row.
// Choose the least crowded nearby variant once at load time. A stationary
// prop has no walking phase, leaving that texel free for this index.
export function numberScooters(rows,pa,off){
 const parking=[];
 const grid=new Map(),gap=new Float32Array(8);
 const key=(x,z)=>x*65536+z;
 for(const [a,n] of rows)for(let i=a;i<a+n;i++){
  const j=i*8,x=pa[j],z=pa[j+2],u=Math.floor(x/8),v=Math.floor(z/8);
  if(pa[j+4]>.1)continue;
  gap.fill(64);
  for(let m=u-1;m<=u+1;m++)for(let l=v-1;l<=v+1;l++){
   const slots=grid.get(key(m,l));
   if(!slots)continue;
   for(const p of slots){
    const d=(x-pa[p])**2+(z-pa[p+2])**2,k=pa[p+6];
    if(d<gap[k])gap[k]=d;
   }
  }
  let best=(i*5+u+v)&7;
  for(let k=0;k<8;k++)if(gap[k]>gap[best])best=k;
  pa[j+6]=best;
  const cell=key(u,v);
  if(!grid.has(cell))grid.set(cell,[]);
  grid.get(cell).push(j);
  parking.push(i);
 }
 if(off)fitStalls(rows,pa,off,parking)
}

// Taiwanese step-through references, by axle spacing, tyre dimensions
// and seating layout. Shapes, paint and lamp patterns are original.
// Reference views and figures: https://tw.sym-global.com/{slug}
// slug       wheelbase   front     rear       front disc   stance
const sizes={
 city:    [1.252,.216,.216,.095,1.038,.227,.078], // 2022duke125
 sport:   [1.290,.2294,.2364,.134,1.028,.257,.087], // jetsl158
 tour:    [1.290,.2294,.2364,.113,1.029,.255,.055], // fiddle125
 classic: [1.250,.208,.208,.09,.989,.249,.081], // fiddle-lt
 van:     [1.390,.217,.217,.1025,1.017,.249,.043] // 4mica125
}
export function scooterSpec(kind,alt=0){
 const name=kind==='scA'?(alt?'sport':'city'):kind==='scB'?(alt?'tour':'classic'):'van'
 const [wheelbase,fr,rr,disc,h,bar,angle]=sizes[name]
 // With +Z forward, a scooter on its left stand leans towards +X.
 const lean=-angle
 const front=wheelbase*.5
 return {name,front,rear:-front,fr,rr,disc,h,bar,lean,small:fr<.22,
  commute:name==='city',sport:name==='sport',box:name==='van',classic:name==='classic',tour:name==='tour'}
}
function build(kind,level,alt){
 const b=scooterSpec(kind,alt)
 const frame=chassis(b.lean,level)
 running(frame,b)
 deck(frame,b)
 apron(frame,b)
 rearBody(frame,b)
 const mesh=frame.finalize()
 if(!frame.far){
  // Both assemblies turn about the SAME steering-head axis. The frame,
  // cargo, brake hose above the triple tree and basket stay put.
  for(const [a,z]of [[frame.fork,frame.forkEnd],[frame.bars,frame.barsEnd]])
   for(let i=a;i<z;i++)mesh.g[i*4]=255
  const s=-Math.sin(b.lean),c=Math.cos(b.lean),q=(b.bar-b.front)/(b.h-b.fr)
  const d=1/Math.hypot(1,q)
  mesh.pivot=[s*b.fr,c*b.fr,b.front]
  mesh.axis=[s*d,c*d,q*d]
 }
 return mesh
}
// One angle per stall. At both near levels the fork, wheel, disc, guard,
// levers and mirrors turn together. No animation state, matrix array or
// per-bike draw. At the last LOD there are no separate handlebars.
export const parkedTurn=`
uniform vec3 uSteerer,uFork;
vec3 turnPart(vec3 v,float s,float c){
 return v*c+cross(uFork,v)*s+uFork*(dot(v,uFork)*(1.-c));
}
void turnedFork(inout vec3 p,inout vec3 n,float a){
 float c=cos(a),s=sin(a);
 p=uSteerer+turnPart(p-uSteerer,s,c);
 n=turnPart(n,s,c);
}`

// Two rows can meet at a junction. A rotated rectangle for the complete
// bike would reject a slim rear tyre beside a mirror at head height.
// Use distinct volumes for the chassis, rear overhang, front wheel,
// controls and mirrors. The latter two turn with the fork. All coordinates
// are relative to the same packed anchor used by lights and foot blockers.
export function footprint(b,x,y,z,yaw,scale){
 const dx=Math.cos(yaw),dz=-Math.sin(yaw)
 const lean=-Math.sin(b.lean)
 const pieces=[]
 function part(l,r,a,f,bottom,top,angle=0,pivot=0){
  const middle=(l+r)/2,along=(a+f)/2,up=(bottom+top)/2
  const c=Math.cos(angle),s=Math.sin(angle)
  const u=lean*up+c*middle+s*(along-pivot)
  const v=pivot+c*(along-pivot)-s*middle
  pieces.push({x:x+scale*(u*dx-v*dz),z:z+scale*(u*dz+v*dx),
   lo:y+bottom*scale,hi:y+top*scale,w:scale*(r-l)/2,h:scale*(f-a)/2,
   c:dx*c+dz*s,s:dz*c-dx*s})
 }
 const rear=b.rear,front=b.front
 part(-.208,.215,rear-.129,.283,.148,.765)
 part(-.185,.193,rear-.25,-.234,.403,b.sport?.912:.842)
 part(-.141,.155,rear-.302,rear+.072,.178,.493)
 part(-.27,.191,rear-.211,rear+.324,.108,.479)
 part(-.218,.224,.203,front+.064,.45,.884)
 part(.14,.277,-.323,-.133,0,.239)
 if(b.box)part(-.232,.232,-.923,-.484,.69,1.16)
 if(b.classic)part(-.186,.186,.534,.863,.57,.84)
 return angle=>{
  const first=pieces.length
  const a=angle*.907
  part(-.115,.115,front-.26,front+b.fr+.006,0,.456,a,front)
  part(-.202,.202,b.bar-.112,b.bar+.224,b.h-.089,b.h+.112,a,b.bar)
  const w=b.box?.36:b.sport?.341:b.classic?.344:.35
  part(-w,w,b.bar-.074,b.bar-.012,b.h-.049,b.h+.026,a,b.bar)
  part(-w+.012,w-.012,b.bar+.03,b.bar+.081,b.h-.046,b.h+.01,a,b.bar)
  for(const sign of [-1,1]){
   const span=b.sport?.264:b.commute?.273:b.box?.302:b.tour?.294:.289
   const size=b.commute||b.sport?.084:.058,x=sign*span
   part(x-size,x+size,b.bar-.092,b.bar+.016,b.h+.111,b.h+.258,a,b.bar-.081)
  }
  const out=pieces.slice()
  pieces.length=first
  return out
 }
}
const separates=(a,b,x,z,c,s)=>
 Math.abs(x*a.c+z*a.s)>a.w+b.w*c+b.h*s||
 Math.abs(z*a.c-x*a.s)>a.h+b.h*c+b.w*s
function touches(left,right){
 for(const a of left)for(const b of right){
  if(a.lo>b.hi||b.lo>a.hi)continue
  const x=a.x-b.x,z=a.z-b.z
  if(Math.abs(x)>1.56||Math.abs(z)>1.56)continue
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c)
  if(!separates(a,b,x,z,c,s)&&!separates(b,a,x,z,c,s))return true
 }
 return false
}
function fitStalls(rows,pa,off,slots){
 const grid=new Map()
 const key=(x,z)=>x*65536+z
 const families=rows.map(([,,name],j)=>{
  const id=name||['scA','scB','scC'][j]
  return [scooterSpec(id),scooterSpec(id,true)]
 })
 const align=[0,.06,-.06,.12,-.12,.17,-.17,.225,-.225]
 const angles=[-.32,.17,-.134,0,-.21,.245,-.27,.09,0,-.345,.188,.303,-.236,.093,-.083,.139]
 for(const i of slots){
  const j=i*8,x=pa[j],z=pa[j+2],u=Math.floor(x/2.25),v=Math.floor(z/2.25)
  const close=[]
  for(let m=u-1;m<=u+1;m++)for(let l=v-1;l<=v+1;l++){
   const parked=grid.get(key(m,l))
   if(parked)for(const q of parked)if((x-q.x)**2+(z-q.z)**2<5.05)close.push(q)
  }
  const kind=rows.findIndex(([a,n])=>i>=a&&i<a+n)
  const b=families[kind][i&1]
  const a=angles[(i*13+Math.floor(x*7)+Math.floor(z*11))&15]
  // Straighten the machine in a tight row, without scaling the model
  // or changing its parking space. A final small nudge is under a fifth
  // of a 25 cm collision cell. Never nudge across a perpendicular row.
  const yaw=pa[j+3]
  const fit=(side,step)=>{
   const X=Math.fround(x+side*Math.cos(yaw)+step*Math.sin(yaw))
   const Z=Math.fround(z-side*Math.sin(yaw)+step*Math.cos(yaw))
   for(const adjustment of align){
    const heading=Math.fround(yaw+adjustment)
    const shape=footprint(b,X,pa[j+1],Z,heading,pa[j+7])
    for(const turn of [a,a*.48,0,-a*.62,.29,-.314,.363,-.38]){
     const bounds=shape(turn)
     if(close.some(q=>touches(bounds,q.bounds)))continue
     pa[j]=X
     pa[j+2]=Z
     pa[j+3]=heading
     pa[j+5]=turn
     const k=key(Math.floor(X/2.25),Math.floor(Z/2.25))
     if(!grid.has(k))grid.set(k,[])
     grid.get(k).push({x:X,z:Z,yaw:heading,bounds})
     return true
    }
   }
   return false
  }
  if(fit(0,0))continue
  if(close.every(q=>Math.abs(Math.cos(q.yaw-yaw))>.75)&&
    (fit(0,.047)||fit(0,-.047)||fit(.035,0)||fit(-.035,0)))continue
  // Where two rows overlap, leave only the duplicate corner empty.
  off[i]=2
 }
}

// Stamp the final pose once, after the parking solver has adjusted
// the fork and yaw. Use the same geometry for the walk and return path.
export function reserveParking(rows,pa,off,land,claim){
 const field=land?.body
 if(!field?.block||!rows.length)return
 const {x0,z0,bc}=land
 for(const [a,n,id] of rows){
  const shapes=[scooterSpec(id),scooterSpec(id,1)]
  for(let i=a;i<a+n;i++){
   if(off[i])continue
   const j=i*8
   if(pa[j+4]>.1)continue
   const parts=footprint(shapes[i&1],pa[j],pa[j+1],pa[j+2],pa[j+3],pa[j+7])(pa[j+5])
   for(const p of parts){
    claim?.({x:p.x,y:pa[j+1],z:p.z,c:p.c,s:-p.s,side:p.w,depth:p.h})
    const cx=(p.x-x0)/bc-.5,cz=(p.z-z0)/bc-.5
    const u=Math.abs(p.c),v=Math.abs(p.s)
    const edge=p.hi-pa[j+1]>.62?.31:.27
    const W=(p.w+edge)/bc,H=(p.h+edge)/bc
    const dx=u*W+v*H,dz=u*H+v*W
    for(let z=Math.ceil(cz-dz);z<=cz+dz;z++)
     for(let x=Math.ceil(cx-dx);x<=cx+dx;x++){
      const l=x-cx,r=z-cz
      if(Math.abs(p.c*l+p.s*r)<=W&&Math.abs(p.c*r-p.s*l)<=H)field.block(x,z)
     }
   }
  }
 }
}
