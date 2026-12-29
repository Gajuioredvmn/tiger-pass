// Coordinates in the wheel's rotating frame must remain constant while
// gripping. Sample by degrees, including through the atan2 seam, and
// interrupt a transfer at different speeds on both dry and sliding rims.
import assert from 'node:assert/strict'
import {passGrip} from '../js/pass-grip.js'
import {wheelStyle} from '../js/rim-style.js'
import {LOCK} from '../js/steering.js'

const rad=Math.PI/180,limit=Math.floor(LOCK/rad)
let frames=0,transfers=0,shortest=Infinity
const mark=h=>Math.atan2(h.y,h.x)
const sideName=side=>side<0?'left':'right'
function test(name,side,high,dt=1/60){
 const w=wheelStyle[name]
 const style={left:{angle:w[high]},right:{angle:w[high+1]}}
 const cab={st:0,stVelocity:0,h:{RR:.179},column:{pose:{loose:false}},onRack:true,glide:0,grab:0}
 const car={spd:25,s:50,tr:{kit:{id:'suhua'}}}
 const run={car}
 let last
 function step(theta,degree=false,slide=false){
  const prev=cab.st,delta=theta-prev
  cab.st=theta
  cab.stVelocity=delta/dt
  cab.column.pose.loose=slide
  const grip=passGrip(cab,run,style,prev,dt,false)
  assert.ok(grip)
  const {left,right}=grip
  const gap=Math.hypot(left.x-right.x,left.y-right.y,left.z-right.z)
  shortest=Math.min(shortest,gap)
  assert.ok(gap>.10,'both hands converged '+[name,theta,gap])
  assert.ok(!left.lift||!right.lift,'neither palm on rim')
  if(grip.moving&&!last?.airborne)transfers++
  let fixed=false
  const next={airborne:!!grip.moving}
  for(const h of grip.hands){
   const key=sideName(h.side)
   const free=h.lift>0||h.release>0
   next[key]={free,angle:mark(h)}
   if(!free)assert.ok(Math.abs(Math.hypot(h.x,h.y)-cab.h.RR)<1e-7&&Math.abs(h.z)<1e-7)
   if(!last)continue
   const slip=Math.abs(2*Math.sin((mark(h)-last[key].angle+delta)*.5))
   fixed||=slip<1e-7
   if(!last[key].free&&!free&&!h.feed)assert.ok(slip<1e-7,'gripped marker slipped '+[name,theta,delta,key,slip])
  }
  if(last&&degree)assert.ok(fixed,'no fixed grip at '+[name,theta/rad,side,high])
  last=next
  frames++
  return grip
 }
 // Keep a single constant-speed sweep going through a change of direction.
 if(dt===1/60){
  for(let i=0;i<=limit;i++)step(side*i*rad,true)
  for(let i=limit;i>=-limit;i--)step(side*i*rad,true)
  for(let i=-limit;i<=0;i++)step(side*i*rad,true)
 }
 function hold(seconds,theta){
  let g
  for(let i=0;i<Math.ceil(seconds/dt);i++)g=step(theta)
  assert.ok(!g.stage&&!g.moving,'hand left in mid-air')
  return g
 }
 for(const stop of [1.38,2.04,3.12,4.75,LOCK]){
  const go=(to,slide=false)=>{
   const from=cab.st,n=Math.ceil(Math.abs(to-from)/(17.4*dt))
   for(let i=1;i<=n;i++)step(from+(to-from)*i/n,false,slide)
  }
  go(side*stop)
  hold(.95,side*stop)
  go(-side*stop,true)
  go(side*stop*.68)
  go(0)
  const final=hold(2,0)
  for(const h of final.hands)
   assert.ok(Math.abs(h.phi-style[sideName(h.side)].angle)<.0001,'wrong grip at rest '+[name,stop,side,h.phi])
 }
 // The ordinary city pose must not take over mid-pass.
 step(.16)
 step(.48)
 step(.76)
 car.tr.kit={city:true,id:'tp'}
 assert.ok(step(1.22))
 step(.1)
 for(let i=0;i<110;i++){
  const prev=cab.st
  cab.st=cab.stVelocity=0
  passGrip(cab,run,style,prev,dt,false)
 }
 assert.equal(cab.passHold,null)
 car.tr.kit={open:true,manners:[[85,110,0]]}
 assert.equal(passGrip(cab,run,style,0,dt,false),null)
 car.tr.up=true
 car.tr.mir=s=>150-s
 assert.ok(passGrip(cab,run,style,0,dt,false))
 assert.equal(passGrip(cab,{car,boarding:{}},style,0,dt,false),null)
 assert.equal(passGrip(cab,run,style,0,dt,true),null)
}
for(const name of Object.keys(wheelStyle))for(const side of [-1,1])for(const high of [0,2])
 for(const hz of [20,30,60,90,120])test(name,side,high,1/hz)
assert.ok(transfers>600)
console.log(frames+' grip samples, '+transfers+' handovers. Minimum palm separation '+(1000*shortest).toFixed(1)+' mm')
