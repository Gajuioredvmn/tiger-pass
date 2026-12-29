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
export function numberScooters(rows,pa){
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
 }
}

// Taiwanese step-through references, by axle spacing, tyre dimensions
// and seating layout. Shapes, paint and lamp patterns are original.
// Reference views and figures: https://tw.sym-global.com/{slug}
// slug       wheelbase   front     rear       front disc   stance
const sizes={
 city:    [1.252,.216,.216,.095,1.017,.226,.078], // 2022duke125
 sport:   [1.290,.2294,.2364,.113,1.011,.243,.103], // jetsl158
 tour:    [1.290,.2294,.2364,.113,1.025,.261,.055], // fiddle125
 classic: [1.250,.208,.208,.09,.973,.262,.081], // fiddle-lt
 van:     [1.390,.217,.217,.1025,.995,.255,.043] // 4mica125
}
export function scooterSpec(kind,alt=0){
 const name=kind==='scA'?(alt?'sport':'city'):kind==='scB'?(alt?'tour':'classic'):'van'
 const [wheelbase,fr,rr,disc,h,bar,lean]=sizes[name]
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
 return frame.finalize()
}
