import assert from 'node:assert/strict'
import {driversStep,recordedResponse,toggleWindow,windowRequested} from '../js/driver-response.js'
import {seatMotion} from '../js/posture.js'
import {Recorder,Player} from '../js/replay.js'
import {expression} from '../js/mirror-driver.js'

const ids=['tsubame','shihu','kitsune','mikado','rusa','okami']
const dt=1/120
const vehicle=(id,at=400)=>({
 sp:{id,eng:{red:7800}},s:at,d:0,x:at,y:0,z:0,pit:0,rol:0,psi:0,spd:24,zcg:.32,
 steerA:0,beta:0,r:0,ax:2,ay:0,brk:0,thr:.65,rpm:5150,gear:4,boost:.16,hook:0,scr:0,
 brkT:[44,48],w:Array.from({length:4},()=>({yr:0,spin:0,skid:0,om:50,Fz:3200,sf:{rough:0}}))
})
const near=(a,b,t=.00001)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`)
function run(cars,wet=false){
 let frame=0
 return (n,e=[],fn=()=>{})=>{
  for(let j=0;j<n;j++){
   driversStep(cars,j===0?e:[],++frame*dt,dt,wet)
   for(const c of cars)for(const field of recordedResponse){
    assert.ok(Number.isFinite(c.response[field]),c.sp.id+' '+field)
   }
   fn(cars[0].response,frame*dt)
  }
 }
}

// Story vehicles have no personal delay. Keep their next cycle finite
// when a truck is reused after the first automatic opening.
{
 const truck=vehicle('truck'),step=run([truck])
 step(1200)
 assert.ok(Number.isFinite(truck.response.due))
 assert.equal(windowRequested(truck),false)
 let next=0
 step(2730,[],s=>next=Math.max(next,s.vent))
 assert.ok(next>.98)
}

// A full automatic press in both weathers, followed by the motor.
// Turning at the start should queue this press, never freeze the pane.
for(const id of ids)for(const rain of [false,true]){
 const c=vehicle(id),step=run([c],rain)
 let button=0,contact,lower,open=0,prior=0
 step(1050,[],(s,t)=>{
  button=Math.max(button,s.button)
  open=Math.max(open,s.vent)
  if(s.button>.98)contact??=t
  if(s.vent>0)lower??=t
  assert.ok(Math.abs(prior-s.vent)<.02)
  prior=s.vent
 })
 assert.ok(contact<1.15&&lower>=contact&&button===1,id+' window contact')
 near(open,rain?.38981:.989632,.0001)
 near(c.response.vent,0)
 assert.equal(windowRequested(c),false)
 c.steerA=.154
 let repeat=0
 step(4020,[],s=>{
  assert.equal(s.button,0)
  repeat=Math.max(repeat,s.vent)
 })
 assert.ok(repeat>.38)
 c.steerA=0
 step(1100)
 near(c.response.vent,0)
}
{
 const c=vehicle('okami'),step=run([c],true)
 c.spd=0
 step(452)
 near(c.response.vent,0)
 assert.equal(toggleWindow(c),1)
 step(188)
 assert.equal(windowRequested(c),true)
 assert.ok(c.response.vent>.98)
 step(96,[{t:'surf',w:0,v:.96}])
 assert.equal(c.response.seal,1)
 near(c.response.vent,0)
 step(500)
 assert.ok(c.response.vent>.98)
 c.shT=.12
 assert.equal(toggleWindow(c),-1)
 step(12)
 assert.equal(c.response.button,0)
 c.shT=0
 step(280)
 near(c.response.vent,0)
 step(5400)
 near(c.response.vent,0)
 assert.equal(windowRequested(c),false)
}
{
 const c=vehicle('okami'),step=run([c])
 step(70)
 assert.ok(c.response.button>0)
 c.shT=.16
 step(24)
 c.shT=0
 step(73)
 assert.equal(c.response.button,0)
 step(49)
 assert.equal(c.response.button,1)
 step(185)
 assert.ok(c.response.vent>.98)
}

// Scope impacts to one vehicle, suppress chewing and then release
// the shoulders only after grip returns. None changes vehicle input.
{
 const cars=[vehicle('rusa'),vehicle('tsubame',413)],c=cars[0],step=run(cars)
 const snapshot=structuredClone(cars)
 c.chewTime=.23
 step(9,[{t:'surf',v:1,w:0},{t:'grip',force:.92,side:-1,w:0}])
 const posture=seatMotion(c,9*dt,dt)
 const face=expression({car:c,habit:'rusa',posture})
 assert.equal(face.blink,1)
 assert.ok(posture.stopChew&&posture.shoulderLift>.02&&posture.brace>0)
 assert.equal(cars[1].response.spray,0)
 assert.ok(c.response.recoil>.91)
 step(106)
 assert.ok(c.response.sigh>.8&&c.response.lift<0)
 step(195)
 near(c.response.sigh,0)
 const physics=({response,posture,chewTime,...rest})=>rest
 assert.deepEqual(cars.map(physics),snapshot)
}
{
 const c=vehicle('mikado'),step=run([c])
 c.w[0].floatK=.82
 step(2,[{t:'surface',part:'joint',pan:-.76,v:24,w:0}])
 assert.ok(c.response.left>1.1&&Math.abs(c.response.right)<.5)
}
{
 const t=vehicle('tsubame'),peer=vehicle('rusa',393)
 peer.spd=27
 const step=run([t,peer])
 step(18)
 assert.equal(t.response.glance,1)
 step(214)
 assert.ok(t.response.glance>.91)
 assert.equal(peer.response.glance,0)
}
{
 const cars=ids.map(id=>vehicle(id))
 for(const c of cars){
  c.ax=6;c.thr=1;c.rpm=7560;c.beta=.28
  c.tr={k:[0],at:()=>.04}
  run([c])(42)
 }
 assert.ok(cars[1].response.rack>.006)
 assert.ok(cars[2].response.thrust>.08)
 assert.ok(cars[5].response.apex>.94)
 assert.equal(new Set(cars.map(c=>c.response.vibration)).size,6)
 assert.equal(cars[4].response.apex,0)
 const f=(i,slide)=>expression({habit:ids[i],car:slide?cars[i]:{},driveTime:2.4})
 assert.ok(f(1,true).smile<f(1,false).smile)
 assert.ok(f(2,true).blink<f(2,false).blink)
 assert.ok(f(5,true).blink>f(5,false).blink)
}

// Record different hands and different incidents. Seeking out of order,
// changing seats or replaying the same frame must yield identical values.
{
 const cars=[vehicle('okami'),vehicle('shihu',413)],rec=new Recorder(5),rows=[]
 rec.clear()
 const step=run(cars)
 for(let i=0;i<540;i++){
  if(i===243)toggleWindow(cars[1])
  const ev=i===274?[{t:'surf',w:0,v:1}]:i===203?[{t:'grip',w:1,force:.9,side:1}]:[]
  step(1,ev)
  rec.step(dt,cars)
  if(rec.n>rows.length)rows.push(cars.map(c=>({...c.response})))
 }
 const player=new Player(rec,cars)
 for(const frame of [139,53,8,102,219,139,134,167,269,21,78]){
  player.seek(frame/60)
  for(let j=0;j<2;j++)for(const field of recordedResponse)
   near(player.c[j].response[field],rows[frame][j][field])
 }
}
console.log('Six independent driver responses, side glass, water, grip and replay passed')
