import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {KIND} from '../js/traffic.js'
import {TrafficView,join} from '../js/traffic-view.js'

// Run the live instance and level-of-detail code without a GPU.
const load=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../data/cars/'+f,import.meta.url))).toString('base64')))
// The second pack brings the lorries, the coach and the services.
const data=join(await load('street.png'),await load('street2.png'))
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

import {PerspectiveCamera} from '../lib/three.module.min.js'
const rear=new PerspectiveCamera(17,4.4,.3,260)
rear.position.set(0,1.4,0)
rear.layers.set(3)
const face=x=>{rear.lookAt(x,1.4,0);rear.updateMatrixWorld()}
face(-10)
view.men=true
view.rear(rear)
assert(!view.U.uTrafficMirror.value)
for(const kind in KIND){
 const car=traffic(kind,-9)
 const ahead=traffic(kind,10),side={...car,x:-12,z:22}
 const far=traffic(kind,-172)
 draw([car,ahead,side,far])
 const before=view.data.slice()
 view.rear(rear)
 const m=view.mirror,p=m.kinds[kind],src=view.parts[kind]
 const selected=()=>view.O.filter((b,i)=>m.mask[i])
 assert.deepEqual(selected(),[car])
 assert(m.group.visible&&view.U.uTrafficMirror.value)
 assert(p.body.visible)
 assert(p.body.layers.test(rear.layers)&&!p.body.layers.isEnabled(0))
 assert.equal(p.body.geometry.index,src.body[2].geometry.index)
 assert.equal(p.body.geometry.attributes.position,src.body[2].geometry.attributes.position)
 assert.equal(p.body.geometry.instanceCount,1)
 // With automatic world updates off, accidentally using identity here
 // puts the shadow on the road and the entire body outside the frustum.
 for (const [part,srcPart] of [[p.body,src.body[2]],...p.tyres.map((w,i)=>[w,src.wheel[i][2]])]){
  assert.equal(part.matrixWorldAutoUpdate,false)
  assert(part.matrixWorld.equals(srcPart.matrixWorld))
  assert(part.matrixWorld.elements[0]>0&&part.matrixWorld.elements[0]<.01)
 }
 assert.equal(p.tyres.reduce((n,t)=>n+t.geometry.instanceCount,0),src.c.ax.length*(car.K.two?1:2))
 for(const batch of m.group.children)if(batch.visible){
  const g=batch.geometry
  assert(Number.isFinite(g.boundingSphere?.radius))
  for(let i=0;i<g.instanceCount;i++)assert.equal(view.O[g.attributes.aI.getX(i)],car)
 }
 view.front()
 assert(!view.U.uTrafficMirror.value&&!m.group.visible)
 assert.deepEqual(view.data,before)
 face(10)
 view.rear(rear)
 assert.deepEqual(selected(),[ahead])
 view.front()
 face(-10)
}
// Same model and same resolution in both directions. Turning the camera
// swaps the uploaded wheel prefix but preserves the other end for mirrors.
const front=new PerspectiveCamera(56,2.2,.04,800)
front.position.set(0,1.4,0)
for(const kind in KIND){
 const pair=[traffic(kind,-23),traffic(kind,26)]
 const counts=pair[0].K.two?1:2
 for(const direction of [1,-1]){
  front.lookAt(direction*30,1.4,0)
  front.updateMatrixWorld()
  face(-direction*30)
  view.draw(pair,front,1/60,.9,null,1)
  const src=view.parts[kind],main=direction>0?1:0
  const span=src.c.ax.length*counts
  assert.equal(src.body[1].geometry.instanceCount,1,kind)
  assert.equal(src.body[1].geometry.attributes.aI.getX(0),main)
  assert.equal(src.wheel.reduce((n,a)=>n+a[1].geometry.instanceCount,0),span)
  assert.equal(src.wheel.reduce((n,a)=>n+a[1].rearCount,0),span)
  view.rear(rear)
  const mirror=view.mirror,near=mirror.kinds[kind]
  assert.equal(near.body.geometry.attributes.aI.getX(0),1-main)
  assert.equal(near.tyres.reduce((n,t)=>n+t.geometry.instanceCount,0),span)
  for(const [i,t] of near.tyres.entries()){
   const a=t.geometry.attributes,z=src.wheel[i][1].geometry.attributes
   for(let j=0;j<t.geometry.instanceCount;j++){
    const back=z.aI.count-1-j
    assert.equal(a.aI.getX(j),1-main)
    assert.equal(z.aI.getX(j),main)
    assert.deepEqual(a.aW.array.slice(4*j,4*j+4),z.aW.array.slice(4*back,4*back+4))
   }
  }
  assert(mirror.effects.every(([s,m])=>m.visible))
  view.front()
 }
}
front.lookAt(30,1.4,0);front.updateMatrixWorld()
face(-30)
// No main-camera vehicle. In particular the first upload must come
// from the mirror when approaching the player from behind.
const tail=Array.from({length:120},(_,i)=>traffic('mixer',-22-i*.38))
view.draw(tail,front,1/60,.9,null,1)
assert(view.parts.mixer.body.every(m=>!m.visible))
assert(view.parts.mixer.wheel.flat().every(m=>!m.visible))
view.rear(rear)
assert.equal(view.mirror.kinds.mixer.body.geometry.instanceCount,4)
assert.equal(view.mirror.kinds.mixer.tyres.reduce((a,t)=>a+t.geometry.instanceCount,0),24)
view.front()
const flow=Array.from({length:37},(_,i)=>traffic(Object.keys(KIND)[i%Object.keys(KIND).length],-12-i))
const stopped={...traffic('taxi',-8,0),parked:true,sun:1,sky:1,lr:0,lg:0,lb:0}
for(const [q,n] of [['low',4],['medium',7],['high',7]]){
 view.v.qn=q
 view.draw(flow,cam,1/60,.9,null,0,[stopped])
 view.rear(rear)
 const m=view.mirror
 assert.deepEqual(view.O.filter((b,i)=>m.mask[i]),flow.slice(0,n))
 for(const b of m.group.children)if(b.visible){
  for(const a of Object.values(b.geometry.attributes))if(a.isInstancedBufferAttribute)assert(a.count>=b.geometry.instanceCount)
 }
 view.front()
 draw([traffic('sedan',8)])
 view.rear(rear)
 assert(!m.group.visible&&!view.U.uTrafficMirror.value)
 view.front()
}
view.dispose()
console.log('Mirror layers, orientation, lamps, wheels and priority limits passed')
