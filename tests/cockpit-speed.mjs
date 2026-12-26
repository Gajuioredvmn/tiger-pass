import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Scene,Vector3} from '../lib/three.module.min.js'
import {Cams,EYE,roadSpan} from '../js/cam.js'
import {View} from '../js/view.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`)
const kph=k=>k/4.32
assert.equal(roadSpan(0),1)
assert.equal(roadSpan(kph(30)),1)
let last=1
for(let k=1;k<=300;k++){
 const span=roadSpan(kph(k))
 assert.ok(span>=last&&span<=1.211&&span-last<.0021)
 last=span
}
assert.ok(roadSpan(kph(108))>1.08)
assert.ok(roadSpan(kph(174))>1.16)
assert.ok(roadSpan(kph(216))>1.20)

const v=Object.assign(Object.create(View.prototype),{
 cam:new PerspectiveCamera(60,2.22,.12,9000),post:{U:{roadSpan:{value:1}}},scene:new Scene()
})
const eye=new Vector3(),forward=new Vector3(0,0,-1)
const project=(p,cam)=>p.clone().project(cam)
// A roadside post covering the same position on the windshield should
// sweep through more pixels per second, even with motion blur off.
for(const aspect of [1.5,16/9,2.22]){
 v.cam.aspect=aspect
 const fov=71,speed=kph(216)
 v.look(eye,forward,fov,0,roadSpan(speed))
 const original=v.seatCam,road=v.cam
 assert.equal(original.fov,fov)
 assert.ok(road.fov>original.fov)
 const flow=cam=>{
  const p=new Vector3(4,.3,-4*cam.projectionMatrix.elements[0]/.68)
  const current=project(p,cam)
  near(current.x,.68)
  return project(p.addScaledVector(forward,-speed/60),cam).x-current.x
 }
 assert.ok(flow(road)>1.2*flow(original))
 const at=new Vector3(.14,.02,-.83)
 const ray=project(at,road),glass=project(at,original)
 near(ray.z,glass.z)
 near(ray.x*v.post.U.roadSpan.value,glass.x)
 near(ray.y*v.post.U.roadSpan.value,glass.y)
}

const track={at:()=>0,th_:()=>0}
for(const id of Object.keys(EYE)){
 const ctrl=new Cams(track)
 ctrl.mode='cockpit'
 const car={sp:{id},spd:kph(174),s:100,x:4,y:1,z:8,vx:0,vz:0,psi:.34,r:0,ax:0,ay:0,beta:0,pit:0,rol:0,w:[{sf:{rough:0}}]}
 const cv={body:new Group()}
 ctrl.drive(car,cv,1/60)
 const args=[ctrl.p,ctrl.q,ctrl.fov,.035]
 v.look(...args)
 const ref=v.cam.clone()
 v.look(...args,roadSpan(ctrl.vs))
 assert.deepEqual(v.cam.matrixWorld.elements,ref.matrixWorld.elements)
 assert.deepEqual(v.seatCam.projectionMatrix.elements,ref.projectionMatrix.elements)
 assert.deepEqual(v.seatCam.matrixWorldInverse.elements,ref.matrixWorldInverse.elements)
 const before=roadSpan(ctrl.vs)
 car.spd=kph(100)
 ctrl.drive(car,cv,1/60)
 assert.ok(roadSpan(ctrl.vs)>before-.004)
}

const car={g:new Group()},cab={g:new Group()},rival=new Group()
const bonnet=new Group(),dash=new Group(),glass=new Group()
bonnet.material=dash.material={transparent:false}
glass.material={transparent:true}
bonnet.layers.enable(3)
car.g.add(bonnet)
cab.g.add(dash,glass)
v.scene.add(car.g,cab.g,rival)
const calls=[]
v.r={render(scene,camera){
 assert.equal(scene,v.scene)
 const items=[bonnet,dash,rival,glass]
 calls.push((camera.cameras??[camera]).map(view=>items.filter(x=>x.layers.test(view.layers))))
}}
v.drawScene(cab,car)
assert.equal(calls.length,1)
assert.deepEqual(calls[0],[[bonnet,dash],[rival],[glass]])
assert.equal(bonnet.layers.mask,9)
assert.equal(dash.layers.mask,1)
assert.equal(glass.layers.mask,1)
assert.equal(v.seatCam.layers.mask,1)
assert.equal(v.seatLayers.size,0)
assert.deepEqual(v.glassCam.projectionMatrix.elements,v.seatCam.projectionMatrix.elements)
const render=v.r.render
v.r.render=()=>{throw Error('interrupted frame')}
assert.throws(()=>v.drawScene(cab,car),/interrupted frame/)
assert.equal(bonnet.layers.mask,9)
assert.equal(glass.layers.mask,1)
v.r.render=render
// A switch back to an exterior view or a stationary cockpit has no
// residual zoom. The normal render path must draw the whole scene once.
v.look(eye,forward,60)
assert.equal(v.cam,v.seatCam)
assert.equal(v.post.U.roadSpan.value,1)
calls.length=0
v.drawScene(cab,car)
assert.equal(calls.length,1)
assert.deepEqual(calls[0],[[bonnet,dash,rival,glass]])
console.log('Cockpit speed, six seat projections, road flow, glass alignment and camera switches passed')
