// node tests/posture.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector3,Group} from '../lib/three.module.min.js'
import {parsePack,fetchBuf} from '../js/pack.js'
import {Cabin,decodeGrips,roadsideDriver} from '../js/cabin.js'
import {seatMotion,passResponse} from '../js/posture.js'
import {driverCues,driverSample} from '../js/foley.js'
import {roadHands} from '../js/game.js'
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
for(const k of ['lift','set','drop','inhale','exhale','ash'])assert.equal(counts[k],2,k)
const player=new Player(rec,cars)
let laterBurn=Infinity
for(const [time,bites,spits] of [[48,2,2],[45,1,2],[11,0,1],[19,1,1],[0,0,0]]){
 player.seek(time)
 const [rusa,okami]=player.c
 assert.deepEqual([rusa.bites,rusa.spits],[bites,spits])
 if(time===19)assert.ok(okami.flick>0&&okami.ashLength>0)
 if(time===48)laterBurn=okami.burn
 if(time===19)assert.ok(okami.burn>0&&okami.burn<laterBurn)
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
for(let j=0;j<23*60;j++){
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
 assert.ok(returned&&maxGrip>.8&&!a.spits)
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
