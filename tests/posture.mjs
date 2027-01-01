// node tests/posture.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector3,Group,PerspectiveCamera} from '../lib/three.module.min.js'
import {parsePack,fetchBuf} from '../js/pack.js'
import {Cabin,decodeGrips,roadsideDriver} from '../js/cabin.js'
import {seatMotion,passResponse} from '../js/posture.js'
import {driverCues,driverSample} from '../js/foley.js'
import {handoff} from '../js/routine.js'
import {roadHands} from '../js/game.js'
import {Cams,cabinLens,roadSpan} from '../js/cam.js'
import {bend,flat,seen} from '../js/eyelens.js'
import {GEO} from '../js/carview.js'
import {actor} from '../js/rival-cut.js'
import {Player,Recorder} from '../js/replay.js'

const read=name=>readFile(new URL('../data/'+name,import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cabin.png')).toString('base64')))
const bin=await read('grips77.bin')
decodeGrips(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.length))
const car=id=>({sp:{id},x:0,y:0,z:0,psi:0,s:0,d:0,spd:24,steerA:0,
 beta:0,ax:0,ay:0,r:0,brk:0,gear:4,brkT:[0,0],w:Array.from({length:4},()=>({sf:{}}))})
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)

function checkBones(mesh){
 const matrix=mesh.material.uniforms.pickupArm.value
 const [w,e,s]=[0,1,2].map(i=>new Vector3().fromArray(matrix.elements,3*i))
 close(w.distanceTo(e),.28)
 close(e.distanceTo(s),.32)
 return e
}
for(const fps of [30,60,120]){
 const c=car('rusa'),cab=new Cabin({},pack,{}),dt=1/fps
 let last,peak=0,shifted=false
 for(let i=0;i<6*fps;i++){
  const t=i*dt,ax=t<1?8:t<2?-12:0
  const steer=t<2?0:t<3?3.81:t<4?-3.81:0
  const reach=t>4.65&&t<5.2?1:0
  Object.assign(c,{ax,ay:steer*2.8,beta:-steer*.07,brk:ax<0?1:0})
  const p=seatMotion(c,t,dt,reach)
  if(i===fps-1)assert.ok(p.forward<-.025&&p.sloshZ>.3)
  if(i===fps)assert.ok(p.forward<0,'shoulder snapped on load reversal')
  if(i===2*fps-1)assert.ok(p.forward>.06&&p.sloshZ<-.3&&p.brace>.7)
  if(i===3*fps-1||i===4*fps-1){
   assert.ok(p.right*steer<0&&p.sloshX*steer<0)
   assert.ok(Math.abs(p.eyeRight)<Math.abs(p.right))
  }
  cab.pose({car:c,posture:p,dt,driveTime:t,steer,reach,a:1,b:-1,ax,ay:c.ay})
  if(p.reach>.95&&cab.reach>.95)shifted=true
  const elbows=[cab.p.slL,cab.p.slR].map(checkBones)
  if(last)elbows.forEach((e,i)=>peak=Math.max(peak,e.distanceTo(last[i])*fps))
  last=elbows
 }
 assert.ok(shifted&&peak<9,'elbow discontinuity '+peak)
 const p=seatMotion(c,0,0)
 assert.ok(!p.forward&&!p.right&&!p.reach)
 console.log(fps+' Hz load reversal, countersteer, fixed arm lengths and shift passed')
}

const cars=['rusa','okami'].map(car),rec=new Recorder(55),dt=1/60
const cabins=cars.map(()=>new Cabin({},pack,{})),prev=[],counts={}
rec.clear()
const sound=({sound})=>counts[sound]=(counts[sound]||0)+1
for(let j=0;j<53*60;j++){
 const t=j*dt
 cars.forEach((c,i)=>{
  roadHands(c,t,dt)
  const cab=cabins[i],road=c.roadGesture
  cab.pose({car:c,posture:seatMotion(c,t,dt),dt,driveTime:t,steer:0,a:0,b:0,reach:0,
   habit:c.sp.id,road,gesture:road>0?road:null,cruise:!!c.flick,ax:0,ay:0})
  if(cab.props?.leaf?.visible)checkBones(cab.props.leaf)
  if(c.flick>1.84&&c.flick<1.93)assert.ok(cab.lean>.95&&cab.U.uWindow.value>.95)
  prev[i]=driverCues(prev[i],cab,c,t,road,sound)
 })
 rec.step(dt,cars)
}
for(const k of ['spit','drop','ash'])assert.equal(counts[k],2,k)
// Two normal draws plus two changes of grip around the drink.
for(const k of ['inhale','exhale'])assert.equal(counts[k],4,k)
assert.ok(counts.sip>=2)
for(const k of ['lift','set'])assert.equal(counts[k],counts.sip+counts.spit,k)
const player=new Player(rec,cars)
let laterBurn=Infinity
for(const [time,bites,spits] of [[48,2,2],[45,1,2],[11,0,1],[22,1,1],[0,0,0]]){
 player.seek(time)
 const [rusa,okami]=player.c
 assert.deepEqual([rusa.bites,rusa.spits],[bites,spits])
 if(time===22)assert.ok(okami.flick>0&&okami.ashLength>0)
 if(time===48)laterBurn=okami.burn
 if(time===22)assert.ok(okami.burn>0&&okami.burn<laterBurn)
 if(!time)assert.ok(okami.burn<.00001)
}
const c=cars[1],cab=cabins[1]
for(const t of [10,10,35,3])prev[1]=driverCues(prev[1],cab,c,t,t,()=>assert.fail('sound on seek'))
const wet=car('okami')
for(let i=0;i<60*24;i++){
 roadHands(wet,i/60,dt,false)
 assert.equal(wet.flick,0)
}
assert.ok(wet.burn>0&&wet.ashLength>0)
// The car seen from outside must have the same window and ash timing.
const view={cars:[{id:'okami',body:new Group(),parts:{driver:{}},u:{uWindow:{value:0}}}],sh:{}}
const outside=car('okami')
for(let j=0;j<25*60;j++){
 const t=j*dt
 roadHands(outside,t,dt)
 seatMotion(outside,t,dt)
 roadsideDriver(view,0,outside,false,true,!!outside.flick,t,dt,0)
 const rig=view.cars[0].driverRig
 if(outside.flick>1.9&&outside.flick<2.07)assert.ok(rig.ash.visible&&rig.filter.visible)
 for(const arm of [rig.left,rig.right]){
  close(arm.upper.position.distanceTo(arm.fore.position),.29)
  if(arm.fist.visible)close(arm.fore.position.distanceTo(arm.fist.position),.26)
 }
}
const ctx={createBuffer(_,n){const a=new Float32Array(n);return {getChannelData:()=>a}}}
for(const kind of ['lift','set','drop','inhale','exhale','ash','cloth','leather']){
 const a=driverSample(ctx,kind).getChannelData(0)
 assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1)&&a.some(x=>Math.abs(x)>.05),kind)
}
console.log('Cup, packet, smoke, dry window, audio timing and replay seeks passed')

// The seat constrains the hips through a reversal. A slide leads the
// gaze towards the exit, not towards the direction of countersteer.
for(const hz of [30,60,120]){
 const a=car('tsubame'),h=1/hz
 a.ax=-13
 const p=seatMotion(a,0,h)
 assert.ok(p.forward>0&&p.load<.01)
 for(let i=1;i<hz;i++)seatMotion(a,i*h,h)
 assert.ok(p.brace>.7)
 Object.assign(a,{tr:{th_:s=>s*.018},ay:9,r:.4,ax:0,beta:-.29})
 for(let i=hz;i<2*hz;i++)seatMotion(a,i*h,h)
 assert.ok(p.anticipate>.05&&p.anticipate<=.097&&p.right<p.hips&&p.hips<0)
 a.ay=-9
 seatMotion(a,2,h)
 assert.ok(p.right<0)
}

{
 const race=['tsubame','rusa'].map(car),[a,b]=race
 const tape=new Recorder(5),k=new Cabin({},pack,{})
 tape.clear()
 let breath=0,state
 for(let i=0;i<240;i++){
  const t=i/60
  a.s=t<.9?99:t<1?104:111
  b.s=103
  passResponse(race,i===54?[{t:'pass'}]:[],dt)
  const p=seatMotion(a,t,dt,0,b)
  k.pose({car:a,posture:p,dt,driveTime:t,steer:0,ax:0,ay:0,a:0,b:0})
  const grip=k.p.handR.material.uniforms.uFlex.value.y
  if(i===48)assert.ok(p.pressure>.85&&grip>.65)
  if(i===110)assert.ok(p.release>.9&&grip<.25)
  state=driverCues(state,k,a,t,0,e=>{if(e.sound==='exhale')breath++})
  tape.step(dt,race)
 }
 assert.equal(breath,1)
 const replay=new Player(tape,race)
 for(const [t,age] of [[1.4,.5],[3.7,null],[.8,null],[1.2,.3]]){
  replay.seek(t)
  if(age===null)assert.equal(replay.c[0].passAge,null)
  else close(replay.c[0].passAge,age)
 }
 // Seeking past the release should not start a new exhale.
 a.passAge=.8
 a.posture.release=0
 state=driverCues(state,k,a,1.7,0,sound)
 a.posture.release=.6
 driverCues(state,k,a,1.7+dt,0,e=>assert.notEqual(e.sound,'exhale'))
 passResponse(race,[{t:'passed'}],dt)
 assert.deepEqual(race.map(c=>c.passAge),[null,0])
}

// Each opponent's tapping pattern can be recovered from race time.
const rhythms=new Set()
for(const rv of ['okami','rusa','mikado','shihu','tsubame','kitsune']){
 const k=new Cabin({},pack,{}),a=car(rv),who=actor({rv}),taps=[]
 for(let i=0;i<18*60;i++){
  k.pose({car:a,actor:who,dt,driveTime:i*dt,steer:0,ax:0,ay:0,a:0,b:0})
  if(k.p.handR.material.uniforms.uFlex.value.z>.35)taps.push(i)
 }
 assert.ok(taps.length)
 rhythms.add(taps.join())
}
assert.equal(rhythms.size,6)

// Emergency wheel catch while holding the cup. Wait until it is back
// in the holder before allowing hand-over-hand steering.
{
 const k=new Cabin({},pack,{}),a=car('rusa')
 let start=0,maxGrip=0,returned=false
 for(let i=0;i<11*60;i++){
  if(!start&&a.roadGesture<-1.1){
   start=i
   a.steerA=.61
   a.brk=.9
  }
  roadHands(a,i*dt,dt)
  k.pose({car:a,dt,driveTime:i*dt,habit:'rusa',steer:a.steerA*5.2,road:a.roadGesture,
   exit:a.roadExit,ax:0,ay:0,a:0,b:0})
  if(k.props?.cup?.visible){
   checkBones(k.props.cup)
   const grip=k.props.cup.material.uniforms.press.value
   close(k.packet.children[2].material.uniforms.squeeze.value,grip)
   maxGrip=Math.max(grip,maxGrip)
   assert.equal(k.phase,0)
  }
  if(start&&i===start+16){
   assert.ok(!k.cupRaised&&k.phase>0&&!k.p.handR.material.uniforms.hiddenHand.value)
   close(k.packet.children[2].material.uniforms.squeeze.value,0)
   returned=true
  }
 }
 assert.ok(returned&&maxGrip>.8&&a.spits===1&&a.handRoutine.ready)
}

// A 1/3-speed replay should match stepping directly at 180 Hz.
{
 const pair=[new Cabin({},pack,{}),new Cabin({},pack,{})],a=car('tsubame')
 for(let i=0;i<360;i++){
  const data={car:a,driveTime:i/180,steer:i<150?3.81:-3.81,ax:0,ay:0,a:0,b:0}
  pair[0].pose({...data,dt,handDt:1/180})
  pair[1].pose({...data,dt:1/180})
  close(pair[0].phase,pair[1].phase)
  for(const arm of ['slL','slR'])close(checkBones(pair[0].p[arm]).distanceTo(checkBones(pair[1].p[arm])),0)
 }
}
console.log('Gaze, pursuit, pass timing, six rhythms, cup return and slow motion passed')

// Freewheel from both locks, checking the anchor on each side through
// the half-turn rebase. Check wrists as well as elbow and bone lengths.
for(const fps of [30,45,60,120])for(const angle of [-3.7,-1,1,3.7]){
 const dt=1/fps,c=car('tsubame'),cab=new Cabin({},pack,{})
 let peak=0,opening=0,catching=0,prev,slip=0
 for(let j=0;j<2.5*fps;j++){
  const t=j*dt,u=Math.min(1,Math.max(0,(t-1.1)/.43))
  const steer=angle*Math.min(1,t*2)*(1-u*u*(3-2*u))
  c.beta=Math.sign(angle)*(t<1.6?.26:0)
  cab.pose({car:c,posture:seatMotion(c,t,dt),dt,driveTime:t,steer,a:0,b:0,reach:0,ax:0,ay:0})
  const wrists=[cab.p.slL,cab.p.slR].map(mesh=>{
   checkBones(mesh)
   return new Vector3().fromArray(mesh.material.uniforms.pickupArm.value.elements)
  })
  if(t>1.1){
   opening=Math.max(opening,cab.glide)
   catching=Math.max(catching,cab.grab)
   if(cab.glide>.5)slip=Math.max(slip,Math.abs(cab.st-cab.travel))
   wrists.forEach((w,i)=>peak=Math.max(peak,w.distanceTo(prev[i])*fps))
  }
  prev=wrists
 }
 assert.ok(opening>.85&&catching>.32&&slip>.06,'open and recapture '+[fps,angle,opening,catching,slip])
 assert.ok(peak<4,'wrist jump '+[fps,angle,peak])
 assert.equal(cab.phase,0)
 assert.ok(Math.abs(cab.st)<.01&&Math.abs(cab.travel)<.01&&cab.glide<.01)
}
console.log('30/45/60/120 Hz drift slide, hand contact and recapture passed')

for(const id of ['kitsune','shihu','mikado','tsubame','rusa','okami']){
 const pk=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cab/'+id+'.png')).toString('base64')))
 const cab=new Cabin({},pack,{}),c=car(id)
 cab.dress({pk,h:pk.h,id})
 const b=cab.beverage
 assert.equal(b.id,id)
 assert.equal(b.empty.count+b.mesh.geometry.index.count,b.original.count)
 const actions=new Set(),clip=new Recorder(40)
 clip.clear()
 let lifted=false,holding=false
 for(let j=0;j<35*60;j++){
  const t=j/60
  roadHands(c,t,dt)
  clip.step(dt,[c,c])
  const {activity,actExit,actTime}=c
  if(!activity)continue
  actions.add(activity)
  if(actTime<dt*1.1||handoff(id,activity,actTime)||activity==='drink'||activity==='meal'||activity==='pop'){
   cab.pose({car:c,activity,actTime,actExit,habit:id,dt,driveTime:t,steer:0,a:0,b:0,ax:0,ay:0,reach:0})
   if(activity==='drink'){
    const held=actTime>1&&actTime<1.42
    if(held){
     if(actTime>1.26){
      const tip=b.lip.clone().applyMatrix4(cab.drinkPose)
      close(tip.distanceTo(new Vector3(-.008,-.056,-.027)),0)
     }
     if(id==='okami'||id==='kitsune'){
      const candy=id==='kitsune',item=candy?cab.snacks.sweet:cab.props.stick
      const hand=cab.p.handR
      assert.ok(item.visible)
      close(hand.material.uniforms[candy?'candy':'pinch'].value,1)
      close(hand.material.uniforms[candy?'pinch':'candy'].value,0)
      const local=new Vector3().setFromMatrixPosition(item.matrix).applyMatrix4(hand.matrix.clone().invert())
      // The new, narrower pinch seats the filter 12 mm inside the pads.
      const grip=candy?new Vector3(.023,.048,-.031):
       new Vector3(.029,.016,-.030).addScaledVector(new Vector3(1,.35,-.68).normalize(),.012)
      close(local.distanceTo(grip),0)
     }
     lifted=true
     assert.ok(b.mesh.visible&&cab.props.cup.visible)
     checkBones(cab.props.cup)
     assert.equal(cab.p.shell.geometry.index,b.empty)
    }
    if(actTime>2.5)assert.equal(cab.p.shell.geometry.index,b.original)
   }
   if(activity==='pop'&&actTime>2&&actTime<5){
    holding=true
    assert.ok(cab.snacks.sweet.visible&&!cab.props.leaf.visible)
   }
   if(activity==='meal'&&actTime>.7&&actTime<1.15){
    assert.ok(cab.snacks.tray.visible&&cab.snacks.spoon.visible&&cab.snacks.food.visible)
    checkBones(cab.props.leaf)
   }
  }
 }
 assert.ok(lifted,id+' did not lift the cup')
 if(id==='kitsune')assert.ok(holding)
 const signature={kitsune:'pop',shihu:'meal',mikado:'beat'}[id]||'drink'
 assert.ok(actions.has(signature))
 const playback=new Player(clip,[c,c])
 const seen=new Set()
 for(let j=0;j<350;j++){
  playback.seek(j*.1)
  seen.add(playback.c[0].activity)
 }
 assert.ok(seen.has(signature)&&seen.has('drink'))
}
console.log('Six removable drinks, independent betel cup, snacks and recorded actions passed')

// Approach the same bend from a normal grip, a sip or an exhale.
for(const fps of [30,60,120])for(const start of ['drinking','idle','exhaling']){
 const c=car('okami')
 c.tr={k:[],at:(_,s)=>s>=126&&s<154?.028:0}
 let drank=false,checked=0
 for(let j=0;j<8*fps;j++){
  const t=j/fps
  c.s=t*c.spd
  c.steerA=c.tr.at(null,c.s)?.18:0
  roadHands(c,t,1/fps)
  if(start!=='drinking')c.routine.due=100
  if(start==='exhaling'&&j===3*fps){
   c.roadGesture=4.6
   c.handRoutine.due=t
   c.handRoutine.quiet=.5
  }
  if(c.activity==='drink')drank=true
  if(c.s>=122&&c.s<154){
   const stage=handoff('okami',c.activity,c.actTime)
   assert.ok(stage&&stage.left===1&&stage.right===0,'both hands back before turn '+[fps,start,t,c.activity,c.actTime])
   checked++
  }
 }
 assert.ok(checked>fps)
 assert.equal(drank,start==='drinking')
}
console.log('Mouth alignment, distinct right grips and pre-corner returns passed')

// The near edge of a held prop must stay below the picture, even when
// the driver looks through a drift or leans back under acceleration.
{
 const c=car('okami'),cab=new Cabin({},pack,{})
 const o={car:c,habit:'okami',driveTime:13,dt,steer:0,a:0,b:0,ax:0,ay:0,reach:0}
 for(const fov of [48,64,74])for(const yaw of [-.56,0,.56])for(const tilt of [-.09,.09]){
  const eye=new PerspectiveCamera(fov,2.22,.12,9000)
  eye.position.set(.02+yaw*.08,.045+tilt*.17,.12+tilt*.58)
  eye.rotation.set(-.11+tilt,yaw,tilt*.31,'YXZ')
  eye.updateMatrixWorld()
  for(const action of [{road:2,gesture:2},{activity:'offer',actTime:1.12},{activity:'retrieve',actTime:1.14}]){
   cab.pose({...o,...action,eye})
   const stick=cab.props.stick
   const project=x=>new Vector3(x,0,0).applyMatrix4(stick.matrix).project(eye)
   assert.ok(stick.visible&&project(-.024).y < -1.05,'visible floating filter')
   assert.ok(project(.021).y > -1&&project(.068).y<-.34,'tip should stay low and visible')
  }
 }
 const track={at:()=>0,th_:()=>0},view=new Cams(track)
 view.mode='cockpit'
 const fov=kph=>{
  view.reset()
  Object.assign(c,{spd:kph/4.32,pit:0,rol:0,rw:0,vx:0,vz:0})
  view.drive(c,{body:new Group()},dt)
  return view.fov
 }
 // A lens that opens with the speed, too slowly to be seen as a zoom on
 // the hands. Wide enough, and the seat far enough back, for the whole
 // steering wheel: gathering in the lower part of the picture instead
 // made an oval of it, like the wheel of a bus.
 const lens=[0,108,216].map(fov)
 close(lens[0],59);close(lens[2],63)
 assert.ok(lens[1]>59.5&&lens[1]<62.5,'in between')
 for(const f of [52,57,62,75]){
  const o=bend({},f)
  // Through the windscreen nothing is bent, and the size is that of the lens.
  for(const [x,y] of [[-.9,.8],[0,.4],[.7,0]]){const p=flat(o,x,y),k=Math.tan(o.fov*Math.PI/360)/Math.tan(f*Math.PI/360);close(p.x*k,x);close(p.y*k,y)}
  // The way back is exact everywhere, and no point is taken from outside the flat picture where there is something to see.
  for(let x=-1;x<=1;x+=.125)for(let y=-1;y<=1;y+=.125){const p=flat(o,x,y),q=seen(o,p.x,p.y);close(q.x,x,2e-3);close(q.y,y,1e-6);assert.ok(Math.abs(p.y)<1+1e-6&&Math.abs(p.x)<1.0001,'beyond the picture '+[f,x,y,p.x])}
  // No kink where the gathering begins.
  const e=1e-4,up=(flat(o,.5,o.y+e).y-flat(o,.5,o.y).y)/e,dn=(flat(o,.5,o.y).y-flat(o,.5,o.y-e).y)/e
  assert.ok(Math.abs(up-dn)<.002)
 }
 // The whole wheel and the knob of the gear lever belong in the picture,
 // in every car, in town and on the mountain.
 for(const id of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
  const {cab}=GEO[id]
  const body=new Group(),position=new Vector3(cab[0]-.50,cab[1]-.035,-.36)
  const low=position.clone().addScaledVector(new Vector3(Math.sin(22*Math.PI/180),Math.cos(22*Math.PI/180),0),-.180)
  const knob=position.clone().add(new Vector3(-.32,.16,.12))// measured in the pictures of all six
  for(const kph of [0,60,120]){
   view.reset();for(const w of c.w)w.sf.rough=0;Object.assign(c,{sp:{id},spd:kph/4.32,pit:0,rol:0,rw:0,vx:0,vz:0});view.drive(c,{body,geo:GEO[id]},dt)
   const o=bend({},cabinLens(view.fov,844/390)),eye=new PerspectiveCamera(o.fov,844/390,.05,100);eye.position.copy(view.p);eye.lookAt(view.q.x,view.q.y,view.q.z);eye.updateMatrixWorld()
   const [a,b]=[low,knob].map(p=>{const q=p.clone().project(eye);return seen(o,q.x,q.y)})
   if(process.env.SHOW)console.log(id,kph,'wheel',a.y.toFixed(3),'knob',b.x.toFixed(2),b.y.toFixed(2))
   assert.ok(a.y>-.995,`${id} ${kph} km/h: the wheel is cut off below ${a.y.toFixed(3)}`)
   // Nearly level: the horizon lies close to the middle of the picture, and the far road stays large.
   const h=seen(o,0,new Vector3(eye.position.x+1000,eye.position.y,eye.position.z).project(eye).y).y
   assert.ok(h>.16&&h<.285,`${id} ${kph} km/h: horizon at ${h.toFixed(2)}`)
   assert.ok(b.y>-.93&&Math.abs(b.x)<.6,`${id} ${kph} km/h: no gear lever ${b.x.toFixed(2)} ${b.y.toFixed(2)}`)
  }
 }
 c.sp={id:'okami'}
 for(let v=0;v<50;v+=1){const a=fov(v*4.32),b=fov(v*4.32+4.32);assert.ok(b>=a-1e-6&&b-a<.52,'no jump in the lens')}
 for(const kph of [0,108,216]){
  const base=fov(kph)
  close(cabinLens(view.fov,20/9),base)
  assert.ok(cabinLens(view.fov,16/9)>base+6&&cabinLens(view.fov,4/3)<81.5)
  const flow=roadSpan(view.vs)
  assert.ok(kph===0?flow===1:kph===108?flow>1.08&&flow<1.13:flow>1.20)
 }
}

// The empty hand follows the wrapper past the lower edge. Seeking back
// to the grid after the start must also reconstruct the correct prop.
{
 const c=car('kitsune'),cab=new Cabin({},pack,{})
 const o={car:c,habit:'kitsune',driveTime:0,dt,steer:0,a:0,b:0,ax:0,ay:0,reach:0}
 let prev
 for(let i=0;i<=216;i++){
  const t=i/60
  cab.pose({...o,activity:'unwrap',actTime:t,actExit:0})
  const {sweet,film}=cab.snacks
  if(t>.45&&t<1.5){
   assert.ok(film.visible&&sweet.visible)
   const head=new Vector3(.052,0,0).applyMatrix4(sweet.matrix)
   close(head.distanceTo(new Vector3().setFromMatrixPosition(film.matrix)),0)
   const grip=new Vector3(0,0,.0057).applyMatrix4(cab.props.leaf.matrix)
   close(grip.distanceTo(new Vector3().setFromMatrixPosition(sweet.matrix)),0)
  }
  if(t>2.4)assert.ok(sweet.visible&&!film.visible)
  const right=new Vector3().setFromMatrixPosition(cab.p.handR.matrix)
  if(prev)assert.ok(right.distanceTo(prev)<2.8*dt,'wrapper hand jump at '+t)
  prev=right
 }
 const start=cab.snacks.sweet.matrix.clone()
 Object.assign(c,{activity:'unwrap',actTime:3.6,actExit:0})
 roadHands(c,0,dt)
 assert.equal(c.activity,'pop')
 cab.pose({...o,activity:c.activity,actTime:c.actTime,actExit:0})
 assert.ok(!cab.snacks.film.visible&&cab.snacks.sweet.visible)
 close(new Vector3().setFromMatrixPosition(start).distanceTo(new Vector3().setFromMatrixPosition(cab.snacks.sweet.matrix)),0,1e-4)
 cab.pose({...o,activity:'unwrap',actTime:1,actExit:0,resetHands:true})
 assert.ok(cab.snacks.film.visible)
}
console.log('Cockpit lens, moving mouth anchor and unwrap through launch passed')

// A steering reversal bends the burning end, not the point of contact.
// Check both hands, a nearly spent cigarette, and the exterior head.
for(const fps of [30,60,120]){
 const c=car('okami'),cab=new Cabin({},pack,{}),dt=1/fps
 const cv={id:'okami',body:new Group(),parts:{driver:{}},u:{uWindow:{value:0}}}
 const eye=new PerspectiveCamera(48,2.22,.12,9000)
 const point=(stick,x)=>new Vector3(x,0,0).applyMatrix4(stick.matrix)
 const ends=[]
 for(let j=0;j<fps*2;j++){
  const t=j*dt,sign=t<1?1:-1
  Object.assign(c,{ax:-12*sign,ay:12*sign,burn:.047,roadGesture:2.3})
  const p=seatMotion(c,t,dt)
  eye.position.set(p.eyeRight,p.breath,-p.eyeForward)
  eye.rotation.set(-.12,.3*Math.sin(t*3),p.twist)
  eye.updateMatrixWorld()
  const o={car:c,habit:'okami',eye,posture:p,driveTime:t,dt,steer:sign,ax:c.ax,ay:c.ay,a:0,b:0}
  cab.pose({...o,road:c.roadGesture,gesture:c.roadGesture})
  const {stick}=cab.props
  close(point(stick,-.024).distanceTo(cab.mouth.at),0)
  const tip=point(stick,.021).project(eye)
  assert.ok(tip.y>-1&&point(stick,-.024).project(eye).y< -1.05)
  if(j===fps-1||j===2*fps-1)ends.push(tip)
  if(j===fps-1){
   for(const actTime of [1.12,1.66999,1.67001]){
    cab.pose({...o,activity:'offer',actTime})
    close(point(stick,-.024).distanceTo(cab.mouth.at),0)
   }
  }
  roadsideDriver({cars:[cv],sh:{}},0,c,false,true,false,t,dt,0)
  const {head,filter}=cv.driverRig
  assert.ok(filter.visible)
  const lip=new Vector3(.097,-.057,-.014).applyQuaternion(head.quaternion).add(head.position)
  close(new Vector3(-.024,0,0).applyQuaternion(filter.quaternion).add(filter.position).distanceTo(lip),0)
 }
 assert.ok(ends[1].x-ends[0].x>.025&&ends[1].y>ends[0].y+.025,'tip must follow seat load')
}
console.log('30/60/120 Hz lip pivot through lean, braking and right hand pickup passed')

// Cut the gesture short for a bend. The cloud must still finish its
// descent, rise and fade in both live and scrubbed playback.
{
 const c=car('okami'),cab=new Cabin({},pack,{}),tape=new Recorder(5)
 tape.clear()
 roadHands(c,0,dt)
 c.roadGesture=4.66
 c.handRoutine.due=0
 c.tr={k:[],at:()=>.042}
 const heights=[]
 const pose=(driver,air=0)=>{
  cab.windowTravel=air
  cab.pose({car:driver,habit:'okami',steer:0,dt:0,a:0,b:0,ax:0,ay:0})
  return cab.props.breath
 }
 for(let j=0;j<240;j++){
  roadHands(c,(j+1)*dt,dt)
  tape.step(dt,[c,c])
  const mesh=pose(c)
  if(j===0)assert.equal(c.roadGesture,0)
  if([4,35,97].includes(j)){
   assert.ok(mesh.visible)
   heights.push(mesh.geometry.attributes.cloud.getY(0))
  }
  if(j===207)assert.ok(!mesh.visible)
 }
 assert.ok(heights[0]-heights[1]>.075&&heights[2]-heights[1]>.1)
 const pl=new Player(tape,[c,c])
 const sample=(time,air=0)=>{
  pl.seek(time)
  const puff=pose(pl.c[0],air)
  if(!puff.visible)return null
  return Array.from(puff.geometry.attributes.cloud.array)
 }
 const closed=sample(1.48)
 assert.ok(sample(1.48,1)[0]<closed[0]-.08)
 assert.equal(sample(3.63),null)
 assert.deepEqual(sample(1.48),closed)
 assert.ok(!pose(car('okami')).visible)
}
console.log('Independent exhale through corner, window draft, replay seek and fade passed')

// Viewing an opponent, then the player and a different prop, must not
// leak either the previous wardrobe or the watch onto the wrong wrist.
{
 const cab=new Cabin({},pack,{})
 const profiles=new Set()
 for(const id of ['okami','rusa','kitsune','tsubame','mikado','shihu','okami']){
  const driver=actor({rv:id}),c=car(id)
  const pk=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cab/'+id+'.png')).toString('base64')))
  cab.dress({pk,h:pk.h,id})
  const frame={car:c,dt,driveTime:3,a:0,b:0,ax:0,ay:0,steer:0,reach:0,habit:id,actExit:0}
  for(const who of [driver,null]){
   cab.pose({...frame,actor:who,resetHands:true})
   assert.equal(cab.hands.handStyle.value,driver.style)
   assert.deepEqual(cab.hands.handShape.value.toArray(),driver.shape)
   assert.deepEqual(cab.hands.handTone.value.toArray(),driver.skin)
   assert.deepEqual(cab.hands.armTone.value.toArray(),driver.cloth)
   profiles.add(driver.shape.join())
   const check=(mesh,side)=>{
    const u=mesh.material.uniforms
    assert.equal(u.handSide.value,side)
    for(const [name,entry] of Object.entries(cab.hands))assert.equal(u[name],entry)
   }
   for(const part of ['hand','sl']){
    check(cab.p[part+'L'],-1)
    check(cab.p[part+'R'],1)
   }
   cab.pose({...frame,actor:who,activity:'drink',actTime:1.21})
   assert.ok(cab.props.cup.visible)
   check(cab.props.cup,-1)
   if(id==='rusa'){
    cab.pose({...frame,actor:who,road:-1.23})
    check(cab.props.cup,1)
   }
   if(id==='okami'){
    cab.pose({...frame,actor:who,gesture:1.6})
    check(cab.props.lighter,1)
    check(cab.props.smoker,-1)
   }
   if(id==='shihu'||id==='kitsune'){
    cab.pose({...frame,actor:who,activity:id==='shihu'?'meal':'pop',actTime:.93})
    assert.ok(cab.props.leaf.visible)
    check(cab.props.leaf,id==='shihu'?1:-1)
    assert.ok(driver.shape[0]<.92&&driver.shape[1]<-1)
   }
  }
 }
 assert.equal(profiles.size,6)
}
console.log('Six driver profiles match both sleeves, wheel, props and replay swaps')

// Lighting on the grid uses a different grip from a draw while driving.
// Check the entire filter cap between release and recapture, not only
// the centre. Also exercise the low-angle replay shot.
{
 const c=car('okami'),cab=new Cabin({},pack,{})
 const o={car:c,habit:'okami',driveTime:0,dt,steer:0,a:0,b:0,ax:0,ay:0,reach:0}
 for(const fov of [42,48,64,74,80])for(const pitch of [-.43,-.12,.05]){
  const eye=new PerspectiveCamera(fov,2.16,.12,9000)
  eye.position.set(.012,.045,.14)
  eye.rotation.set(pitch,pitch*.8,.03,'YXZ')
  eye.updateMatrixWorld()
  for(let j=58;j<=153;j++){
   const gesture=j/60
   cab.pose({...o,gesture,eye})
   const {stick,flame}=cab.props
   assert.ok(stick.visible)
   close(new Vector3(-.024,0,0).applyMatrix4(stick.matrix).distanceTo(cab.mouth.at),0)
   const cap=stick.geometry.attributes.position
   let rim=0
   for(let k=0;k<cap.count;k++)if(cap.getX(k)<-.02399){
    const edge=new Vector3().fromBufferAttribute(cap,k).applyMatrix4(stick.matrix).project(eye)
    assert.ok(edge.y< -1,'filter rim visible on grid')
    rim++
   }
   assert.ok(rim>=20)
   const tip=cab.tip.clone().project(eye)
   assert.ok(tip.y> -1&&tip.y<-.27,'ember drifted out of view')
   if(gesture>=1.54&&gesture<=1.77){
    assert.ok(flame.visible)
    const jet=new Vector3(0,.66,0).applyMatrix4(flame.matrix)
    assert.ok(jet.distanceTo(cab.tip)<.003,'flame missed the paper')
   }
  }
  const ends=gesture=>{
   cab.pose({...o,gesture,eye})
   assert.ok(cab.props.stick.visible)
   return [-.024,.068].map(x=>new Vector3(x,0,0).applyMatrix4(cab.props.stick.matrix))
  }
  const out=ends(3.00999),incoming=ends(3.01001)
  for(let i=0;i<2;i++)assert.ok(out[i].distanceTo(incoming[i])<.0001,'prop jumped on return to wheel')
 }
}
console.log('Grid handoff, low replay angle, filter rim and flame passed')

// After free-roam re-entry the player's eye is further back than the
// grid camera. The lighter must not make the left elbow change sides
// when the fingers roll the paper into the mouth.
{
 const c=car('okami'),cab=new Cabin({},pack,{})
 c.spd=0
 const pk=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cab/okami.png')).toString('base64')))
 cab.dress({pk,h:pk.h,id:'okami'})
 for(const fps of [20,30,60,120]){
  const eye=new PerspectiveCamera(63.6,2.21,.12,9000)
  const last={},seen=new Set()
  const o={car:c,habit:'okami',driveTime:12,dt:1/fps,handDt:1/fps,steer:0,a:0,b:0,ax:0,ay:0,reach:0}
  for(let i=0;i<3.36*fps;i++){
   const t=i/fps
   const glance=Math.min(1,Math.max(0,(t-.48)/.47),Math.max(0,(2.3-t)/.37))
   eye.position.set(-.004,.084,.272+.055*glance)
   eye.rotation.set(-.27-.126*glance,-.045,.008,'YXZ')
   eye.updateMatrixWorld()
   cab.pose({...o,gesture:t,eye})
   if(t>1.8){
    const left=cab.props.smoker.visible?cab.props.smoker:cab.p.slL
    const elbow=checkBones(left)
    const wrist=new Vector3().fromArray(left.material.uniforms.pickupArm.value.elements)
    if(last.wrist){
     assert.ok(wrist.distanceTo(last.wrist)*fps<2.6,'wrist jumped on catch at '+t)
     assert.ok(elbow.distanceTo(last.elbow)*fps<3.5,'elbow jumped on catch at '+t)
    }
    last.wrist=wrist
    last.elbow=elbow
    if(t>=1.92&&t<2.4)assert.ok(cab.props.draw.value>.85)
    if(t>2.75)assert.equal(cab.props.draw.value,0)
   }
   for(const key of ['smoker','lighter']){
    const m=cab.props?.[key]
    if(!m?.visible){delete last[key];continue}
    const elbow=checkBones(m)
    if(!seen.has(key)){
     seen.add(key)
     // Attaching the item to an open hand in view used to make the
     // whole cigarette appear between two consecutive frames.
     for(const part of key==='smoker'?['stick']:['body','cap','wheel']){
      const prop=cab.props[part],p=prop.geometry.attributes.position
      assert.ok(prop.visible)
      for(let k=0;k<p.count;k++){
       const pt=new Vector3().fromBufferAttribute(p,k).applyMatrix4(prop.matrix).project(eye)
       assert.ok(pt.y< -1,part+' appeared in frame at '+t+' ('+fps+' Hz)')
      }
     }
    }
    if(last[key])assert.ok(elbow.distanceTo(last[key])*fps<3.5,key+' elbow snap '+fps+' at '+t)
    last[key]=elbow
    const axis=key==='smoker'?new Vector3(-1,0,0):new Vector3(.144,-.134,.05)
    const wrist=new Vector3().fromArray(m.material.uniforms.pickupArm.value.elements)
    assert.ok(elbow.clone().sub(wrist).angleTo(axis.transformDirection(m.matrix))<1.32,key+' folded wrist at '+t)
   }
  }
  assert.equal(seen.size,2)
 }
}

// The left watch must stay seated on the active arm during a cup swap.
// Switching to another driver must also clear a lazily created watch.
{
 const cab=new Cabin({},pack,{})
 assert.equal(cab.p.handL.geometry,cab.p.handR.geometry)
 const hand=cab.p.handL.geometry
 assert.equal(hand.index.count,pack.get(pack.h.parts.hand.i).length*4)
 for(const a of Object.values(hand.attributes))assert.equal(a.count,hand.attributes.position.count)
 const pk=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cab/mikado.png')).toString('base64')))
 cab.dress({pk,h:pk.h,id:'mikado'})
 const inspected=new Set()
 let cupFrames=0
 for(const id of ['mikado','kitsune','kun','mikado','okami']){
  const driver=car(id)
  const check=(steer,actTime)=>{
   cab.pose({car:driver,habit:id,dt,driveTime:8,steer,ax:0,ay:0,a:0,b:0,
     activity:actTime?'drink':'',actTime,actExit:0,resetHands:true})
   const w=cab.watch
   assert.equal(w.visible,id==='mikado'||id==='kun')
   if(!w.visible)return
   const held=cab.props?.cup?.visible
   if(held)cupFrames++
   const sleeve=held?cab.props.cup:cab.p.slL
   const arm=sleeve.material.uniforms.pickupArm.value.elements
   const wrist=new Vector3().fromArray(arm),elbow=new Vector3().fromArray(arm,3)
   const axis=elbow.sub(wrist).normalize()
   const seat=wrist.clone().addScaledVector(axis,.036)
   close(seat.distanceTo(new Vector3().setFromMatrixPosition(w.matrix)),0)
   close(w.matrix.determinant(),1)
   // Test against the back of the left hand even when only the clasp
   // can be seen from the seat. A camera-facing dial would fail here.
   const back=new Vector3().setFromMatrixColumn(cab.p.handL.matrix,0).projectOnPlane(axis).normalize()
   const dial=new Vector3().setFromMatrixColumn(w.matrix,2)
   close(back.dot(dial),1)
   if(inspected.has(id))return
   inspected.add(id)
   const {position,finish}=w.geometry.attributes
   let face=0,clasp=0
   for(let i=0;i<position.count;i++){
    const code=finish.getX(i)
    if(code!==2&&code!==7)continue
    const point=new Vector3().fromBufferAttribute(position,i).applyMatrix4(w.matrix)
    const height=point.sub(seat).dot(back)
    if(code===2){assert.ok(height>.024);face++}
    if(code===7){assert.ok(height<-.024);clasp++}
   }
   assert.ok(face&&clasp)
  }
  for(const steer of [0,.81,-.81,1.94,-1.94,3.81,-3.81])check(steer,0)
  for(const t of [.39,.47,.82,1.31,1.88,2.3])check(0,t)
 }
 assert.equal(inspected.size,2)
 assert.ok(cupFrames>0)
}
console.log('Wheel geometry, watch roll, sleeve swaps and watch ownership passed')

// The sharp bend keeps both hands on the wheel. Returning to a grip
// after it must release one puff, even without a scripted normal draw.
for(const hz of [30,60,120])for(const bend of [false,true]){
 const c=car('okami'),cab=new Cabin({},pack,{}),step=1/hz
 let sharp=false,state,age=0,clouds=0,frames=0,heard=0,inhales=0
 c.tr={k:[],at:()=>sharp?.04:0}
 roadHands(c,0,step)
 if(bend)c.routine.due=100
 c.handRoutine.due=100
 for(let j=1;j<=12*hz;j++){
  const t=j*step
  sharp=bend&&t>1&&t<3
  roadHands(c,t,step,false)
  cab.pose({car:c,habit:'okami',steer:0,driveTime:t,dt:step,activity:c.activity,actTime:c.actTime,a:0,b:0,ax:0,ay:0})
  if(c.exhaleTime>0&&!age){
   assert.equal(c.handRoutine.contact,false)
   assert.ok(['offer','retrieve'].includes(c.activity))
   clouds++
  }
  state=driverCues(state,cab,c,t,0,e=>{
   if(e.sound==='exhale'){assert.ok(c.exhaleTime>0&&!age);heard++}
   if(e.sound==='inhale')inhales++
  })
  age=c.exhaleTime||0
  assert.equal(!!cab.props?.breath.visible,age>0)
  if(age)frames++
 }
 assert.equal(clouds,bend?1:2)
 assert.equal(heard,clouds)
 assert.equal(inhales,clouds)
 assert.ok(Math.abs(frames/hz/clouds-3.45)<.04)
}

// An active lean follows the available column travel at this speed.
// The hands can turn first, the eyes arrive later. Check a full reversal,
// not only the steady poses, at both phone and desktop update rates.
for(const hz of [30,60,120])for(const [spd,lock] of [[0,.69],[25,.177],[55,.135]]){
 const a=car('okami')
 a.spd=spd
 const dt=1/hz
 let time=0,prev=0
 function hold(axis,seconds){
  a.steerA=axis*lock
  a.ay=spd?axis*10:0
  for(let n=0;n<seconds*hz;n++){
   const p=seatMotion(a,time+=dt,dt)
   assert.ok(Math.abs(p.eyeRight-prev)<1.8*dt,'eye snap')
   prev=p.eyeRight
  }
  return a.posture
 }
 close(hold(.18,.5).bank,0)
 for(const sign of [-1,1]){
  const p=hold(sign,.85)
  assert.ok(p.bank*sign>.98&&p.eyeRight*sign>.046&&p.roll*sign>.12)
  assert.ok(Math.abs(p.right)<.082&&Math.abs(p.hips)<.034)
 }
 const p=hold(0,1)
 close(p.eyeRight,0,.0005)
 close(p.bank,0,.0001)
}
{
 const a=car('shihu'),uWindow={value:0},cab={U:{uWindow}},calls=[]
 let last
 const record=e=>{if(['window','seal'].includes(e.sound))calls.push(e.sound)}
 for(let j=0;j<=200;j++){
  uWindow.value=Math.min(1,Math.max(0,(82-Math.abs(j-100))/60))
  last=driverCues(last,cab,a,j/60,0,record)
 }
 assert.deepEqual(calls,['window','window','seal'])
 uWindow.value=1
 driverCues(last,cab,a,0,0,()=>assert.fail('motor on seek'))
}
console.log('Full-lock torso and eye recovery, pane motor and seal passed')
