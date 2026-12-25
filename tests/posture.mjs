// node tests/posture.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector3,Group} from '../lib/three.module.min.js'
import {parsePack,fetchBuf} from '../js/pack.js'
import {Cabin,decodeGrips,roadsideDriver} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'
import {driverCues,driverSample} from '../js/foley.js'
import {roadHands} from '../js/game.js'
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
