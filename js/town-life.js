// People keep their own errand on the way in and out of view. Only
// decide what the nearby ones are doing; gait and between-key motion
// remain on the GPU. No random rolls while walking or changing camera.
import {beats} from './street-scenes.js'
import {routePhase,lanePosition} from './street-people.js'
import {hostPose} from './street-encounter.js'
import {streetGap} from './feet.js'

const {abs,min,max,floor,cos,sin,atan2,hypot,PI}=Math
const limit=x=>min(1,max(-1,x))
const wrap=x=>atan2(sin(x),cos(x))
const mod=(x,n)=>x-n*floor(x/n)
function seed(i,salt){
 let x=Math.imul(i+1,0x7feb352d)+Math.imul(salt+9,0x846ca68b)
 x=Math.imul(x^x>>>16,0x45d9f3b)
 return ((x^x>>>13)>>>0)/4294967296
}

// Name, intentions at successive stops, what to do on the way. All
// prop-dependent actions stay with meshes that actually hold that prop.
function job(label,from,to,travel,steps){
 return {label,from,to,travel,steps:steps.split(' ')}
}
const visit=job('逛街','find','choose','street','find choose street lookDown wait witness')
const meet=job('等人碰面','wait','find','find','street wait find breathe checkTraffic wait')
const browse=job('找店家','street','find','find','find street choose lookDown street breathe')
const rest=job('歇腳','break','street','street','break street breathe wait lookDown street')
const school=job('等同學','pack','find','street','pack street find wait breathe checkTraffic')
const classmate=job('趕去會合','find','checkTraffic','find','checkTraffic pack find street pack wait')
const screen=job('看訊息等人','phone','find','street','phone wait find phone street breathe')
const map=job('查地圖找路','directions','street','find','directions street checkTraffic phone find street')
const shop=job('比價採買','bag','choose','street','bag choose lookDown street choose wait')
const shopping=job('添購日用品','find','bag','find','find bag street wait lookDown breathe')
const grocery=job('買菜','basket','choose','street','basket choose street lookDown basket wait')
const errand=job('提菜回家','checkTraffic','basket','street','basket wait checkTraffic street break find')
const stop=job('等車','checkTraffic','find','street','checkTraffic wait find lookDown street wait')
const deliver=job('找門牌送件','checkTraffic','find','find','find lookDown street find checkTraffic breathe')
const walk=job('散步看街景','street','break','street','street find break street breathe lookDown')
const play=job('看熱鬧','peek','witness','peek','peek witness street lookDown peek breathe')
const follow=job('找同伴','find','peek','find','find peek street wait lookDown witness')
const supply=job('點貨備料','count','serve','street','count serve lookDown count street breathe')
const counter=job('張羅攤位','serve','count','street','serve lookDown count street breathe serve')
const unload=job('查看卸貨位置','checkTraffic','lookDown','street','checkTraffic lookDown find breathe street break')
const dock=job('巡看碼頭','find','checkTraffic','street','find street lookDown checkTraffic break wait')
const eat=job('趁熱吃飯','taste','finish','street','lookDown taste finish street taste breathe')
const savour=job('慢慢用餐','finish','taste','street','taste wait street finish breathe lookDown')
const lunch=job('等餐','street','wait','street','street lookDown wait find breathe wait')
const digest=job('飯後休息','wait','break','street','finish wait street break breathe lookDown')
const news=job('休息看手機','phone','street','street','phone street wait phone finish breathe')
const reply=job('邊等邊回訊息','find','phone','street','find phone wait street phone lookDown')
const bike=job('停車察看路況','checkTraffic','street','street','checkTraffic find wait street breathe street')

// People simulated by traffic have mutable destinations. Their display
// slot is sorted by range and can change on every frame. Keep this state
// with the person, just as the traffic code does with their footsteps.
const underway={
 wait:['wait','street','find','breathe'],cross:['checkTraffic','street','find'],
 check:['checkTraffic','find'],detour:['checkTraffic','lookDown'],
 pick:['hail','find','street'],drop:['find','checkTraffic','street'],
 shop:['choose','lookDown','find','wait'],back:['checkTraffic','find','street'],
 leave:['find','lookDown','street'],stop:['wait','checkTraffic'],
 park:['street','checkTraffic','wait'],ride:['street','find','checkTraffic']
}
function travel(p,o,time,wet){
 const state=o.foot!=null?o.foot>.75?'park':'ride':p.go?
  p.hold>.04?'detour':'cross':p.g?p.check?'check':'wait':
  p.way?'leave':p.business||'stop'
 let progress=p.intent
 if(!progress||progress.state!==state||progress.start>time){
  progress=p.intent={state,start:time,index:0,
    speed:.86+seed(o.seed,71)*.25,side:seed(o.seed,64)<.5?-1:1}
 }
 const sequence=underway[state]
 if(!progress.key||time-progress.start>progress.span){
  const n=progress.index++
  let key=sequence[n%sequence.length]
  if(state==='wait'&&n%3===0){
   if(wet)key='shelter'
   else if(o.id==='auntie'||o.id==='tourist')key='phone'
   else if(o.id==='boy'||o.id==='girl')key='pack'
   else if(o.id==='granny')key='basket'
  }
  progress.start=time
  progress.span=beats[key].seconds*progress.speed*(state==='check'?.56:1)
  progress.key=key;progress.aim=look({i:o.seed},key,n%2?-progress.side:progress.side)
  const q=p.partner
  if(state==='cross'&&!n&&q&&q.go===p.go&&q.hold<=.04&&p.guided!==p.go){
   // Signed distance down the stripe changes sides on the return.
   // Keep their exchange on one clock even after a render-slot swap.
   const child=p.who==='child',adult=child?q:p
   p.guided=p.go
   progress.key=child?'lookUp':'guide'
   progress.aim=Math.sign((q.off-p.off)*p.go)*.93
   progress.span=beats[progress.key].seconds*(.91+.15*adult.style)
   if(q.intent?.state==='cross'&&time-q.intent.start>=0&&time-q.intent.start<.3)
    progress.start=q.intent.start
  }
 }
 return progress
}

const byName={
 uncle:[stop,rest,walk],grandpa:[walk,rest,meet],granny:[grocery,errand],
 clerk:[stop,browse,meet],courier:[deliver,stop,browse],child:[play,follow],
 fishman:[supply,counter],fishwife:[counter,supply],porter:[unload,dock],
 fisher:[dock,walk,unload],girl:[school,meet,visit],boy:[school,classmate],
 lady:[shop,shopping,meet],auntie:[screen,map],tourist:[map,screen],
 sitman:[eat,savour],sitlady:[lunch,digest],sitgranny:[digest,lunch],
 sitclerk:[lunch,digest],sitgirl:[reply,news],situncle:[digest,lunch],
 rideM:[bike,stop],rideW:[bike,stop]
}
export function duty(name,occupation,i,hour){
 let choices=byName[name]||[meet,visit]
 if(occupation===3)choices=[school,classmate]
 if(occupation===2)choices=[dock,unload]
 if(occupation===1&&hour==='dawn')return supply
 if(occupation===1&&hour==='night')return counter
 return choices[floor(seed(i,3)*choices.length)]
}

// The two sides of a shared activity have a single clock. An answer
// waits for the question; the kid points outwards before turning back.
// A dash lets each partner tend to their own task between exchanges.
const friends=[
 ['speak','listen',2.61],['listen','answer',2.18],['chuckle','chuckle',1.94],
 ['-','-',3.61],['listen','speak',2.87],['thanks','listen',1.8],['-','-',4.2]]
const family=[
 ['spot','street',2.43],['ask','mind',2.18],['witness','mind',1.74],
 ['witness','street',2.21],['-','-',3.2],['peek','mind',2.15],['-','-',3.24]]
const business=[
 ['offer','choose',2.43],['listen','answer',1.92],['serve','witness',2.38],
 ['answer','thanks',1.87],['-','-',3.66],['-','-',3.43]]
const quick=[['offer','choose',2.41],['listen','answer',1.9],['serve','thanks',2.15]]
const total=sequence=>sequence.reduce((a,b)=>a+b[2],0)
const times=new Map([friends,family,business,quick].map(s=>[s,total(s)]))
const shared=(script,a,b,aimA,aimB)=>({
 script,a,b,aimA,aimB,delay:0,tempo:.91+.18*seed(a,b),
 offset:seed(b,a)*times.get(script)
})

// Countertops are deliberately solid in the foot collision map. A
// clear open-air counter faces the queue within its narrow frontage.
// Walls elsewhere may never be crossed to strike up a conversation.
function counters(street,plans){
 const {base,land,groups,off}=street
 // A stall can serve someone up to 3.65 m away. A person between
 // them can be another sqrt(.106) m to either side of that line.
 // Nine neighbouring 4 m cells cover both checks, even on a corner.
 const cells=new Map(),offers=[],stalls=[],locals=[]
 const key=(x,z)=>floor(x/4)*65536+floor(z/4)
 let order=0
 for(const {a,m,kind} of groups){
  if(kind>=4)continue
  for(let i=a;i<a+m;i++){
   if(off[i])continue
   const plan=plans[i]
   if(plan.job===1){stalls.push(i);continue}
   if(plan.job===2||plan.job>=6||plan.chat)continue
   const j=i*8,yaw=base[j+3]
   const d=plan.lane?base[j+4]*(1-1/street.da[i*16+4]):0
   for(let n=0;n<(d?2:1);n++){
    const w=d*(2*n-1)
    const x=base[j]+sin(yaw)*w,z=base[j+2]+cos(yaw)*w,k=key(x,z)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push({i,n,x,z,yaw:yaw+(d?PI*.5:0),order:order++})
   }
  }
 }
 for(const clerk of stalls){
  const b=clerk*8,x=base[b],z=base[b+2],y=base[b+1]
  const k=key(x,z)
  locals.length=0
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const cell=cells.get(k+dx*65536+dz)
   if(cell)for(const local of cell)locals.push(local)
  }
  // Preserve the original preference for a tie between two customers.
  locals.sort((a,b)=>a.order-b.order)
  for(const q of locals){
   const X=q.x-x,Z=q.z-z
   if(abs(X)>3.65||abs(Z)>3.65)continue
   const d=X*X+Z*Z
   if(d<1.16||d>13.32||abs(base[q.i*8+1]-y)>.2)continue
   const dir=atan2(X,Z),a=wrap(dir-base[b+3]),c=wrap(dir+PI-q.yaw)
   if(abs(a)>.76||abs(c)>.89)continue
   const across=land&&streetGap(land,x,z)<-.18
   let blocked=false
   for(const f of [.25,.5,.75]){
    const u=x+f*X,v=z+f*Z
    if(land&&(!across&&streetGap(land,u,v)<.02||land.kind(u,v)===5||land.y(u,v)>y+.69))blocked=true
   }
   if(blocked)continue
   // Don't serve a customer behind a nearer customer.
   for(const t of locals){
    if(t.i===q.i||plans[t.i].lane)continue
    const u=t.x-x,v=t.z-z,f=(X*u+Z*v)/d
    if(f>.06&&f<.94&&(X*v-Z*u)**2<d*.106&&abs(base[t.i*8+1]-y)<1.31){blocked=true;break}
   }
   if(!blocked)offers.push({clerk,i:q.i,n:q.n,a,c,cost:d*.107+abs(a)+abs(c)})
  }
 }
 offers.sort((a,b)=>a.cost-b.cost)
 for(const {clerk,i,n,a,c} of offers){
  const v=plans[clerk],p=plans[i]
  if(v.service||p.stops[n])continue
  const script=p.lane?quick:business
  const deal=shared(script,clerk,i,a,c)
  deal.end=n
  v.service=p.stops[n]=deal
 }
}

// Select a clip, signed gaze toward the real target, start and rate.
// The seed controls pacing and habits, never mesh dimensions or reach.
function cue(p,key,start,span,aim){
 p.key=key;p.start=start;p.span=span;p.aim=limit(aim)
}
function together(p,deal,time,elapsed,scale){
 const left=deal.a===p.i,sign=left?deal.aimA:deal.aimB
 for(let j=0;j<deal.script.length;j++){
  const row=deal.script[j],span=row[2]*scale
  if(elapsed>=span){elapsed-=span;continue}
  let key=row[left?0:1],aim=sign
  if(key==='-'){
   key=p.duty.steps[(j+p.index)%p.duty.steps.length]
   aim=p.side*.68
  }else if(deal.script===family){
   if(j===0||j===3)aim=(left?-1:1)*Math.sign(sign||1)*.71
  }
  cue(p,key,time-elapsed,span,aim)
  return
 }
}
function look(p,key,direction){
 if(key==='bag')return -.67
 if(key==='basket')return .67
 if(key==='phone')return .41
 if(key==='lookDown')return .33*direction
 if(key==='serve'||key==='count'||key==='taste')return .44*direction
 return direction*(.62+.32*seed(p.i,7))
}
// Pick the rain variation at a natural rest, once per gesture. A hand
// already shielding the face finishes the same arc on entering cover.
// Compress only its remaining time, never jump to a different key.
function weatherCue(p,key,wet,time,start,span,side){
 let a=p.weatherBeat
 if(!a||a.key!==key||Math.abs(start-a.start)>.04||time<a.time){
  a=p.weatherBeat={key,start,time,span,shield:wet&&p.outdoor}
 }
 a.time=time
 if(a.shield){
  key='shelter'
  if(!wet&&a.end==null){
   const u=Math.min(1,Math.max(0,(time-start)/span))
   // Move into the release over the remaining part of this beat.
   a.span=Math.min(span,.52/Math.max(.001,1-u))
   a.end=time+(1-u)*a.span
  }
  if(a.end!=null){span=a.span;start=a.end-span}
 }
 cue(p,key,start,span,look(p,key,side))
}
function nextTask(p,time,wet){
 const {steps}=p.duty
 const t=time-p.delay+p.offset
 const lap=floor(t/p.period),turn=mod(t,p.period)
 let elapsed=turn
 for(let j=0;j<p.durations.length;j++){
  const span=p.durations[j]
  if(elapsed>=span){elapsed-=span;continue}
  const flip=(lap+j)%2?1:-1
  const key=steps[j],side=p.side*flip
  if(key==='wait'||key==='breathe')weatherCue(p,key,wet,time,time-elapsed,span,side)
  else cue(p,key,time-elapsed,span,look(p,key,side))
  return
 }
}
function outside(s,p,phase){
 const roof=s.arcade
 if(!roof?.active)return true
 const j=p.i*8,b=s.base
 // Match the vertex shader's eased position, including a turn. At the
 // edge, finish bringing a hand down before the next shelter gesture.
 const z=p.lane?lanePosition(b[j+4],s.da[p.i*16+4],phase):0
 const cover=roof.at(b[j]+z*sin(b[j+3]),b[j+1],b[j+2]+z*cos(b[j+3]))
 p.dry=cover>(p.dry?.32:.67)
 return !p.dry
}
function atStop(s,p,time,wet){
 const phase=routePhase(s.base,s.da,p.i,time,p)
 wet=wet&&outside(s,p,phase)
 const end=p.returning?0:1,d=p.stops[end]
 const elapsed=p.spent-p.travel
 if(elapsed>=0){
  if(d&&d.ready){
   const dt=p.pause/times.get(quick)
   together(p,d,time,elapsed,dt)
   together(s.life.plans[d.a],d,time,elapsed,dt)
   return
  }
  let key=end?p.duty.to:p.duty.from
  if(key==='break')return weatherCue(p,key,wet,time,time-elapsed,p.pause,p.side*(end?-1:1))
  if(p.lap%3===2&&key==='find')key='checkTraffic'
  cue(p,key,time-elapsed,p.pause,look(p,key,p.side*(end?-1:1)))
 }else{
  // Leave the actual turn to cornerStep. En route a glance sometimes
  // anticipates the stop, and other times checks behind on a return.
  const span=min(p.travel*.63,3.1)
  const when=.14+.04*(p.index%3)
  weatherCue(p,p.duty.travel,wet,time,time-p.spent+when*p.travel,span,(end?1:-1)*p.side)
 }
}
function busy(s,p){
 const j=p.i*8,a=s.pa[j+4]
 if(s.moved.has(p.i))return true
 if(a<=.001||a>.1)return false
 const u=a*640
 return s.pa[j+5]<0||u>=8||abs(u-floor(u)-.5)>.14
}

// Do not greet a driver through a shop wall or break off from serving
// a customer. A visitor has to stop in front of the counter first.
function greet(s,p,time,dt){
 if(p.job!==1||p.service)return
 const b=s.visitor,q=p.i*8
 if(!b){p.greeted=false;p.linger=0;return}
 const x=b.x-s.base[q],z=b.z-s.base[q+2],d=hypot(x,z)
 if(d>5){p.greeted=false;p.linger=0;return}
 const a=wrap(atan2(x,z)-s.base[q+3])
 const close=d<3.86&&abs(a)<.85&&abs(s.base[q+1]-b.y)<.55
 if(!p.greeted){
  p.linger=close&&b.spd<.54?(p.linger||0)+dt:0
  if(p.linger>.41&&(!s.land||s.land.y(b.x-.27*x,b.z-.27*z)<b.y+.54)){
   p.greeted=true;p.welcome=time;p.customerAngle=a
  }
 }
 if(p.greeted&&time-p.welcome<2.54)cue(p,'offer',p.welcome,2.54,p.customerAngle)
}
function profile(i,name,job,hour,lane,outdoor){
 const agenda=duty(name,job,i,hour),durations=[]
 const tempo=.82+seed(i,11)*.35
 let period=0
 for(let j=0;j<agenda.steps.length;j++){
  const d=beats[agenda.steps[j]].seconds*tempo*(.84+.33*seed(i,12+j))
  durations.push(d);period+=d
 }
 return {i,name,job,duty:agenda,period,durations,lane,outdoor,stops:[],
   delay:0,offset:seed(i,5)*period,side:seed(i,17)<.5?-1:1,
   index:floor(seed(i,16)*agenda.steps.length),key:'wait',start:0,span:1,aim:0}
}

export class TownLife{
 constructor(street){
  this.street=street
  this.near=[]
  this.last=-Infinity
 }
 plan(hour){
  const s=this.street
  const {base:b,da,groups}=s
  const plans=this.plans=[]
  s.encounter=null
  this.near.length=0;this.last=-Infinity
  for(const {a,m,kind} of groups)for(let i=a;i<a+m;i++){
   const name=s.actors[s.cast[i]].n,job=da[i*16+3]>>3
   const j=i*8
   plans[i]=profile(i,name,job,hour,b[j+4]>.1,kind<4&&job!==1&&!!s.land&&streetGap(s.land,b[j],b[j+2])>0)
  }
  for(const p of plans)if(p){
   const i=p.i,j=s.partner[i],q=i*16
   if(j<0||j<i)continue
   const child=da[q+7]===3,kin=child||da[q+7]===4
   const a=kin&&!child?j:i,b=a===j?i:j
   const target=n=>(da[n*16+4]-128)/124
   p.chat=plans[j].chat=shared(kin?family:friends,a,b,target(a),target(b))
  }
  counters(s,plans)
  for(const p of plans)if(p?.lane){
   for(let n=0;n<2;n++){
    const action=n?p.duty.to:p.duty.from
    const span=p.stops[n]?times.get(quick)*p.stops[n].tempo:
     beats[action].seconds*(.73+.56*seed(p.i,23+n))
    da[p.i*16+5+n]=Math.round(10*span)
   }
  }
  s.U.uDat.value.needsUpdate=true
 }
 detach(i){
  const p=this.plans?.[i]
  if(!p)return
  const a=this.plans
  if(p.chat){a[p.chat.a].chat=a[p.chat.b].chat=null}
  for(const deal of p.stops)if(deal){
   a[deal.a].service=null;a[deal.b].stops[deal.end]=null
  }
  if(p.service)a[p.service.b].stops[p.service.end]=null
  p.service=null
 }
 taxi(i,car){
  const p=this.plans?.[i]
  if(!p)return
  p.taxi=car;p.call=this.street.U.uTime?.value||0
 }
 live(i,o,person){
  if(!person)return
  const u=this.street.U
  const sheltered=(this.street.arcade?.at(o.x,o.y,o.z)||0)>.58
  const activity=travel(person,o,u.uTime?.value||0,u.uRain?.value>.28&&!sheltered)
  if(this.write(i,activity.key,activity.start,activity.span,activity.aim))u.uTask.value.needsUpdate=true
 }
 visit(i){
  const p=this.plans?.[i]
  if(p)this.near.push(p)
 }
 tick(time,force=false){
  const s=this.street,dt=max(0,min(.25,time-this.last))
  if(!force&&time>=this.last&&dt<.068)return
  this.last=time
  const wet=s.U.uRain?.value>.28
  let changed=false
  for(const p of this.near){
   p.busy=busy(s,p)
   if(p.busy)p.delay+=dt
   const d=p.chat||p.service||p.stops[0]
   if(d&&d.last!==time){
    d.last=time
    const a=this.plans[d.a],b=this.plans[d.b]
    d.ready=!s.off[d.a]&&!s.off[d.b]&&!busy(s,a)&&!busy(s,b)
    if(!d.ready)d.delay+=dt
   }
   if(p.stops[1])p.stops[1].ready=!p.busy&&!s.off[p.stops[1].a]&&!busy(s,this.plans[p.stops[1].a])
  }
  for(const p of this.near){
   if(p.lane)continue
   const d=p.chat||p.service||p.stops[0]
   if(d&&d.script!==quick){
    const elapsed=mod((time-d.delay)/d.tempo+d.offset,times.get(d.script))
    together(p,d,time,elapsed*d.tempo,d.tempo)
   }else nextTask(p,time,wet&&p.outdoor&&outside(s,p,0))
   greet(s,p,time,dt)
   if(p.taxi){
    const b=p.taxi,q=p.i*8
    const aim=wrap(atan2(b.x-s.base[q],b.z-s.base[q+2])-s.base[q+3])
    if(abs(aim)<1.6){
     const active=mod(time-p.call,6.6)
     if(active<2.31)cue(p,'hail',time-active,2.31,aim)
     else cue(p,'find',time-active+2.31,4.29,aim)
    }
   }
  }
  for(const p of this.near)if(p.lane)atStop(s,p,time,wet)
  for(const p of this.near){
   const d=p.chat||p.service||p.stops[0]
   const pause=p.busy||d&&!d.ready&&d.script!==quick
   p.paused=(p.paused||0)+((pause?1:0)-(p.paused||0))*(1-Math.exp(-dt*9.6))
   const host=s.encounter?.i===p.i?hostPose(s.encounter,time):null
   const action=host?.clip||p
   changed=this.write(p.i,action.key,action.start,action.span,action.aim,
    max(p.paused,host?.pause||0))||changed
  }
  if(changed)s.U.uTask.value.needsUpdate=true
 }
 write(i,key,start,span,aim,paused=0){
  // Tonight he watches the fireworks (eve-crowd.js).
  if(this.party?.has(i))return false
  const a=this.street.U.uTask.value.image.data,j=i*4
  const id=beats[key].id+paused*.25
  if(abs(a[j]-id)<.002&&abs(a[j+1]-start)<.002&&abs(a[j+2]*span-1)<.001&&abs(a[j+3]-aim)<.002)return false
  a[j]=id;a[j+1]=start;a[j+2]=1/span;a[j+3]=aim
  return true
 }
}
