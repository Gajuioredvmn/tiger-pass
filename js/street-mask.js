import {streetFaces} from './town-head.js'

// Pleated cloth. Distances in the same local millimetres as the head guides.
// Measured from the eye line: drop, depth, half width, drop/depth at the seam.
// The lower edge returns underneath the chin. Its sides angle up to the ears.
const rows=[
 [14,120,93,31,37],[24,129,93,38,37],[38,134,92,45,36],
 [51,131,91,47,35],[77,124,90,60,33],[103,118,87,70,32],
 [124,114,82,78,32],[139,102,72,84,33],[147,81,63,90,35],
 [143,54,57,95,36]
]
const levels=[
 [0,1,2,3,4,5,6,7,8,9],[0,2,4,6,8,9],[0,2,5,8,9]
]
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]

export function fitMask(a,l,level){
 if(!streetFaces(a).some(f=>f===24||f===33))return l
 const short=a.n.startsWith('rideW'),wide=a.n==='courier'
 const cols=[16,8,4][level],lines=levels[level]
 const pos=[],uv=[],norm=[],idx=[]
 const base=l.p.length/4
 const strip=(k,stride)=>{
  idx.push(k-stride-1,k-1,k,k-stride-1,k,k-stride)
 }
 for(const r of lines){
  let [drop,z,w,side,back]=rows[r]
  if(short){
   drop-=Math.max(0,Math.min(4,r-4))*3.3
   z-=r<4?5:7
   w-=2
  }
  // More room around the delivery rider's jaw and chin.
  if(wide){w+=7;back+=4;z+=4}
  for(let j=0;j<=cols;j++){
   const t=2*j/cols-1,arc=t*1.43
   const x=w*Math.sin(arc)/Math.sin(1.43)
   const corner=(1-Math.cos(arc))/(1-Math.cos(1.43))
   const y=drop+(side-drop)*t*t
   // Four low-detail facets cut inside a curved jaw at the diagonal.
   // Give the lower pleat a little extra room in that mesh only.
   const ease=level===2&&r>=5&&r<=8?(wide?10:4)*(1-t*t):0
   pos.push([x,-y,z+(back-z)*corner+ease])
   uv.push([j/cols,r/9,0])
   if(r&&j)strip(base+pos.length-1,cols+1)
  }
 }
 for(let i=0;i<pos.length;i++){
  const col=i%(cols+1),row=Math.floor(i/(cols+1))
  const across=diff(pos[col===cols?i:i+1],pos[col?i-1:i])
  const up=diff(pos[row?i-cols-1:i],pos[row===lines.length-1?i:i+cols+1])
  norm.push(cross(across,up))
 }
 if(level<2)for(const s of [-1,1]){
  const at=s<0?0:cols
  const upper=pos[at],lower=pos[at+(lines.length-1)*(cols+1)]
  const ear=wide?110:104
  const loop=[upper,[s*ear,-9,16],[s*(ear+1),6,2],[s*ear,9,-19],
   [s*(ear-5),-19,-32],[s*(ear-6),-45,-12],[s*(ear-14),-63,6],lower]
  for(let j=0;j<loop.length;j++){
   const [x,y,z]=loop[j]
   const d=diff(loop[Math.min(j+1,loop.length-1)],loop[Math.max(0,j-1)])
   const k=2.4/Math.hypot(d[1],d[2])
   for(const side of [-k,k]){
    pos.push([x,y-d[2]*side*s,z+d[1]*side*s])
    norm.push([s,0,.18])
    uv.push([0,0,1])
   }
   if(j)strip(base+pos.length-1,2)
  }
 }
 const size=l.p.length+pos.length*4
 const p=new Int16Array(size),g=new Uint8Array(size),n=new Int8Array(size)
 const hair=new Uint8Array(size),i=new Uint16Array(l.i.length+idx.length)
 p.set(l.p);g.set(l.g);n.set(l.n);hair.set(l.hair)
 i.set(l.i);i.set(idx,l.i.length)
 for(let j=0;j<pos.length;j++){
  const off=l.p.length+j*4,scale=127/Math.hypot(...norm[j])
  for(let c=0;c<3;c++){
   p[off+c]=Math.round((a.head[c]+pos[j][c]*.001)/l.sc)
   n[off+c]=Math.round(scale*norm[j][c])
   hair[off+c]=Math.round(255*uv[j][c])
  }
  p[off+3]=15;n[off+3]=111
  g[off]=5;g[off+1]=255;g[off+3]=200
 }
 return {p,g,n,hair,i,t:i.length/3,ts:l.ts||l.t,sc:l.sc}
}
