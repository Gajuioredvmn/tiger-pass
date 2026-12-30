// Replay the actual firework score. Validate each burst's identity and
// order against the old shader, including signs, launch trails and seeks.
import assert from 'node:assert/strict'
import {Fireworks,SLOTS,written} from '../js/fireworks.js'
import {Show,LENGTH} from '../js/fireshow.js'
import {sharedUniforms} from '../js/env.js'

const cam={aspect:2.1}
for(const n of [130,190,240]){
 const f=new Fireworks(sharedUniforms(),{n})
 const show=new Show(f,[43,-24],{at:-14,year:2027})
 const g=f.stars.geometry,{aI,aD}=g.attributes
 assert.equal(f.wet.geometry,g)
 const last=Array(SLOTS).fill(0),shapes={}
 let version=-1,base=0,actual=0,runs=0,checks=0
 function check(dt){
  show.step(dt)
  f.step(dt,cam,450)
  if(f.g.visible){base+=SLOTS*n;actual+=g.instanceCount}
  const changed=version!==aI.version
  version=aI.version
  assert.equal(aD.version,version)
  let p=0
  for(let i=0;i<SLOTS;i++){
   const s=f.S[i]
   if(!s){last[i]=0;continue}
   const type=s.K.k,age=f.U.uS0.value[i].w
   const count=age<0?([8,9,12,14].includes(type)?0:4):
    type===3?22:type===8?Math.min(n,s.count||22):type===13?46:n
   if(last[i]!==count&&g.instanceCount)assert(changed)
   last[i]=count
   if(!changed){p+=count;continue}
   const shape=type===7?(shapes[s.what]??=written(s.what,n)):null
   for(let j=0;j<n;j++){
    const id=(i*n+j)*4,rank=Math.floor(f.ids[id+1]*n+.5)
    if(rank>=count)continue
    assert.equal(aI.getX(p),i)
    assert.equal(aI.getY(p),f.ids[id+1])
    if(shape){
     assert.equal(aI.getZ(p),Math.fround(shape[2*j]))
     assert.equal(aI.getW(p),Math.fround(shape[2*j+1]))
    }
    for(let k=0;k<4;k++)assert.equal(aD.array[4*p+k],f.directions[id+k])
    p++;checks++
   }
  }
  assert.equal(g.instanceCount,p)
  runs++
 }
 while(show.t<LENGTH+25)check(1/30)
 for(const s of [64,97,0,360,180,22,388,-9,141,3,265,200,28]){
  show.seek(s)
  assert.equal(g.instanceCount,0)
  for(let i=0;i<16;i++)check(1/60)
 }
 assert(actual<base*.32)
 assert(checks>50000)
 assert(version<runs/4)
 console.log(n,{runs,checks,base,actual,pct:+(100*actual/base).toFixed(2),uploads:version})
 f.dispose()
}
