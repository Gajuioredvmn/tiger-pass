import * as T from '../lib/three.module.min.js'
import {limit,rise,mix} from './driver-manner.js'
import {contacts} from './reach-points.js'

// Shoulder flexion, abduction, elbow flexion, plane of flexion,
// wrist flexion, axial turn of the palm (degrees), finger curl.
// The same angles work with either arm. Everything is mirrored in the
// driver's frame before the chest turns and transfers weight.
export const arms={
 rest:   [  0,21, 18, 10,  0,  0,.11],
 loose:  [  5,22, 12, 12,  6,  9,.06],
 drift:  [-11,28, 24, 13,  5,-12,.13],
 low:    [ 11,22, 24, 21, 10, 26,.04],
 fist:   [ -4,23, 25,  8,  0, 17,.85],
 back:   [-22,30, 33,  6, -8, 27,.25],
 brush:  [ -8,24, 37, 24, 12, 10,.16],
 bag:    [-13,29, 30, 29, 11,  7,.29],
 seam:   [ -4,23, 29, 31, 10, -7,.22],
 pocket: [-13,26, 55, 25, 12, 10,.55],
 hip:    [-33,47, 85, 32,  5,  8,.56],
 waist:  [-23,43, 92, 38,  3, 15,.69],
 belt:   [-11,24, 82, 29, 19, -5,.51],
 hem:    [  3,24, 58, 30, 10, 22,.32],
 apron:  [  7,24, 74, 33, 13, 28,.18],
 check:  [ 17,25, 80, 35, 10, 11,.42],
 watch:  [ 34,22,101, 58,  9, 49,.38],
 cuff:   [ 24,19, 94, 48,  5, 26,.44],
 palm:   [ 29,25, 92, 15,  7,-58,.09],
 count:  [ 21,24,106, 28,  2,-36,.51],
 tap:    [ 37,23, 95, 61,  4, 36,.22],
 hold:   [ 12,27, 93, 34,  3, -9,.44],
 press:  [ 17,24,101, 41,  6, 30,.16],
 cover:  [ 37,30,106, 60, 11, 18,.26],
 fold:   [ 39,23,102, 74,  4,  9,.43],
 under:  [ 21,19, 90, 64,  3,-17,.47],
 strap:  [ 13,30,112, 47, 12, 10,.58],
 zip:    [ 30,27,117, 53,  8, 19,.42],
 chest:  [ 34,26,122, 52,  8, 13,.18],
 collar: [ 30,30,128, 37,  6, -1,.52],
 hood:   [ 37,36,132, 30,  5,  6,.46],
 phones: [ 45,38,137, 31,  6,  4,.31],
 neck:   [ 37,40,140, 23,  2, -4,.32],
 chin:   [ 62,18,119, 43,  7,-17,.72],
 mouth:  [ 67,16,116, 41, 12,-28,.48],
 beard:  [ 60,22,124, 38,  9, -6,.38],
 breath: [ 60,23,111, 29, 10,-10,.34],
 cheek:  [ 69,32,131, 21,  7, -8,.18],
 glasses:[ 80,27,122, 23,  4,  2,.39],
 ear:    [ 73,39,139, 11,  3,-16,.24],
 fringe: [ 92,30,122, 22,  3, -1,.22],
 brow:   [ 97,23,111, 29,  8, -9,.20],
 shade:  [101,38,109, 52,  3, 69,.06],
 wipe:   [105,22,108, 44, 11, 51,.52],
 brim:   [111,33,115, 53,  5, 19,.52],
 fan:    [ 62,38,102, 29,  0,-28,.07],
 fend:   [ 76,32, 88, 23, -8, 57,.10],
 shoo:   [ 72,43, 74,-18, -4, 66,.09],
 hail:   [100,34, 53, 15,  0, 65,.02],
 wave:   [ 55,36, 98, 12,  1, 58,.05],
 hey:    [ 33,40,118,  9,  6, 54,.16],
 stop:   [ 58,22, 56,  3, 31, 69,.03],
 steady: [ 24,39, 67, 23, -2, 63,.02],
 front:  [ 77, 7, 24, -5,  7, 12,.22],
 lead:   [ 61,30, 26, -5,  6, 42,.09],
 side:   [ 44,56, 33,-12, -6, 53,.12],
 open:   [ 19,51, 81,  1,  3,-49,.08],
 ask:    [ 23,38, 84,  7, -9,-72,.15],
 show:   [ 34,32, 61,  8,  4,-69,.07],
 reach:  [ 42,17, 37,  8,  0, 31,.23],
 down:   [ 26,28, 27, 17,  1, 57,.11],
 edge:   [  5,46, 24, 12, -4, 29,.16],
 wide:   [ -8,58, 22,  8,  5, 11,.23],
 brace:  [ 20,43, 89, 22, -5, 22,.79],
 ready:  [  6,33, 76, 18,  5, 18,.91],
 grip:   [ 51,16, 57, 13, -8,  4,.89],
 small:  [ 20,27,103, 18,  4, 13,.82],
 pump:   [ 31,36,114,  8,  3, 16,.96],
 cheer:  [101,35, 64,  8,  3, 19,.95],
 lift:   [127,36, 30, -4,  7,  5,.41],
 stretch:[135,28, 36, 12,  0, 28,.09],
 yawn:   [ 66,20,116, 33, 11,-20,.36],
 beat:   [ 13,28,101,  9, -4, 43,.33],
 snap:   [ 44,29, 94,  9,  2, 14,.65],
 pace:   [ 22,27, 61, 15,  8, 26,.39],
 guard:  [ 48,26, 74, 27,  6, 27,.85],
 signal: [ 67,41, 81,  3,  8, 41,.21],
}

// Lateral shift at the belt in mm, pelvic bank, chest flexion,
// chest side tilt, chest yaw, head tilt, head yaw and chin elevation.
export const stances={
 home: [   0, 0,  0,  0,  0,  0,  0,  0],
 loose:[  24, 1, -2,  1, -7, -3, -3,  1],
 relax:[ -31,-2, -3, -2,  9,  4,  6,  2],
 tuck: [ -16,-1,  6,  3, -6, -2, -9, -8],
 hold: [  12, 1,  3, -3,  5,  3,  9, -3],
 tall: [   5, 0, -5,  0, -2,  1,  3,  7],
 bow:  [   2, 0, 12,  0,  1, -1,  1, -6],
 lean: [ -27,-1,  8, -4,  8,  6,  9, -4],
 hunch:[  16, 1, 10,  2, -3,  1, -6,-10],
 brace:[ -14,-1,  3, -2,  5,  1,  2,  0],
 close:[   4, 0,  4,  2, -3,  3,  4, -6],
 calm: [  21, 1, -1,  0,  6, -2,  4,  4],
 hipL: [ -43,-3, -1,  4,  7, -6,  8,  1],
 hipR: [  42, 3,  1, -4, -9,  6, -7, -1],
 dipL: [ -23,-1,  5,  6, 11,  8, 16, -7],
 dipR: [  24, 1,  6, -6,-12, -8,-17, -8],
 lookL:[  -9,-1,  2,  1, 16, -2, 27,  1],
 lookR:[  12, 1,  3, -1,-15,  3,-26,  0],
 farL: [ -29,-1,  4, -2, 23,  2, 38,  4],
 farR: [  27, 1,  1,  3,-24, -2,-39,  3],
 askL: [ -26,-1, -3,  1, 11, -9, 14,  3],
 askR: [  23, 1, -2, -1,-11,  9,-13,  1],
 turnL:[ -15,-1,  4,  3, 25, -1, 33, -1],
 turnR:[  14, 1,  3, -4,-24,  2,-32, -2],
 shade:[ -12, 0, -1,  3,  4, -4,  7,  8],
 up:   [  12, 0, -1, -1, -4,  3, -3, 12],
 down: [   3, 0,  8,  1,  0,  1,  0,-14],
 lift: [  -6, 0, -6, -2,  4, -1,  6,  9],
 back: [  19, 2, -6,  3, -8, -4, -9,  5],
}

// Finger pose is applied before skinning. Shoulder and elbow use complete
// arcs around their joint pivots, including during interruption. Derive
// both world endpoints from the original bone lengths at every sample.
const rad=Math.PI/180
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const quat=(axis,angle)=>new T.Quaternion().setFromAxisAngle(axis,angle)
const X=V(1),Y=V(0,1),Z=V(0,0,1)
const focus=new Set(['collar','hood','phones','neck','chin','mouth','beard','breath','cheek','glasses','ear','fringe','brow','shade','brim','wipe','yawn'])
const low=new Set(['loose','drift','low','fist','back','brush','bag','seam','pocket','hip','waist','hem','apron','belt','edge','wide'])
const precise=new Set(['ear','cheek','glasses','fringe','brow','wipe','brim','phones','neck'])
export function joints(rig,i,angles,body){
 const j=rig.actor.joints,side=i===8?-1:1
 const [p,b,a,k,t,w,h]=angles
 const basis=quat(Z,p*rad).multiply(quat(X,-side*b*rad))
 const upper=V(0,-1,0).applyQuaternion(basis)
 const normal=V(side*Math.sin(k*rad),0,Math.cos(k*rad)).applyQuaternion(basis)
 const lower=upper.clone().applyAxisAngle(normal,a*rad)
 const fore=lower.clone().applyAxisAngle(normal,t*rad)
 const bind=j[i+2][1].clone().sub(j[i+2][0]).normalize()
 const home=new T.Quaternion().setFromUnitVectors(bind,V(0,-1,0))
 const hand=quat(fore,side*w*rad)
  .multiply(quat(normal,(a+t)*rad)).multiply(basis).multiply(home)
 hand.premultiply(body)
 // Cloth, elbow and hand share the same bending plane. Rest-to-target
 // shortest arcs have an ambiguous axis when the sleeve turns upside down.
 const socket=n=>new T.Quaternion().setFromUnitVectors(
   j[n][1].clone().sub(j[n][0]).normalize(),V(0,-1,0))
 const shoulder=body.clone().multiply(basis).multiply(socket(i))
 const forearm=body.clone().multiply(quat(normal,a*rad)).multiply(basis).multiply(socket(i+1))
 return {upper:upper.applyQuaternion(body),lower:lower.applyQuaternion(body),hand,curl:h,shoulder,forearm}
}
export function performArm(f,i,chest,state){
 const side=i===8?0:1,pose=state[side]
 if(!pose||pose.weight<1e-5)return
 const {actor:{joints:j,lengths:l},m}=f
 const point=n=>j[n][0].clone().applyMatrix4(m[n])
 const a=point(i),b=point(i+1),c=point(i+2)
 const d=b.clone().sub(a).normalize(),e=c.clone().sub(b).normalize()
 const action=joints(f,i,pose.angles,chest)
 const amt=pose.weight
 // A sidestep can interrupt somebody with a hand on their glasses.
 // Keep the incoming sleeve twist, not just the direction of the
 // bones. Solving from the bind pose here used to snap at 0% weight.
 const incoming=amt<.99999?
  [i,i+1].map(n=>new T.Quaternion().setFromRotationMatrix(m[n])):null
 // The watch face is weighted to the radius, not the palm. Pronate
 // the forearm around its own axis as the knuckles turn upwards.
 if(pose.dial)action.forearm.premultiply(quat(action.lower,rad*111*pose.dial))
 const finger=f.U.handBend.value
 const chase=(x,y,t)=>x.applyQuaternion(new T.Quaternion().identity().slerp(
  new T.Quaternion().setFromUnitVectors(x,y),t))
 const hi=chase(incoming?d.clone():d,action.upper,amt)
 const lo=chase(incoming?e.clone():e,action.lower,amt)
 const out=a.clone().addScaledVector(hi,l[i]).addScaledVector(lo,l[i+1])
 const hand=new T.Quaternion().setFromRotationMatrix(m[i+2]).slerp(action.hand,amt)
 // Some gestures deliberately touch an object. The contact should stay
 // put when the head leads the shoulders, or the belt shifts with a hip.
 // Solve toward the matching point on the hand, then solve the elbow
 // again at its original lengths. Never transplant or scale an arm.
 if(pose.pin&&pose.strength>1e-6){
  const [joint,angles,mark,delta]=pose.pin
  const follow=new T.Quaternion().setFromRotationMatrix(m[joint])
  const w=pose.strength*amt
  const align=joints(f,i,angles,follow)
  const point=V(...mark).multiplyScalar(.001)
  // Her hand rides the apron rather than the fixed belt marker when
  // either knee lifts the front panel. Sample this pose's thigh angle.
  if(pose.sweep&&pose.key==='apron'){
   const drape=f.U.drape.value
   const lift=Math.sin(1.645*Math.max(drape.x,drape.y))
   point.x+=.051*lift
   point.y+=.017*lift
   point.z+=.008*lift
  }
  // When he leans over the bag he takes the top seam, within reach
  // even when the pelvis bears his weight on the other hip.
  if(pose.seam){point.z+=.022;point.y+=.047}
  point.applyMatrix4(m[joint])
  const digit=V(...delta).multiplyScalar(.001).applyQuaternion(align.hand)
  out.lerp(point.sub(digit),w)
  hand.slerp(align.hand,w)
  if(pose.elbow)hi.addScaledVector(V(...pose.elbow).applyQuaternion(chest),w).normalize()
 }
 // The market cook tucks her chin and rounds her shoulders. Let the
 // elbow circle outwards over the cloth, even before the hand lands.
 if(pose.round)hi.addScaledVector(V(...pose.round).applyQuaternion(chest),amt).normalize()
 if(pose.sweep){
  const arc=V(...pose.sweep).applyQuaternion(chest).multiplyScalar(4*amt*(1-amt))
  if(pose.orbit){
   // When the arm lifts past a hip, the wrist and elbow travel
   // together on the shoulder sphere. Adding the lateral distance to
   // the reach could straighten the elbow, then flip the sleeve.
   const origin=out.clone().sub(a),span=origin.length()
   const direction=arc.add(origin).normalize()
   const turn=new T.Quaternion().setFromUnitVectors(origin.normalize(),direction)
   hi.applyQuaternion(turn)
   hand.premultiply(turn)
   out.copy(a).addScaledVector(direction,span)
  }else out.add(arc)
 }
 if(pose.around>0)out.addScaledVector(V(.41,.22,1).applyQuaternion(chest),amt*pose.around)
 if(pose.clearance>0){
  // Follow an arc around the face when changing a contact point.
  out.addScaledVector(V(1,0,side?.5:-.5).applyQuaternion(chest),amt*pose.clearance)
 }
 let limit=pose.wristLimit
 if(incoming&&limit){
  const axis=j[i+2][1].clone().applyMatrix4(m[i+2]).sub(c)
  const previous=axis.angleTo(e)
  if(previous>limit-.08)limit=mix(previous+.08,limit,amt)
 }
 f.limb(i,out,hi,hand,limit)
 // Blend at release and during an interruption, with the same joint
 // centres throughout. Swing the reference plane onto the solved axis.
 const orient=(n,rot)=>{
  const origin=point(n),axis=point(n+1).sub(origin).normalize()
  const bind=j[n][1].clone().sub(j[n][0]).normalize().applyQuaternion(rot)
  const target=rot.premultiply(new T.Quaternion().setFromUnitVectors(bind,axis))
  let r=target
  if(incoming){
   r=incoming[n-i].premultiply(new T.Quaternion().setFromUnitVectors(n===i?d:e,axis))
   r.slerp(target,amt)
  }
  m[n].makeRotationFromQuaternion(r).setPosition(origin.sub(j[n][0].clone().applyQuaternion(r)))
 }
 orient(i,action.shoulder)
 orient(i+1,action.forearm)
 finger.setComponent(side,mix(finger.getComponent(side),action.curl,amt))
}


export function adjustPose(id,side,key){
 if(key==='watch'&&!side&&(id==='rusa'||id==='mikado'))
  return id==='rusa'?[58,14,85,57,3,-102,.49]:[56,15,87,60,5,-97,.37]
 const a=arms[key].slice()
 if(id==='tsubame'&&side===1&&low.has(key))a[1]+=7
 if(id==='shihu'){
  if(low.has(key))a[1]+=5
  if(['hem','apron','pocket','strap','cuff','hold','press','under','rest'].includes(key)){
   a[1]+=5;a[3]-=7
  }
 }
 if(id==='shihu'&&key==='hip'){a[1]+=9;a[3]-=8}
 if(id==='shihu'&&key==='check'){a[1]+=6;a[3]-=4}
 if(id==='kitsune'&&key==='pocket'){a[1]+=5;a[3]-=3}
 if(id==='kitsune'&&['ear','cheek','fringe'].includes(key)){a[3]-=4;a[2]-=3}
 if(id==='tsubame'&&['brow','fringe','cheek'].includes(key)){a[2]-=4;a[4]-=3}
 if(id==='okami'&&key==='beard'){a[2]-=4;a[4]-=3}
 if(id==='rusa'&&key==='wipe'){a[2]-=4;a[4]-=5}
 if(key==='waist'||key==='belt'){a[1]+=8;a[3]-=9}
 if(key==='hip'&&id==='tsubame'&&side)a[3]-=11
 if(['phones','neck','beard'].includes(key)&&id==='mikado')a[2]-=6
 if(['brow','wipe','brim','fringe'].includes(key)){
  a[2]-=(key==='fringe'?10:8)+(id==='shihu'||id==='okami'?3:0)
  a[4]-=6
 }
 if(key==='glasses'||key==='cheek'){a[2]-=4;a[4]-=3}
 if((id==='tsubame'||id==='kitsune')&&(key==='wipe'||key==='brim')){
  a[2]-=key==='wipe'?6:4
 }
 if(key==='under'&&id==='shihu'){a[0]+=5;a[3]-=9}
 if(key==='ear'){
  a[2]-=4;a[1]+=6;a[3]-=4
  if(id==='kitsune'){a[3]-=6;a[1]+=3}
 }
 if((id==='shihu'||id==='kitsune')&&(focus.has(key)||['zip','chest'].includes(key))){
  a[1]+=3;a[3]-=1
 }
 return a
}


// Direction of the eyes, upper body, wrists and eyelids are offset in
// time. An acknowledgement can be over before the fingers settle.
const circles=Math.PI*2
const pass=(u,a,b,c,d)=>rise(a,b,u)*(1-rise(c,d,u))
const blink=(u,start,length)=>pass(u,start,start+.28*length,start+.49*length,start+length)
const accents={double:2.1,wave:2.6,fan:3.65,pat:2.05,pant:2.64,catch:2.17,shiver:4.5,
 rub:2.86,rhythm:3.17,laugh:2.49,breathe:1.42,flex:1.93,nod:1.37,habit:1.81}
function timing(beat,u,r){
 const rush=beat==='startle'||beat==='flinch'
 const short=rush||beat==='notice'||beat==='turn'
 const wait=beat==='hold'||beat==='droop'||beat==='yawn'
 const eyes=pass(u,0,short?.054:.13,.725,.925)
 const set=pass(u,.038,(short?.17:wait?.35:.263),.688,.971)
 const trace=pass(u,.199,.488,.711,.886)
 const look=pass(u,.018,short?.135:.232,.667,.932)
 const aside=pass(u,.422,.596,.708,.91)
 const after=pass(u,.392,.586,.775,.993)
 const time=rise(.203,.814,u)
 const freq=accents[beat]||1
 const a=circles*(freq*(u-.216)/.635)
 const pulse=Math.sin(a)*pass(u,.198,.291,.795,.869)
 const echo=Math.cos(a)*pass(u,.245,.347,.739,.828)
 let gaze=eyes,chin=0,lean=0,turn=0,tip=0,tilt=0,weight=0,shut=0,react=1,speak=1
 const nod=pass(u,.21,.325,.392,.526)
 switch(beat){
 case 'survey':gaze-=1.72*after;turn=-24*after;chin=3*look;break
 case 'peer':lean=4*trace;turn=5*trace;tip=-2*trace;break
 case 'greet':chin=4*set-9*nod;lean=3*nod;speak=.74+.25*pulse;break
 case 'check':turn=-4*trace;chin=-6*trace+3*after;lean=2*set;break
 case 'breathe':lean=-2*pulse;chin=2*pulse;speak=.69-.30*pulse;break
 case 'hold':tilt=3*aside;gaze=eyes-.84*trace;break
 case 'sigh':chin=5*look-9*after;lean=-3*look+6*after;shut=.59*trace;speak=.3+.7*after;break
 case 'double':chin=-3.2*pulse;turn=4*echo;gaze*=.16+.81*echo;break
 case 'startle':lean=-6*look+6*after;chin=6*look-4*after;react=1-.81*after;weight=19*set;break
 case 'shift':weight=18*echo;tilt=-2*echo;lean=2*pulse;break
 case 'roll':lean=3*pulse;turn=7*echo;tilt=-4*pulse;break
 case 'wave':turn=4*trace;chin=4*look;gaze*=1-.31*after;break
 case 'stretch':chin=6*set;lean=-3*trace;shut=.66*trace;break
 case 'habit':weight=6*echo;tip=2*pulse;chin=-3*nod;break
 case 'recall':gaze-=1.18*aside;chin=5*set-4*after;tilt=3*after;break
 case 'nod':chin=4*look-10*nod-5*pass(u,.51,.616,.63,.742);lean=2*nod;break
 case 'doubt':tilt=8*set-9*after;turn=4*trace;gaze*=1-1.77*after;break
 case 'trace':turn=-11*after;gaze-=1.47*after;chin=-4*nod;break
 case 'notice':chin=5*look-4*after;turn=6*look;react=1-.36*after;break
 case 'shy':gaze-=1.92*after;tilt=4*after;turn=-14*after;chin=-5*after;break
 case 'half':turn=7*look-5*after;tilt=4*trace;break
 case 'turn':turn=12*look;lean=3*set;tip=3*look;break
 case 'follow':gaze-=2*after;turn=-32*after;weight=-20*after;break
 case 'settle':lean=4*look-3*after;weight=14*pulse;chin=-5*nod;break
 case 'pant':case 'catch':lean=2.1*pulse+2*set-2*after;chin=-1.7*pulse;tip=1.9*echo;speak=.67+.33*echo;break
 case 'wipe':tilt=3*trace;chin=-3*trace;shut=.42*trace;break
 case 'rise':lean=5*look-7*after;chin=-5*look+9*after;react=.61+.39*after;break
 case 'smooth':chin=-5*trace;lean=2*nod;tip=2*after;break
 case 'flex':chin=-2*echo;turn=3*pulse;break
 case 'pat':lean=1.5*pulse;chin=-3*set;break
 case 'wind':weight=-19*set;tilt=-5*look;turn=5*trace;shut=.37*nod;break
 case 'flinch':chin=-6*look;lean=4*look;weight=-17*set;shut=pass(u,.026,.074,.128,.228);react=1-.49*after;break
 case 'shade':tilt=-3*trace;chin=3*after;shut=.36*nod;break
 case 'fan':tip=-2*set;chin=2*look;lean=-1.35*echo;break
 case 'shiver':tilt=1.4*pulse;lean=1.1*echo;chin=-3*set;break
 case 'rub':lean=2*set;chin=1.2*echo-4*trace;break
 case 'hug':lean=4*trace;chin=-4*set;tilt=4*after;break
 case 'yawn':chin=6*trace-6*after;lean=-4*trace;shut=.96*trace;speak=trace;break
 case 'droop':chin=-8*trace+5*after;lean=4*set;shut=.7*trace;break
 case 'listen':turn=9*look-6*after;tilt=-7*trace;gaze=.94*eyes-1.21*after;break
 case 'laugh':lean=3*pulse-3*set;chin=5*look+3*echo;speak=.78+.21*echo;shut=.62*trace;break
 case 'rhythm':tilt=-3*pulse;chin=3*echo;weight=12*pulse;break
 case 'ease':weight=-13*trace+7*after;tip=-2*aside;chin=-1.8*nod;break
 case 'fidget':chin=-3*trace;weight=9*after;turn=3*aside;break
 case 'ponder':tilt=-3*trace;turn=6*after;gaze-=1.22*aside;shut=.32*after;break
 case 'return':turn=9*look-7*after;weight=-11*after;chin=3*nod;break
 case 'pan':turn=-24*after;gaze-=1.94*aside;chin=2.7*trace;weight=15*after;break
 case 'below':lean=4*trace;chin=-9*look+3*after;tilt=-3*aside;break
 case 'distance':chin=4*trace;lean=2*nod;shut=.46*trace;turn=7*after;break
 case 'air':chin=6*trace-4*after;shut=.83*trace;speak=after;lean=-4*trace+2*after;break
 case 'bloom':chin=4*look-2*after;lean=-2.6*nod;react=1-.48*after;speak=nod+.24*trace;break
 case 'spark':gaze-=1.32*aside;tilt=3*after;chin=3*trace;turn=6*after;break
 case 'trail':chin=4*look-9*after;turn=-5*after;gaze-=1.24*after;break
 case 'glint':shut=blink(u,.157,.07);chin=2*after;lean=-2*nod;break
 }
 return {u,eyes,set,look,trace,aside,after,pulse,echo,short,rush,time,gaze,chin,lean,turn,tip,tilt,weight,shut,react,speak}
}
function playArm(line,side,state,r,t,interruption){
 const [p,q]=line
 if(!p)return null
 const bindings=contacts[r.id][side]
 const base=bindings[p],next=q&&bindings[q]
 const first=base?base[1]:adjustPose(r.id,side,p)
 const firstHigh=focus.has(p)
 const second=next?next[1]:q?adjustPose(r.id,side,q):null
 const beat=state.cue.tempo
 const lead=side===state.lead
 const d=(lead?0:.041)+(r.beat-1)*.031
 const start=t.rush?.026:.066
 const top=t.rush?.244:t.short?.314:.367
 const fall=q?.715:.618+d
 const u=t.u
 // A hand clears the jacket forward before crossing the sternum.
 // On release unfold in reverse order, including after a player input.
 const from=adjustPose(r.id,side,'rest')
 const blend=rise(start+d,top+d,u)*(1-rise(fall,.982,u))
 const advance=rise(.382,.691,u),a=[]
 const tip=advance*t.aside
 const small=low.has(p),safe=precise.has(p)||precise.has(q)||!!(base||next)
 const pin=(!q||u<.531)?base:next
 const meet=rise(start+d+.082,top+d+.021,u)*(1-rise(fall-.004,.936,u))
 const handoff=!q?1:u<.531?1-rise(.387,.529,u):rise(.534,.702,u)
 const strength=pin?meet*handoff*(1-interruption):0
 for(let j=0;j<7;j++){
  const value=second?mix(first[j],second[j],advance):first[j]
  const delay=j===0?-.023:j===3?.057:j===1?-.009:j===5?.045:.028
  const high=(firstHigh||safe)&&j===0
  let amt=rise(start+d+delay,top+d+delay*.43,u)*(1-rise(fall-delay*.4,.977-delay*.78,u))
  if(high)amt=rise(start+d,top+d,u)*(1-rise(fall,.969,u))
  const reach=1-interruption
  amt*=reach
  if(j===3)amt*=1-.76*interruption
  a[j]=mix(from[j],value,amt)
 }
 const sideSign=side?1:-1
 const power=(1-interruption)*blend,accent=power*r.reply*(lead?1:.64)
 const pulse=t.pulse*accent,echo=t.echo*accent
 const stir=(safe?.35:1)*pulse
 const slack=Math.sin(blend*Math.PI)
 a[1]+=slack*(small?3:8)+1.64*stir
 a[0]+=1.4*stir-(small?.3:1)*1.74*slack
 a[5]+=3.4*stir
 a[6]+=power*.052*echo
 switch(beat){
 case 'greet':case 'wave':
  if(!small&&!safe){a[3]+=15*pulse;a[5]+=16*echo;a[4]+=6*echo}
  break
 case 'pat':case 'double':case 'habit':a[2]+=4.1*stir;a[4]+=5*stir;a[6]+=.12*stir;break
 case 'flex':a[5]+=28*stir;a[4]+=8*stir;a[6]+=echo*.20;break
 case 'rub':a[3]+=sideSign*3.4*stir;a[2]+=sideSign*4.6*stir;break
 case 'rhythm':a[0]+=4.5*stir;a[2]-=7.1*stir;a[4]+=11*stir;break
 case 'wind':case 'shiver':case 'flinch':a[1]+=2.5*stir;a[2]+=2.9*stir;break
 case 'fan':if(!small&&!safe){a[2]+=10*pulse;a[4]+=15*pulse;a[5]+=5*echo}break
 case 'wipe':case 'trace':if(!q&&!small){a[3]+=(safe?6:13)*(tip-.25)*power}break
 case 'catch':case 'pant':case 'breathe':a[0]+=1.63*stir;a[2]+=2.3*stir;break
 case 'roll':a[1]+=4*stir;a[0]+=3*stir;break
 case 'laugh':a[2]+=3*stir;break
 case 'fidget':case 'ease':case 'ponder':case 'return':
  // A pair of thumb strokes, a drummer's offbeat, or an easing grip.
  // Contacts at the glasses, watch, apron and bag take precedence.
  if(!safe){
   const flick=r.id==='mikado'?Math.sin(8.5*circles*u):r.id==='okami'?echo:Math.sin(2.5*circles*u)
   a[5]+=accent*(r.id==='shihu'?7:4)*flick
   a[6]+=accent*(r.id==='rusa'?-.14*t.aside:.108*flick)
  }
  break
 }
 a[6]=limit(a[6])
 if(strength>0)a[6]=mix(a[6],pin[1][6],strength)
 const holding=q&&u>.531?q:p
 const apron=state.stance==='turnL'?.041:.19
 const elbow=holding==='strap'&&side?[.29,0,.134]:holding==='apron'?[apron,0,side?.14:-.14]:null
 const around=(p==='bag'||q==='bag')&&q?Math.sin(advance*Math.PI)*.131:0
 const clearance=q&&firstHigh&&focus.has(q)?(.049*Math.sin(advance*Math.PI)+(q==='ear'?.016*advance*power:0)):0
 const seam=holding==='bag'&&['hipR','dipR'].includes(state.stance)
 const round=r.id==='shihu'&&side&&(
  p==='hood'&&state.stance==='close'?[.136,0,.087]:
  // Keep an outboard pole on the way up to the cheek. Near a straight
  // elbow a forward-only offset can flip its bend plane in one frame.
  p==='cheek'&&state.stance==='dipR'?[.201,0,.136]:null)
 const dial=!side&&(r.id==='rusa'||r.id==='mikado')?
  power*mix(+(p==='watch'),+((q||p)==='watch'),advance):0
 const wristLimit=.442+.092*strength
 return {angles:a,pin,strength,seam,elbow,round,around,clearance,dial,wristLimit,weight:pass(u,.017,.14,.864,.999)*(1-interruption)}
}
export function performanceAt(state,r,u,interruption=0){
 const cue=state.cue,body=stances[state.stance],t=timing(cue.tempo,u,r)
 const sign=cue.target.gaze<0?-1:1,eff=1-interruption,p=eff*t.set*r.sway
 const [belt,bank,lean,tip,yaw,tilt,turn,chin]=body
 const range=state.close?.46:1
 const neck=(base,add)=>rad*(base*p+add*eff*range)
 // Look, then turn, then transfer the weight. The neck is freed from
 // the gaze target during close work at the temples or below the chin.
 const z=.001*(belt*p+sign*t.weight*eff*r.sway)
 const g=(yaw*p-sign*t.turn*eff*.35)*rad
 const look=rad*(turn*t.look*r.sway-sign*t.turn)*eff
 const c=(lean*p+t.lean*eff)*rad
 const gaze=t.gaze*cue.target.gaze
 const expression=cue.target
 const blush=t.eyes*t.react
 const headLead=t.look*eff
 const headYaw=state.close?mix(g,look,.32):look
 const lid=blink(u,.648,.188/state.duration)
 const eyes=limit(t.eyes*eff)
 const face={
  blink:Math.max(t.shut,lid,limit(expression.blink+.46*(r.lid-.11))),
  brow:limit(expression.brow*r.reply+.69*r.brow,-.95,.97),
  smile:limit(expression.smile*r.reply+.85*r.lip,-.89,.96),
  jaw:limit(expression.jaw*t.speak*r.effort),
  attention:limit(expression.attention*(1-.45*r.lid)),
  gaze:limit(gaze+r.look*.37*t.eyes,-.991,.991),down:expression.down}
 const out={cue,label:state.label,kind:cue.kind,age:u*state.duration,
   amount:eff*pass(u,0,.174,.806,1),eyes,react:limit(blush*eff),mouth:limit(t.set*eff),face,
   offset:limit(z,-.052,.052),bank:rad*bank*p,
   lean:c,tip:rad*(tip*p+t.tip*eff),
   yaw:g,headYaw,tilt:neck(tilt,t.tilt*sign)*range+.51*r.cant*headLead,
   nod:rad*((chin*t.look*range+t.chin*range)*eff)+r.pitch*headLead-.32*c}
 if(state.aim){
  // Eyes lead the chin and stay on the light as the shoulders settle.
  const {yaw,height}=state.aim
  out.yaw+=.146*yaw*p
  out.headYaw+=.50*yaw*headLead
  out.nod+=limit(.55*height-.080,-.04,.25)*headLead
  face.gaze=limit(.39*face.gaze-.88*yaw,-.97,.97)
 }
 if(state.partner){
  const target=state.partner.yaw
  face.gaze=limit(.28*face.gaze-.93*target,-.92,.92)
  // Small eye correction for a visitor. A driver adjusting glasses or
  // hair must not rotate the cheek away from the fingers.
  if(!state.close)out.headYaw=mix(out.headYaw,.79*target*headLead,.64)
 }
 for(let side=0;side<2;side++)out[side]=playArm(state.hands[side],side,state,r,t,interruption)
 return out
}
export function withExpression(base,now){
 if(!now)return base
 const f=now.face
 for(const k in f){
  const blend=k==='smile'||k==='jaw'?now.mouth:k==='gaze'||k==='down'?now.eyes:now.react
  const v=mix(base[k],f[k],blend)
  base[k]=k==='blink'?Math.max(base[k],v):v
 }
 return base
}
export function script(cue,row,r){
 const [stance,l,h,label]=row.split(' ')
 const hands=[l,h].map(k=>k==='-'?[]:k.split('>'))
 const close=hands.some(line=>line.some(k=>focus.has(k)))
 const lead=!hands[0].length?1:!hands[1].length?0:
  low.has(hands[1][0])?0:low.has(hands[0][0])?1:+(cue.target.gaze>0)
 const duration=cue.seconds*r.beat
 if(!stances[stance]||!label||hands.some(a=>a.some(k=>!arms[k])))throw new Error(r.id+' '+cue.id+' '+row)
 return {stance,hands,lead,label,cue,duration,close}
}
