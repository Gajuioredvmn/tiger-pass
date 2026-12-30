// One indexed surface per design at each viewing distance. Rider-left is +X,
// up +Y and the front wheel points towards +Z. All coordinates in m.
// No scene graph per parked vehicle. Slot 1 tints the factory paint,
// slot 10 inherits the town's plate atlas and space-specific plate ID.
export const turn=2*Math.PI
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)}
const power=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p)
export const slide=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
export const fade=(m,v)=>[Math.round(m[0]*v),Math.round(m[1]*v),Math.round(m[2]*v),m[3],m[4],m[5]]
export const paint=[255,255,255,1,.26,30],shade=[169,178,188,1,.33,30],ivory=[223,221,211,0,.31,30]
export const seam=[16,18,22,0,.82,43],trim=[44,47,53,0,.61,43],boot=[32,34,38,0,.77,43],black=[25,27,31,0,.55,43]
export const rim=[57,61,67,0,.37,38],brushed=[112,118,124,0,.39,38],chrome=[192,200,206,0,.18,38],gold=[168,129,70,0,.34,38]
export const reflector=[185,206,216,0,.15,33],red=[229,37,32,0,.19,34],amber=[247,139,24,0,.2,34]
export const tyre=[28,29,33,0,.91,32],plate=[255,255,255,10,.65,8],mirror=[128,155,172,0,.13,4]
export const lens=[186,203,210,0,.15,40],clocks=[69,80,86,0,.19,39]
export const leather=[43,41,42,0,.58,31],tan=[82,54,43,0,.57,31]
export const disk=[125,131,136,0,.35,41]
export function chassis(lean,detail){
 const near=detail===0,far=detail===2,cos=Math.cos(lean),sin=Math.sin(lean)
 const p=[],n=[],c=[],u=[],i=[]
 let side=1
 const vertex=(v,N,m,s=.5,t=.5)=>{
  const k=p.length/4
  const [l,y,z]=v,[r,b,d]=N,x=l*side,a=r*side
  p.push(Math.round((cos*x-sin*y)*1e4),Math.max(0,Math.round((sin*x+cos*y)*1e4)),Math.round(z*1e4),m[5])
  n.push(Math.round((cos*a-sin*b)*127),Math.round((sin*a+cos*b)*127),Math.round(d*127),Math.round(m[4]*127))
  c.push(m[0],m[1],m[2],m[3])
  u.push(Math.round(s*32000),Math.round(t*32000))
  return k
 }
 // Indexed grids, with optional radial or body-space UVs. Use the
 // same vertices for inlay borders as their host panels, even on LOD1.
 function skin(rows,m,closed=false,uv=null,ends=0){
  const count=rows[0].length,last=rows.length-1
  for(let k=0;k<=last;k++){
   const line=rows[k],front=rows[Math.min(last,k+1)],back=rows[Math.max(0,k-1)]
   for(let j=0;j<count;j++){
    const lo=closed?(j+count-1)%count:Math.max(0,j-1),hi=closed?(j+1)%count:Math.min(count-1,j+1)
    const normal=unit(cross(sub(line[hi],line[lo]),sub(front[j],back[j])))
    const at=vertex(line[j],normal,m,...(uv?uv(line[j],j,k):[j/(count-1),k/last]))
    if(k&&(closed||j)){
     const a=j?at-1:at+count-1
     i.push(a-count,at-count,at,a-count,at,a)
    }
   }
  }
  if(ends&1)cap(rows[0].slice().reverse(),m)
  if(ends&2)cap(rows[last],m)
 }
 function cap(line,m,uv){
  const count=line.length,start=p.length/4
  const normal=unit(cross(sub(line[Math.floor(count/3)],line[0]),sub(line[Math.floor(2*count/3)],line[0])))
  for(const v of line)vertex(v,normal,m,...(uv?uv(v):[.5,.5]))
  for(let j=1;j<count-1;j++)i.push(start,start+j,start+j+1)
 }
 function quad(a,b,d,e,m){
  const N=unit(cross(sub(b,a),sub(d,a)))
  const v=vertex(a,N,m,0,0)
  vertex(b,N,m,1,0);vertex(d,N,m,1,1);vertex(e,N,m,0,1)
  i.push(v,v+1,v+2,v,v+2,v+3)
 }
 function panel(x,y,z,w,h,m,lean=0,dir=1){
  const a=w*.5*dir,b=h*.5,k=lean*b
  quad([x-a,y-b,z-k],[x+a,y-b,z-k],[x+a,y+b,z+k],[x-a,y+b,z+k],m)
 }
 // Super-ellipse sections transverse to height. A fore/aft change of
 // pitch allows the tank, pillion, nose and tail to taper independently.
 function volume(rows,m,pow=.66,sides=near?12:far?5:7,ends=3){
  const rings=rows.map(([y,z,w,r,pitch=0,x=0])=>Array.from({length:sides},(_,j)=>{
   const a=turn*(j+(sides%4===0?.5:0))/sides
   const d=-power(Math.sin(a),pow)
   return [x+w*power(Math.cos(a),pow),y+d*pitch,z+r*d]
  }))
  skin(rings,m,true,null,ends)
  return rings
 }
 // Profile along z. Sections are z, bottom, top, half width, and
 // optional offset from vehicle centre. The seat seam follows this exact loft.
 function loft(rows,m,pow=.7,sides=near?10:6,ends=3,uv=null){
  const rings=rows.map(([z,b,t,w,x=0])=>Array.from({length:sides},(_,j)=>{
   const a=turn*j/sides
   return [x+w*power(Math.cos(a),pow),(t+b+(t-b)*power(Math.sin(a),pow))*.5,z]
  }))
  skin(rings,m,true,uv,ends)
  return rings
 }
 // A lathe around a line. Seams and spring rings share one axis.
 function lathe(a,b,profile,m,sides=near?6:4,ends=0){
  const axis=unit(sub(b,a)),v=unit(cross(axis,Math.abs(axis[0])>.88?[0,1,0]:[1,0,0])),w=cross(axis,v)
  const rings=profile.map(([h,r])=>{
   const ctr=slide(a,b,h)
   return Array.from({length:sides},(_,k)=>{
    const t=turn*k/sides
    return ctr.map((x,j)=>x+r*(v[j]*Math.cos(t)+w[j]*Math.sin(t)))
   })
  })
  skin(rings,m,true,null,ends)
 }
 const tube=(a,b,r,m,sides=near?6:4,r2=r,ends=0)=>lathe(a,b,[[0,r],[1,r2]],m,sides,ends)
 // Sweep *one* strip along a curve. No rods hanging off the panels.
 function bead(path,r,m,sides=4,ends=0){
  const rows=[]
  let v
  for(let j=0;j<path.length;j++){
   const axis=unit(sub(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)]))
   const w=unit(cross(axis,v||(Math.abs(axis[1])<.9?[0,1,0]:[1,0,0])))
   v=cross(w,axis)
   rows.push(Array.from({length:sides},(_,k)=>{
    const t=turn*k/sides
    return path[j].map((x,h)=>x+r*(v[h]*Math.cos(t)+w[h]*Math.sin(t)))
   }))
  }
  skin(rows,m,true,null,ends)
 }
 function finalize(){
  return {sc:.0001,p:new Int16Array(p),n:new Int8Array(n),c:new Uint8Array(c),u:new Int16Array(u),g:new Uint8Array(p.length),i:new Uint16Array(i)}
 }
 // Work from the other side of the YZ plane for one subassembly.
 // Reflect its normals and winding together, before stand lean is baked in.
 function reflected(emit){
  const start=i.length
  side=-1
  emit()
  side=1
  for(let k=start;k<i.length;k+=3){
   const b=i[k+1]
   i[k+1]=i[k+2];i[k+2]=b
  }
 }
 return {near,far,reflected,vertices:()=>p.length/4,skin,cap,quad,panel,volume,loft,lathe,tube,bead,finalize}
}
