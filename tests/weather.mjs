import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {Windshield} from '../js/fx.js'
import {shower,waterLevel,puddle,hydroplane,fitting} from '../js/weather.js'

const data=name=>readFile(new URL('../data/'+name,import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await data('world.png')).toString('base64'))))
const line=new Line(track,JSON.parse(await data('line.json')))

assert.equal(shower(560,8),0)
assert.ok(waterLevel(560,8)>0)
assert.equal(shower(1180,8),1)
assert.equal(hydroplane(1,20,3200),0)
assert.equal(hydroplane(1,45,0),0)
assert.equal(hydroplane(1,45,3200),1)
assert.equal(fitting(19,3,-.28,[]),'grate')
assert.equal(fitting(52,-1.14,-2,[]),'cover')
const [[start,end]]=track.bridges
assert.equal(fitting(start,0,-2,track.bridges),'joint')
assert.equal(fitting(end,0,-2,track.bridges),'')
function drive(rain,v){
 const race=new Race(track,line,{car:'tsubame',rival:'kitsune',mode:'normal',rain})
 race.go()
 race.time=8
 race.p.reset(start-6,0,v)
 let peak=0,pull=0,joints=0
 for(let i=0;i<1/DT;i++){
  race.step(DT,{st:0,brk:0,hb:0,thr:.35})
  const p=race.p
  peak=Math.max(peak,p.hydro)
  pull=Math.max(pull,Math.abs(p.pullWater))
  for(const w of p.w)assert.equal(w.pool,rain?puddle(w.s,w.d,waterLevel(w.s,p.rainTime)):0)
  joints+=race.ev.splice(0).filter(e=>!e.w&&e.part==='joint').length
 }
 console.log({peak,pull,joints})
 return {peak,pull,joints}
}
const fast=drive(true,40)
assert.ok(fast.peak>0&&fast.pull>0&&fast.joints>0)
assert.equal(drive(true,15).peak,0)
assert.equal(drive(false,40).peak,0)

// A wet road can feed the wake even between showers.
const glass=new Windshield()
for(let i=0;i<90;i++)glass.update(1/60,0,32,.9,0,0,true,0,.48)
assert.equal(glass.exposure,0)
assert.ok(glass.rate>0&&glass.wash[255]>.4&&glass.beads.drops.length>0)
for(let i=0;i<360;i++)glass.update(1/60,0,32,0,0,0,true,0,.48)
assert.equal(glass.rate,0)
assert.equal(glass.wash[255],0)
