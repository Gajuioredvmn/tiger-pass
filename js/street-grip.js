// Same local frame as the spokes. Measure along the rim in metres,
// maintaining a small hollow for the steering tube. The fingertips
// curl over the outside. The thumb returns on the driver's side.
export function wheelHands(add,skin,level,coarse,
 {hub:[X,Y,Z]=[3.95,1.385,-.74],nx=.78801,ny=.61566,radius=.22,at=[.43,.43]}={}){
 const cos=Math.cos,sin=Math.sin
 for(const side of [-1,1]){
  function point(u,r,t,a,b,c,light){
   const angle=at[side>0?1:0]+u/radius,ca=cos(angle),sa=sin(angle)
   const x=side*ca*(radius+r),y=sa*(radius+r)
   const normal=side*(b*ca-a*sa),up=b*sa+a*ca
   const p=[X+ny*y+nx*t,Y+nx*y-ny*t,Z+x]
   const n=[ny*up+nx*c,nx*up-ny*c,normal,light]
   return add(p,n,[u,r,t],skin,0,0,-1,0)
  }
  function strip(rows,count){
   let prev
   for(const [u,r,t,w,d,angle,light] of rows){
    const A=cos(angle),B=sin(angle),ring=[]
    for(let j=0;j<count;j++){
     const a=j*2*Math.PI/count,c=cos(a),s=sin(a)
     const k=1/Math.hypot(d*c,w*s)
     ring.push(point(u+w*c,r+d*s*A,t+d*s*B,d*c*k,w*s*A*k,w*s*B*k,light))
    }
    if(prev)for(let j=0;j<count;j++){
     const i=(j+1)%count
     level.push(prev[j],prev[i],ring[i],prev[j],ring[i],ring[j])
    }
    prev=ring
   }
  }
  strip([
   [-.026,.010,-.080,.030,.026,-.2,.64],
   [-.011,.012,-.057,.038,.024,-.51,.77],
   [-.003,.020,-.036,.043,.017,-.79,.87],
   [.000,.029,-.017,.041,.012,-.45,.94],
   [.000,.029,-.005,.038,.008,-.19,.92],
  ],coarse?6:10)
  // The second LOD keeps a separate thumb and a single curved grip.
  for(let j=0;j<(coarse?1:4);j++){
   const root=coarse?0:[.030,.0096,-.0106,-.0294][j]
   const size=coarse?.009:[.0095,.0099,.0093,.0083][j]
   const rows=[]
   for(const [arc,k,shade] of [
    [-.48,.97,.84],[.03,1,.98],[.62,1,.96],[1.18,.96,.91],
    [1.78,.89,.81],[2.32,.86,.75],[2.73,.75,.67],[2.91,.29,.6]
   ]){
    const a=arc*[.97,1.03,.96,.81][j],r=.0271
    rows.push([root-.002*a,r*cos(a),r*sin(a),coarse?.037*k:size*k,size*k,a,shade])
   }
   strip(rows,coarse?5:6)
  }
  strip([
   [.014,-.002,-.047,.015,.014,-1.21,.8],
   [.026,-.016,-.034,.014,.013,-1.75,.88],
   [.032,-.026,-.019,.012,.011,-2.47,.94],
   [.034,-.031,-.005,.011,.011,-2.95,.91],
   [.034,-.032,.002,.007,.005,-3.22,.74]
  ],coarse?4:7)
 }
}

// hub in chassis metres, nx is the forward component of the unit column.
// The faces are separate batches, but these stay on the body so they
// inherit its parked/empty and mirror behaviour, without extra draws.
function mount(x,y,z,nx,radius,left,right){
 return {hub:[x,y,z],nx,ny:Math.sqrt(1-nx*nx),radius,at:[left,right]}
}
const car=mount(.242,.894,-.36,.92718,.172,.30,.38)
const sport=mount(.313,1.026,-.36,.92718,.172,.30,.38)
const van=mount(1.06,.995,-.36,.92718,.172,.46,.46)
const flat=mount(1.501,1.04,-.36,.92718,.185,.46,.46)
const tractor=mount(3.262,1.872,-.529,.7381,.195,.37,.43)
const field=mount(.420,1.120,0,.573576,.185,.39,.46)
export const column={
 sedan:car,taxi:car,police:car,suv:sport,pickup:sport,
 hatch:mount(.217,.868,-.36,.92718,.172,.30,.38),van,amb:van,
 truck:flat,reefer:flat,veg:flat,canvas:flat,farm:field,
 container:tractor,lorry:tractor,reeferL:tractor,mixer:tractor,dumper:tractor,garbage:tractor
}

// The near body is compressed to four shorts plus a signed byte normal.
// Material indices fit in seven bits. Bit 7 identifies parts that follow
// the steering column, including the cuffs and the last row of each sleeve.
export function roadGrip(mesh,mats,s,rig){
 const {hub:[x,y,z],nx,ny,radius:R,at}=rig
 const g=mesh.geometry,P=g.attributes.position,N=g.attributes.aN,I=g.index
 const skin=mats.indexOf('skin'),glove=mats.indexOf('glove'),black=mats.indexOf('black')
 const old=(rig===field||rig===tractor||rig===flat)?black:mats.indexOf('leather')
 const bars=rig===field?mats.indexOf('steel'):rig===tractor?mats.indexOf('metal'):-1
 const xyz=[],norm=[],rim=[],hands=[],wrists=[new Set(),new Set()]
 function add([a,b,c],[i,j,k,v],_,mat){
  const index=P.count+xyz.length/4,d=127/Math.hypot(i,j,k)
  xyz.push(Math.round(a/s),Math.round(b/s),Math.round(c/s),mat+128)
  norm.push(Math.round(i*d),Math.round(j*d),Math.round(k*d),Math.round(127*v))
  return index
 }
 // Replace the rough decimated torus and its old spokes. The new
 // grip has a circular 14 mm section radius. No triangle can bridge the grip opening.
 function inside(i,tube){
  const a=P.getX(i)*s-x,b=P.getY(i)*s-y,c=P.getZ(i)*s-z
  if(Math.abs(nx*a-ny*b)>.032||Math.abs(c)>.23)return false
  const r=Math.hypot(ny*a+nx*b,c)
  return tube?Math.abs(r-R)<.029:r<.23
 }
 for(let i=0;i<mesh.frame;i+=3){
  const a=I.array[i],b=I.array[i+1],c=I.array[i+2],m=P.getW(a),tube=m===old
  if((tube||m===bars)&&inside(a,tube)&&inside(b,tube)&&inside(c,tube))continue
  rim.push(a,b,c)
 }
 for(let i=mesh.frame;i<I.count;i+=3){
  const a=I.array[i],b=I.array[i+1],c=I.array[i+2],m=P.getW(a)
  if((m===skin||m===glove)&&P.getX(a)*s>x-.2)continue
  hands.push(a,b,c)
  for(const j of [a,b,c]){
   if(P.getX(j)*s>x-.15&&P.getY(j)*s>y-.07)
    wrists[P.getZ(j)*s>z?1:0].add(j)
  }
 }
 // A redesigned pack should keep its own hands until it has a fitting.
 if(mats.length>128||P.count+960>65535||wrists.some(v=>v.size!==30)||mesh.frame-rim.length<120*3||
    I.count-mesh.frame-hands.length!==208*3)return
 function point(a,b,t,da,db,dt,mat){
  return add([x+ny*b+nx*t,y+nx*b-ny*t,z+a],
   [ny*db+nx*dt,nx*db-ny*dt,da,.91],0,mat)
 }
 function surface(n,k,make,wrap){
  const base=P.count+xyz.length/4
  for(let i=0;i<n;i++)for(let j=0;j<k;j++){
   make(i*2*Math.PI/n,j)
   if(j===k-1&&!wrap)continue
   const a=base+i*k,b=base+(i+1)%n*k,h=(j+1)%k
   rim.push(a+j,b+j,a+h,a+h,b+j,b+h)
  }
 }
 surface(28,6,(a,j)=>{
  const b=(j+.5)*Math.PI/3,h=Math.cos(b),d=Math.sin(b)
  const c=Math.cos(a),u=Math.sin(a),r=R+.014*h
  point(c*r,u*r,.014*d,c*h,u*h,d,old)
 },true)
 // Horn button and three slender spoke blades. The old wheel bearings
 // remain on the chassis, even in an empty parked car.
 const hub=[[0,-.028],[.043,-.028],[.052,-.021],[.052,.026],[.032,.04],[0,.04]]
 surface(12,hub.length,(a,j)=>{
  const [r,t]=hub[j],c=Math.cos(a),u=Math.sin(a),side=j===2||j===3
  point(c*r,u*r,t,side?c:0,side?u:0,side?0:j>2?1:-1,black)
 })
 for(const angle of [-.23,Math.PI+.23,Math.PI*1.5]){
  const c=Math.cos(angle),u=Math.sin(angle)
  surface(6,2,(a,j)=>{
   const r=j?R-.005:.038,w=Math.cos(a),d=Math.sin(a),b=w*(j?.012:.024)
   point(c*r-u*b,u*r+c*b,.009*d,-u*w,c*w,d,bars<0?black:bars)
  })
 }
 wheelHands((p,n,uv,m)=>add(p,[n[0],n[1],n[2],-n[3]],uv,m),skin,hands,false,rig)
 function extend(attr,newData){
  const existing=attr.array,v=new existing.constructor(existing.length+newData.length)
  v.set(existing);v.set(newData,existing.length)
  return new attr.constructor(v,4,attr.normalized)
 }
 const pos=extend(P,xyz)
 for(let side=0;side<2;side++){
  // The exported ends are two 8-point cloth rings, and two 7-point
  // cuff rings. Follow the centre of the wrist, not the visible knuckles.
  const sleeve=[...wrists[side]].sort((a,b)=>a-b)
  const a=at[side]-.026/R,r=R+.010,t=-.078
  const end=[x+ny*Math.sin(a)*r+nx*t,y+nx*Math.sin(a)*r-ny*t,z+(side?1:-1)*Math.cos(a)*r]
  const scale=P.array
  for(const [from,to] of [[0,8],[8,16],[16,23],[23,30]]){
   const ids=sleeve.slice(from,to)
   if(ids[to-from-1]-ids[0]!==ids.length-1)return
   const tip=from===8||from===23
   for(let d=0;d<3;d++){
    const center=ids.reduce((v,i)=>v+scale[4*i+d],0)/ids.length
    const bias=(end[d]-(d===0?(tip?0:.037):d===1?(tip?0:.014):0))/s
    for(const k of ids)pos.array[4*k+d]=Math.round(bias+(scale[4*k+d]-center)*(tip?.78:.92))
   }
   for(const k of ids)pos.setW(k,P.getW(k)+128)
  }
 }
 g.setAttribute('position',pos);g.setAttribute('aN',extend(N,norm))
 const out=new I.array.constructor(rim.length+hands.length)
 out.set(rim);out.set(hands,rim.length)
 g.setIndex(new I.constructor(out,1))
 mesh.frame=rim.length
}
