// Radians above the 9 / 3 line, left and right. The last two numbers give
// the braced target on each side. Allow the driver to keep some asymmetry.
// Kept low, about a quarter past nine: with the hands up at ten and two both
// arms look propped up from the driver's own eyes. The right one sits a touch
// lower than the left, on its way to the lever, which then stays in sight.
export const wheelStyle={
 tsubame:[.19,-.09,.26,.17],
 shihu:[.31,-.15,.29,.16],
 kitsune:[.14,-.07,.24,.18],
 mikado:[.28,-.12,.27,.17],
 rusa:[.24,-.10,.27,.17],
 okami:[-.12,-.18,.24,.17]
}
// Where the palms rest while he sits down and shuts the door (boarding.js).
export const parkedHold={
 tsubame:[.55,.62],shihu:[.598,-.168],kitsune:[.26,.26],
 mikado:[.312,.535],rusa:[.414,.414],okami:[-.164,-.213]
}
// Pitch and roll of the palm about the leather, followed by elbow flare.
// Measured against each shoulder / upper arm / forearm in the seat.
export const wristRest={
 tsubame:[[.886,-.496,.277],[.851,-.341,.546]],
 shihu:[[.777,-.497,.277],[.624,.162,.191]],
 kitsune:[[.796,-.192,.277],[.767,-.093,.407]],
 mikado:[[.843,-.235,.277],[.796,-.375,.413]],
 rusa:[[.838,-.212,.277],[.828,-.088,.411]],
 okami:[[.691,.213,.225],[.673,.219,.151]]
}

const clamp01=x=>Math.min(1,Math.max(0,x))
const ease=x=>x*x*x*(x*(x*6-15)+10)
const lead={tsubame:0,shihu:1,kitsune:1,mikado:1,rusa:0,okami:0}

// The driver sees the upcoming curve even on a straight approach. Compare
// both half arcs too, so an S bend doesn't cancel out its own approach.
function ahead(car){
 const road=car?.tr,s=car?.s,speed=car?.spd||0
 if(speed<7||!road?.th_||!Number.isFinite(s))return 0
 const reach=Math.min(42,.86*speed)
 const a=road.th_(s),b=road.th_(s+.5*reach),c=road.th_(s+reach)
 const delta=x=>Math.atan2(Math.sin(x),Math.cos(x))
 const ab=delta(b-a),bc=delta(c-b)
 return (Math.abs(ab)>.035?ab:bc)*speed*speed*2/reach
}

// Keep the same contact points in the cabin and the exterior rig. No
// change to rack torque, turn angle, arm proportions or the reach solver.
// Transfer one sliding heel at a time. Never lift both hands to change grip.
export function rimRoutine(cab,o,dt,busy){
 const id=o.habit||o.car?.sp?.id,style=wheelStyle[id]
 if(!style)return null
 const car=o.car
 const steering=Math.abs(cab.st),v=Math.abs(cab.stVelocity||0)
 const slip=Math.abs(car?.beta||o.beta||0)
 const side=Math.abs(o.ay||car?.ay||0)
 const anticipation=ahead(car)
 const load=Math.max(-(o.ax||car?.ax||0)/4.6,(car?.brk||0)*2,
  Math.abs(anticipation)/4.7,side/4.8,slip/.071,steering/.47,
  Math.min(steering/.117,v/2.65),cab.glide*2,(o.posture?.shock||0)*2.25)
 const urgent=load>=1||!!cab.phase
 if(!cab.styleMove||cab.styleMove.id!==id||cab.cutHands){
  const held=urgent||Math.abs(o.steer||0)>.62
  cab.styleMove={id,from:lead[id],commit:held,release:0,t:held?2:0,
   left:{},right:{}}
 }
 const g=cab.styleMove,h=Math.min(.1,dt)
 // tired arms let the hands slide down the rim (at-ease.js)
 const low=cab.easing?.sag||[0,0],was=g.low||(g.low=[...low])
 // Hysteresis: wait for the entire chassis and column to settle, not
 // just zero steering in the middle of a countersteer.
 if(urgent){
  g.commit=true;g.release=0
  if(g.t===0){
   const turn=cab.st||anticipation
   g.from=id==='okami'&&turn?+(turn>0):lead[id]
  }
 }else if(load<.56&&!busy&&!cab.feeding&&cab.grab<.1){
  g.release+=h
  if(g.release>1.04)g.commit=false
 }else g.release=0
 // When shuffling the hands, their height belongs to the contact
 // on the rim. Wait until the column is centred to change styles.
 const parked=cab.shuffling||cab.onRack&&(steering>.40||cab.slipContact||cab.passHold&&(steering>.045||v>.25))
 if(!busy&&!cab.phase&&!cab.feeding&&!parked){
  // A low hold traverses nearly a radian. Slow that return stroke
  // down so it settles with the same ease as a small grip adjustment.
  const distance=Math.max(Math.abs(style[2]-style[0]-low[0]),Math.abs(style[3]-style[1]-low[1]))
  const rate=g.commit?Math.min(6,3.55+Math.max(0,load-1)*1.29):-Math.min(2.2,1.48/distance)
  const next=g.t+h*rate
  g.t=g.t<1&&next>1||g.t>1&&next<1?1:Math.min(2,Math.max(0,next))
 }
 // In an unexpected snap turn each hand can join the normal grip on
 // its existing crossover. The crossover itself always has priority.
 if(!cab.onRack&&Math.abs(cab.phase)>=1)g.t=2
 for(let j=0;j<2;j++){
  const hand=j===0?g.left:g.right
  const t=clamp01(g.t-(g.from===j?0:1))
  const from=style[j]+low[j],span=style[2+j]-from
  hand.angle=from+span*ease(t)
  hand.slide=busy||cab.phase||parked?0:16*t*t*(1-t)*(1-t)*Math.min(1,Math.abs(span)*2.5)+(h>0&&!busy?Math.min(.55,Math.abs(low[j]-was[j])/h*.9)*(1-t):0)
  was[j]=low[j]
 }
 return g
}
