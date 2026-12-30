// Look for overlapping marks *once*, when the street loads. The local
// simulation can then start from a clear pose without pushing people
// apart as the camera approaches. Never move a stool or a vendor's stall.
import {roomFor,laneRoom} from './street-motion.js'
import {streetGap} from './feet.js'
const {sin,cos,abs,min,max,hypot,floor}=Math
const gridSize=3
const apart=(a,b,x,z,c,s)=>
 abs(a.c*x-a.s*z)>a.side+c*b.side+s*b.depth||
 abs(a.s*x+a.c*z)>a.depth+c*b.depth+s*b.side
function clash(a,b){
 if(abs(a.y-b.y)>1.6)return false
 const x=a.x-b.x,z=a.z-b.z
 const c=abs(a.c*b.c+a.s*b.s),s=abs(a.s*b.c-a.c*b.s)
 return !apart(a,b,x,z,c,s)&&!apart(b,a,x,z,c,s)
}
function mark(street,i,kind){
 const {base:b,cast,actors}=street
 const p=i*8,k=b[p+7],s=sin(b[p+3]),c=cos(b[p+3])
 const name=actors?.[cast?.[i]]?.n
 const a=b[p+4],seat=kind>=4
 // Two diners face each other at 1.04 m, and share benches only
 // .56 m apart. A circle including the tips of the shoes is too wide.
 const center=k*(seat?.11:a>.1?0:.077)
 const width=seat?.271:a>.1?laneRoom(name):name==='child'?.425:name==='porter'?.379:.347
 return {i,p,k,s,c,a,name,y:b[p+1],x:b[p]+center*s,z:b[p+2]+center*c,
  side:k*width,depth:a+k*(seat?.37:a>.1?.572:.357)}
}

export function arrangeStreet(street,land,park){
 if(street.family)return
 const {groups,base,da,off,pa}=street
 const family=street.family=new Int32Array(off.length).fill(-1)
 const grid=new Map(),vendors=[],chairs=[],adults=[],kids=[],paths=[],people=[]
 // A box covers the entire walk, including both turns. Nearby streets
 // can be on different levels. Leave their pedestrian paths independent.
 function space(p,save=false){
  const dx=abs(p.c)*p.side+abs(p.s)*p.depth,dz=abs(p.s)*p.side+abs(p.c)*p.depth
  const x0=floor((p.x-dx)/gridSize),x1=floor((p.x+dx)/gridSize)
  const z0=floor((p.z-dz)/gridSize),z1=floor((p.z+dz)/gridSize)
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const id=x*65536+z,cell=grid.get(id)
   if(save){
    if(cell)cell.push(p)
    else grid.set(id,[p])
   }else if(cell)for(const q of cell)if(clash(p,q))return false
  }
  return true
 }
 // Reserve handlebars, mirrors and baskets before fitting a queue
 // or a walking lane. The grid is discarded once all marks are set.
 park?.(q=>space(q,true))
 for(const {kind,a,m} of groups){
  if(kind>=6)continue
  for(let i=a;i<a+m;i++){
   if(off[i]===2)continue
   const job=da[i*16+3]>>3
   const q=mark(street,i,kind)
   const group=kind>=4?chairs:job===1||job===2||job===8?vendors:
    job===6?kids:job===7?adults:q.a>.1?paths:people
   group.push(q)
  }
 }
 for(const q of vendors)space(q,true)
 for(const q of chairs){
  if(space(q))space(q,true)
  else off[q.i]=2
 }

 // Check clearance along the original patch too. Some markets sit
 // under an awning where the player collision grid is deliberately
 // closed, so do not simply move a customer to the nearest open road.
 function tryAt(q,x,z,a=q.a){
  const dx=x-q.x,dz=z-q.z,b={...q,x,z,a,depth:q.depth+a-q.a}
  if(!space(b))return
  if(!land||abs(dx)+abs(dz)<.00001)return b
  const count=Math.ceil(a*3)
  for(let i=-count;i<=count;i++){
   const t=count?a*i/count:0
   const X=base[q.p]+t*q.s,Z=base[q.p+2]+t*q.c
   const grade=land.y(X+dx,Z+dz)-land.y(X,Z)
   if(abs(grade)>.12||streetGap(land,X+dx,Z+dz,true)<min(.29,streetGap(land,X,Z,true)-.025))return
   if(land.kind(X+dx,Z+dz)===5&&land.kind(X,Z)!==5)return
   if(!i&&abs(land.y(X,Z)-q.y)<.23)b.y+=grade
  }
  return b
 }
 function keep(q,b){
  space(b,true)
  const p=q.p
  base[p]+=b.x-q.x;base[p+2]+=b.z-q.z;base[p+1]=b.y
  base[p+4]=b.a
  for(let j=0;j<5;j++)pa[p+j]=base[p+j]
 }

 // The authored child and accompanying adult share a phase, even
 // when stored under different mesh groups. Widen their stance as
 // a pair; use more of the open side if the other is against a wall.
 for(const q of kids){
  const r=adults.find(b=>family[b.i]<0&&base[b.p+6]===base[q.p+6]&&
    hypot(b.x-q.x,b.z-q.z)<.9&&abs(b.y-q.y)<.24)
  if(!r){people.push(q);continue}
  const dx=base[q.p]-base[r.p],dz=base[q.p+2]-base[r.p+2]
  const side=Math.sign(dx*r.c-dz*r.s)||1
  const width=roomFor(r.name,r.k)+roomFor(q.name,q.k)
  // When two families meet at the same stall, first try the looser
  // stance, then bring each child closer within the two swept radii.
  arrange:for(const gap of [.066,.047,.029]){
   const u=r.c*side*(width+gap)-dx,v=-r.s*side*(width+gap)-dz
   for(const shift of [0,.213,-.213,.45,-.45,.69,-.69])for(const share of [.5,.08,.92,0,1,.29,.71]){
    const a=tryAt(q,q.x+u*share+shift*r.s,q.z+v*share+shift*r.c)
    const b=tryAt(r,r.x-u*(1-share)+shift*r.s,r.z-v*(1-share)+shift*r.c)
    if(!a||!b||clash(a,b))continue
    family[q.i]=r.i;family[r.i]=q.i
    keep(q,a);keep(r,b)
    break arrange
   }
  }
  if(family[q.i]<0)people.push(q)
 }
 for(const q of adults)if(family[q.i]<0)people.push(q)
 function stand(q){
  let b=space(q)?q:null
  for(let d=1;!b&&d<=11;d++)for(let j=0;j<12;j++){
   const angle=j*Math.PI/6
   b=tryAt(q,q.x+.125*d*cos(angle),q.z+.125*d*sin(angle))
   if(b)break
  }
  if(b)keep(q,b)
  else off[q.i]=2
 }
 for(const q of people)stand(q)

 // Reserve the long routes first. Try parallel lanes before changing
 // the end of a route. No recurring path search on the phone.
 function lane(q){
  if(space(q))return q
  for(const f of [1,.88,.72,.54,.36,.21]){
   const a=q.a*f
   if(a<.95)break
   for(const d of [0,.115,-.115,.235,-.235,.39,-.39,.58,-.58,.785,-.785,.96,-.96]){
    for(const dir of [0,1,-1]){
     const slide=(q.a-a)*dir
     const b=tryAt(q,q.x+q.c*d+q.s*slide,q.z-q.s*d+q.c*slide,a)
     if(b)return b
     if(f===1)break
    }
   }
  }
 }
 for(const q of paths.sort((a,b)=>b.a-a.a)){
  const b=lane(q)
  if(b)keep(q,b)
  else stand({...q,a:0,depth:.4*q.k})
 }
 street.fitPaths?.()
 if(street.U)street.U.uPos.value.needsUpdate=true
}
