// The rendered wheel bearings should follow the road cross-section,
// independent of the direction travelled. Sample every registered road.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {KIND,Traffic} from '../js/traffic.js'
import {contactPlane,spring} from '../js/street-contact.js'
const ROOT=new URL('../',import.meta.url)
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const cars={...(await pack('data/cars/street.png')).h.cars,...(await pack('data/cars/street2.png')).h.cars}
// A wheel revolution on a rolling car covers one model circumference.
const city=TRACKS.nfa,nfa=trackFromPack(await pack(city.dir+'world.png'))
nfa.dress(city,false)
// At the four-lane section the inner lane must stay distinct. Accidentally
// dropping the quick flag at a pack update put cars on top of scooters.
const {net}=new Traffic(nfa,{n:1,rnd:()=>.414})
for(const s of [1100,3000]){
 const lane=id=>net.off(0,s,KIND[id])
 for(const id of ['sedan','taxi','suv','pickup','amb','police']){
  assert(lane(id)>1&&lane(id)+2.8<lane('van'),id+' inner lane')
 }
 assert(lane('moto')>lane('van')&&lane('scoot')>lane('van'))
}
assert.equal(net.off(0,2728,KIND.sedan),net.off(0,2728,KIND.van))
for(const kind in KIND){
 const R=cars[kind].R
 assert.equal(KIND[kind].R,R,kind+' tyre radius')
 for(const dir of [-1,1]){
  const T=new Traffic(nfa,{n:1,rnd:()=>.414})
  const b=T.add(kind,0,2728,dir,9),dt=1/60
  let travelled=0,angle=0
  for(let i=0;i<60;i++){
   const prev=b.spin
   T.drive(b,dt,[b])
   angle+=(b.spin-prev+Math.PI*2)%(Math.PI*2)
   travelled+=b.v*dt
  }
  assert(travelled>3&&Math.abs(angle*R-travelled)<1e-6,kind+' rolling distance')
 }
}
const all=[],bad=[]
const sortVal=(a,b)=>a-b
const length=a=>a.sort(sortVal).length
const metrics=a=>{
 const n=length(a),mm=v=>(v*1000).toFixed(1)
 return [n,mm(a.reduce((r,x)=>r+x,0)/n),mm(a[n>>1]),mm(a[Math.floor(n*.95)]),mm(a[n-1])].join(' ')
}
const stats=[[],[],[]]
for(const key of Object.getOwnPropertyNames(TRACKS)){
 const K=TRACKS[key],t=trackFromPack(await pack(K.dir+'world.png'))
 const start=Math.max(15,t.start||0),end=(t.finish||t.L)-15
 const a=[]
 for(let i=0;i<96;i++){
  let s=start+(end-start)*i/96
  if(t.P){const [p,q]=t.piece(s);if(s<p+10||s>q-10)continue}
  for(const dir of [1,-1]){
   const {x,y,z}=t.pos(s,dir*1.68)
   for(const kind in KIND){
    const ax=cars[kind].ax,k=KIND[kind]
    // Heading for a rigid body on the line between both axles.
    const F=t.pos(s+dir*k.f,dir*1.68),B=t.pos(s+dir*(k.f-k.wb),dir*1.68)
    const psi=Math.atan2(F.z-B.z,F.x-B.x),c=Math.cos(psi),sn=Math.sin(psi)
    const b={K:k,mode:'road',seg:{s:s+dir*k.f},x,y,z,psi,s0:s,gr:Math.atan(t.at(t.g,s)*dir)}
    const p=contactPlane(t,b,ax,5,{})
    if(!Number.isFinite(p.y+p.bank+p.pitch))throw Error(key+' '+kind+' nan')
    for(const [x0,w] of ax)for(const z0 of (w>0?[-w/2,w/2]:[0])){
      const dh=spring(t,b,p,x0,z0)
      const Y=z0*Math.sin(p.bank)+dh*Math.cos(p.bank),X=x0*Math.cos(p.pitch)-Y*Math.sin(p.pitch)-k.x0,Z=z0*Math.cos(p.bank)-dh*Math.sin(p.bank)
      const h=p.y+Y*Math.cos(p.pitch)+x0*Math.sin(p.pitch)
      const o=t.locate(x+X*c-Z*sn,z+X*sn+Z*c,s,{})
      const road=t.pos(o.s,o.d).y
      const error=Math.abs(h-road),old=Math.abs(y-road)
      if(!Number.isFinite(error))throw Error(key)
      if(error>.02)bad.push([key,kind,Math.round(s),dir,+error.toFixed(4),p.pitch,p.bank])
      a.push(error);all.push(error)
      stats[0].push(old)
      if(k.two)stats[1].push(error)
      else if(k.big)stats[2].push(error)
    }
   }
  }
 }
 console.log(key,metrics(a))
}
assert.deepEqual(bad.slice(0,3),[])
assert(all.length>=70000)
assert(all.reduce((a,b)=>a+b,0)/all.length<.001)
console.log(all.length,'contacts. Count, mean/median/p95/max mm:',metrics(all),'single track',metrics(stats[1]),'heavy',metrics(stats[2]))
// A parked car, a free body, an intersection or a different deck must
// stay at simulation height and reset the reused scratch state.
const scratch={travel:1,bank:1,pitch:1}
const car={...KIND.sedan},v={K:car,mode:'road',seg:{s:14},gr:0,y:7,x:0,z:0,psi:0}
const under={e:[1],locate(x,z,s,out){out.d=0;out.s=s;return out},at(){return 0}}
for(const patch of [{turn:{}},{mode:'free'},{mode:'back'},{seg:null},{}]){
 const p=contactPlane(under,{...v,...patch},cars.sedan.ax,8,scratch)
 assert(p.y===7&&p.travel===0&&p.pitch===0&&p.bank===0)
 assert.equal(spring(under,v,p,1,.85),0)
}
