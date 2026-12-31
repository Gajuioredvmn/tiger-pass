// Pin the player against the planted median, then swap the two vehicles.
// Walk every tyre step in both directions using the real Kaohsiung raster.
import assert from 'node:assert/strict'
import {packed,ids} from './foot-scene.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {Ground,lie,hand} from '../js/open.js'
import {Car,separateCars} from '../js/sim.js'
import {buildSpec,bodyBounds} from '../js/cars.js'
import {readFile} from 'node:fs/promises'
import {Line} from '../js/ai.js'
import {MODES,DT,Race} from '../js/race.js'
import {Traffic,KIND} from '../js/traffic.js'
import {poseOf} from '../js/view.js'
import {Game} from '../js/game.js'

const kit=TRACKS.kh,t=trackFromPack(await packed(kit.dir+'world.png'))
t.dress(kit,false)
const land=new Ground(await packed(kit.dir+'ground.png'))
lie(t,land)
const tt=t.flip()
lie(tt,land)
const traffic=new Traffic(t,{n:0,land,rnd:()=>.428})
const sweep=process.argv.includes('--sweep')
const body=c=>({x:c.x,y:c.y,z:c.z,psi:c.psi,sp:c.sp})
const overlap=(a,b)=>separateCars(body(a),body(b))
function outline([front,rear,width,mirror]){
 const v=[[-rear,0],[front,0]]
 for(const side of [-1,1]){
  for(const x of [-rear,-rear*.5,.25,.75,(front+.75)*.5,front])
   v.push([x,side*(x===.25||x===.75?mirror:width)])
 }
 return v
}
let count=0,ticks=0,hits=0,curb=Infinity,dist=Infinity,opposite=0,worst=0
function margin(b,poly,side){
 const c=Math.cos(b.psi),s=Math.sin(b.psi)
 for(const [x,z] of poly){
  const X=b.x+x*c-z*s,Z=b.z+x*s+z*c
  const d=(150-Z)*side
  curb=Math.min(curb,d-1)
  if(d<4)dist=Math.min(dist,land.sd(X,Z))
 }
}
// Check the view between tyre steps without mutating either body.
let painted=0,limited=0
function view(p,poly,side,step,label){
 if(step%6)return
 const ex=DT*.99999,before=[p.x,p.z,p.psi,p.vx,p.vz,p.r]
 const q=poseOf(p,ex,{},traffic.near)
 assert.deepEqual([p.x,p.z,p.psi,p.vx,p.vz,p.r],before)
 q.sp=p.sp
 margin(q,poly,side)
 if(curb<0||dist<0)assert.fail('rendered inside median '+label)
 for(const b of traffic.near)if(overlap(q,b))assert.fail('rendered overlap '+label)
 if(q.ex<ex)limited++
 painted++
}
function run(T,p,kind,speed,dz,a,inside,steer=false){
 traffic.clear()
 assert.equal(traffic.near.length,0)
 const side=T===t?1:-1,id=p.sp.id,K=KIND[kind],s=T===t?580:T.mir(580)
 const player=outline(bodyBounds[id]),other=outline([K.L*.5,K.L*.5,K.W*.5,K.W*.5])
 const d=inside?2.83+K.L*Math.sin(a)+K.W*.5*Math.cos(a)+1.34:2.99
 const offset=inside?2.83+K.L*.5*Math.sin(a):
  d+bodyBounds[id][3]+K.W*.5*Math.cos(a)+Math.abs(Math.sin(a))*K.L*.5+.28
 const sign=inside?-1:1
 p.reset(s,d,speed)
 const b=traffic.add(kind,0,580,side,Math.max(speed,3)),q=T.pos(s,offset)
 const f=Math.cos(q.th),n=Math.sin(q.th)
 Object.assign(b,{x:q.x,z:q.z,y:q.y,psi:q.th-sign*a,
  vx:speed*f+sign*dz*n,vz:speed*n-sign*dz*f,r:0})
 traffic.loose(b);traffic.near.push(b)
 assert(!overlap(p,b))
 const label=[id,kind,side,speed,dz,a,inside,steer].join(' ')
 const I={st:steer?(inside?-.58:.43):0,thr:steer?.75:0,brk:0,hb:0,steeringHeld:true}
 let local=0
 for(let j=0;j<480;j++){
  p.step(DT,I)
  traffic.time+=DT
  traffic.touch(p,DT)
  if(p.x<1030||p.x>1230||b.x<1030||b.x>1230||Math.abs(p.z-150)>9||Math.abs(b.z-150)>11)break
  margin(p,player,side)
  margin(b,other,side)
  if(curb<0||dist<-.0001)assert.fail(label+' median '+[j,curb,dist])
  if(overlap(p,b))assert.fail(label+' overlap after projection at '+j)
  const delta=Math.abs(p.d-(150-p.z)*side)
  worst=Math.max(worst,delta)
  view(p,player,side,j,label)
  local++;ticks++
 }
 assert(local>0,label)
 const shots=traffic.ev.filter(e=>e.t==='crash'&&e.me)
 if(shots.length){hits++;if(inside)opposite++}
 if(!inside&&!steer&&dz<=11)assert.equal(shots.length,1,label)
 count++
}
for(const T of [t,tt])for(const id of ids){
 const p=new Car(buildSpec(id),T)
 p.asst={...MODES.normal.asst}
 p.tr=hand(T,p)
 for(const kind of ['bus','sedan']){
  for(const speed of sweep?[6,14,24]:[14])
   for(const dz of sweep?[3,7,11]:[7])
    for(const a of sweep?[0,.14]:[.14])run(T,p,kind,speed,dz,a,false)
  for(const speed of sweep?[9,14,21]:[14])
   for(const dz of sweep?[14,25,37]:[25])
    for(const a of sweep?[0,.18,.57]:[.57])run(T,p,kind,speed,dz,a,false)
  for(const speed of sweep?[8,13,18,24,31]:[18])
   for(const a of sweep?[0,.14]:[.14])for(const inside of [false,true])run(T,p,kind,speed,0,a,inside,true)
 }
}
assert(hits>count*.96&&opposite>0)
assert(worst<.00001,'traffic collision left the road coordinates behind')
// Repeated glancing contact gives one impact, with a real break required
// before a second one. A reset must also permit a fresh contact.
traffic.clear()
const car=new Car(buildSpec('tsubame'),t)
car.reset(580,2.99,11)
const b=traffic.add('sedan',0,580,1,11)
function contact(dt,v=5){
 traffic.touchTime+=dt
 traffic.bump(car,b,{x:b.x,z:b.z,v})
 return traffic.ev.filter(e=>e.me&&e.t==='crash').length
}
assert.equal(contact(DT),1)
for(let i=0;i<240;i++)assert.equal(contact(DT,i%2?.2:2),1)
assert.equal(contact(.24),2)
car.reset(580,2.99,11)
assert.equal(contact(DT),3)
const g={ro:{roadView:{}},cam:{mode:'cockpit',reset(){}},v:{}}
Game.prototype.lift.call(g)
assert.equal(g.cam.mode,'chase')
assert.equal(g.ro.roadView,null)
console.log(count,'runs',hits,'contacts',opposite,'against traffic',ticks,'steps, minimum gap',dist.toFixed(4),'m, road position error',worst)
// The third car acts after the first pair. The player may be against
// the island, in the middle, or the last one to arrive. Resolve all
// contact pairs before the next tyre step, without stacking impacts.
let triples=0
for(const T of sweep?[t,tt]:[t])for(const id of sweep?ids:['tsubame','shihu']){
 const p=new Car(buildSpec(id),T),side=T===t?1:-1,s=T===t?580:T.mir(580)
 p.asst={...MODES.normal.asst}
 p.tr=hand(T,p)
 const input={st:0,thr:0,brk:0,hb:0,steeringHeld:true}
 for(const kind of sweep?['sedan','bus','truck']:['bus'])
  for(const where of [0,1,2])for(const closing of sweep?[4,12,28]:[28]){
   traffic.clear()
   const group=[],shapes=[],speed=11
   for(let i=0;i<3;i++){
    const d=2.82+2.50*i,q=T.pos(s,d),c=Math.cos(q.th),n=Math.sin(q.th)
    const b=i===where?p:traffic.add(i===2?kind:'sedan',0,580,side,speed)
    if(b===p){
     p.reset(s,d,speed)
     shapes.push(outline(bodyBounds[id]))
    }else{
     Object.assign(b,{x:q.x,z:q.z,y:q.y,psi:q.th,vx:speed*c,vz:speed*n,r:0})
     traffic.loose(b);traffic.near.push(b)
     const {L,W}=b.K
     shapes.push(outline([L*.5,L*.5,W*.5,W*.5]))
    }
    if(i===2){b.vx+=closing*n;b.vz-=closing*c}
    group.push(b)
   }
   const label=[id,side,kind,where,closing].join(' ')
   for(let i=0;i<345;i++){
    p.step(DT,input)
    traffic.time+=DT
    traffic.touch(p,DT)
    for(let j=0;j<3;j++){
     margin(group[j],shapes[j],side)
     if(j===where)view(p,shapes[j],side,i,label)
     if(curb<0||dist<0)assert.fail('pinch at median '+label+' '+i)
     for(let k=j+1;k<3;k++)if(overlap(group[j],group[k]))
      assert.fail('pushed into another car '+label+' '+[i,j,k])
    }
    assert(Math.abs(p.d-(150-p.z)*side)<.00001,'stale road position '+label)
   }
   const crashes=traffic.ev.filter(e=>e.t==='crash')
   // With the player outside the other two cars, tyre grip can
   // take up the 4 m/s shove before contact. A hard hit must sound.
   if(closing===28)assert(crashes.length>0,'missing impact '+label)
   assert(crashes.length<=5,'repeated crash audio '+label+' '+crashes.length)
   triples++
  }
}
console.log(triples,'three-car collisions,',triples*345,'steps')
assert(limited>0&&painted>limited)
console.log(painted,'traffic frames,',limited,'limited predictions')

// Ordinary traffic advances once per frame, AFTER the player has gone
// through all fixed tyre steps. Test the real order. A close oncoming
// vehicle must not enter the player for a frame before the next step.
const line=new Line(t,JSON.parse(await readFile(new URL('../'+kit.dir+'line.json',import.meta.url))))
let encounters=0,frames=0,impacts=0
for(const id of sweep?ids:['tsubame']){
 const race=new Race(t,line,{car:id,rival:'okami',rain:false,mode:'normal',level:1,seed:5})
 race.solo=true;race.phase='race'
 race.r.reset(26,-2,0)
 const p=race.p,s=545,v=25
 p.tr=hand(t,p)
 const tf=new Traffic(t,{n:0,land,rnd:()=>.48})
 const play=Object.assign(Object.create(Game.prototype),{
  ro:{},state:'race',S:{mode:'normal',opt:{drive:'flow'}},race,t,tf,emit(){},pass:{},pev:[],
  cam:{p:{}},I:{st:0,thr:1,brk:0,hb:0,steeringHeld:true}
 })
 for(const hz of [20,30,60,47])for(const sign of [1,-1])
 for(const kind of ['bus','sedan','truck'])for(const gap of [27,35.75]){
  const label=[id,hz,sign,kind,gap].join('/')
  p.reset(s,5.77*sign,v)
  tf.clear()
  race.time=14
  const eye=play.cam.p
  eye.x=p.x;eye.z=p.z
  const b=tf.add(kind,0,s+gap,sign,11)
  let acc=0
  encounters++
  for(let i=0;i<hz*4;i++){
   const dt=1/hz
   play.manners(dt)
   acc+=dt
   while(acc>=DT){
    acc-=DT
    race.step(DT,play.sensed(play.steady(play.I),'race'))
    tf.touch(p,DT)
    race.ev.length=0
   }
   play.flow(dt)
   eye.x=p.x;eye.z=p.z
   const q=poseOf(p,acc,{},tf.near);q.sp=p.sp
   assert(!overlap(p,b),label+' car overlap at '+i)
   assert(!overlap(q,b),label+' rendered overlap at '+i)
   frames++
   const hit=play.pev.some(e=>e.t==='hit')
   play.pev.length=0
   if(hit){impacts++;break}
   if(b.mode!=='road'||b.gone)break
  }
 }
}
assert(impacts>=encounters/2)
console.log(encounters,'moving encounters,',frames,'frames,',impacts,'collisions')
