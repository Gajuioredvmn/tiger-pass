// Cross the actual Suhua lookout, including the view of the fireworks.
// --full runs all six drivers. Use --hz=20 or --hz=60 for other frame times.
import assert from 'node:assert/strict'
import {evening} from './terrace-scene.js'
import {ids,joint} from './foot-scene.js'

const hz=Number(process.argv.find(a=>a.startsWith('--hz='))?.slice(5)||30)
const dt=1/hz,full=process.argv.includes('--full')
let frames=0,trips=0
for(const id of full?ids:ids.slice(0,1)){
 const {w,t,cam,land,sh,view,tick}=await evening(id,-14)
 const where=()=>{
  const o=w.world(w.pos.x,w.pos.z,{})
  return {...o,...t.locateFull(o.x,o.z,{})}
 }
 const S=land.S,origin=[S.x,S.z]
 function step(v=0,across=0){
  w.move(v,across,...Array(3).fill(v>.9?1:0))
  tick(dt)
  frames++
  assert.equal(S.x,origin[0],'field changed under the player')
  assert.equal(S.z,origin[1])
  assert(Number.isFinite(cam.position.length()))
 }
 function start(s,d,i,j){
  const o=t.pos(s,d),p=w.local(o.x,o.z,{})
  w.settle()
  w.seat=w.go=w.still=w.from=w.ey=w.people.terrace=null
  w.bl=1;w.sw=0;w.mode='walk';w.people.bias=0;w.cd=3.05;w.cp=-.084
  assert(w.stood([p.x,p.z,w.psi-t.th_(s)-Math.atan2(j,i)]))
  for(let i=0;i<hz*.6;i++)step()
 }
 function held(label,v,time){
  const old=cam.position.clone(),o=where()
  let at=o,min=Infinity,change=0,body=9,hand=9,wall=9,prev=0,surge=0
  for(let k=0;k<Math.round(time*hz);k++){
   step(v)
   const q=where(),speed=Math.hypot(q.x-at.x,q.z-at.z)*hz
   if(k>hz*.78){
    min=Math.min(min,speed)
    surge=Math.max(surge,Math.abs(speed-prev))
    wall=Math.min(wall,land.sd(q.x,q.z))
    change=Math.max(change,old.distanceTo(cam.position)*hz-speed)
    if(w.people.close.length){
     const hands=[12,16].map(i=>{const m=joint(w,i,1);return w.world(m.x,m.z,{})})
     for(const p of w.people.close){
      body=Math.min(body,Math.hypot(q.x-p.x,q.z-p.z)-p.room)
      for(const m of hands)hand=Math.min(hand,Math.hypot(m.x-p.x,m.z-p.z)-p.radius)
     }
    }
   }
   at=q;prev=speed;old.copy(cam.position)
  }
  const dx=o.s-at.s
  const report=[id,label,hz,...[dx,at.s,at.d,min,surge,wall,body,hand,change].map(x=>+x.toFixed(3))].join(' ')
  console.log(report)
  // Chen starts on the far side of his car. Check forward progress
  // and the actual aisle reached, independently of driver stamina.
  assert(min>.24&&dx>time*(v>.9?1.6:.39),report)
  if(label==='rush'||label==='entry')assert(at.s<100&&at.d>16,report)
  assert(wall>=.24&&body>-.012&&hand>-.04,report)
  assert(change<2.4,report)
  assert(sh.uTerrace.value.w>.9)
  trips++
 }
 function auto(action){
  const rail=action==='rail'
  if(rail)w.strike('rail')
  else w.home_()
  const g=w.go
  assert(g)
  const old=w.pos.clone()
  let k=0,body=9,hands=9
  while((w.go||w.seat)&&k++<hz*54){
   const up=!w.seat
   step()
   if(up){
    const {x,z}=w.body
    for(const b of view.lots.L){
     if((b.x-x)**2+(b.z-z)**2>20)continue
     const c=Math.cos(b.psi),s=Math.sin(b.psi)
     const room=(X,Z)=>Math.max(Math.abs((X-b.x)*c+(Z-b.z)*s)-b.sp.L/2,
      Math.abs((Z-b.z)*c-(X-b.x)*s)-b.sp.W/2)
     body=Math.min(body,room(x,z))
     for(const j of [11,12,15,16]){
      const hand=joint(w,j,1),m=w.world(hand.x,hand.z,{})
      hands=Math.min(hands,room(m.x,m.z))
     }
    }
    assert(old.distanceTo(w.pos)*hz<6.2,id+' jumped to '+action)
    if(w.seat?.down)assert(Math.hypot(w.pos.x-g.x,w.pos.z-g.z)<.31)
   }
   old.copy(w.pos)
  }
  assert(!w.go&&!w.seat)
  if(rail){
   assert.equal(w.still?.P.id,'rail')
   assert(Math.hypot(w.pos.x-g.x,w.pos.z-g.z)<.23)
   const point=w.world(g.at.x,g.at.z,{})
   assert(Math.abs(t.kit.deck.rail-t.locateFull(point.x,point.z,{}).d-g.reach)<.012)
   for(let i=0;i<hz;i++)step()
  }else{
   assert.equal(w.mode,'lean',id+' did not get home')
   assert.equal(sh.uTerrace.value.w,0)
   w.walk()
   for(let i=0;i<hz*3.3;i++)step()
   assert(!w.seat&&w.mode==='walk')
  }
  console.log(id,action,+(k*dt).toFixed(2)+' s',+body.toFixed(3),+hands.toFixed(3))
  assert(body>.235&&hands>.055,id+' too close to parked car')
  trips++
 }
 held('entry',.57,23)
 auto('home')
 auto('rail')
 step(.26,-.44)
 assert(!w.still&&!w.go)
 auto('back')
 held('rush',1,5.7)
 start(82,20.67,-1,0)
 held('aisle',.57,14.2)
 start(99,19.9,-1,0)
 held('cafe',.56,15.63)
 for(const [s,d,j] of [[93.4,18.3,-1],[68,18.7,1]]){
  start(s,d,0,j)
  for(let i=0;i<5*hz;i++)step(.57)
  const q=where()
  assert(w.body.spd<.07&&Math.abs(s-q.s)<.56)
  for(let i=0;i<hz;i++)step(-.62)
  assert((q.d-where().d)*j>.27,id+' reverse')
  trips++
 }
 start(22.5,18.04,1,0)
 auto('west')
 // A cancelled tap should leave no hidden target that takes over later.
 w.strike('rail')
 assert(w.go)
 step(.13)
 assert(!w.go)
 w.dispose()
 assert.equal(sh.uTerrace.value.w,0)
}
console.log({hz,trips,frames})
