// Real thumb paths include noisy diagonals, stutters, missed inputs,
// pauses and a quick about-face. Repeat at different points in the show.
import assert from 'node:assert/strict'
import {evening} from './terrace-scene.js'
import {ids,joint} from './foot-scene.js'
const full=process.argv.includes('--full')
let seed=19650218
const rng=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
const roll=Math.random
Math.random=rng
const cadence=[16,17,15,18,34,24,12,50,33,22,33,25,28,16,16,15,17,33,27,100,19,23,17,36,17,13,50,21,14,33,48]
let frames=0,fail=0,runs=0
for(const id of full?ids:['tsubame']){
 const {w,land,t,cam,tick}=await evening(id,97)
 const where=()=>{
  const p=w.world(w.pos.x,w.pos.z,{})
  return {...t.locateFull(p.x,p.z,{}),x:p.x,z:p.z}
 }
 const original=land.S
 const origin=[original.x,original.z]
 function step(dt,f,s,r=0){
  w.move(f,s,r,r*.5,r*.2)
  tick(dt)
  assert(Number.isFinite(cam.position.length()))
  frames++
 }
 let serial=0
 for(const [s,d,j,len,side,speed] of [
  [82,20.67,-1,11,.036,.58],[73,18.4,1,13,-.047,.63],
  [99,19.86,-1,15,.04,.56],[47,17.12,1,15,.029,.54],
  [80,18.46,-1,9,-.028,.71],[72,19.19,1,12,.025,.61],
  [57,16.39,-1,13,-.037,.54],[80.4,20.46,1,12,-.049,.52],
  [99,16.93,-1,7,.032,1],[75,18.68,1,6,.01,.88],
  [69,19.94,-1,7,-.015,.94],[83,19.9,-1,12,-.04,.62],
 ]){
  const a=t.pos(s,d),p=w.local(a.x,a.z,{})
  w.settle();w.go=w.seat=w.still=w.from=w.ey=w.people.terrace=null
  w.bl=1;w.sw=0;w.mode='walk';w.people.bias=0;w.cd=3.05;w.cp=-.084
  assert(w.stood([p.x,p.z,w.psi-t.th_(s)-(j===-1?Math.PI:0)]))
  for(let i=0;i<18;i++)step(1/30,0,0)
  let at=where(),before=at,elapsed=0,idle=0,streak=0,pause=0,retreat=0
  let min=9,pad=9,hand=9,wall=9,greatest=0
  let prev=0,largest=0,progress=0,nearest
  const move=duration=>{
   let i=0
   while(i<duration){
    const dt=cadence[serial++%cadence.length]*.001
    const dx=side+Math.sin(5.62*elapsed)*.026+(rng()-.5)*.046
    const f=(speed+.034*Math.sin(4.87*elapsed)+(rng()-.5)*.034)
    const back=elapsed>=len
    step(dt,back?-.67:f,dx,back?0:speed>.8?.87:0)
    elapsed+=dt;i+=dt
    const q=where(),v=Math.hypot(q.x-at.x,q.z-at.z)/dt
    if(i>.79){
     if(v<.13){idle+=dt;streak+=dt;if(streak>pause){pause=streak;nearest=[q.s,q.d,w.people.gap,w.people.bias]}}
     else streak=0
     min=Math.min(min,v);greatest=Math.max(greatest,v)
     wall=Math.min(wall,land.sd(q.x,q.z))
     largest=Math.max(largest,Math.abs(v-prev))
     if(w.people.close.length){
      const hands=[12,16].map(k=>{const m=joint(w,k,1);return w.world(m.x,m.z,{})})
      for(const c of w.people.close){
       pad=Math.min(pad,Math.hypot(q.x-c.x,q.z-c.z)-c.room)
       for(const m of hands)hand=Math.min(hand,Math.hypot(m.x-c.x,m.z-c.z)-c.radius)
      }
     }
    }
    prev=v;at=q
   }
  }
  move(len)
  progress=j*(at.s-before.s)
  before=at
  move(2.8)
  retreat=j*(before.s-at.s)
  for(let k=0;k<85;k++)step(1/30,0,0)
  assert.equal(land.S,original)
  assert.deepEqual([original.x,original.z],origin)
  const still=where()
  for(let k=0;k<22;k++)step(1/30,0,0)
  const end=where(),drift=Math.hypot(still.x-end.x,still.z-end.z)
  const passed=pause<.17&&progress>len*.34&&retreat>.57&&pad>-.017&&wall>.24&&hand>-.045&&drift<.073
  if(!passed)fail++
  runs++
  const fmt=X=>X.map(n=>+n.toFixed(3)).join(' ')
  console.log(passed?'PASS':'FAIL',id,s,d,j,'m',fmt([progress,retreat]),'stall',fmt([idle,pause]),'v',fmt([min,greatest,largest]),'clear',fmt([wall,pad,hand,drift]),nearest?fmt(nearest):'')
 }
 w.dispose()
}
Math.random=roll
console.log({runs,frames,fail})
assert.equal(fail,0)
