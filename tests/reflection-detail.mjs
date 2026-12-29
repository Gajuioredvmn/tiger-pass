// Exercise the actual secondary-view render hooks, including an exception.
// A main camera, a rear camera and each of six cube faces share meshes.
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {ReflectionDetail} from '../js/reflection-detail.js'
import {Rig} from '../js/light.js'
import {View} from '../js/view.js'
const chunks=[]
function chunk(z,u,visible=true){
 const m=new T.Mesh(),k=u.k
 const o=[0,0,z],r=1
 m.userData={o,r,...u}
 if(k)m.userData.g=[m.geometry,new T.BufferGeometry()]
 m.visible=visible
 chunks.push([m,o,r,500,k?100:0])
 return m
}
const road=chunk(-5,{k:'road'}),strip=chunk(-62,{k:'strip'})
const terrain=chunk(-19,{k:'terrain'})
const sign=chunk(-10,{f:62}),flag=chunk(-51,{f:150}),tile=chunk(-160,{f:150})
const pane=chunk(-3,{t:true}),mall=chunk(-96,{}),dark=chunk(-3,{},false)
const behind=chunk(14,{bx:[-1,-1,13,1,1,15]})
const initial=chunks.map(([m])=>[m.visible,m.geometry])
const saved=()=>chunks.forEach(([m],i)=>{
 assert.equal(m.visible,initial[i][0]);assert.equal(m.geometry,initial[i][1])
})
const rear=new T.PerspectiveCamera(20,4,.3,260)
rear.updateMatrixWorld()
function test(level,fail){
 const events=[]
 const world={_cl:chunks,qn:level,scene:{},tv:{rear(){events.push('rear')},front(){events.push('front')}},r:{render(){
  events.push('draw')
  if(level==='high')saved()
  else{
   assert.equal(dark.visible,false)
   assert.equal(behind.visible,false)
   assert.ok(sign.visible&&pane.visible&&mall.visible)
   assert.equal(flag.visible,level!=='low')
   assert.equal(tile.visible,false)
   assert.equal(road.geometry,road.userData.g[0])
   assert.equal(terrain.geometry,terrain.userData.g[level==='low'?1:0])
   assert.equal(strip.geometry,strip.userData.g[1])
  }
  if(fail)throw Error('driver failure')
 }}}
 const draw=()=>View.prototype.renderRear.call(world,rear)
 if(fail)assert.throws(draw,/driver failure/)
 else draw()
 assert.deepEqual(events,['rear','draw','front'])
 saved()
}
const detail=new ReflectionDetail()
for(const fail of [true,false]){
 for(const q of ['high','mid','low'])test(q,fail)
 const cv={g:new T.Group()},cube={},base={},other={u:{uEnv:{value:0}}}
 cv.g.position.set(0,0,-48)
 const faces=[]
 const rig={cc:new T.CubeCamera(.3,380,cube),first:true,face:0,cube,base,r:{
  setRenderTarget(_,f){faces.push(f)},setClearColor(){},clear(){},
  render(){
   assert.equal(cv.g.visible,false)
   assert.equal(road.geometry,road.userData.g[1])
   assert.equal(terrain.geometry,terrain.userData.g[1])
   assert.ok(flag.visible&&!tile.visible&&!sign.visible&&!pane.visible)
   assert.equal(mall.visible,true)
   if(fail&&faces.length===3)throw Error('cube failure')
  }
 }}
 const draw=()=>Rig.prototype.reflect.call(rig,{},cv,other,false,null,detail,chunks,true)
 if(fail)assert.throws(draw,/cube failure/)
 else draw()
 assert.equal(faces.join(','),fail?'0,1,2':'0,1,2,3,4,5')
 assert.ok(cv.g.visible)
 saved()
}
console.log('All secondary views restore visibility and geometry including on render failure')

// The firework view borrows two of the three atlas slots. Only the
// comparison texture is read, including after changing the car count.
const atlas={sh:{uCarN:{value:new T.Vector2()},uShT:{},uBlob:{value:Array.from({length:3},()=>new T.Vector4())}}}
for(const n of [2,3,2]){
 const prev=atlas.rt
 Rig.prototype.slots.call(atlas,n)
 const rt=atlas.rt
 assert.notEqual(rt,prev)
 assert.equal(rt.width,1024*n)
 assert.equal(rt.height,1024)
 assert.equal(rt.texture.format,T.RedFormat)
 assert.equal(rt.texture.type,T.UnsignedByteType)
 assert.equal(rt.depthTexture.compareFunction,T.LessEqualCompare)
 assert.equal(rt.depthTexture.magFilter,T.LinearFilter)
 assert.equal(rt.depthTexture.type,T.UnsignedIntType)
 assert.equal(atlas.sh.uShT.value,rt.depthTexture)
 assert.deepEqual(atlas.sh.uCarN.value.toArray(),[n,1/n])
 Rig.prototype.slots.call(atlas,n)
 assert.equal(atlas.rt,rt)
}
console.log('Vehicle and firework shadow slots retain the comparison depth texture')
