import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {CARS} from '../js/cars.js'
import {Cabin} from '../js/cabin.js'
import {WIN} from '../js/cabins.js'
import {EYE} from '../js/cam.js'

// Every car has an inside of its own, and nothing in it stands where the wheel, the knob or the driver's eyes are.
const root=new URL('../',import.meta.url)
globalThis.fetch=async u=>{const b=await readFile(new URL(u,root));return{ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}}
const base=parsePack(await fetchBuf('data/cabin.png'))
const {WC,RR,LP,KH}=base.h,knob=[LP[0]-.078,LP[1]+KH+.146,LP[2]-.092],rim=[WC[0],WC[1]+.044,WC[2]],tilt=-24*Math.PI/180
// The hand and the sleeve share a skinning program. All rigid trim,
// including the window switch and drink, can omit the extra attributes
// only while these two packed material IDs stay reserved.
function checkMaterial(name,colors){
 const modes=new Set()
 for(let i=3;i<colors.length;i+=4)modes.add(colors[i]&15)
 if(name==='hand'||name==='sleeve'){
  assert.deepEqual([...modes],[name==='hand'?5:3],name)
 }else assert.ok(!modes.has(3)&&!modes.has(5),name+' uses a skin material')
}
for(const k of ['hand','sleeve'])checkMaterial(k,base.get(base.h.parts[k].c))
const looks=new Set()
for(const id in CARS){
 const pk=parsePack(await fetchBuf(`data/cab/${id}.png`)),h=pk.h
 assert.equal(h.id,id)
 for(const n of['shell','soft','race','cage','aux','mir','dm','bonnet','wiper','wheel','horn','charm','fig','live'])assert(h.parts[n],id+' lacks '+n)
 for(const [n,p] of Object.entries(h.parts)){
  if(p.c)checkMaterial(id+' '+n,pk.get(p.c))
  const v=pk.get(p.p),ix=pk.get(p.i);let mx=0;for(const i of ix)if(i>mx)mx=i
  assert(mx<v.length/4,id+' '+n+' points past its corners')
  if(!['shell','soft','race','cage','aux'].includes(n))continue
  let close=0,ring=0,ball=0
  for(let i=0;i<v.length;i+=4){
   const x=v[i]*p.sc,y=v[i+1]*p.sc,z=v[i+2]*p.sc
   if(Math.hypot(x,y,z+.1)<.10)close++
   const X=x-rim[0],Y=(y-rim[1])*Math.cos(tilt)+(z-rim[2])*Math.sin(tilt),Z=-(y-rim[1])*Math.sin(tilt)+(z-rim[2])*Math.cos(tilt)
   if(Math.hypot(Math.hypot(X,Y)-RR,Z+.008)<.034)ring++
   if(Math.hypot(x-knob[0],y-knob[1],z-knob[2])<.052)ball++
  }
  assert.equal(close,0,`${id} ${n}: something in the driver's face`)
  assert.equal(ring,0,`${id} ${n}: no room for fingers round the rim`)
  assert.equal(ball,0,`${id} ${n}: no room for the hand on the lever`)
 }
 const faces=h.live.map(q=>q.v+JSON.stringify(q.c||''))
 assert(h.live.some(q=>q.v==='rpm'||q.v==='bar')&&h.live.some(q=>q.v==='kmh'||q.v==='k1')&&h.live.some(q=>q.v==='gear'),id+' lacks a dial')
 looks.add(faces.join())
 // the pack fits the cabin: put on, tuned, posed
 const cab=new Cabin({uTime:{value:0}},base,{})
 cab.dress({id,pk,h,face:null})
 const {shell,handL,slR}=cab.p
 const trim=shell.material,skin=handL.material
 assert.notEqual(trim.vertexShader,skin.vertexShader)
 assert.notEqual(trim.fragmentShader,skin.fragmentShader)
 assert.equal(slR.material.vertexShader,skin.vertexShader)
 assert.ok(!trim.vertexShader.includes('aP3')&&!trim.fragmentShader.includes('nailFinish'))
 for(const part of ['lever','wheel','soft','race','bonnet','aux','cage']){
  assert.equal(cab.p[part].material.vertexShader,trim.vertexShader)
  assert.equal(cab.p[part].material.fragmentShader,trim.fragmentShader)
 }
 checkMaterial(id+' lever',cab.p.lever.geometry.attributes.aC.array)
 if(cab.p.dashMat)checkMaterial(id+' mat',cab.p.dashMat.geometry.attributes.aC.array)
 cab.tune({weight:0,engine:0});assert(cab.p.soft.visible&&!cab.p.race.visible&&!cab.p.cage.visible&&!cab.p.aux.visible)
 cab.tune({weight:2,engine:1});assert(!cab.p.soft.visible&&cab.p.race.visible&&cab.p.cage.visible&&cab.p.aux.visible)
 cab.pose({dt:1/60,steer:.4,car:{beta:0},reach:0,a:0,b:0,ax:2,ay:-3})
}
// Through the windscreen the driver sees his own car: part of the body's mesh, closed off below by the panel at the foot of the glass
for(const id in CARS){
 const bodies=parsePack(await fetchBuf(`data/cars/${id}.png`))
 const c=bodies.h.cars[id],l=c.body[0],n=bodies.get(c.nose),v=bodies.get(l.p);let ahead=0,top=-9
 assert(n.length%3===0&&n.length>900&&n.length<l.t*3/4,id+': bonnet from the seat')
 for(const i of n){assert(i<v.length/4);ahead=Math.max(ahead,v[i*4]*l.sc);top=Math.max(top,v[i*4+1]*l.sc)}
 assert(ahead>1.7&&top<EYE[id][1]-.1,id+': the bonnet ends at the bumper and stays below the eyes')
 const h=parsePack(await fetchBuf(`data/cab/${id}.png`)),p=h.h.parts.bonnet,q=h.get(p.p);let near=-9,far=9
 for(let i=0;i<q.length;i+=4){near=Math.max(near,q[i+2]*p.sc);far=Math.min(far,q[i+2]*p.sc)}
 assert(near>WIN.B0[2]+.02&&far<-1.22,id+': a gap between the dash and the bonnet')
}
assert.equal(looks.size,Object.keys(CARS).length,'two cars share a set of dials')
console.log('Own cabin, clear wheel and lever, tuned trim passed',Object.keys(CARS).join(' '))
