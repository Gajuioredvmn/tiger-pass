// A stand must survive a move from the scenery into the instanced row
// without leaving a ghost collider, floating wheel or duplicate plate.
import * as T from '../lib/three.module.min.js'
import assert from 'node:assert/strict'
import {packed} from './foot-scene.js'
import {buildWorld} from '../js/world.js'
import {buildProps} from '../js/props.js'
import {TRACKS} from '../js/tracks.js'
import {lookoutParking} from '../js/lookout-parking.js'
import {sharedUniforms} from '../js/env.js'
import {Solids} from '../js/solid.js'

let count=0,unseen=0,closest=9,farthest=-9
const cam=new T.PerspectiveCamera(52,2.25,.075,500)
const ray=new T.Ray(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),out=new T.Vector3()
ray.direction.set(0,-1,0)
const tyre=new T.Vector3(),pivot=new T.Vector3()
function gap(point,meshes){
 ray.origin.copy(point).y+=.175
 let y=-1e9
 for(const m of meshes){
  const {o,r}=m.userData
  if(!r||Math.abs(o[0]-point.x)>r||Math.abs(o[2]-point.z)>r)continue
  const g=m.geometry,p=g.attributes.position,I=g.index.array,e=m.matrix.elements
  if(p.itemSize!==4)continue
  const at=(v,i)=>v.fromBufferAttribute(p,i).multiplyScalar(e[0]).add({x:e[12],y:e[13],z:e[14]})
  for(let j=0;j<I.length;j+=3){
   at(a,I[j]);at(b,I[j+1]);at(c,I[j+2])
   if(ray.intersectTriangle(a,b,c,false,out))y=Math.max(y,out.y)
  }
 }
 return point.y-y
}
const plans={beiyi:12,hehuan:11,suhua:4,moon:6,alishan:13,beiheng:3}
for(const [id,n] of Object.entries(plans)){
 const kit=TRACKS[id],sh=sharedUniforms()
 const wp=await packed(kit.dir+'world.png'),pk=await packed(kit.dir+'props.png')
 const world=buildWorld(null,wp,sh,null,null,{},null)
 const props=buildProps(pk,sh,{sky:{}}),ms=props.group.children
 const total=()=>ms.reduce((r,m)=>r+(m.geometry.index?.array.length||0),0)
 const before=total(),api=lookoutParking(id,props,{cube:{texture:{}},mips:5},world)
 const boxes=props.group.userData.parking
 assert.equal(api.n,n,id)
 assert.equal(boxes.length,n)
 assert.equal(total(),before-4794*n)
 const {pa,da,off}=api.rows
 const meshes=api.group.children.filter(m=>m.material.uniforms.uSc)
 for(const m of meshes){
  assert.equal(m.material.uniforms.uWalk.value,0)
  assert.equal(m.layers.mask,1,'paint cube must not see itself')
  assert.ok(m.material.vertexShader.includes('#define LOOKOUT_BIKE 1'))
 }
 const full=meshes.filter(m=>m.geometry.index.count>6000)
 const visible=(m,i)=>m.geometry.attributes.aI.array.subarray(0,m.geometry.instanceCount).includes(i)
 let low=1,high=-1
 for(let i=0;i<n;i++){
  const j=8*i,s=16*i,x=pa[j],y=pa[j+1],z=pa[j+2],yaw=pa[j+3]
  assert.equal(off[i],0)
  assert.equal(pa[j+7],1)
  const slopeX=(da[s+3]-128)/1024,slopeZ=(da[s+7]-128)/1024
  assert(slopeX!==-0.125&&slopeZ!==-0.125)
  assert(da[s+10]>0)
  const aim=d=>{
   cam.position.set(x+d*Math.cos(yaw),y+1.1,z-d*Math.sin(yaw))
   cam.lookAt(x,y+.63,z);cam.updateMatrixWorld(true)
   api.update(cam,true)
  }
  aim(2)
  const hits=full.filter(m=>visible(m,i))
  assert.equal(hits.length,1,id+' near '+i)
  const m=hits[0],U=m.material.uniforms,g=m.geometry
  assert.equal(meshes.filter(m=>visible(m,i)).length,1)
  const lows=[new T.Vector3(0,10,0),new T.Vector3(0,10,0)]
  pivot.copy(U.uSteerer.value)
  for(let k=0;k<g.attributes.position.count;k++){
   if(g.attributes.position.getW(k)!==32)continue
   tyre.fromBufferAttribute(g.attributes.position,k).multiplyScalar(U.uSc.value)
   const front=tyre.z>0
   if(front)tyre.sub(pivot).applyAxisAngle(U.uFork.value,pa[j+5]).add(pivot)
   tyre.y+=tyre.x*slopeX+tyre.z*slopeZ
   const v=lows[+front]
   if(tyre.y<v.y)v.copy(tyre)
  }
  const terrain=id==='alishan'&&i>=0?[...world.g.road.children,...world.g.strip.children]:world.g.road.children
  for(const p of lows){
   p.applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).add({x,y,z})
   let d=gap(p,terrain)
   if(d>.2)d=gap(p,ms)
   assert(Number.isFinite(d))
   low=Math.min(low,d);high=Math.max(high,d)
   if(Math.abs(d)>.012)console.log('tyre',id,i,x,z,d)
   count++
  }
  const solids=new Solids(boxes,()=>y)
  solids.draw(x,z)
  assert(solids.sd(x,z)<.08,id+' empty centre')
  const side=u=>solids.sd(x+u*Math.cos(yaw),z-u*Math.sin(yaw))
  assert(Math.min(side(.97),side(-.97))>.25,id+' lost a walking lane')
  for(let r=0;r<i;r++){
   const q=8*r
   if(pa[j+6]===pa[q+6])assert(Math.hypot(pa[q]-x,pa[q+2]-z)>3)
  }
  aim(17)
  assert(meshes.some(m=>visible(m,i)&&m.geometry.index.count<5500))
  aim(43)
  assert(meshes.some(m=>visible(m,i)&&m.geometry.index.count<=900))
  aim(186)
  assert(!meshes.some(m=>visible(m,i)))
  unseen++
 }
 farthest=Math.max(farthest,high);closest=Math.min(closest,low)
 console.log(id,n,'bikes, wheel contact mm',Math.round(1000*low),Math.round(1000*high))
 let disposed=false
 api.U.uSg.value.addEventListener('dispose',()=>{disposed=true})
 api.dispose()
 assert(disposed)
 assert(!props.group.userData.parking)
 assert.equal(ms.reduce((s,m)=>s+(m.userData.i?pk.get(m.userData.i).length-m.geometry.index.count:0),0),n*4794,id+' keep the pack intact')
}
assert.equal(unseen,49)
assert.equal(count,98)
assert(closest>-.012&&farthest<.012,'tyre contact')
console.log({count,unseen,closest,farthest})
