import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {Cams} from '../js/cam.js'
import {RIVALS} from '../js/story.js'

const data=name=>readFile(new URL('../data/'+name,import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await data('world.png')).toString('base64'))))
const line=new Line(track,JSON.parse(await data('line.json')))

// Solo pace under sustained lead. Skip the early gap win for a full-course
// comparison and use the actual cars assigned to each opponent.
let last=Infinity
for(const [level,{car:rival}] of RIVALS.entries()){
 const race=new Race(track,line,{car:'tsubame',rival,level,seed:11})
 race.go()
 const {r,p,ai}=race
 while(r.s<track.finish&&race.time<180){
  race.time+=DT
  race.strategy(DT)
  r.step(DT,ai.step(DT,p))
  assert(!r.ev.some(e=>e.t==='wall'),rival+' wall at '+r.s)
  r.ev.length=0
 }
 assert(r.s>=track.finish&&race.time<last)
 last=race.time
 console.log(rival,last.toFixed(2))
 if(level===2){
  assert.equal(ai.ease,0)
  assert.equal(ai.gain,1)
  r.reset(200,0,35)
  p.reset(220,.25,25)
  r.spd=35;p.spd=25
  race.strategy(DT)
  assert.equal(ai.passSide,-1)
  p.d=-.05
  race.strategy(DT)
  assert.equal(ai.passSide,-1)
  p.s=r.s+7
  race.strategy(DT)
  assert(ai.block>0)
  const cam=new Cams(track)
  cam.reset()
  r.beta=.4
  for(let i=0;i<20;i++)cam.drive(r,null,1/60)
  assert(cam.slipView>.9)
  r.beta=0
  for(let i=0;i<60;i++)cam.drive(r,null,1/60)
  assert(cam.slipView<.01)
  cam.reset()
  assert.equal(cam.slipView,0)
 }
}
