import assert from 'node:assert/strict'
import {Game} from '../js/game.js'
import {Sound} from '../js/audio.js'
import {Cabin} from '../js/cabin.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {readFile} from 'node:fs/promises'
const bytes=await readFile(new URL('../data/cabin.png',import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
for(const fps of [30,60,120]){
 const cabin=new Cabin({},pack,{}),dt=1/fps
 const car={s:100,gear:2,spd:24,beta:0,shT:0}
 const events=[],lever={a:0,b:0,h:0}
 const game={lev:[lever],v:{cabin},cam:{mode:'cockpit'},state:'race',src:[car],emit:(name,e)=>events.push(e)}
 const update=()=>{
  const L=Game.prototype.shiftLever.call(game,0,car,dt)
  cabin.pose({dt,car,steer:0,ax:0,ay:0,a:L.a,b:L.b,reach:L.h})
 }
 update()
 let middle=false,landed=false
 for(let i=0;i<fps;i++){
  car.shT=i/fps<.085?1:0
  car.shTo=3
  if(i/fps>=.042)car.gear=3
  update()
  if(cabin.reach===1){
   const knob=cabin.knob.clone().applyMatrix4(cabin.p.lever.matrix)
   const palm=knob.clone().setFromMatrixPosition(cabin.p.handR.matrix)
   assert(palm.distanceTo(knob)<1e-6)
  }
  if(lever.b>-.95&&lever.b<-.05){middle=true;assert(cabin.reach>.95)}
  if(events.length&&lever.a<-.8&&cabin.reach>.95)landed=true
 }
 assert(middle&&landed)
 assert.equal(cabin.reach,0)
 assert.equal(events.length,1)
 const snd=new Sound(),clips=[]
 snd.ok=true;snd.play=name=>clips.push(name)
 const pedal={thr:1,brk:0}
 for(let i=0;i<fps;i++)snd.controls(game,pedal,dt)
 assert.deepEqual(clips,['press'])
 pedal.thr=0;pedal.brk=1;snd.controls(game,pedal,dt)
 assert.deepEqual(clips,['press','lift','press'])
 Object.assign(cabin.pen,{x:.31,vx:1.1})
 for(let i=0;i<fps;i++)snd.controls(game,pedal,dt)
 assert.equal(clips.filter(x=>x==='charm').length,1)
 console.log('Lever, pedal and charm passed',fps)
}
