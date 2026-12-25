import assert from 'node:assert/strict'
import {Sound} from '../js/audio.js'

// A slow frame crossing a sweep boundary must start at the current blade position.
const sound=new Sound()
const starts=[],levels=[]
sound.ctx={currentTime:3,createBufferSource:()=>({
 playbackRate:{setTargetAtTime(){}},connect(){},stop(){},start(t,offset){starts.push(offset)}
})}
sound.rainMix=Array.from({length:4},(_,i)=>({
 gain:{gain:{setTargetAtTime(v){levels[i]=v}}},buf:{duration:i===3?1/.79:6.75}
}))
const weather={x:.8,y:0,z:20},inside={value:1},cars=[{water:0},{water:1}]
const game={v:{post:{U:{weather:{value:weather},inside}},cars},state:'race'}
sound.rainSound(game,true)
assert.equal(starts.length,4)
const dryLane=levels[2]
weather.y=1.4
game.state='replay'
game.rf=1
sound.rainSound(game,true)
assert.equal(starts.length,5)
assert.ok(Math.abs(starts[4]-(1.4-1/.79))<1e-6)
assert.ok(levels[2]>dryLane)
inside.value=0
sound.rainSound(game,true)
assert.equal(levels[3],0)
weather.x=0
sound.rainSound(game,true)
assert.ok(sound.rainMix.every(l=>!l.src))
assert.deepEqual(levels,[0,0,0,0])

// The mechanical assembly and the wet-glass pass use the same sweep clock.
import {makeWipers,wiperMotion,WIPE} from '../js/fx.js'
import * as T from '../lib/three.module.min.js'
const middle=(.055+WIPE.up)/2
for(const [phase,angle] of [[0,.055],[.25,middle],[.5,WIPE.up],[.75,middle],[1,.055]]){
 const [a,lip,jitter]=wiperMotion(phase/.79)
 assert.ok(Math.abs(a-angle)<1e-6)
 assert.ok(Math.abs(jitter)<.005)
 if(phase===.25||phase===.75)assert.equal(Math.sign(lip),phase===.25?1:-1)
}
const motion=new T.Vector3(...wiperMotion(.31))
makeWipers()({render(mesh){
 assert.equal(mesh.count,2)
 assert.ok(mesh.material.uniforms.motion.value.equals(motion))
 mesh.geometry.computeBoundingBox()
 assert.ok(mesh.geometry.boundingBox.max.z>.05)
 assert.ok(Math.abs(mesh.geometry.boundingBox.max.x-WIPE.tip)<.001)
 assert.ok(WIPE.tip-WIPE.heel<WIPE.gap)
 assert.ok(WIPE.tip>.73 && WIPE.up>Math.PI/2)
}},null,new T.Matrix4(),motion,1)

// The once-per-frame wipe must clear the entire swept interval, including
// when a coarse frame crosses the top of the arc. Unswept glass stays wet.
import {Windshield} from '../js/fx.js'
for(const hz of [15,30,60,120]){
 const glass=new Windshield()
 glass.load.fill(1);glass.age.fill(1)
 glass.cycle=.20;glass.rate=.95
 while(glass.cycle<.26)glass.update(1/hz,1,27,0,0)
 assert.ok(glass.load[127]<.16)
 assert.equal(glass.data[255*4],255)
 while(glass.cycle<.55)glass.update(1/hz,1,27,0,.5)
 assert.ok(glass.load[127]>.4&&glass.load[254]<.25)
 assert.ok(glass.flow>0)
 for(let i=0;i<hz*4;i++)glass.update(1/hz,0,27,0,0)
 assert.equal(glass.rate,0)
 assert.equal(glass.cycle%1,0)
 assert.ok(glass.load.every(x=>x===0))
 glass.update(1/hz,1,30,1,0)
 assert.ok(glass.rate>1)
}

// The linkage and rubber share one clock, including the final pass under cover.
const wetSound=new Sound(),cues=[]
wetSound.ctx={currentTime:4,createBufferSource:()=>({
 playbackRate:{setTargetAtTime(){}},connect(){},stop(){},start(t,offset){cues.push([this.buffer.id,this.playbackRate.value,offset])}
})}
wetSound.rainMix=Array.from({length:7},(_,id)=>({
 gain:{gain:{setTargetAtTime(){}}},buf:{duration:1.3,id}
}))
const U=game.v.post.U
U.motor={value:{x:1.25,y:.92}}
U.thunder=0;weather.x=1;inside.value=1
wetSound.rainSound(game,true)
wetSound.rainSound(game,true)
assert.equal(cues.filter(([id])=>id===6).length,1)
for(const id of [3,5])assert.deepEqual(cues.find(([i])=>i===id),[id,1.3*.92,.325])
weather.x=0;U.thunder=-1
wetSound.rainSound(game,true)
assert.deepEqual(wetSound.rainMix.map(l=>!!l.src),[false,false,false,true,false,true,false])
U.motor.value.y=0
wetSound.rainSound(game,true)
assert.ok(wetSound.rainMix.every(l=>!l.src))

// A loaded motor and a moving rubber lip have opposite gain envelopes.
const mix=[]
wetSound.rainMix.forEach((layer,i)=>{
 layer.gain.gain.setTargetAtTime=v=>{mix[i]=v}
})
weather.x=1
U.motor.value={x:2,y:.94}
wetSound.rainSound(game,true)
const reversal=mix.slice()
U.motor.value.x=2.25
wetSound.rainSound(game,true)
assert.ok(mix[3]>reversal[3] && mix[5]<reversal[5])

// Repeated frames at the same reversal cannot double-trigger the linkage.
const knocks=[]
wetSound.play=(key,opt)=>knocks.push([key,opt.pan])
for(const phase of [2.49,2.51,2.52,2.97,3,3.02]){
 U.motor.value.x=phase
 wetSound.rainSound(game,true)
}
assert.deepEqual(knocks,[['detent',-.21],['detent',.12]])
inside.value=0
U.motor.value.x=3.51
wetSound.rainSound(game,true)
assert.equal(knocks.length,2)

// Two contacting caps become one; mass remains pinned until drag wins.
import {RainDrops} from '../js/fx.js'
const caps=new RainDrops(),age=new Float32Array(256).fill(1)
caps.add(126,110,3)
caps.add(128,110,3)
caps.step(.04,1,0,0,0,age)
const merged=caps.drops[0]
assert.ok(merged.m>6 && merged.y<110)
assert.ok(caps.pixels.some(v=>v>0))
caps.step(.04,1,35,1,0,age)
caps.step(.04,1,35,1,0,age)
assert.ok(merged.vx>0 && merged.vy>0)
caps.step(.04,1,35,-1,0,age.fill(0))
assert.ok(!caps.drops.includes(merged))

// The footprint of each tyre controls the wet-road layer, not the motor.
inside.value=1;weather.x=1;weather.z=24
cars[1].contact=1
sound.rainSound(game,true)
assert.ok(levels[2]>0)
cars[1].contact=0
sound.rainSound(game,true)
assert.equal(levels[2],0)
cars[1].contact=1;weather.z=0
sound.rainSound(game,true)
assert.equal(levels[2],0)

// The player and rival must both leave a wake at the tyre contact patches.
// Exercise the real emitter without requiring a WebGL context.
import {FX} from '../js/fx.js'
function wake({slot=0,rain=1,speed=34,seat=false,load=2500,tun=null}={}){
 const sheets=[]
 const fx={sh:{uRain:{value:rain}},t:1,side:[0,0],sprayPhase:new Float32Array(8),
  skid:Array.from({length:8},()=>({on:false})),mist:{put:p=>sheets.push(p)},
  trail:Array.from({length:4},()=>({h:[],p:{},d:{},k:{},m:{}})),TN:0,trU:{uTK:{}}}
 const cv={geo:{ax:1.2,tr:1.5,tail:[-2,.7,.5]},g:{},body:{matrixWorld:new T.Matrix4()}}
 const car={x:0,y:.45,z:0,s:10,d:0,psi:0,vx:speed,vz:0,spd:speed,tr:{kit:{tun}},
  w:Array.from({length:4},()=>({yr:0,Fz:load,sf:{rough:0}}))}
 FX.prototype.car.call(fx,slot,car,cv,.08,{seat,leaves:0})
 return sheets
}
for(const slot of [0,1]){
 const mist=wake({slot})
 assert.ok(mist.length>wake({slot,speed:12}).length)
 assert.equal(new Set(mist.map(p=>p.aP[2])).size,2)
 assert.ok(mist.every(p=>p.aP[1]===.10&&p.aV[0]<34&&p.aV[1]>0))
 assert.ok(new Set(mist.map(p=>p.aT[0])).size>1)
}
for(const opts of [{seat:true},{rain:0},{load:0},{speed:0},{tun:[0,15]}]){
 assert.equal(wake(opts).length,0)
}

// A direct, close wake delivers more bursts than a distant or offset car.
import {tyreWake} from '../js/fx.js'
const follower={s:0,d:0},leader={s:7,d:0,spd:34,w:Array.from({length:4},()=>({Fz:2400}))}
const strength=opts=>tyreWake(follower,{...leader,...opts})
assert.ok(strength({})>strength({s:14})&&strength({s:14})>strength({s:30}))
assert.ok(strength({d:1})<strength({}))
assert.ok(strength({spd:15})<strength({}))
for(const opts of [{d:3},{s:-4},{s:40},{spd:0},{w:[{Fz:0}]}])assert.equal(strength(opts),0)
assert.equal(tyreWake(follower,leader,[4,20]),0)
function bursts(power){
 const drops=new RainDrops()
 const hits=new Set()
 for(let i=0;i<120;i++){
  drops.spray(1/30,power,.6)
  if(drops.hit)hits.add(drops.hit)
 }
 return hits.size
}
assert.ok(bursts(strength({}))>bursts(strength({s:19})))
assert.equal(bursts(0),0)

// Repeated control frames reuse the event and cannot retrigger its sound.
const splat=new Sound(),attacks=[]
splat.ctx={currentTime:1,createBufferSource:()=>({playbackRate:{},connect(){},start(t,offset){attacks.push(offset)},stop(){}})}
splat.G=()=>({gain:{linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}})
splat.rainMix=[{buf:{}},null,{buf:{}}]
const packet={age:0,power:.82,pan:.1}
splat.glassStrike(packet)
splat.glassStrike(packet)
splat.glassStrike({...packet,age:.4})
assert.equal(attacks.length,2)
splat.glassStrike({...packet})
assert.equal(attacks.length,4)

// A saturated rain map must not erase the difference between 8 m and 30 m.
// Compare at the same stroke position, then follow the blade across the pane.
for(const hz of [15,30,60,120]){
 const run=(gap)=>{
  const glass=new Windshield(),wake=strength({s:gap})
  glass.load.fill(1)
  glass.age.fill(1)
  const advance=phase=>{
   while(glass.cycle<phase-1e-6)
    glass.update(Math.min(1/hz,(phase-glass.cycle)/(glass.rate||1.1)),1,34,wake,0,0,false)
  }
  advance(3.11)
  return {glass,advance}
 }
 const far=run(30).glass,{glass,advance}=run(8)
 const blue=127*4+2
 assert.equal(far.data[blue],0)
 assert.ok(glass.data[blue]>220)
 advance(3.29)
 assert.equal(glass.data[blue],0)
 assert.ok(glass.data[240*4+2]>200)
 advance(3.44)
 assert.equal(glass.data[240*4+2],0)
 advance(3.68)
 assert.ok(glass.data[blue]>220)
 for(let j=0;j<hz;j++)glass.update(1/hz,1,34,0,0,0,false)
 assert.ok(glass.wash.every(v=>v===0))
}

// A long dry drive must not give procedural drops a head start at the exit.
import {tunnelCover} from '../js/fx.js'
assert.equal(tunnelCover(null,100),0)
for(const hz of [15,30,60,120]){
 const pane=new Windshield(),tunnel=[1690,1996]
 const dt=1/hz
 for(let i=0;i<2*hz;i++)pane.update(dt,1,25,0,0)
 assert.ok(pane.load[255]>0)
 pane.update(dt,0,25,0,0)
 assert.ok(pane.load[255]>0) // existing water drains instead of blinking off
 for(let i=0;i<5*hz;i++)pane.update(dt,0,25,0,0)
 for(const s of [1989,1993,1995.99,1996]){
  const rain=1-tunnelCover(tunnel,s)
  assert.equal(rain,0)
  pane.update(dt,rain,25,0,0)
  assert.equal(pane.exposure,0)
  assert.equal(pane.beads.drops.length,0)
 }
 assert.equal(tunnelCover(tunnel,1997.5),.5)
 assert.equal(tunnelCover(tunnel,1999),0)
 pane.update(dt,1,25,0,0)
 assert.equal(pane.exposure,dt)
 assert.ok(pane.load[255]<.13)
 for(let i=1;i<2*hz;i++)pane.update(dt,1,25,0,0)
 assert.ok(pane.exposure>1.9 && pane.beads.drops.length>0)
}
