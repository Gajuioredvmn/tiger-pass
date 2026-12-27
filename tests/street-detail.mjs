import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {FLAG,KIND} from '../js/traffic.js'
import {TrafficView,join} from '../js/traffic-view.js'

// Run the live instance and level-of-detail code without a GPU.
const load=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../data/cars/'+f,import.meta.url))).toString('base64')))
// The second pack brings the lorries, the coach and the services.
const data=join(await load('street.png'),await load('street2.png'))
const {h,get}=data
const ctx=new Proxy({},{get(){return ()=>{}}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const view=new TrafficView(data,{},{
 scene:{add(){},remove(){}},cars:[],qn:'low'
})
const cam={position:{x:0,y:1,z:0},fov:60}
const traffic=(kind,x=5,v=10)=>({
 kind,K:KIND[kind],no:1150,v,x,y:0,z:0,psi:0,pit:.04,rol:0,spin:1,steer:.08,
 fade:1,gr:.01,ls:180,ld:2,paint:[.3,.44,.22],flags:0,lamp:15,dents:[],hurt:0
})
const draw=(list,dt=1/60)=>view.draw(list,cam,dt,.9,null,1)
for(const kind in KIND){
 // Mirror and distance meshes are shared. A flat shader reads just one
 // material per face, so a mixed triangle could paint over the windshield.
 const car=h.cars[kind],far=car.parts.far[0],pack=car.pk||data
 const P=pack.get(far.p),I=pack.get(far.i)
 for(let i=0;i<I.length;i+=3){
  const code=P[I[i]*4+3]
  assert(code===P[I[i+1]*4+3]&&code===P[I[i+2]*4+3],kind+' far face '+i)
 }
 const b=traffic(kind),k=view.parts[kind]
 for(const [i,d] of [5,26,130].entries()){
  b.x=d
  draw([b])
  assert.deepEqual(k.body.map(m=>m.visible),[0,1,2].map(l=>l===i))
  assert.equal(k.body[i].geometry.instanceCount,1)
  for(const glass of k.glass)if(i===2)assert(!glass.visible)
  assert([...view.data].every(Number.isFinite),kind)
  assert(Math.abs(view.data[11]-.01)<1e-5,'suspension pitch moved the ground shadow')
 }
 if(b.K.two){
  const p=h.cars[kind].parts
  for(const [j,up] of p.legs_up.entries()){
   const down=p.legs_down[j]
   assert.equal(up.sc,down.sc)
   assert.deepEqual(get(up.i),get(down.i))
   const a=get(up.p),z=get(down.p)
   assert.equal(a.length,z.length)
   let floor=10,step=10
   for(let i=0;i<z.length;i+=4){
    assert.equal(a[i+3],z[i+3])
    step=Math.min(step,a[i+1]*up.sc)
    floor=Math.min(floor,z[i+1]*down.sc)
   }
   assert(floor>=-.002&&floor<.017&&step>.29&&step<.33)
  }
  for(const hz of [24,30,60,90,120]){
   const a=traffic(kind),step=v=>{
    const old=a.footPose??0
    a.v=v
    draw([a],1/hz)
    assert(Math.abs(old-a.footPose)<=3.61/hz)
    assert(Math.abs(k.legs[0].geometry.attributes.aStep.getX(0)-a.footPose)<1e-6)
   }
   step(5)
   for(let i=0;i<hz;i++)step((i%2)?.06:.04)
   assert.equal(a.footPose,1)
   for(let i=0;i<hz;i++)step((i%2)?1.1:3)
   assert.equal(a.footPose,0)
   for(let i=hz;i>=0;i--)step(i*3/hz)
   for(let i=0;i<hz/2;i++)step(0)
   assert.equal(a.footPose,1)
   let slide=0
   for(let i=1;i<=hz;i++){
    const v=i*3/hz
    step(v)
    if(a.footPose>.92)slide+=v/hz
   }
   assert(slide<.024,'soles dragged at '+hz+' Hz')
   assert.equal(a.footPose,0)
  }
 }
}
// A broken or unlit lamp must not leave a detached glow. At full
// capacity both sides can flash while braking with the headlights on.
for(const kind in KIND){
 const car=traffic(kind),c=h.cars[kind],get=(c.pk||data).get
 const beacon=kind==='police'||kind==='amb'
 const lights=(night,time=0)=>{
  view.draw([car],cam,1/60,night,null,time)
  const g=view.glow.geometry
  return Array.from({length:g.instanceCount},(_,i)=>Array.from(g.attributes.aG.array.slice(4*i,4*i+3)))
 }
 assert.equal(c.lampXYZ.length,beacon?15:12)
 if(beacon){
  car.no=1152
  const pair=lights(.94,.083)
  assert(view.data[10]&FLAG.beacon)
  assert(pair.some(([x,y,z])=>y>1.4&&Math.abs(x-c.lampXYZ[12])<1e-5))
  car.no=1150
 }
 const lamps=(night,time)=>lights(night,time).filter(([,y])=>!beacon||y<1.4)
 assert.equal(lamps(0).length,0)
 car.flags=FLAG.brake|FLAG.left|FLAG.right
 const g=lamps(1)
 assert.equal(g.length,kind==='moto'?7:car.K.two?6:8,kind)
 for(let slot=0;slot<12;slot+=3){
  const [x,y,z]=c.lampXYZ.slice(slot,slot+3)
  const label=kind+' lens '+slot
  assert(x*(slot%6===0?1:-1)>0&&y>0&&y<c.H&&z<c.W*.5,label)
  const points=get(c.parts.body[0].p),sc=c.parts.body[0].sc
  const mat=h.mats.indexOf(['headp','taill','turnf','turnr'][slot/3])
  let nearest=Infinity
  for(let n=0;n<points.length;n+=4)if(points[n+3]===mat){
   nearest=Math.min(nearest,Math.hypot(points[n]*sc-x,points[n+1]*sc-y,points[n+2]*sc-z))
  }
  assert(nearest<.17,label+' outside its housing '+nearest)
  for(const s of z===0?[1]:[-1,1])assert(g.some(([a,b,c])=>Math.hypot(a-x,b-y,c-z*s)<1e-5),label)
 }
 assert.equal(lamps(1,.51).length,kind==='moto'?3:car.K.two?2:4)
 car.lamp=0
 assert.equal(lamps(1).length,0)
 car.lamp=15;car.flags=FLAG.left
 assert(lamps(0).every(p=>p[2]<0))
 car.flags=FLAG.right
 assert(lamps(0).every(p=>p[2]>0))
 if(!car.K.two&&kind!=='farm'){
  assert.equal(c.pane.length,3)
  for(const tag of ['wipeA','wipeB']){
   for(const [i,part] of c.parts.body.entries()){
    const m=get(part.p).filter((_,idx)=>idx%4===3)
    assert.equal(m.includes(h.mats.indexOf(tag)),i===0)
   }
  }
 }
}
const convoy=Array.from({length:32},(_,i)=>({...traffic('sedan',i+4),flags:FLAG.brake|FLAG.left|FLAG.right}))
draw(convoy)
assert.equal(view.glow.geometry.instanceCount,256)
assert.equal(view.glow.geometry.attributes.aI.array[255],31)
view.U.uRain={value:.8}
const dry=traffic('sedan')
view.draw([dry],cam,1/60,0,null,0)
assert.equal(view.glow.geometry.instanceCount,2)
view.U.uRain.value=0
const pair=[0,12].map(n=>({...traffic('sedan'),no:1150+n,flags:FLAG.left}))
view.draw(pair,cam,1/60,0,null,.11)
assert.equal(view.glow.geometry.instanceCount,2)
assert.equal(view.glow.geometry.attributes.aI.array[0],0)

const list=Array.from({length:29},(_,i)=>traffic(Object.keys(KIND)[i%Object.keys(KIND).length],3+i))
draw(list)
assert.equal(view.st.near,1)
assert.equal(view.st.mid,28)
assert.equal(view.st.far,0)
draw([])
assert.equal(view.g.children.filter(x=>x.visible).length,0)
// A stationary vehicle can share a draw with the same oncoming model.
// Negative AO marks *all* the occupant vertices, not just the skin.
for(const id of Object.keys(KIND)){
 const k=view.parts[id],car=traffic(id),s={...traffic(id),parked:1,sun:.8,sky:.61,lr:.2,lg:.13,lb:.09,flags:127}
 for(const [i,dist] of [4,17,90].entries()){
  const m=k.body[i],g=m.geometry
  s.x=dist
  view.draw([],cam,1/60,.93,null,0,[s])
  assert.equal(view.glow.geometry.instanceCount,0)
  assert.equal(view.pool.geometry.instanceCount,0)
  assert.equal(view.data[10]&127,0)
  assert(view.data[11]>5&&view.data[20]>.19&&view.data[25]>.60)
  assert.equal(g.instanceCount,1)
  if(i!==2||car.K.two||id==='farm'){
   const {index,attributes}=g,lim=g.drawRange.count
   assert(lim>0&&lim<index.count&&lim%3===0,id+' missing empty frame')
   for(let j=0;j<index.count;j++){
    const occupied=attributes.aN.getW(index.getX(j))<0
    assert.equal(occupied,j>=lim)
   }
  }
 }
 draw([car])
 assert.equal(k.body[0].geometry.drawRange.count,Infinity)
 assert(view.data[11]<1)
}
view.men=true
for(const id of ['moto','scoot']){
 const k=view.parts[id],a=traffic(id)
 draw([a])
 assert(view.data[10]&128)
 assert(k.body[0].geometry.drawRange.count<k.body[0].geometry.index.count)
 assert(!k.legs.some(l=>l.visible))
 const race=Array.from({length:30},(_,i)=>({...a,x:4+i}))
 draw(race)
 for(let i=0;i<race.length;i++)assert.equal(!!(view.data[i*32+10]&128),i<26)
 assert.equal(k.legs[1].n,4)
 assert.equal(k.body[1].geometry.drawRange.count,Infinity)
 a.x=140;draw([a])
 assert(!(view.data[10]&128))
 assert.equal(k.body[2].geometry.drawRange.count,Infinity)
}
view.draw([],cam,1/60,.4,null,0,Array.from({length:170},(_,i)=>({
 ...traffic('sedan',i),parked:1,lr:0,lg:0,lb:0,sky:1,sun:.8
})))
assert.equal(view.O.length,120)
assert([...view.data].every(Number.isFinite))
view.dispose()
console.log('23 traffic models, 3 resolutions, parked and moving, 24–120 Hz starts and stops passed')
