// node tests/footwork.mjs   what his feet do is what the player's thumbs do, and nothing goes through anything
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector3} from '../lib/three.module.min.js'
import {openDriver} from '../js/actor-stream.js'
import {decodeActor} from '../js/driver-model.js'
import {footwork,stand,still,BOX} from '../js/footwork.js'
import {Lower,AT} from '../js/legs.js'
import {Cams} from '../js/cam.js'

const car=o=>({brk:0,thr:0,spd:20,gear:3,shT:0,resetId:1,...o})
const run=(c,s,hz,each)=>{for(let i=0;i<s*hz;i++){footwork(c,1/hz);each&&each(c.feet,i/hz)}return c.feet}
for(const hz of [30,60,120]){
 // As deep as the thumb, and quickly there.
 for(const depth of [.25,.6,1]){
  const c=car({thr:depth});run(c,.30,hz)
  assert.ok(Math.abs(c.feet.gas-depth)<.03&&c.feet.rf>.98&&c.feet.brk<.001,'throttle '+[hz,depth,c.feet.gas])
  c.thr=0;c.brk=depth;let both=0
  run(c,.34,hz,f=>both=Math.max(both,Math.min(f.gas,f.brk)))
  assert.ok(Math.abs(c.feet.brk-depth)<.04&&c.feet.rf<.02&&c.feet.gas<.002,'brake '+[hz,depth,c.feet.brk])
  assert.ok(both<.05,'one foot on two pedals '+both)
  // Letting go lets go. The foot waits where it is.
  c.brk=0;run(c,.3,hz)
  assert.ok(c.feet.brk<.01&&c.feet.rf<.02)
 }
 // An upshift: the clutch goes down and comes back, the left foot returns to its rest. Nothing of it without a gear.
 const c=car({thr:.8});run(c,2,hz);assert.ok(c.feet.lf===0&&c.feet.clu===0)
 let deep=0;Object.assign(c,{shT:.16,shDir:1,shTo:4})
 run(c,.7,hz,f=>{deep=Math.max(deep,f.clu);c.shT-=1/hz;assert.ok(f.roll<.001,'no blip on the way up')})
 assert.ok(deep>.75&&c.feet.clu<.05,'clutch '+[hz,deep,c.feet.clu]);run(c,.8,hz);assert.ok(c.feet.lf<.02)
 // Down a gear under the brakes: the ball stays on the brake while the edge blips.
 const d=car({brk:.8});run(d,1,hz);let blip=0,least=1;Object.assign(d,{shT:.12,shDir:-1,shTo:2})
 run(d,.4,hz,f=>{blip=Math.max(blip,f.gas);least=Math.min(least,f.brk);d.shT-=1/hz})
 assert.ok(blip>.6&&least>.75&&d.feet.gas<.1,'heel and toe '+[hz,blip,least,d.feet.gas])
 // Standing still the clutch is in, rolling it is out.
 const s=car({spd:0});run(s,1,hz);assert.ok(s.feet.clu>.98);s.spd=8;run(s,1,hz);assert.ok(s.feet.clu<.02)
}
console.log('Pedal depth, change of foot, clutch and blip follow the player at 30/60/120 Hz')

const rim=new Vector3(0,-.274-.176*Math.cos(24*Math.PI/180),-.472+.176*Math.sin(24*Math.PI/180))
for(const id of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
 const b=await readFile(new URL('../data/drivers/'+id+'.bin',import.meta.url))
 const actor=decodeActor(id,await openDriver(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))
 const man=new Lower(actor,{}),J=actor.joints,at=(n,k)=>J[n][k].clone().applyMatrix4(man.m[n]).multiplyScalar(man.k)
 // his legs belong to the same man as the arms on the wheel (60 cm from the shoulder to the wrist)
 const leg=(actor.lengths[5]+actor.lengths[6])*man.k;assert.ok(leg>.78&&leg<.88,id+' legs '+leg.toFixed(2))
 const poses={rest:{},gas:{gas:1},half:{gas:.5},brake:{rf:0,brk:1},dab:{rf:0,brk:.3},toe:{rf:0,brk:1,roll:1,gas:.95},over:{rf:.5},clutch:{lf:1,clu:1},kiss:{lf:1,clu:.4}},ped={}
 for(const [name,f] of Object.entries(poses)){
  man.pose({...still(),...f});ped[name]=man.o.ped
  for(const n of [5,11]){
   const knee=at(n,1),ankle=at(n+1,1),foot=J[n+2][0].clone().multiplyScalar(man.k).applyMatrix4(man.shoe(n===11?1:0))
   assert.ok(ankle.distanceTo(foot)<.002,id+' '+name+': the shoe came off')
   assert.ok(at(n+1,0).distanceTo(knee)<.03,id+' '+name+': knee')
   // figure space: x forward, z to the right -> cabin x, y, -z
   const q=new Vector3(knee.z,knee.y,-knee.x)
   assert.ok(q.distanceTo(rim)>.095,id+' '+name+': the knee is in the steering wheel '+q.distanceTo(rim).toFixed(3))
  }
  // Not a point of a sole below the mat, inside a pad or in the tunnel.
  for(const [i,m] of [man.o.L,man.o.R].entries())for(let k=0;k<man.sole[i].length;k+=3){
   const [a,c,d]=man.sole[i].subarray(k,k+3),x=m[0]*a+m[3]*c+m[6]*d+m[9],y=m[1]*a+m[4]*c+m[7]*d+m[10]
   assert.ok(y>BOX.mat-1e-6,id+' '+name+' through the floor');assert.ok(x+AT[0]<.141,id+' '+name+' through the tunnel '+(x+AT[0]))
  }
 }
 assert.ok(ped.rest[0]<.5&&ped.rest[1]<.5,id+' rests on a pedal '+ped.rest)
 assert.ok(ped.brake[1]>ped.dab[1]+4&&ped.dab[1]>1,id+' brake '+[ped.dab[1],ped.brake[1]])
 assert.ok(ped.gas[2]>ped.half[2]+2,id+' throttle '+[ped.half[2],ped.gas[2]])
 assert.ok(ped.brake[2]<1.5,id+' brakes and accelerates '+ped.brake[2])
 assert.ok(ped.toe[1]>8&&ped.toe[2]>4,id+' heel and toe '+ped.toe)
 assert.ok(ped.clutch[0]>ped.kiss[0]+4,id+' clutch '+[ped.kiss[0],ped.clutch[0]])
 if(process.env.SHOW)console.log(id,man.long.map(v=>v.toFixed(3)),Object.entries(ped).map(([k,v])=>k+' '+v.map(x=>x.toFixed(0))).join(' | '))
}
console.log('Six pairs of shoes reach three pedals, clear of the wheel, the floor and the tunnel')

// The glance: only with work for the feet, never far, and back again by itself.
{
 const view=new Cams({at:()=>0,th_:()=>0}),look=(c,s)=>{for(let i=0;i<s*60;i++)view.glance(c,1/60);return view.down}
 assert.ok(look(car({thr:1}),2)<.002);assert.ok(look(car({brk:.3}),2)<.002)
 const hard=look(car({brk:1}),1.2);assert.ok(hard>.022&&hard<.034)
 assert.ok(look(car({thr:.6}),1.5)<.002)
 const wait=look(car({spd:0,thr:.7}),1.5);assert.ok(wait>.09&&wait<.13);assert.ok(look(car({spd:9,thr:1}),1.5)<.002)
 console.log('He looks down only when it matters')
}
