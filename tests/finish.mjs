// Run with node tests/finish.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {AR} from '../js/cars.js'
import {Game} from '../js/game.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {Recorder,Player} from '../js/replay.js'

const data=name=>readFile(new URL('../data/'+name,import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await data('world.png')).toString('base64'))))
const line=new Line(track,JSON.parse(await data('line.json')))
function onRoad(car){
 // Projecting onto the track clamps s at its end. Also check world space.
 const p=track.pos(car.s,car.d)
 assert(car.s<track.L-22)
 assert(Math.hypot(p.x-car.x,p.z-car.z)<.2,'car left the rendered road')
}
for(const [car,mode,speed,winner,delay] of [
 ['tsubame','normal',262/(3.6*AR.show),0,327],
 ['tsubame','normal',73,0,300],['kitsune','expert',82,1,10],
 ['okami','easy',64,0,7],['tsubame','normal',32,1,14]
]){
 const race=new Race(track,line,{car,rival:car==='okami'?'tsubame':'okami',mode})
 race.go()
 race.time=118
 const rec=new Recorder(13)
 rec.clear()
 race.cars[winner].reset(track.finish-3,0,speed)
 race.cars[1-winner].reset(track.finish-3-delay,-1.8,delay>100?20:speed)
 let time
 for(let i=0;i<12/DT;i++){
  race.step(DT,{st:0,brk:0,hb:0,thr:1})
  if(race.fin[winner]){
   time??=race.fin[winner]
   assert.equal(race.fin[winner],time)
  }
  race.cars.forEach(onRoad)
  rec.step(DT,race.cars)
 }
 assert.equal(race.winner,winner)
 assert(time>118&&time<118.1)
 assert(race.cars[winner].spd<1)
 const player=new Player(rec,race.cars)
 for(let i=0;i<rec.n;i++){
  player.seek((i+.5)/60)
  player.c.forEach(onRoad)
 }
 console.log(car,mode,'winner',winner,'metres past finish',race.cars[winner].s-track.finish)
}

// A lead large enough to end the race early can happen far from the line.
const race=new Race(track,line,{car:'tsubame',rival:'kitsune',mode:'normal'})
race.r.reset(1850,0,32)
race.gapWin=true
race.winner=1
const shot=Game.prototype.finishShots.call({t:track,race})
const {p}=shot.f(0,0,{a:race.r})
assert(Math.hypot(p.x-race.r.x,p.z-race.r.z)<15)
