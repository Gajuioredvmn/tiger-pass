// Drive the six actual Blender grips through a crossing, a hold,
// a full return and an immediate change of direction.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {decodeHands} from '../js/hand-mesh.js'
import {gripProfile} from '../js/grip-clearance.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {buildSpec,CARS} from '../js/cars.js'
import {DT,MODES} from '../js/race.js'
import {seatMotion} from '../js/posture.js'
import {rack,reach,steeringAngle} from '../js/steering.js'
import {Vector3,Quaternion,PerspectiveCamera} from '../lib/three.module.min.js'
const data=name=>readFileSync(new URL('../data/'+name,import.meta.url))
const buf=z=>z.buffer.slice(z.byteOffset,z.byteOffset+z.length)
const read=async name=>parsePack(await fetchBuf('data:image/png;base64,'+data(name+'.png').toString('base64')))
decodeHands(buf(gunzipSync(data('driver-hands.bin'))))
decodeGrips(buf(data('grips77.bin')))
const cab=new Cabin({},await read('cabin'),{})
const eye=new PerspectiveCamera(48,2.22,.12,9000)
const step=x=>{const u=Math.min(1,Math.max(0,x));return u*u*(3-2*u)}
const profiles=new Set(),sizes=new Set()
let frames=0,catches=0,held=0,loaded=0
const seated=new Set()
const peaks=new Map()
function peak(name,n,where){
 assert.ok(Number.isFinite(n),where)
 if(!peaks.has(name)||peaks.get(name).value<n)peaks.set(name,{value:n,where})
}
const hzList=process.argv.includes('--sweep')?[20,24,30,40,48,60,80,90,120]:[30,60]
for(const id of Object.keys(CARS)){
 const pk=await read('cab/'+id)
 cab.dress({pk,h:pk.h,id,face:{id}})
 const road=id==='okami'?2.28:0
 for(const hz of hzList)for(const sign of [-1,1])for(const flip of [false,true]){
  const spd=13
  const car={tr:{kit:{id:'suhua'}},s:3511,spd,fwd:spd,sp:buildSpec(id,{}),
   asst:MODES.normal.asst,wheelA:0,wheelV:0,beta:0,kd:0,aS:16,ax:0,ay:0}
  const dt=1/hz,last={}
  let acc=0,fit,saw=false
  for(let i=0;i<2.3*hz;i++){
   const t=i/hz
   const st=sign*(flip?step((t-.2)/.10)-2*step((t-.85)/.12)+step((t-1.45)/.14):
    step((t-.2)/.12)-step((t-1.32)/.17))
   acc+=dt
   while(acc>=DT-1e-9){
    car.steerA=st*reach(car)
    rack(car,DT,st,true)
    acc-=DT
   }
   const posture=seatMotion(car,t,dt)
   eye.position.set(posture.eyeRight,posture.breath,-posture.eyeForward)
   eye.rotation.set(-.12,0,posture.roll*.2)
   eye.updateMatrixWorld()
   cab.pose({habit:id,dt,car,eye,posture,driveTime:t,steer:steeringAngle(car),
    road,gesture:road||null,resetHands:!i,ax:0,ay:0,a:0,b:0,reach:0,roam:true})
   const q=cab.passHold
   assert.ok(q&&q.fit,id)
   fit??=gripProfile(cab)
   assert.equal(q.fit,fit,'cached dimensions changed in mid-turn')
   profiles.add(fit)
   sizes.add(fit.width)
   assert.equal(cab.st,steeringAngle(car))
   frames++
   for(const hand of q.hands){
    const side=hand.side,k=side>0?'R':'L'
    const mesh=cab.p['hand'+k],u=mesh.material.uniforms
    const j=cab.p['sl'+k].material.uniforms.pickupArm.value.elements
    const wrist=new Vector3().fromArray(j),elbow=new Vector3().fromArray(j,3)
    const shoulder=new Vector3().fromArray(j,6)
    const label=[id,hz,sign,flip,i,k].join(' ')
    const bend=new Vector3(0,0,1).transformDirection(mesh.matrix).angleTo(elbow.clone().sub(wrist))*180/Math.PI
    const spin=new Quaternion().setFromRotationMatrix(mesh.matrix.clone().scale(new Vector3(1,side,1)))
    const error=Math.max(Math.abs(wrist.distanceTo(elbow)-.28),Math.abs(shoulder.distanceTo(elbow)-.32))
    peak('boneError',error,label)
    peak('bend',bend,label)
    if(last[k])peak('spinRate',last[k].angleTo(spin)/dt,label)
    last[k]=spin
    if(hand.lift>0)continue
    peak('seatedBend',bend,label)
    // At steady full lock the upper arm used to line up with the
    // forearm in the driver's view. Verify the elbow, not just the
    // wrist. A turning hand in transit is not a held posture.
    if(hand.over&&hand.phi>1.5&&hand.phi<2.25&&Math.abs(cab.st)>2.68&&
       q.next?.reverse&&Math.abs(car.wheelV)<.4){
     const angle=shoulder.clone().sub(elbow).angleTo(wrist.clone().sub(elbow))*180/Math.PI
     peak('upperElbow',angle,label)
     peak('upperWrist',bend,label)
     assert.ok(angle>90,label+' cramped grip')
     seated.add(id)
     loaded++
    }
    const at=u.wheelAt.value
    peak('pivot',at.w,label)
    if(hand.reverse){
     const out=u.gripOut.value
     assert.ok(out.x*at.x+out.y*at.y<-.14,'inside palm '+label)
     peak('insideBend',bend,label)
     saw=true
     held++
    }
   }
  }
  if(saw)catches++
  assert.ok(fit.width>.065&&fit.width<.100&&fit.cuff>.04&&fit.cuff<.055,id)
  assert.ok(fit.pads.length===4&&fit.pads.every(n=>n>.005&&n<.0135),id)
  assert.ok(fit.rim.bottom<0&&fit.rim.top>0&&fit.rim.front<0,id)
  if(id==='okami')assert.ok(fit.rim.bottom+fit.rim.top<-.01)
  if(!flip)assert.ok(saw,'missed reverse catch '+[id,hz,sign])
 }
}
console.log({frames,catches,held,loaded,profiles:profiles.size,...Object.fromEntries(peaks)})
assert.equal(sizes.size,6)
assert.equal(profiles.size,6)
assert.equal(seated.size,6)
assert.ok(peaks.get('upperElbow').value<117)
assert.ok(peaks.get('upperWrist').value<14)
// Thresholds include the shortest 20 Hz handoff. Keep the original
// .32/.28 metre bones and a relaxed wrist through the actual catch.
assert.ok(peaks.get('boneError').value<1e-7)
assert.ok(peaks.get('pivot').value<1e-6)
assert.ok(peaks.get('seatedBend').value<24)
assert.ok(peaks.get('insideBend').value<14)
assert.ok(peaks.get('bend').value<30)
assert.ok(peaks.get('spinRate').value<29)
