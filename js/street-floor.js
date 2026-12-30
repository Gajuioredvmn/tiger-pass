// A covered pavement can overlap a sloping street mesh. Its painted
// height, the collision field, and the sole can be on three different
// planes. Measure the top *walkable* face at each mark after spacing.
// Only on loading a surveyed town. No raycasts or uploads per frame.
import {Arcade} from './arcade.js'
const {floor,min,max,abs,sin,cos}=Math
const width=128,cell=4
const middle=7,steps=2*middle+1,unit=.003

// The walking grid is 25 cm wide. It is fine for finding alleys, but
// on a diagonal shutter it can put an entire cuff behind the paint.
// Cache the lower edges of upright panels in the next few metres only.
// The same pass finds the underside of canopies for the follow shot.
function shopFronts(street,meshes){
 // Keep three compact integers per panel. Doing the triangle work
 // once at load avoids a hitch every time the walker crosses a block.
 const parts=[],soffits=[],stands=[]
 for(const mesh of meshes){
  const {o,sc,r,t}=mesh.userData,g=mesh.geometry
  if(!o||!sc||!g?.attributes.aN||!g.index)continue
  const P=g.attributes.position.array,I=g.index.array,N=g.attributes.aN.array
  const edges=[],over=[]
  for(let j=0;j<I.length;j+=3){
   const a=I[j]*4,kind=P[a+3]
   if(!t&&N[a+1]<-120){
    const b=I[j+1]*4,c=I[j+2]*4
    if(P[a+1]===P[b+1]&&P[a+1]===P[c+1]&&
     abs((P[b]-P[a])*(P[c+2]-P[a+2])-(P[b+2]-P[a+2])*(P[c]-P[a]))*sc*sc>.12)
     over.push(j)
    continue
   }
   // Folding menu boards stand below waist height. The two sloping
   // posters are in separate meshes. Each gives the lower outside
   // edge and the footprint up to the hinge, including the side rails.
   if(!t&&kind===28&&N[a+1]>=25&&N[a+1]<=40){
    const b=I[j+1]*4,c=I[j+2]*4
    if(P[a+1]===P[b+1]&&(P[c+1]-P[a+1])*sc>.58){
     const x=o[0]+P[a]*sc,z=o[2]+P[a+2]*sc
     const dx=(P[b]-P[a])*sc,dz=(P[b+2]-P[a+2])*sc
     const h=Math.hypot(dx,dz)
     const u=(P[c]-P[b])*sc,v=(P[c+2]-P[b+2])*sc
     const tilt=u*u+v*v
     if(h>.4&&h<.9&&tilt>.01&&tilt<.2)
      stands.push(x,z,dx,dz,1/(h*h),o[1]+P[a+1]*sc,u,v)
    }
    continue
   }
   // Thin door jambs in an open storefront can stand proud of the
   // shutter. Keep their edges too, without importing every railing.
   const jamb=!t&&kind===1
   if(N[a+1]!==0||(!jamb&&!t&&kind!==0&&kind!==28&&(kind<19||kind>22)))continue
   const b=I[j+1]*4,c=I[j+2]*4
   // Of a pair of triangles, take only the one with a bottom edge.
   const lo=min(P[a+1],P[b+1],P[c+1]),hi=max(P[a+1],P[b+1],P[c+1])
   if((hi-lo)*sc<(jamb?2.1:1.26)||P[a+1]+P[b+1]+P[c+1]!==2*lo+hi)continue
   const i=P[a+1]===hi?b:a,k=P[c+1]===hi?b:c
   const span2=((P[k]-P[i])**2+(P[k+2]-P[i+2])**2)*sc*sc
   if(jamb?span2>.0049&&span2<.04:span2>.0144)
    edges.push(i/4,k/4,hi-lo)
  }
  if(edges.length)parts.push({o,sc,r,P,panels:I.BYTES_PER_ELEMENT>2?Uint32Array.from(edges):Uint16Array.from(edges)})
  if(over.length)soffits.push({o,sc,r,P,I,over:Uint32Array.from(over)})
 }
 street.headroom=canopy(soffits)
 const packed=street.land?.g?.canopy||street.land?.canopy
 if(packed||soffits.length)street.arcade=new Arcade(soffits,packed)
 let cx=Infinity,cz=Infinity
 const walls=[],boards=[]
 function nearby(x,z){
  walls.length=boards.length=0;cx=x;cz=z
  for(let j=0;j<stands.length;j+=8){
   const u=stands[j],v=stands[j+1]
   if(abs(x-u)>9||abs(z-v)>9)continue
   const dx=stands[j+2],dz=stands[j+3],h=stands[j+5]
   const a=stands[j+6],b=stands[j+7]
   const k=1/(a*a+b*b)
   boards.push(u,v,dx,dz,stands[j+4],h-.48,h+.48, u,v,a,b,k,h-.48,h+.48,
    u+dx,v+dz,a,b,k,h-.48,h+.48)
  }
  for(const {o,sc,r,P,panels} of parts){
   if(abs(o[0]-x)>r+7||abs(o[2]-z)>r+7)continue
   for(let j=0;j<panels.length;j+=3){
    const i=panels[j]*4,k=panels[j+1]*4
    const u=o[0]+P[i]*sc,v=o[2]+P[i+2]*sc,dx=(P[k]-P[i])*sc,dz=(P[k+2]-P[i+2])*sc
    if(min(u,u+dx)>x+7||max(u,u+dx)<x-7||min(v,v+dz)>z+7||max(v,v+dz)<z-7)continue
    const y=o[1]+P[i+1]*sc
    walls.push(u,v,dx,dz,1/(dx*dx+dz*dz),y-.61,y+panels[j+2]*sc-1.04)
   }
  }
 }
 // y limits are the range of floor heights from which the player
 // can meet a segment. A person on a bridge clears the menu below.
 function distance(edges,x,y,z,r,normal){
  if(abs(cx-x)>6||abs(cz-z)>6)nearby(x,z)
  let d=r*r
  for(let i=0;i<edges.length;i+=7){
   if(y<edges[i+5]||y>edges[i+6])continue
   const u=x-edges[i],v=z-edges[i+1],a=edges[i+2],b=edges[i+3]
   const t=max(0,min(1,(u*a+v*b)*edges[i+4]))
   const dx=u-t*a,dz=v-t*b,q=dx*dx+dz*dz
   if(q>=d)continue
   d=q
   if(normal){normal.x=dx;normal.z=dz}
  }
  return Math.sqrt(d)
 }
 street.fronts=(x,y,z,r,normal)=>distance(walls,x,y,z,r,normal)
 if(stands.length)street.boards=(x,y,z,r,normal)=>distance(boards,x,y,z,r,normal)
}

// The plan view used by the camera can't tell open sky from an arcade.
// Keep three oriented edges for each nearby downward-facing triangle.
// Lower the lens on approach, before it actually gets under the lip.
function canopy(parts){
 let cx=Infinity,cz=Infinity
 const planes=[]
 function edge(x,z,u,v,sign){
  const dx=u-x,dz=v-z,k=sign/Math.hypot(dx,dz)
  planes.push(dz*k,-dx*k,(dx*z-dz*x)*k)
 }
 function nearby(x,z){
  cx=x;cz=z;planes.length=0
  for(const {o,sc,r,P,I,over} of parts){
   if(abs(o[0]-x)>r+9||abs(o[2]-z)>r+9)continue
   for(const j of over){
    const a=I[j]*4,b=I[j+1]*4,c=I[j+2]*4
    const u=o[0]+P[a]*sc,v=o[2]+P[a+2]*sc
    const s=o[0]+P[b]*sc,t=o[2]+P[b+2]*sc
    const l=o[0]+P[c]*sc,m=o[2]+P[c+2]*sc
    const x0=min(u,s,l),x1=max(u,s,l),z0=min(v,t,m),z1=max(v,t,m)
    if(x0>x+9||x1<x-9||z0>z+9||z1<z-9)continue
    const sign=Math.sign((s-u)*(m-v)-(t-v)*(l-u))
    planes.push(o[1]+P[a+1]*sc,x0,x1,z0,z1)
    edge(u,v,s,t,sign);edge(s,t,l,m,sign);edge(l,m,u,v,sign)
   }
  }
 }
 return (x,y,z,eye)=>{
  if(eye<y+1.61)return eye
  if(abs(x-cx)>4||abs(z-cz)>4)nearby(x,z)
  const p=planes
  for(let j=0;j<p.length;j+=14){
   const h=p[j]
   if(h<y+1.90||h>=eye+.29)continue
   const outside=max(p[j+1]-x,x-p[j+2],p[j+3]-z,z-p[j+4],
    p[j+5]*x+p[j+6]*z+p[j+7],p[j+8]*x+p[j+9]*z+p[j+10],p[j+11]*x+p[j+12]*z+p[j+13])
   if(outside<5){
    const d=max(0,outside-.32)
    eye=min(eye,h-.29+.36*d+.44*max(0,d-2)**2)
   }
  }
  return eye
 }
}

// Index the few thousand points we need, not the triangles of the city.
function pavement(probes,world,props){
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
 for(const p of probes){
  x0=min(x0,p.x);z0=min(z0,p.z);x1=max(x1,p.x);z1=max(z1,p.z)
 }
 const rows=new Array(floor((z1-z0)/cell)+1)
 for(const p of probes){
  const i=floor((p.x-x0)/cell),j=floor((p.z-z0)/cell)
  const row=rows[j]??={l:i,r:i,cells:[]}
  row.l=min(i,row.l);row.r=max(i,row.r)
  p.next=row.cells[i];row.cells[i]=p
 }
 function near([x,,z],r){
  if(x+r<x0||x-r>x1||z+r<z0||z-r>z1)return false
  const f=min(rows.length-1,floor((z+r-z0)/cell))
  const l=floor((x-r-x0)/cell),h=floor((x+r-x0)/cell)
  for(let j=max(0,floor((z-r-z0)/cell));j<=f;j++){
   const row=rows[j]
   if(!row)continue
   for(let i=max(l,row.l);i<=min(h,row.r);i++)if(row.cells[i])return true
  }
  return false
 }
 function scan(P,N,I,origin,k,building){
  const [ox,oy,oz]=origin
  for(let j=0;j<I.length;j+=3){
   const a=I[j]*4
   // 22 shop floor, 26 paving, 27 side road. Skip glass, furniture,
   // walls and thin trim. No pulling a pedestrian up onto an awning.
   if(N[a+1]<115)continue
   if(building&&P[a+3]!==22&&P[a+3]!==26&&P[a+3]!==27)continue
   const b=I[j+1]*4,c=I[j+2]*4
   const ux=(P[b]-P[a])*k,uz=(P[b+2]-P[a+2])*k
   const vx=(P[c]-P[a])*k,vz=(P[c+2]-P[a+2])*k
   const area=ux*vz-uz*vx
   if(abs(area)<(building?1.04:.002))continue
   const uy=(P[b+1]-P[a+1])*k,vy=(P[c+1]-P[a+1])*k
   if(abs(uy*vz-vy*uz)>.31*abs(area)||abs(vy*ux-uy*vx)>.31*abs(area))continue
   const x=ox+P[a]*k,z=oz+P[a+2]*k,y=oy+P[a+1]*k
   const l=floor((x-x0+min(0,ux,vx))/cell),r=floor((x-x0+max(0,ux,vx))/cell)
   const t=max(0,floor((z-z0+min(0,uz,vz))/cell)),f=min(rows.length-1,floor((z-z0+max(0,uz,vz))/cell))
   for(let h=t;h<=f;h++){
    const row=rows[h]
    if(!row||row.r<l||r<row.l)continue
    for(let col=max(l,row.l);col<=min(r,row.r);col++)for(let p=row.cells[col];p;p=p.next){
     const dx=p.x-x,dz=p.z-z,u=(dx*vz-dz*vx)/area
     if(u<0||u>1)continue
     const v=(dz*ux-dx*uz)/area
     if(v<0||u+v>1)continue
     const top=y+uy*u+vy*v
     if(top>p.h&&top-p.y<.56)p.h=top
    }
   }
  }
 }
 // Reuse the high-detail buffers already decoded for this scene.
 for(const kind of ['strip','terrain'])for(const mesh of world.g[kind].children){
  const {o,g,r}=mesh.userData,geo=g[0]
  if(!near(o,r))continue
  scan(geo.attributes.position.array,geo.attributes.aN.array,geo.index.array,o,mesh.matrix.elements[0],false)
 }
 for(const mesh of props.group.children){
  const {o,sc,t,r}=mesh.userData,geo=mesh.geometry
  if(!o||!sc||t||!geo?.attributes.aN||!geo.index||!near(o,r))continue
  scan(geo.attributes.position.array,geo.attributes.aN.array,geo.index.array,o,sc,true)
 }
}

// On both markets a folding table and its four stools are one
// instance. A diner facing the table must stay on the same stool.
// Leave independent benches and the layout of every stall alone.
function placeSettings(street,probes){
 const {base:b,tables,groups,off}=street,settings=[]
 if(!tables)return settings
 const byCell=new Map()
 for(let i=tables.a;i<tables.a+tables.m;i++){
  const j=i*8,x=b[j],z=b[j+2]
  const t={i,x,z,y:b[j+1],c:cos(b[j+3]),s:sin(b[j+3]),people:[]}
  const cell=floor(x)+65536*floor(z)
  if(!byCell.has(cell))byCell.set(cell,[])
  byCell.get(cell).push(t)
 }
 for(const {a,m,kind} of groups)if(kind===4||kind===5)for(let i=a;i<a+m;i++){
  if(off[i]===2)continue
  const j=i*8,x=b[j],y=b[j+1],z=b[j+2],s=sin(b[j+3]),c=cos(b[j+3])
  const cell=floor(x+s*.52)+65536*floor(z+c*.52)
  let nearest=null,d=.48
  for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
   const list=byCell.get(cell+row*65536+col)
   if(!list)continue
   for(const t of list){
    if(abs(y-t.y)>.008||abs(s*t.c-c*t.s)>.012)continue
    const dx=t.x-x,dz=t.z-z,w=abs(c*dx-s*dz)
    if(abs(s*dx+c*dz-.52)<.012&&w<d){d=w;nearest=t}
   }
  }
  if(!nearest)continue
  if(!nearest.people.length){
   const {x,z,s,c,y}=nearest
   nearest.at=probes.length
   for(const side of [-.30,.30])for(const fore of [-.52,.52]){
    probes.push({i:-1,x:x+side*c+fore*s,z:z-side*s+fore*c,y,h:y,next:null})
   }
   settings.push(nearest)
  }
  nearest.people.push(i)
 }
 return settings
}

export function streetFloor(street,world,props){
 if(!world||!props||street.floorReady)return
 const {base:b,pa,groups,off,U}=street,probes=[],lanes=[]
 const mark=(i,d,s,c)=>{
  const j=8*i,y=b[j+1]
  probes.push({i,x:b[j]+s*d,y,z:b[j+2]+c*d,h:y,next:null})
 }
 for(const {a,m,kind} of groups){
  // Chairs, passengers and their supporting objects are authored together.
  if(kind>=4)continue
  for(let i=a;i<a+m;i++){
   if(off[i]===2)continue
   const j=8*i,reach=b[j+4]
   if(reach<=.1){mark(i,0,0,0);continue}
   lanes.push(probes.length)
   const s=sin(b[j+3]),c=cos(b[j+3])
   for(let q=-middle;q<=middle;q++)mark(i,q*reach/middle,s,c)
  }
 }
 const settings=placeSettings(street,probes)
 if(!probes.length)return
 shopFronts(street,props.group.children)
 pavement(probes,world,props)
 for(const t of settings){
  // Set the whole group down together. On a slope the downhill
  // contact limits the lift, so a single high kerb cannot float it.
  const q=t.at
  const rise=min(probes[q].h,probes[q+1].h,probes[q+2].h,probes[q+3].h)-t.y
  if(rise<.009||rise>.34)continue
  for(const i of [t.i,...t.people])pa[i*8+1]=b[i*8+1]+=rise
 }
 const image=U.uLaneY.value.image
 const data=new Uint8Array(steps*width*U.uPos.value.image.height).fill(128)
 for(const p of probes){
  if(p.i<0)continue
  const j=8*p.i
  if(b[j+4]<=.1)b[j+1]=pa[j+1]=p.h
 }
 for(const index of lanes){
  // Bound the grade on both sides of a seam, then smooth the change
  // in grade. Keep the centre exact during a CPU/GPU hand-off.
  const p=probes[index+middle],i=p.i,j=i*8
  const slope=min(.088,.22*b[j+4]/middle)
  const end=index+steps-1
  for(let k=index;k<end;k++)probes[k+1].h=min(probes[k+1].h,probes[k].h+slope)
  for(let k=end;k>index;k--)probes[k-1].h=min(probes[k-1].h,probes[k].h+slope)
  const at=k=>.6*probes[k].h+.2*(probes[max(index,k-1)].h+probes[min(end,k+1)].h)
  b[j+1]=pa[j+1]=at(index+middle)
  for(let q=0;q<steps;q++)data[i*steps+q]=min(255,max(0,128+Math.round((at(index+q)-b[j+1])/unit)))
 }
 image.data=street.laneY=data;image.width=width*steps;image.height=U.uPos.value.image.height
 U.uLaneY.value.needsUpdate=U.uPos.value.needsUpdate=true
 street.floorReady=true
}

export function laneHeight(data,i,progress){
 if(!data)return 0
 const x=middle*(1+max(-1,min(1,progress))),p=min(steps-2,floor(x)),a=i*steps+p
 return unit*(data[a]-128+(x-p)*(data[a+1]-data[a]))
}
export const streetElevation=`
 vec2 sampleAt=vec2(float(q.x*${steps})+.5+${middle}.*(1.+clamp(z/a,-1.,1.)),float(q.y)+.5);
 o.y+=(textureLod(uLaneY,sampleAt/vec2(textureSize(uLaneY,0)),0.).r*255.-128.)*${unit};
`
