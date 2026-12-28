// Exercise the six released meshes and both figure creation orders.
// The waist must be able to follow the hips without retargeting hands.
import assert from 'node:assert/strict'
import {Figure} from '../js/driver-model.js'
import {cutPanels} from '../js/garment-ink.js'
import {ids,streetView} from './foot-scene.js'

for(const id of ids){
 const {actor,sh}=await streetView(id)
 const saved=actor.body.attributes
 const before=['position','bones','weights'].map(k=>saved[k].array.slice())
 const first=ids.indexOf(id)%2
 const a=new Figure(actor,sh,!!first)
 const b=new Figure(actor,sh,!first)
 const racing=first?a:b,full=first?b:a,body=full.skin.geometry
 assert.notEqual(body,actor.body)
 assert.equal(body.index,actor.body.index)
 assert.equal(new Figure(actor,sh,false).skin.geometry,body)
 assert.equal(full.skin.children[0].geometry.attributes.position,body.attributes.position)
 assert.equal(full.skin.children[0].geometry.attributes.weights,body.attributes.weights)
 assert.ok(body.attributes.ease)
 cutPanels({...actor,body})
 const {position:p,bones,weights,panel,paint}=body.attributes
 const {legs,shoes}=actor.h.body.spans
 const inSpan=(k,[start,n])=>k>=start&&k<start+n
 let left=0,right=0,knees=0,feet=0,seam=0,modified=0
 for(let i=0;i<p.count;i++){
  const w=panel.getW(i),j=saved.bones.getX(i)
  if(w){
   assert.ok(inSpan(i,legs)||inSpan(i,shoes))
   assert.notEqual(paint.getW(i),3)
   assert.equal(w,p.getZ(i)<0?-1:1)
   if(w<0)left++;else right++
   const row=panel.getZ(i)/16
   if(inSpan(i,legs)){
    assert.ok(row>=4&&row<=742)
    if(Math.abs(row-440)<24)knees++
   }else{
    assert.ok(row>=770&&row<=1018)
    feet++
   }
  }
  const sum=weights.getX(i)+weights.getY(i)+weights.getZ(i)
  assert.equal(sum,255,id+' weights')
  if(j===2&&p.getY(i)/16000<actor.joints[0][0].y+.09&&paint.getW(i)<2&&bones.getY(i)===0){
   assert.ok(weights.getY(i)>48,id+' waist')
   seam++
  }
  if(weights.getX(i)!==saved.weights.getX(i))modified++
  if(j>=8&&j<=10||j>=14){
   assert.equal(w,0)
   for(const key of ['position','weights','bones']){
    const old=saved[key].array,now=body.attributes[key].array
    for(let a=i*3;a<i*3+3;a++)assert.equal(now[a],old[a])
   }
  }
 }
 for(const key of ['position','bones','weights']){
  assert.deepEqual(saved[key].array,before.shift())
  assert.equal(racing.skin.geometry.attributes[key],saved[key])
 }
 assert.ok(!racing.skin.geometry.attributes.panel&&!racing.skin.geometry.attributes.ease)
 assert.ok(!racing.U.swatch)
 assert.ok(left>500&&right>500&&feet>300&&knees>50&&seam>25&&modified>60)
 console.log(id,'cloth',left,right,'hem',seam,'knees',knees,'shoes',feet)
}
