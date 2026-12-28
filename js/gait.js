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
 const carrier=side>0&&w.car.id==='tsubame'&&(!w.mail||w.mail.carrying)
 const room=w.rim[+(side>0)].room
 const lead=side*g.side
 const act=w.acting
 const weight=act.pulse*(1-act.squeeze)
 const lag=(act.drag-act.late)*weight
 const turn=weight*(act.releaseTurn-anticipation)
 // A slight hold at each end of the arm arc, followed by a faster
 // passing pose. The hand keeps moving after the elbow changes course.
 const swing=phase-g.lag-.49*lead-.046*Math.sin(.89*age+side)
   -weight*(.099-0.078*w.lengthen)*Math.sin(2*(phase-g.lag))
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
 const arm=walk+(drive-walk)*r+push*(.302*wave-.094)
 const bend=.409+.194*reflex+g.lag*.17-.019*wave*wave
 const lift=g.bend-.236*(1-w.lengthen)+.052*w.effort+.045*w.drive-.16*w.brace+(.121+.015*w.lengthen+.058*w.effort)*reflex+.073*side*Math.sin(swing)-.035*wave*wave
 const fore=arm+bend+(lift-bend)*r+weight*(.068*Math.sin(swing-.45)*side+.112*side*act.sweep)
  +push*(.192-.046*reflex-.046*side*Math.sin(swing))
 const x=a*Math.sin(arm)+b*Math.sin(fore)
 const y=-a*Math.cos(arm)-b*Math.cos(fore)
 // Forearms cross inwards in front of the ribs. Leave just enough
 // space on the return for a swinging wrist to miss the hip.
 const high=.5+.5*wave
 const ease=high*high*(3-2*high)
 const space=g.carry+.54*room+push*(.047+.041*ease)
 const across=space+.078*w.brace-.038*ease-r*(.019+.129*ease+.019*w.effort*ease)
 const z=side*(across+(carrier?.045*(1-ease):0))+anticipation*.027
 const span=Math.sqrt(a*a+b*b+2*a*b*Math.cos(.31))
 rest.z+=side*room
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
 return {angle:(fore-.26)*move-.063*flick-follow,
  tilt:.067*flick+.063*turn,roll:side*(.078*weight*wave*k+.076*lag),
  pole:side*((.21+16*room)*(1-r)+(.31+4.07*room)*r+.22*k*(1-r)),pump:push,
  curl:.13+(.239+.048*reflex+.025*side+(.389+.038*g.drive+.025*wave)*r)*k+
   .059*weight*(1+Math.sin(1.67*age+side))*(1-.71*k)}
}
