// A slow walk needs heel contact, a nearly straight support leg, toe-off
// and time on two feet. At running pace that interval becomes flight.
// Measure the drawn joints, not just the input flag or a pose clock.
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {Boarding} from '../js/boarding.js'
import {OnFoot} from '../js/onfoot.js'
import {contactProbe} from './mesh-contact.js'
import {ids,joint,streetView} from './foot-scene.js'

const range=(val,min,max,ex)=>assert.ok(val>=min&&val<=max,ex+' '+val)
const dt=1/60,toDegrees=180/Math.PI
const walks=new Set(),runs=new Set(),sprints=new Set(),bursts=new Set(),allOut=new Set()
// Same radial input as the touch stick. Include the former dead spot
// just below full deflection, where the legs ran faster than at 100%.
const modes=[
 // stick, tempo, knee recovery, flight, double support, travel per step
 [.21,[70,98],[37,55],[0,0],[.12,.33],[.14,.26]],
 [.61,[90,125],[48,69],[0,0],[.125,.32],[.37,.54]],
 [.90,[145,179],[77,102],[.115,.3],[0,.035],[.65,.94]],
 [.945,[165,196],[83,103],[.18,.35],[0,.035],[.88,1.17]],
 [1,[178,209],[93,116],[.27,.45],[0,.035],[1.08,1.49]],
 [2,[201,242],[99,126],[.33,.588],[0,.035],[1.31,1.86]],
 [2.14,[215,262],[99,126],[.5,.65],[0,.035],[1.48,2.03]]
]
for(const id of ids){
 const {view,actor,car}=await streetView(id)
 const measures=[]
 let lastSpeed=0,lastStep=0,lastCadence=0
 for(const [stick,tempo,knee,flight,support,travel] of modes){
  const running=stick>.8
  const swing=[],tucks=[[],[]]
  const cargo=stick===.90&&(id==='tsubame'?'strap':id==='shihu'?'apron':null)
  const held=[]
  let probe
  const pump=[0,0].map(()=>({rear:0,ribs:0,clear:0}))
  let tick=0,two=0,air=0,min=180,max=0,up=0,down=2,count=0
  let lastY,vertical,peak=0
  const contacts=[],strength=[],previous=[]
  const event=(name,p,shoe)=>{
   if(name!=='step'||tick<120)return
   assert.notEqual(contacts.at(-1)?.side,shoe.side,id+' repeated stance')
   contacts.push({tick,side:shoe.side,x:w.pos.x})
   strength.push(shoe.force)
  }
  const w=new OnFoot(view,actor,event,{car,stand:[-4,-6,0]})
  for(;tick<480;tick++){
   w.move(Math.min(1,stick),0,T.MathUtils.clamp((stick-.72)/.25,0,1),+(stick>=2),+(stick>2))
   w.step(dt)
   w.draw({},dt)
   if(tick<120)continue
   count++
   const y=joint(w,0).y
   // A heel hit that pulls the entire torso down and back up in one
   // frame still passes a peak-to-peak height test.
   if(lastY!=null){
    const velocity=(y-lastY)/dt
    if(vertical!=null)peak=Math.max(peak,Math.abs(velocity-vertical)/dt)
    vertical=velocity
   }
   lastY=y
   up=Math.max(up,y);down=Math.min(down,y)
   let contact=0
   for(const hip of [5,11]){
    const h=joint(w,hip),k=joint(w,hip+1),a=joint(w,hip+2)
    const angle=toDegrees*k.clone().sub(h).angleTo(a.clone().sub(k))
    min=Math.min(angle,min);max=Math.max(angle,max)
    const axis=new T.Vector3(1,0,0).transformDirection(w.figure.m[hip+2])
    const step=w.steps[+(hip===11)]
    const low=a.y-step.rest.y-step.footprint(Math.atan2(axis.y,axis.x))
    assert.ok(low>-.004,id+' shoe below ground '+low)
    if(low<.002)contact++
   }
   if(contact===2)two++
   if(!contact)air++
   if(id==='okami'&&stick>2)for(const [i,n] of [8,14].entries()){
    const hips=joint(w,0),elbow=joint(w,n+1).sub(hips),wrist=joint(w,n+2).sub(hips)
    const p=pump[i]
    if(elbow.x<-.10&&elbow.y>.23)p.rear++
    if(wrist.x>.37&&wrist.y>.23)p.ribs++
    if(wrist.x<.08&&Math.abs(wrist.z)>.215)p.clear++
   }
   // Check the occupied arm separately, including the entry and release.
   const act=w.acting.action
   if(cargo&&act?.key===cargo){
    probe??=contactProbe(w)
    const hit=probe()
    assert.ok(!hit,id+' '+cargo+' '+tick+' '+JSON.stringify(hit))
    if(act.weight>.9999){
     const n=cargo==='strap'?8:14
     const upper=joint(w,n+1).sub(joint(w,n))
     held.push(Math.atan2(Math.abs(upper.z),Math.hypot(upper.x,upper.y))*toDegrees)
    }
   }
   // Compare only hands that are free. A driver might be checking a
   // watch or holding a strap in the middle of an ordinary stride.
   if((stick===.61||stick===.90)&&!w.acting.action&&!w.behavior.active)for(const [side,n]of [8,14].entries()){
    const shoulder=joint(w,n),elbow=joint(w,n+1),wrist=joint(w,n+2)
    const upper=elbow.clone().sub(shoulder)
    const bend=upper.angleTo(wrist.clone().sub(elbow))*toDegrees
    if(stick===.61)swing.push([wrist.x-shoulder.x,bend])
    else tucks[side].push([bend,Math.atan2(upper.x,-upper.y)*toDegrees])
   }
   for(const j of [2,4,9,10,15,16]){
    const q=new T.Quaternion().setFromRotationMatrix(w.figure.m[j])
    if(previous[j])range(toDegrees*q.angleTo(previous[j]),0,17,id+' rotation '+j)
    previous[j]=q
   }
  }
  const key=id+' stick '+stick
  if(id==='okami'&&stick>2)for(const p of pump){
   // Read from the rear as well as the side. A short elbow swing
   // hidden entirely by the shirt should not count as a sprint.
   assert.ok(p.rear>count*.13&&p.ribs>count*.14&&p.clear>count*.24,JSON.stringify(p))
  }
  if(cargo){
   assert.ok(held.length>=16,key+' not holding '+cargo)
   range(held.reduce((a,b)=>a+b,0)/held.length,20,cargo==='strap'?33:32,key+' elbow spreading on '+cargo)
  }
  if(stick===.90)for(const arm of tucks){
   assert.ok(arm.length>24,key+' free arm')
   const span=i=>{
    const v=arm.map(row=>row[i]).sort((a,b)=>a-b)
    return [.05,.5,.95].map(q=>v[Math.floor(v.length*q)])
   }
   const [low,typical,high]=span(0),[back,,forward]=span(1)
   // Sample each free arm over the whole stride, ignoring cargo gestures.
   // Allow individual timing, but catch a straight or rigid pendulum arm.
   range(low,60,85,key+' jog elbow release')
   range(typical,80,105,key+' jog elbow carriage')
   range(high,94,125,key+' jog elbow flexion')
   range(back,-75,-46,key+' jog backswing')
   range(forward-back,48,78,key+' jog shoulder arc')
  }
  if(stick===.61){
   range(up-down,.011,.022,key+' relaxed stance')
   assert.ok(swing.length>48,key+' free arms')
   swing.sort((a,b)=>a[0]-b[0])
   const count=Math.floor(swing.length/10)
   const mean=part=>part.reduce((sum,p)=>sum+p[1],0)/part.length
   const back=mean(swing.slice(0,count)),front=mean(swing.slice(-count))
   range(back,8,22,key+' elbow releases behind hip')
   range(front-back,10,28,key+' elbow folds on forward swing')
  }
  assert.ok(contacts.length>=6,key+' steps')
  const period=(contacts.at(-1).tick-contacts[0].tick)*dt/(contacts.length-1)
  const step=(contacts.at(-1).x-contacts[0].x)/(contacts.length-1)
  const speed=step/period,cadence=Math.round(60/period)
  assert.ok(speed>lastSpeed&&step>lastStep&&cadence>lastCadence,key+' progression')
  lastSpeed=speed;lastStep=step;lastCadence=cadence
  const average=strength.reduce((a,b)=>a+b)/strength.length
  range(cadence,...tempo,key+' cadence')
  range(step,...travel,key+' travel')
  range(min,1,stick>=2?22:17,key+' straight')
  range(max,...knee,key+' recovery')
  range(up-down,stick<.25?.002:.011,running?.065:.042,key+' bounce')
  range(peak,0,running?9:5,key+' vertical acceleration')
  range(air/count,...flight,key+' flight')
  range(two/count,...support,key+' two feet')
  range(average,running?.61:stick<.25?.29:.33,running?.94:.621,key+' strength')
  if(stick===.61)walks.add(cadence)
  if(stick===.9)runs.add(cadence)
  if(stick===1)sprints.add(cadence)
  if(stick===2){
   range(speed,w.gait.burst*.975,w.gait.burst*1.01,key+' sustained burst')
   bursts.add(cadence)
  }
  if(stick>2){
   range(speed,w.gait.sprint*.975,w.gait.sprint*1.01,key+' fifth pace')
   allOut.add(cadence)
  }
  measures.push(cadence+' spm, '+step.toFixed(2)+' m, '+peak.toFixed(2)+' m/s²')
  // Interrupt a gesture or a full sprint. Both feet have to return to
  // support before the next idle. No last-frame reset of either wrist.
  const coast=w.pos.clone(),countAtRelease=contacts.length
  let peakBrace=0,untilStop=0,prior=w.velocity.length()
  for(let n=0;n<180;n++,tick++){
   w.move(0,0,0);w.step(dt);w.draw({},dt)
   if(stick>=2){
    const v=w.velocity.length()
    range(prior-v,-.002,.175,key+' deceleration')
    prior=v
    peakBrace=Math.max(peakBrace,w.brace)
    if(v>.15)untilStop+=dt
   }
   for(const j of [9,10,15,16]){
    const q=new T.Quaternion().setFromRotationMatrix(w.figure.m[j])
    range(toDegrees*q.angleTo(previous[j]),0,17,key+' stopping '+j)
    previous[j]=q
   }
  }
  assert.ok(!w.swing&&!w.landing&&w.body.spd<.01,key+' stop')
  if(stick>=2){
   range(peakBrace,.38,1,key+' brakes')
   range(w.brace,0,.01,key+' relaxes')
   if(stick>2){
    range(untilStop,1.74,1.94,key+' sprint runoff')
    range(coast.distanceTo(w.pos)/speed,.88,.98,key+' stride length while braking')
    range(contacts.length-countAtRelease,6,8,key+' shortening steps')
   }else{
    range(untilStop,.92,1.18,key+' rollout')
    range(coast.distanceTo(w.pos),2.26,3.96,key+' stopping distance')
    range(contacts.length-countAtRelease,3,6,key+' check steps')
   }
  }
  w.dispose()
 }
 // Cut across a slope, reverse direction and press into a narrow lane.
 // A locked support heel must not drag the hips down after a collision.
 for(const hz of [20,30,60]){
  const f=new OnFoot(view,actor,()=>{},{car,stand:[-4,-6,0]})
  const delta=1/hz
  f.confine=p=>{p.z=T.MathUtils.clamp(p.z,-6.64,-5.36)}
  f.floor=(x,z)=>.045*Math.sin(1.42*x+.3*z)+.035*Math.cos(1.15*z)
  let previous
  for(const [seconds,x,z,run] of [
   [1.6,.7,.71,1],[1.7,-.71,.70,1],[1.1,-.27,-.91,0],
   [1.3,.74,-.67,1],[.93,-.69,.33,0],[1.1,0,0,0]
  ])for(let i=0;i<seconds*hz;i++){
   f.cy=f.psi
   f.move(x,z,run)
   f.step(delta)
   f.draw({},delta)
   const hip=joint(f,0)
   const h=hip.y-f.floor(hip.x,hip.z)
   const tag=id+' @'+hz+' '+f.age.toFixed(2)
   if(previous!=null)range(Math.abs(h-previous)/delta,0,1.1,tag+' vertical speed')
   previous=h
   range(joint(f,7).distanceTo(joint(f,13)),.139,1.6,tag+' ankles')
   range(joint(f,6).distanceTo(joint(f,12)),.12,1.1,tag+' knees')
   const toe=n=>actor.joints[n][0].clone().add(new T.Vector3(.132,-.03,0)).applyMatrix4(f.figure.m[n])
   range(toe(7).distanceTo(toe(13)),.11,1.8,tag+' toes')
  }
  f.dispose()
 }
 // Turn 48 degrees at a sprint. When the rear toe leaves the slope
 // it must not stop the body or yank the recovering ankle forward.
 {
  const f=new Boarding(view,actor)
  f.pos.set(-3.26,0,-4)
  for(const h of f.steps)h.p.copy(h.rest).add(f.pos)
  f.floor=(x,z)=>.05*(.65*Math.sin(1.5*x+.6*z)+.54*Math.cos(.2*x+1.7*z))
  f.confine=f.keep=()=>{}
  f.clearance=()=>9
  const ankles=[]
  for(let i=0;i<130;i++){
   const angle=i<104?-.2842:-1.1287
   const p=f.pos.clone()
   f.move(Math.cos(angle),Math.sin(angle),1,1,1)
   f.step(dt)
   f.pose()
   const next=[joint(f,7),joint(f,13)]
   if(i>104){
    const tag=id+' sprint turn '+i
    range(p.distanceTo(f.pos)/(dt*f.velocity.length()),.76,1.04,tag+' travel')
    for(let j=0;j<2;j++){
     const kick=next[j].clone().add(ankles[0][j]).addScaledVector(ankles[1][j],-2).length()
     range(kick,0,.127,tag+' ankle '+j)
    }
   }
   ankles.push(next)
   if(ankles.length>2)ankles.shift()
  }
  f.dispose()
 }
 // Sprint to the bumper, to a door and diagonally to a corner.
 // The last step has to slow before the pelvis hits the chassis.
 // Leave time for a natural idle gesture next to the parked car.
 for(const start of [[-10.8,.005,0],[10.47,0,Math.PI],[0,-9.11,-Math.PI/2],[-9.06,-6.6,-.69]]){
  const f=new OnFoot(view,actor,()=>{},{car,stand:start})
  const {x1,w}=f.hull
  const clearance=p=>Math.max(Math.abs(p.x)-x1,Math.abs(p.z)-w)
  const key=id+' approach '+start
  let fast=0,near=0,previous
  for(let i=0;i<240;i++){
   const stick=i<111?1:0
   f.cy=f.psi
   f.move(Math.cos(start[2])*stick,-Math.sin(start[2])*stick,stick)
   f.step(1/30)
   f.draw({},1/30)
   const speed=f.velocity.length()
   fast=Math.max(fast,speed)
   if(clearance(f.pos)<.625)near=Math.max(near,speed)
   const hip=joint(f,0)
   if(previous)range(Math.abs(hip.y-previous.y),0,.025,key+' braking')
   previous=hip
   for(const n of [7,13]){
    const toe=actor.joints[n][0].clone().add(new T.Vector3(.17,-.04,0)).applyMatrix4(f.figure.m[n])
    range(clearance(toe),.015,15,key+' toe')
    range(clearance(joint(f,n+3)),.019,15,key+' wrist')
   }
  }
  range(fast,.94*f.gait.speed,1.01*f.gait.speed,key+' reaches personal pace')
  range(near,.02,fast*.77,key+' shortens stride')
  range(clearance(f.pos),.27,.68,key+' stops beside car')
  f.dispose()
 }
 // Sprint past the back corner on the driver's side. The hips
 // clear the body before the inside boot swings closest to the tyre.
 {
  const f=new OnFoot(view,actor,()=>{},{car,stand:[-10.8,-1.293,0]})
  const {x0,x1,w}=f.hull
  const {position,bones}=actor.body.attributes,shoe=[]
  for(let k=0;k<position.count;k++){
   const n=bones.getX(k)
   if(n===7||n===13)shoe.push([n,new T.Vector3().fromBufferAttribute(position,k).multiplyScalar(1/16000)])
  }
  const pt=new T.Vector3()
  let minimum=Infinity
  for(let i=0;i<300;i++){
   f.cy=f.psi
   f.move(1,0,1,1,1)
   f.step(dt)
   f.draw({},dt)
   if(f.pos.x<x0-1||f.pos.x>x1+1)continue
   for(const [n,p] of shoe){
    pt.copy(p).applyMatrix4(f.figure.m[n])
    minimum=Math.min(minimum,Math.max(x0-pt.x,pt.x-x1,Math.abs(pt.z)-w))
   }
  }
  range(minimum,.005,.6,id+' shoe through rear corner')
  f.dispose()
 }
 console.log(id,measures.join(' / '))
}
for(const band of [walks,runs,sprints,bursts,allOut])assert.ok(band.size>=4,'distinct tempos')
