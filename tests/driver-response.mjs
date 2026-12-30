import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from '../lib/three.module.min.js'
import {makeBreath,poseBreath} from '../js/smoke.js'
import {driversStep,recordedResponse,toggleWindow,windowRequested,windowWaiting,windowDraft} from '../js/driver-response.js'
import {seatMotion} from '../js/posture.js'
import {Recorder,Player} from '../js/replay.js'
import {expression} from '../js/mirror-driver.js'
import {lipShape} from '../js/driver-model.js'
import {onFoot,gettingIn,gettingOut} from '../js/driver-manner.js'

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

// A switch tap aborted by the next automatic upshift looks like a
// flinch. Check the dry and wet press both before and after release.
// A high held rpm with manual gears or in top gear must not wait.
for(const id of ids)for(const wet of [false,true]){
 for(const mode of ['up','manual','last','request','steady']){
  const c=vehicle(id)
  c.sp.gears=[3,2,1.45,1,.82]
  c.rpm=7495
  c.ax=mode==='steady'?0:2.7
  c.spd=31.8
  c.asst={arc:1}
  if(mode==='last')c.gear=5
  let time=0
  const next=(n,check=()=>{})=>{
   for(let j=0;j<n;j++){
    driversStep([c],[],time+=dt,dt,wet,mode!=='manual')
    check(c.response)
   }
  }
  if(mode==='request')toggleWindow(c)
  let high=0
  const sample=s=>{high=Math.max(high,s.button)}
  next(245,sample)
  if(mode==='up'){
   assert.equal(high,0,id+' premature reach')
   c.shT=.075
   next(9,sample)
   c.gear=5;c.shT=0;c.rpm=5310
   next(78,sample)
   assert.equal(high,0,id+' missed hand return')
   next(245,sample)
  }
  assert.equal(high,1,id+' '+mode+' did not press')
  assert.ok(c.response.vent>.21,id+' '+mode+' did not move the glass')
 }
}

// A full automatic press in both weathers, followed by the motor.
// Turning at the start should queue this press, never freeze the pane.
for(const id of ids)for(const rain of [false,true]){
 const c=vehicle(id),step=run([c],rain)
 let button=0,contact,lower,closeContact,raising,open=0,prior=0
 step(1050,[],(s,t)=>{
  button=Math.max(button,s.button)
  open=Math.max(open,s.vent)
  if(s.button>.98)contact??=t
  if(s.vent>0)lower??=t
  if(!s.open&&s.button>.98)closeContact??=t
  if(prior>s.vent)raising??=t
  assert.ok(Math.abs(prior-s.vent)<.02)
  prior=s.vent
 })
 assert.ok(contact<1.15&&lower>=contact&&button===1,id+' window contact')
 assert.ok(closeContact>lower+3&&raising>=closeContact,id+' automatic close contact')
 near(open,rain?.38981:.989632,.0001)
 near(c.response.vent,0)
 assert.equal(windowRequested(c),false)
 c.steerA=.154
 let repeat=0
 step(4020,[],s=>{
  assert.equal(s.button,0)
  repeat=Math.max(repeat,s.vent)
 })
 assert.equal(repeat,0,'no ghost press with both hands steering')
 c.steerA=0
 let press=false
 step(1100,[],s=>{
  if(s.button>.98)press=true
  if(s.vent>.01)assert.ok(press)
  repeat=Math.max(repeat,s.vent)
 })
 assert.ok(repeat>.38)
 near(c.response.vent,0)
}
// Half-open rain glass still shows a pending close while cornering.
// A tap on a closing automatic window reverses it without a second tap.
{
 const c=vehicle('shihu'),step=run([c],true)
 step(312)
 near(c.response.vent,.38981,.0001)
 c.steerA=.12
 toggleWindow(c)
 step(45,[],s=>near(s.vent,.38981,.0001))
 assert.ok(windowWaiting(c))
 c.steerA=0
 step(25)
 assert.ok(windowWaiting(c))
 step(18)
 assert.ok(!windowWaiting(c)&&c.response.vent<.3898)
}
{
 const c=vehicle('okami'),step=run([c],true)
 step(540)
 assert.ok(!c.response.open&&c.response.vent>.25)
 assert.equal(toggleWindow(c),1)
 step(230)
 assert.ok(!windowWaiting(c)&&c.response.vent>.98)
}
// On-demand presses wait for the steering arm. A turn that starts
// before the switch clicks cancels the reach, then retries it.
for(const rain of [false,true]){
 const c=vehicle('shihu'),step=run([c],rain)
 c.steerA=-.13
 assert.equal(toggleWindow(c),1)
 step(480,[],s=>{near(s.vent,0);near(s.button,0)})
 c.steerA=0
 step(21)
 assert.ok(c.response.button>.35)
 c.steerA=.12
 step(97,[],s=>near(s.vent,0))
 assert.equal(windowRequested(c),true)
 c.steerA=0
 let contact=false
 step(184,[],s=>{
  if(s.button>.99)contact=true
  if(s.vent>0)assert.ok(contact)
 })
 assert.ok(c.response.vent>.98)
 c.activity='meal'
 assert.equal(toggleWindow(c),-1)
 step(150,[],s=>{near(s.button,0);assert.ok(s.vent>.98)})
 c.activity=''
 step(174)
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
 // A level expansion joint should not kick both wrists like a hit.
 // Isolate the seam from the engine and the independent water impulse.
 const sample=(part,pool)=>{
  const c=vehicle('mikado')
  c.w[0].floatK=pool
  run([c])(2,part?[{t:'surface',part,pan:-.76,v:24,w:0}]:[])
  return c.response
 }
 const flat=sample(null,0),dry=sample('joint',0),water=sample('joint',.82)
 const grate=sample('grate',0)
 const left=dry.left-flat.left,right=dry.right-flat.right
 assert.ok(left>.08&&left<.14&&right>0&&right<.024&&left>6*right)
 assert.ok(grate.left-flat.left>4*left)
 assert.ok(water.left-dry.left>.6&&water.left<.8)
 near(water.right,dry.right)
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

// Fen has smiling corners in the neutral drawing. Check the amount
// reaching the actual mesh, including the jaw channel on open vowels.
{
 const id='shihu'
 const mouth=f=>lipShape(id,f.smile,f.jaw)
 const drive=(response={},activity='')=>expression({
  habit:id,car:{response},activity,driveTime:4,actTime:2
 },{toLips:activity?1:0,beverage:{straw:true}})
 const still=mouth(drive()),won=mouth(drive({passAhead:1}))
 assert.ok(still<-.68&&still>-.8&&won>0&&won<.5)
 assert.ok(mouth(drive({passBehind:1}))<still)
 assert.ok(mouth(drive({tension:1}))<still)
 assert.ok(drive({},'drink').jaw<.2&&drive({},'meal').jaw>.35)
 // A straw stays between pursed lips. A can has to tilt past them.
 for(const habit of ['tsubame','shihu','okami']){
  const jaw=(toLips,straw=true)=>expression({habit,car:{},activity:'drink'},
   {toLips,beverage:{straw}}).jaw
  assert.ok(jaw(0)<jaw(.5)&&jaw(.5)<jaw(1))
  assert.ok(jaw(1)>.08&&jaw(1)<.2&&jaw(1,false)>.3)
 }
 for(const f of [onFoot(id,3,0,0),onFoot(id,3,1,1),gettingIn(id,3,2.69,0),gettingOut(id,2,2.84)]){
  assert.ok(mouth(f)<-.55)
 }
 for(const other of ids)if(other!==id)near(lipShape(other,.42,.11),.42)
}
// Record different hands and different incidents. Seeking out of order,
// changing seats or replaying the same frame must yield identical values.
{
 const cars=[vehicle('okami'),vehicle('shihu',413)],rec=new Recorder(5),rows=[]
 rec.clear()
 const step=run(cars)
 for(let i=0;i<540;i++){
  cars[0].exhaleTime=Math.max(0,(i-89)*dt)
  cars[0].r=.3*Math.sin(i*dt*4)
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
// Observe the real draw buffers. One stream goes out at the sill, a
// separate roll crosses below the wheel and rises past the passenger.
{
 const lips=new Vector3()
 const m=makeBreath(new Group(),null,{value:new Matrix4()})
 const out=makeBreath(new Group())
 const {cloud,life}=m.geometry.attributes
 const first=m.geometry.instanceCount
 const snapshot=(speed,choice,turn=0,close=false)=>{
  const c=vehicle('okami')
  c.spd=speed
  c.windowChoice=choice
  const step=run([c])
  step(240)
  c.r=turn
  let x=-1,returnX=0,peak=0,frame
  for(let j=1;j<=397;j++){
   if(close&&j===96)toggleWindow(c)
   c.exhaleTime=dt*j
   step(1)
   const air=windowDraft(speed,c.response.vent)
   poseBreath(m,c.exhaleTime,lips,air,c.response)
   const n=m.geometry.instanceCount
   for(let k=0;k<n;k++){
    if(life.getX(k)<.1)continue
    x=Math.max(x,cloud.getX(k))
    if(k>=first&&cloud.getX(k)>.16)peak=Math.max(peak,life.getX(k))
   }
   if(j===175){
    poseBreath(out,c.exhaleTime,lips,air,c.response)
    const a=out.geometry.attributes.cloud
    for(let k=0;k<n;k++){
     near(cloud.getX(k),a.getZ(k))
     near(cloud.getY(k),a.getY(k))
     near(cloud.getZ(k),-a.getX(k))
    }
    frame=cloud.getX(0)
    if(n>first)returnX=cloud.getX(first)
   }
   if(j===299&&close){
    near(c.response.vent,0)
    assert.ok(c.response.puffAir>.56&&cloud.getX(first)>.32,'cloud sucked back')
   }
  }
  c.exhaleTime=0
  step(1)
  near(c.response.puffAir,0)
  near(c.response.puffBend,0)
  return {x,peak,frame,returnX}
 }
 assert.ok(snapshot(0,1).x<.05&&snapshot(32,-1).x<.05)
 const slow=snapshot(9,1),full=snapshot(32,1)
 assert.ok(full.x>.49&&full.x>slow.x+.22&&full.peak>.35)
 assert.ok(full.frame<-.25&&full.returnX>.45)
 assert.ok(snapshot(32,1,-.5).returnX>snapshot(32,1,.5).returnX+.07)
 snapshot(32,1,0,true)
}
console.log('Six independent driver responses, side glass, cabin airflow, water, grip and replay passed')
