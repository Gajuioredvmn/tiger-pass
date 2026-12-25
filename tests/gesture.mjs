import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Game} from '../js/game.js'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {Vector3} from '../lib/three.module.min.js'
const bytes=await readFile(new URL('../data/cabin.png',import.meta.url))
decodeGrips(await readFile(new URL("../data/grips72.bin",import.meta.url)).then(b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))
const pk=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
const pos=m=>new Vector3().setFromMatrixPosition(m.matrix)
for(const id of ['okami','rusa'])for(const fps of [30,60,120]){
 const cabin=new Cabin({},pk,{})
 const c={sp:{id},s:10,spd:0,gear:1,brk:0,beta:0,steerA:0,ax:0,ay:0}
 const g={state:'grid',race:{},lev:[{request:{to:3},h:1}],src:[c],stT:0}
 const dt=1/fps
 let burning=0,pinched=0
 for(let i=0;i<3.55*fps;i++){
  g.stT=i*dt
  Game.prototype.shiftLever.call(g,0,c,dt)
  cabin.pose({...Game.prototype.cabI.call(g,c,0),dt})
  const props=cabin.props
  assert.equal(cabin.reach,0)
  if(!props)continue
  for(const side of ["L","R"])assert.equal(cabin.p["sl"+side].material.uniforms.hiddenHand.value,cabin.p["hand"+side].material.uniforms.hiddenHand.value)
  for(const m of Object.values(props))if(m.visible)assert.ok(m.matrix.elements.every(Number.isFinite))
  if(props.nut.visible){
   assert.equal(id,'rusa')
   assert.equal(cabin.p.handR.material.uniforms.hiddenHand.value,0)
   assert.equal(cabin.p.handR.material.uniforms.releaseGrip.value,0)
   assert.ok(props.leaf.visible)
   const local=pos(props.nut).applyMatrix4(props.leaf.matrix.clone().invert())
   assert.ok(Math.abs(props.nut.matrix.getMaxScaleOnAxis()-1)<1e-6)
   if(g.stT<1.09)assert.ok(local.length()<.001)
   if(g.stT>1.32){
    assert.ok(local.distanceTo(new Vector3(-.067,-.022,.027))<.001)
    assert.equal(props.leaf.material.uniforms.press.value,1)
   }
   if(g.stT>.79&&g.stT<.84)assert.ok(props.leaf.matrix.elements[10]<-.9)
   if(g.stT>1.07&&g.stT<1.31)assert.ok(props.leaf.matrix.elements[10]>.9)
   pinched++
  }
  if(props.flame.visible){
   assert.equal(id,'okami')
   assert.ok(props.lighter.visible&&props.smoker.visible&&props.stick.visible)
   assert.ok(pos(props.lighter).x>pos(props.smoker).x)
   assert.ok(pos(props.flame).distanceTo(cabin.tip)<.016)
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
 assert.ok(id==='okami'?burning>fps*.24:pinched>fps)
 g.state='race'
 assert.equal(Game.prototype.cabI.call(g,c,0).gesture,null)
 console.log(id,fps,'fps grip, prop and return passed')
}
