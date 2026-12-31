// Follow the whole footprint of each kind of vehicle through the narrowing
// below the flyover. A centre point inside a lane can hide a scraping rear
// corner on a coach, particularly in the direction of decreasing station.
import assert from 'node:assert/strict'
import {packed} from './foot-scene.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {KIND,Traffic} from '../js/traffic.js'
import {Ground,lie} from '../js/open.js'

const kit=TRACKS.tp,t=trackFromPack(await packed(kit.dir+'world.png'))
t.dress(kit,false)
lie(t,new Ground(await packed(kit.dir+'ground.png')))
const lo=2780,hi=2950,dt=1/30,point={}
let kerb=Infinity,centre=Infinity,line=Infinity,runs=0
for(const dir of [-1,1])for(const kind of Object.keys(KIND)){
 const tf=new Traffic(t,{n:0,land:t.land,rnd:()=>.48})
 const b=tf.add(kind,0,dir>0?lo:hi,dir)
 const {K}=b,traffic=[b],label=kind+' '+dir
 // Only isolate the branch decision. Use the live route, traffic
 // controller, steering rate, axle position and chassis orientation.
 tf.think=()=>{}
 for(let i=0;b.seg.s>=lo&&b.seg.s<=hi;i++){
  assert.ok(i*dt<50,'stuck '+label)
  tf.time+=dt
  tf.drive(b,dt,traffic)
  b.y=tf.ground(b)
  const c=Math.cos(b.psi),s=Math.sin(b.psi)
  for(const u of [-.5,0,.5])for(const v of [-.5,.5]){
   const x=b.x+u*K.L*c-v*K.W*s,z=b.z+u*K.L*s+v*K.W*c
   const p=t.locate(x,z,b.seg.s,point)
   const w=t.at(dir>0?t.hr:t.hl,p.s),d=dir*p.d
   const g=Math.max(0,Math.min(1,(w-9)/.6)),k=g*g*(3-2*g)/* on the wide roads the inner lane ends at 4.15 m, as it is painted (world.js) */
   const seam=(w-.27)*.5*(1-k)+4.15*k
   centre=Math.min(centre,d)
   kerb=Math.min(kerb,w-d)
   line=Math.min(line,K.quick?seam-d:d-seam)
  }
 }
 assert.ok(dir>0?b.seg.s>hi:b.seg.s<lo,'wrong exit '+label)
 assert.ok(kerb>.25&&centre>.50&&line>0,label+' '+[kerb,centre,line])
 runs++
}
console.log({runs,kerb,centre,line})
