import {limit,rise,mix} from './driver-manner.js'

// Conditioning is independent of body size, gait frequency and top
// speed. Threshold in seconds of sustained all-out work, rest rate,
// expansion, time to draw breath, release, timbre, voice offset.
const profiles={
 tsubame:[8.2,1.13,.97,1.06,2.22,'low',1.066],
 shihu:  [5.6,.84,1.08,1.23,2.38,'soft',.946],
 kitsune:[7.3,1.05,.88,1.15,2.30,'soft',1.067],
 mikado: [6.8,.93,1.01,1.08,2.17,'low',1.028],
 rusa:   [10.4,1.31,.93,1.18,2.41,'low',.862],
 okami:  [4.5,.76,1.13,1.31,2.64,'low',.916]
}
const follow=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt))

export class RunnerBreath{
 constructor(id){
  const [threshold,rest,range,draw,release,tone,pitch]=profiles[id]
  Object.assign(this,{threshold,rest,range,draw,release,tone,pitch})
  this.debt=this.need=this.effort=this.pant=this.recover=0
  this.open=this.lift=this.bow=this.close=this.drop=this.hold=0
  this.deep=this.audible=false
  this.cycle=this.count=this.clock=this.still=0
  this.period=1
 }
 play(w,kind,force){
  // Sample the last drawn mouth, never a foot contact or the parked
  // car. No additional pose solve is needed when a breath starts.
  const at=w.figure.mouth().applyMatrix4(w.space)
  this.audible=kind!=='stop'
  w.event('breath',at,{kind,tone:this.tone,pitch:this.pitch,force,take:this.count})
 }
 advance(w,dt){
  const free=!w.auto&&!w.enter
  const moving=w.input.lengthSq()>.0169&&w.portrait===0
  const speed=w.travelSpeed
  const pace=free?limit(speed/(w.gait.sprint*(1-w.wind.drag))):0
  // Only distance covered counts. Holding the stick against a wall,
  // being pushed by traffic or orbiting a portrait cannot build debt.
  const work=rise(.156,.39,pace)*(.066+.934*pace**1.62)
  this.effort=follow(this.effort,work,work>this.effort?2.3:1.32,dt)
  const exertion=work*(1+.12*w.wind.press)
  const rest=this.rest*(1-rise(.13,.375,pace))
  this.debt=limit(this.debt+dt*(exertion-rest),0,this.threshold+9)
  const heavy=rise(this.threshold-.85,this.threshold+3.1,this.debt)
  this.pant=follow(this.pant,heavy,1.9,dt)
  // A brief sprint warrants one sigh. A long run or successive
  // accelerations leave the runner out of breath for longer.
  if(moving&&free){
   const hard=rise(.66,.93,pace)
   this.need=limit(this.need+dt*(2.38*hard-.67*(1-hard)))
   this.need=Math.max(this.need,rise(.5,1,this.debt/this.threshold))
  }
  const braking=!moving&&free&&this.need>.44
  const ready=braking&&speed<.078&&w.velocity.lengthSq()<.0064&&!w.swing&&!w.landing
  this.still=ready?this.still+dt:0
  this.hold=braking||this.deep
  if(!free||moving&&this.deep){
   if(this.audible)this.play(w,'stop',0)
   this.deep=this.hold=false
   this.need=this.cycle=this.still=0
  }
  // Wait for the last shift of support. Do not race a second action
  // for the arms while the runner is still finding their balance.
  if(!this.deep&&this.still>.072){
   this.depth=limit(.59+.41*this.need)
   this.need=this.clock=this.cycle=0
   this.deep=true
   this.play(w,'in',this.depth)
  }
  let lift=0,bow=0,open=0,close=0,drop=0
  const p=this.pant
  if(this.deep){
   const release=this.draw+.141,last=this.clock
   this.clock+=dt
   const t=this.clock
   if(last<release&&t>=release)this.play(w,'out',this.depth)
   const draw=rise(.018,this.draw,t),out=rise(0,this.release,t-release)
   // Raise the chin after the ribs open, then soften the knees and
   // let the eyes close briefly as the air leaves. Return slowly.
   const down=rise(release-.054,release+.63*this.release,t)
   const end=1-rise(release+.50*this.release,release+this.release+.48,t)
   const air=draw*(1-out)
   const sigh=rise(release-.075,release+.287,t)*(1-out)
   const gasp=rise(.009,.28,t)*(1-rise(.72*this.draw,release+.09,t))
   const d=this.depth*this.range
   lift=d*air
   bow=d*(.39*(1-draw)+down*end)
   open=d*(.33*gasp+.46*sigh+.098*air)
   close=rise(release-.09,release+.24,t)*(1-rise(release+.37,release+1.19,t))
   drop=d*sigh
   if(t>=release+this.release+.49){
    this.deep=false
    this.cycle=0
    this.audible=false
   }
  }else if(free&&p>.012){
   // A different interval and take for each cycle. Breathe in on the
   // recovery, and let the sound lead the downward chest movement.
   if(this.cycle<=0){
    this.count++
    this.period=(1.439-.537*p+.118*Math.sin(2.33*this.count+.61*this.threshold))/Math.sqrt(this.pitch)
    this.cycle=this.period
    if(p>.099&&!ready&&(!braking||pace>.28))this.play(w,'pant',.24+.76*p)
   }
   const u=1-this.cycle/this.period
   this.cycle-=dt
   lift=p*.55*(1-rise(.02,.352,u)+rise(.38,.96,u))
   const ex=1-rise(.015,.49,u)
   open=p*(.17+.301*ex+.109*rise(.51,.91,u))
   bow=p*(.28+.29*ex)
   drop=ex*p
  }else this.cycle=0
  // Permit an immediate return to movement even during the long
  // release. Cancel the sound and relax the shoulders over a few ticks.
  this.recover=follow(this.recover,braking||this.deep?1:free&&!moving?p:0,5.4,dt)
  this.lift=follow(this.lift,lift,11,dt)
  this.bow=follow(this.bow,bow,8.4,dt)
  this.open=follow(this.open,open,18,dt)
  this.close=follow(this.close,close,14,dt)
  this.drop=follow(this.drop,drop,10,dt)
 }
}
