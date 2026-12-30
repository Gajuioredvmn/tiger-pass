// Three road users enter Kaohsiung's lane tapers together. Check all
// four corners against both the road and the actual divider. Use the
// separating axes of the two bodies to test their oriented footprints.
import assert from 'node:assert/strict'
import {packed} from './foot-scene.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {Traffic} from '../js/traffic.js'
import {Ground,lie} from '../js/open.js'
const kit=TRACKS.kh,t=trackFromPack(await packed(kit.dir+'world.png'))
t.dress(kit,false)
lie(t,new Ground(await packed(kit.dir+'ground.png')))
function distance(a,b){
 const dx=b.x-a.x,dz=b.z-a.z
 let best=-Infinity
 for(const [own,other] of [[a,b],[b,a]]){
  const axis=own.psi
  const c=Math.cos(axis),s=Math.sin(axis)
  const x=Math.abs(c*dx+s*dz),z=Math.abs(c*dz-s*dx)
  const dot=Math.abs(Math.cos(other.psi-axis)),cross=Math.abs(Math.sin(other.psi-axis))
  best=Math.max(best,x-(own.K.L+dot*other.K.L+cross*other.K.W)*.5,z-(own.K.W+dot*other.K.W+cross*other.K.L)*.5)
 }
 return best
}
const point={},sweep=process.argv.includes('--sweep')
const stretches=[[1,1180,1320],[-1,185,45],[1,4350,4495],[-1,3515,3400],[1,3690,3810],[-1,4040,3895]]
const sets=[
 {dt:1/30,speeds:[8,12],packs:[['sedan','bus','scoot'],['sedan','van','moto']],offsets:[0,4,-4,8,-8]}
]
if(sweep)sets.push({
 dt:1/60,speeds:[6,14],packs:[['suv','dumper','moto'],['taxi','reeferL','scoot'],['sedan','van','scoot']],
 offsets:[2,-2,6,-6,10,-10,12,-12]
})
let groups=0,kerb=99,clear=99,centre=99,land=99,brake=0
for(const {dt,speeds,packs,offsets} of sets)for(const [dir,entry,exit] of stretches)
for(const speed of speeds)for(const pack of packs)for(const spread of offsets){
 const label=[dir,entry,pack,speed,spread,dt].join(' ')
 // Follow through routes. Turn choices and signal stops have separate tests.
 const tf=new Traffic(t,{n:0,land:t.land,rnd:()=>.48})
 tf.think=()=>{}
 for(const r of tf.net.P)r.out=[]
 const dv=dt===1/30?0:spread>0?-1:1
 const cars=pack.map((kind,i)=>tf.add(kind,0,entry+dir*(i-1)*spread,dir,speed+(i-1)*dv))
 for(let i=0;cars.some(b=>dir*(b.seg.s-exit)<0)&&i*dt<=45;i++){
  tf.time+=dt
  for(const b of cars){
   if(dir*(b.seg.s-exit)>0){b.gone=true;continue}
   tf.drive(b,dt,cars);b.y=tf.ground(b)
   const c=Math.cos(b.psi),s=Math.sin(b.psi)
   brake=Math.min(brake,b.acc)
   for(const u of [-.5,.5])for(const v of [-.5,.5]){
    const x=b.x+u*b.K.L*c-v*b.K.W*s,z=b.z+u*b.K.L*s+v*b.K.W*c
    const p=t.locate(x,z,b.seg.s,point),w=t.at(dir>0?t.hr:t.hl,p.s),d=dir*p.d
    centre=Math.min(centre,d)
    kerb=Math.min(kerb,w-d)
    // Use the game's actual open-road predicate. Inside the tunnel
    // the ground grid represents the hillside above, not the road.
    if(t.free(p.s,true)||t.free(p.s,false))land=Math.min(land,t.land.sd(x,z))
   }
  }
  for(const [a,b] of [[cars[1],cars[2]],[cars[0],cars[1]],[cars[0],cars[2]]]){
   if(a.gone||b.gone)continue
   clear=Math.min(clear,distance(a,b))
  }
 }
 assert.ok(cars.every(b=>dir*(b.seg.s-exit)>=0),'blocked '+label)
 assert.ok(kerb>.25&&centre>0&&land>0,['road',label,kerb,centre,land])
 assert.ok(clear>.25&&brake>-4,['merge',label,clear,brake])
 groups++
}
assert.equal(groups,sweep?408:120)
console.log({groups,kerb,centre,land,clear,brake})
