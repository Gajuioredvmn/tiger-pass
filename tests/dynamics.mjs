import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {shower,waterLevel,crosswind} from '../js/weather.js'
import {tyreWake} from '../js/fx.js'
import {Sound} from '../js/audio.js'

const data=name=>readFile(new URL('../data/'+name,import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await data('world.png')).toString('base64'))))
const line=new Line(track,JSON.parse(await data('line.json')))
const race=new Race(track,line,{car:'tsubame',rival:'kitsune',mode:'normal'})
const car=race.p
race.go()
car.reset(200,0,19)
for(let j=0;j<45;j++)car.step(DT,{st:0,thr:.2,hb:0,brk:0})
car.psi+=.26
for(let j=0;j<240;j++){
 car.step(DT,{st:j<80?-.95:0,thr:0,hb:0,brk:0})
}
const hits=car.ev.filter(e=>e.t==='grip')
assert.equal(hits.length,1)
assert.ok(hits[0].force>0&&hits[0].force<=1)
const sound=new Sound()
sound.ok=true
let played
sound.play=(name,opts)=>played={name,...opts}
sound.event(hits[0],race.cars,{},'cockpit')
assert.equal(played.name,'thud')
assert.ok(played.v>0&&played.r<1)
assert.equal(shower(560,1),0)
assert.equal(shower(560,15),0)
assert.ok(waterLevel(560,1)>waterLevel(560,15))
const lead={s:14,d:.8,spd:34,w:car.w}
const driver={s:0,d:0,spd:30}
const gust=Math.abs(crosswind(200,1))
assert.ok(tyreWake(driver,lead,null,0,-gust)>tyreWake(driver,lead,null,0,gust))

// Isolate contact sound from exhaust and wind and measure both channels.
let Synth
globalThis.sampleRate=48000
globalThis.AudioWorkletProcessor=class{constructor(){this.port={}}}
globalThis.registerProcessor=(_,ctor)=>{Synth=ctor}
await import('../js/synth-worklet.js')
for(const tyrePan of [-.5,.5]){
 const synth=new Synth()
 Object.assign(synth.cars[0],{bank:{},engine:()=>0,red:8000})
 synth.msg({t:'p',c:[{vol:1,tyrePan,skr:.7,skf:.15,sv:8,wind:0,spd:25}]})
 const out=Array.from({length:3},()=>[new Float32Array(128),new Float32Array(128)])
 for(let i=0;i<60;i++){
  out.flat().forEach(a=>a.fill(0))
  synth.process([],out)
 }
 const [l,r]=out[2].map(a=>a.reduce((v,x)=>v+x*x,0))
 assert.ok(Math.min(l,r)>0&&(r-l)*tyrePan>0)
}
console.log('Regrip, drying, spray drift and stereo tyre sound passed')

// Pressure should never weaken the emergency brake when a lane closes.
const {ai,r}=race
r.reset(200,0,25)
r.spd=25
ai.vt=()=>24.4
function brake(risk,block){
 ai.thrF=ai.brkF=0
 ai.brakeRisk=risk
 ai.block=block
 return ai.step(.05,car).brk
}
assert.ok(brake(0,0)>brake(.8,0))
assert.ok(brake(.8,.9)>=.9)
car.reset(200,1.1,25)
r.reset(200,-1.1,25)
race.strategy(DT)
assert.equal(ai.side,-1)
assert.equal(ai.brakeRisk,0)
