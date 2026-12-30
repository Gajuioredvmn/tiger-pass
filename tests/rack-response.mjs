// Compare sign changes at the axle, wheel and body on a flat road.
// An instantaneous thumb reversal must not yaw a gripping car in the
// new direction while both wheels are still turned the other way.
import assert from 'node:assert/strict'
import {Track} from '../js/track.js'
import {Car} from '../js/sim.js'
import {CARS,buildSpec} from '../js/cars.js'
import {DT,MODES} from '../js/race.js'
import {rack,wheelMotion,arcSample,steeringAngle} from '../js/steering.js'

const n=600,a={}
for(const k of ['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr','tl','tr'])a[k]=new Float32Array(n)
for(let i=0;i<n;i++){a.x[i]=i;a.hl[i]=a.hr[i]=30}
const road=new Track({n,types:['open'],start:20,finish:n-10},a)
let runs=0,delay=0
for(const id of Object.keys(CARS)){
 const car=new Car(buildSpec(id,{}),road)
 Object.assign(car.asst,MODES.normal.asst)
 for(const speed of [3,5,7,12,22,30,46])for(const amount of [.15,.38,.7,1])for(const side of [-1,1]){
  car.reset(30,0,speed)
  const input={st:side*amount,thr:.08,brk:0,hb:0,steeringHeld:true}
  for(let j=0;j<255;j++)car.step(DT,input)
  const start=steeringAngle(car)*side
  assert.ok(start>.015&&car.r*side>0)
  input.st*=-1
  let at=-1,body=-1,stillGripping=true
  for(let j=0;j<160;j++){
   car.step(DT,input)
   const st=steeringAngle(car)*side
   const front=car.wheelA*side
   assert.equal(Math.sign(st),Math.sign(front))
   if(car.kd>.06&&Math.abs(car.beta)>.055)stillGripping=false
   if(st<0&&at<0)at=j
   if(car.r*side<0&&body<0)body=j
   if(at>=0&&body>=0)break
  }
  const why=[id,speed,amount,side,start,at,body,car.beta,car.kd]
  assert.ok(at>=0&&body>=0&&!car.scr,why)
  if(stillGripping)assert.ok(at<=body,why)
  assert.ok(body-at<=25,why)
  delay=Math.max(delay,body-at)
  runs++
 }
}
console.log({runs,delayAfterCrossingMs:Math.round(delay*1000*DT)})

// One display interval can hide an entire change of direction. Both
// cameras must read the real intermediate arcs independently, even
// over a buffer wrap. A cut or repeated paused draw has no old steps.
const c={wheelA:0,wheelV:0,steerA:0,spd:24,fwd:24,sp:{wb:2.6},asst:{lim:.95,arc:1}}
const cockpit={st:0},outside={st:0}
function draw(cab,dt){
 wheelMotion(cab,{steer:steeringAngle(c),car:c},dt,true)
 return cab.column
}
draw(cockpit,0)
draw(outside,0)
let reversals=0
for(const steps of [12,8,3,4,2,12,6,8,12,9,4,2]){
 const turns=[]
 for(let i=0;i<steps;i++){
  rack(c,DT,i<steps/2?1:-1,true)
  turns.push(steeringAngle(c))
 }
 if(Math.max(...turns)>Math.max(turns[0],turns.at(-1)))reversals++
 for(const cab of [outside,cockpit]){
  const state=draw(cab,steps*DT)
  assert.equal(state.steps,steps)
  assert.equal(cab.st,turns.at(-1))
  for(let i=0;i<steps;i++)assert.equal(arcSample(state,i),turns[i])
  assert.equal(draw(cab,0).steps,0)
 }
}
assert.ok(reversals>=3)
rack(c,DT,1,true)
c.resetId=2
assert.equal(draw(cockpit,DT).steps,0)
rack(c,DT,-1,true)
outside.cutHands=true
assert.equal(draw(outside,DT).steps,0)
