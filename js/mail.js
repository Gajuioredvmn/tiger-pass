// A-Ming's newspaper satchel. The parcel and the worn version share
// the exact same paper, strap and jacket-space vertices.
import {topOf} from './wardrobe.js'
import * as T from '../lib/three.module.min.js'
import {parcelMesh,dropParcel} from './driver-model.js'
import {DriverDoor,onDoor} from './car-door.js'

const V=(...a)=>new T.Vector3(...a)
const Q=(yaw=0,dip=0,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(roll,yaw,-dip,'YZX'))
const M=()=>new T.Matrix4()
const ease=(a,b,t)=>{const k=Math.max(0,Math.min(1,(t-a)/(b-a)));return k*k*(3-2*k)}
const hold=(t,a,b,c,d)=>ease(a,b,t)*ease(d,c,t)
const duration=7.68
const center=V(.031,.804,.205)
const seat=M().makeRotationZ(-.088).setPosition(-.244,.534,.37)

export class Mail{
 constructor(w){
  this.w=w
  this.driver=w.start
  this.side=V(-.69,0,1.239)
  this.playing=this.pending=false
  this.place(!!w.o.car.mailStowed||topOf(w.car.id)>0)
 }
 place(stowed){
  const w=this.w
  this.stowed=w.behavior.noMail=stowed
  w.figure.U.mailAway.value=+stowed
  w.rim[1].room=w.style.room+(stowed?0:.060)
  if(stowed){
   const bag=this.bag()
   bag.material.uniforms.pouch.value.set(0,1)
   bag.matrix.copy(seat)
   bag.matrixWorldNeedsUpdate=bag.visible=true
  }else dropParcel(w.car)
 }
 bag(){
  const {car,figure,view}=this.w
  if(!car.mailBag){
   const bag=car.mailBag=parcelMesh(figure.actor.base||figure.actor,view.sh)
   bag.layers.enable(1)
   car.body.add(bag)
  }
  return car.mailBag
 }
 get available(){
  const w=this.w
  return !w.done&&!w.enter&&!w.auto&&!w.eve&&!w.inspecting&&w.far<5.5&&!topOf(w.car.id)
 }
 get edge(){return this.time<.303||this.time>duration-.303}
 get carrying(){return this.playing&&this.time>duration-.46?this.stowed:!this.stowed}
 // The passenger door swings out over a metre. Sample its swept edge
 // and the spot where both feet plant before committing to the shot.
 clear(){
  const w=this.w
  for(const z of [1.10,1.39,1.70]){
   for(const x of [-.68,-.34,0,.37]){
    if(z>1.55&&x<-.35)continue
    const p=w.world(x,z,{})
    if(w.land.sd(p.x,p.z)<.212||Math.abs(w.high(p.x,p.z)-p.y)>.28)return false
   }
  }
  for(const b of w.o.traffic?.()?.L||[]){
   if(b.gone)continue
   const c=Math.cos(b.psi),s=Math.sin(b.psi)
   const p=w.world(-.15,1.32,{})
   const x=(p.x-b.x)*c+(p.z-b.z)*s,z=(p.z-b.z)*c-(p.x-b.x)*s
   if(x>-.86-b.sp.L/2&&x<.86+b.sp.L/2+Math.max(0,b.spd||0)*.7&&Math.abs(z)<b.sp.W/2+.72)return false
  }
  return true
 }
 request(){
  if(!this.available)return false
  const w=this.w
  if(!this.clear()){w.event('mailBlocked');return false}
  this.pending=true
  this.since=w.age
  w.start=this.side
  w.use()
  return true
 }
 cancel(blocked=false){
  if(!this.pending)return
  const w=this.w
  this.pending=w.auto=false
  w.start=this.driver
  if(blocked)w.event('mailBlocked')
 }
 begin(){
  const w=this.w
  w.enter=false
  if(!this.clear()||w.people.blocked)return this.cancel(true)
  this.pending=false
  this.playing=w.auto=true
  w.settle()
  this.time=0
  this.door=new DriverDoor(w.car,true)
  this.bag().visible=this.stowed
 }
 finish(){
  if(!this.playing)return
  const w=this.w
  this.playing=w.auto=false
  this.close()
  w.start=this.driver
  this.place(w.o.car.mailStowed=!this.stowed)
  w.waitReleased=true
  w.behavior.afterExit()
  w.event(this.stowed?'mailIn':'mailOut')
 }
 step(dt){
  const w=this.w,last=this.time,t=this.time+=dt
  if(t>=duration)return this.finish()
  if(t>duration-.46)w.rim[1].room=w.style.room+(this.carrying?.06:0)
  const d=this.door.spec
  if(last<.38&&t>=.38)w.sound('latch',d.handle)
  if(last<7.26&&t>=7.26)w.sound('close',d.handle)
  const a=this.stowed?3.16:2.19,b=this.stowed?5.49:4.52
  if(last<a&&t>=a||last<b&&t>=b){
   const at=this.stowed===(t<b)?V(-.244,.62,.37):V(-.28,1.08,1.02)
   w.sound('parcel',at)
  }
  if(last<1.71&&t>=1.71||last<6.4&&t>=6.4)w.sound('step',V(-.28,.06,1.23),1,.31,0)
  if(last<2.03&&t>=2.03||last<5.96&&t>=5.96)w.sound('step',V(-.54,.06,1.09),-1,.25,0)
 }
 close(){
  this.trim?.dispose()
  this.trim=null
  this.door.dispose()
  this.door=null
 }
 dispose(back){
  if(this.playing)this.close()
  if(back)this.place(this.stowed)
  else dropParcel(this.w.car)
 }
 camera(cam){
  if(!this.playing)return
  const w=this.w,t=this.time,k=hold(t,0,1.41,6.16,duration)
  // Follow the shoulder just far enough to keep the strap and the
  // other hand in view as he pulls the loop over his head.
  const roll=hold(this.stowed?duration-t:t,1.02,2.47,3.14,4.55)
  const p=V(-2.21-.61*roll,1.53,2.56-.62*roll),q=V(-.19-.16*roll,.914+.112*roll,.966+.142*roll)
  // Keep the camera this side of railings and walls.
  for(let n=0;n<10;n++){
   const a=w.world(p.x,p.z,{})
   if(w.land.sd(a.x,a.z)>.21)break
   p.lerp(V(-1.43,1.94,1.33),.26)
  }
  cam.p.lerp(p.applyMatrix4(w.space),k)
  cam.q.lerp(q.applyMatrix4(w.space),k)
  cam.fov+=(46-cam.fov)*k
 }
 pose(){
  const w=this.w,f=w.figure,j=f.actor.joints,U=f.U
  const t=this.time,r=Math.min(t,duration-t),u=this.stowed?duration-t:t
  const stage=ease(1.02,2.04,r),bend=hold(u,3.29,4.13,4.81,5.64)
  const lean=hold(u,3.924,4.43,4.62,5.039)
  const duck=hold(u,3.33,3.781,3.912,4.265)+hold(u,4.699,5.022,5.19,5.573)
  const pull=hold(r,.015,.43,.85,1.44),raise=hold(u,1.11,2.07,2.89,3.86)
  const turn=1.38*stage+1.145*raise
  const angle=1.086*ease(.435,1.465,r)
  this.door.set(angle)
  // First turn the outside foot, then follow with the pelvis. The
  // chest folds under the header before the head crosses the glass.
  const hips=Q(turn-.538*raise,.081*pull+.51*bend)
  const look=hold(u,1.75,2.52,3.11,3.79)
  const chest=Q(turn+.15*pull-.079*look,.236*pull+.054*stage+1.28*bend)
  const head=Q(turn+.39*pull-.111*look,.306*pull+.224*stage+.907*bend+.149*raise)
  const footL=ease(1.54,2.03,r),footR=ease(1.19,1.71,r)
  const base=w.floor(w.pos.x,w.pos.z)
  const hip=w.pos.clone().add(V(.087*pull+.279*stage+.09*bend,
   base-.014-.098*pull-.012*stage-.202*bend-.039*duck,
   .067*pull-.016*stage+.113*bend-.278*lean+.031*raise+.125*duck))
  // Sample the actual standing pose at both ends. Hands are then
  // solved from those positions, never cross-faded as two meshes.
  const edge=this.edge?ease(.302,0,r):0
  const arms=edge?[8,14].map(a=>{
   const point=i=>j[i][0].clone().applyMatrix4(f.m[i])
   return {end:point(a+2),pole:point(a+1).sub(point(a)).normalize(),
    q:Q().setFromRotationMatrix(f.m[a+2]),curl:U.handBend.value.getComponent(+(a===14))}
  }):null
  if(edge){
   hip.lerp(j[0][0].clone().applyMatrix4(f.m[0]).sub(j[0][0]),edge)
   for(const [i,q] of [[0,hips],[2,chest],[4,head]])q.slerp(Q().setFromRotationMatrix(f.m[i]),edge)
  }
  f.spine(hip,hips,chest,head)
  U.satchel.value=0
  U.carpal.value.set(0,0)
  U.settling.value.set(0,0)
  f.features({blink:hold(r,1.04,1.1,1.124,1.206),brow:-.14*bend,gaze:.31*look-.27*pull,
   jaw:.036*bend,down:.31*stage+.33*look+.35*pull,attention:.38},0)
  for(let i=0;i<2;i++){
   const side=i?1:-1,k=i?footR:footL,l=i?11:5
   const foot=w.steps[i].p.clone().lerp(i?V(-.249,.082,1.263):V(-.532,.082,1.122),k)
   const a=(i?1.19:1.49)+.664*raise,ground=w.floor(foot.x,foot.z),h=.064*Math.sin(Math.PI*k)
   foot.y+=ground+h
   const shoe=Q(a*k)
   f.limb(l,foot,V(1,0,.115*side).applyQuaternion(Q(.42*turn+.58*a*k)),shoe,0,hips)
   const shade=w.ground[i]
   shade.visible=true
   shade.rotation.y=a*k
   shade.position.copy(V(.07,0,0).applyQuaternion(shoe).add(foot))
   shade.position.y=ground+.02
   shade.material.uniforms.opacity.value=.62-3.55*h
  }
  const m=this.transfer(u)
  const grip=hold(u,1.54,2.06,4.49,5.22)
  const strap=hold(u,1.69,2.18,4.53,5.31)
  const handle=hold(r,0,.35,.814,1.12)
  const d=this.door.spec,door=onDoor(d,d.handle,angle).add(V(-.048,.048,.048))
  const fold=ease(2.62,3.32,u)
  for(let i=0;i<2;i++){
   const a=i?14:8,s=i?1:-1
   const shoulder=j[a][0].clone().applyMatrix4(f.m[2])
   const frame=Q(turn)
   const hand=V(.081,-.478,s*(i?.122:.088)).applyQuaternion(frame).add(shoulder)
   if(i){
    const lift=hold(u,2.07,2.62,2.87,3.34)
    const guide=ease(3.25,4.05,u)
    hand.lerp(V(.018+.015*guide,.118-.026*lift,.051+.016*guide).applyMatrix4(m),grip)
   }
   else{
    hand.lerp(door,handle)
    const tuck=hold(u,3.59,4.135,4.58,4.99)
    const up=hold(u,2.13,2.74,2.81,3.18)
    const hook=V(.087+.025*up,.257+.104*up,-.216-.047*up)
     .lerp(V(-.053,.146-.022*tuck,-.035+.046*tuck),fold).applyMatrix4(m)
    hand.lerp(hook,strap)
   }
   const pole=V(-.64,-.56,s*.61).applyQuaternion(frame)
   const holdBag=i?grip:strap
   pole.lerp(V(-.36,-.8,s*.456).applyQuaternion(frame),holdBag)
   // Both elbows can drop while his fingers guide the floppy loop.
   const angle=i?.54:.98+.53*(1-fold)
   const rotation=Q(turn,-angle*holdBag)
   if(edge){
    hand.lerp(arms[i].end,edge)
    pole.lerp(arms[i].pole,edge)
    rotation.slerp(arms[i].q,edge)
   }
   f.limb(a,hand,pole,rotation,.46,frame)
  }
  U.handBend.value.set(.17+.45*handle+.51*strap,.18+.48*grip)
  if(edge)U.handBend.value.lerp(new T.Vector2(arms[0].curl,arms[1].curl),edge)
  f.skirt()
 }
 transfer(u){
  const w=this.w,f=w.figure,bag=this.bag()
  const lift=ease(2.06,2.763,u),down=ease(2.76,3.45,u),reach=ease(3.41,4.508,u)
  const off=+(u>=2.055)
  f.U.mailAway.value=off
  bag.visible=!!off
  const body=V(.239,1.213,.113)
  const p=center.clone().lerp(body,lift).lerp(V(.302,1.024,.062),down).applyMatrix4(f.m[2])
  const car=M().copy(w.car.body.matrixWorld).invert().multiply(w.space)
  const dest=car.clone().invert().multiply(seat)
  const rot=Q().setFromRotationMatrix(f.m[2])
  rot.slerp(Q(1.38),down).slerp(Q().setFromRotationMatrix(dest),reach)
  p.lerp(V().setFromMatrixPosition(dest),reach)
  p.y+=.089*Math.sin(Math.PI*reach)
  const m=M().makeRotationFromQuaternion(rot).setPosition(p)
  bag.material.uniforms.pouch.value.set(lift*(1-down),ease(2.778,3.46,u))
  bag.material.uniforms.shelter.value=f.U.shelter.value
  bag.matrix.copy(car).multiply(m)
  bag.matrixWorldNeedsUpdate=true
  return m
 }
}
