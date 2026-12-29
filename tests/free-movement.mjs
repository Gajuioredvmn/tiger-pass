// node tests/free-movement.mjs
// Use the game's walk controller and real skeletons, with no car or wall in the path.
import assert from 'node:assert/strict'
import {PerspectiveCamera} from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {Input} from '../js/input.js'
import {Evening} from '../js/newyear.js'
import {ids,streetView,joint} from './foot-scene.js'

const {cos,sin,PI,atan2,abs,hypot}=Math
const near=(a,b,e)=>assert.ok(abs(a-b)<e,a+' versus '+b)
const wrap=a=>atan2(sin(a),cos(a))
const at=(a,b,d)=>near(wrap(a-b),0,d)
const rates=[20,30,60,120]
for(const fps of rates){
 const inp={turned:{x:.08,y:-.13},lookX:.7,lookY:-.5}
 let x=0,y=0
 for(let j=0;j<fps;j++){
  const [u,v]=Input.prototype.looking.call(inp,1/fps)
  x+=u;y+=v
 }
 near(x,2.18,1e-6)
 near(y,.77,1e-6)
}
let maxSplay=0,minCurve=Infinity
for(const id of ids){
 const {view,car,actor,cv}=await streetView(id)
 car.psi=-.57
 cv.body.rotation.y=-car.psi
 cv.body.updateWorldMatrix(true,false)
 const w=new OnFoot(view,actor,()=>{},{car,stand:[-2,-58,0]})
 at(w.psi,car.psi,1e-6)
 const cam={}
 const reset=()=>{
  w.settle()
  w.stood([-5,-58,0])
  w.cy=w.psi+.62
 }
 const shoe=k=>atan2(-w.figure.m[k].elements[2],w.figure.m[k].elements[0])
 function advance(angle,dt,burst=0){
  w.move(cos(angle),sin(angle),1,burst,burst)
  w.step(dt)
  w.draw(cam,dt)
  const gap=abs(wrap(shoe(7)-shoe(13)))
  assert.ok(gap<.36,id+' toe angle '+gap)
  assert.ok(joint(w,7).distanceTo(joint(w,13))>.115,id+' feet crossed')
  maxSplay=Math.max(maxSplay,gap)
 }
 // Moving a thumb sideways does not steer the camera, even after a
 // long hold. Walking towards the camera is possible without orbiting.
 for(const [i,angle] of [PI/2,-PI/2,PI,-.72].entries()){
  reset()
  const cy=w.cy,dir=cy-w.psi+angle,fps=rates[i]
  const p=w.pos.clone()
  for(let j=0;j<fps*2.4;j++)advance(angle,1/fps)
  at(w.cy,cy,1e-6)
  at(-w.yaw,dir,.025)
  const dx=w.pos.x-p.x,dz=w.pos.z-p.z
  at(atan2(dz,dx),dir,.026)
  assert.ok(hypot(dx,dz)>5.2,id+' did not cover ground')
 }
 // In the lookout, walking cancels a request to go back to the car.
 // Same-frame camera motion must be reflected in the movement vector.
 const eve={mode:'walk',go:{},input:w.input,cy:w.cy,psi:w.psi,cp:0}
 Object.setPrototypeOf(eve,Evening.prototype)
 eve.look(1.21,.05)
 eve.move(0,1,1)
 assert.equal(eve.go,null)
 at(atan2(eve.input.z,eve.input.x),eve.cy-eve.psi+PI/2,1e-6)
 // Sweep the stick continuously. Small corrections must not cut the
 // run down to a walk. Then do a hard reversal with the stick held.
 for(const fps of [30,60]){
  reset()
  const dt=1/fps
  for(let j=0;j<fps*5;j++){
   const t=j*dt
   advance(.7*sin(Math.max(t-1.2,0)*2.6),dt)
   if(t>1.2)minCurve=Math.min(minCurve,w.velocity.length())
  }
  for(let j=0;j<fps*.8;j++)advance(PI,dt)
  at(atan2(w.velocity.z,w.velocity.x),w.cy-w.psi+PI,.05)
  at(-w.yaw,w.cy-w.psi+PI,.05)
 }
 // Standing up at the lookout can leave the roof between the player
 // and an otherwise unobstructed camera. Keep the ribs in view from
 // either side and ease down again without changing the stick axes.
 for(const side of [-1,1]){
  const gap=w.hull.w+.34
  reset()
  w.stood([.18,side*gap,0])
  const yaw=w.cy=w.psi+side*PI/2
  w.cp=.02
  for(let j=0;j<50;j++){w.step(1/60);w.draw(cam,1/60)}
  at(w.cy,yaw,1e-6)
  const eye=w.local(cam.p.x,cam.p.z,{})
  const across=(gap-w.hull.w+.2)/(gap-side*eye.z)
  const ray=1.1+(cam.p.y-1.1)*across
  assert.ok(ray>w.car.geo.cab[2],id+' camera hidden by roof '+ray)
  for(let j=0;j<142;j++){
   w.look(j<80?PI/80:0,0)
   const last=cam.p.y
   w.step(1/60);w.draw(cam,1/60)
   assert.ok(abs(cam.p.y-last)<.2,id+' camera height snapped')
  }
  assert.ok(w.roofLift<.03)
 }
 // On a long run there must be exactly one closed door, including
 // the frame on which the close-up car geometry returns.
 reset()
 w.step(1/60);w.draw(cam,1/60)
 const camera=new PerspectiveCamera(55,2,.04,160)
 view.sh.uSunDir.value.set(0,.8,.6)
 for(const [z,lod] of [[-24,1],[-67,2],[-25,1],[-8,0]]){
  camera.position.set(0,1,z)
  camera.updateMatrixWorld()
  const detail=w.parkedView(camera,'low')
  cv.setLod(detail.lod)
  assert.ok(detail.behind)
  assert.equal(cv.lod,lod)
  assert.equal(w.door.group.visible,cv.meshL[0].visible)
  const sun=detail.shadow
  assert.ok(sun.alone)
  assert.ok(sun.focus.distanceTo(w.body)<1e-5)
  assert.ok(sun.g.children.reduce((n,m)=>n+m.geometry.index.count/3,0)<16000)
  for(const name of ['skin','head']){
   assert.equal(sun[name].material,w.figure[name].material)
   assert.ok(sun[name].matrixWorld.equals(w.figure[name].matrixWorld))
   if(z===-24){
    const indices=sun[name].geometry.index.array,seen=new Set()
    for(let i=0;i<indices.length;i+=3){
     const tri=Array.from(indices.subarray(i,i+3))
     const start=tri.indexOf(Math.min(...tri))
     const key=tri.slice(start).concat(tri.slice(0,start)).join(',')
     assert.ok(!seen.has(key),name+' duplicate welded shadow triangle '+key)
     seen.add(key)
    }
   }
  }
 }
 view.sh.uSunDir.value.y=-.1
 assert.ok(!w.parkedView(camera,'low').shadow)
 w.enter=true
 assert.equal(w.parkedView(camera,'low'),null)
 assert.equal(cv.walker,w.figure.g)
 assert.ok(w.door.group.visible)
 w.dispose()
}
assert.ok(minCurve>2.9,'slowed on every bend '+minCurve)
console.log('Camera-relative travel, pivots and running turns', {maxSplayDeg:maxSplay*180/PI,minCurve})
