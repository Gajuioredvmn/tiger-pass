// Same thumb, same car. Run independent simulations so a write from a
// camera, from the driver pose or from an assist would show up next tick.
import assert from 'node:assert/strict'
import {Group} from '../lib/three.module.min.js'
import {Cams,FP} from '../js/cam.js'
import {Game} from '../js/game.js'
import {Auto} from '../js/ai.js'
import {hand} from '../js/open.js'
import {Input} from '../js/input.js'
import {Track} from '../js/track.js'
import {Car,wrap} from '../js/sim.js'
import {CARS,buildSpec} from '../js/cars.js'
import {DT,MODES} from '../js/race.js'
import {steeringAngle} from '../js/steering.js'
import {seatMotion} from '../js/posture.js'

globalThis.innerWidth=960
const sweep=process.argv.includes('--sweep')
const deg=180/Math.PI
const n=800,a={}
for(const k of ['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr','tl','tr'])a[k]=new Float32Array(n)
for(let i=0;i<n;i++){a.x[i]=i;a.hl[i]=a.hr[i]=150}
const road=new Track({n,types:['open'],start:20,finish:n-10},a)
road.kit={open:true}
road.deck=new Uint8Array(n)
road.free=()=>false

function view(mode,t=road){
 const cam=new Cams(t),g=new Group(),body=new Group(),cv={g,body}
 g.add(body)
 cam.mode=mode
 return (car,dt)=>{
  g.position.set(car.x,car.y-car.zcg,car.z)
  g.rotation.set(0,-car.psi,0,'YZX')
  body.rotation.set(-car.rol*1.12,0,car.pit*1.09,'YZX')
  g.updateMatrixWorld(true)
  cam.drive(car,cv,dt)
  // The seat looks slightly inboard even on a straight.
  return wrap(Math.atan2(cam.q.z-cam.p.z,cam.q.x-cam.p.x)-(cam.inside?FP.yw:0))
 }
}

function drive(mode,id,speed,grip=1){
 const car=new Car(buildSpec(id,{}),road)
 Object.assign(car.asst,MODES.normal.asst)
 car.tr=hand(road,car)
 car.reset(30,0,speed)
 car.fwd=car.spd=speed
 car.gk=grip
 const game=Object.assign(Object.create(Game.prototype),{
  ro:{},S:{opt:{drive:'flow'}},t:road,race:{p:car},state:'race',emit(){}
 })
 const auto=new Auto(.14),draw=view(mode)
 const touch={st:0,thr:0,brk:0,hb:0,on:true}
 const input=Object.assign(Object.create(Input.prototype),{
  touch,o:{steer:'slide',sens:1,street:true,drive:'flow'},steerR:60,k:{},ks:0,bs:0,noPad:true,kind:'touch',tilt:{on:false,z:0}
 })
 let time=0
 return {car,step(raw,h,thr=.32,brk=0){
  const dt=h*DT
  time+=dt
  Object.assign(touch,{st:raw,thr,brk})
  const intent=input.poll(dt,car.spd)
  game.manners(dt)
  for(let j=0;j<h;j++){
   const cmd=game.sensed(intent,'race')
   assert.ok(cmd.steeringHeld&&cmd.thr===intent.thr&&cmd.brk===intent.brk)
   if(!(car.wait>0)&&!car.hs&&!car.rev){
    const gear=auto.step(DT,car,cmd.thr,cmd.brk)
    if(gear)car.shift(gear,false)
   }
   car.step(DT,cmd)
  }
  seatMotion(car,time,dt,0)
  return draw(car,dt)
 }}
}

const progs={
 flick:t=>t<0?0:t<.45?.95:t<1?-.95:0,
 flow:t=>t<0||t>1.4?0:.73*Math.sin(t*Math.PI/.7),
 switcher:t=>t<0||t>1.6?0:.84*Math.sin(t*Math.PI/.4)
}
const rates=sweep?[15,20,24,30,40,60,120,0]:[30,60,0]
const fields=['x','y','z','vx','vz','spd','s','d','psi','beta','r','wheelA','thr','brk']
let pairs=0,frames=0,peak=0,error=0,after=0
for(const id of Object.keys(CARS))for(const hz of rates)for(const v of sweep?[16,26,39]:[26]){
 for(const [name,action] of Object.entries(progs)){
  const chase=drive('chase',id,v),seat=drive('cockpit',id,v)
  const steps=hz?[240/hz]:[4,6,8,12,3,4,8,4,16,5]
  let prev,tick=0,m=0
  while(tick*DT<3.6){
   const h=steps[m++%steps.length],raw=action(tick*DT-.4)
   const a=chase.step(raw,h),b=seat.step(raw,h)
   const left=chase.car,right=seat.car
   for(const k of fields)assert.equal(left[k],right[k],k)
   assert.equal(steeringAngle(left),steeringAngle(right))
   tick+=h
   const rate=prev===undefined?0:Math.abs(wrap(b-prev))*deg/(h*DT)
   peak=Math.max(peak,rate)
   error=Math.max(error,Math.abs(wrap(a-b))*deg)
   if(tick*DT>2.4&&Math.abs(right.r)*deg<1)after=Math.max(after,rate)
   assert.ok(error<3&&peak<66,[id,hz,v,name,tick,error,peak])
   prev=b
   frames++
  }
  pairs++
 }
}

// Held at centre after a symmetric S, the car should settle without
// needing an extra steering correction. Keep full power as a separate test.
const recovery=[]
for(const pedal of [.32,1]){
 const dist=[]
 for(const id of Object.keys(CARS))for(const v of sweep?[16,26,34,46]:[16,34]){
  for(const grip of [1,.74])for(const amount of sweep?[.22,.48,.73]:[.48,.73]){
   const {step,car}=drive('cockpit',id,v,grip)
   for(let i=0;i<336;i+=4)step(Math.sin(Math.PI*i/168)*amount,4,pedal)
   step(0,1,pedal)
   const home=car.d
   for(let i=337;i<696;i+=4)step(0,Math.min(4,696-i),pedal)
   dist.push(Math.abs(car.d-home))
   assert.ok(Math.abs(car.wheelA)<.002)
  }
 }
 dist.sort((a,b)=>a-b)
 const p95=dist[Math.ceil(.95*dist.length)-1]
 recovery.push({pedal,runs:dist.length,p95,max:dist.at(-1)})
 assert.ok(p95<(pedal===1?1:.35)&&dist.at(-1)<1.35,JSON.stringify(recovery))
}

// Sweep both ways across the +/- pi boundary. Isolate the lens by
// prescribing the chassis path, including the straight after each U-turn.
let lag=0,settled=0,fastest=0
for(const hz of rates)for(const sign of [-1,1])for(const [v,k] of [[3,.18],[9,.122],[16,.072],[28,.024]]){
 const {car}=drive('cockpit','okami',v)
 const exit=1+Math.PI/(v*k)
 const heading=s=>sign*(.8+Math.min(Math.PI,Math.max(0,(s-v)*k)))
 const track={k:1,at:(x,s)=>x===1&&s>v&&s<v*exit?k*sign:0,th_:heading}
 const draw=view('cockpit',track)
 let prev,i=0,t=0
 while(t<exit+1){
  const dt=hz?1/hz:[4,6,12,8,16,4,24,4][i++%8]*DT
  const r=(heading((t+dt)*v)-heading(t*v))/dt
  t+=dt
  const psi=wrap(heading(t*v))
  Object.assign(car,{psi,r,rw:r,ax:0,ay:r*v,beta:0,s:t*v,spd:v,vx:v*Math.cos(psi),vz:v*Math.sin(psi)})
  const yaw=draw(car,dt)
  if(prev!==undefined)fastest=Math.max(fastest,Math.abs(wrap(yaw-prev))*deg/dt)
  const offset=wrap(yaw-psi)*deg
  lag=Math.max(lag,-offset*sign)
  if(t>exit+.28)settled=Math.max(settled,Math.abs(offset))
  prev=yaw
 }
}
console.log({pairs,frames,peak,error,after,recovery,lag,settled,fastest})
assert.ok(lag<3&&fastest<68&&settled<.3)
