// The squall has a world direction. Hair follows the head on a turn
// but blows downwind, and the body inclines the other way.
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {streetView,ids} from './foot-scene.js'
import {OnFoot} from '../js/onfoot.js'
import {Figure} from '../js/driver-model.js'

// Probe the centre of the grey hairline from directly behind. Chen's
// scalp used to poke through the overlying locks even at zero wind.
function checkNape(mesh){
 const {position:p,paint:c}=mesh.attributes
 const point=new T.Vector3(),weights=new T.Vector3()
 const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3()
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(1,0,0))
 const indices=mesh.index.array
 for(const z of [-.012,-.006,0,.006,.012]){
  ray.origin.set(-.30,-.056,z)
  let nearest=0,red=255
  for(let i=0;i<indices.length;i+=3){
   const l=indices[i],m=indices[i+1],n=indices[i+2]
   a.fromBufferAttribute(p,l).multiplyScalar(.00001)
   b.fromBufferAttribute(p,m).multiplyScalar(.00001)
   d.fromBufferAttribute(p,n).multiplyScalar(.00001)
   if(ray.intersectTriangle(a,b,d,false,point)&&point.x<nearest){
    nearest=point.x
    T.Triangle.getBarycoord(point,a,b,d,weights)
    red=weights.x*c.getX(l)+weights.y*c.getX(m)+weights.z*c.getX(n)
   }
  }
  assert.ok(nearest<-.086&&red<130,'exposed scalp at '+z)
 }
}

function inspectStrokes(actor,w){
 const {id,ends}=actor
 const strokes=w.figure.head.children.filter(o=>o.geometry===ends)
 assert.equal(strokes.length,1,id+' extra hair draws')
 // The same model at portrait and street scale. The fine tip should
 // taper in smoothly as each stroke becomes smaller than a pixel.
 const cam=new T.PerspectiveCamera(60,2,.1,100)
 const target={getCurrentViewport:v=>v.set(0,0,1280,640)}
 const ink=px=>{
  cam.position.z=px*.32*cam.projectionMatrix.elements[5]
  cam.updateMatrixWorld()
  strokes[0].onBeforeRender(target,null,cam)
  return strokes[0].material.uniforms.strokeZoom.value
 }
 assert.deepEqual([ink(1),ink(12),ink(1)],[0,1,0])
 assert.ok(ink(5)>0&&ink(5)<ink(8)&&ink(8)<1)
 const {position:rest,air,fibre,normal}=ends.attributes
 assert.ok(ends.index.count%3===0&&ends.index.count<=36000,id+' walk-up triangle budget')
 assert.equal(rest.count,air.count)
 assert.equal(rest.count,normal.count)
 assert.equal(rest.count,fibre.count)
 for(const k of ends.index.array)assert.ok(k<rest.count,id+' missing tip')
 const layers=new Set(),phases=new Set()
 const p=new T.Vector3(),a=new T.Vector3()
 let roots=0,tips=0,excursion=0,napeTips=0
 for(let k=0;k<rest.count;k++){
  const t=fibre.getX(k)
  const distance=p.fromBufferAttribute(rest,k).distanceTo(a.fromBufferAttribute(air,k))
  if(!t){
   roots++
   assert.equal(distance,0,id+' detached root')
  }else if(t===255){
   tips++
   // Measure free ends below the crown, in the back half of the head.
   if(p.x<-790&&p.y<200&&distance>105)napeTips++
   layers.add(Math.round(2*fibre.getY(k)/255))
   phases.add(fibre.getZ(k))
   excursion=Math.max(excursion,distance*.1)
  }
 }
 if(['shihu','okami','rusa'].includes(id))assert.ok(napeTips>=12,id+' missing nape motion '+napeTips)
 if(id==='okami')checkNape(actor.face)
 assert.equal(roots,tips*3,id+' incomplete taper')
 assert.equal(layers.size,3,id+' missing phase group')
 assert.ok(phases.size>24&&excursion>20,id+' rigid strokes')
 // A driver ultimately seen in the mirror needs neither the
 // geometry nor its shaders, even if the actor was on foot first.
 const seated=new Figure(actor,w.view.sh,true)
 assert.equal(seated.head.children.length,0)
 assert.equal(seated.U.forelock,undefined)
 seated.dispose()
}

const touch=new Set(),waves=new Map()
for(const id of ids){
 const {view,car,actor}=await streetView(id)
 const t=view.track
 Object.assign(t,{kit:{id:'suhua'},L:100,n:100,open:new Float32Array(100).fill(1),tl:[0],tr:[0],types:['bridge'],th_:()=>0,wind_:Math.PI/2})
 const start=[-4,-7,0]
 const get=()=>new OnFoot(view,actor,()=>{},{car,stand:start})
 const w=get(),U=w.figure.U
 inspectStrokes(actor,w)
 const wave=U.billow.value
 assert.equal(wave.lengthSq(),0,id+' spring loaded before first frame')

 const {lockWeight:tips,strand,paint,position}=actor.face.attributes
 assert.equal(tips,w.figure.head.children[0].geometry.attributes.lockWeight)
 assert.equal(strand,w.figure.head.children[0].geometry.attributes.strand)
 const layers=new Set()
 let n=0,gold=0
 for(let i=0;i<paint.count;i++){
  if(paint.getW(i)===3&&tips.getX(i)>.125)n++
  if(tips.getX(i)>0&&strand.getX(i)>.8&&strand.getW(i)>.15)layers.add(Math.round(2*strand.getY(i)))
  // Each earring has highlights and shaded vertices in the same hoop.
  if(id==='shihu'&&position.getY(i)<-6500&&Math.abs(position.getZ(i))>9600&&
    paint.getW(i)===0&&paint.getX(i)>88){
   gold++
   assert.equal(tips.getX(i),0,'earring caught in the wind')
  }
  if(tips.getX(i)>0)assert.ok(paint.getW(i)===0||paint.getW(i)===3,id+' facial rig in hair')
  if(id==='okami'&&position.getX(i)>2100&&position.getY(i)<0)assert.equal(tips.getX(i),0)
 }
 assert.ok(n>300,id+' missing ends '+n)
 assert.equal(layers.size,3,id+' fringe depth groups')
 if(id==='shihu')assert.ok(gold>=500)
 const sky={g:0,turn:1,k:1}
 const tick=(car,fps,cover=0)=>{
  car.street(sky,0,0,false,0,.1,false,false,cover,1.85)
  car.step(1/fps)
  car.draw({},1/fps)
 }
 const downwind=new T.Vector3()
 const height=()=>{
  const mat=new T.Matrix3().setFromMatrix4(w.figure.head.matrix)
  return downwind.copy(U.locksBack.value).applyMatrix3(mat).z
 }
 let breeze=0,run=0,peak=0,splay=0
 for(let i=0;i<90;i++){
  tick(w,60)
  breeze=Math.max(breeze,height())
 }
 assert.equal(wave.lengthSq(),0,id+' calm coast should not lift a whole lock')
 assert.ok(breeze>0&&w.wind.press===0,id+' sea breeze')
 w.move(1,0,1,1)
 for(let i=0;i<198;i++){
  tick(w,60,1)
  run=Math.max(run,U.locksL.value.length())
  splay=Math.max(splay,U.locksL.value.distanceTo(U.locksR.value))
 }
 assert.ok(run>.31*w.wind.length&&splay>.088*w.wind.length,id+' riding rigidly')
 w.move(.61,0)
 sky.g=1
 // Follow both sides through the same gust. A single oscillation of
 // the entire haircut cannot produce both stagger and travel to the tip.
 let leftPeak=-Infinity,leftLow=Infinity,split=0,curl=0
 for(let i=0;i<235;i++){
  tick(w,60)
  if(w.acting.action)touch.add(w.acting.action.key)
  peak=Math.max(peak,height())
  assert.ok(wave.toArray().every(x=>Math.abs(x)<2.85),id+' hair impulse escaped')
  leftPeak=Math.max(leftPeak,wave.z)
  leftLow=Math.min(leftLow,wave.z)
  split=Math.max(split,Math.abs(wave.z-wave.w))
  curl=Math.max(curl,Math.abs(wave.x-wave.z))
 }
 assert.ok(leftPeak>.12&&leftLow<-.20&&split>.24&&curl>.13,
  [id,'no curl or follow-through',leftPeak,leftLow,split,curl].join(' '))
 assert.ok(w.wind.side>.62&&w.wind.drag>.065,id+' lateral pressure')
 assert.ok(peak>2*breeze&&peak>run&&peak<=1.22*w.wind.length,id+' squall')
 waves.set(id,peak)
 sky.turn=-1
 for(let i=0;i<75;i++)tick(w,60)
 assert.ok(height()<-.39*w.wind.length&&w.wind.side<-.62,id+' eye reversal')
 w.move(0,0)
 for(let i=0;i<86;i++)tick(w,60,1)
 assert.ok(w.wind.press<.002&&U.locksBack.value.length()<.0001,id+' no gust in shelter')
 assert.ok(wave.length()<.001,id+' hair did not settle behind cover')
 w.dispose()

 // Run at the fifth pace out of the wind. Follow three groups of
 // bangs while airborne, braking, and after they fall back in place.
 const sprint=get(),a=sprint.figure.U.forelock.value
 assert.equal(sprint.figure.head.children.at(-1).geometry,actor.ends,id+' must reuse strokes')
 sprint.move(1,0,1,1,1)
 const lifts=[]
 let separation=0,left=0,right=0
 for(let i=0;i<201;i++){
  tick(sprint,60,1)
  if(i>120){
   lifts.push(a.x)
   separation=Math.max(separation,Math.abs(a.y-a.z))
   const x=sprint.figure.U.sweep.value.x
   left=Math.min(left,x)
   right=Math.max(right,x)
  }
  assert.ok(sprint.figure.U.ripple.value.y<4*Math.PI)
 }
 const fringe=sprint.wind.fringe
 assert.ok(right-left>fringe*.57,id+' asymmetric sweep')
 assert.ok(sprint.figure.U.ripple.value.x>.81*fringe)
 assert.ok(Math.max(...lifts)>fringe&&Math.max(...lifts)-Math.min(...lifts)>.29*fringe,id+' lift')
 assert.ok(separation>.22*fringe,id+' staggered locks')
 sprint.move(0,0)
 tick(sprint,60,1)
 assert.ok(a.length()>.68*fringe,id+' release should not reset hair')
 let forward=0
 // Hair must keep reacting throughout the longer run-out, then
 // settle within a second of the runner actually coming to rest.
 let stoppedAt
 for(let i=0;i<180;i++){
  tick(sprint,60,1)
  if(stoppedAt===undefined&&sprint.velocity.length()<.12)stoppedAt=i
  if(i===72)assert.ok(a.length()>.07*fringe,id+' tracks residual speed')
  forward=Math.max(forward,sprint.figure.U.sweep.value.y)
  if(stoppedAt!==undefined&&i-stoppedAt>=60)break
 }
 assert.ok(stoppedAt>97&&stoppedAt<121,id+' braking under wind')
 assert.ok(forward>.17*fringe,id+' follow-through')
 assert.ok(Math.abs(sprint.figure.U.sweep.value.y)<.002&&sprint.figure.U.ripple.value.x<.001)
 assert.ok(a.length()<.0001,id+' settles')
 sprint.dispose()

 // The driver should be able to react on the move, without having
 // to stop and face the camera for a gesture.
 for(const pace of [[.61,0],[.90,.72]]){
  const exposed=get(),salute=exposed.wind.touch
  exposed.move(pace[0],0,pace[1])
  let saw=false
  for(let i=0;i<132;i++){
   tick(exposed,30)
   if(exposed.acting.action?.key===salute&&exposed.stride>.5)saw=true
  }
  assert.ok(saw,id+' missing '+salute+' at '+pace[0])
  touch.add(salute)
  exposed.dispose()
 }

 // Run the same gust with sparse draws. Use the direction at each
 // physics tick, never integrate the locks on browser paints.
 const snapshots=[]
 for(const fps of [20,30,60]){
  const runner=get()
  runner.move(1,0,1,1,1)
  for(let f=0;f<fps*3;f++)tick(runner,fps)
  const {ripple,sweep,forelock}=runner.figure.U
  assert.equal(ripple.value.w,+(fps===60),id+' suppress sub-Nyquist tip flicker')
  snapshots.push([runner.wind.ends[0].p,forelock.value,sweep.value,runner.figure.U.billow.value])
  runner.dispose()
 }
 for(const [p,angles,part,roll] of snapshots){
  for(let i=0;i<4;i++){
   assert.ok(Math.abs(roll.getComponent(i)-snapshots[0][3].getComponent(i))<.014,
    id+' travelling curl depends on display rate')
  }
  assert.ok(p.distanceTo(snapshots[0][0])<.002,id+' frame dependency')
  assert.ok(angles.distanceTo(snapshots[0][1])<.013,id+' fringe frame dependency')
  assert.ok(Math.abs(part.x-snapshots[0][2].x)<.02,id+' sweep frame dependency')
 }
}
assert.ok(waves.get('kitsune')>waves.get('rusa')*4)
console.log('Six wind responses, tresses at 20/30/60 Hz, walking gestures',...touch)
