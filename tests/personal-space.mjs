// node tests/personal-space.mjs --full [tsubame] scans every frame.
// A spectator standing off the path shouldn't make the hero shoulder
// through empty space. Measure both posture and the actual pace.
import assert from 'node:assert/strict'
import {Quaternion} from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {roomFor,stepSize} from '../js/street-motion.js'
import {ids,streetView,joint} from './foot-scene.js'
import {contactProbe} from './mesh-contact.js'

// Neither a centre-line check nor an empty pavement catches a player
// following a pedestrian's sidestep into the next row of spectators.
const row=['uncle','auntie','child','fishwife','clerk','girl']
const square={
 visit(x,y,z,take,keep,radius=5.5){
  for(const [j,name] of row.entries()){
   const size=name==='child'?.69:1
   const width=roomFor(name,size),stride=stepSize(name,size,0)
   const Z=-6.5+(j-2.5)*.84
   for(let i=0;i<9;i++){
    const key=j*9+i,X=i*.84
    if((X-x)**2+(Z-z)**2<=radius**2||keep?.(key))
     take(key,X,0,Z,-Math.PI/2,0,0,width,false,0,true,stride,size,false)
   }
  }
 },paint(){},restore(){}
}
const full=process.argv.includes('--full')
const selected=process.argv.slice(2).filter(x=>x!=='--full')
const approaches=full?[20,30,60].flatMap(hz=>[-.38,.51,.88].map(z=>[hz,z])):
 [[20,-.38],[30,.51],[60,.88],[60,-.38]]
let clearance=Infinity,drift=0,peak=0,samples=0

for(const id of selected.length?selected:ids){
 const {view,actor,car}=await streetView(id)
 for(const run of [0,1]){
  let normal
  for(const offset of [10,2.9,-1.36,1.16]){
   const street={
    visit(x,y,z,take){
     take(0,0,0,-8+offset,-Math.PI/2,0,0,roomFor('uncle',1),true,0,true,.6,1,false)
    },paint(){},restore(){}
   }
   const w=new OnFoot(view,actor,()=>{},{car,folk:{street},stand:[-13,-8,0]})
   const name=[id,run?'sprint':'walk',offset].join(' ')
   let side=0,steps=0,travel=0
   for(let t=0;t<750&&w.pos.x<=3.6;t++){
    w.move(run?1:.66,0,run,run,run)
    w.step(1/30);w.people.present()
    if(Math.abs(w.pos.x)>3.5)continue
    const p=w.people
    side=Math.max(side,Math.abs(w.pos.z+8),Math.abs(p.turn),p.tight,p.nod,w.acting.squeeze)
    travel+=w.travelSpeed
    steps++
   }
   assert.ok(steps>12&&w.pos.x>3.5,name+' passes the spectator')
   normal??=travel/steps
   assert.ok(travel/steps>=normal*.98,name+' keeps moving at a normal pace')
   assert.ok(side<.018,name+' no elbow tuck, forced detour or nod '+side)
   w.dispose()
  }
 }
 for(const [hz,offset] of approaches){
  const z=-6.5+offset,name=[id,hz,offset].join(' ')
  const w=new OnFoot(view,actor,()=>{},{car,folk:{street:square},stand:[-3.73,z,0]})
  const previous=[]
  const probe=contactProbe(w)
  for(let i=0;i<9*hz&&w.body.x<7.5;i++){
   w.move(1,0,1)
   w.step(1/hz);w.people.present();w.draw({},1/hz)
   const b=w.body
   // A wrist can clear the neighbour but pass through the driver's
   // own coat or apron while the shoulders turn away from them.
   if(full||i%14===0&&w.acting.squeeze>.01){
    const hit=probe()
    assert.equal(hit,null,name+' clothing at frame '+i+' '+JSON.stringify(hit))
    samples++
   }
   for(const j of [8,9,10,14,15,16]){
    const q=new Quaternion().setFromRotationMatrix(w.figure.m[j])
    if(previous[j]){
     const rate=q.angleTo(previous[j])*hz
     assert.ok(rate<13,name+' arm '+j+' rad/s '+rate+' at frame '+i)
     peak=Math.max(peak,rate)
    }
    previous[j]=q
   }
   drift=Math.max(drift,Math.abs(b.z-z))
   for(const p of w.people.close){
    const gap=Math.hypot(b.x-p.x,b.z-p.z)-p.room
    clearance=Math.min(clearance,gap)
    assert.ok(gap>=-.002,name+' shoulder gap '+gap)
    if(gap>.29)continue
    for(const j of [4,7,9,10,13,15,16]){
     const h=joint(w,j)
     assert.ok(Math.hypot(h.x-p.x,h.z-p.z)>p.radius-.002,name+' joint '+j)
    }
   }
  }
  assert.ok(w.body.x>7.2,name+' did not pass the last row '+w.body.x)
  w.dispose()
 }
}
assert.ok(drift<.31,'steered into the yielding row '+drift)
console.log('Crowded square: minimum gap',clearance.toFixed(3),'maximum detour',drift.toFixed(3),'peak arm rad/s',peak.toFixed(2),'meshes scanned',samples)
console.log('Walkers pass a lone spectator on either side at their ordinary walk and sprint pace')
