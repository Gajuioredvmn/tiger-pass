// Palm orientation for the two transfers through the doorway. A
// wrist aim only constrains two axes. The third (rolling the thumb
// about the forearm) has to follow the bend of the *elbow*, even if
// the chosen direction of the hand is almost vertical.
import {Quaternion,Vector3} from '../lib/three.module.min.js'

const V=()=>new Vector3(),Q=()=>new Quaternion()
const {atan2}=Math
const mix=(x,y,t)=>x+(y-x)*t
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const soften=(angle,maxAngle,width=.145)=>{
 const a=Math.abs(angle)-maxAngle
 return a<=-width?angle:Math.sign(angle)*(maxAngle-(a>=width?0:(width-a)**2/(4*width)))
}
function set(m,rest,origin,rotation){
 m.makeRotationFromQuaternion(rotation)
 m.setPosition(V().copy(rest).applyQuaternion(rotation).negate().add(origin))
}

// Transport the relaxed bend with the chest. The palm may reach
// behind the shoulder as the door moves, but the elbow stays on the
// same side of the body. A world-space pole can pass through the
// shoulder-to-wrist axis and send the sleeve through half a turn.
export function doorElbow(f,n,wrist,pole,t,out){
 if(n===14)return pole
 const E=(a,b)=>smooth((t-a)/(b-a))
 const w=out?E(.896,1.353)*(1-E(2.839,3.302)):E(1.14,1.453)*(1-E(4.458,4.754))
 if(!w)return pole
 const {joints:j,id}=f.actor
 const shoulder=j[n][0].clone().applyMatrix4(f.m[2])
 const axis=V().subVectors(wrist,shoulder).normalize()
 const upper=V().subVectors(j[n][1],j[n][0]).transformDirection(f.m[2])
 const bend=V().subVectors(j[n+1][1],j[n+1][0]).transformDirection(f.m[2])
 bend.addScaledVector(upper,-bend.dot(upper)).normalize().negate()
 bend.applyQuaternion(Q().setFromUnitVectors(upper,axis))
 const narrow=id==='rusa'
 const angle=out?
  (narrow?1.47:1.033)*(1-E(1.831,2.257))+(narrow?.048:-.139)*E(1.838,2.251)
    +.441*E(2.256,2.843):
 narrow?
  -.22+.187*E(1.553,1.773)+.310*E(1.753,1.913)+.995*E(1.994,2.495)
    +1.181*E(2.70,3.206)-1.484*E(3.475,4.187)+.346*E(4.282,4.518)
    +.257*E(1.736,1.893)*(1-E(1.916,2.055)):
  -.18+1.541*E(1.403,1.885)-.340*E(1.932,2.084)+.21*E(2.166,2.403)
    -.504*E(3.143,3.816)-.197*E(4.04,4.178)+.51*E(4.245,4.465)
    +(id==='tsubame'?.163*E(1.811,1.986)*(1-E(2.044,2.235)):0)
 // Turn the sleeve under the raised armrest before moving to the wheel.
 const edge=out?0:narrow?-.087*E(1.762,1.936)*(1-E(2.038,2.237)):
  id==='mikado'?-.337*E(4.303,4.458)*(1-E(4.528,4.687)):0
 bend.applyAxisAngle(axis,-angle+edge)
 if(w===1)return bend
 const original=pole.clone().addScaledVector(axis,-axis.dot(pole)).normalize()
 return original.lerp(bend,w)
}

// Lower the hand from the latch, open it on the way back to the
// pull, and turn the thumb up before the heel meets the wheel.
// Replace the roll, not the reach, across the two ambiguous arcs.
function rollGuide(angle,left,out,E,id){
 const free=soften(angle,1.21,.23)
 if(left&&!out){
  const inDoor=E(1.379,1.621)*(1-E(4.406,4.747))
  const roll=.16-.82*E(1.48,1.996)-.21*E(1.93,2.25)+.26*E(2.32,2.76)
   -.34*E(2.844,3.403)+1.08*E(3.811,4.616)
  return mix(free,roll,inDoor)
 }
 if(left)return mix(free,.14+.49*E(1.862,2.373),E(1.722,2.162)*(1-E(2.758,3.36)))
 if(out){
  // As the elbow arcs over the knee the bind palm can point back
  // along the forearm. Lead the roll with the thumb through this
  // interval, instead of switching sides at the +/- pi boundary.
  const carry=E(1.256,1.674)*(1-E(2.512,2.821))
  const over=mix(free,.944-.504*E(1.798,2.541),carry)
  return mix(over,.16+.59*E(2.756,3.482),E(2.695,3.06)*(1-E(3.903,4.641)))
 }
 return mix(free,.16+.62*E(.723,1.124),E(.711,.901)*(1-E(1.34,1.651)))
}

export function doorArm(f,n,t,out){
 const left=n===8,side=left?-1:1
 const E=(a,b)=>smooth((t-a)/(b-a))
 const active=out&&left?1:1-f.U.settling.value.getComponent(+!left)
 const on=out?E(.015,.28)*(1-E(4.865,5.425))*active:E(.011,.24)*(1-E(4.643,4.93))*active
 if(!on)return
 const {joints:j}=f.actor,m=f.m
 const point=i=>j[i][0].clone().applyMatrix4(m[i])
 const shoulder=point(n),elbow=point(n+1),wrist=point(n+2)
 const a=V().subVectors(elbow,shoulder).normalize()
 const b=V().subVectors(wrist,elbow).normalize()
 const ref=V().copy(a).negate().addScaledVector(b,a.dot(b))
 if(ref.lengthSq()<1e-6)return
 ref.normalize()
 const basis=i=>V().subVectors(j[i][1],j[i][0]).normalize()
 const original=i=>Q().setFromRotationMatrix(m[i])
 const held=original(n+2),axis=basis(n+2),along=axis.clone().applyQuaternion(held)
 const curl=V().crossVectors(axis,V().set(0,0,-1)).normalize().applyQuaternion(held)
 const straight=Q().setFromUnitVectors(along,b).multiply(held)
 curl.applyQuaternion(Q().setFromUnitVectors(along,b))
 const roll=atan2(V().crossVectors(ref,curl).dot(b),ref.dot(curl))
 const pronate=rollGuide(side*roll,left,out,E,f.actor.id)*side
 const adjust=Q().setFromAxisAngle(b,pronate-roll)
 const hand=straight.premultiply(adjust)
 // A palm may bend forward more than it can tip toward the thumb.
 const thumb=curl.applyQuaternion(adjust)
 const normal=V().crossVectors(thumb,b).multiplyScalar(side)
 const away=soften(along.dot(normal),.284,.056)
 const dev=soften(along.dot(thumb),.182,.05)
 const reach=V().copy(b).multiplyScalar(Math.sqrt(1-away*away-dev*dev))
  .addScaledVector(normal,away).addScaledVector(thumb,dev)
 // Spread forearm rotation over the sleeve. An independent shortest
 // rotation from the hanging bind pose flips the cloth as the hand
 // rises. Transport its grain back from the palm through both bones.
 const lo=hand.clone()
 lo.premultiply(Q().setFromUnitVectors(basis(n+1).applyQuaternion(lo),b))
 lo.premultiply(Q().setFromAxisAngle(b,-pronate*.27))
 const hi=lo.clone().premultiply(Q().setFromAxisAngle(b,-pronate*.61))
 hi.premultiply(Q().setFromUnitVectors(basis(n).applyQuaternion(hi),a))
 hand.premultiply(Q().setFromUnitVectors(b,reach))
 set(m[n],j[n][0],shoulder,original(n).slerp(hi,on))
 set(m[n+1],j[n+1][0],elbow,original(n+1).slerp(lo,on))
 set(m[n+2],j[n+2][0],wrist,held.slerp(hand,on))
}
