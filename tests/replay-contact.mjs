// Run with node tests/replay-contact.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Car,separateCars} from '../js/sim.js'
import {Race,MODES,DT} from '../js/race.js'
import {buildSpec} from '../js/cars.js'
import {poseOf} from '../js/view.js'
import {GEO,placeHub} from '../js/carview.js'
import {Recorder,Player} from '../js/replay.js'
import {Group,Vector3} from '../lib/three.module.min.js'

const bytes=await readFile(new URL('../data/world.png',import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64'))))
const body=new Group()
let peak=0,contacts=0
function check(c){
 const st=poseOf(c),geo=GEO[c.sp.id]
 body.rotation.set(-st.rol,0,st.pit,'YZX')
 body.position.y=st.drop
 st.w.forEach((q,i)=>{
  const anchor=placeHub(new Vector3(),body,geo,i,undefined)
  const hub=placeHub(new Vector3(),body,geo,i,q.y)
  const delta=hub.y-anchor.y
  assert(Math.abs(delta)<=.085001 && delta<=.070001)
  assert.equal(hub.x,anchor.x)
  assert.equal(hub.z,anchor.z)
  const raw=geo.R+q.y-anchor.y
  peak=Math.max(peak,Math.abs(raw))
  if(Math.abs(raw)<.069)assert(Math.abs(delta-raw)<1e-6)
 })
}
for(const id of Object.keys(GEO)){
 const cars=[1,-1].map(side=>{
  const c=new Car(buildSpec(id),track)
  Object.assign(c.asst,MODES.normal.asst)
  c.reset(2774,side*2,32)
  c.psi+=side*.45
  c.vx=32*Math.cos(c.psi);c.vz=32*Math.sin(c.psi)
  return c
 })
 const rec=new Recorder(2)
 rec.clear()
 cars[0].cruise=true
 for(let step=0;step<240;step++){
  if(step===4)cars[0].cruise=false
  cars.forEach((c,i)=>{
   c.step(DT,{st:i?-.4:.4,thr:.7,brk:0,hb:0})
   if(c.scr)contacts++
   check(c)
  })
  rec.step(DT,cars)
 }
 const temperatures=cars[0].w.map(w=>w.T)
 const last=cars[0].x,cut=rec.n
 cars[0].reset(2770,0,7)
 rec.step(1/60,cars)
 const player=new Player(rec,cars)
 assert.equal(player.c[0].cruise,true)
 player.seek(1/60)
 assert.equal(player.c[0].cruise,false)
 for(let frame=0;frame<cut;frame+=.25){
  player.seek(frame/60)
  player.c.forEach(check)
  assert.equal(separateCars(...player.c),null,'overlap during slow replay')
 }
 player.seek((cut-.5)/60)
 player.c[0].w.forEach((w,i)=>assert(Math.abs(w.T-temperatures[i])<.001))
 assert(Math.abs(player.c[0].x-last)<.001)
 player.seek(cut/60)
 assert(Math.abs(player.c[0].x-cars[0].x)<.001)
 assert.equal(player.c[0].vx,0)
}
assert(contacts>0&&peak>.15)
console.log('Roadside impact, slow replay and recovery passed', {contacts,peak})

const race=Object.assign(Object.create(Race.prototype),{
 phase:'race',t:{th_:()=>0},stat:{walls:0,hits:0},
 p:{sp:{L:4.2},psi:0,s:100},r:{sp:{L:4.2}}
})
for(const [gap,expected] of [[-1,false],[4,false],[6,true],[5,true],[4,false],[5,false],[6,true]]){
 race.r.s=race.p.s-gap
 race.posture()
 assert.equal(race.p.cruise,expected)
}
race.p.scr=1
race.posture()
assert.equal(race.p.cruise,false)
race.p.scr=0
race.posture()
assert.equal(race.p.cruise,false)
console.log('Clean lead, close pursuit and contact lockout passed')

// Two clear samples can still overlap between frames as the car turns.
// Rotate two end-to-end cars around a common point. The interpolated chord is shorter.
{
 const cars=[0,1].map(()=>new Car(buildSpec('tsubame'),track))
 for(const c of cars){c.reset(2774,0,7);c.step(DT,{st:0,thr:0,brk:0,hb:0});c.x=c.z=0}
 const rec=new Recorder(1)
 rec.clear()
 for(const angle of [-.1,.1]){
  cars[0].psi=angle
  cars[1].psi=angle
  cars[1].x=4.40*Math.cos(angle)
  cars[1].z=4.40*Math.sin(angle)
  assert.equal(separateCars(...cars),null)
  rec.step(1/60,cars)
 }
 const player=new Player(rec,cars)
 player.seek(.5/60)
 assert.equal(separateCars(...player.c),null)
 assert(player.c[1].x-player.c[0].x>=4.38)
}

// Fast glancing hit and sideways slide on both banks of the first bend.
for(const side of [-1,1])for(const slip of [0,.44]){
 const c=new Car(buildSpec('tsubame'),track)
 Object.assign(c.asst,MODES.normal.asst)
 c.reset(290,side*2,46)
 const direction=c.psi+side*.39
 c.psi=direction-side*slip
 c.vx=46*Math.cos(direction);c.vz=46*Math.sin(direction)
 let hit=false
 for(let step=0;step<240;step++){
  c.step(DT,{thr:.7,brk:0,hb:0,st:.28*side})
  if(c.scr)hit=true
  for(const w of c.w){
   if(track.typeAt(w.s,w.d>0)==='bank'){
    const edge=Math.abs(w.d)-track.at(w.d>0?track.hr:track.hl,w.s)
    assert(edge<.6,'wheel climbed the slope '+edge)
   }
  }
 }
 assert(hit)
}
console.log('Bank impacts and slides passed on both sides')

// The roadside lens must not snap when the second car enters its framing range.
const {SHOTS,trackside}=await import('../js/cam.js')
const subject={x:0,z:0,y:.5,zcg:.5,psi:0,s:100,spd:28}
const pan=trackside({pos:()=>({x:79,y:1,z:5})},179,5,1)
let prev
for(let i=0;i<=100;i++){
 const x=20-i*.18
 const frame=pan.f(.5,1,{a:subject,b:{...subject,x,s:100+x}})
 if(prev){
  assert(Math.abs(frame.fov-prev.fov)<.2)
  assert(Math.abs(frame.q.x-prev.q.x)<.35)
 }
 prev=frame
}
for(const side of [-1,1])for(const u of [0,.5,1]){
 const {p,q}=SHOTS.skim(side).f(u,u*3,{a:subject})
 assert(p.y>.25&&p.y<.55&&p.x<q.x&&Math.sign(p.z)===side)
}
console.log('Replay ground camera and telephoto framing passed')
