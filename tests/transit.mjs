// Actual street packs. Verify each cabin contains a single crew, that
// seated people do not spend slots reserved for pedestrians or riders,
// and that the scooter meshes change detail without losing instances.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {TrafficView,join} from '../js/traffic-view.js'
import {KIND} from '../js/traffic.js'
import {buildCrowd} from '../js/crowd.js'
import {sharedUniforms} from '../js/env.js'
import {buildFolk} from '../js/folk.js'
import {lookOutside,localBoard,driverSeat,driverStyle} from '../js/bus-crew.js'
import {parkedScooters} from '../js/parked-scooters.js'
import * as T from '../lib/three.module.min.js'
const read=async f=>parsePack(await fetchBuf('data:image/png;base64,'+
 (await readFile(new URL('../data/'+f+'.png',import.meta.url))).toString('base64')))
const data=join(await read('cars/street'),await read('cars/street2'))
const sh=sharedUniforms(),atlas={},people=buildCrowd(await read('crowd'),atlas,'',sh,1)
const signs=[]
const ctx=new Proxy({fillText(t){signs.push(t)}},{get(o,k){return o[k]||(()=>{})}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const world={cars:[],scene:new T.Scene(),qn:'low',folk:{C:people},track:{kit:{id:'tp'}}}
const tv=new TrafficView(data,sh,world)
const cam={position:{x:0,y:1,z:0},fov:60}
const bus=(x,kind='bus')=>({kind,K:KIND[kind],no:1150+x,v:4,x,y:0,z:0,psi:0,pit:.03,rol:0,
 spin:1,steer:.1,fade:1,gr:.01,ls:180,ld:2,paint:[.3,.44,.22],flags:0,lamp:15,dents:[],hurt:0})
const draw=list=>tv.draw(list,cam,1/60,.9,null,1)
assert.ok(signs.includes(localBoard('tp')[0]))
assert.ok(!signs.includes(localBoard('nfa')[0]))
const q=tv.parts.bus
for(const kind of ['bus','coach'])for(const m of tv.parts[kind].body.slice(0,2)){
 const p=m.geometry.attributes.position,a=m.geometry.index.array,scale=m.matrix.elements[0]
 let count=0,cushions=0
 assert.ok(m.frame<a.length&&m.frame%3===0)
 for(let i=0;i<m.frame;i++){
  const name=data.h.mats[p.getW(a[i])]
  const x=p.getX(a[i])*scale,y=p.getY(a[i])*scale,z=p.getZ(a[i])*scale
  assert.notEqual(name,'cloth')
  if(name==='cloth2')cushions++
  if(name==='led'&&x>5.21)count++
  // An old passenger was baked into the body paint. Empty vehicles
  // and the space between the glass and the new arm must be clear.
  if((name==='white'||name==='paint')&&Math.abs(z+.8)<.36&&y>.83&&y<1.8)
   assert.ok(x<-.28||x>.20,kind+' leftover arm in row three')
 }
 if(kind==='bus')assert.equal(count,6)
 assert.ok(cushions>1600,kind+' lost its seat cushions')
}
draw([bus(6),bus(10,'coach'),bus(24),bus(72)])
const [a,b]=tv.crew
assert.equal(a.n,2)
assert.equal(b.n,1)
assert.ok(Math.abs(a.geometry.attributes.aRide.getY(1)-.30)<1e-6)
assert.equal(a.geometry.attributes.aRide.getY(0),0)
for(const [j,m] of tv.crew.entries()){
 const g=m.geometry,A=g.attributes
 assert.equal(m.material.uniforms.uFc.value,atlas)
 assert.ok(g.index.count/3<[19000,4200][j])
 assert.ok(g.index.array.every(i=>i<A.position.count))
 for(const t of Object.values(A))assert.ok(t.array.every(Number.isFinite))
 const seen=new Set(),heads=new Set()
 let face=0,grip=0
 for(let i=0;i<A.position.count;i++){
  const row=A.aRig.getW(i)
  seen.add(row)
  if(A.aTile.getW(i)>.5){
   heads.add(row)
   assert.ok(A.position.getY(i)>1.35&&A.position.getY(i)<2.095)
   if(A.aTile.getX(i)===1)face++
  }
  if(!row&&A.position.getX(i)>3.82)grip++
 }
 assert.equal(seen.size,8)
 assert.deepEqual(seen,heads)
 assert.ok(face>100&&grip>=(j?40:180))
}
for(const k of [0,1,2])assert.ok(tv.data[k*32+10]&512)
assert.equal(tv.data[3*32+10]&512,0)
assert.equal(q.body[0].geometry.drawRange.count,q.body[0].frame)
draw([{...bus(7),empty:true},{...bus(8),parked:true}])
assert.ok(tv.crew.every(m=>!m.visible&&!m.n))
assert.ok(tv.parts.bus.body.every(m=>!m.occupied))
assert.equal(tv.data[10]&512,0)
// The torso and seat belt stay in the original frames. Hands and the
// rotating wheel use bit 7, leaving the low seven bits for paint.
// The vertex mask must remove complete triangles only on all 38 meshes.
// Mixed vertices would yield a stretched triangle at the clip boundary.
const heads=()=>tv.motorists.reduce((n,m)=>n+m.n,0)
assert.equal(Object.keys(driverSeat).length,19)
const styles=new Set()
for(const [kind,[X,Y,Z]] of Object.entries(driverSeat)){
 const car=bus(4,kind)
 car.no+=Object.keys(driverSeat).indexOf(kind)
 draw([car])
 assert.equal(heads(),1)
 assert.equal(tv.data[10]&1024,1024)
 assert.equal(tv.data[10]&512,0)
 assert.ok(tv.parts[kind].body[0].occupied)
 const style=driverStyle(kind,car.no)
 styles.add(style)
 const near=tv.motorists[style],ride=near.geometry.attributes.aRide
 assert.equal((tv.data[28]>>6)&3,style)
 assert.equal(tv.data[28]&15,car.lamp)
 const a=people.seats.at(['sitman','sitlady','sitclerk','situncle'][style],0).a
 assert.deepEqual(tv.U.uDriverTone.value[style].toArray(),people.seats.uniforms.uTone.value[a.skin[0]].toArray())
 assert.equal(near.n,1)
 assert.ok(Math.abs(ride.getY(0)-Y-.014)<1e-6)
 assert.ok(Math.abs(ride.getZ(0)-X)<1e-6)
 assert.ok(Math.abs(ride.getW(0)-Z)<1e-6)
 assert.equal(near.material.uniforms.uFc.value,atlas)
 const traffic=tv.parts[kind]
 for(const m of traffic.body.slice(0,2)){
  const g=m.geometry,P=g.attributes.position,N=g.attributes.aN
  const sc=m.matrix.elements[0],I=g.index.array
  let removed=0,remaining=0
  for(let i=m.frame;i<I.length;i+=3){
   let head=0
   for(let j=i;j<i+3;j++){
    const k=I[j],x=P.getX(k)*sc-X,y=P.getY(k)*sc-Y
    const mat=data.h.mats[P.getW(k)&127]
    if(N.getW(k)<0&&x>-.29&&x<.24&&(y>-.072||['skin','glove','hair'].includes(mat)))head++
   }
   assert.ok(head===0||head===3,kind+' shared mask vertex')
   if(head)removed++
   else remaining++
  }
  assert.ok(removed>=50&&remaining>50,kind+' empty collar or torso')
 }
 for(const extra of [{empty:true},{parked:true},{gone:true},{x:51}]){
  draw([{...car,...extra}])
  assert.equal(heads(),0)
  assert.equal(tv.data[10]&1024,0)
 }
}
assert.equal(styles.size,4)
for(const [j,m] of tv.motorists.entries()){
 const g=m.geometry
 assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
 for(const t of Object.values(g.attributes))assert.ok(t.array.every(Number.isFinite))
 assert.ok(g.index.count/3<(j<4?10400:1550))
}
const lane=Array.from({length:10},(_,i)=>({...bus(3+i,'sedan'),no:340+i}))
draw(lane)
assert.equal(heads(),4)
assert.equal(tv.motorists.slice(0,4).reduce((n,m)=>n+m.n,0),1)
for(const [i,b] of lane.entries())assert.equal(!!(tv.data[i*32+10]&1024),i<4)
world.qn='high'
draw(lane)
assert.equal(heads(),8)
assert.equal(tv.motorists.slice(0,4).reduce((n,m)=>n+m.n,0),2)
world.qn='low'
// An on-foot player can catch one window passenger's eye on the
// correct side of a slow bus. Focus follows the person, not the camera.
const seatPose=(b,side,d=2.85,u=.7)=>{
 const c=Math.cos(b.psi),s=Math.sin(b.psi)
 const along=(side>0?1.938:-1.122)-b.K.x0+u,across=side*d
 return {x:b.x+along*c-across*s,z:b.z+along*s+across*c,y:b.y,man:1}
}
for(const [side,kind] of [[1,'bus'],[-1,'coach']]){
 for(const rate of [20,30,60,120]){
  const b=bus(5,kind)
  b.v=.3;b.psi=side*2.6
  const p=seatPose(b,side)
  const w={body:p,people:{close:[],clear:()=>true}}
  const hold=new WeakMap(),ride=new T.InstancedBufferAttribute(new Float32Array(8),4)
  function sample(t){
   lookOutside(hold,b,w,Math.cos(b.psi),Math.sin(b.psi),t,ride,1,17)
   assert.equal(ride.getX(1),17)
   assert.ok(Math.abs(ride.getY(1)-(side>0?0:.3))<.0001)
   assert.ok(ride.getW(1)>=0&&ride.getW(1)<1.101)
   return side*ride.getZ(1)||0
  }
  let prior=0,peak=0
  for(let j=0;j<rate*3;j++){
   const t=j/rate,k=sample(t)
   assert.ok(k>=0&&k<=1&&Math.abs(k-prior)<4.4/rate)
   if(t<.12||t>1.60)assert.ok(!k)
   if(k)assert.ok(ride.getW(1)>.5)
   prior=k;peak=Math.max(peak,k)
  }
  assert.equal(peak,1)
  assert.equal(sample(5),0)
  for(let j=0;j<=rate;j++)sample(12+j/rate)
  assert.ok(ride.getW(1)>.95)
  // The head eases back when another pedestrian walks between them.
  w.people.close=[{...seatPose(b,side,2.13,.35),radius:.27}]
  const lower=sample(13+.05)
  assert.ok(lower>.2&&lower<.75)
  assert.equal(sample(13+.8),0)
  for(const blocked of ['away','speed','leaving','pillar','deck','person','behind']){
   hold.delete(b)
   w.leaving=blocked==='leaving'
   w.body=seatPose(b,side,blocked==='away'?4.5:2.85,blocked==='behind'?-2:.7)
   if(blocked==='deck')w.body.y+=1.35
   b.v=blocked==='speed'?7:1
   w.people.clear=()=>blocked!=='pillar'
   if(blocked!=='person')w.people.close=[]
   else w.people.close=[{...seatPose(b,side,2.13,.35),radius:.27}]
   for(let j=0;j<rate*2;j++)
    assert.equal(sample(j/rate),0,kind+' sightline '+blocked)
  }
 }
}
// Exercise the actual instance upload with rows re-sorted by distance.
{
 const target=bus(4)
 target.v=0
 const w={body:seatPose(target,1),people:{close:[],clear:()=>true}}
 world.cars[0]={boarder:w,u:{uEnv:{value:null},uMip:{value:0}}}
 const rear=bus(7,'coach')
 for(let n=0;n<40;n++){
  rear.x=n<20?7:3
  tv.draw([target,rear],cam,1/60,.9,null,4+n/60)
 }
 const value=tv.crew[0].geometry.attributes.aRide
 assert.equal(value.getZ(0),0)
 assert.equal(value.getZ(1),1)
 world.cars.length=0
}
console.log('Window glance follows the player with side, height, speed, occlusion and cooldown checks.')

let disposed=0
for(const m of tv.occupants)m.geometry.addEventListener('dispose',()=>disposed++)
world.track.kit.id='nfa';world.folk=null
draw([bus(6)])
assert.equal(disposed,10)
assert.equal(tv.motorists,null)
assert.ok(signs.includes(localBoard('nfa')[0]))
assert.ok(q.body[0].occupied)
assert.equal(tv.data[10]&512,0)
assert.equal(q.body[0].geometry.drawRange.count,Infinity)
draw([])
tv.dispose();people.dispose()

assert.equal(parkedScooters('rideA'),null)
const models=new Map(),near=new Set()
for(const id of ['scA','scB','scC'])for(const trim of id==='scC'?[0]:[0,1]){
 const levels=parkedScooters(id,trim)
 assert.equal(parkedScooters(id,trim),levels)
 if(trim){
  const base=parkedScooters(id)
  assert.equal(base[2],levels[2])
  for(const j of [0,1])assert.notDeepEqual(base[j].p,levels[j].p)
 }
 assert.equal(levels.length,3)
 for(const [j,l] of levels.entries()){
  models.set(l.p,{level:j,trim,id})
  const m=new Set()
  let top=0,base=1
  assert.ok(l.i.length/3<=[6750,1350,300][j])
  assert.ok(l.i.every(i=>i<l.p.length/4))
  for(let i=0;i<l.p.length;i+=4){
   assert.ok(Math.hypot(...l.n.subarray(i,i+3))>123)
   base=Math.min(l.p[i+1]*l.sc,base);top=Math.max(l.p[i+1]*l.sc,top)
   m.add(l.p[i+3])
  }
  assert.ok(base<.003&&base>=0&&top>1.1&&top<1.6)
  if(!j){
   near.add(l.i.length)
   for(const k of [4,8,30,31,32,34,38,39,41,43,id==='scA'&&trim?48:33])assert.ok(m.has(k),id+' material '+k)
  }
 }
}
assert.equal(near.size,5)
for(const city of ['tp','nfa']){
 const pk=await read(city+'/folk'),h=pk.h
 const rig={cube:{texture:new T.CubeTexture()},mips:4.8}
 const W=buildFolk(pk,sh,{U:sh,mat:{fragmentShader:''},common:'\n'},null,null,rig)
 const cam=new T.PerspectiveCamera(60,2.2,.1,500)
 const bikes=W.group.children.filter(m=>models.has(m.geometry.attributes.position.array))
 assert.equal(bikes.length,13)
 for(const m of bikes){
  assert.equal(m.layers.isEnabled(1),false,'cannot sample a reflection while rendering it')
  assert.equal(m.material.uniforms.uStreetCube.value,rig.cube.texture)
  assert.equal(m.material.uniforms.uStreetMip.value,rig.mips)
  assert.match(m.material.fragmentShader,/#define STREET_GLASS/)
  const q=m.geometry,a=q.attributes.aC.array
  const {position,aU}=q.attributes
  const uv=[]
  for(let k=0;k<position.count;k++)if(position.getW(k)===4)uv.push(aU.getX(k)/32000)
  if(models.get(position.array).level<2){
   assert.ok(uv.length>=10&&Math.max(...uv)-Math.min(...uv)>.85,'convex mirror panes')
  }
  const v=a.findIndex((n,i)=>i%4===3&&n===10)
  const run=h.k[7].l[0]
  const src=pk.get(run.c).findIndex((n,i)=>i%4===3&&n===9)
  assert.ok(v>=3&&src>=3)
  const i=(v-3)/2,j=(src-3)/2
  assert.deepEqual(q.attributes.aU.array.subarray(i,i+8),pk.get(run.u).subarray(j,j+8))
 }
 const spots=h.r.slice(7,10)
 const p=W.rows.pa
 const plates=Array.from({length:8},()=>[])
 let nearest=1e6
 for(const [a,n] of spots)for(let j=a;j<a+n;j++){
  const idx=j*8,plate=p[idx+6]
  assert.ok(Number.isInteger(plate)&&plate>=0&&plate<8)
  const same=plates[plate]
  for(const r of same)nearest=Math.min(nearest,(p[idx]-p[r])**2+(p[idx+2]-p[r+2])**2)
  same.push(idx)
 }
 console.log(city,'nearest repeat',Math.sqrt(nearest).toFixed(2))
 assert.ok(nearest>1.8**2)
 for(const [a,n] of spots){
  const at=new T.Vector3(p[a*8],p[a*8+1],p[a*8+2])
  for(const [level,r] of [5,19,50].entries()){
   cam.position.set(at.x,at.y+1.5,at.z+r);cam.lookAt(at);cam.updateMatrixWorld()
   W.update(cam,true,1)
   const instances=new Set()
   for(const m of bikes){
    const q=m.geometry
    for(const k of q.attributes.aI.array.subarray(0,q.instanceCount)){
     assert.ok(!instances.has(k))
     instances.add(k)
     const shape=models.get(q.attributes.position.array)
     if(k===a)assert.equal(shape.level,level)
     if(shape.id!=='scC'&&shape.level<2)assert.equal(shape.trim,k&1)
    }
   }
   assert.ok(instances.has(a))
  }
  assert.ok(n>0)
 }
 // Test edges of both phone orientations, including the region that
 // can enter the picture between two rebuilds of the instance lists.
 const visible=()=>{
  const out=new Set()
  for(const m of bikes){
   const q=m.geometry
   for(const id of q.attributes.aI.array.subarray(0,q.instanceCount))out.add(id)
  }
  return out
 }
 const view=new T.Matrix4(),clip=new T.Frustum(),v=new T.Vector3()
 let tested=0,skipped=0
 for(const [start,n] of spots){
  const anchor=start+Math.floor(n*.23),j=anchor*8
  for(const ar of [2.23,.56,1.5]){
   cam.aspect=ar
   cam.fov=ar>1?52:73
   cam.updateProjectionMatrix()
   for(let turn=0;turn<24;turn++){
    cam.position.set(p[j]+.02,p[j+1]+1.6,p[j+2]+.01)
    cam.rotation.set(-.052,turn*Math.PI/12,.09*Math.sin(turn),'YXZ')
    cam.updateMatrixWorld()
    W.update(cam,true,1)
    const a=visible()
    cam.translateX(turn%2?-1.89:1.89)
    cam.rotateY(turn%2?-.099:.099)
    cam.updateMatrixWorld()
    W.update(cam,false,1)
    const b=visible()
    assert.deepEqual(a,b,'small changes must not churn instance lists')
    clip.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    for(const [from,m] of spots)for(let id=from;id<from+m;id++){
     const k=id*8
     v.set(p[k],p[k+1]+.65,p[k+2])
     if(W.rows.off[id]||cam.position.distanceToSquared(v)>160**2)continue
     if(!clip.containsPoint(v)){
      if(!b.has(id))skipped++
      continue
     }
     assert.ok(b.has(id),'visible bike '+id+' culled on '+city)
     tested++
    }
   }
  }
 }
 assert.ok(tested>400&&skipped>tested,city+' scooter visibility '+tested+' / '+skipped)
 console.log(city,tested,'cached scooter projections,',skipped,'outside')
 console.log(city,spots.reduce((sum,[a,n])=>sum+n,0),'scooters')
 W.dispose()
}
console.log('Transit seating, route glass, bus and coach fallback, scooter fits and batches passed')
