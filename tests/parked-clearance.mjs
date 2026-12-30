// Independently scan the indexed game triangles, not the parking boxes.
import assert from 'node:assert/strict'
import {parkingOf} from './parking.js'
import {packed,ids,streetView} from './foot-scene.js'
import {Ground,lie} from '../js/open.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {OnFoot} from '../js/onfoot.js'
import {parkedScooters} from '../js/parked-scooters.js'
import {Feet} from '../js/feet.js'
import {faceTree,treeOverlap,faceHit,contactProbe,shopSlice} from './mesh-contact.js'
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
const walk=process.argv.includes('--walk')
const drivers=new Map()
const failures=[]
for(const city of ['tp','nfa']){
 const K=TRACKS[city]
 const pk=await packed(K.dir+'folk.png')
 const {slots,p,off,reserve}=parkingOf(pk)
 const total=slots.reduce((n,v)=>n+v[1],0)
 const original=pk.get(pk.h.f),bikes=[]
 const cells=await packed(K.dir+'ground.png')
 const ground=new Feet(cells,new Ground(cells))
 for(const [a,n,id]of slots)for(let i=a;i<a+n;i++){
  const k=8*i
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
 // Check all visible vertices against the walkable area, including
 // the protruding mirror tips. The separate camera and driving fields
 // must not be closed by a parked scooter.
 const view=cells.get(cells.h.Q).slice(),body=cells.get(cells.h.B).slice()
 const paths=walk?approaches(ground,bikes,city):[]
 reserve(ground)
 assert.deepEqual(cells.get(cells.h.Q),view)
 assert.deepEqual(cells.get(cells.h.B),body)
 assert.equal(ground.lens.extra,undefined)
 let near=0,mid=0,worst=-Infinity
 for(let j=0;j<bikes.length;j++){
  const b=bikes[j],left=[]
  const L=prep(b.model[0],0)
  left[0]=L.pose(b)
  const count=L.mesh.p.length/4
  for(let i=0;i<count;i++){
   const d=ground.sd(xyz[3*i],xyz[3*i+2])
   if(d>worst)worst=d
  }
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
 assert.ok(worst<-.14,city+' scooter outside walking mask '+worst)
 if(walk)await walkRows(city,paths,bikes,ground)
 console.log(city,total,'stalls',total-bikes.length,'vacant',near,'close pairs',mid,'distant pairs',failures.length,'contacts')
}
if(failures.length)console.log(JSON.stringify(failures.slice(0,20)))
assert.equal(failures.length,0,'scooter intersections')

// Pick a clear approach from the original 25 cm map. These rows
// include an exposed grip, the ends of two rows and a narrow passage.
function approaches(ground,bikes,city){
 const spots=[]
 for(const i of city==='tp'?[3652,3475,3695]:[2849,2866,2742,2734]){
  const b=bikes.find(q=>q.i===i),mesh=b.model[0]
  prep(mesh,0).pose(b)
  let best=-Infinity,spot
  for(let j=0;j<mesh.p.length/4;j++){
   const x=xyz[3*j],z=xyz[3*j+2],sd=ground.sd(x,z)
   if(sd<=best)continue
   const n={}
   if(!ground.out(x,z,n))continue
   let d=0,ax=x,az=z
   for(;d<3.55;d+=.10){
    const u=x+n.x*d,v=z+n.z*d
    if(ground.sd(u,v)<.28||ground.kind(u,v)===5||abs(ground.y(u,v)-b.y)>.35)break
    ax=u;az=v
   }
   if(d>1){spot={i,x,z,n,ax,az};best=sd}
  }
  assert.ok(spot,city+' lost approach to stall '+i)
  spots.push(spot)
 }
 return spots
}

// Turn each actual drawn mesh into a static surface for contactProbe.
// Use world coordinates relative to its centre, retaining the fork angle.
function surface(b){
 const m=b.model[0],pos=new Float32Array(m.p.length)
 prep(m,0).pose(b)
 for(let j=0,k=0;j<pos.length;j+=4,k+=3){
  pos[j]=xyz[k]-b.x;pos[j+1]=xyz[k+1]-b.y;pos[j+2]=xyz[k+2]-b.z;pos[j+3]=m.p[j+3]
 }
 return {userData:{o:[b.x,b.y,b.z],sc:1,r:2},geometry:{attributes:{position:{array:pos}},index:{array:m.i}}}
}

async function walkRows(city,paths,bikes,ground){
 const hz=Number(process.argv.find(x=>x.startsWith('--hz='))?.slice(5)||30)
 assert.ok(Number.isFinite(hz)&&hz>=20&&hz<=120)
 const step=1/hz,K=TRACKS[city],t=trackFromPack(await packed(K.dir+'world.png'))
 t.dress(K,false);lie(t,ground.g);t.land.feet=ground
 let tests=0,checks=0
 for(const {i,x,z,n,ax,az} of paths){
  const meshes=bikes.filter(q=>hypot(q.x-x,q.z-z)<2.56).map(surface)
  const toward=Math.atan2(-n.z,-n.x),cx=ax+6*n.x,cz=az+6*n.z
  const course=t.locateFull(cx,cz,{}).s
  for(const id of ids){
   if(!drivers.has(id))drivers.set(id,await streetView(id))
   const {view,car,actor,cv,sh}=drivers.get(id)
   view.track=t
   const y=t.land.y(cx,cz)+.5
   const player={...car,x:cx,y,z:cz,psi:toward,vx:0,vz:0,spd:0,r:0}
   cv.pose({x:cx,y,z:cz,psi:toward,th:toward,s:course,d:0,hcg:.5,gx:0,gy:1,gz:0,
    pit:0,rol:0,w:[0,1,2,3].map(()=>({sp:0,st:0,z:0,rot:0,y:0})),st:0,steerIn:0},0)
   cv.g.updateMatrixWorld(true)
   for(const delta of [0,.18,-.18]){
    const w=new OnFoot(view,actor,()=>{},{car:player,traffic:()=>null})
    const l=w.local(ax,az,{})
    assert.ok(w.stood([l.x,l.z,w.psi-toward]))
    const check=contactProbe(w,shopSlice(w,{group:{children:meshes}},{x,z},1.94))
    const context=[city,i,id,delta,hz].join(' ')
    let gap=Infinity
    // Keep pressing into the row for 1.8 s. Release and inspect
    // the transition to rest as the hand passes the hip.
    for(let frame=0;frame<Math.ceil(2.4*hz);frame++){
     const go=frame<Math.ceil(1.8*hz),a=toward-w.cy+delta
     w.move(go?cos(a):0,go?sin(a):0,go,go,go)
     w.step(step)
     sh.uTime.value+=step
     w.draw({},step)
     const d=ground.sd(w.body.x,w.body.z)
     gap=Math.min(gap,hypot(w.body.x-x,w.body.z-z))
     if(d>1.04)continue
     assert.ok(d>.258,context+' crossed a solid')
     const hit=check()
     if(hit)assert.fail(context+' frame '+frame+' '+JSON.stringify(hit))
     checks++
    }
    assert.ok(gap<1.19,context+' cannot approach '+gap)
    w.dispose()
    tests++
   }
  }
 }
 console.log(city,tests,'approaches at',hz,'Hz,',checks,'poses clear')
}
