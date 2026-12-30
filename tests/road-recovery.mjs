// Start and rescue in real street packs. The dry land raster includes
// the planted median in Kaohsiung. Traffic and walkers move independently.
import assert from 'node:assert/strict'
import {packed,ids} from './foot-scene.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {Traffic} from '../js/traffic.js'
import {Ground,lie,hand} from '../js/open.js'
import {bodyBounds,buildSpec} from '../js/cars.js'
import {roadRecovery} from '../js/recovery.js'
import {Car} from '../js/sim.js'
import {readFile} from 'node:fs/promises'
import {Line} from '../js/ai.js'
import {Race,DT,MODES} from '../js/race.js'
import {Game} from '../js/game.js'

const sweep=process.argv.includes('--sweep')
const cars=ids.map(id=>buildSpec(id,{}))
let checks=0,turns=0,clearance=Infinity
function sample(t,traffic,s,d,sp){
 const q=roadRecovery(t,sp,s,d,traffic)
 assert(q,`${t.kit.id} ${sp.id} ${t.up?'up':'down'} at ${s} ${d}`)
 const road=q.flip?t.fwd:t,raw=road.fwd?road.mir(q.s):q.s,j=t.pi[s|0]
 assert.equal(road.pi[q.s|0],j)
 const one=traffic.net.oneway(j,raw)
 assert(!one||!road.fwd)
 if(q.flip)turns++
 const {x,z,th}=road.pos(q.s,q.d),c=Math.cos(th),sn=Math.sin(th)
 const [first,last]=road.P[j], [front,tail,,mirror]=bodyBounds[sp.id]
 assert(q.s>first+tail&&q.s<last-front-3.5)
 for(const u of [-tail,0,front,front+3.5])for(const v of [-mirror,mirror]){
  const X=x+c*u-sn*v,Z=z+sn*u+c*v,P=road.locate(X,Z,q.s,{})
  assert(P.d<road.at(road.hr,P.s)&&(one||P.d>0))
  if(road.free(P.s,true)||road.free(P.s,false)){
   const gap=road.land.sd(X,Z)
   clearance=Math.min(gap,clearance)
   assert(gap>=.25-1e-7,`corner in street furniture at ${road.kit.id} ${q.s} ${q.d} ${gap}`)
  }
 }
 checks++
}
// Run against the actual road and signed distance field rather than a
// flat test wall. This is the planted section with an opening at s=733.
function hitDivider(t){
 let count=0,nearest=Infinity
 for(const T of [t,t.rv])for(const sp of cars){
  const c=new Car(sp,T),[front,tail,w,mirror]=bodyBounds[sp.id]
  c.asst={...MODES.normal.asst}
  c.tr=hand(T,c)
  const outline=[[-tail,0],[front,0]]
  for(const sign of [-1,1])for(const [a,b]of [[front,w],[-tail,w],[-.52,w],[.25,mirror],[.75,mirror]])
   outline.push([a,b*sign])
  const s=T.fwd?T.mir(550):550
  for(const kph of (sweep?[15,60,110,170,220]:[60,170]))for(const angle of (sweep?[0,5,18,45,65,90]:[5,65,90])){
   c.reset(s,angle<21?3.05:5.77,kph/4.32)
   c.psi-=angle*Math.PI/180
   c.vx=Math.cos(c.psi)*kph/4.32;c.vz=Math.sin(c.psi)*kph/4.32
   c.fwd=c.spd=kph/4.32;c.ev.length=0
   const input={st:angle<10?-1:0,thr:1,brk:0,hb:0,steeringHeld:true}
   let hit=false
   for(let n=0;n<440;n++){
    c.step(DT,input)
    const u=T.fwd?T.mir(c.s):c.s
    if(u<500||u>697||c.d>9)break
    assert(c.d>0)
    const cs=Math.cos(c.psi),sn=Math.sin(c.psi)
    for(const [a,b]of outline){
     const gap=T.land.sd(c.x+cs*a-sn*b,c.z+sn*a+cs*b)
     nearest=Math.min(nearest,gap)
     assert(gap>0,`${sp.id} penetrated median at ${u}, speed ${kph}, angle ${angle}`)
    }
    if(c.scr)hit=true
   }
   assert(hit,`didn't reach median: ${sp.id} ${kph} ${angle}`)
   count++
  }
  // Cross at an actual gap, on both sides of the road.
  const at=T.fwd?T.mir(733):733
  c.reset(at,4,5)
  c.psi-=Math.PI/2
  c.vx=5*Math.cos(c.psi);c.vz=5*Math.sin(c.psi)
  c.ev.length=0
  for(let n=0;n<450&&c.d>-3;n++)c.step(DT,{st:0,thr:.3,brk:0,hb:0})
  assert(c.d<-3&&!c.ev.some(e=>e.t==='wall'),`${sp.id} blocked at opening`)
 }
 console.log(count,'divider contacts, minimum gap to collision surface (m)',nearest)
}
function kaohsiung(t,tf){
 hitDivider(t)
 const s=551.75,d=5.77,b=2.99,sp=cars[0]
 const centre=t.pos(s,0),outside=t.pos(s,d)
 assert(t.land.sd(centre.x,centre.z)<0)
 const lane=(want,street)=>roadRecovery(t,sp,s,want,tf,street)
 const inner={s,d:b,flip:false},outer=lane(d)
 assert.equal(outer.s,s)
 assert(Math.abs(outer.d-d)<1e-6)
 assert.deepEqual(lane(0),inner)
 // Both stopped traffic and a vehicle closing from behind reserve space.
 for(const [kind,at,v] of [['bus',0,0],['scoot',4.7,0],['sedan',-13,22]]){
  tf.clear()
  const car=tf.add(kind,0,s+at,1,v)
  const p=t.pos(s+at,d)
  Object.assign(car,{x:p.x,y:p.y,z:p.z,psi:p.th,vx:v*Math.cos(p.th),vz:v*Math.sin(p.th)})
  assert.deepEqual(lane(d),inner,kind)
  car.y+=5
  assert.deepEqual(lane(d),outer)
 }
 tf.clear()
 const person={...outside,who:'reader'}
 tf.walk={G:[{far:0,P:[person]}]}
 assert.deepEqual(lane(d),inner)
 tf.walk.G.length=0
 tf.err={P:[person]}
 assert.deepEqual(lane(d),inner)
 tf.err=null
 assert.deepEqual(lane(d,{visit(x,y,z,take){take(person,person.x,person.y,person.z,0,0,0,.4)}}),inner)
 // Exercise the same reset callback as the pause menu and stuck-car timer.
 for(const spec of cars){
  const p=new Car(spec,t)
  p.tr=hand(t,p);p.reset(s+2,d,27)
  let reset=0,cut=0,penalty=0,say=0
  const game={t,ro:{sunk:.7,back:1,nose:2},race:{p},v:{},cam:{reset(){cut++}},
   emit(k){if(k==='note')say++},footTraffic:()=>tf}
  const race={p,cars:[p,{s:26,d:-2}],t,phase:'race',trial:[{spoil(){}}],pen:[{take(){penalty++}}],
   findRoad:(s,d)=>Game.prototype.recoverRoad.call(game,s,d),emit:k=>{if(k==='reset')reset++}}
  Race.prototype.respawn.call(race,0)
  assert.equal(p.s,s);assert(Math.abs(p.d-d)<.001);assert.equal(p.shT,0)
  assert.equal(game.ro.sunk,0);assert.equal(game.ro.back,0);assert(game.v.cut)
  assert.deepEqual([cut,reset,penalty,say],[1,1,1,0])
  // An impassable queue must leave the player and race record untouched.
  for(let n=-40;n<=40;n+=5)for(const off of [b,d]){
   const pos=t.pos(s+n,off)
   tf.L.push({...pos,psi:pos.th,sp:{L:5,W:2}})
  }
  Race.prototype.respawn.call(race,0)
  assert.equal(p.s,s);assert.deepEqual([cut,reset,penalty,say],[1,1,1,1])
  // Submersion restores a dry lane. If it is temporarily blocked we
  // stay faded until the queue clears; don't drive down the divider.
  const water=Object.assign(game,{ro:{sunk:1.31,dry:{s,d,up:t.up},holes:[0,0],t:2,back:0},post:{},
   pass:{on:false},recoverRoad:Game.prototype.recoverRoad,
   v:{sh:{uFog:{value:{}}},P:{fog:[0]}}})
  Game.prototype.wander.call(water,1/30)
  assert(water.ro.sunk>1);assert.equal(cut,1);assert.equal(p.s,s)
  tf.L.length=0
  Game.prototype.wander.call(water,.16)
  assert.equal(water.ro.sunk,0);assert.equal(cut,2);assert.equal(p.s,s)
  assert(Math.abs(p.d-d)<.001);assert.equal(p.spd,0);assert.equal(water.post.fade,0)
  // Bridges can join an open city and a mountain during the same ride.
  // Ordinary roads keep the original race logic.
  p.tr=t;p.reset(160,1,7)
  Race.prototype.respawn.call(race,0)
  assert.equal(p.s,158);assert.equal(p.d,0)
  assert.deepEqual([cut,reset,penalty,say],[2,2,2,1])
 }
}
async function handover(t,rev,traffic){
 // Use the same starting chainage as the map. Also launch on the road
 // where the paused car used to reappear inside the Kaohsiung median.
 const file=new URL('../'+t.kit.dir+'line.json',import.meta.url)
 const line=new Line(t,JSON.parse(await readFile(file)))
 const reverse=new Line(rev,{h:1,d:Array.from(t.turn(line.d,-1))})
 const start=Math.round((t.kit.fxL||4600)*.1)+120
 let runs=0,margin=99
 for(const T of [t,rev])for(const sp of cars){
  const race=new Race(T,T===t?line:reverse,{car:sp.id,rival:'okami',rain:false,mode:'normal',level:1,seed:5})
  race.solo=true;race.phase='race'
  race.r.reset(26,-2,0)
  const p=race.p,I={st:.16,thr:1,brk:0,hb:0}
  p.tr=hand(T,p)
  const [front,tail,,w]=bodyBounds[sp.id]
  const g=Object.assign(Object.create(Game.prototype),{t:T,ro:{},race,tf:traffic})
  const samples=t.kit.id==='kh'?[start,550,3984]:[start]
  for(const s of samples){
   const q=roadRecovery(T,sp,s,1.7,traffic)
   p.reset(q.s,q.d,15)
   race.time=14
   for(let i=0;i<430;i++){
    g.ro.fly=1-i*DT/2.3
    const command=g.steady(I)
    race.step(DT,command)
    assert(!p.scr&&!race.ev.some(e=>!e.w&&e.t==='wall'),`${T.kit.id} ${sp.id} camera hit at ${p.s}`)
    race.ev.length=0
    const c=Math.cos(p.psi),sn=Math.sin(p.psi)
    for(const u of [front,-tail])for(const v of [w,-w]){
     const x=p.x+c*u-sn*v,z=p.z+sn*u+c*v
     const edge=T.locate(x,z,p.s,{}).d
     margin=Math.min(margin,edge)
     assert(edge>0&&T.land.sd(x,z)>.05,`${T.kit.id} ${sp.id} crossed centre during approach at ${p.s}`)
    }
   }
   g.ro.fly=.22
   assert.equal(g.steady(I),I,'handover must restore the unmodified player controls')
   runs++
  }
 }
 console.log(t.kit.id,runs,'camera approaches, nearest centre line (m)',margin)
}
for(const id of ['kh','tp','nfa']){
 const kit=TRACKS[id],t=trackFromPack(await packed(kit.dir+'world.png'))
 t.dress(kit,false)
 const land=new Ground(await packed(kit.dir+'ground.png'))
 lie(t,land)
 const rev=t.flip()
 lie(rev,land)
 const traffic=new Traffic(t,{n:0,land})
 for(const T of [t,rev])for(const [a,b]of T.P)for(let s=a;s<b;s+=sweep?2:31){
  if(sweep)for(const sp of cars)for(const d of [1.7,6])sample(T,traffic,s,d,sp)
  else sample(T,traffic,s,checks%2?1.7:6,cars[checks%cars.length])
 }
 if(sweep)await handover(t,rev,traffic)
 if(id==='kh')kaohsiung(t,traffic)
 console.log(id,checks,'safe placements so far')
}
assert(turns>0)
console.log('Street recovery passed', {checks,turns,clearance})
