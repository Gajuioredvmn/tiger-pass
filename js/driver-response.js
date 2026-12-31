import {handsAtRim,upshiftWithin,lightingBusy} from './routine.js'

// Recorded on the simulation clock for both seats. None of the responses
// below writes steering input, tyre force, grip, collision or vehicle speed.
const sat=x=>Math.min(1,Math.max(0,x))
const rise=(a,b,x)=>{const f=sat((x-a)/(b-a));return f*f*(3-2*f)}
const pulse=(age,a,b,c)=>rise(0,a,age)*(1-rise(b,c,age))
const delay={tsubame:.52,shihu:.73,kitsune:.61,mikado:.67,rusa:.8,okami:.48}

// Only continuous values go into the 60 Hz recording. Avoid timing
// offsets from a different seat, a camera cut or a replay seek.
export const recordedResponse=['vent','button','spray','blink','recoil','rack','left','right',
 'vibration','thrust','hold','sigh','glance','tension','apex','drift','lift','seal',
 'puffAir','puffBend','draftTurn','flank','passAhead','passBehind']

export function windowRequested(c){
 if(c.windowChoice)return c.windowChoice>0
 const s=c.response
 // Once the switch has reversed, a second tap means reverse again,
 // even when the pane still has a long way to travel.
 if(s?.pressAt>=0&&s.time<s.lowerAt+1.05)return !!s.open
 return !!s?.open||c.glassOpen>.25||s?.vent>.25
}

export function windowWaiting(c){
 const choice=c.windowChoice
 if(!choice)return false
 const s=c.response
 return (choice>0)!==!!s?.open||s?.pressAt>=0&&s.time<s.lowerAt
}

// Positive and negative are explicit requests for this run. A fresh
// set of cars starts in automatic. Do not open on the countdown itself.
export function toggleWindow(c){
 c.windowChoice=windowRequested(c)?-1:1
 return c.windowChoice
}

function motor(s,c,now,dt,rain,automatic){
 const speed=c.spd||0
 const soaked=now<s.sprayAt+2.8
 // Already latched one-touch motors keep travelling during a close
 // pass. Only water against the glass calls for an emergency close.
 const danger=soaked||s.hold>.42
 // shT ends when the gear engages, before the hand reaches the rim.
 // A queued shift must wait for the crossing wrist or window hand,
 // then travel to the lever, engage the gear and return to the rim.
 // Reserve that time on the simulation clock, independent of the renderer.
 const crossed=Math.abs(c.steerA||0)>.075||Math.abs(c.beta||0)>.075
 if(crossed)s.lastTurn=now
 if(c.shT||c.hs){
  // On a fast reversal the rack can be straight before the hands are.
  const pad=crossed?.42:now-s.lastTurn<.32?.18:0
  s.stickUntil=now+.69
  s.handFree=Math.max(s.handFree||0,s.stickUntil+pad)
 }
 // A pending lever cannot start its travel while one hand is busy.
 // Count the lever stroke from the release of the prop, even if the
 // transmission has already engaged the new gear by then.
 if(c.shT||c.hs||s.queuedLever){
  const busy=lightingBusy(c)||c.activity!=='beat'&&c.activity!=='cuff'&&
   !handsAtRim(c.sp.id,c.activity,c.actTime,c.roadGesture)
  s.queuedLever=busy||s.button>.01||now<s.switchUntil
  if(s.queuedLever)s.handFree=Math.max(s.handFree,now+.73)
 }
 // Let the right hand make a small correction during a tap without
 // yanking the left wrist back. Keep both hands for a slide or braking.
 const tapping=now-s.pressAt<.81
 // The transmission can finish while the wrist is still returning from
 // the lever or the far rim. Do not commit a click during that return.
 const settling=c.windowChoice?!!c.routine&&now-s.lastTurn<.19:now<c.routine?.switchReady
 const landed=!(now<s.handFree||settling)
 const free=landed&&handsAtRim(c.sp.id,c.activity,c.actTime,c.roadGesture,tapping)
 const extended=!!c.windowChoice||tapping
 const handsSafe=free&&!lightingBusy(c)&&!c.roadExit&&!c.flick&&!c.shT&&!c.scr&&!soaked&&
  Math.abs(c.steerA||0)<(tapping?.059:extended?.044:.032)&&
  Math.abs(c.beta||0)<(extended?.093:.08)&&Math.abs(c.r||0)<(extended?.33:.29)&&
  ((c.brk||0)<(extended?.16:.11)||speed<.7)&&Math.abs(c.ay||0)<(extended?7:5.6)
 const request=c.windowChoice||0
 // Before a dry draw, queue the same switch as an ordinary window request.
 // Leave time for the pane to clear the elbow before tapping off ash.
 const ash=c.sp.id==='okami'&&c.handRoutine?.ashDue
 if(ash&&!rain&&!request&&!soaked){
  if(!s.open)s.due=Math.min(s.due,ash-1.45)
  else s.until=Math.max(s.until,ash+2.86)
 }
 const closing=request?request<0:s.open&&!c.flick&&now>=s.until-.31
 // A driver resting an elbow on a lowered window has to bring it in
 // before touching the switch. Record that intent for both cameras.
 if(!closing&&s.open&&s.pos>.6&&(c.cruise||c.calm>.5||c.flick))s.elbowUntil=now+.27
 // An automatic tap takes .81 s out and back. If the other hand
 // will be needed for an upshift, leave the request pending. Never
 // cancel a press in progress on a prediction. A deliberate window
 // command and a splash close keep their original priority.
 const reserve=automatic&&!request&&!tapping&&handsSafe&&
  (closing||!s.open&&now>=s.due)&&c.ax>.15&&c.thr>.12&&upshiftWithin(c,.86)
 const calm=!danger&&!reserve&&(!c.passing||request||tapping)&&handsSafe&&!(closing&&now<s.elbowUntil)
 // Wait for a hand, even after a string of hairpins. The only
 // motor-only close is the anti-splash response. Manual taps queue
 // the same hand movement while the race continues.
 if(request){
  const lower=request===1&&!soaked
  if(soaked){
   s.open=false
   s.pressAt=-10
   s.lowerAt=now
  }else if(!!s.open!==lower&&calm&&now-s.pressAt>.81){
   s.open=lower
   if(lower)s.height=.94
   s.pressAt=now
   s.lowerAt=now+.32
  }
 }else if(s.open){
  if(soaked||now>=s.until&&calm&&!c.roadGesture&&!c.flick){
   s.open=false
   s.pressAt=soaked?-10:now
   s.lowerAt=now+(soaked?0:.32)
   s.due=now+(soaked?4.5:rain?22:17)+(delay[c.sp.id]||1.7)
  }
 }else if(calm&&speed>2.5&&now>=s.due){
  s.open=true
  s.height=rain?.426:.94
  s.pressAt=now
  s.lowerAt=now+.32
  s.until=s.lowerAt+(rain?3.55:5.25)
 }
 // Once the fingers are on their way, a rival drawing alongside is
 // not a reason to miss the switch. Interrupt for an actual manoeuvre.
 // If a real manoeuvre interrupts before contact, don't count a brief
 // twitch as a press. Requeue the automatic glass during the next gap.
 if(!handsSafe||!calm&&now-s.pressAt<.15){
  if(!soaked&&s.pressAt>=0&&now<s.lowerAt){
   s.open=!s.open
   if(!request)s.due=now
   s.lowerAt=now
  }
  s.pressAt=-10
 }
 const hand=pulse(now-s.pressAt,.32,.43,.81)
 // A brief spring return if a shift/turn interrupts the press.
 s.button=Math.max(hand,s.button-dt*6.8)
 // The switch springs back faster than the wrist. Reserve the return
 // even when a sharp correction has just cancelled the voltage pulse.
 if(s.button>0)s.switchUntil=Math.max(s.switchUntil||0,now+s.button/3.2+.025)
 s.seal=soaked||closing||!s.open&&(hand>0||s.pos>0)?1:0
 const waiting=now<s.lowerAt&&!soaked
 // Latch the height with the switch. A queued close while cornering
 // must not turn the rain opening into a full opening first.
 const goal=waiting?s.pos:s.open?s.height:0
 const speedLimit=soaked?1.47:goal>s.pos?1.04:.94
 s.pos+=Math.max(-speedLimit*dt,Math.min(speedLimit*dt,goal-s.pos))
 s.vent=rise(0,1,s.pos)
}

// Air through the left window. A stopped car has no ram pressure.
// Keep the physical aperture separate from the damper on the recirculation.
export function windowDraft(speed,opening){
 const v=sat((speed-1.5)/34.5)
 return opening*v*(.68+.32*v)
}
function smokeFlow(s,c,dt,rain){
 if(c.sp.id!=='okami'){
  s.puffAir=s.puffBend=s.draftTurn=0
  return
 }
 // A dry drag also holds the pane down while the left hand is at
 // the lips. Follow that opening on the race clock, even off camera.
 const drag=c.roadGesture||0
 const vent=!s.seal&&!rain&&!c.roadExit&&drag>0&&drag<6.28
 const gap=Math.max(s.vent,vent?rise(0,.96,drag):0)
 const side=Math.tanh((c.beta||0)*2.4-(c.r||0)*.48-(c.ay||0)*.052)
 const wind=windowDraft(c.spd||0,gap)
 s.draftTurn=(s.draftTurn||0)+(side-(s.draftTurn||0))*(1-Math.exp(-dt*6.8))
 // Integral since the last exhale. Closing the window removes the
 // source of the air jet, it cannot reel an old cloud back to the lips.
 const age=Math.max(0,c.exhaleTime||0)
 if(!s.lastPuff||age<s.lastPuff||!age){
  s.puffAir=s.puffBend=0
  s.wake=wind
 }
 if(age>0){
  s.wake+=(wind-s.wake)*(1-Math.exp(-dt*(wind>s.wake?7:3.6)))
  const advect=Math.min(dt,age)*s.wake
  s.puffAir+=advect
  s.puffBend+=advect*s.draftTurn
 }
 s.lastPuff=age
}

// A narrow gap is not itself a change of position. Establish the order on
// one side first, cross a dead band, and discard teleports or a respawn.
function order(c,other,s,now,dt,gap,shoulder){
 const valid=Number.isFinite(gap)&&c.spd>8&&other.spd>5
 const step=Math.max(.004,Math.min(.13,dt))
 const changed=s.other!==other?.resetId||!valid||!Number.isFinite(s.prevGap)||
  Math.abs(s.prevGap-gap)>1.35+Math.abs((c.spd||0)-(other?.spd||0))*step*2
 const order=!valid||Math.abs(gap)<.73?0:Math.sign(gap)
 if(changed){
  s.rank=order;s.took=s.lost=-9;s.side=0
 }else if(order&&s.rank!==order){
  if(s.rank&&Math.abs(gap)<5.3&&shoulder<5.7){
   if(order===-1)s.took=now
   else s.lost=now
   s.side=Math.sign((other.d||0)-(c.d||0))||s.side
  }
  s.rank=order
 }
 s.prevGap=gap;s.other=other?.resetId
 const alongside=valid?(1-rise(1.1,5.5,Math.abs(gap)))*(1-rise(3.7,5.6,shoulder)):0
 const target=alongside*Math.tanh(((other?.d||0)-(c.d||0))*1.4)
 s.flank=(s.flank||0)+(target-(s.flank||0))*(1-Math.exp(-step*10.5))
 // Eyes follow the other window first. The face and the upper torso only
 // relax once the pass sticks. A quick counter-pass retires the first beat.
 const clear=1-.64*Math.max(s.drift,s.spray||0)
 const win=clear*pulse(now-s.took,.39,.79,1.87)
 const miss=clear*pulse(now-s.lost,.21,.47,1.63)
 const damp=1-Math.exp(-step*17)
 s.passAhead=(s.passAhead||0)+((s.took>s.lost?win:0)-(s.passAhead||0))*damp
 s.passBehind=(s.passBehind||0)+((s.lost>s.took?miss:0)-(s.passBehind||0))*damp
}
function response(c,other,i,events,now,dt,rain,automatic){
 const id=c.sp.id,speed=c.spd||0
 let s=c.response
 if(!s||s.id!==id||s.reset!==c.resetId||s.time>now||!Number.isFinite(s.time)){
  s=c.response={id,reset:c.resetId,due:now+(delay[id]||1.7),pos:0,pressAt:-10,
   sprayAt:-10,gripAt:-10,seamAt:-10,scare:-10,glanceAt:-10,relax:-10,
   thrust:0,shaft:0,prevBoost:c.boost||0,lastLook:-10,button:0,hold:0,glance:0}
 }
 s.time=now
 let hit=0
 for(const e of events){
  if((e.w||0)!==i&&e.t!=='hit')continue
  if(e.t==='surf'||e.t==='onto'&&e.k===5&&e.v>=4){
   s.sprayAt=now
   s.drench=e.t==='surf'?Math.max(.65,sat(e.v)):.45+.43*rise(4,24,e.v)
  }
  if(e.t==='surface'||e.t==='plate'){
   s.seamAt=now
   s.seam=(e.part==='joint'?.16:e.part==='grate'?.74:e.t==='plate'?.57:.40)*rise(2,23,e.v??speed)
   s.pan=e.pan||0
  }
  if(e.t==='grip'){s.gripAt=now;s.force=sat(e.force);s.side=e.side||1}
  if(e.t==='wall'||e.t==='hit'||e.t==='near')hit=Math.max(hit,sat(.4+(e.v||0)*.12))
 }
 const wet=now-s.sprayAt,load=now-s.gripAt,bounce=now-s.seamAt
 s.spray=(s.drench||0)*pulse(wet,.055,.14,.59)
 s.blink=(s.drench||0)*pulse(wet,.046,.115,.23)
 s.recoil=(s.force||0)*pulse(load,.039,.072,.29)
 const hook=(s.side||0)*(s.force||0)*Math.sin(39*load)*Math.exp(-14*load)
 const bump=(s.seam||0)*Math.sin(61*bounce)*Math.exp(-20*bounce)
 const wheel=i=>sat((c.w?.[i]?.floatK||0)+.32*(c.w?.[i]?.pool||0))
 const left=wheel(0),right=wheel(1)
 const water=(right-left)*rise(5,18,speed)
 const wheelPulse=Math.sin(now*46)*.52+.48*Math.sin(now*72)
 const traction=rise(0,.84,c.thr||0)*(c.shT>0?0:1)
 const rpm=rise(800,c.sp.eng?.red||7600,c.rpm||0)
 // Frequencies here are steering-column resonances, not crank speeds.
 // Keep them below 12 Hz, including at the rotary's red line.
 const hz=id==='mikado'?8+3.6*rpm:id==='rusa'?3.2+2.4*rpm:
  id==='kitsune'?5.4+2.7*rpm:id==='okami'?3.6+2.1*rpm:4.5+2.2*rpm
 s.shaft=(s.shaft+2*Math.PI*hz*dt)%(Math.PI*2)
 const wave=Math.sin(s.shaft)
 const amp=id==='mikado'?.14+.79*rpm*rpm:id==='rusa'?.32+.34*rpm:
  id==='okami'?.23+.27*traction:id==='tsubame'?.11+.22*rpm:
  id==='kitsune'?.12+.21*rpm+.08*sat(c.boost||0):.13+.29*rpm
 s.vibration=wave*amp*rise(250,980,c.rpm||0)
 const spool=sat(((c.boost||0)-s.prevBoost)/Math.max(.001,dt)*.38)
 s.prevBoost=c.boost||0
 const thrust=id==='kitsune'?traction*(.56*s.prevBoost+.44*spool):0
 s.thrust+=(thrust-s.thrust)*(1-Math.exp(-dt*(thrust>s.thrust?19:6)))
 const pull=id==='shihu'?.021*traction*rise(1,6,c.ax||0)*(1-.54*rpm):0
 const weight=id==='okami'?.79:id==='tsubame'?1.18:1
 s.rack=weight*(.028*hook+.012*water+.005*s.vibration)+pull
 const jolt=(side,pool)=>weight*bump*(1+side*(s.pan||0))+side*hook*.72+
   pool*(.34+.54*wheelPulse)+side*.19*s.vibration+side*pull*11
 s.left=jolt(-1,left);s.right=jolt(1,right)
 // A close pass, a slide and a wave have distinct attack and release.
 const gap=Number.isFinite(other?.s-c.s)?other.s-c.s:Infinity
 const closing=(other?.spd||0)-speed
 const shoulder=Math.abs((other?.d||0)-(c.d||0))
 const near=Math.abs(gap)<5.2&&shoulder<2.75&&Math.abs(closing)>2&&speed>9
 const threat=Math.max(hit,s.spray,near?.91:0,c.scr||0)
 s.drift=rise(.067,.26,Math.abs(c.beta||0))*rise(5,17,speed)
 order(c,other,s,now,dt,gap,shoulder)
 const corner=Math.max(s.drift,rise(4.2,12,Math.abs(c.ay||0)))
 if(threat>.38)s.scare=now
 const tense=threat>.38||corner>.60
 if(tense)s.wound=true
 else if(s.wound&&corner<.29&&now-s.scare>.23){s.relax=now;s.wound=false}
 s.hold=1-rise(.06,.41,now-s.scare)
 s.sigh=tense?0:pulse(now-s.relax,.32,.54,1.56)
 s.tension=Math.max(corner,s.hold)
 if(speed>6&&gap<-.6&&gap>-28&&Math.abs(c.ay||0)<6&&!s.hold&&
    now-s.lastLook>(id==='tsubame'?1.74:3.65)&&(closing>1.4||gap>-8.5)){
  s.glanceAt=s.lastLook=now
 }
 s.glance=pulse(now-s.glanceAt,.092,.204,.42)*(1-s.hold)
 const tr=c.tr
 let apex=0
 if(id==='okami'&&tr?.at&&tr.k&&speed>6){
  apex=rise(.003,.017,Math.abs(tr.at(tr.k,c.s+Math.min(36,speed*.96))))
 }
 s.apex=(s.apex||0)+(apex-(s.apex||0))*(1-Math.exp(-dt*9))
 s.lift=(.017*s.spray+.007*s.hold+.004*s.recoil-.006*s.sigh)*(id==='okami'?.82:1)
 motor(s,c,now,dt,rain,automatic)
 smokeFlow(s,c,dt,rain)
}

export function driversStep(cars,events,now,dt,rain,playerAuto=false){
 for(let i=0;i<cars.length;i++)response(cars[i],cars[1-i],i,events,now,dt,rain,i!==0||playerAuto)
}
