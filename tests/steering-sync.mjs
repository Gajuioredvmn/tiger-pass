// Track the same thumb event through the live input, rack, grip solver,
// driver's eyes and carried cigarette. No replay poses or wall clock.
import assert from 'node:assert/strict'
import {Input} from '../js/input.js'
import {Notches} from '../js/notch.js'
import {StreetSense} from '../js/street-sense.js'
import {Track} from '../js/track.js'
import {Car} from '../js/sim.js'
import {CARS,buildSpec} from '../js/cars.js'
import {MODES,DT} from '../js/race.js'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'
import {LOCK,steeringAngle,parkingGrip,wheelMotion,reach,rack} from '../js/steering.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {PerspectiveCamera,Vector3} from '../lib/three.module.min.js'
import {readFile} from 'node:fs/promises'
const read=f=>readFile(new URL('../data/'+f,import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cabin.png')).toString('base64')))
const grips=await read('grips77.bin')
decodeGrips(grips.buffer.slice(grips.byteOffset,grips.byteOffset+grips.length))
const n=200;const a={}
for(const key of ['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr','tl','tr'])a[key]=new Float32Array(n)
for(let i=0;i<n;i++){a.x[i]=i;a.hl[i]=a.hr[i]=8}
const track=new Track({n,types:['open'],start:20,finish:n-10},a),R={t:track,vSafe:new Float32Array(n).fill(15)}
const levels=Object.keys(CARS),kits={}
for(const id of levels)kits[id]=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cab/'+id+'.png')).toString('base64')))
globalThis.innerWidth=960
const deg=v=>v*180/Math.PI
function test(id,hz){
 const start=.30,swap=1.3,finish=2.45
 const area=Object.assign(new EventTarget(),{getBoundingClientRect:()=>({left:0,width:420,top:0,height:320}),classList:{toggle(){}}})
 const input=Object.assign(Object.create(Input.prototype),{touch:{st:0,thr:0,brk:0,hb:0},o:{steer:'slide',sens:1},steerR:60,k:{},ks:0,bs:0,noPad:true,kind:'touch',tilt:{on:false,z:0}})
 input.bindSteer(area)
 function send(type,x){area.dispatchEvent(Object.assign(new Event(type),{pointerType:'touch',pointerId:1,clientX:x,clientY:205}))}
 send('pointerdown',180)
 const c=new Car(buildSpec(id,{}),track)
 Object.assign(c.asst,MODES.normal.asst);c.reset(30,0,0)
 const cab=new Cabin({},pack,{}),sense=new StreetSense(id),notch=new Notches(),eye=new PerspectiveCamera(48,2.22,.12,9000)
 const kit=kits[id]
 cab.dress({pk:kit,h:kit.h,id,face:{id}})
 const out=[]
 let mark=0,acc=0,ts=0
 for(let i=0;i<=hz*(finish+.83);i++){
  let t=i/hz,dt=1/hz
  let raw=t<start?0:t<swap?1:t<finish?-1:0
  send('pointermove',180+60*raw)
  const inp=input.poll(dt,0)
  const e=notch.step(inp.st);if(e)mark=e.n*e.side
  acc+=dt
  while(acc+1e-10>=DT){
   const J=sense.step(DT,inp,c,1,R,null)
   c.step(DT,{...J,brk:.4,own:0});ts+=DT
   acc-=DT
  }
  const p=seatMotion(c,ts,dt)
  eye.position.set(p.eyeRight,p.breath,-p.eyeForward);eye.rotation.set(-.12,0,p.roll*.2);eye.updateMatrixWorld()
  const smoke=id==='okami'
  const options={car:c,habit:id,eye,posture:p,dt,driveTime:ts,steer:steeringAngle(c),resetHands:!i,a:0,b:0,reach:0,ax:0,ay:0,roam:true,road:smoke?2.3:0,gesture:smoke?2.3:null}
  cab.pose(options)
  const hands=[cab.p.handL,cab.p.handR].map((h,j)=>{
    const u=h.material.uniforms,q=u.wheelAt.value
    const name=id+' '+hz+'Hz at '+t+' '+j
    assert.equal(u.releaseGrip.value,0,'palm lifted '+name)
    assert.ok(Math.abs(Math.hypot(q.x,q.y)-cab.h.RR)<.0001&&Math.abs(q.z)<.0001,'palm lost '+name)
    const arm=j?cab.p.slR:cab.p.slL
    const abc=arm.material.uniforms.pickupArm.value.elements
    const wrist=new Vector3().fromArray(abc)
    const bend=new Vector3(0,0,1).transformDirection(h.matrix).angleTo(new Vector3().fromArray(abc,3).sub(wrist))
    assert.ok(bend<1.15,'bent wrist '+bend+' '+name)
    const theta=Math.atan2(q.y,q.x)
    const {offset}=parkingGrip(cab.st,j?1:-1)
    const base=theta-offset
    if(i){
     const slip=base-out[0].hands[j].base
     assert.ok(Math.abs(Math.sin(slip/2))<1e-4,'hand drift '+slip+' '+name)
     assert.ok(wrist.distanceTo(out.at(-1).hands[j].wrist)*hz<7.6,'jump '+name)
    }
    return {theta,wrist,base}
  })
  assert.ok(hands[0].wrist.distanceTo(hands[1].wrist)>.112)
  assert.ok(Math.abs(options.steer+(p.roadKick||0)-cab.st)<1e-6,'second rack delay')
  if(smoke){
   assert.ok(cab.props.stick.visible)
   const lip=new Vector3(-.024,0,0).applyMatrix4(cab.props.stick.matrix)
   assert.ok(lip.distanceTo(cab.mouth.at)<.0001,'cigarette left the mouth')
  }
  out.push({t,raw,axis:inp.st,mark,front:deg(c.steerA),st:deg(cab.st),hands,body:p.right,eye:p.eyeRight,roll:p.roll})
 }
 return out
}

let frames=0
for(const id of levels)for(const hz of [20,30,60,120]){
 const rows=test(id,hz)
 frames+=rows.length
 const left=rows.findIndex(x=>x.raw<0),section=rows.slice(left)
 const delay=k=>(section.findIndex(x=>x[k]<=0)+1)/hz
 assert.equal(rows[left].mark,-9)
 assert.equal(rows[left].axis,-1)
 assert.ok(rows[left].st<rows[left-1].st,'reversal should begin on the first picture')
 assert.ok(delay('front')>0&&delay('front')<.16)
 assert.ok(delay('st')>0&&delay('st')<.405)
 assert.ok(delay('body')>delay('st')&&delay('body')<=.56)
 assert.ok(delay('eye')>=delay('body')&&delay('eye')<=.62)
 for(const sign of [-1,1]){
  const x=rows.filter(x=>x.raw===sign).at(-1)
  assert.ok(sign*x.st>320&&sign*x.eye>.058&&sign*x.body>.067&&sign*x.roll>.105)
 }
 const end=rows.at(-1)
 assert.ok(Math.abs(end.st)<.01&&Math.abs(end.body)<.0015&&Math.abs(end.eye)<.0015)
}

// As the wheel passes between hands, the contact rolls between two
// pads of the palm. The loaded contact stays on one leather marker,
// even through partial strokes. Check both sets of stroke lengths.
for(const driving of [false,true])for(let i=-6200;i<6200;i++){
 const s=i*LOCK/6200
 const errors=[-1,1].map(j=>{
  const a=parkingGrip(s,j,driving),b=parkingGrip(s+.001,j,driving)
  assert.ok(Math.abs(a.offset)<1.20&&a.release>=0&&a.release<=1)
  assert.ok(Math.abs(b.offset-a.offset)<.00120)
  assert.ok(Math.abs(a.roll)*.19<.028)
  if(a.release>1e-7&&b.release>1e-7)return Infinity
  return Math.abs(b.offset-b.roll-a.offset+a.roll+.001)
 })
 assert.ok(Math.min(...errors)<1e-7)
}
// Live driving, including an irregularly presented drift, always uses
// the rack on *this* picture. Only pressure and wrist roll may lag it.
const cab={st:0,cutHands:true}
for(let i=0;i<720;i++){
 const car={spd:i<20?0:22,beta:.19*Math.sin(i/27),wheelA:.24*Math.sin(i/20)}
 const steer=steeringAngle(car)
 wheelMotion(cab,{car,steer},[.016,.022,.008,.041,.013][i%5],true)
 assert.ok(Math.abs(cab.st-steer)<1e-6)
 cab.cutHands=false
}
console.log(frames+' dressed poses, plus full grip arcs and variable presentation intervals')

// Accelerate through a reversal on a slower display. A duplicate draw
// while paused must not destroy the point where each palm was holding.
{
 const cab={st:0,cutHands:true},car={spd:1,beta:0,wheelA:.021}
 const draw=dt=>wheelMotion(cab,{car,steer:steeringAngle(car)},dt,true)
 draw(1/60);cab.cutHands=false
 assert.ok(cab.shuffling)
 car.wheelA=.052;draw(1/20)
 const prev=cab.column
 draw(0)
 assert.equal(cab.column,prev)
 assert.ok(cab.shuffling)
 car.spd=10;draw(1/20)
 assert.ok(cab.shuffling)
 car.wheelA=-.04;draw(1/20)
 assert.equal(cab.shuffling,false)
 car.spd=2;car.wheelA=.044;draw(1/20)
 assert.equal(cab.shuffling,true)
}

// Half a turn, a correction and either release or countersteer.
// Repeat identical trajectories at different display rates. Pressure
// should only come off when the rear actually breaks away.
let cases=0
for(const id of levels)for(const hz of [20,60,120]){
 const car={sp:buildSpec(id,{}),asst:MODES.normal.asst,brk:0,ax:0,ay:0,r:0,aS:15}
 for(const speed of [54,90,150])for(const side of [-1,1])for(const slide of [false,true])for(const out of [0,-1]){
  Object.assign(car,{spd:speed/3.6,fwd:speed/3.6,steerA:0,wheelA:0,wheelV:0,beta:0,kd:0})
  const cab={st:0,cutHands:true}
  let acc=0,catches=0,glide=0,grip=0
  for(let i=0;i<=hz*2.6;i++){
   const dt=1/hz,t=i*dt,raw=side*(t<.25?0:t<1.36?1:out)
   car.beta=slide&&t>.39&&t<1.58?-.24*side:0
   car.kd=car.beta?.96:0
   acc+=dt
   while(acc+1e-10>=DT){
    car.steerA+=Math.max(-7.5*DT,Math.min(7.5*DT,raw*reach(car)-car.steerA))
    rack(car,DT,raw)
    acc-=DT
   }
   const steer=steeringAngle(car),last=cab.grab||0
   wheelMotion(cab,{car,steer},dt,true)
   cab.cutHands=false
   assert.ok(Math.abs(cab.st-steer)<.000001)
   if(cab.grab>.28&&last<=.28)catches++
   glide=Math.max(glide,cab.glide)
   grip=Math.max(grip,cab.grab)
  }
  assert.equal(catches,+slide,[id,hz,speed,side,slide,out])
  assert.ok(slide?glide>.95&&grip>.82:glide===0&&grip===0)
  assert.ok(cab.grab<.001&&cab.glide<.001)
  cases++
 }
}
console.log(cases+' guided and sliding returns, both directions')
