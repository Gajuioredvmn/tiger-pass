// A lock, its fine strokes and its moving part share one guide. Check
// all six actual casts and all the street variants, not a fixture head.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {ids,packed} from './foot-scene.js'
import {HairSweep} from '../js/hair-sweep.js'
import {growCut} from '../js/driver-cut.js'
import {expression} from '../js/mirror-driver.js'
import {parsePack} from '../js/pack.js'
import {combTown} from '../js/town-hair.js'
import {portrait,fitProfile} from '../js/town-head.js'
import {fitTown} from '../js/town-fit.js'
import {armsOf} from '../js/party-pose.js'
import {audienceMesh} from '../js/crowd-arms.js'
import {streetHands} from '../js/street-hands.js'
import {tailor} from '../js/town-tailor.js'

for(const detail of [0,1,2]){
 const sweep=new HairSweep(detail)
 const row=sweep.guide(t=>({
  p:[14*Math.sin(6*t),147-135*t,43+35*t],n:[.18,.19,1],
  w:16*(1-t)+.15,h:5*(1-t)+.11
 }),{tip:true,hold:.94,fringe:.54,kids:2})
 sweep.finish()
 assert.equal(row.rows.length,17)
 assert.equal(row.sides,detail===0?6:detail===1?4:3)
 assert.ok(sweep.normal.every(Number.isFinite))
 assert.ok(sweep.ink.every(Number.isFinite))
 assert.ok(sweep.index.every(i=>i>=0&&i*3<sweep.point.length))
 const tip=row.steps*row.sides
 const span=i=>Math.hypot(...[0,1,2].map(k=>sweep.point[3*i+k]-sweep.point[3*(i+row.sides-1)+k]))
 assert.ok(span(tip)<span(0)*.05)
 for(let i=0;i<row.sides;i++){
  assert.equal(sweep.motion[4*i],0)
  assert.ok(sweep.motion[4*(tip+i)]>.9)
  assert.equal(sweep.motion[4*(tip+i)+1],row.group)
 }
}

let guides=0
const movement=new Map()
for(const id of ids){
 const bytes=gunzipSync(readFileSync(new URL('../data/drivers/'+id+'.bin',import.meta.url)))
 const {h,get}=parsePack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 assert.equal(growCut('unknown',h.face,get),undefined)
 const {out,index,data}=growCut(id,h.face,get)
 const count=out.position.length/3
 assert.ok(data.cuts>=60&&data.wisps.length>=60,id+' strokes')
 assert.ok(count<65536&&index.length<3*55000,id+' two-byte index')
 assert.ok(index.every(i=>i<count))
 guides+=data.cuts
 const start=data.base
 // Eyes, ears, cheek, chin and jaw keys must survive the haircut intact.
 for(const key of ['position','lids','jaw','motion','normal','paint']){
  const sample=5081*(key==='paint'?4:3),a=out[key],b=get(h.face[key])
  assert.ok(a.subarray(0,sample).every((x,i)=>x===b[i]),id+' '+key)
 }
 const sectors=new Set()
 let front=0,back=0,temples=0,peak=0,rear=0,inward=0
 for(let j=start;j<count;j++){
  const x=out.position[j*3],y=out.position[j*3+1],z=out.position[j*3+2]
  assert.ok(Math.abs(x)<30000&&Math.abs(y)<24500&&Math.abs(z)<24500,id+' loose vertex')
  assert.equal(out.paint[4*j+3],3)
  assert.ok(out.bundle[j]<12)
  const dx=out.motion[j*3],dy=out.motion[j*3+1],dz=out.motion[j*3+2]
  const open=.25*Math.hypot(dx,dy,dz)
  if(!out.lockWeight[4*j])assert.equal(open,0,id+' loose root in the car')
  peak=Math.max(peak,open)
  rear-=dx;inward+=dz
  if(out.strand[4*j]===0)assert.equal(out.lockWeight[4*j],0,id+' moving root')
  if(out.lockWeight[4*j]<25)continue
  sectors.add(out.bundle[j])
  if(x>4400&&y>0)front++
  if(x< -3200)back++
  if(Math.abs(z)>7000)temples++
 }
 assert.ok(sectors.size>=9&&front>25&&back>50&&temples>80,
  [id,sectors.size,front,back,temples].join(' '))
 assert.ok(peak>.5&&peak<17&&rear>0&&inward>0,id+' window draft')
 movement.set(id,peak)
 const response=(spd,value,time=1.9)=>expression({habit:id,car:{spd},driveTime:time},{U:{uWindow:{value}}})
 assert.equal(response(0,1).draft,0)
 assert.equal(response(45,0).draft,0)
 assert.equal(response(45,.5).draft,.5)
 assert.ok(response(15,1).draft<response(35,1).draft)
 assert.equal(response(45,1,6).ventTime,6)
 assert.deepEqual(response(35,.4),response(35,.4))
 for(let k=0;k<data.wisps.length;k+=3){
  const [base,n,sides]=data.wisps.subarray(k,k+3)
  assert.ok(base>=start&&base+(n+1)*sides<=count)
 }
}

assert.ok(movement.get('kitsune')>movement.get('tsubame')&&
 movement.get('shihu')>movement.get('rusa')&&movement.get('okami')<3)
const pk=fitTown(await packed('data/crowd.png'))
const budget=[0,0,0],before=[0,0,0]
let people=0,viewers=0
function check(a,raw,j,bones,show){
 const original=raw.p.slice()
 const fitted=j?fitProfile(a,raw):portrait(a,raw)
 const m=combTown(a,fitted,j)
 const {p,g,i,sc,hair}=m
 assert.equal(hair.length,p.length)
 assert.equal(i.length,m.t*3)
 assert.ok(m.ts<=m.t&&p.length/4<65536&&i.every(v=>v<p.length/4))
 const tailored=tailor(a,m,p,bones,show)
 let locks=0,moving=0,hat=0,oldHat=0
 for(let k=0;k<p.length;k+=4){
  if(g[k]===5){
   for(let v=0;v<4;v++)assert.equal(tailored[k+v],p[k+v])
   if(p[k+3]===8)hat++
  }
  if((g[k]===1||g[k]===2)&&p[k+1]*sc<.06)assert.equal(tailored[k+1],p[k+1])
  if(g[k]!==5||p[k+3]!==2)continue
  assert.ok(g[k+2]>=192,a.n+' old haircut')
  if(hair[k+3])locks++
  if(g[k+1]>0)moving++
  const y=p[k+1]*sc-a.head[1]
  assert.ok(y>-.43&&y<.237,a.n+' height '+y)
  if(/^rideM/.test(a.n))assert.ok(y<-.045,a.n+' outside helmet')
 }
 for(let k=0;k<raw.p.length;k+=4)if(raw.g[k]===5&&raw.p[k+3]===8)oldHat++
 assert.equal(hat,oldHat,a.n+' brim')
 assert.ok(original.every((v,k)=>raw.p[k]===v))
 if(j<2)assert.ok(moving>5&&locks>5,[a.n,j,moving,locks].join(' '))
 if(!show){
  before[j]+=fitted.t+(j<2?fitted.ts:0)
  budget[j]+=m.t+(j<2?m.ts:0)
 }
}
for(const a of pk.h.a){
 if(/^(dog|cat)/.test(a.n)){
  const l=a.l[0]
  assert.equal(combTown(a,l),l)
  continue
 }
 const bones=a.n.startsWith('ride')?null:armsOf(pk,a)
 people++
 for(let j=0;j<3;j++){
  const m=a.l[j],raw={...m,p:pk.get(m.p),g:pk.get(m.g),i:pk.get(m.i),n:pk.get(m.n)}
  check(a,(!j&&streetHands(pk,a,bones))||raw,j,bones,false)
  if(bones){
   check(a,audienceMesh(pk,a,j,bones),j,bones,true)
   viewers++
  }
 }
}
assert.equal(people,25)
assert.equal(viewers,63)
for(let i=0;i<3;i++)assert.ok(budget[i] <= before[i]*[1.16,1.04,1.002][i],
 [i,before[i],budget[i]].join(' '))
console.log('Hair and street clothing:',ids.length,'drivers,',guides,'guides,',3*people,'street and',viewers,'audience meshes, triangles',before,'to',budget)
