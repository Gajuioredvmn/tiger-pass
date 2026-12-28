// Run from the project root with node tests/handoff.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Cabin,DRAW} from '../js/cabin.js'
import {trackFromPack} from '../js/track.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Vector3} from '../lib/three.module.min.js'
import {actor} from '../js/rival-cut.js'
import {RIVALS} from '../js/story.js'

const bytes=await readFile(new URL('../data/cabin.png',import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
for(const profile of [null,...RIVALS.map(({car:rv})=>actor({rv}))]){
for(const fps of [30,60,120]){
  const cabin=new Cabin({},pack,{})
  const hands=[cabin.p.handL,cabin.p.handR]
  let shifted=false
  const stages=new Set()
  function drive(seconds,steer,beta=0,reach=0){
    for(let i=0;i<Math.round(seconds*fps);i++){
      cabin.pose({actor:profile,dt:1/fps,steer,car:{beta},reach,a:1,b:-1,ax:0,ay:0})
      const points=hands.map(hand=>{
        assert(hand.matrix.elements.every(Number.isFinite))
        const u=hand.material.uniforms
        assert([...u.fingers.value.toArray(),u.thumb.value].every(Number.isFinite))
        return new Vector3().setFromMatrixPosition(hand.matrix).applyMatrix4(cabin.U.rimInv.value)
      })
      assert(points[0].distanceTo(points[1])>.10,'hands too close')
      assert(points.some(({x,y,z},j)=>{
        const distance=Math.hypot(Math.hypot(x,y)-pack.h.RR,z)
        return distance<.0001 && hands[j].material.uniforms.releaseGrip.value===0
      }),'at least one hand must stay on the wheel')
      if(Math.abs(cabin.phase)===1)assert(points[0].x>points[1].x,'arms must cross')
      if(Number.isInteger(cabin.phase))stages.add(cabin.phase)
      if(hands[1].material.uniforms.m2.value.x===1)shifted=true
    }
  }
  drive(.5,1)
  assert.equal(cabin.phase,0)
  drive(.6,1,.36)
  assert.equal(cabin.phase,0,"small countersteer should keep both hands on the rim")
  drive(.6,1.25,.36)
  assert.equal(cabin.phase,1)
  drive(.6,3)
  drive(.9,-3,-.35)
  drive(.1,-3,-.35,1)
  drive(1.5,0)
  assert(shifted,'shift request lost during handoff')
  assert.equal(cabin.phase,0)
  assert.equal(cabin.reach,0)
  assert.deepEqual(stages,new Set([0,1,2,-1,-2]))
  console.log(profile?.name||'Player','handoff and shift passed at',fps,'fps')
}

// Check the clearance between sleeve sections from cuff to elbow during
// both passes. Radii follow the scaled, flared sleeve, in metres.
const driver=new Cabin({},pack,{})
for(const sign of [-1,1]){
 for(let j=0;j<=200;j++){
  driver.phase=sign*j/100
  driver.st=sign*(.15+j*.016)
  driver.travel=sign*Math.min(1.22,Math.abs(driver.st))
  driver.pose({actor:profile,dt:0,steer:driver.st,ax:0,ay:0,a:0,b:0,reach:0})
  const [l,r]=[driver.p.slL,driver.p.slR].map(h=>
   Array.from({length:31},(_,i)=>new Vector3(0,0,.01*i).applyMatrix4(h.matrix)))
  for(let a=0;a<31;a++)for(let b=0;b<31;b++){
   const diameter=.064+.00063*(a+b)
   assert(l[a].distanceTo(r[b])>diameter+.005,'sleeves overlap')
  }
 }
}

}

for(const input of [{steer:2},{reach:1},{car:{spd:18,brk:1}},{car:{spd:23,beta:-.26}}]){
 const cabin=new Cabin({},pack,{})
 const cruise={dt:1/60,car:{spd:18},steer:0,ax:0,ay:0,a:0,b:0,reach:0,cruise:true}
 for(let i=0;i<110;i++)cabin.pose(cruise)
 assert.equal(cabin.lean,1)
 for(let i=0;i<35;i++){
  cabin.pose({...cruise,...input})
  if(cabin.lean>0)assert(!cabin.phase && !cabin.reach)
 }
 assert.equal(cabin.lean,0)
 if(input.reach)assert.equal(cabin.reach,1)
 if(input.steer)assert.equal(cabin.phase,1)
}
console.log('Sleeve clearance and cruise handoffs passed')

// Approach the first hairpin from the long straight at two speeds.
// No brake or steering input until the hands have reached the wheel.
const world=await readFile(new URL('../data/world.png',import.meta.url))
const tr=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+world.toString('base64'))))
for(const fps of [30,60,120])for(const spd of [16,34]){
 const cabin=new Cabin({},pack,{})
 const car={tr,s:530,spd,beta:0}
 const input={dt:1/fps,car,steer:0,ax:0,ay:0,a:0,b:0,reach:0,cruise:true}
 let start,finish
 while(car.s<650){
  const previous=cabin.lean
  cabin.pose(input)
  if(previous===1&&cabin.lean<1)start=car.s
  if(previous>0&&!cabin.lean)finish=car.s
  assert.equal(cabin.phase,0)
  car.s+=spd/fps
 }
 assert(Math.abs((650-start)/spd-1.1)<.18,'return should scale with speed')
 assert((650-finish)/spd>.5,'both hands ready before entry')
 for(const h of [cabin.p.handL,cabin.p.handR]){
  const p=new Vector3().setFromMatrixPosition(h.matrix).applyMatrix4(cabin.U.rimInv.value)
  assert(Math.hypot(Math.hypot(p.x,p.y)-pack.h.RR,p.z)<.0001)
  assert.equal(h.material.uniforms.releaseGrip.value,0)
 }
 for(const direction of [1,-1]){
  input.steer=1.65*direction
  car.beta=.26*direction
  for(let i=0;i<fps*1.5;i++)cabin.pose(input)
  // after the first pass the other hand follows: nobody sits through a bend with his arms crossed
  assert.ok(cabin.phase===2*direction||cabin.phase===0,'arms still crossed '+cabin.phase)
 }
 console.log('Hairpin and countersteer passed', {fps,spd,start,finish})
}

// The left pane starts before the arm, stays clear through a countersteer,
// and only closes once the elbow is back inside. Check motor speed at each FPS.
for(const fps of [30,60,120]){
 const cabin=new Cabin({},pack,{})
 const input={dt:1/fps,car:{spd:24},steer:0,ax:0,ay:0,a:0,b:0,reach:0,cruise:true}
 const pane=cabin.U.uWindow
 let early=false
 for(let frame=0;frame<fps*2;frame++){
  const prev=pane.value
  cabin.pose(input)
  assert(pane.value>=prev&&pane.value-prev<1.7/fps)
  if(pane.value>.2&&!cabin.lean)early=true
  if(cabin.lean>.95)assert(pane.value>.94)
 }
 assert(early)
 assert.equal(pane.value,1)
 input.steer=-1.28
 for(let frame=0;frame<fps*2;frame++){
  const prev=pane.value
  cabin.pose(input)
  assert(pane.value<=prev&&prev-pane.value<1.4/fps)
  if(cabin.lean||frame<.3*fps)assert.equal(pane.value,1)
 }
 assert.equal(pane.value,0)
}
console.log('Driver window timing passed')

// Between transfers, measure both palms in wheel coordinates. A fixed
// position here means the palms are turning with the leather.
for(const fps of [20,30,60,120]){
 const cab=new Cabin({},pack,{})
 const pose=steer=>cab.pose({dt:1/fps,steer,car:{beta:0},a:0,b:0,reach:0,ax:0,ay:0})
 const palms=()=>[cab.p.handL,cab.p.handR].map(h=>
  new Vector3().setFromMatrixPosition(h.matrix).applyMatrix4(cab.p.wheel.matrix.clone().invert()))
 for(const sign of [-1,1]){
  for(const [start,end] of [[.2,1.15],[1.80,2.40],[2.6,3.6]]){
   for(let j=0;j<fps*1.6;j++)pose(sign*start)
   const base=palms()
   for(let j=1;j<=fps;j++){
    pose(sign*(start+(end-start)*j/fps))
    palms().forEach((p,i)=>assert.ok(p.distanceTo(base[i])<.001,'grip slipped on a steady turn'))
   }
  }
  // Reverse at full lock and check for sleeve intersections between stages.
  for(let j=0;j<fps;j++){
   pose(-sign*3.6)
   const [l,r]=[cab.p.slL,cab.p.slR].map(h=>
    Array.from({length:21},(_,i)=>new Vector3(0,0,.015*i).applyMatrix4(h.matrix)))
   for(let a=0;a<=20;a++)for(let b=0;b<=20;b++){
    assert.ok(l[a].distanceTo(r[b])>.069+.000945*(a+b),'sleeves collided on reversal')
   }
  }
 }
}
console.log('Rim tracking and full-lock reversals passed')

// Sample the same slow turn and draw at three refresh rates. No held
// frames, slipping between the fingers or jumps when leaving the rim.
for(const fps of [30,60,120]){
 const cab=new Cabin({},pack,{})
 const car={spd:22,beta:0}
 let anchor,prev,angle=0,prevHand
 for(let j=0;j<=7.4*fps;j++){
  const t=j/fps,road=Math.max(0,t-.6)
  const steer=.72*Math.sin(1.7*t)
  cab.pose({dt:1/fps,steer,car,habit:'okami',road,driveTime:12+t,gesture:road||null,ax:0,ay:0,a:0,b:0})
  const stick=cab.props.stick
  assert.ok(stick.visible)
  const local=cab.p.handL.matrix.clone().invert().multiply(stick.matrix)
  anchor??=local
  if(road>=DRAW.lips&&road<DRAW.taken){
   const filter=new Vector3(-.024,0,0).applyMatrix4(stick.matrix)
   assert.ok(filter.distanceTo(new Vector3(-.012,-.054,.005))<1e-6)
  }else local.elements.forEach((x,i)=>assert.ok(Math.abs(x-anchor.elements[i])<1e-6))
  const hand=new Vector3().setFromMatrixPosition(cab.p.handL.matrix)
  if(prevHand)assert.ok(hand.distanceTo(prevHand)<2.8/fps,'hand jumped at handoff')
  prevHand=hand
  const pos=new Vector3().setFromMatrixPosition(stick.matrix)
  if(prev)assert.ok(pos.distanceTo(prev)<2.45/fps,'discontinuous hand motion')
  if(j&&t<=.6)assert.ok(cab.st>angle&&pos.distanceTo(prev)>1e-5)
  prev=pos
  angle=cab.st
 }
}
console.log('Continuous smoking grip and return passed')
for(const fps of [30,60,120]){
 const cab=new Cabin({},pack,{})
 const o={car:{spd:24,beta:0},dt:1/fps,habit:'okami',driveTime:15,ax:0,ay:0,a:0,b:0,steer:0}
 cab.pose({...o,road:3.32,gesture:3.32})
 for(let j=1;j<fps*.24;j++){
  cab.pose({...o,road:3.32,gesture:3.32,exit:j/(fps*.24),steer:2,reach:1})
  assert.equal(cab.phase,0)
  assert.equal(cab.reach,0)
  assert.equal(cab.p.handR.material.uniforms.releaseGrip.value,0)
 }
 let peak=0
 for(let j=0;j<fps*.4;j++){
  cab.pose({...o,road:DRAW.wait,gesture:DRAW.wait})
  peak=Math.max(peak,cab.reach)
 }
 assert.ok(peak>.97,'missed shift after interrupted draw')
}

// A hairpin takes more than half a turn. Both hands have changed places once by then and begin again; they never leave the wheel both at
// once, never touch each other, and on the straight each is back where it was.
for(const [name,f] of [['on and on',t=>t<1?0:t<2.4?6*(t-1)/1.4:t<4?6:Math.max(0,6-4*(t-4))],['from lock to lock',t=>t<1?0:t<2?5.5:t<3?-5.5:0],['unhurried',t=>t<1?0:Math.min(6,(t-1)*1.5)*(t<8?1:Math.max(0,1-(t-8)/4))]])for(const sign of [-1,1])for(const fps of [30,60,120]){
 const cab=new Cabin({},pack,{}),car={beta:0,spd:12,sp:{id:'tsubame'}}
 let last,near=9,speed=0,most=0
 for(let i=0;i<14*fps;i++){
  cab.pose({dt:1/fps,steer:sign*f(i/fps),car,habit:'tsubame',a:0,b:0,reach:0,ax:0,ay:0})
  const hands=[cab.p.handL,cab.p.handR],at=hands.map(h=>new Vector3().setFromMatrixPosition(h.matrix))
  if(last)speed=Math.max(speed,...at.map((p,j)=>p.distanceTo(last[j])*fps))
  last=at;near=Math.min(near,at[0].distanceTo(at[1]));most=Math.max(most,Math.abs(cab.st))
  assert(hands.some(h=>h.material.uniforms.releaseGrip.value<.5),'both hands in the air: '+name)
 }
 assert(most>5.4&&near>.10&&speed<5.2,[name,fps,most,near,speed].join(' '))
 assert(cab.phase===0&&!cab.turns&&Math.abs(cab.travel)<.01,'hands not home again: '+name)
}
console.log('A full turn, hand over hand: passed')
