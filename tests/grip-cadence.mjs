// A deliberately abrupt thumb must not produce a flurry of regrips.
// Drive the live rack and the per-character routine at different frame
// intervals. A transfer includes the open fingers and the landing.
import assert from 'node:assert/strict'
import {passGrip} from '../js/pass-grip.js'
import {wheelMotion,steeringAngle,rack} from '../js/steering.js'
import {wheelStyle,rimRoutine} from '../js/rim-style.js'

const step=t=>(t=Math.min(1,Math.max(t,0)),t*t*(3-2*t))
const cases={
 turn:t=> step((t-.2)/.12)-step((t-1.32)/.17),
 counter:t=> step((t-.2)/.10)-2*step((t-.85)/.12)+step((t-1.45)/.14),
 flick:t=> t<.3?0:t<.48?.47:t<.64?-.41:t<.8?.55:t<.98?-.57:0,
 trim:t=> step((t-.12)/.19)*(.65+.055*Math.cos(t*48))*(1-step((t-1.60)/.16)),
 point:t=>.75*step((t-.15)/.32)*(1-step((t-.71)/.29)),
 close:t=>.95*step((t-.14)/.27)*(1-step((t-.45)/.15)),
 s:t=> t<.20?0:t<1.45?Math.sin((t-.20)*Math.PI*3.2)*.91:0,
 brief:t=>t<.2||t>.38?0:.67,
 flip:t=>t<.2||t>1.6?0:t<.95?1:-1,
 pause:t=>t<.2?0:t<.6?.72:t<1.6?.92:0
}

let runs=0,transfers=0,rollovers=0,shortest=1,overlap=1,maxSpeed=0,gap=1
for(const name of Object.keys(wheelStyle))for(const [profile,turn] of Object.entries(cases))
for(const hz of [20,30,60,90,120])for(const v of [13,22,32,46])for(const side of [-1,1]){
 const car={tr:{kit:{id:'suhua'}},s:100,spd:v,fwd:v,aS:16,beta:0,wheelA:0,wheelV:0,
  steerA:0,sp:{id:name,wb:2.52,lock:40},asst:{arc:1,lim:.95}}
 const cab={h:{RR:.179},cutHands:true,st:0,phase:0}
 const dt=1/hz,o={car,habit:name}
 const msg=[name,profile,hz,v,side].join(' ')
 const last={}
 let start=-1,land=-1,passes=0,flips=0,clock=0,style
 for(let i=0;i<4*hz;i++){
  const t=i*dt,prev=cab.st,raw=side*turn(t)
  const input=Math.sign(raw)*Math.pow(Math.abs(raw),1.12)
  clock+=dt
  while(clock>=1/240-1e-9){
   car.steerA=.2*input
   rack(car,1/240,input,true)
   clock-=1/240
  }
  o.steer=steeringAngle(car)
  wheelMotion(cab,o,dt,true)
  cab.phase=0
  style=rimRoutine(cab,o,dt,false)
  const {hands,left,right}=passGrip(cab,o,style,prev,dt,false)
  cab.cutHands=false
  assert.ok(!left.lift||!right.lift,msg)
  gap=Math.min(gap,Math.hypot(left.x-right.x,left.y-right.y,left.z-right.z))
  for(const h of hands){
   const before=last[h.side],air=h.lift>1e-7
   let closing=false
   if(before){
    const delta=Math.hypot(h.x-before.x,h.y-before.y,h.z-before.z)
    maxSpeed=Math.max(maxSpeed,delta/dt)
    if(air&&!before.air){
     overlap=Math.min(overlap,t-land)
     start=t
     passes++
     if(h.scoop){
      // A single overhand-to-underhand turn may follow a deep pull.
      // Only the unloaded hand can turn; its partner is already seated.
      assert.equal(h.side,-cab.passHold.over,msg)
      assert.ok(!cab.passHold.hands[+(h.side<0)].release,msg)
      flips++
     }
    }
    if(!air&&before.air){
     shortest=Math.min(shortest,t-start)
     assert.ok(t-start<=.43,msg)
     if(before.scoop)assert.equal(h.reverse,1,msg)
     else assert.ok(!h.reverse,msg)
     land=t
    }
    if(air){
     closing=before.closing||h.release<before.release-.01
     if(closing)assert.ok(h.release<=before.release+.01,msg)
    }
   }
   if(!air)assert.ok(!h.reverse||h.reverse===1,msg)
   if(h.reverse>0&&h.reverse<1)assert.ok(air&&h.release>0,msg)
   last[h.side]={air,scoop:h.scoop,closing,x:h.x,y:h.y,z:h.z,release:h.release}
  }
 }
 for(const k of ['left','right'])assert.ok(Math.abs(cab.passHold[k].phi-style[k].angle)<.001,msg)
 const max={flip:4,s:4,counter:4,pause:3}[profile]||2
 assert.ok(flips<=1,msg)
 assert.ok(passes-flips<=max,msg)
 if(flips)assert.ok(passes>=3,msg)
 if(profile==='turn'&&v===13)assert.equal(flips,1,msg)
 rollovers+=flips
 if(profile==='turn')assert.ok(passes>0,msg)
 transfers+=passes
 runs++
}
assert.ok(gap>.11&&overlap>.044&&shortest>.21&&maxSpeed<5,[gap,overlap,shortest,maxSpeed])
console.log({runs,transfers,rollovers,gap,shortest,overlap,maxSpeed})
