import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {Vector3,PerspectiveCamera} from '../lib/three.module.min.js'
import {parsePack,fetchBuf} from '../js/pack.js'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'
import {dialTime} from '../js/watch.js'
import {decodeHead,expression,DriverReflection} from '../js/mirror-driver.js'

const data=file=>readFile(new URL('../data/'+file,import.meta.url))
for(const habit of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
 const b=gunzipSync(await data('mirror/'+habit+'.bin'))
 const bytes=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
 const mesh=decodeHead(habit,bytes),n=mesh.attributes.position.count
 assert.throws(()=>decodeHead('wrong',bytes),/mismatch/)
 assert.ok(n>14000&&mesh.index.count%3===0)
 assert.ok(mesh.index.array.every(x=>x<n))
 for(const attr of Object.values(mesh.attributes))assert.equal(attr.count,n)
 for(const channel of ['lids','jaw','motion'])assert.ok(mesh.attributes[channel].array.some(x=>x))
 const o={habit,driveTime:4,car:{}}
 const atRest=expression(o)
 const turn=expression({...o,steer:1,posture:{roll:.04,brace:.8}})
 const impact=expression({...o,posture:{shock:.85}})
 assert.ok(turn.brow<atRest.brow&&turn.gaze>atRest.gaze&&turn.roll<0)
 assert.ok(impact.jaw>atRest.jaw&&impact.brow>atRest.brow)
 assert.deepEqual(expression(o),atRest)
 if(habit==='rusa')assert.ok(expression({...o,car:{chewTime:.2}}).jaw>.2)
 if(habit==='okami')assert.ok(expression({...o,car:{exhaleTime:.5}}).jaw>.4)
}
const clock=t=>{const v=new Vector3();dialTime(t,'day',v);return v}
const start=clock(0),elapsed=start.clone().sub(clock(15))
assert.ok(elapsed.distanceTo(new Vector3(Math.PI/1440,Math.PI/120,Math.PI/2))<1e-8)
assert.deepEqual(clock(0),start)

const pack=parsePack(await fetchBuf('data:image/png;base64,'+(await data('cabin.png')).toString('base64')))
const dt=1/60
for(const lock of [3.76,-3.76,1.85,-1.85]){
 const cab=new Cabin({},pack,{}),car={sp:{id:'mikado'},spd:25,brk:0}
 let prev,peak=0,chain=0,grab=0,lag=0
 for(let i=-66;i<=62;i++){
  const u=Math.max(0,Math.min(1,i/26)),steer=lock*Math.min(1,(i+66)/30)*(1-u*u*(3-2*u))
  const t=i*dt+4
  car.beta=i>32?0:.32*Math.sign(lock)
  cab.pose({car,habit:'mikado',dt,driveTime:t,steer,a:0,b:0,reach:0,ax:0,ay:0,posture:seatMotion(car,t,dt)})
  const wrist=['slL','slR'].map(id=>{
   const arm=cab.p[id].material.uniforms.pickupArm.value.elements
   const [w,e,s]=[0,3,6].map(j=>new Vector3().fromArray(arm,j))
   assert.ok(Math.abs(w.distanceTo(e)-.28)<1e-5&&Math.abs(e.distanceTo(s)-.32)<1e-5)
   return w
  })
  if(i>=0){
   peak=Math.max(peak,...wrist.map((p,j)=>p.distanceTo(prev[j])/dt))
   chain=Math.max(chain,Math.abs(cab.watch.material.uniforms.uChain.value))
   grab=Math.max(grab,cab.grab)
   const f=cab.p.handL.material.uniforms.fingers.value
   if(cab.grab>.25)lag=Math.max(lag,f.x-f.w)
  }
  prev=wrist
 }
 // Reversing mid-crossover still requires the crossing arm to return.
 // At full lock the rim can coast under both hands without a wrist snap.
 assert.ok(peak<(Math.abs(lock)>3?1.1:3.8),'wrist speed '+lock+' '+peak)
 assert.ok(chain>0&&chain<=.0011&&grab>.3)
 if(Math.abs(lock)>3)assert.ok(lag>.04&&cab.glide<.01,'staggered grip '+lag)
}
const cab=new Cabin({},pack,{}),car={sp:{id:'rusa'},spd:24,beta:0,brk:0}
for(let i=0;i<60;i++)cab.pose({car,habit:'rusa',dt,driveTime:i*dt,steer:.06,reach:0,ax:0,ay:0})
assert.ok(cab.oneHand>.9)
car.brk=1
for(let i=60;i<70;i++)cab.pose({car,habit:'rusa',dt,driveTime:i*dt,steer:.06,reach:0,ax:0,ay:0})
assert.ok(cab.oneHand<.05)
console.log('Six mirror rigs, expression timing, wrist continuity, catch, watch and grip habits OK')

// The mirror must use the same seat solution and action phase as the
// steering hands. Resetting or seeking shouldn't carry over the last face.
for(const habit of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
 const car={sp:{id:habit},spd:32,ax:0,ay:0,beta:0,rol:0,pit:0}
 const frame={car,habit,driveTime:1.5,steer:0}
 const idle=expression(frame)
 const step=(i,ay,ax)=>{
  Object.assign(car,{ax,ay,rol:-.004*ay,pit:-.003*ax})
  const posture=seatMotion(car,i/60,1/60)
  return expression({...frame,posture})
 }
 let brake,turn,home
 for(let i=0;i<40;i++)brake=step(i,0,-9)
 assert.ok(brake.nod>idle.nod+.03&&brake.scale>idle.scale+.025)
 for(let i=40;i<80;i++)turn=step(i,10,0)
 assert.ok(turn.x<idle.x-.009&&turn.roll>idle.roll+.02)
 const reversal=step(80,-10,0)
 assert.ok(reversal.x<idle.x,'head should follow the shoulders through reversal')
 for(let i=81;i<120;i++)turn=step(i,-10,0)
 assert.ok(turn.x>idle.x+.009&&turn.roll<idle.roll-.02)
 for(let i=120;i<220;i++)home=step(i,0,0)
 assert.ok(Math.abs(home.x-idle.x)<.0001&&Math.abs(home.roll-idle.roll)<.0001)
 assert.ok(expression(frame,{phase:-1}).yaw<idle.yaw)
 assert.ok(expression(frame,{phase:1}).yaw>idle.yaw)
 assert.ok(expression(frame,{reach:1}).down>0)
 assert.ok(expression(frame,{lean:1}).x<idle.x)
 assert.deepEqual(expression(frame),idle)
}
const betel={habit:'rusa',car:{},driveTime:3}
const calm=expression(betel)
for(const chewTime of [.19,1,12,60]){
 const chewing=expression({...betel,car:{chewTime}})
 assert.ok(Math.abs(chewing.y-calm.y)<.002,'chewing must not accumulate head travel')
}
assert.ok(expression(betel,{cupLift:1}).jaw>calm.jaw+.3)
assert.ok(expression(betel,{pickup:1}).down>.9)
for(const activity of ['meal','drink']){
 const pose={habit:'shihu',car:{},driveTime:2,activity,actTime:1.3}
 assert.ok(expression(pose,{toLips:1}).jaw>expression(pose,{toLips:0}).jaw+.3)
}
console.log('Six mirrors follow seat load, reversals, reaches, cup and bounded chewing')

// A replay seek can go straight from a full spoon to a straw, a
// cancelled sip, or the next driver's face, in any order.
{
 const grips=await data('grips77.bin')
 decodeGrips(grips.buffer.slice(grips.byteOffset,grips.byteOffset+grips.length))
 const id='shihu',pk=parsePack(await fetchBuf('data:image/png;base64,'+(await data('cab/shihu.png')).toString('base64')))
 const c=new Cabin({},pack,{}),d=new DriverReflection()
 c.dress({pk,h:pk.h,id})
 const frame=(activity,actTime,actExit=0)=>{
  const o={habit:id,car:{sp:{id},spd:25,brk:0},steer:0,dt,driveTime:5+actTime,resetHands:true,
   ax:0,ay:0,a:0,b:0,reach:0,activity,actTime,actExit}
  c.pose(o)
  d.meal(c,o,expression(o,c))
 }
 frame('meal',1.25)
 assert.ok(d.utensil.visible&&d.rice.visible&&!d.cup.visible)
 assert.equal(d.tool.geometry,c.snacks.spoon.geometry)
 assert.equal(d.rice.geometry,c.snacks.food.geometry)
 frame('meal',1.37)
 assert.ok(d.utensil.visible&&!d.rice.visible)
 frame('drink',1.3)
 assert.ok(d.utensil.visible&&!d.rice.visible&&d.cup.visible)
 assert.equal(d.tool.geometry,c.beverage.top.geometry)
 assert.equal(d.cup.geometry,c.beverage.mesh.geometry)
 assert.ok(c.beverage.lip.clone().add(d.tool.position).length()<1e-6)
 frame('drink',1.3,.8)
 assert.equal(d.utensil.visible,false)
 frame('meal',1.27)
 assert.equal(d.rice.visible,true)
 d.meal(c,{habit:'okami'}, {})
 assert.equal(d.utensil.visible,false)
 frame('',0)
 assert.equal(d.utensil.visible,false)
}
// Compare the visible reach through a 20:9 driver's eye. Fixed bone
// lengths alone don't prevent the elbows flaring out across the dash.
for(const [turn,kph,fov,lo,hi] of [
 [0,173,69,200,260],[0,173,69.5,32,344],[-.35,106,63,270,330],
 [1.31,119,64,370,465],[2.2,112,63.7,250,470]
])for(const side of [-1,1]){
 const cam=new PerspectiveCamera(fov,2048/922,.12,9000)
 cam.position.set(.02,.05,.093);cam.lookAt(.075,-.055,-.907);cam.updateMatrixWorld()
 const spans=[]
 for(const id of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
  const c=new Cabin({},pack,{}),steer=side*turn
  const car={sp:{id},spd:kph/4.32,steerA:steer/12.75,ax:0,ay:steer*2.8,beta:0,r:0,brk:0}
  for(let i=0;i<60;i++){
   const t=i/60
   // Keep the original neutral-grip reference. Then measure each
   // driver's own cruise hold and the shared high-load positions.
   const habit=turn===0&&fov===69?'me':id
   c.pose({car,habit,steer,ax:0,ay:car.ay,a:0,b:0,reach:0,dt,driveTime:t,posture:seatMotion(car,t,dt)})
  }
  const joints=c.p[side===1?'slR':'slL'].material.uniforms.pickupArm.value.elements
  const [w,e,s]=[0,3,6].map(j=>new Vector3().fromArray(joints,j))
  assert.ok(Math.abs(w.distanceTo(e)-.28)<1e-5&&Math.abs(e.distanceTo(s)-.32)<1e-5)
  w.project(cam);e.project(cam)
  // Straight ahead the right arm hangs like the left one, elbow well below
  // the hand and not carried out to the side, and the gear lever shows to
  // the right of the sleeve. Measured from where his eyes really are.
  if(side===1&&Math.abs(turn)<.5){
   const [W,E,S]=[0,3,6].map(j=>new Vector3().fromArray(joints,j)),eye=new Vector3(0,.05,.29)
   assert.ok(W.y-E.y>.07&&E.y<S.y-.08,`a raised elbow ${id} ${turn} ${[W.y,E.y,S.y].map(v=>v.toFixed(2))}`)
   const [Wl,El]=[0,3].map(j=>new Vector3().fromArray(c.p.slL.material.uniforms.pickupArm.value.elements,j))
   assert.ok(E.x-S.x<.085&&E.x-W.x<.055,`elbowing his passenger ${id} ${turn} ${(E.x-W.x).toFixed(3)}`)
   assert.ok(E.x>W.x,`the elbow is tucked in under the wheel ${id} ${turn} ${(E.x-W.x).toFixed(3)}`)
   // the two arms are each other's mirror image, neither one propped up
   if(!turn)assert.ok(Math.abs(E.x+El.x)<.03&&W.y<-.17&&Wl.y<-.17,`uneven arms ${id} ${[W.y,Wl.y,E.x,El.x].map(v=>v.toFixed(3))}`)
   const m=c.p.lever.matrixWorld.elements,knob=c.knob.clone().applyMatrix4(c.p.lever.matrixWorld).sub(eye)
   const look=p=>[p.x/-p.z,p.y/-p.z],K=look(knob)
   // the sleeve in small steps: how far is the knob from its edge, in degrees
   let clear=9
   for(let k=0;k<=1;k+=.05){const p=W.clone().lerp(E,k).sub(eye),q=look(p);clear=Math.min(clear,Math.hypot(K[0]-q[0],K[1]-q[1])-.043/-p.z-.022/-knob.z)}
   clear*=180/Math.PI
   if(process.env.SHOW)console.log(id,turn,fov,'knob clear of the sleeve by',clear.toFixed(1),'deg')
   assert.ok(clear>-1.2,`the arm lies over the gear lever ${id} ${turn} ${clear.toFixed(2)}`)
   continue
  }
  const span=Math.hypot((w.x-e.x)*1024,(w.y-e.y)*461)*Math.min(1,(1+w.y)/(w.y-e.y))
  assert.ok(span>lo&&span<hi,'visible wrist to elbow '+[id,steer,span])
  spans.push(span)
 }
 if(!spans.length)continue
 if(turn===0&&fov===69.5){
  const [ming,fen,snow,lu,tree,chen]=spans
  // six habits, all of them low: the old tea farmer lowest, the stallholder highest
  assert.ok(chen<101&&fen>240&&fen<290,'low and high hold '+spans)
  assert.ok(snow>165&&snow<ming&&ming<tree+1&&tree<fen&&lu<fen,'habits run together '+spans)
 }else assert.ok(Math.max(...spans)-Math.min(...spans)<12,'reach varies by driver '+spans)
}
console.log('Reflected utensils, interruptions and matched crossover reach passed')

// In a snap reversal the wheel can already be turning the other way
// with both arms still crossed. Follow the solved forearm axes, not
// the straight mesh frames, and allow for the jacket flaring above the cuff.
for(const fps of [30,60,120]){
 const id='rusa',c=new Cabin({},pack,{}),dt=1/fps
 const car={sp:{id},spd:112/4.32,ax:0,beta:0,brk:0}
 const sections=h=>{
  const m=h.material.uniforms.pickupArm.value.elements
  const w=new Vector3().fromArray(m),e=new Vector3().fromArray(m,3)
  return Array.from({length:15},(_,i)=>w.clone().lerp(e,i/14))
 }
 let checks=0
 for(let i=0;i<3*fps;i++){
  const t=i*dt,steer=t<1?3.8*Math.min(1,t*1.8):t<2?-3.8:3.8
  Object.assign(car,{steerA:steer/12.75,ay:steer*2.8,r:steer*.12})
  c.pose({car,habit:id,steer,ax:0,ay:car.ay,a:0,b:0,reach:0,dt,driveTime:t,posture:seatMotion(car,t,dt)})
  if(i<fps||Math.abs(c.phase)<.3||Math.abs(c.phase)>1.8)continue
  const left=sections(c.p.slL),right=sections(c.p.slR)
  const radius=i=>Math.min(.054,.032+.003*i)
  for(const [a,l] of left.entries())for(const [b,r] of right.entries())
   assert.ok(l.distanceTo(r)>radius(a)+radius(b),'crossed sleeves '+[fps,i,a,b])
  checks++
 }
 assert.ok(checks>0)
}
