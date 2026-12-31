import {roles,rise} from './driver-manner.js'
import {topOf} from './wardrobe.js'
import {repertoire} from './acting-book.js'
import {performanceAt} from './gesture.js'

// Reactions follow the current weather, nearby activity and player input.
const blocks=['top','pants','shoes']
const ordinary=['quiet','habit','personal','focus','loose','time','wait']
// Each driver returns to a different habit first after a stop. In a
// longer pause keep rotating through the whole four-part situation.
const familiar={tsubame:[0,3],shihu:[0,1],kitsune:[0,2],mikado:[1,1],rusa:[0,2],okami:[0,0]}
// Push the fringe aside, greet the camera, tuck the hair back, smile,
// give a short signal, or look over the moustache.
const photoReply={tsubame:2,shihu:2,kitsune:1,mikado:2,rusa:2,okami:1}
// People react differently to an invitation to get out of the rain.
// Use each driver's own authored reply and let the eyes find the host.
const rainyReply={tsubame:3,shihu:1,kitsune:0,mikado:3,rusa:0,okami:3}
const force={run:10,door:9,walk:6,top:8,pants:8,shoes:8,sound:7,turn:5,pass:6,recover:5,rain:6,cold:5,lens:5,friend:4,near:3,sign:4,wet:4,breeze:4,sun:3,late:3,ready:3,fireworks:5}
export class Behavior{
 constructor(id){
  this.r=roles[id]
  this.book=repertoire(id,topOf(id))
  this.age=this.idle=this.travel=this.strain=this.clock=this.next=this.round=0
  this.bags={}
  this.history=[]
  this.hardStop=false
  this.liveMove=0
  this.halted=true
  this.visit=0
  this.turn=this.near=this.wet=this.chill=this.dark=this.focus=false
  this.interrupt=0
  this.queue=[]
  this.active=null
  this.seen={}
  this.recent=[]
  this.trackedYaw=0
  this.swivel=0
  this.lastStop=-100
  this.next=.34+.1*this.r.beat
 }
 // Another top: the same moods, without a strap or an apron to reach for.
 retarget(top=topOf(this.r.id)){
  const book=repertoire(this.r.id,top)
  if(this.book===book)return
  const refit=a=>a&&(book[a.cue.kind].find(next=>a.cue===next.cue)||null)
  this.history=this.history.map(refit).filter(Boolean)
  this.active=refit(this.active)
  this.book=book
 }
 afterExit(){
  // The latch just clicked and the free hand is coming down. Give
  // the driver a moment to look up before any new standing gesture.
  this.next=this.release=this.age+1.31*this.r.beat
  this.near=true
  this.seen.atdoor=this.age
 }
 observe(kind,life=4,preferred=-1){
  if(!this.book[kind])return
  const stamp=this.age
  const rare=['turn','lens','sound','pass','door','friend','near','breeze','sign'].includes(kind)
  if(rare&&stamp-(this.seen['at'+kind]??-20)<6)return
  this.queue=this.queue.filter(x=>x.kind!==kind&&x.until>stamp)
  if(this.queue.length>=5)this.queue.shift()
  // A changing sky supersedes earlier observations that have not begun.
  if(kind==='rain'||kind==='wet')this.queue=this.queue.filter(q=>q.kind!=='rain'&&q.kind!=='wet')
  if(blocks.includes(kind))this.queue=this.queue.filter(q=>!blocks.includes(q.kind))
  const priority=force[kind]||3
  this.queue.push({kind,preferred,until:stamp+life,priority})
  this.queue.sort((a,b)=>b.priority-a.priority)
 }
 choose(kind,preferred=-1){
  const bank=this.book[kind]
  const n=this.seen[kind]||0
  // A complete shuffle bag per situation. Do not repeat an item or
  // short-change quieter personalities. First run/arrival are authored.
  // Use the most fitting member of this situation first, then cover the
  // others before repeating.
  const stride=this.r.i%2?3:1
  const tried=this.bags[kind]||0
  const base=kind==='habit'?familiar[this.r.id][0]:kind==='personal'?familiar[this.r.id][1]:0
  const local=(kind==='arrive'||kind==='lookout'||ordinary.includes(kind))?this.visit:0
  let j=preferred>=0?preferred:(n*stride+base+local)%bank.length
  const last=this.history.at(-1)
  const many=bank.length
  const free=x=>!(tried&(1<<x))
  const alternatives=Array.from({length:many},(_,k)=>(j+k*stride)%many).filter(free)
  const fresh=x=>bank[x]!==last&&!(kind==='run'&&x===2&&!this.near)
  // Don't check the same watch, glasses or bag twice in a row just
  // because the last touch happened to finish during a walking step.
  const avoid=kind==='habit'&&this.age-this.lastTouch<6.4?this.touched:null
  j=alternatives.find(x=>fresh(x)&&(!avoid||!bank[x].hands.some(h=>h.includes(avoid))))??
    alternatives.find(fresh)??alternatives[0]
  const used=tried|(1<<j)
  this.bags[kind]=used===(1<<many)-1?0:used
  this.history.push(bank[j])
  if(this.history.length>8)this.history.shift()
  this.seen[kind]=n+1
  this.seen['at'+kind]=this.age
  this.recent.push(kind)
  if(this.recent.length>4)this.recent.shift()
  this.active=bank[j]
  // Keep the gaze on one burst through the full head turn. Individual
  // points of light can jump around between successive light probes.
  if(kind==='fireworks'&&this.flares)this.active={...this.active,aim:this.flares}
  // This instance only. Another courier may still have his satchel.
  if(this.noMail)this.active={...this.active,hands:this.active.hands.map(line=>
   line.map(k=>k==='strap'?'zip':k==='bag'?'hem':k))}
  this.clock=0
  this.interrupt=0
  this.round++
 }
 background(o){
  if(!this.round){
   // The third arrival greets a group. A-Fen also calls out on her
   // first arrival. At an empty stop, settle in alone instead.
   const greet=this.visit%4===2||this.r.id==='shihu'&&this.visit%4===0
   return greet&&!o.rival&&!o.bystander?'personal':'arrive'
  }
  if(o.near&&this.recent.at(-1)!=='door'&&this.age-(this.seen.atdoor??-99)>11)return 'door'
  if(!this.seen.habit&&this.idle>3.15)return 'habit'
  if(!this.seen.personal&&this.idle>7.1)return 'personal'
  if(o.near&&!this.recent.includes('ready'))return 'ready'
  const allowed=ordinary.slice(0,this.idle>16?7:this.idle>9?6:5)
  if(o.lookout)allowed.unshift('lookout')
  if(o.rain)allowed.unshift('rain')
  if(o.cold)allowed.unshift('cold')
  if(o.night)allowed.unshift('late')
  if(o.glare&&!o.rain&&!o.night)allowed.unshift('sun')
  if(o.wind)allowed.unshift('breeze')
  if(o.inspecting)allowed.unshift('lens')
  // Pauses after walking show the hems and shoes. A longer wait
  // leaves time to check the pockets or straighten the collar.
  if(o.wetRoad&&!o.rain)allowed.unshift('wet')
  if(o.rival)allowed.push('friend','sign')
  if(o.rival&&o.byBoot)allowed.push('turn')
  if(o.lightSweep)allowed.unshift('pass')
  if(o.sound)allowed.unshift('sound')
  if(this.age-this.lastStop<17||this.idle>8)allowed.push('shoes','near')
  if(this.idle>12)allowed.push('top','pants')
  if(this.idle>28&&!this.recent.includes('wait'))allowed.push('wait')
  const ready=allowed.filter(k=>!this.recent.slice(-2).includes(k))
  if(ready.length){
   const times=ready.map(k=>this.seen['at'+k]??-30)
   const oldest=Math.min(...times)
   const order=ready.filter((k,i)=>times[i]<oldest+1)
   return order[(this.r.i+this.visit+this.round)%order.length]
  }
  return 'quiet'
 }
 advance(dt,o){
  const wasMoving=!this.halted
  this.age+=dt
  const block=o.moving||o.automatic
  if(o.exchange!==this.exchange){
   this.exchange=o.exchange
   this.queue=this.queue.filter(q=>!q.partner)
   if(o.exchange&&!block){
    const photo=o.exchange.key==='photo'
    const offer=o.exchange.key==='comeIn'
    this.queue.unshift({kind:photo?'lens':'friend',preferred:photo?photoReply[this.r.id]:offer?rainyReply[this.r.id]:0,
     priority:8,until:this.age+1.36,partner:o.exchange})
   }
  }
  if(!block&&(wasMoving||!this.round)&&Number.isInteger(o.visit))this.visit=o.visit
  this.flares=o.flares
  if(!block&&!o.compact&&!o.reaching&&!o.catchingBreath&&!o.framing){
   if(o.flares&&this.age>=(this.skyNext||0)){
    this.observe('fireworks',2.7)
    this.skyNext=this.age+9+3*this.r.beat
   }
   if(o.lookout&&!this.looking&&this.age-(this.seen.atlookout??-20)>9)this.observe('lookout',7)
  }
  this.looking=!!o.lookout&&!block
  if(o.wantsMove)this.liveMove=this.age
  if(Number.isFinite(o.heading)){
   const d=o.heading-this.trackedYaw
   if(block)this.swivel+=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))
   this.trackedYaw=o.heading
  }
  if(!o.automatic){
   if(o.rain&&!this.wet)this.observe('rain')
   if(!o.rain&&this.wet)this.observe('wet')
   if(o.cold&&!this.chill)this.observe('cold')
   if(o.night&&!this.dark)this.observe('late')
   if(o.inspecting&&!this.focus)this.observe('lens',6.)
   if(o.sound&&!this.sound)this.observe('sound',2.4,o.thunder?2:o.horn?1:-1)
   if(o.carPassing&&!this.passing)this.observe('pass',2.6)
   if(o.bystander&&!this.friend)this.observe('friend')
   if(o.signal&&!this.signal)this.observe('sign')
   if(o.wind&&!this.wind)this.observe('breeze')
   if(o.glare&&!o.rain&&!o.night&&!this.sun)this.observe('sun',3.1)
   this.sound=!!o.sound;this.passing=!!o.carPassing;this.friend=!!o.bystander
   this.signal=!!o.signal;this.wind=!!o.wind;this.sun=!!(o.glare&&!o.rain&&!o.night)
  }
  this.wet=!!o.rain;this.chill=!!o.cold;this.dark=!!o.night;this.focus=!!o.inspecting
  if(this.queue.length)this.queue=this.queue.filter(q=>q.until>this.age&&
   (q.kind!=='lookout'||o.lookout)&&(q.kind!=='fireworks'||o.flares))
  this.halted=!block
  if(block){
   this.travel+=dt
   if(o.running){
    this.strain+=dt
    if(!o.wantsMove&&this.age-this.liveMove<.16&&o.speed>1.87)this.hardStop=true
   }
   this.idle=0
   if(o.automatic)this.queue.length=0
   else if(this.queue.length)this.queue=this.queue.filter(q=>['rain','late','cold','wet','top','pants','shoes'].includes(q.kind))
  }else{
   if(wasMoving){
    this.lastStop=this.age
    if(this.swivel>1.1&&!o.near&&!o.automatic)this.observe('turn',6.8)
    this.swivel=0
    if(o.catchingBreath){
     // The continuous full-body recovery takes the place of a
     // scripted stop, rather than playing both back to back.
     this.next=this.age+4.5
    }else if(this.strain>.205)this.observe('run',2.6,o.near?2:this.hardStop?3:this.strain<1.06?1:0)
    else if(this.travel>.237&&!o.near){
     // After an unhurried walk they return to a personal habit.
     // Preserve the immediate reaction to a sudden stop or U-turn.
     if(this.travel>1.35&&this.age-(this.seen.athabit??-25)>14&&!this.queue.some(q=>q.kind==='turn'))
      this.observe('habit',3.2,this.r.id==='mikado'?3:0)
     else this.observe('walk',2.1,this.travel>2.8?2:-1)
    }
    this.hardStop=false
    if(!o.catchingBreath&&this.strain>1.06)this.observe('recover',10.1)
    this.travel=this.strain=0
    if(!o.catchingBreath)this.next=this.age+.15
   }
   if(o.near&&(!this.near||wasMoving))this.observe('door',6.5)
   this.idle+=dt
  }
  this.near=!!o.near
  if(!this.near)this.queue=this.queue.filter(q=>q.kind!=='door'&&q.kind!=='ready')
  if(this.active){
   this.clock+=dt
   const urgent=this.queue[0]
   const priority=force[this.active.cue.kind]||1
   // Keep the artwork view readable before reacting to the camera.
   const left=this.active.partner&&this.active.partner.end!=null
   const covered=this.active.cue.kind==='rain'&&!o.rain&&o.underRoof
   if(block||left||covered||o.compact||o.framing||this.interrupt||urgent&&urgent.priority>=priority+2){
    const soft=this.active.close?.494:.432
    this.interrupt=Math.min(1,this.interrupt+dt/(block?soft:.41))
   }
   if(this.clock>=this.active.duration||this.interrupt>=1){
    this.next=this.age+(this.queue.length?.045:(2.31+1.16*Math.sin(this.round*2.4+this.r.i))*this.r.beat)
    this.active=null
    this.clock=this.interrupt=0
   }
  }
  if(!block&&!o.reaching&&!o.catchingBreath&&!o.compact&&!o.framing&&!(this.release>this.age)&&!this.active&&this.idle>.13&&(this.queue.length||this.age>=this.next)){
   const pending=this.queue.shift()
   this.choose(pending?.kind||this.background(o),pending?.preferred)
   if(pending?.partner)this.active={...this.active,partner:pending.partner}
  }
 }
 sample(){
  if(!this.active)return null
  return performanceAt(this.active,this.r,this.clock/this.active.duration,rise(0,1,this.interrupt))
 }
}
