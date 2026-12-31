import {topOf} from './wardrobe.js'
// Character accents sit on top of the same contact rules. Shoe length
// still comes from the mesh, and the planted foot stays in road space.
const styles={
 // Walk: heel angle, weight transfer, ease off the rear toe.
 // Run: recovery of the trailing leg, amount of arm drive, elbow bend.
 tsubame:{speed:4.56,period:0.294,burst:6.72,split:0.253,sprint:8.06,interval:0.235,heel:.32,shift:.88,off:.166,fold:1.01,drive:1.06,bend:1.48,load:.91,beat:.018,side:.023,lag:.11,cant:.027,nod:-.014,carry:.056},
 shihu:  {speed:3.85,period:0.313,burst:5.48,split:0.274,sprint:6.45,interval:0.256,heel:.29,shift:1.19,off:.205,fold:.93,drive:.90,bend:1.34,load:.97,beat:.028,side:-.034,lag:.17,cant:.049,nod:.025,carry:.064},
 kitsune:{speed:4.2,period:0.301,burst:6.09,split:0.26,sprint:7.29,interval:0.241,heel:.33,shift:.93,off:.197,fold:.97,drive:.82,bend:1.42,load:.80,beat:.016,side:.017,lag:.20,cant:-.047,nod:-.047,carry:.023},
 mikado: {speed:4.51,period:0.311,burst:6.47,split:0.265,sprint:7.76,interval:0.247,heel:.37,shift:1.04,off:.18,fold:1.04,drive:1.01,bend:1.37,load:.86,beat:.029,side:-.021,lag:.26,cant:.062,nod:-.025,carry:.074},
 rusa:   {speed:4.55,period:0.312,burst:6.75,split:0.264,sprint:8.02,interval:0.249,heel:.34,shift:.78,off:.175,fold:.99,drive:.96,bend:1.53,load:1,beat:.019,side:.029,lag:.09,cant:-.012,nod:.027,carry:.048},
 okami:  {speed:3.54,period:0.329,burst:4.97,split:0.285,sprint:5.78,interval:0.269,heel:.265,shift:1.07,off:.214,fold:.984,drive:.81,bend:1.3,load:.93,beat:.032,side:-.039,lag:.185,cant:-.031,nod:-.03,carry:.046,pump:1}
}
export const gaitFor=id=>styles[id]

// Additional arm arc, in radians, at the three drawing poses. Snow
// walks quietly, then opens her stride. The courier checks the arm
// beside his bag. Chen's fast swing already has a separate pump.
const reach={
 tsubame:[.075,.102,.046],shihu:[.081,.134,.075],
 kitsune:[.071,.155,.131],mikado:[.068,.086,.037],
 rusa:[.063,.119,.069],okami:[.054,.059,0]
}

// Running: upper arm lead, elbow fold in front, extension behind
// (radians), then how far the fingers relax on the backswing.
const strokes={
 tsubame:[.087,.099,.092,.128],shihu:[.113,.161,.118,.100],
 kitsune:[.111,.154,.154,.178],mikado:[.166,.194,.144,.155],
 rusa:[.098,.097,.159,.075],okami:[.086,.124,.089,.097]
}

// Wrist and elbow clearance from the centre line in metres, then
// extra space at rest for the apron, hoodie or loose overshirt.
const lanes={
 tsubame:[.277,.266,-.017],shihu:[.319,.307,-.031],kitsune:[.272,.260,-.015],
 mikado:[.278,.263,-.026],rusa:[.34,.324,-.048],okami:[.283,.282,-.008]
}
export function relaxedArm(w,i){
 // A gust can already have shifted the shoulders before the first
 // step. Leave room on the windward side of Xue's loose hoodie
 // through the handoff from the resting arm to the running swing.
 const id=w.car.id,wind=w.wind
 const hem=lanes[id][2]+(id==='shihu'?.046*wind.press:
  id==='kitsune'?.031*Math.max(0,(i?1:-1)*wind.side):0)
 return {hem,pole:.87+17*w.rim[i].room,bend:.415,roll:.13,curl:.297}
}
const smooth=(lo,hi,v)=>{
 const u=Math.max(0,Math.min(1,(v-lo)/(hi-lo)))
 return u*u*(3-2*u)
}

// Let the hand come towards the ribs only after it has passed the
// front of the hip. Rotate the wrist target on its shoulder sphere.
// Then choose the elbow on the circle that satisfies both bone lengths.
export function clearSwing(w,side,root,shoulder,hand,pole,a,b,yaw=w.yaw){
 const {armSpeed:k,armDrive:r,gait:g}=w
 // The thigh still swings as the feet pivot past a parked vehicle.
 // Keep some wrist clearance even after the arm swing settles.
 const mix=Math.max(smooth(.013,.31,k),.52*(w.byScooter||0))
 if(!mix)return 1
 const [wrist,elbow]=lanes[w.car.id]
 const bag=side>0&&w.car.id==='tsubame'&&!topOf('tsubame')&&(!w.mail||w.mail.carrying)
 const c=Math.cos(yaw),s=Math.sin(yaw),u=shoulder.x-root.x,v=shoulder.z-root.z
 const x=c*u-s*v+hand.x,z=side*(s*u+c*v)
 const tuck=r*smooth(.057,.491,x)
 const veer=smooth(.025,.35,Math.abs(w.anticipation)+.11*Math.abs(w.curvature))
 // A planted leg can still be out to the side after the torso has
 // finished turning. Give the passing fingers room for that thigh.
 const thigh=side<0?6:12
 const {actor,m}=w.figure
 const knee=actor.joints[thigh][0].clone().applyMatrix4(m[thigh]).sub(root)
 const across=side*(s*knee.x+c*knee.z)
 const spare=.057*smooth(.129,.246,across)*(1-smooth(.19,.37,x))
 // Wind leans the shoulders across the belt before the feet shift.
 // The upwind arm needs its own path past the waist and the mailbag.
 const crosswind=Math.max(0,side*w.wind.side)
 const target=wrist+.050*crosswind+(bag?.056:0)+spare+.037*veer*(1-tuck)-(.131+g.carry*.15)*tuck
 const span=hand.length(),old=side*hand.z
 const width=old+mix*Math.max(0,target-z-old)
 const lateral=Math.min(.61*span,width)
 const scale=Math.sqrt((span*span-lateral*lateral)/(hand.x*hand.x+hand.y*hand.y))
 hand.x*=scale;hand.y*=scale;hand.z=side*lateral
 const along=(a*a-b*b+span*span)/(2*span)
 const radius=Math.sqrt(Math.max(.0001,a*a-along*along))
 const dx=hand.x/span,dy=hand.y/span,dz=hand.z/span
 const length=Math.hypot(dx,dy)
 const lane=elbow+(bag?.034:0)+.015*veer-.029*tuck
 const out=Math.min(.73,Math.max(0,(lane-z-side*dz*along)/(radius*length)))
 const swing=Math.sqrt(1-out*out)
 pole.normalize().multiplyScalar(1-mix)
 pole.x+=mix*(dy*swing-side*dx*dz*out)/length
 pole.y-=mix*(dx*swing+side*dy*dz*out)/length
 pole.z+=mix*side*out*length
 return 1-mix*(1-tuck)*.68
}

// Vary timing over several steps. Never sample noise per rendered frame.
export function timing(g,age,side){
 const breath=age*(1.39+g.lag)+g.drive*17
 return 1+g.beat*(Math.sin(breath)+.46*Math.sin(age*4.82+breath*.3))+
   side*g.side*(.53+.35*Math.sin(age*.93))
}

// Swing around the shoulder and then the elbow. The forearm overtakes
// the shoulder near the end of a stride. The right elbow on the
// courier stays outside his bag, even when he accelerates into a turn.
export function armSwing(w,side,phase,rest,a,b){
 const {gait:g,style:s,age,armSpeed:k,armDrive:r,anticipation}=w
 const carrier=side>0&&w.car.id==='tsubame'&&!topOf('tsubame')&&(!w.mail||w.mail.carrying)
 const room=w.rim[+(side>0)].room
 const lead=side*g.side
 const act=w.acting
 const weight=act.pulse*(1-act.squeeze)
 const lag=(act.drag-act.late)*weight
 const turn=weight*(act.releaseTurn-anticipation)
 const [stroll,jog,sprint]=reach[w.car.id]
 const arc=weight*(1-.78*w.brace)*
   ((1-r)*stroll+r*(jog+(sprint-jog)*w.effort))
 // The shoulder starts the reversal. A loaded arm has a shorter
 // stroke, and both arms settle as the runner puts on the brakes.
 const [ahead,fold,extend,relax]=strokes[w.car.id]
 const free=weight*r*k*(1-.72*w.brace)*(carrier?.69:1)
 const punch=free*(.51+.28*w.lengthen+.21*w.effort+.18*w.drive)
 const pose=phase+ahead*punch-g.lag-.49*lead-.046*Math.sin(.89*age+side)
 // At an easy pace, let the elbow do some of the work. Take
 // that arc out of the shoulder and ease the wrist past the hip.
 // At full effort both joints can use their full range together.
 const easy=free*(1-w.effort)
 const reserve=.278*(fold+extend)*easy
 // Spread the reversal over the first short strides. A long stride
 // already has time to carry the hand past the hip. Keep both end
 // poses and the timing of the foot plants.
 // Ease the middle of the hand swing through the first running strides.
 // A fast roll here stacks with the arm lift as the jog takes over.
 const timing=.141-.11*w.lengthen-.089*w.effort-easy*(.047+.054*(1-w.lengthen))
  -.018*r*k*(1-.4*w.effort)
 const swing=pose-weight*timing*Math.sin(2*pose)
 const wave=side*Math.cos(swing)
 const reflex=side*Math.cos(swing-.25-.79*g.lag)
 const shift=.035*Math.sin(1.6*age+g.lag*28)+.024*Math.sin(.91*age)
 const power=(1+lead+shift)*(carrier?.78:1)
 const walk=((1.389*s.swing+.067)*wave-.092)*power
 const drive=((.394+.236*w.lengthen+.139*w.effort+.067*w.drive-.14*w.brace)*wave-.215-.043*w.lengthen-.046*w.effort+(.041-0.036*w.lengthen)*Math.sin(2*swing))*g.drive*power
 // Chen keeps a short, easy shuffle at a jog. In a sprint his rear
 // elbow clears his jacket, the opposite hand comes up to the ribs
 // and the shoulder drives the reversal before the forearm follows.
 const push=(g.pump||0)*r*(.18+.27*w.lengthen+.30*w.effort+.25*w.drive)*(1-.54*w.brace)
 // The shoulder leads the passing pose, then eases into the reach.
 // Draw the elbow past the jacket on the backstroke. Allow the wrist
 // to keep rising for the first part of the return from the front.
 const sweep=arc*power
 // A runner stops reaching down as soon as the arms take load.
 // Keep the fist in front of the waist and swing the elbow behind
 // it. Give the occupied shoulder a shorter arc beside the satchel.
 const gather=free*(1-.64*w.lengthen)*(1-.85*w.effort)
 const runTuck=gather*(.475+.62*(1.49-g.bend))
 const arm=gather*(.07*wave-.318)+walk+(drive-walk)*r-reserve*wave+push*(.302*wave-.094)+sweep*(wave-.13+.16*r*side*Math.sin(swing))
 const bend=.409+.194*reflex+g.lag*.17-.019*wave*wave
 const lift=g.bend-.236*(1-w.lengthen)+.052*w.effort+.045*w.drive-.16*w.brace+(.121+.015*w.lengthen+.058*w.effort)*reflex+.073*side*Math.sin(swing)-.035*wave*wave
 // Open the elbow behind the hip, then fold toward the ribs.
 // The hand is still rising as the upper arm starts to come back.
 const pass=side*Math.sin(swing)
 const overlap=punch*(.5*(fold-extend+(fold+extend)*wave)+(.046+.11*g.lag)*pass)
 const fore=arm+runTuck-.055*free*(1-.74*w.effort)*(.5-.5*wave)+overlap+bend+(lift-bend)*r+weight*(.068*Math.sin(swing-.45)*side+.112*side*act.sweep)
  +push*(.192-.046*reflex-.046*side*Math.sin(swing))
  +sweep*(.46*reflex+.27*side*Math.sin(swing-.17))
 const x=a*Math.sin(arm)+b*Math.sin(fore)
 const y=-a*Math.cos(arm)-b*Math.cos(fore)
 // Forearms cross inwards in front of the ribs. Leave just enough
 // space on the return for a swinging wrist to miss the hip.
 const high=.5+.5*wave
 const ease=high*high*(3-2*high)
 const space=g.carry+.54*room+push*(.047+.041*ease)+sweep*(.117-.081*ease)
 const across=space+.078*w.brace-.038*ease-r*(.019+.129*ease+.019*w.effort*ease)
 const z=side*(across+(carrier?.045*(1-ease):0))+anticipation*.027
 const neutral=relaxedArm(w,+(side>0))
 const span=Math.sqrt(a*a+b*b+2*a*b*Math.cos(neutral.bend))
 // Fade the clearance into the resting pose as the arm comes down.
 const crosswind=Math.max(0,side*w.wind.side)
 rest.z+=side*(room+.091*crosswind+neutral.hem)
 rest.setLength(span)
 const move=k*(1+.81*(1-k))
 const distance=Math.sqrt(a*a+b*b+2*a*b*Math.cos(fore-arm))
 const width=Math.max(-.41*distance,Math.min(.41*distance,z))
 const scale=Math.sqrt((distance*distance-width*width)/(x*x+y*y))
 rest.x+=(scale*x-rest.x)*move
 rest.y+=(scale*y-rest.y)*move
 rest.z+=(width-rest.z)*move
 // A braking arm moves past the hip and settles. Keep the rest length
 // so the shoulder and wrist are never pulled apart by the follow-through.
 // Interpolating only the endpoints makes an arc take a shortcut
 // through the chest. Keep the elbow unfolding through the rear swing.
 const radius=span+(distance-span)*move
 const follow=.16*lag+.065*turn*side-.047*weight*act.roll*side
 rest.x-=.6*follow
 rest.z+=.038*turn+.013*side*weight*Math.sin(.83*age+g.shift*8)
 rest.setLength(radius)
 const flick=weight*k*side*Math.sin(swing-.56)
 // Relax the fingers on the way back. Carry the palm in line with
 // the forearm on the upswing, keeping some rotation about the wrist.
 const release=.5-.5*side*Math.cos(swing-.24)
 return {angle:(fore-.26)*move-.063*flick-follow+free*(.055*pass-.049*wave),
  limit:.34-free*(.159+.028*wave),
  tilt:.067*flick+.063*turn,roll:side*(neutral.roll*(1-k)+.078*weight*wave*k+.076*lag+free*.086*pass),
  pole:side*(neutral.pole*(1-r)+(.31+4.07*room)*r+.22*k*(1-r)),
  pump:push+(1-push)*r*weight*(.33+.46*w.lengthen),
  gather:free*(.4+.12*w.lengthen+.13*w.effort+.12*w.drive)*(1-.65*release),
  curl:neutral.curl*(1-k)+.13*k+gather*(.058-.019*reflex)-free*relax*release+(.239+.048*reflex+.025*side+(.389+.038*g.drive+.025*wave)*r)*k+
   .059*weight*(1+Math.sin(1.67*age+side))*(1-.71*k)}
}
