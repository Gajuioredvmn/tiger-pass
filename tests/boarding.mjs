import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from '../lib/three.module.min.js'
import {CarView,carMaterials} from '../js/carview.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Boarding} from '../js/boarding.js'
import {decodeActor} from '../js/driver-model.js'
import {onDoor} from '../js/car-door.js'
import {sharedUniforms} from '../js/env.js'

const ids=['tsubame','shihu','kitsune','mikado','rusa','okami']
const read=f=>readFileSync(new URL('../data/'+f,import.meta.url))
const carData=async id=>parsePack(await fetchBuf('data:image/png;base64,'+read('cars/'+id+'.png').toString('base64')))
const finite=p=>p.toArray().every(Number.isFinite)
const sh=sharedUniforms()
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} (expected ${b})`)
for(const id of ids){
 const raw=gunzipSync(read('drivers/'+id+'.bin'))
 const actor=decodeActor(id,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
 const cv=new CarView(id,await carData(id),carMaterials(sh,{sg:{value:null}}),0)
 const view={scene:new T.Scene(),cars:[cv],sh}
 // Walk and turn back abruptly in both directions. One shoe always
 // bears weight, including the transition to lining up at the handle.
 const walker=new Boarding(view,actor)
 const turns=[[1,0],[0,0],[0,-1],[-1,0],[0,1],[1,.6],[-1,-.9],[1,0],[-1,0],[0,0]]
 const joint=i=>actor.joints[i][0].clone().applyMatrix4(walker.figure.m[i])
 // At toe-off the heel rises while the ball of the foot stays put.
 // Track the lowest vertex between the two frames, not a fixed pivot
 // or the ankle, whose path is different on a sneaker and a work boot.
 const soles=[7,13].map(bone=>{
  const points=[],{position,bones}=actor.body.attributes
  for(let i=0;i<position.count;i++)if(bones.getX(i)===bone&&position.getY(i)<1200)
   points.push(new T.Vector3().fromBufferAttribute(position,i).multiplyScalar(1/16000))
  assert.ok(points.length>12)
  return points
 })
 let feet,hips,rolls=0,worstSlip=0,worstLift=0
 for(let i=0;i<680&&!walker.enter;i++){
  if(i<390)walker.move(...turns[Math.floor(i/39)])
  else if(i===390)walker.use()
  walker.step(1/60)
  walker.pose()
  const planted=walker.steps.map(h=>h.p.y-h.rest.y<1e-5)
  const ankles=[joint(7),joint(13)],hip=joint(0)
  assert.ok(planted.some(Boolean),id+' lost support')
  assert.ok(ankles[0].distanceTo(ankles[1])>.14&&joint(6).distanceTo(joint(12))>.12,id+' crossed legs')
  if(hips)assert.ok(hips.distanceTo(hip)<.032,id+' hip jump')
  const shoes=[7,13].map(i=>walker.figure.m[i].clone()),push=walker.steps.map(h=>!!h.push)
  if(feet)for(let f=0;f<2;f++){
   if(!planted[f]||!feet.planted[f])continue
   if(!push[f]&&!feet.push[f])assert.ok(feet.ankles[f].distanceTo(ankles[f])<.005,id+' sliding flat shoe')
   else rolls++
   const a=new T.Vector3(),b=new T.Vector3()
   let best=Infinity,slip=0,ground=Infinity
   for(const p of soles[f]){
    a.copy(p).applyMatrix4(feet.shoes[f])
    b.copy(p).applyMatrix4(shoes[f])
    ground=Math.min(ground,b.y)
    if(a.y+b.y<best){
     best=a.y+b.y
     slip=Math.hypot(a.x-b.x,a.z-b.z)
    }
   }
   worstSlip=Math.max(worstSlip,slip)
   worstLift=Math.max(worstLift,Math.abs(ground-walker.floor(ankles[f].x,ankles[f].z)))
  }
  feet={ankles,planted,shoes,push};hips=hip
 }
 console.log(id,'contact',rolls,worstSlip,worstLift)
 assert.ok(rolls>60&&worstSlip<.002&&worstLift<.001,id+' toe roll and sole contact')
 assert.ok(walker.enter,id+' approach')
 walker.dispose()
 const sounds=[]
 const old=cv.parts.driver.visible
 const b=new Boarding(view,actor,(s,p)=>{assert.ok(finite(p));sounds.push(s)})
 const {joints:j,lengths}=actor
 const m=b.figure.m
 const point=(i,k=0)=>j[i][k].clone().applyMatrix4(m[i])
 const paint=()=>{
  let camera={}
  b.draw(camera)
  assert.ok(finite(camera.p)&&finite(camera.q)&&camera.p.distanceTo(camera.q)>.72)
  assert.ok(camera.fov>=28&&camera.fov<60)
  assert.ok(m.every(q=>q.elements.every(Number.isFinite)))
  // The rig can bend and rotate, never stretch. At no point can a
  // camera move, a short door or a shoulder turn break limb contact.
  for(const k of [5,8,11,14]){
   for(let q=k;q<=k+1;q++){
    near(point(q).distanceTo(point(q,1)),lengths[q])
    near(j[q+1][0].clone().applyMatrix4(m[q]).distanceTo(point(q+1)),0,.00003)
   }
  }
  return camera
 }
 assert.ok(cv.boarding&&!cv.parts.driver.visible)
 assert.ok(b.door.leaves.length>=2)
 for(const {leaf,mesh,fixed,original} of b.door.leaves){
  assert.equal(mesh.geometry,fixed)
  assert.ok(leaf.geometry.index.count>15&&fixed.index.count>15)
  assert.notEqual(mesh.geometry,original)
 }
 const start=b.pos.clone()
 b.move(1,0);b.step(.3);b.move(0,0);b.step(.84)
 assert.ok(b.pos.x>start.x+.22)
 b.inspect();b.move(0,0);b.step(1)
 assert.equal(b.portrait,1)
 const held=b.pos.clone(),front=paint()
 // The camera should first find the framing and expression in the
 // Blender sheet, then let the driver breathe and look around again.
 const slot=ids.indexOf(id),features=b.figure.U.face.value
 near(features.x,id==='shihu'?.55:0)
 near(features.z,[-.78,.46,-.79,.77,.88,.84][slot])
 near(features.w,id==='mikado'?.70:0)
 const head=actor.centre.clone().applyMatrix4(b.figure.m[4]).applyMatrix4(b.group.matrix)
 const offset=front.p.clone().sub(head)
 near(Math.atan2(offset.z,offset.x),[-.228,.468,-.352,.247,.539,.605][slot])
 // Head-space direction from the Blender portrait camera. Checking the
 // orbit alone misses changes to a character's chin or head inclination.
 const lensDir=offset.clone().transformDirection(b.figure.m[4].clone().invert())
 near(Math.atan2(lensDir.z,lensDir.x),[-.198,.329,-.250,.218,.485,.593][slot],.003)
 near(lensDir.y,[.009,-.069,.003,-.073,-.085,-.056][slot],.003)
 b.step(2.25);paint()
 assert.ok(Math.abs(features.z)<=.2,id+' gaze settled')
 near(features.w,0)
 b.move(-1,-1);b.step(3)
 const profile=paint()
 near(held.distanceTo(b.pos),0)
 assert.ok(front.p.distanceTo(profile.p)>2)
 b.move(1,1);b.step(4);paint()
 b.use();b.move(0,0)
 for(let i=0;i<270&&!b.enter;i++)b.step(1/40)
 assert.ok(b.near&&b.enter&&!b.inspecting&&!b.portrait)
 near(b.pos.distanceTo(b.start),0)
 const startCues=sounds.length
 let travel=0,peak=0,worst=0,last,reach=0,roof=-1,plant=0,hinge=0
 let apron,split=0
 while(!b.done){
  paint()
  let d=b.door.spec,t=b.elapsed,h=actor.centre.clone().applyMatrix4(m[4])
  if(id==='shihu'){
   // A continuous skirt stretches over the raised knee before the
   // second foot enters. The outline uses the same drape as the pocket.
   const {drape,thighL,thighR}=b.figure.U
   near(thighL.value.length(),1)
   near(thighR.value.length(),1)
   const {x,y}=drape.value
   assert.ok(x>=0&&y>=0&&x<=1&&y<=1)
   split=Math.max(split,Math.abs(x-y))
   if(apron)assert.ok(apron.sub(drape.value).length()<.125,'abrupt apron movement')
   apron=drape.value.clone()
  }
  if(t>.4&&t<.74)reach=Math.max(reach,point(16).distanceTo(onDoor(d,d.handle,b.angle)))
  if(h.z>-d.width+.086)roof=Math.max(roof,h.y+actor.crown-cv.geo.cab[2])
  travel+=Math.abs(b.angle-(last?.angle||0));peak=Math.max(peak,b.angle)
  const now=[7,10,13,16,6,9,12,15].map(i=>point(i))
  if(t<2.45){
   const gap=Math.min(now[0].y-j[7][0].y,now[2].y-j[13][0].y)
   plant=Math.max(plant,Math.abs(gap))
  }
  if(last)for(let i=0;i<now.length;i++){
   const delta=now[i].distanceTo(last.now[i])
   if(i<4)worst=Math.max(worst,delta)
   else hinge=Math.max(hinge,delta)
  }
  last={angle:b.angle,now}
  b.step(1/60)
 }
 if(id==='shihu'){
  assert.ok(split>.07&&split<.141)
  // With thighs clear of the torso both knees rest just below the
  // 97 degree end pose. Keep the independent folds on each side.
  near(apron.x,.9632,.002);near(apron.y,.9792,.002)
  assert.ok(apron.y>apron.x&&apron.w>apron.z)
 }
 assert.deepEqual(sounds.slice(startCues),['latch','step','step','step','mat','seat','close'])
 assert.ok(peak>.96&&travel<2.025,'single arc and quiet latch')
 assert.ok(worst<.042&&hinge<.05,id+' limb jump '+worst+' / '+hinge)
 assert.ok(plant<.002,id+' lost its footing '+plant)
 assert.ok(roof<0,'duck below the roof before crossing the sill')
 assert.ok(reach<.09,'door handle within the palm')
 near(b.angle,0)
 // A hand can be in the right spot and still be folded at the cuff.
 // Measure both sides on the settled bones, including a relaxed low hold.
 for(const i of [8,14]){
  const upper=point(i+1).sub(point(i)),fore=point(i+2).sub(point(i+1))
  const palm=point(i+2,1).sub(point(i+2))
  const bend=palm.angleTo(fore)*180/Math.PI
  const elbow=180-upper.angleTo(fore)*180/Math.PI
  assert.ok(bend<8,id+' parked wrist '+bend)
  assert.ok(elbow>100&&elbow<156,id+' parked elbow '+elbow)
  near(upper.length(),actor.lengths[i],.0002)
  near(fore.length(),actor.lengths[i+1],.0002)
 }
 console.log(id,'door wrist',reach.toFixed(3),'roof',roof.toFixed(3),'max step',worst.toFixed(3),'swing',travel.toFixed(3))
 const leaves=b.door.leaves
 b.dispose()
 for(const {mesh,original} of leaves)assert.equal(mesh.geometry,original)
 assert.equal(cv.parts.driver.visible,old)
 assert.ok(!cv.boarding&&!cv.walker)
 assert.equal(view.scene.children.length,0)
 // Abort while opening, with a second instance on the same car.
 const other=new Boarding(view,actor)
 other.use()
 for(let r=0;r<300&&!other.enter;r++)other.step(1/45)
 other.step(.99);other.draw({})
 assert.ok(other.angle>.18)
 other.skip();other.dispose()
 assert.ok(!cv.boarding&&!other.group.parent&&!other.door.group.parent)
}
