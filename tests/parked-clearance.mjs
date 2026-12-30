// Independently scan the indexed game triangles, not the parking boxes.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {parsePack,fetchBuf} from '../js/pack.js'
import {numberScooters,parkedScooters} from '../js/parked-scooters.js'
import {Feet} from '../js/feet.js'
import {faceTree,treeOverlap,faceHit} from './mesh-contact.js'
const {cos,sin,abs,hypot}=Math
const max=20000*3,xyz=new Float64Array(max*2)
const family=new Map()
function prep(mesh,slot){
 if(!family.has(mesh))family.set(mesh,[])
 const pair=family.get(mesh)
 if(pair[slot])return pair[slot]
 const base=slot*max,rest=new Float32Array(mesh.p.length/4*3),idx=mesh.i
 assert.ok(rest.length<max)
 for(let i=0;i<rest.length;i++)rest[i]=mesh.p[Math.floor(i/3)*4+i%3]*mesh.sc
 const marks=new Uint32Array(idx.length/3)
 for(let i=0;i<marks.length;i++)marks[i]=3*i
 const geo={index:{array:idx},attributes:{position:{array:rest}}}
 const fit=faceTree(geo,Array.from(marks),xyz.subarray(base))
 function pose(b){
  const dx=cos(b.yaw),dz=sin(b.yaw),s=sin(b.angle),c=cos(b.angle)
  const [u,v,w]=mesh.pivot||[0,0,0],[a,d,e]=mesh.axis||[0,0,0]
  for(let j=0,k=0;j<rest.length;j+=3,k+=4){
   let x=rest[j],y=rest[j+1],z=rest[j+2]
   if(mesh.g[k]){
    const l=x-u,m=y-v,n=z-w,h=(a*l+d*m+e*n)*(1-c)
    x=u+l*c+s*(d*n-e*m)+a*h
    y=v+m*c+s*(e*l-a*n)+d*h
    z=w+n*c+s*(a*m-d*l)+e*h
   }
   xyz[base+j]=b.x+b.scale*(dx*x+dz*z)
   xyz[base+j+1]=b.y+b.scale*y
   xyz[base+j+2]=b.z+b.scale*(dx*z-dz*x)
  }
  return fit()
 }
 return pair[slot]={pose,idx,mesh,fit}
}
function clash(L,R,a,b){
 let tag
 const l=L.idx,r=R.idx
 const p=xyz
 const yes=treeOverlap(a,b,(j,k)=>{
  const a=3*l[j],b=3*l[j+1],c=3*l[j+2],d=max+3*r[k],e=max+3*r[k+1],f=max+3*r[k+2]
  if(faceHit(p,a,b,d,e,f)||faceHit(p,b,c,d,e,f)||faceHit(p,c,a,d,e,f)||
     faceHit(p,d,e,a,b,c)||faceHit(p,e,f,a,b,c)||faceHit(p,f,d,a,b,c)){
   tag=[L.mesh.p[l[j]*4+3],R.mesh.p[r[k]*4+3],...p.subarray(a,a+3).map(v=>Math.round(v*1000)/1000)]
   return true
  }
  return false
 })
 return yes&&tag
}
// The fork enters the frame through the steering bearing. Only the
// tyres must be completely free of the surrounding surfaces, at every
// steering angle (including the fixed rear wheel vs the drive case).
for(const [id,t] of [['scA',0],['scB',1],['scB',0],['scA',1],['scC',0]]){
 const mesh=parkedScooters(id,t)[0], tyre=[],body=[],mask=mesh.g,rotors=[],rest=[]
 let fixed=0,moving=0
 for(let j=0;j<mesh.i.length;j+=3){
  const k=4*mesh.i[j],rubber=mesh.p[k+3]===32
  if(rubber)mask[k]?moving++:fixed++
  const group=rubber?tyre:body
  group.push(mesh.i[j],mesh.i[j+1],mesh.i[j+2])
  const part=mesh.p[k+3]===41?rotors:rest
  part.push(mesh.i[j],mesh.i[j+1],mesh.i[j+2])
  for(let d=1;d<=2;d++)assert.equal(mask[k],mask[4*mesh.i[j+d]],'split steering triangle')
 }
 assert.ok(moving>300&&fixed>300)
 // Pads straddle each disc. No part of the housing or spokes should
 // run through its swept braking surface, even on the two-disc model.
 assert.ok(rotors.length>0)
 const disc=prep({...mesh,i:new Uint16Array(rotors)},0),assembly=prep({...mesh,i:new Uint16Array(rest)},1)
 const L=prep({...mesh,i:new Uint16Array(tyre)},0),R=prep({...mesh,i:new Uint16Array(body)},1)
 for(let tick=-19;tick<=19;tick++){
  const pose={x:0,y:0,z:0,scale:1,yaw:0,angle:tick*.02}
  const contact=clash(disc,assembly,disc.pose(pose),assembly.pose(pose))
  assert.ok(!contact,id+t+' brake contact at '+pose.angle+' rad '+contact)
  const hit=clash(L,R,L.pose(pose),R.pose(pose))
  assert.ok(!hit,id+t+' tyre contact at '+pose.angle+' rad '+hit)
 }
}
console.log('Tyres and rotors clear, 5 scooters × 39 steering angles')
const failures=[]
for(const city of ['tp','nfa']){
 const pk=parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../data/'+city+'/folk.png',import.meta.url))).toString('base64')))
 const slots=pk.h.r.slice(7,10).map(([a,n],j)=>[a,n,pk.h.k[7+j].n]),p=pk.get(pk.h.f).slice(),off=new Uint8Array(pk.h.n)
 numberScooters(slots,p,off)
 const total=slots.reduce((n,v)=>n+v[1],0)
 const original=pk.get(pk.h.f),bikes=[]
 let ground
 if(off.includes(2)){
  const cells=parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../data/'+city+'/ground.png',import.meta.url))).toString('base64')))
  ground=new Feet(cells,{})
 }
 for(const [j,[a,n]]of slots.entries())for(let i=a;i<a+n;i++){
  const k=8*i,id=pk.h.k[j+7].n
  // Rendering and the 25 cm map must still agree. Test the envelope
  // of every omitted bike, not just its centre. An empty, reachable
  // space with a solid patch in the middle would snag a pedestrian.
  if(off[i]){
   assert.equal(off[i],2)
   const c=cos(p[k+3]),s=sin(p[k+3])
   for(let x=-.45;x<=.46;x+=.05)for(let z=-1.05;z<=1.06;z+=.05)
    assert.ok(ground.sd(p[k]+c*x+s*z,p[k+2]-s*x+c*z)<-.35,
     city+' omitted street-facing stall '+i)
   continue
  }
  assert.ok(hypot(p[k]-original[k],p[k+2]-original[k+2])<.05)
  assert.ok(abs(p[k+3]-original[k+3])<.226)
  assert.equal(p[k+7],original[k+7])
  bikes.push({i,id,model:parkedScooters(id,i&1),x:p[k],y:p[k+1],z:p[k+2],yaw:p[k+3],angle:p[k+5],scale:p[k+7]})
 }
 assert.ok(bikes.length>.98*total,'too many vacant stalls')
 assert.ok(bikes.filter(v=>abs(v.angle)>.1).length>bikes.length*.5)
 let near=0,mid=0
 for(let j=0;j<bikes.length;j++){
  const b=bikes[j],left=[]
  for(let k=0;k<j;k++){
   const c=bikes[k],x=b.x-c.x,z=b.z-c.z
   if(x*x+z*z>4.9||abs(b.y-c.y)>1.45)continue
   for(const [level,other]of [[0,0],[0,1],[1,0],[1,1],[1,2],[2,1],[2,2]]){
    const L=prep(b.model[level],0),R=prep(c.model[other],1)
    if(!left[level])left[level]=L.pose(b)
    const hit=clash(L,R,left[level],R.pose(c))
    if(hit)failures.push([b.i,c.i,level,other,hit])
    if(!level&&!other)near++
    else mid++
   }
  }
 }
 console.log(city,total,'stalls',total-bikes.length,'vacant',near,'close pairs',mid,'distant pairs',failures.length,'contacts')
}
if(failures.length)console.log(JSON.stringify(failures.slice(0,20)))
assert.equal(failures.length,0,'scooter intersections')
