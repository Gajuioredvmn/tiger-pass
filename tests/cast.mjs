// node tests/cast.mjs
// Check the shipping Blender derivatives, not a copy of the grip math.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from '../lib/three.module.min.js'
import {CarView,carMaterials} from '../js/carview.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {decodeActor,loadActor} from '../js/driver-model.js'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {DRAW,emptyGrip,parkedLight,SPARK} from '../js/smoke.js'
import {decodeHands} from '../js/hand-mesh.js'
import {rack,reach,steeringAngle} from '../js/steering.js'
import {MODES,DT} from '../js/race.js'
import {seatMotion} from '../js/posture.js'
import {RoadSeat} from '../js/seated-driver.js'
import {expression,loadHead} from '../js/mirror-driver.js'
import {sharedUniforms} from '../js/env.js'

const V=(...p)=>new T.Vector3(...p)
const read=f=>readFileSync(new URL('../data/'+f,import.meta.url))
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+read(f+'.png').toString('base64')))
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
const ids=['tsubame','shihu','kitsune','mikado','rusa','okami']
const near=(x,y,e=.000001)=>assert.ok(Math.abs(x-y)<e,`${x} != ${y}`)
const setups={
 tsubame:{activity:'pop',actTime:.87},
 shihu:{activity:'meal',actTime:1.26},
 kitsune:{activity:'pop',actTime:1.13},
 mikado:{activity:'beat',actTime:.51},
 rusa:{road:.92},
 okami:{gesture:1.42}
}
const finite=m=>assert.ok(m.elements.every(Number.isFinite))
const dt=1/60
const cabData=await pack('cabin')
decodeHands(buffer(gunzipSync(read('driver-hands.bin'))))
decodeGrips(buffer(read('grips77.bin')))
const hands=new Set()

function closed(geo,cut){
 const ix=cut?geo.index.array.subarray(0,cut):geo.index.array
 const n=cut?ix.reduce((hi,i)=>Math.max(hi,i+1),0):geo.attributes.position.count
 const touched=new Set(),links=new Map()
 for(let j=0;j<ix.length;j+=3)for(let k=0;k<3;k++){
  const i=ix[j+k],h=ix[j+(k+1)%3]
  assert.ok(h<n&&h!==i)
  touched.add(h)
  const k0=Math.min(i,h)*n+Math.max(i,h)
  const prev=links.get(k0)||0
  links.set(k0,prev+(i>h?1:2))
 }
 assert.ok(n>(cut?1000:5000))
 assert.equal(touched.size,n)
 assert.equal(links.size,ix.length/2)
 assert.ok([...links.values()].every(x=>x===3))
 assert.equal(n-links.size+ix.length/3,2)
}

for(const [ord,id] of ids.entries()){
 const data=buffer(gunzipSync(read('drivers/'+id+'.bin')))
 const actor=decodeActor(id,data)
 assert.equal(actor.h.driver,id)
 assert.ok(actor.crown>.09&&actor.crown<.24)
 assert.equal(actor.lengths.length,17)
 closed(actor.body,actor.h.body.liningEnd)
 // The nape has its own complexion in body space. It must bridge the
 // chest, neck and head without sharing a triangle with cloth or trim.
 {
  const {position,normal,bones,paint}=actor.body.attributes
  const index=actor.body.index.array,anchors=new Set()
  let low=Infinity,high=-Infinity
  for(let j=0;j<index.length;j+=3){
   const neck=paint.getW(index[j])===3
   for(let k=0;k<3;k++){
    const p=index[j+k]
    assert.equal(paint.getW(p)===3,neck)
    if(!neck)continue
    assert.ok(Math.abs(Math.hypot(normal.getX(p),normal.getY(p),normal.getZ(p))-127)<1)
    anchors.add(bones.getX(p))
    const y=position.getY(p)/16000
    low=Math.min(low,y);high=Math.max(high,y)
   }
  }
  const chin=actor.h.height*(5/6)
  assert.ok(low<chin-.04&&high>chin+.04)
  assert.deepEqual([...anchors].sort(),[2,3,4])
 }
 const sh=sharedUniforms()
 const kit=await pack('cab/'+id)
 const cv=new CarView(id,await pack('cars/'+id),carMaterials(sh,{sg:{value:null}}),0)
 const ext=new Cabin(sh,cabData,{}),interior=new Cabin(sh,cabData,{})
 const seat=new RoadSeat(cv,ext,actor,sh)
 const man=seat.figure
 for(const cab of [ext,interior])cab.dress({pk:kit,h:kit.h,id})
 const car={sp:{id},spd:25,gear:3,steerA:0,beta:0,ax:0,ay:0,brk:0,r:0,response:{vent:.35}}
 const rig={cube:{texture:null},mips:1}
 let clock=0
 function sample(params={},reset=false){
  clock+=dt
  const posture=seatMotion(car,clock,dt)
  const o={car,dt,driveTime:clock,habit:id,posture,ax:car.ax,ay:car.ay,road:0,steer:0,
   a:0,b:0,reach:0,actExit:0,resetHands:reset,...params}
  if(o.road>0)o.gesture=o.road
  interior.pose(o)
  seat.prepare(ext,o)
  const ex=expression(o,ext)
  near(man.U.face.value.x,ex.blink)
  near(man.U.face.value.z,ex.gaze)
  near(man.U.face.value.w,ex.jaw)
  near(ext.U.uWindow.value,interior.U.uWindow.value)
  near(ext.st,interior.st)
  near(ext.phase,interior.phase)
  near(ext.reach,interior.reach)
  assert.equal(ext.toLips,interior.toLips)
  const worn=new Set()
  for(const item of [ext.p.handL,ext.p.handR,...Object.values(ext.props||{})]){
   const u=item.material?.uniforms
   if(!u?.pickupArm||!item.visible||u.hiddenHand?.value)continue
   const side=u.handSide.value
   assert.ok(!worn.has(side),id+' double arm')
   worn.add(side)
   const [wrist,elbow,shoulder]=[0,3,6].map(i=>V().fromArray(u.pickupArm.value.elements,i))
   near(wrist.distanceTo(elbow),.28)
   near(elbow.distanceTo(shoulder),.32)
   const j=side<0?8:14
   const pt=k=>actor.joints[j][k].clone().applyMatrix4(man.m[j]).applyMatrix4(seat.inverse)
   near(pt(0).distanceTo(shoulder),0)
   near(pt(1).sub(pt(0)).normalize().dot(elbow.clone().sub(shoulder).normalize()),1)
   // The seated garment shares one surface from collar to cuff. Its
   // two sleeve pivots must follow the cockpit rig, even on a prop hand.
   const arm=actor.joints[j],fore=actor.joints[j+1]
   const e=arm[0].clone().addScaledVector(arm[1].clone().sub(arm[0]).normalize(),.32)
   const w=e.clone().addScaledVector(fore[1].clone().sub(fore[0]).normalize(),.28)
   const intoCab=p=>p.applyMatrix4(man.m[j+1]).applyMatrix4(seat.inverse)
   near(intoCab(e).distanceTo(elbow),0)
   near(intoCab(w).distanceTo(wrist),0)
   assert.ok(man.U[side<0?'foldL':'foldR'].value.length()<=.048001)
  }
  assert.equal(worn.size,2,id+' missing arm')
  man.m.forEach(finite)
  for(const side of ['L','R']){
   const h=ext.p['hand'+side],inHand=interior.p['hand'+side]
   assert.equal(h.geometry,inHand.geometry)
   assert.equal(h.geometry.userData.driverStyle,ord+1)
   const e=h.material.uniforms,a=inHand.material.uniforms
   for(const k of ['hiddenHand','releaseGrip','rocker','thumb','pinch','candy','foil'])near(e[k].value,a[k].value)
   assert.ok(e.fingers.value.equals(a.fingers.value))
  }
 }
 sample({},true)
 closed(ext.p.handL.geometry)
 hands.add(ext.p.handL.geometry)
 // Full lock, recovery with fingers sliding and an immediate reversal.
 // Reach the side control on both door trims. Check every transition
 // frame: an aligned wrist on the switch can still fold on the way there.
 for(const weight of [0,2]){
  for(const cab of [interior,ext])cab.tune({weight})
  for(let j=0;j<=54;j++){
   car.response.button=T.MathUtils.smoothstep(j,0,19)*(1-T.MathUtils.smoothstep(j,26,49))
   sample({},j===0)
   near(interior.press,ext.press)
   for(const cab of [interior,ext]){
    const f=cab.p.handL
    const a=f.material.uniforms.pickupArm.value.elements
    const fore=V().fromArray(a,3).sub(V().fromArray(a))
    assert.ok(V(0,0,1).transformDirection(f.matrix).angleTo(fore)<.81,id+' folded wrist on window')
    near(fore.length(),.28)
    near(V().fromArray(a,3).distanceTo(V().fromArray(a,6)),.32)
    const key=cab.p.soft.material.uniforms.windowKey.value
    if(!weight&&j===22)assert.ok(key.y!==0)
    if(weight||j===54)near(key.y,0)
    if(j===22){
     near(cab.press,1)
     near(cab.p.handR.material.uniforms.releaseGrip.value,0)
     if(id==='okami')near(f.material.uniforms.pinch.value,1)
    }
   }
  }
 }
 for(const cab of [interior,ext])cab.tune({})
 let opened=0,caught=0
 for(const side of [-1,1]){
  for(let j=0;j<175;j++){
   car.beta=j<98?.21*side:0
   const steer=side*(j<46?3.73*j/46:j<66?3.73:Math.max(0,3.73-(j-66)*.107))
   car.steerA=steer/12.75
   car.ay=steer*2.8
   sample({steer})
   if(j===64){
    // Follow the actual posed head and shoulders. The pelvis stays
    // in the seat when both arms bank to the inside of the turn.
    const head=actor.centre.clone().applyMatrix4(man.m[4])
    const hip=actor.joints[0][0].clone().applyMatrix4(man.m[0])
    const p=car.posture
    assert.ok(p.right*side>.043&&p.roll*side>.10&&p.eyeRight*side>.035,id+' torso')
    assert.ok((head.z-seat.fit.z)*side>.04&&Math.abs(hip.z-seat.fit.z)<.034,id+' seat')
    for(const cab of [interior,ext]){
     const [l,r]=['L','R'].map(k=>cab.p['hand'+k].material.uniforms.pickupArm.value.elements)
     assert.ok((l[6]+r[6])*side>.023&&(l[3]+r[3])*side>.065,id+' arm lean')
    }
   }
   for(const cab of [interior,ext])for(const hand of ['L','R']){
    const palm=cab.p['hand'+hand]
    if(palm.material.uniforms.releaseGrip.value<=.95)continue
    const pts=cab.p['sl'+hand].material.uniforms.pickupArm.value.elements
    const fore=V().fromArray(pts,3).sub(V().fromArray(pts))
    assert.ok(V(0,0,1).transformDirection(palm.matrix).angleTo(fore)<.80,id+' folded wrist '+hand)
   }
   opened=Math.max(opened,ext.column.pose.glide)
   caught=Math.max(caught,ext.column.pose.grab)
  }
 }
 assert.ok(opened>.8&&caught>.5,id)
 // The driving and external rigs use the same live rack, even
 // during a grip change at full lock and an immediate countersteer.
 Object.assign(car,{sp:{id,wb:2.5,lock:39},wheelA:0,wheelV:0,steerA:0,ay:0,aS:15,asst:MODES.normal.asst})
 for(const v of [0,25,27,13])for(const direction of v===13?[-1,1]:[1]){
  car.tr={kit:v===27||v===13?{id:'suhua'}:{id:'taipei',city:true}}
  car.spd=car.fwd=v
  for(let i=0;i<158;i++){
   const side=direction*(i<7?0:i<63?1:i<122?-1:0)
   car.beta=v&&v!==13&&i>=27&&i<77?-.24:0
   car.kd=car.beta?.96:0
   for(let j=0;j<4;j++){
    car.steerA+=T.MathUtils.clamp(side*reach(car)-car.steerA,-7.5*DT,7.5*DT)
    rack(car,DT,side,v===13)
   }
   const smoke=id==='okami'
   sample({steer:steeringAngle(car),road:smoke?2.28:0},!i)
   near(interior.st,steeringAngle(car))
   if(v===27&&i===30)assert.ok(interior.passHold&&ext.passHold,id+' mountain grip')
   if(v===13){
    const from=interior.passHold,to=ext.passHold
    assert.ok(from&&to,id+' shared mountain pose')
    for(let j=0;j<2;j++){
     near(from.hands[j].reverse||0,to.hands[j].reverse||0)
     near(from.hands[j].lift,to.hands[j].lift)
    }
    if(i===60){
     const lower=from.hands[+(direction<0)]
     assert.ok(lower.reverse===1&&!lower.lift,id+' backhand '+[direction,lower.phi,lower.reverse,lower.lift])
    }
   }
   near(interior.grab,ext.grab)
   near(interior.glide,ext.glide)
   for(const key of ['handL','handR']){
    const at=k=>k.p[key].material.uniforms.wheelAt.value
    near(V().copy(at(ext)).distanceTo(V().copy(at(interior))),0)
   }
   if(i===60||i===119){
    const head=actor.centre.clone().applyMatrix4(man.m[4])
    const hip=actor.joints[0][0].clone().applyMatrix4(man.m[0])
    assert.ok((head.z-seat.fit.z)*side>.038&&Math.abs(hip.z-seat.fit.z)<.035,id+' live lean '+[v,side,head.z-seat.fit.z,hip.z-seat.fit.z])
    assert.ok(car.posture.eyeRight*side>.035,id+' eye bank')
   }
   if(smoke)for(const cab of [interior,ext]){
    assert.ok(cab.props.stick.visible)
    const lip=V(-.024,0,0).applyMatrix4(cab.props.stick.matrix)
    near(lip.distanceTo(cab.mouth.at),0)
   }
  }
 }
 delete car.wheelA
 delete car.asst
 car.steerA=car.ay=car.beta=car.kd=0
 for(const params of [{reach:1},{activity:'drink',actTime:1.37},setups[id],{}]){
  for(let j=0;j<45;j++)sample(params,!j)
  seat.attach(ext,rig,{})
  assert.equal(ext.U.uMir.value,null)
  for(const [a,b] of seat.links)if(b.visible){
   assert.equal(b.material,a.material)
   assert.equal(b.geometry,a.geometry)
   assert.ok(b.matrixWorld.equals(a.matrix))
  }
  if(params.activity==='meal'){
   assert.ok(ext.snacks.tray.visible)
   assert.equal(man.skin.geometry.drawRange.count,actor.h.body.legsEnd)
   near(man.U.drape.value.x,1);near(man.U.drape.value.y,1)
   const {chestEnd,carryEnd}=actor.h.body,cloth=actor.body
   const pieces=cloth.index.array.subarray(chestEnd,carryEnd)
   assert.ok(pieces.length>0&&pieces.every(i=>cloth.attributes.paint.getW(i)===2))
   const tray=V().setFromMatrixPosition(ext.lap)
   const hip=actor.joints[11][0].clone().applyMatrix4(man.m[11]).applyMatrix4(seat.inverse)
   const knee=actor.joints[11][1].clone().applyMatrix4(man.m[11]).applyMatrix4(seat.inverse)
   assert.ok(tray.z>knee.z&&tray.z<hip.z)
   assert.ok(knee.y>hip.y)
  }
 }
 if(id==='okami'){
  // After re-entry the rolling pickup uses two hands in succession.
  // Switch from the rear to the side window while the filter is at
  // the lips. Both rigs must keep it there on their own face anchors.
  emptyGrip(car)
  let lit=false,fire=false,atLips=false
  for(let i=0;i<7/dt&&car.relight;i++){
   parkedLight(car,clock+dt,dt)
   const t=car.relight?.time
   sample({road:car.roadGesture,gesture:t||undefined},!i)
   seat.attach(ext,rig,{},i%3)
   const held=!car.relight||t>=DRAW.lips
   for(const cab of [ext,interior]){
    const {stick,flame,trail}=cab.props
    assert.equal(stick.visible,!car.relight||t>=.39)
    assert.equal(trail.visible,!car.relight||t>DRAW.held+SPARK)
    if(held)near(V(-.024,0,0).applyMatrix4(stick.matrix).distanceTo(cab.mouth.at),0)
    if(flame.visible)assert.ok(held&&t>DRAW.held)
   }
   for(const part of ['stick','body','flame','trail']){
    const src=ext.props[part],copy=seat.links.get(src)
    assert.equal(src.visible,interior.props[part].visible,part)
    assert.equal(!!copy?.visible,src.visible,part)
    if(src.visible)assert.ok(copy.matrixWorld.equals(src.matrix))
   }
   atLips ||= held&&!ext.props.trail.visible
   fire ||= ext.props.flame.visible
   lit ||= ext.props.trail.visible
  }
  assert.ok(atLips&&fire&&lit&&!car.relight&&car.roadGesture===DRAW.wait)
 }
 seat.hide()
 assert.equal(man.g.visible,false)
 seat.dispose()
 assert.equal(seat.links.size,0)
 assert.equal(man.g.parent,null)
}
assert.equal(hands.size,6)
// A poor connection may leave only the old mirror head in the browser
// cache. Do not keep requesting the body every frame. Retry at the grid.
const network=globalThis.fetch,warn=console.warn
try{
 let tries=0
 console.warn=()=>{}
 globalThis.fetch=async url=>{
  if(url.startsWith('data/drivers/')&&++tries===1)return new Response('',{status:503})
  return new Response(read(url.slice(5).split('?')[0]))
 }
 const fallback=await loadHead('tsubame')
 assert.ok(fallback?.isBufferGeometry&&!fallback.userData.driver)
 for(let i=0;i<180;i++){
  assert.equal(loadHead('tsubame'),fallback)
  assert.equal(loadActor('tsubame'),null)
 }
 assert.equal(tries,1)
 const again=loadHead('tsubame',true)
 assert.equal(loadHead('tsubame',true),again)
 const recovered=await again
 assert.equal(recovered.userData.driver,'tsubame')
 assert.equal(recovered,loadActor('tsubame').face)
 assert.equal(tries,2)
}finally{
 globalThis.fetch=network
 console.warn=warn
}
console.log('cast: six closed steering hands, fixed arm spans, shoulder, window, grip, face and prop continuity')
