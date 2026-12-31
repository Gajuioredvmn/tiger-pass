// Exercise a single cockpit across race, replay and kit switches.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Cams,cabinLens} from '../js/cam.js'
import {GEO} from '../js/carview.js'
import {locateCabin} from '../js/view.js'
import {Group,Matrix4,PerspectiveCamera,Quaternion,Vector3} from '../lib/three.module.min.js'
import {parsePack,fetchBuf} from '../js/pack.js'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {Game,roadHands} from '../js/game.js'
import {seatMotion} from '../js/posture.js'
import {driversStep,toggleWindow} from '../js/driver-response.js'
import {drinkPose} from '../js/refreshments.js'
import {DRAW,transferTimes} from '../js/routine.js'
import {Mood} from '../js/mood.js'
import {sharedUniforms} from '../js/env.js'

const get=file=>readFileSync(new URL('../data/'+file,import.meta.url))
const unpack=async file=>parsePack(await fetchBuf('data:image/png;base64,'+get(file+'.png').toString('base64')))
const raw=get('grips77.bin')
decodeGrips(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
const sh=sharedUniforms()
sh.uNight={value:0}
const cab=new Cabin(sh,await unpack('cabin'),{})
// The first display of a cabin can precede the race reset. A Vector4
// made without arguments has w=1, which folded the little finger back
// through the leather on the very first two frames.
for(const key of ['handL','handR']){
 const u=cab.p[key].material.uniforms
 for(const name of ['tipOpen','tipClose'])assert.deepEqual(u[name].value.toArray(),[0,0,0,0],key+' '+name+' digit starts neutral')
}
const kits=new Map()
const dt=1/60
async function swap(id,dt=1/60){
 if(!kits.has(id)){
  const pk=await unpack('cab/'+id)
  kits.set(id,{id,pk,h:pk.h,face:{id}})
 }
 cab.dress(kits.get(id))
 const car={sp:{id},spd:24,steerA:0,x:0,y:0,z:0,s:0,gear:3,ax:0,ay:0,beta:0,brk:0,r:0}
 const g={race:{time:0},state:'race',v:{cabin:cab},cam:{mode:'cockpit'},lev:[{}],
  S:{tod:'day'},handDt:dt,emit(){}}
 return (t,grid=false,inputs)=>{
  if(inputs)Object.assign(car,inputs)
  g.state=grid?'grid':'race'
  g.stT=t;g.race.time=t
  car.spd=grid?0:(inputs?.spd??24)
  if(!grid){
   roadHands(car,t,dt)
   driversStep([car],[],t,dt,false)
  }
  const L=Game.prototype.shiftLever.call(g,0,car,dt)
  seatMotion(car,t,dt,L.h)
  const o=Game.prototype.cabI.call(g,car,0)
  cab.pose({...o,dt})
  assert.equal(o.habit,id)
  return o
 }
}
const owned=['body','flame','lighter','cap','wheel','smoker','stick','trail','breath','ash','dust']
// Free roam returns to the cockpit without a countdown. Both a
// hand-off from a previously lit car and a fresh start use this path.
for(const hz of [20,30,60,120]){
 const step=await swap('okami',1/hz),p=step(0).car
 const back=()=>Game.prototype.offFoot.call({race:{p},foot:{seatMix:1,dispose(){}},
  seatView:'cockpit',cam:{inside:true},emit(){}},true)
 assert.ok(cab.props.stick.visible)
 back()
 let took=-1,spark=-1,puff=-1,smoke=-1
 for(let i=1;i<=hz*7;i++){
  const t=i/hz,o=step(t,false,{spd:0})
  const {stick,flame,trail}=cab.props
  if(t<.85)assert.ok(!o.gesture&&!stick.visible&&!flame.visible&&!trail.visible)
  if(stick.visible&&took<0)took=t
  if(flame.visible&&spark<0)spark=t
  if(trail.visible&&smoke<0)smoke=t
  if(p.exhaleTime>0&&puff<0){
   assert.ok(o.gesture>3.01&&!cab.props.smoker.visible,'exhaled before the catch')
   puff=t
  }
  if(took>0)assert.ok(stick.visible,[hz,'lost grip',t,o.gesture,p.relight?.time])
  if(spark<0)assert.ok(!trail.visible&&!p.burn&&!p.exhaleTime)
  if(o.gesture)assert.ok(!p.activity&&!p.response.button)
 }
 assert.ok(took>1.15&&spark>took+.65&&smoke>spark&&puff>smoke,[hz,took,spark,smoke,puff])
 assert.ok(!p.relight&&p.burn>0&&cab.props.stick.visible)
 // An early departure can interrupt the hand on the way to the lips
 // or once the flame is already there. The unlit return never glows,
 // the lit one finishes the catch and continues its single exhale.
 for(const [i,when] of [.72,1.36,1.54,1.73,2.32,2.65].entries()){
  back()
  const base=7+i*6,lit=when>1.51
  let stamp=-1,lastCloud=0,lever=false
  const turn=when===1.54||when===2.32
  for(let j=1;j<=hz*5;j++){
   const now=base+j/hz
   if(stamp<0&&p.relight?.time>=when)stamp=now
   const move=stamp>=0
   const urgent=turn&&move&&now-stamp<.36
   step(now,false,{spd:move?5:0,thr:move?.49:0,steerA:urgent?.34:0,shT:urgent?.12:0})
   if(!move)continue
   if(turn&&p.relight?.time)assert.equal(cab.reach,0)
   if(turn&&cab.reach>.96)lever=true
   const {stick,flame,trail}=cab.props
   if(!lit)assert.ok(!flame.visible&&!trail.visible&&!p.burn&&!p.exhaleTime)
   else{
    assert.ok(stick.visible,[hz,when,now])
    if(p.exhaleTime>0&&lastCloud>0)assert.ok(p.exhaleTime>lastCloud)
    lastCloud=p.exhaleTime
   }
  }
  assert.ok(stamp>base)
  if(turn)assert.ok(lever,'gear change was lost after ignition')
  assert.equal(cab.props.stick.visible,lit)
  assert.equal(!!p.relight,!lit)
  if(!lit)assert.equal(p.relight.time,0)
 }
 back()
 let queued=false,served=false,carry=false,fire=false,cloud=0,before=0,coals=false,atLip=false,lit=false,wentBack=false
 for(let i=1;i<=hz*45;i++){
  // Drive off before the parked gesture. Interrupt the first attempt
  // at the lips to change gear; wait there, then resume on the straight.
  const t=i/hz,corner=t>3.55&&t<5.3
  // A missed presentation can leave the selector pending when the
  // other hand has already brought the cigarette up to his mouth.
  if(hz===20&&wentBack&&!queued&&p.relight?.time>DRAW.held+.46){
   cab.pendingShift=true
   queued=true
  }
  const o=step(43+t,false,{spd:14,thr:.42,shT:t>3.65&&t<3.81?.13:0,steerA:corner?.21:0})
  const {stick,flame,trail,breath}=cab.props
  const s=p.relight
  const stamp=[hz,t,s?.time,s?.abort,p.roadGesture,p.activity].join(' ')
  if(t<.68)assert.ok(!o.gesture&&!stick.visible&&!flame.visible&&!trail.visible,stamp)
  if(s){
   assert.ok(!p.activity&&!p.burn&&!p.exhaleTime&&!p.flick,stamp)
   if(queued&&s.time>DRAW.held)assert.equal(cab.reach,0,stamp)
   if(flame.visible)fire=true
   if(s.time>DRAW.held+1.51)lit=true
   if(!lit)assert.ok(!trail.visible,stamp)
   if(s.time>=DRAW.lips)atLip=true
   if(t>4&&corner)assert.ok(s.time===DRAW.held&&!flame.visible&&!trail.visible,stamp)
   if(cab.reach>.96)wentBack=true
   if(s.time>0)assert.ok(s.rolling,stamp)
   if(s.time>=DRAW.lips){
    const lip=new Vector3(-.024,0,0).applyMatrix4(stick.matrix)
    assert.ok(lip.distanceTo(cab.mouth.at)<1e-5,stamp+' lips')
   }
   if(s.time>.055&&s.time<DRAW.held-.09)assert.equal(cab.reach,0,stamp)
   const open=side=>cab.p['hand'+side].material.uniforms.releaseGrip.value>.10
   if(!cab.phase&&!cab.reach)assert.ok(!open('L')||!open('R'),stamp+' no supporting grip')
  }
  if(stick.visible)carry=true
  if(queued&&!s&&fire&&cab.reach>.96)served=true
  if(carry)assert.ok(stick.visible,stamp+' lost cigarette')
  if(trail.visible){assert.ok(fire&&atLip,stamp);coals=true}
  if(coals)assert.ok(trail.visible,stamp+' lost ember')
  if(!before&&p.exhaleTime>0){assert.ok(lit,stamp);cloud++}
  before=p.exhaleTime
 }
 if(hz===20)assert.ok(queued&&served&&!cab.pendingShift,[hz,queued,served,'deferred lever'])
 assert.ok(carry&&coals&&lit&&wentBack&&cloud>=2&&p.burn>0&&!p.relight,[hz,carry,coals,lit,wentBack,cloud,p.burn])
}
console.log('Parked pickup, departure, interrupted lighter, first breath and next draw passed')

// Creeping past a line of traffic after boarding: keep both hands
// for reversing, then light and return to ordinary repeated draws.
// Re-enter with the chase camera selected. The same driver state
// feeds the cockpit observed below.
{
 const step=await swap('okami'),p=step(0).car
 const game={race:{p},foot:{seatMix:1,dispose(){}},seatView:'chase',cam:{inside:false,reset(){}},v:{},emit(){}}
 Game.prototype.offFoot.call(game,true)
 assert.equal(game.cam.mode,'chase')
 let first=0,count=0,prev=false,lit=false
 for(let i=1;i<=60*53;i++){
  const t=i/60,reverse=t<3,joining=!reverse&&t<4
  const o=step(14+t,false,{spd:4,thr:joining?.6:.13,ax:joining?2.5:0,fwd:reverse?-4:4,rev:reverse})
  if(t<4)assert.ok(!o.gesture&&!cab.props.stick.visible,'lighter during reverse or launch')
  if(cab.props.trail.visible)lit=true
  if(p.exhaleTime>0&&!prev){
   assert(lit,'exhaled without a light')
   if(!count)first=t
   count++
  }
  prev=p.exhaleTime>0
 }
 assert(first>4&&first<18&&count>=2&&!p.relight&&p.roadGesture===0,[first,count,p.roadGesture])
}
console.log('Reverse, slow traffic and repeated draws passed')

for(const id of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
 const light=await swap('okami')
 light(1.25,true)
 assert.ok(cab.props.stick.visible&&cab.props.lighter.visible)
 const old=cab.beverage,step=await swap(id),b=cab.beverage
 if(id!=='okami'){
  for(const m of [old.mesh,old.top])assert.equal(m.parent,null)
 }
 const shell=cab.p.shell
 assert.equal(b.id,id)
 const src=kits.get(id),pos=src.pk.get(src.h.parts.shell.p)
 assert.notEqual(shell.geometry.attributes.position.array,pos)
 // The cup must be above the vent ring throughout lateral motion,
 // including putting it down early when a turn interrupts a sip.
 for(let i=0;i<=160;i++)for(let j=0;j<=24;j++){
  const {pose,arm}=drinkPose(b,2.65*i/160,j/24)
  const p=new Vector3().setFromMatrixPosition(pose).sub(b.base)
  if(Math.hypot(p.x,p.z)>.002&&Math.hypot(p.x,p.z)<.04)assert.ok(p.y>.069,id+' clipped rack')
  if(arm<.999)assert.ok(p.length()<.00001)
 }
 // Brake at, before and after lip contact. Even at the fastest
 // return, move the wrist continuously through the opening of the rack.
 for(const hz of [30,60,120])for(let i=0;i<=80;i++){
  const time=2.65*i/80
  let prev=null
  for(let j=0;j<=Math.ceil(.29*hz);j++){
   const {hand,arm}=drinkPose(b,time,Math.min(1,j/(.29*hz)))
   if(arm<.999)break
   const wrist=new Vector3(.132,-.037,.058).applyMatrix4(hand)
   if(prev)assert.ok(prev.distanceTo(wrist)*hz<6.3,[id,hz,time,'cup return'])
   prev=wrist
  }
 }
 let tap=false,open=false,drink=false,returned=false
 for(let frame=0;frame<=36/dt;frame++){
  const o=step(frame*dt)
  if(id!=='okami')for(const key of owned)assert.ok(!cab.props[key]?.visible,id+' inherited '+key)
  tap||=cab.press>.9
  open||=cab.U.uWindow.value>.8
  if(cab.drinkPose){
   assert.equal(o.activity,'drink')
   assert.ok(cab.props.cup.visible&&b.mesh.visible)
   assert.equal(shell.geometry.index,b.empty)
   drink||=cab.toLips>.999
  }else{
   assert.equal(shell.geometry.index,b.original)
   assert.ok(!b.mesh.visible)
   if(drink)returned=true
  }
 }
 assert.ok(tap&&open&&drink&&returned,[id,tap,open,drink,returned].join(' '))
 console.log(id,'window, personal drink, uninterrupted hand, rack and kit swap passed')
}

// If the wheel turns past the wrist while taking an item from the lips,
// choosing a new shortest quaternion arc each frame can flip the hand.
for(const id of ['kitsune','okami'])for(const fps of [30,60,120])for(const dir of [1,-1]){
 const step=await swap(id)
 const o=step(0)
 const prev=new Quaternion(),q=new Quaternion()
 const p=new Vector3(),scale=new Vector3()
 for(let j=0;j<=fps*.57;j++){
  const t=j/fps
  cab.pose({...o,handDt:1/fps,steer:dir*Math.min(3.8,t*22),resetHands:!j,
   activity:'retrieve',actTime:t*1.86,actExit:0})
  cab.p.handR.matrix.decompose(p,q,scale)
  if(j)assert.ok(q.angleTo(prev)*fps<34,[id,'wrist reversal',fps,t])
  prev.copy(q)
 }
}
console.log('Return to the lips during countersteer passed')

// Turn back part-way through either pass. The column must reverse
// immediately, while the free hand finishes its arc to a real contact.
for(const id of kits.keys()){
 const step=await swap(id),o=step(0)
 for(const fps of [30,60,120])for(const dir of [-1,1])for(const pass of [0,1]){
  const h=1/fps
  let reverse=false,caught=false,turned=false,pad=null,landed=-1
  for(let j=0;j<fps*1.75;j++){
   const goal=dir*(reverse?-.75:3.58)
   cab.pose({...o,handDt:h,steer:goal,resetHands:!j})
   const p=dir*cab.phase
   if(!reverse&&p>pass+.21){reverse=true;pad=pass+1}
   if(!reverse)continue
   if(dir*cab.st<0)turned=true
   if(caught){
    if(!pass&&(j-landed)*h<.064)assert.equal(p,pad,id+' lifted the same hand too soon')
    continue
   }
   assert.ok(p>pass,id+' changed direction without landing at '+pad)
   if(p!==pad)continue
   for(const hand of [cab.p.handL,cab.p.handR]){
    const q=new Vector3().setFromMatrixPosition(hand.matrix).applyMatrix4(cab.U.rimInv.value)
    const gap=Math.hypot(Math.hypot(q.x,q.y)-cab.h.RR,q.z)
    assert.ok(gap<.003,id+' missed the rim '+gap)
   }
   caught=true
   landed=j
  }
  assert.ok(reverse&&caught&&turned,[id,fps,dir,pass])
  assert.equal(Math.abs(cab.phase),0)
 }
}
console.log('Both crossover landings passed for six drivers at 30/60/120 Hz')

// An early upshift, then a drink on the first straight out of the turn.
// Advance the actual lever and hand rigs, including a held steering input.
for(const id of ['tsubame','mikado','shihu','rusa'])for(const hz of [30,60,120]){
 const h=1/hz,step=await swap(id,h),o=step(0)
 o.car.response.due=50
 o.car.routine.due=.5
 if(id==='mikado')o.car.routine.i=1 // The drink follows his first beat.
 if(id==='rusa')o.car.handRoutine.due=30
 let shifting=false,pickup=false
 const last=new Vector3(),p=new Vector3(),q=new Vector3()
 for(let j=1;j<=hz*4;j++){
  const t=j*h,turn=t<.45
  const c=step(t,false,{steerA:turn?-.21:.01,beta:turn?-.14:0,
   gear:t<.53?3:4,shT:t>=.44&&t<.53?.53-t:0})
  p.setFromMatrixPosition(cab.p.handL.matrix)
  q.setFromMatrixPosition(cab.p.handR.matrix)
  if(cab.reach>.96)shifting=true
  if(c.activity==='drink'&&c.actTime>.05&&c.actTime<.44){
   assert.ok(shifting)
   assert.equal(cab.reach,0,id+' reached from the shifter with the other hand')
   assert.ok(p.distanceTo(last)<h*4.5,id+' snapped to the drink')
  }
  if(c.activity==='meal'&&c.actTime>.65||cab.drinkPose&&cab.toLips>.7)pickup=true
  last.copy(p)
  const gap=a=>{
   a.applyMatrix4(cab.U.rimInv.value)
   return Math.hypot(Math.hypot(a.x,a.y)-cab.h.RR,a.z)
  }
  assert.ok(Math.min(gap(p),gap(q))<.003,[id,'no controlling hand',hz,t])
 }
 assert.ok(shifting&&pickup,[id,hz,'missing pickup after shift'])
}
console.log('Corner to shift to pickup passed')

// A lead is permission to relax, never permission to lower a pane
// behind the switch motor. A queued tap after a turn must land first.
for(const id of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
 for(const fps of [30,60,120]){
  const h=1/fps,pose=await swap(id,h),car=pose(0).car
  car.response.due=60
  car.routine.due=60
  if(car.handRoutine)car.handRoutine.due=60
  let touched=false,lowered=false,closed=false,rest=false,returned=false,closing=false
  for(let f=1;f<6.6*fps;f++){
   const t=f*h
   if(f===fps*2||f===fps*4.5){
    toggleWindow(car)
    closing=f===fps*4.5
    touched=false
   }
   pose(t,false,{cruise:true,steerA:t>1.5&&t<2.25?.208:0})
   const pane=cab.U.uWindow.value
   const label=[id,fps,t,cab.press,cab.phase,cab.lean,pane,car.response.vent]
   assert.ok(Math.abs(pane-car.response.vent)<1e-5,label)
   if(t<2.25)assert.ok(!pane&&cab.lean===0,label)
   touched||=cab.press>=.92
   rest||=cab.lean>.1
   if(!closing&&pane>.015){assert.ok(touched,label);lowered||=pane>.987}
   if(rest&&cab.lean===0&&closing)returned=true
   if(closing&&pane<.98){
    assert.ok(touched&&returned,label)
    closed||=!pane
   }
  }
  assert.ok(lowered&&rest&&closed,[id,fps,lowered,rest,closed])
 }
}
console.log('Recorded pane and switch contacts agree during a lead, turn and manual close')

// Let an item request land late, while either hand is still in the air.
// Verify a real double-support frame before the hand leaves for the item.
for(const kind of ['bite','spit','drink','pop','meal']){
 const id={bite:'rusa',spit:'rusa',drink:'mikado',pop:'kitsune',meal:'shihu'}[kind]
 for(const fps of [30,60,120])for(const dir of [-1,1]){
  const dt=1/fps,o=(await swap(id,dt))(0)
  let back=false,hit=false,t=0,ready=false
  for(let j=0;j<fps*3;j++){
   const prev=dir*cab.phase
   if(prev>=.52)back=true
   if(back&&prev>0&&prev<.28||t)t+=dt
   const job=kind==='bite'?{gesture:t||null,road:t}:
    kind==='spit'?{road:-t}:{activity:t?kind:'',actTime:t}
   cab.pose({...o,dt,handDt:dt,resetHands:!j,steer:dir*(back?0:1.88),...job})
   if(back&&prev>0&&!cab.phase){
    for(const hand of [cab.p.handL,cab.p.handR]){
     const p=new Vector3().setFromMatrixPosition(hand.matrix).applyMatrix4(cab.U.rimInv.value)
     assert.ok(t>0&&Math.hypot(Math.hypot(p.x,p.y)-cab.h.RR,p.z)<.003,[kind,fps,dir,t])
    }
    hit=true
   }
   if(t>=.68){
    ready=kind==='bite'?cab.props.leaf.visible&&cab.props.nut.visible:
     kind==='spit'?cab.cupRaised:kind==='drink'?cab.drinkPose:cab.props.leaf.visible
    break
   }
  }
  assert.ok(hit&&ready,[kind,fps,dir,hit,!!ready])
 }
}
console.log('Late reaches land before picking up each item')

// Landscape, 20:9. The lowest knuckles may be cropped at the bottom,
// but the palms should still read against the wheel. Keep the left
// grip in frame when the right hand works the gear lever.
const track={at:()=>0,th_:()=>0}
assert.equal(kits.size,6)
for(const id of kits.keys()){
 const step=await swap(id)
 const o=step(0)
 const car=Object.assign(o.car,{psi:0,vx:0,vz:0,w:[{sf:{rough:0}}],pit:0,rol:0})
 const [x,y]=GEO[id].cab
 const cv={body:new Group(),parts:{steer:{position:new Vector3(x-.50,y-.035,-.36)}}}
 const m=locateCabin(new Matrix4(),cv,cab.h,new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1))
 const camera=new Cams(track)
 camera.mode='cockpit'
 for(const speed of [0,32,49]){
  const eye=new PerspectiveCamera(60,20/9,.065,500)
  car.spd=speed
  camera.reset()
  camera.drive(car,cv,dt)
  eye.position.copy(camera.p)
  const q=camera.q
  eye.lookAt(q.x,q.y,q.z)
  eye.fov=cabinLens(camera.fov,eye.aspect)
  eye.updateProjectionMatrix()
  eye.updateMatrixWorld()
  const test=(steer,reach)=>{
   for(let i=0;i<30;i++)cab.pose({...o,resetHands:!i,handDt:dt,steer,reach,driveTime:1})
   return [cab.p.handL,cab.p.handR].map(h=>{
    const p=new Vector3().setFromMatrixPosition(h.matrix).applyMatrix4(m).project(eye)
    return .5-p.y*.5
   })
  }
  const held=test(0,0),first=test(-.63,1),second=test(.63,1)
  const label=[id,speed,held,first[0],second[0]]
  assert.ok(held.every(y=>y>.47&&y<(speed?1:1.02)),label)
  if(speed){
   assert.ok(first[0]<(id==='tsubame'?.99:1.06)&&second[0]<1,label)
  }
 }
}
console.log('Six cabins keep both grips visible in cruise and the support hand during shifts')

// Leave the lever twice in quick succession, then interrupt a window
// request with a steering correction. A return to the rim must be
// complete even if the next gear is already waiting.
for(const id of kits.keys()){
 for(const fps of [30,60,120]){
  const h=1/fps,pose=await swap(id,h),o=pose(0)
  function frame(reach,button=0,resetHands=false){
   o.car.response.button=button
   cab.pose({...o,reach,resetHands,handDt:h})
  }
  frame(1,0,true)
  for(let i=0;i<fps*.3;i++)frame(1)
  assert.equal(cab.reach,1)
  for(let i=0;i<fps/10;i++)frame(0)
  assert.ok(cab.reach>0&&cab.reach<.65,[id,fps,cab.reach])
  let regrip=false
  for(let i=0;i<fps*.5;i++){
   const last=cab.reach
   frame(1)
   if(!regrip)assert.ok(cab.reach<=last,[id,fps,cab.reach,last])
   regrip||=cab.reach===0
  }
  assert.ok(regrip&&cab.reach===1)
  frame(0,0,true)
  for(let i=0;i<fps*2/15;i++)frame(0,.8)
  const prior=cab.press
  frame(0)
  assert.ok(prior>.45&&cab.press>=prior,[id,fps,prior,cab.press])
  for(let i=0;i<fps*.4;i++){
   frame(0)
   assert.ok(cab.press<.8)
  }
  assert.equal(cab.press,0)
 }
}
console.log('Rapid gear changes and interrupted switch taps return smoothly')


// A hand moving an item to or from the lips can be scheduled just
// as the other catches the wheel. Verify both ends of that exchange.
for(const id of Object.keys(transferTimes))for(const offer of [true,false]){
 for(const fps of [30,60,120])for(const dir of [-1,1]){
  const h=1/fps,o=(await swap(id,h))(0),hold=transferTimes[id].lips
  let back=false,high=false,go=false,landed=false,time=0
  for(let j=0;j<fps*2;j++){
   if(go)time+=1.87*h
   cab.pose({...o,steer:dir*(back?-.22:2.3),resetHands:!j,handDt:h,
    activity:offer&&!go?'':'offer',actTime:(offer?0:hold)+time})
   const p=dir*cab.phase
   if(p>.3)back=true
   if(p===1)high=true
   if(high&&p>0&&p<=(offer?.27:.32))go=true
   if(go&&p===0&&!landed){
    for(const hand of [cab.p.handL,cab.p.handR]){
     const q=new Vector3().setFromMatrixPosition(hand.matrix).applyMatrix4(cab.U.rimInv.value)
     const gap=Math.hypot(Math.hypot(q.x,q.y)-cab.h.RR,q.z)
     assert.ok(gap<.003,[id,fps,dir,time,offer?'missed before offer':'missed before pickup',gap])
    }
    landed=true
   }
   if(time>=.6)break
  }
  const u=(offer?cab.p.handL:cab.p.handR).material.uniforms
  const pinch=offer&&id==='kitsune'?u.hiddenHand.value*cab.props.leaf.material.uniforms.stem.value:
   Math.max(u.pinch.value,u.candy.value)
  assert.ok(landed&&time>=.6&&pinch>.91,[id,fps,dir,time,offer,pinch])
 }
}
console.log('Both palms land before delivering or retrieving a cigarette or sweet')


// Hands on opposite sides of the cabin. A sudden slide pulls the
// left arm in from the sill just as the gearbox calls for the right.
for(const fps of [30,60,120])for(const dir of [-1,1]){
 const h=1/fps,pose=await swap('okami',h),c=pose(0).car,mood=new Mood('okami')
 c.response.due=c.routine.due=c.handRoutine.due=60
 const old={}
 let rested=false,changed=false,pushes=0,last=0
 for(let i=1;i<=fps*7;i++){
  const t=i*h
  if(i===Math.round(.25*fps)||i===Math.round(3.45*fps))toggleWindow(c)
  const spd=t<3.2?9.5:t<5?13:10
  Object.assign(c,{spd,hb:t>=3.23&&t<3.53?1:0,thr:t>3.05&&t<4.6?.98:.27})
  mood.step(h,c,1)
  pose(t,false,{spd,steerA:dir*(t<3.2?.008:t<3.78?.222:t<4.54?-.214:t<4.8?.08:0),
   gear:t<.11||t>=3.55?3:2,shTo:t<2?2:3,shT:t<.22?.22-t:t>3.4&&t<3.66?3.66-t:0,
   beta:t>=3.25&&t<4.4?.11*dir:0})
  rested||=cab.lean>.9
  changed||=rested&&cab.reach>.9
  if(cab.press>.9&&last<=.9)pushes++
  last=cab.press
  let near=1
  for(const key of ['handL','handR']){
   const point=new Vector3().setFromMatrixPosition(cab.p[key].matrix)
   if(old[key])assert.ok(point.distanceTo(old[key])<=6.6*h,[key,'sill return',fps,dir,t])
   old[key]=point.clone()
   point.applyMatrix4(cab.U.rimInv.value)
   near=Math.min(near,Math.hypot(Math.hypot(point.x,point.y)-cab.h.RR,point.z))
  }
  assert.ok(near<.003,[fps,dir,t,near])
 }
 assert.ok(rested&&changed&&pushes===2&&c.response.vent<.01,[fps,dir,rested,changed,pushes])
}
console.log('Window sill to countersteer, shift and close passed')


// The replay clock can park at 5.60 s for an entire bend. The candy
// belongs to the lips and must not pull the hand off either landing.
for(const fps of [30,60,120])for(const dir of [-1,1]){
 const h=1/fps,o=(await swap('kitsune',h))(0)
 let pad=0
 for(let j=0;j<fps*1.3;j++){
  cab.pose({...o,activity:'pop',actTime:Math.fround(5.60),steer:dir*3.58,
    handDt:h,resetHands:!j})
  assert.ok(cab.snacks.sweet.visible)
  if(dir*cab.phase!==pad+1)continue
  pad++
  for(const hand of [cab.p.handL,cab.p.handR]){
   const p=new Vector3().setFromMatrixPosition(hand.matrix).applyMatrix4(cab.U.rimInv.value)
   assert.ok(Math.hypot(Math.hypot(p.x,p.y)-cab.h.RR,p.z)<.003,[dir,fps,pad])
  }
 }
 assert.equal(pad,2)
}
console.log('Both hands can regrip with the lollipop held through a long turn')
// The rescue moves the same car back by only two metres. A gear change
// before the cut must not play on the newly placed steering column.
for(const id of ['tsubame','kitsune','rusa','shihu','mikado','okami']){
 for(const fps of [20,30,60,120]){
  const h=1/fps,step=await swap(id,h)
  let t=12
  step(t,false,{resetId:1,s:100,gear:3})
  for(let i=0;i<Math.ceil(.25*fps);i++){
   step(t+=h,false,{shT:.12,shTo:4,gear:i<fps*.11?3:4})
  }
  const name=id+' '+fps
  assert.ok(cab.reach>.5,name+' at selector '+cab.reach)
  const cut=step(t+=h,false,{resetId:2,s:98,gear:1,shT:0,shTo:0,spd:7})
  assert.deepEqual([cut.reach,cut.column,cut.a,cut.b,cab.reach,cab.pendingShift,cab.stVelocity],
   [0,null,-1,-1,0,false,0],name+' rescue')
  assert.equal(cut.resetHands,true)
  const rest=step(t+=h,false,{s:98.15,spd:7})
  assert.ok(!rest.resetHands&&!rest.reach&&!cab.reach,name+' at wheel')
  const next=step(t+=h,false,{shT:.2,shTo:2})
  assert.ok(!next.resetHands&&next.reach&&cab.reach>0,name+' fresh shift')
 }
}
console.log('Six drivers reset the selector and regrip at 20, 30, 60 and 120 Hz')

// The selector is offset to the right and the shift pose was authored
// at one fixed seat height. Measure the solved elbow at both detents,
// including on the way out of 2nd where the hand used to fold over.
{
 const hzList=process.argv.includes('--sweep')?[20,24,30,45,60,90,120]:[60]
 const palm=new Vector3(),knob=new Vector3(),axis=new Vector3(),wrist=new Vector3(),forearm=new Vector3()
 let held=0,moves=0,worst=0,travel=0,gap=0
 for(const id of ['tsubame','shihu','kitsune','mikado','rusa','okami'])for(const hz of hzList){
  const h=1/hz
  for(const [gear,to] of [[1,2],[2,3],[3,4],[4,5],[5,4],[4,3],[3,2],[2,1]]){
   const step=await swap(id,h),name=[id,hz,gear,to].join('/')
   let onGate=false,returned=false
   for(let i=0;i<2*hz;i++){
    const t=i*h,shift=t-.21
    step(t,false,{gear:shift<.08?gear:to,shT:shift>=0&&shift<.08?.08-shift:0,shTo:to,spd:26,thr:.51})
    if(cab.reach===0){
     if(onGate){returned=true;break}
     continue
    }
    const m=cab.p.handR.matrix,j=cab.p.slR.material.uniforms.pickupArm.value.elements
    wrist.fromArray(j)
    forearm.fromArray(j,3).sub(wrist)
    const bend=forearm.angleTo(axis.setFromMatrixColumn(m,2))*180/Math.PI
    assert.ok(Math.abs(forearm.length()-.28)<1e-5&&Number.isFinite(bend),name+' reach')
    travel=Math.max(travel,bend)
    if(cab.reach<.99999)continue
    const offset=palm.setFromMatrixPosition(m).distanceTo(knob.copy(cab.knob).applyMatrix4(cab.p.lever.matrix))
    onGate=true
    held++
    worst=Math.max(worst,bend)
    gap=Math.max(gap,offset)
    assert.ok(offset<1e-6&&bend<25,name+' grip '+[offset,bend])
   }
   assert.ok(returned,name+' missed shift or return')
   moves++
  }
 }
 assert.ok(travel<40,'wrist angle on the way to the selector '+travel)
 console.log(moves+' shifts, '+held+' holds, peak wrist angle '+worst.toFixed(1)+' degrees, peak travel '+travel.toFixed(1)+', offset '+(gap*1000).toFixed(1)+' mm')
}
