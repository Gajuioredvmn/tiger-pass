// A two-sided glance in the street. It never takes control of the
// stick or changes a walker's route. Start with a shared view of
// each other, not just proximity in a crowded street.
import {beats} from './street-scenes.js'
const {cos,sin,abs,atan2,hypot,min,max}=Math
const sameLevel=(a,b)=>abs(a.y-b.y)<.28
const camera=name=>name==='tourist'||name==='auntie'

function blocked(people,p,b,d){
 const x=p.x-b.x,z=p.z-b.z
 // Stop short of both footprints. Test the current cars too, including
 // the player's own car. Use the moving positions, never the path origin.
 for(let a=.27;a<d-.23;a+=.21)
  if(!people.clear(b.x+x*a/d,b.z+z*a/d,.045,b.y))return true
 for(const other of people.close){
  if(other===p||abs(other.y-b.y)>.8)continue
  const dx=other.x-b.x,dz=other.z-b.z
  const along=(x*dx+z*dz)/d
  if(along>-.2&&along<d+.2&&abs(dx*z-dz*x)<d*(other.radius+.07))return true
 }
 return false
}

function match(people,current){
 const w=people.w,b=w.body,s=people.street
 const c=cos(b.psi),sn=sin(b.psi)
 let best,score=Infinity
 for(const p of people.close){
  if(current&&p.key!==current.i)continue
  if(typeof p.key!=='number'||!p.stationary||p.stepping||p.speed>.04||
     p.hold>0||p.step>.14||p.chair||!sameLevel(p,b))continue
  const host=s.life.plans[p.key]
  if(!host||host.lane||host.chat||host.service||host.taxi||host.job>=4||
    host.name==='child'||s.life.party?.has(p.key)||s.off[p.key]||s.moved.has(p.key))continue
  const dx=p.x-b.x,dz=p.z-b.z,d=hypot(dx,dz)
  const covered=(s.arcade?.at(p.x,p.y,p.z)||0)>.66
  const shelter=!!w.conditions.rain&&covered
  const photo=camera(host.name)&&!w.conditions.rain&&(covered||!(s.U.uRain?.value>.08))
  const key=shelter?'comeIn':photo?'photo':'recognise'
  // Finish the invitation if the visitor reaches shelter. A new shower
  // cancels a photo instead of playing the old clip over a new greeting.
  if(current&&current.key!==key&&current.key!=='comeIn')continue
  const lo=max(p.room+.43,photo?1.86:1.29),hi=photo?2.94:shelter?2.44:2.12
  const slack=current?.18:0
  if(d<lo-slack||d>hi+slack)continue
  const ahead=dx*c+dz*sn,faces=-dx*sin(p.yaw)-dz*cos(p.yaw)
  if(ahead<(.85-slack)*d||faces<(photo?.953-slack*.48:.846-slack)*d)continue
  const cost=2*d-ahead-faces+.24*d
  if(cost>=score||blocked(people,p,b,d))continue
  score=cost
  best={i:p.key,host,photo,key,name:host.name,yaw:atan2(dx*sn-dz*c,ahead),
   aim:atan2(-dx*cos(p.yaw)+dz*sin(p.yaw),faces)}
 }
 return best
}

function available(w){
 return w.up>.94&&!w.enter&&!w.leaving&&!w.auto&&!w.mail?.playing&&
  !w.inspecting&&w.body.spd<.08&&w.input.lengthSq()<.012&&
  !w.nearDoor&&!w.acting?.runner?.hold&&w.people.tight<.08&&!w.conditions.sound
}

// One shared event at a time. Wait for a genuine stop, leave a gap
// for a reply, and fade out if someone walks between them.
export function encounter(people,dt){
 const w=people.w,s=people.street,o=w.conditions
 o.exchange=null
 if(!s?.life?.plans)return
 const time=s.U.uTime.value
 const a=s.encounter
 if(a){
  const age=time-a.start
  if(a.end==null&&(!available(w)||!match(people,a)))a.end=time
  const stop=a.end??(a.start+a.span)
  if(time>=stop+.75){
   s.encounter=null
   people.meeting=null
  }else if(a.end==null&&age>=a.reply&&age<a.span)o.exchange=a
  return
 }
 if(!available(w)||w.age<people.nextMeeting||!people.close.length){
  people.meeting=null
  return
 }
 if((people.scanIn=(people.scanIn||0)-dt)>0)return
 people.scanIn=.092
 const target=match(people)
 if(!target){people.meeting=null;return}
 if(people.meeting?.i!==target.i||people.meeting.key!==target.key){
  people.meeting={i:target.i,key:target.key,since:w.age}
  return
 }
 if(w.age-people.meeting.since<(target.photo?.89:.54))return
 const p=target.host
 // A return to the same spot should not retrigger the entire street.
 if(p.metAt!=null&&time>=p.metAt&&time-p.metAt<63)return
 p.metAt=time
 const key=target.key
 s.encounter={i:target.i,key,start:time+.32,span:beats[key].seconds,
  aim:target.aim,yaw:target.yaw,reply:target.photo?.51:key==='comeIn'?.81:.25}
 people.nextMeeting=w.age+14+3*w.behavior.r.beat
}

// Weight in the new action just as the regular errand settles. On
// cancellation lower the arm before letting the old errand resume.
export function hostPose(a,time){
 const t=time-a.start
 if(t<0)return {pause:max(0,1+t/.32)}
 if(a.end!=null){
  const stop=time-a.end
  if(stop>=.44)return {pause:max(0,1-(stop-.44)/.30)}
  return {clip:a,pause:min(1,stop/.44)}
 }
 if(t>=a.span)return {pause:max(0,1-(t-a.span)/.36)}
 return {clip:a,pause:0}
}
