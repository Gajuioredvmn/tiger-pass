// node tests/raised-hands.mjs
// Exercise the actual street pack, including the two very different
// body shapes that were tearing at the shirt and the clasped hands.
import assert from 'node:assert/strict'
import {packed} from './foot-scene.js'
import {armsOf,ACT} from '../js/party-pose.js'
import {poseRow,propFrame,holdingCamera,readyAfter,ROW} from '../js/spectator.js'
import {audienceMesh} from '../js/crowd-arms.js'
import {streetHands} from '../js/street-hands.js'
import {portrait} from '../js/town-head.js'
import {buildCrowd} from '../js/crowd.js'
import {sharedUniforms} from '../js/env.js'
import {fitTown} from '../js/town-fit.js'
const pk=fitTown(await packed('data/crowd.png'))
const L=pk.h.a.filter(a=>!/^(dog|cat|ride|courier)/.test(a.n))
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const delta=(p,q,i,j=i)=>Math.hypot(p[i]-q[j],p[i+1]-q[j+1],p[i+2]-q[j+2])
const close=(x,y,tol,label)=>assert.ok(Math.abs(x-y)<=tol,label+' '+x+' ≠ '+y)
function buffers(a,m){
 assert.equal(m.i.length,3*m.t)
 assert.ok(m.ts<=m.t)
 assert.equal(m.p.length,m.g.length)
 assert.equal(m.p.length,m.n.length)
 let max=0
 for(const i of m.i)max=Math.max(max,i)
 assert.ok(max<m.p.length/4,a.n+' bad index')
}
let poses=0,grips=0
const clock={x:0,y:0,z:0}
for(const a of L){
 const bones=armsOf(pk,a),{F,J}=bones
 const e={name:a.n,sit:a.n.startsWith('sit'),sc:1,gy:0,gp:.05,gap:.41,job:a.do,
          t0:0,seed:.43,x:2,y:-3,z:8,yaw:-.62}
 const base=streetHands(pk,a,bones)
 buffers(a,portrait(a,base))
 for(let level=0;level<3;level++){
  let m=audienceMesh(pk,a,level,bones)
  if(!level)m=portrait(a,m)
  buffers(a,m)
  const used=new Set()
  for(let k=0;k<m.i.length;k+=3){
   let moving=0
   for(let j=0;j<3;j++){
    const g=m.g[m.i[k+j]*4]
    used.add(g)
    if(g>=16)moving++
   }
   assert.ok(moving!==1&&moving!==2,a.n+' ink/mesh crossing two different arm frames')
  }
  for(let side=0;side<2;side++){
   assert.equal(used.has(side+3),!F[side],a.n+' old arm or held item')
   for(let j=0;j<(level===2?4:8);j++){
    assert.equal(used.has(16+side+2*j),!!F[side],a.n+' missing finger or sleeve')
   }
  }
 }
 const actions=Object.values(ACT).filter(x=>F[1]||x!==ACT.clap&&x!==ACT.film)
 let q=new Float32Array(ROW),p=q.slice()
 const out=[]
 for(const was of actions)for(const act of actions)for(const tilt of[-1,0,1]){
  Object.assign(e,{act,was,gy:tilt*1.15,gp:tilt?.58:.06})
  // Include both the handoff at waist height and the full lift. A
  // wave after filming starts only once the phone has come back down.
  const end=Math.max(34,Math.ceil(60*readyAfter(was,act))+2)
  for(let k=0;k<=end;k++){
   const t=clock.x=k/60
   poseRow(q,0,e,bones,t,clock)
   for(let side=0;side<2;side++){
    if(!F[side])continue
    const j=side*24,h=side*3
    const upper=bones.lengths[side*2],fore=bones.lengths[side*2+1]
    close(upper+fore,distance(J[h],J[h+1])+distance(J[h+1],J[h+2]),1e-8,a.n+' reach')
    assert.ok(upper/fore>.83&&upper/fore<1.1,a.n+' elbow position')
    close(delta(q,q,j,j+4),upper,.000002,a.n+' humerus')
    close(delta(q,q,j+4,j+8),fore,.000002,a.n+' forearm')
    let wrist=0
    for(let u=0;u<3;u++)wrist+=(q[j+u+8]-q[j+u+4])*q[j+20+u]/fore
    assert.ok(wrist>.8199,a.n+' hyperextended wrist')
    if(k){
     assert.ok(delta(p,q,j+4)<.063&&delta(p,q,j+8)<.062,a.n+' abrupt change')
     assert.ok(delta(p,q,j+16)<.207&&delta(p,q,j+20)<.23,a.n+' wrist flip')
    }
    if(k===end&&act===ACT.point&&!side)assert.ok(q[11]<.1&&q[3]>.76&&q[19]>.99)
    if(k===end&&act===ACT.pump&&!side){
     assert.ok(q[19]>.99&&q[11]>.9&&q[21]>.88,a.n+' fist')
     assert.ok(q[9]>q[5]+.14,a.n+' elbow below the fist')
    }
    poses++
   }
   if(k===end&&act===ACT.clap){
    close(q[8]+q[32],0,.0002,a.n+' clap')
    close(q[9],q[33],.0002,a.n+' clap height')
    close(q[10],q[34],.0002,a.n+' clap depth')
   }
   if(holdingCamera(e,t)){
    close(q[32]-q[8],.182,.001,a.n+' grip span')
    close(q[9],q[33],.001,a.n+' phone height')
    close(q[10],q[34],.001,a.n+' phone depth')
    close(delta(q,q,20,44),0,.001,a.n+' common phone angle')
    close(q[16],1,.001,a.n+' right palm')
    close(q[40],-1,.001,a.n+' left palm')
   }
   if(k===end&&(act===ACT.film||act===ACT.sparkle)){
    propFrame(q,0,e,a.ja[0]-.36,act===ACT.film,out)
    assert.ok(out.length===4&&out.every(Number.isFinite))
    if(act===ACT.film)assert.ok(holdingCamera(e,t))
    grips++
   }
   const tmp=p;p=q;q=tmp
  }
 }
}
const C=buildCrowd(pk,null,'',sharedUniforms(),100)
const e={i:7,name:'boy',act:ACT.wave,was:0,t0:0,seed:.7,gy:0,gp:.3,sc:1}
const rows=()=>{
 C.begin()
 C.put(7,C.by.boy,2);C.put(8,C.by.boy,2)
 C.end()
 const slots=[]
 C.group.traverse(o=>{
  if(!o.visible||!o.geometry?.attributes.aRow||o.material.side!==2)return
  const g=o.geometry
  for(let j=0;j<g.instanceCount;j++)slots[g.attributes.aI.array[j]]=g.attributes.aRow.array[j]
 })
 return [slots[7],slots[8]]
}
C.perform([e],1)
assert.deepEqual(rows(),[0,-1])
C.perform([],0)
assert.deepEqual(rows(),[-1,-1])
C.dispose()
console.log('lookout and street hands:',L.length,'figures,',poses,'arm samples,',grips,'grips')
