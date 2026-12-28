// Carry the follow shot through the open driver's door. Times refer to
// door and foot contacts, so slowing one character also slows the lens.
import * as T from '../lib/three.module.min.js'
import {cabinLens} from './cam.js'

const V=()=>new T.Vector3()
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp

export function doorCamera(w,cam,c,dt,aspect,mode){
 if(w.figure.U.eyeCut.value){
  w.figure.U.eyeCut.value=0
  w.figure.head.visible=w.figure.g.visible=true
 }
 w.leftArm=w.borrowArms=false
 w.inSeat=false
 w.bow=false
 w.seatMix=w.settleView=0
 w.panelMix=1
 w.panelTravel=0
 if(!w.enter||mode!=='cockpit'||!w.view.cabin?.kit)return
 const t=w.leaving?4.67-w.exitTime:w.elapsed
 if(t<=2.43)return
 const cv=w.car,m=cv.body.matrixWorld
 // Keep the driving camera's springs, including the glance down under
 // the brake. A fresh camera would jump 6.6 degrees on the first frame.
 const {p,q,fov,mode:walk,roll,dof}=cam
 const seat=w.ride??={p:V(),q:V()}
 cam.p=seat.p
 cam.q=seat.q
 cam.mode='cockpit'
 cam.drive(c,cv,dt,{lean:w.view.cabin.lean})
 seat.fov=cam.fov
 seat.roll=cam.roll
 Object.assign(cam,{p,q,fov,mode:walk,roll,dof})
 if(cam.out)return
 const step=ease(2.43,3.74,t)
 const turn=ease(2.93,3.665,t)
 const settle=ease(3.57,4.688,t)
 const d=w.door.spec
 const h=cv.geo.cab[1]
 // Pass behind the opening leaf and above the wrist, then clear the B
 // pillar before moving back into the seat. Keep the view below the rail.
 const gap=V().set(Math.max(d.rear+.193,cv.parts.steer.position.x-.367),
  h+.218,-.507)
 const pass=ease(2.68,3.46,t)*(1-ease(3.46,3.92,t))
 gap.x+=pass*(.067+.052*ease(-.51,-.33,d.rear))
 gap.applyMatrix4(m)
 const look=cam.q.clone().sub(cam.p).normalize()
 cam.p.lerp(gap,step).lerp(seat.p,settle)
 const lower=ease(3.115,3.857,t)*(1-ease(3.857,4.63,t))
 const yaw=mix(.968,-.102,turn)-.095*lower
 const slope=-.236-.181*turn-.57*lower
 const ahead=V().set(Math.cos(yaw),slope,Math.sin(yaw)).transformDirection(m)
 const parked=V().copy(seat.q).sub(seat.p).normalize()
 look.lerp(ahead,ease(2.43,3.21,t)).normalize().lerp(parked,settle*(1-lower)).normalize()
 cam.q.copy(cam.p).addScaledVector(look,10)
 const wide=mix(cam.fov,73-8*lower,ease(2.43,3.63,t))
 cam.fov=mix(wide,cabinLens(seat.fov,aspect),settle)
 cam.roll=mix(-.038*Math.sin(Math.PI*step),seat.roll,settle)
 w.settleView=ease(3.236,3.855,t)
 // At this field of view the two projections coincide.
 w.bow=t>3.73
 // Pick up each wrist while its sleeve is still screened by the
 // driver's body. Keep that same grip as the lens passes the pillar.
 w.inSeat=t>=3.856
 w.borrowArms=t>=(w.leaving?3.282:3.176)
 w.leftArm=t>=(w.leaving?3.486:3.515)
 w.handStep=dt
 w.panelMix=w.leaving?1-ease(.212,.58,w.exitTime):ease(4.134,4.7,t)
 // The close cockpit is wider than the exterior trim. Carry the
 // hinged panel out with the widening dash before it reaches the
 // vent-mounted cup, without closing the door early. Both views
 // and the palm use the same displacement, in metres in body space.
 w.panelTravel=.13*ease(3.526,4.015,t)
 w.seatMix=w.leaving?1-ease(.079,.185,w.exitTime):ease(4.757,4.907,t)
 w.figure.head.visible=t<3.58
 w.figure.U.eyeCut.value=+(t>=3.58)
 w.figure.g.visible=!w.inSeat
 return true
}
