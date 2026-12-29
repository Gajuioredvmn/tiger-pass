// node tests/behavior.mjs
import assert from 'node:assert/strict'
import {Behavior} from '../js/driver-behavior.js'
import {roles} from '../js/driver-manner.js'
import {Boarding} from '../js/boarding.js'
import {FootWind} from '../js/foot-wind.js'
import {moments} from '../js/driver-cues.js'
import {Matrix4} from '../lib/three.module.min.js'

const ids=Object.keys(roles)
assert.equal(ids.length,6)
assert.equal(moments.length,124)
const poses=new Set(),faces=new Set()
function hold(b,seconds,o){
 const n=Math.ceil(seconds*60)
 for(let j=0;j<n;j++)b.advance(seconds/n,o)
 return b.sample()
}
for(const id of ids){
 const b=new Behavior(id),idsHere=new Set(),facesHere=new Set(),postures=new Set()
 // Each context has a complete bag. Sample the actual animation, not
 // labels or permutations of a mood slider and a hand position.
 for(const [kind,clips] of Object.entries(b.book)){
  for(let j=0;j<clips.length;j++){
   b.choose(kind)
   const a=b.active
   idsHere.add(a.cue.id)
   const shape=[],moods=[]
   for(const u of [.13,.32,.47,.73,.91]){
    b.clock=a.duration*u
    const p=b.sample()
    assert.equal(p.kind,kind)
    const {bank,offset,lean,tip,yaw,headYaw,tilt,nod}=p
    const body=[bank,offset,lean,tip,yaw,headYaw,tilt,nod]
    assert.ok(body.every(Number.isFinite)&&Object.values(p.face).every(Number.isFinite))
    shape.push([body,p[0],p[1]])
    moods.push([Object.values(p.face),p.eyes,p.react,p.mouth])
   }
   const round=(k,v)=>typeof v==='number'?Math.round(v*1000):v
   const pose=JSON.stringify(shape,round),mood=JSON.stringify(moods,round)
   postures.add(pose);facesHere.add(mood)
   poses.add(pose);faces.add(mood)
  }
 }
 assert.equal(idsHere.size,moments.length)
 console.log(id,'distinct reactions',idsHere.size,'gestures',postures.size,'expressions',facesHere.size)
 assert.ok(postures.size>=100&&facesHere.size>=100)

 for(const [key,kind] of Object.entries({rain:'rain',night:'late',cold:'cold',wind:'breeze',
  bystander:'friend',sound:'sound',inspecting:'lens',carPassing:'pass',signal:'sign',glare:'sun',near:'door'})){
  const h=new Behavior(id),o={[key]:true}
  assert.equal(hold(h,.47,o)?.kind,kind,id+' '+key)
  if(key==='rain'){
   h.advance(.03,{})
   assert.ok(h.queue.some(q=>q.kind==='wet'))
  }
  // Move away and cancel a reaction without snapping back to neutral.
  assert.ok(hold(h,.04,{moving:true}))
  assert.equal(hold(h,.52,{moving:true}),null)
 }
 const body=new Behavior(id)
 hold(body,1.42,{moving:true,running:true,wantsMove:true})
 assert.equal(hold(body,.31,{near:true})?.cue.id,'run2')
 assert.ok(body.queue.some(q=>q.kind==='door'))
 const look=new Behavior(id)
 assert.equal(hold(look,2.6,{inspecting:true,framing:true}),null)
 assert.equal(hold(look,.21,{inspecting:true})?.kind,'lens')
 const stop=new Behavior(id)
 hold(stop,.59,{moving:true,heading:2.2})
 assert.equal(hold(stop,.28,{heading:2.2})?.kind,'walk')
 assert.ok(stop.queue.some(q=>q.kind==='turn'))
}
const car=x=>({g:{visible:true},body:{matrixWorld:new Matrix4().makeTranslation(x,0,0)}})
const s={conditions:{},car:car(0),view:{cars:[null,car(4)]},pos:{x:-1},age:.5,
 space:new Matrix4(),wind:new FootWind('tsubame')}
const observe=(...args)=>Boarding.prototype.street.call(s,...args)
const o=s.conditions
observe({g:0,k:.2},0,0,false,0,.65)
assert.ok(o.rival&&o.glare&&!o.night&&!o.rain&&!o.cold&&!o.wind&&!o.carPassing)
observe({g:.65,k:.9},.35,.85,false,.72,0)
assert.ok(o.rain&&o.night&&o.wind&&!o.cold&&!o.glare)
assert.ok(s.wind.air>=s.wind.storm&&s.wind.storm>0)
observe({g:.8,k:.98},.35,.85,true,.12,.4)
assert.ok(o.cold&&!o.rain&&!o.wetRoad)
s.view.cars[1]=car(3)
observe({g:.42,k:.3},0,.27,false,0,.42,true,false,1)
assert.equal(s.wind.air,0)
assert.ok(!o.rain&&o.wetRoad&&o.carPassing&&!o.wind&&!o.glare&&o.sound)
console.log(poses.size,'gesture profiles and',faces.size,'facial performances. Conditions passed.')
