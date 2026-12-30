import assert from 'node:assert/strict'
import {packed,ids} from './foot-scene.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {Ground,lie,hand} from '../js/open.js'
import {fitting,JOINT_WIDTH,jointPitch} from '../js/weather.js'
import {buildSpec} from '../js/cars.js'
import {Car} from '../js/sim.js'
import {tyreSeam} from '../js/audio.js'
const K=TRACKS.tp,t=trackFromPack(await packed(K.dir+'world.png'))
t.dress(K,false)
lie(t,new Ground(await packed(K.dir+'ground.png')))
const rev=t.flip()
lie(rev,t.land)

const [[a,b]]=t.bridges
assert.equal(jointPitch(12,105),26)
assert.equal(jointPitch(a,b),104)
assert.equal(fitting(a-1,.3,-4,t.bridges),'')
let count=0
for(let x=a;x<b;x+=jointPitch(a,b)){
 const w={}
 for(const [u,depth] of [[0,0],[.5,.0025],[.99999,0]]){
  assert.equal(fitting(x+u*JOINT_WIDTH,.3,-4,t.bridges,w),'joint')
  assert.equal(w.seam,x)
  assert.ok(Math.abs(depth-w.dip)<1e-8)
 }
 assert.equal(fitting(x+JOINT_WIDTH+.001,.3,-4,t.bridges,w),'')
 count++
}
assert.equal(count,15)
for(const rate of [16000,22050,44100,48000]){
 const pad=tyreSeam(rate)
 assert.equal(pad.length,Math.ceil(rate*.118))
 assert.ok(Math.abs(pad[0])+Math.abs(pad.at(-1))<1e-6)
 const rms=Math.sqrt(pad.reduce((s,v)=>s+v*v,0)/pad.length)
 assert.ok(rms>.04&&rms<.16&&Math.max(...pad.map(Math.abs))<.72)
}
let runs=0
for(const id of ids)for(const tr of [t,rev]){
 const p=new Car(buildSpec(id),tr)
 p.tr=hand(tr,p)
 const run=(v,theta=0)=>{
  const s=a+jointPitch(a,b)*6
  p.reset((tr===t?s:t.mir(s))-7,tr===t?3.65:-3.65,v)
  p.psi+=theta
  let hits=0,ez=0,knee=0,seen=new Set(),seams=new Set()
  for(let i=0;i<Math.ceil(240*Math.min(10,13/v));i++){
   p.step(1/240,{st:0,thr:v<3?.07:.18,brk:0,hb:0})
   for(const e of p.ev)if(e.t==='surface'&&e.part==='joint'){hits++;assert.equal(e.pan,0)}
   p.ev.length=0
   p.w.forEach((w,j)=>{if(w.fitting==='joint'){seen.add(j);seams.add(w.seam)}})
   knee=Math.max(knee,Math.abs(p.pit));ez=Math.max(ez,Math.abs(p.vy||0))
  }
  assert.equal(hits,v>3?1:0,id+' at '+v+' m/s')
  assert.deepEqual([...seams],[s])
  assert.equal(seen.size,4)
  assert.ok(knee<.025&&ez<.24)
  runs++
 }
 // Reset straight onto the same strip each time. No duplicate on the
 // rear axle and no suppression of the next trip across it.
 run(35);run(15,.08);run(51);run(2)
}
console.log({runs,count})
