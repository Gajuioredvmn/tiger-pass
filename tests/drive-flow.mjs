// Repeat a live slide-control correction, then a rapid lane change, on an
// empty straight. Each run includes the touch curve and default street assist.
import assert from 'node:assert/strict'
import {Input} from '../js/input.js'
import {StreetSense} from '../js/street-sense.js'
import {Track} from '../js/track.js'
import {Car} from '../js/sim.js'
import {CARS,buildSpec} from '../js/cars.js'
import {DT,MODES} from '../js/race.js'
import {steeringAngle} from '../js/steering.js'

const n=800,a={}
for(const k of ['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr','tl','tr'])a[k]=new Float32Array(n)
for(let i=0;i<n;i++){a.x[i]=i;a.hl[i]=a.hr[i]=150}
const road=new Track({n,types:['open'],start:20,finish:n-10},a)
globalThis.innerWidth=960
function drive(id,speed,grip){
 const touch={st:0,thr:.32,brk:0,hb:0,on:true}
 const input=Object.assign(Object.create(Input.prototype),{
  touch,o:{steer:'slide',sens:1},steerR:60,k:{},ks:0,bs:0,noPad:true,kind:'touch',tilt:{on:false,z:0}
 })
 const car=new Car(buildSpec(id,{}),road)
 Object.assign(car.asst,MODES.normal.asst)
 car.reset(30,0,speed)
 car.fwd=car.spd=speed
 car.gk=grip
 car.streetDrive=true
 const sense=new StreetSense(id,'flow')
 return raw=>{
  touch.st=raw
  const intent=input.poll(DT,car.spd)
  const cmd=sense.step(DT,intent,car,1,{},null)
  assert.equal(cmd.steeringHeld,true)
  assert.equal(cmd.thr,intent.thr)
  assert.equal(cmd.brk,0)
  car.step(DT,cmd)
  assert.equal(Math.sign(steeringAngle(car)),Math.sign(car.wheelA))
  return car
 }
}
const peaks=[],turns=[],loads=[]
for(const id of Object.keys(CARS))for(const side of [-1,1]){
 let prev=0
 for(let px=0;px<=6;px++){
  const tick=drive(id,26,1)
  let car
  for(let j=0;j<120;j++)car=tick(side*px/60)
  const yaw=side*car.r
  if(px===0)assert.ok(Math.abs(yaw)<1e-6)
  else assert.ok(yaw>prev&&car.wheelA*side>0,[id,side,px,yaw,prev])
  prev=yaw
 }
 for(const speed of [16,19,22,26,30,40,50])for(const grip of [1,.74])for(const turn of [.81,1]){
  const tick=drive(id,speed,grip)
  let prev,peak=0,rack=-1,yaw=-1,load=-1
  for(let j=-104;j<148;j++){
   const car=tick(turn*side*(j<0?1:-1))
   if(j===-1)assert.ok(car.r*side>0&&car.wheelA*side>0&&car.ay*side>0)
   if(j>=0){
    if(rack<0&&car.wheelA*side<0)rack=j
    if(yaw<0&&car.r*side<0)yaw=j
    if(load<0&&car.ay*side<0)load=j
    peak=Math.max(peak,Math.abs(car.r-prev)/DT*180/Math.PI)
   }
   prev=car.r
  }
  const context=[id,side,speed,grip,turn,rack,yaw,load,peak]
  assert.ok(rack>=0&&rack<=yaw&&yaw<=load&&load*DT<.34,context)
  assert.ok(yaw*DT<.21&&peak<2100,context)
  peaks.push(peak)
  turns.push(yaw*DT)
  loads.push(load*DT)
 }
}
function median(values){
 values.sort((a,b)=>a-b)
 return (values[values.length/2]+values[values.length/2-1])/2
}
// Catch both a violent snap and the opposite failure of delaying the car.
assert.ok(median(peaks)<730)
assert.ok(median(turns)<.13&&median(loads)<.23)
console.log({runs:peaks.length,medianPeakDegPerSecond2:median(peaks),yawSeconds:median(turns),loadSeconds:median(loads)})
