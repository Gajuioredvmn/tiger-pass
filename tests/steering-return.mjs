// Exercise the actual palm paths, not just column angle or a saved pose.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector3} from '../lib/three.module.min.js'
import {parsePack,fetchBuf} from '../js/pack.js'
import {Cabin} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'

const bytes=await readFile(new URL('../data/cabin.png',import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
const cab=new Cabin({},pack,{})
let cases=0,lifted=0

function check(driver,hz,lock,hold,seconds,reverse){
 const dt=1/hz,onset=.5+hold
 const car={sp:{id:driver},spd:25,brk:0}
 const name=[driver,hz,lock,hold,seconds,reverse].join(' / ')
 let pos,vel,grab=0,catches=0,glide=0,pressure=0,speed=0,acc=0,slope=0
 for(let i=0;i<=hz*(onset+seconds+1.65);i++){
  const t=i*dt,u=Math.max(0,Math.min(1,(t-onset)/seconds))
  const steer=lock*Math.min(1,t*2)*(1-(1+reverse)*u*u*(3-2*u))
  car.beta=t>onset+seconds+.06?0:.26*Math.sign(lock)
  cab.pose({car,habit:car.sp.id,dt,driveTime:t,steer,resetHands:i===0,
   a:0,b:0,reach:0,ax:0,ay:0,posture:seatMotion(car,t,dt)})
  const hands=[cab.p.handL,cab.p.handR]
  const [l,r]=hands.map(h=>new Vector3().setFromMatrixPosition(h.matrix))
  assert.ok(l.distanceTo(r)>.10,'palm clearance '+name)
  assert.ok(hands.some(h=>h.material.uniforms.releaseGrip.value===0),'both hands lifted '+name)

  const next=[cab.p.slL,cab.p.slR].map(h=>
   new Vector3().fromArray(h.material.uniforms.pickupArm.value.elements))
  // Measure the actual angle to the solved forearm while transferring.
  // The old elbow proxy alone missed a sharp bend in the passing hand.
  for(let j=0;j<2;j++)if(hands[j].material.uniforms.releaseGrip.value>.95){
   const arm=j?cab.p.slR:cab.p.slL
   const fore=new Vector3().fromArray(arm.material.uniforms.pickupArm.value.elements,3).sub(next[j])
   const bend=new Vector3(0,0,1).transformDirection(hands[j].matrix).angleTo(fore)
   assert.ok(bend<.80,'wrist folded on release '+name+' '+bend)
   lifted++
  }
  const v=pos&&next.map((p,j)=>p.clone().sub(pos[j]).multiplyScalar(hz))
  if(t>onset&&vel){
   for(let j=0;j<2;j++){
    speed=Math.max(speed,v[j].length())
    acc=Math.max(acc,v[j].distanceTo(vel[j])*hz)
   }
   if(grab<.28&&cab.grab>=.28)catches++
   slope=Math.max(slope,Math.abs(cab.grab-grab)*hz)
   pressure=Math.max(pressure,cab.grab)
   glide=Math.max(glide,cab.glide)
  }
  grab=cab.grab
  pos=next
  vel=v
 }
 assert.equal(catches,1,'repeated or missing catch '+name)
 assert.ok(pressure>.75&&glide>.8&&grab<.01&&cab.glide<.01,'release and settle '+name)
 assert.ok(slope<16,'pressure jump '+name+' '+slope)
 assert.ok(Math.abs(cab.st+lock*reverse)<.001,'column failed to follow '+name)
 const settled=!reverse&&hold>.5&&!(Math.abs(lock)>1.3&&Math.abs(lock)<2.4)/* there the second hand is still on its way */
 if(!reverse)assert.equal(cab.phase,0,'crossed hands remained '+name)
 const full=settled&&Math.abs(lock)>3
 // A settled full lock can slide straight through both palms. In a
 // half turn the crossing wrist has to come back over the supporting one.
 assert.ok(speed<(full?1.5:settled?2.15:3.95),'hand speed '+name+' '+speed)
 assert.ok(acc<(full?22:settled?30:102),'wrist acceleration '+name+' '+acc)
 cases++
}

for(const driver of ['tsubame','shihu','kitsune','mikado','rusa','okami'])for(const hz of [30,60,120])for(const sign of [-1,1]){
 for(const lock of [1.25,1.75,3.76])check(driver,hz,sign*lock,.6,.43,0)
 // Change direction before the first and second transfers can finish.
 for(const lock of [1.29,2.95,3.76])check(driver,hz,sign*lock,.08,.31,1)
}
assert.ok(lifted>90,'no hand-over coverage')
console.log(cases+' returns: full and partial lock, mid-transfer reversal and one continuous catch')
