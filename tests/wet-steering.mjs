// Run from the project root with node tests/wet-steering.mjs.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {CARS,AR} from '../js/cars.js'
import {TRACKS} from '../js/tracks.js'
import {steeringAngle,steeringPulse} from '../js/steering.js'

const kit=TRACKS.suhua
const read=file=>readFile(new URL('../'+kit.dir+file,import.meta.url))
const bytes=await read('world.png')
const tr=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64'))))
tr.kit=kit
const line=new Line(tr,JSON.parse(await read('line.json')))
// Five bends on each side. Measure where the car goes, not just body yaw.
const stations=[-1553,-3811,-2717,-813,-3379,2561,1699,1819,3221,661]
function turn(c,rain,kph,axis,seconds=.5){
 let total=0
 for(const station of stations){
  const sign=Math.sign(station)
  c.reset(Math.abs(station),0,kph/(3.6*AR.show))
  c.rainTime=rain?65:null
  c.kT=9
  c.thr=.8
  c.gear=kph<75?2:kph<118?3:4
  const start=c.psi
  const controls={st:axis*sign,thr:.8,brk:0,hb:0}
  for(let j=0;j<Math.round(seconds/DT);j++)c.step(DT,controls)
  assert.ok(sign*steeringAngle(c)>0,'wheel must not reverse under load')
  const delta=Math.atan2(c.vz,c.vx)-start
  total+=sign*Math.atan2(Math.sin(delta),Math.cos(delta))
 }
 return total*180/Math.PI/stations.length
}
for(const car of Object.keys(CARS))for(const rain of [true,false]){
 const {p}=new Race(tr,line,{car,rival:'tsubame',mode:'normal',rain})
 for(const kph of [60,85,102,120,140,160]){
  const [medium,high,full]=[.6,.85,1].map(st=>turn(p,rain,kph,st))
  assert.ok(full>=Math.max(medium,high),JSON.stringify({car,rain,kph,medium,high,full}))
  if(kph===85&&rain)console.log(car,'85 km/h wet',full.toFixed(2),'degrees')
 }
 // Hold past the automatic slide transition and test the tunnel exit.
 assert.ok(turn(p,rain,102,1,.86)>=turn(p,rain,102,.85,.86),car+' sustained steering')
 if(rain){
  const exit=kit.tun[1]
  p.reset(exit-9,0,25)
  p.thr=.62
  p.gear=3
  let wet=false
  for(let i=0;i<Math.round(.75/DT);i++){
   p.rainTime=65+i*DT
   p.step(DT,{st:0,thr:.62,brk:0,hb:0})
   for(const wheel of p.w){
    if(wheel.s<=exit)assert.equal(wheel.pool,0)
    else if(wheel.pool>0)wet=true
   }
  }
  assert.ok(wet && Number.isFinite(p.steerA) && !p.scr,car+' tunnel exit')
 }
}
const loaded={spd:25,beta:.32}
assert.ok(steeringPulse(loaded,1)>0)
assert.equal(steeringPulse(loaded,1),steeringPulse(loaded,-1))
assert.equal(steeringPulse(loaded,.5),0)
assert.equal(steeringPulse({...loaded,spd:2},1),0)
assert.equal(steeringPulse({...loaded,scr:1},1),0)
assert.equal(steeringPulse({spd:25},1),0)
console.log('Suhua turn-in and steering feedback passed')
