// Recorded on the simulation clock for both seats. None of the responses
// below writes steering input, tyre force, grip, collision or vehicle speed.
const sat=x=>Math.min(1,Math.max(0,x))
const rise=(a,b,x)=>{const f=sat((x-a)/(b-a));return f*f*(3-2*f)}
const pulse=(age,a,b,c)=>rise(0,a,age)*(1-rise(b,c,age))
const delay={tsubame:.52,shihu:.73,kitsune:.61,mikado:.67,rusa:.8,okami:.48}

// Only continuous values go into the 60 Hz recording. Avoid timing
// offsets from a different seat, a camera cut or a replay seek.
export const recordedResponse=['vent','button','spray','blink','recoil','rack','left','right',
 'vibration','thrust','hold','sigh','glance','tension','apex','drift','lift','seal']

export function windowRequested(c){
 if(c.windowChoice)return c.windowChoice>0
 return !!c.response?.open||c.glassOpen>.25||c.response?.vent>.25
}

// Positive and negative are explicit requests for this run. A fresh
// set of cars starts in automatic. Do not open on the countdown itself.
export function toggleWindow(c){
 c.windowChoice=windowRequested(c)?-1:1
 return c.windowChoice
}

function motor(s,c,now,dt,rain){
 const speed=c.spd||0
 const soaked=now<s.sprayAt+2.8
 // Already latched one-touch motors keep travelling during a close
 // pass. Only water against the glass calls for an emergency close.
 const danger=soaked||s.hold>.42
 // shT ends when the gear engages, before the hand reaches the rim.
 if(c.shT||c.hs)s.stickUntil=now+.69
 const free=(!s.stickUntil||now>=s.stickUntil)&&(!c.activity||c.activity==='pop'&&c.actTime>=1.84&&c.actTime<4.78)
 const handsSafe=free&&!c.roadGesture&&!c.flick&&!c.shT&&!c.scr&&!soaked&&
  Math.abs(c.steerA||0)<.032&&Math.abs(c.beta||0)<.08&&Math.abs(c.r||0)<.29&&
  ((c.brk||0)<.11||speed<.7)&&Math.abs(c.ay||0)<5.6
 const calm=!danger&&handsSafe
 const request=c.windowChoice||0
 if(request!==s.choice){
  s.choice=request
  s.queued=now
 }
 // A one-touch request can arrive during a shift, a counter-steer,
 // or at a standstill. Let the hands finish first. After a long
 // corner the motor may run without taking a hand off the wheel.
 if(request){
  const lower=request===1&&!soaked
  if(soaked){
   s.open=false
   s.queued=now
   s.pressAt=-10
  }else if(!!s.open!==lower&&(calm||now-s.queued>1.5)){
   s.used=true
   s.open=lower
   s.pressAt=calm?now:-10
   s.lowerAt=now+(calm?.32:0)
  }
 }else if(now>=s.due&&speed>2.5&&!soaked&&!s.open){
  // Use a quiet interval for the switch. A long series of corners
  // can delay the hand, but it must not keep the window sealed.
  if(calm||now>s.due+3.15){
   s.open=s.used=true
   s.pressAt=calm?now:-10
   s.lowerAt=now+(calm?.32:0)
   s.until=s.lowerAt+(rain?3.55:5.25)
  }
 }
 if(!request&&s.open&&(soaked||now>=s.until)){
  s.open=false
  s.due=now+(soaked?4.5:rain?29:21)+(delay[c.sp.id]||1.7)
 }
 // Once the fingers are on their way, a rival drawing alongside is
 // not a reason to miss the switch. Interrupt for an actual manoeuvre.
 // If a real manoeuvre interrupts before contact, don't count a brief
 // twitch as a press. Requeue the automatic glass during the next gap.
 if(!handsSafe||!calm&&now-s.pressAt<.15){
  if(!request&&s.pressAt>=0&&now-s.pressAt<.32&&s.open){
   s.open=false
   s.used=false
  }
  s.pressAt=-10
 }
 const hand=pulse(now-s.pressAt,.32,.43,.81)
 // A brief spring return if a shift/turn interrupts the press.
 s.button=Math.max(hand,s.button-dt*6.8)
 s.seal=soaked||request<0?1:0
 const waiting=request&&now<s.lowerAt&&!soaked
 const goal=waiting?s.pos:s.open&&now>=s.lowerAt?(rain&&!request?.426:.94):0
 const speedLimit=soaked?1.47:goal>s.pos?1.04:.94
 s.pos+=Math.max(-speedLimit*dt,Math.min(speedLimit*dt,goal-s.pos))
 s.vent=rise(0,1,s.pos)
}

function response(c,other,i,events,now,dt,rain){
 const id=c.sp.id,speed=c.spd||0
 let s=c.response
 if(!s||s.id!==id||s.reset!==c.resetId||s.time>now||!Number.isFinite(s.time)){
  s=c.response={id,reset:c.resetId,choice:0,due:now+(delay[id]||1.7),pos:0,pressAt:-10,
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
   s.seam=(e.part==='joint'?1:e.part==='grate'?.74:e.t==='plate'?.57:.40)*rise(2,23,e.v??speed)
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
 motor(s,c,now,dt,rain)
}

export function driversStep(cars,events,now,dt,rain){
 for(let i=0;i<cars.length;i++)response(cars[i],cars[1-i],i,events,now,dt,rain)
}
