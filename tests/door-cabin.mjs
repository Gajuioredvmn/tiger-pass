import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {Cabin} from '../js/cabin.js'
import {onDoor} from '../js/car-door.js'
import {ids,streetView,packed,doorContact} from './foot-scene.js'

const base=await packed('data/cabin.png'),V=()=>new T.Vector3()
const rig={cube:{texture:null},mips:2}
const same=(p,q,k)=>assert.ok(p.distanceTo(q)<1e-5,k+' '+p.toArray()+' / '+q.toArray())

// Use the triangles of each specific cup, bracket and flared rim. The
// grip radius alone misses the foot of Fan's tea and Shu's steel ring.
function vessel(k,feel){
 const box=new T.Box3(),tris=[],near=V()
 const offset=V().setFromMatrixPosition((k.meshes.get('cup')||k.meshes.get('lid')).fit)
 for(const part of ['cup','rack','lid']){
  const h=k.meshes.get(part)
  if(!h)continue
  const {piece,at}=h,g=piece.geometry,scale=piece.material.uniforms.sc?.value??1
  const p=g.attributes.position,idx=g.index
  const lookup=[]
  const point=i=>{
   const j=idx?idx.getX(i):i
   if(lookup[j])return lookup[j]
   const v=V().fromBufferAttribute(p,j).multiplyScalar(scale).applyMatrix4(at).applyMatrix4(k.frame)
   box.expandByPoint(v)
   return lookup[j]=v
  }
  for(let i=0;i<(idx?.count??p.count);i+=3){
   const tri=new T.Triangle(point(i),point(i+1),point(i+2))
   if(tri.getArea()>1e-10)tris.push(tri)
  }
 }
 assert.ok(tris.length>0)
 box.expandByScalar(.004)
 return w=>{
  const inv=new T.Matrix4().makeTranslation(...offset.clone().multiplyScalar(w.settleView-1).toArray())
  return feel(w,v=>{
   v.applyMatrix4(inv)
   if(!box.containsPoint(v))return .004
   let min=.004
   for(const tri of tris)min=Math.min(min,tri.closestPointToPoint(v,near).distanceTo(v))
   return min
  },false)
 }
}

for(const id of ids){
 const {view,actor,car,cv,sh}=await streetView(id)
 const pk=await packed('data/cab/'+id+'.png'),kit={id,h:pk.h,pk,face:null}
 const cab=view.cabin=new Cabin(sh,base,{})
 cab.dress(kit)
 const orig=cv.meshL[0].geometry,p=cab.p
 const packedIndex=p.shell.geometry.index
 const feel=doorContact(actor,10)
 for(const weight of [0,2]){
  cab.tune({weight,engine:weight})
  if(!weight){
   const w=new OnFoot(view,actor,()=>{},{car})
   w.street({g:0,k:0},.78,.85,false,0,.5)
   const clear=vessel(w.doorKit(),feel)
   for(let i=0;i<=75;i++){
    if(i)w.step(1/60)
    w.draw({},1/60)
    w.settleView=T.MathUtils.smoothstep(4.67-w.exitTime,3.236,3.855)
    assert.ok(clear(w)>.003,id+' exit through drink at '+w.exitTime)
   }
   w.dispose()
  }
  const w=new OnFoot(view,actor,()=>{},{car})
  const d=w.door,leaf=d.leaves[0],back=d.back.geometry,steel=leaf.leaf.geometry
  cv.body.rotation.set(.044,.31,-.023)
  cv.body.position.set(2,.75,-1)
  cv.body.updateMatrixWorld(true)
  const showing=part=>cv.parts[part].visible
  const steering=showing('steer'),shift=showing('shift')
  let fixed,at,previous,pushed=0
  for(const [t,angle]of [[0,0],[1.63,1.05],[2.12,.94],[2.86,.878],[4.87,0]]){
   w.pan?.(t)
   d.set(angle)
   const k=w.reveal(rig,null,t)
   const get=n=>k.meshes.get(n)?.piece
   assert.ok(k?.group.visible,id)
   fixed??=k
   assert.equal(k,fixed)
   for(const n of ['dash','lever','wheel','dials','case','mirror','door','passenger door','chair','driver seat'])
    assert.ok(get(n)?.visible,id+' '+n)
   assert.equal(get('door').material,(weight?p.race:p.soft).material)
   assert.equal(get('dash').material,p.shell.material)
   assert.equal(get('dash').geometry.getAttribute('position'),p.shell.geometry.getAttribute('position'))
   assert.equal(get('wheel').geometry,p.wheel.geometry)
   assert.equal(get('dials').geometry,cab.live.m.geometry)
   const cup=get('cup')||get('lid')
   assert.ok(cup?.visible,id+' drink')
   assert.equal(p.shell.geometry.index,packedIndex)
   assert.ok(!showing('steer')&&!showing('shift'))
   const pivot=v=>v.applyMatrix4(cab.U.uCab.value)
   const point=(name,v=V())=>pivot(v.applyMatrix4(get(name).matrixWorld))
   same(point('wheel'),cv.parts.steer.position.clone().applyMatrix4(cv.body.matrixWorld),id+' column')
   // Follow an actual handle vertex in car space. Only the driver's
   // panel may rotate, even when the whole car is tilted on a slope.
   const pick=name=>{
    const obj=get(name),g=obj.geometry,s=obj.material.uniforms.sc.value
    const v=V().fromBufferAttribute(g.attributes.position,g.index.getX(50)).multiplyScalar(s)
    return point(name,v).applyMatrix4(cv.body.matrixWorld.clone().invert())
   }
   at??=['door','passenger door','chair','dash'].map(pick)
   same(pick('door'),onDoor(d.spec,at[0],angle),id+' door')
   same(pick('passenger door'),at[1],id+' passenger door')
   same(pick('chair'),at[2],id+' chair')
   same(pick('dash'),at[3],id+' dash')
   const seat=get('driver seat').geometry.attributes.position
   // When the close camera begins, the panel moves into the cockpit
   // pass. A handle vertex must not jump or remain on a duplicate door.
   const moving=get('door'),source=weight?p.race:p.soft
   const handle=moving.matrixWorld.clone(),trim=source.geometry
   assert.equal(k.carry({panelMix:0}),k)
   assert.equal(moving.parent,cab.g)
   assert.equal(source.geometry,k.rest)
   assert.notEqual(source.geometry,trim)
   assert.ok(moving.matrixWorld.equals(handle))
   k.putBack()
   assert.equal(moving.parent,k.group)
   assert.equal(source.geometry,trim)
   assert.equal(k.carry({panelMix:1}),undefined)
   assert.equal(source.geometry,trim)
   if(previous)for(let i=1;i<seat.array.length;i+=4)
    pushed=Math.max(pushed,Math.abs(previous[i]-seat.array[i])*get('driver seat').material.uniforms.sc.value)
   previous??=seat.array.slice()
   assert.ok(seat.count>=80&&seat.count<130)
   k.hide()
   assert.equal(d.back.geometry,back)
   assert.equal(leaf.mesh.geometry,leaf.fixed)
   assert.equal(leaf.leaf.geometry,steel)
   assert.equal(showing('steer'),steering)
   assert.equal(showing('shift'),shift)
  }
  assert.ok(pushed>.002,id+' cushion stays rigid')
  // Grab before the door swings in. With the lightweight door the
  // fingers should meet the raised strap, above the stock armrest.
  w.stood([w.start.x,w.start.z,0])
  w.enter=true;w.follow=0;w.age=1.9
  const {rear,front,bottom,top}=d.spec
  const L=front-rear,H=top-bottom
  const pull=weight?
   v=>Math.hypot(Math.max(0,Math.abs(v.x-rear-.505*L)-.046),
    Math.max(0,Math.abs(v.y-bottom-.779*H)-.012),v.z+.698):
   v=>Math.hypot(Math.max(0,Math.abs(v.x-rear-.365*L)-.204*L),
    Math.max(0,Math.abs(v.y-bottom-.695*H)-.047*H),v.z+.673)
  for(const t of [3.172,3.26,3.412,3.557,3.78,3.842]){
   w.elapsed=t
   w.draw({},1/60)
   const gap=feel(w,pull)
   assert.ok(gap<.012,id+' trim '+weight+' door pull at '+t+' missed by '+gap)
  }
  w.dispose()
  assert.equal(cv.meshL[0].geometry,orig)
  assert.equal(fixed.group.parent,null)
  assert.ok(p.shell.geometry.attributes.position.count>1000)
 }
}
console.log('Both trim levels reuse six working dashboards, cups, hinged panels and compressible seat surfaces')
