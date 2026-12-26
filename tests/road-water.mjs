import assert from 'node:assert/strict'
import {Windshield} from '../js/fx.js'
import {Game} from '../js/game.js'
import {feel,SEA} from '../js/surface.js'
import {Race,DT} from '../js/race.js'
import {load} from './steady.js'

const src=[{},{}]
const g={src,emit(){},cam:{hit(){}},sinceGo:()=>5,v:{fx:{plunge(){}},cars:[{},{}]}}
const event=e=>Game.prototype.onEvent.call(g,e)
event({t:'onto',k:5,v:2,w:0})
assert.ok(!src[0].douse)
// Drive the events from each actual wheel patch. A dry gap between
// waves and a car lingering on the same patch must not retrigger them.
for(const [w,track] of ['suhua','beiheng'].entries()){
 const {t,L}=await load(track)
 const {p}=new Race(t,L,{car:'okami',rival:'rusa',level:1})
 const patch=t.pcs.find(p=>p.k===(w?5:20))
 p.reset(patch.a-10,0,21)
 p.s=patch.m
 for(const wheel of p.w){wheel.s=patch.m;wheel.d=0}
 p.ev.length=0
 p.clock=SEA.first
 feel(p,DT,21)
 if(!w)assert.ok(!p.ev.some(e=>e.t==='surf'))
 p.clock+=SEA.land
 for(let i=0;i<3;i++)feel(p,DT,21)
 const hits=p.ev.filter(e=>w?e.t==='onto'&&e.k===5:e.t==='surf')
 assert.equal(hits.length,1)
 event({...hits[0],w})
}
assert.ok(src[0].douse.sea&&!src[1].douse.sea)
for(const {douse} of src)for(const hz of [15,30,60,120]){
 const glass=new Windshield()
 glass.drench(douse)
 const tick=(rain=0)=>glass.update(1/hz,rain,23,0,0)
 tick()
 assert.equal(glass.cycle,0)
 assert.ok(glass.load.every(x=>x>.36))
 for(let i=1;i<hz*.14;i++)tick()
 assert.ok(glass.beads.drops.length>40)
 let reversals=0
 while(glass.cycle<.56){
  const half=Math.floor(glass.cycle*2)
  tick()
  if(Math.floor(glass.cycle*2)>half)reversals++
  assert.ok(glass.dryTime<1)
 }
 assert.ok(glass.load.slice(0,255).every(v=>!v))
 assert.ok(glass.load[255]>.1)
 for(let i=0;i<hz*3;i++){
  const half=Math.floor(glass.cycle*2)
  tick()
  if(Math.floor(glass.cycle*2)>half)reversals++
 }
 assert.equal(reversals,4)
 assert.deepEqual([glass.cycle,glass.rate,glass.stopAt,glass.exposure],[2,0,0,0])
 assert.ok(glass.load.every(v=>!v))
 glass.reset()
 for(let i=0;i<hz*.35;i++)tick(.75)
 const phase=glass.cycle
 glass.drench(douse)
 tick(.75)
 assert.ok(glass.cycle>phase)
 for(let i=0;i<hz*3;i++)tick(.75)
 assert.ok(glass.rate>0&&glass.rate<1&&glass.load[255]>.6&&!glass.stopAt)
}
console.log('Independent sea and ford impacts, real droplets, dry double wipe and wet handoff passed')
