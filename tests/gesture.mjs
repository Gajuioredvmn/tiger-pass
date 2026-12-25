import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Game} from '../js/game.js'
import {Cabin,decodeGrips,roadsideDriver} from '../js/cabin.js'
import {Vector3,Group} from '../lib/three.module.min.js'
const bytes=await readFile(new URL('../data/cabin.png',import.meta.url))
decodeGrips(await readFile(new URL("../data/grips73.bin",import.meta.url)).then(b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))
const pk=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
const pos=m=>new Vector3().setFromMatrixPosition(m.matrix)
for(const id of ['okami','rusa'])for(const fps of [30,60,120]){
 const cabin=new Cabin({},pk,{})
 const c={sp:{id},s:10,spd:0,gear:1,brk:0,beta:0,steerA:0,ax:0,ay:0}
 const g={state:'grid',race:{},lev:[{request:{to:3},h:1}],src:[c],stT:0}
 const dt=1/fps
 let burning=0,pinched=0,lip=null,struck=false,guard=false,puffed=false,retaken=false
 for(let i=0;i<3.55*fps;i++){
  g.stT=i*dt
  Game.prototype.shiftLever.call(g,0,c,dt)
  cabin.pose({...Game.prototype.cabI.call(g,c,0),dt})
  const props=cabin.props
  assert.equal(cabin.reach,0)
  if(!props)continue
  for(const side of ["L","R"])assert.equal(cabin.p["sl"+side].material.uniforms.hiddenHand.value,cabin.p["hand"+side].material.uniforms.hiddenHand.value)
  for(const m of Object.values(props))if(m.visible)assert.ok(m.matrix.elements.every(Number.isFinite))
  const closing=id==='rusa'?g.stT>1.8&&g.stT<2.15:g.stT>2.21&&g.stT<2.4
  if(closing){
   const hand=id==='rusa'?props.leaf:props.smoker
   assert.ok(hand.visible)
   const {digits,opposition}=hand.material.uniforms
   const {x,y,z,w}=digits.value
   assert.ok(0<w&&w<z&&z<y&&y<x&&x<opposition.value&&opposition.value<1)
  }
  if(props.nut.visible){
   assert.equal(id,'rusa')
   assert.equal(cabin.p.handR.material.uniforms.hiddenHand.value,0)
   assert.equal(cabin.p.handR.material.uniforms.releaseGrip.value,0)
   assert.ok(props.leaf.visible)
   const local=pos(props.nut).applyMatrix4(props.leaf.matrix.clone().invert())
   assert.ok(Math.abs(props.nut.matrix.getMaxScaleOnAxis()-1)<1e-6)
   assert.ok(props.leaf.matrix.elements[10]>.89,'never present the back of the hand')
   if(g.stT<1.02)assert.ok(local.distanceTo(new Vector3(-.009,-.00018,0))<.001)
   if(g.stT>1.32)assert.ok(local.distanceTo(new Vector3(-.063,-.024,.029))<.001)
   const {position,spread,joint}=props.leaf.geometry.attributes
   // Left palm facing the driver, thumb uppermost. In the open pose the
   // thumb tip ends near the index base, well short of the index tip.
   if(!pinched){
    const point=(id,at)=>{
     const sum=new Vector3(),p=new Vector3(),d=new Vector3()
     let count=0
     for(let j=0;j<position.count;j++){
      if(joint.getZ(j)!==id||Math.abs(joint.getX(j)-at)>.07)continue
      sum.add(p.fromBufferAttribute(position,j)).add(d.fromBufferAttribute(spread,j))
      count++
     }
     assert.ok(count>0)
     return sum.divideScalar(count)
    }
    const thumb=point(5,1),root=point(1,.18)
    assert.ok(Math.abs(thumb.x-root.x)<.012&&thumb.y-root.y>.03)
    assert.ok(point(1,1).x-thumb.x>.055&&point(4,1).y<root.y)
   }
   const weight=props.leaf.material.uniforms.press.value
   const relative=props.nut.matrix.clone().invert().multiply(props.leaf.matrix)
   const v=new Vector3(),delta=new Vector3()
   let gap=Infinity
   for(let j=0;j<position.count;j++){
    const id=joint.getZ(j)
    const tip=id===5?props.leaf.material.uniforms.opposition.value:props.leaf.material.uniforms.digits.value.getComponent(Math.max(0,id-1))
    const f=Math.max(0,Math.min(1,(joint.getX(j)-.13)/.30))
    const flexion=weight+(tip-weight)*f*f*(3-2*f)
    v.fromBufferAttribute(position,j).addScaledVector(delta.fromBufferAttribute(spread,j),flexion).applyMatrix4(relative)
    const d=Math.hypot(v.x/.013,v.y/.011,v.z/.018)
    gap=Math.min(gap,(d-1)*13)
   }
   assert.ok(gap>-1.5&&gap<.8,'finger or palm contact '+g.stT+' '+gap+' mm')
   pinched++
  }
  if(props.stick.visible){
   const filter=new Vector3(-.024,0,0).applyMatrix4(props.stick.matrix)
   const distance=pos(props.stick).distanceTo(pos(props.smoker))
   assert.ok(props.smoker.matrix.elements[10]>.56)
   if(g.stT>.63&&g.stT<.95&&fps===30){
    const {position,joint}=props.smoker.geometry.attributes
    const rel=props.stick.matrix.clone().invert().multiply(props.smoker.matrix)
    const p=new Vector3(),nearest=[Infinity,Infinity,Infinity]
    for(let j=0;j<position.count;j++){
     const finger=joint.getZ(j)
     if(finger!==1&&finger!==2)continue
     p.fromBufferAttribute(position,j).applyMatrix4(rel)
     if(p.x>-.024&&p.x<.068)nearest[finger]=Math.min(nearest[finger],Math.hypot(p.y,p.z))
    }
    for(const d of nearest.slice(1))assert.ok(d>.0035&&d<.0048,'index and middle finger contact')
   }
   if(g.stT>.96&&g.stT<2.56){
    lip??=filter.clone()
    assert.ok(filter.distanceTo(lip)<1e-5,'filter must not move with shielding hand')
   }
   if(g.stT>1.3&&g.stT<1.78){
    assert.ok(distance>.075&&props.smoker.material.uniforms.press.value>.95)
    guard=true
   }
   if(props.breath.visible&&g.stT<2.31){
    assert.ok(distance>.1)
    puffed=true
   }
   if(g.stT>2.60&&g.stT<2.84){
    assert.ok(puffed&&distance<.001)
    retaken=true
   }
  }
  if(props.flame.visible){
   assert.equal(id,'okami')
   assert.ok(props.lighter.visible&&props.smoker.visible&&props.stick.visible)
   assert.ok(pos(props.lighter).x>pos(props.smoker).x)
   const gap=pos(props.flame).distanceTo(cabin.tip)
   if(g.stT<1.28&&gap>.05)struck=true
   if(g.stT>1.54&&g.stT<1.77)assert.ok(struck&&guard&&gap<.016)
   burning++
  }
  if(g.stT>3.3){
   assert.ok(!Object.values(props).some(m=>m.visible))
   for(const h of [cabin.p.handL,cabin.p.handR]){
    const v=pos(h).applyMatrix4(cabin.U.rimInv.value)
    assert.ok(Math.abs(Math.hypot(v.x,v.y)-pk.h.RR)<.0001)
    assert.equal(h.material.uniforms.hiddenHand.value,0)
   }
  }
 }
 assert.ok(id==='okami'?retaken&&burning>fps*.45:pinched>fps)
 g.state='race'
 assert.equal(Game.prototype.cabI.call(g,c,0).gesture,null)
 console.log(id,fps,'fps grip, prop and return passed')
}

const cv={id:'okami',body:new Group(),parts:{driver:{visible:true}},u:{uWindow:{value:0}}}
const view={cars:[cv],sh:{}}
const car={spd:28,steerA:0,beta:0,r:0,s:20,tr:{k:[],at:()=>0}}
let tick=0
function advance(n){
 for(let j=0;j<n;j++)roadsideDriver(view,0,car,false,true,true,tick++/60,1/60,0)
}
advance(100)
const rig=cv.driverRig
assert.ok(!cv.parts.driver.visible&&rig.group.visible)
assert.ok(cv.u.uWindow.value>.99&&rig.fingers.visible&&rig.stick.visible)
assert.ok(rig.fingers.position.z<-.88&&rig.fingers.position.y<.86)
assert.ok(new Vector3(1,0,0).applyQuaternion(rig.stick.quaternion).x>.8)
assert.ok(rig.wind.value>.8)
car.tr.at=()=>.04
advance(35)
assert.ok(!rig.stick.visible&&!rig.fingers.visible&&rig.left.fist.visible)
advance(130)
assert.ok(cv.u.uWindow.value<.01&&rig.wind.value<.01)
console.log('Sill clearance, one set of hands, wind and pre-bend return passed')
