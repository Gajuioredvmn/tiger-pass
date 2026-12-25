import assert from 'node:assert/strict'
import {Splash,slippery} from '../js/weather.js'

function pass({gap=8,dodge=0,depth=1,load=2700,speed=32,wet=true,tunnel=null,hz=60}={}){
 const splash=new Splash()
 const driver={spd:32,s:1100,d:0}
 const lead={spd:speed,s:1100+gap,d:0,w:[0,1,2,3].map(()=>({pool:depth,Fz:load,d:.75}))}
 for(let i=0;i<hz;i++){
  splash.step(1/hz,i/hz,driver,lead,wet,tunnel)
  if(splash.hit)return {...splash.hit,at:i/hz}
  driver.d=dodge
  driver.s+=32/hz
  lead.s+=speed/hz
  for(const w of lead.w)w.pool=0
 }
 return null
}
for(const hz of [20,30,60,120]){
 const close=pass({hz}),far=pass({hz,gap:15})
 assert.ok(close.power>.95&&close.at>.16&&close.at<.25)
 assert.ok(far.power<close.power&&far.at>close.at)
 assert.ok(pass({hz,dodge:-1}).power<close.power)
 for(const other of [{gap:30},{gap:-1},{depth:.27},{dodge:3},{wet:false},{load:0},{tunnel:[1080,1130]},{speed:8}]){
  assert.equal(pass({hz,...other}),null)
 }
}
assert.ok(slippery(52,-1.14,-2,'cover')>slippery(52,0,-2,''))
assert.equal(slippery(52,-1,-2,''),0)
assert.equal(slippery(102,0,-2,''),0)
assert.ok(slippery(105,0,-2,'')>0)
assert.ok(slippery(245,.105,-2,'')>0)
