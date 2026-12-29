// node tests/no-clipping.mjs              — release checks
// node tests/no-clipping.mjs --full       — sample every idle frame
// node tests/no-clipping.mjs --full rusa  — reproduce one driver
import assert from 'node:assert/strict'
import {ids,streetView} from './foot-scene.js'
import {contactProbe} from './mesh-contact.js'
import {OnFoot} from '../js/onfoot.js'
import {CARS} from '../js/cars.js'

const full=process.argv.includes('--full')
const selected=process.argv.slice(2).filter(a=>a!=='--full')
for(const id of selected.length?selected:ids){
 const {view,actor,car}=await streetView(id)
 car.sp=CARS[id]
 const w=new OnFoot(view,actor,()=>{},{car,stand:[-2,-56,0]})
 w.street({g:0,k:0},0,0,false,0,.5)
 const sensor=contactProbe(w)
 let frames=0
 const failures=new Map()
 function check(take,frame){
  w.pose()
  frames++
  const hit=sensor()
  if(!hit)return
  const key=[take,hit.bone,hit.part].join('/')
  if(!failures.has(key)){
   failures.set(key,frame)
   console.error(id,take,'frame',frame,hit)
  }
 }
 for(const [kind,list] of Object.entries(w.behavior.book))for(const action of list){
  w.behavior.active=action
  // The wrist crossing on the radio host's watch lasts fewer than
  // 20 samples. Always include the transitions into and out of a pin.
  const stride=full||kind==='time'?1:20
  for(let i=0;i<=120;i+=stride){
   w.behavior.clock=i/120*action.duration
   check(kind+' '+action.label,i)
  }
 }
 w.dispose()
 const b=new OnFoot(view,actor,()=>{},{car})
 const sweep=contactProbe(b)
 b.street({g:0,k:0},0,0,false,0,.5)
 // Keep moving through the last closing step, walk, accelerate, curve
 // away from the wing, sprint, then release under deceleration.
 while(b.leaving){b.move(1,0);b.step(1/60)}
 for(let i=0;i<390;i++){
  const turn=i<100?0:.48*Math.sin((i-100)*.019)
  const k=+(i<292)
  b.move(k*Math.cos(turn),-k*Math.sin(turn),+(i>=77)*k,+(i>=153)*k,+(i>=222)*k)
  b.step(1/60)
  if(full||i%3===0){
   frames++
   b.pose()
   const hit=sweep()
   if(hit&&!failures.has('travel')){
    failures.set('travel',i)
    console.error(id,'exit to run frame',i,hit)
   }
  }
 }
 b.dispose()
 console.log(id,frames,'poses scanned,',failures.size,'intersections')
 assert.equal(failures.size,0,id+' arm crossing')
}
