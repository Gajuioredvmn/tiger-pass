// The overlook uses the street figure but has a separate clock and a
// director's camera. Both camera paths must show the same hair motion.
import assert from 'node:assert/strict'
import {ids,streetView} from './foot-scene.js'
import {Evening} from '../js/newyear.js'
import {KINDS} from '../js/fireworks.js'
for(const id of ids){
 const {view,actor,car}=await streetView(id)
 view.track.kit={id:'suhua',sea:true}
 let ends=0
 view.blaze=on=>on?{ears:[],lights:[],S:[],kinds:KINDS,clear(){},fire(){}}:ends++
 const w=new Evening(view,actor,()=>{},{car,at:-24,year:2027})
 const location=w.pos.clone(),cam={}
 const dt=1/20,locks=w.figure.U.locksBack.value
 for(const free of [false,true,false]){
  w.free=free?8:0
  const start=locks.clone()
  let travel=0
  for(let i=0;i<14;i++){
   w.street({g:0},0,0,0,1,-.12,false,false,0,w.age)
   w.step(dt)
   w.draw(cam,dt)
   assert.ok(w.wind.air>0&&w.wind.air<.21,id+' sea breeze')
   assert.ok(locks.length()<.03,id+' stays near the hairline')
   assert.ok(w.pos.equals(location),id+' keeps the lean')
   travel=Math.max(travel,locks.distanceTo(start))
  }
  assert.ok(travel>.0001,id+' free='+free+' hair travel '+travel)
  assert.equal(w.lens==='free',free)
 }
 assert.ok(Math.abs(w.T+21.90)<1e-7,id+' the show clock did not change')
 assert.ok(Math.abs(w.age-2.1)<1e-7,id+' pose clock')
 w.dispose()
 assert.equal(ends,1)
}
console.log('Overlook breeze follows all six heads in both camera modes')
