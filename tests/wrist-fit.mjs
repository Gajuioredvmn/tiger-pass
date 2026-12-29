// Compare the walking rig with the packed rest mesh in its own wrist
// frame. Move the whole hand with the elbow, never stretch the fingers.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box2,Vector2,Vector3} from '../lib/three.module.min.js'
import {parsePack} from '../js/pack.js'
import {decodeActor} from '../js/driver-model.js'
import {handProfile,gripBase} from '../js/hand-style.js'
import {ids} from './foot-scene.js'

const mm=v=>new Vector3(...v).multiplyScalar(1000)
for(const id of ids){
 const bytes=gunzipSync(readFileSync(new URL('../data/drivers/'+id+'.bin',import.meta.url)))
 const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
 const {get,h}=parsePack(buffer)
 const raw=get(h.body.position).slice(),rawNormals=get(h.body.normal).slice()
 const {joints,body,reach}=decodeActor(id,buffer)
 const {position,normal,bones,paint}=body.attributes
 const [first,count]=h.body.spans.arms
 const look=handProfile(id)
 const swatch=c=>c.map(v=>255*v**(1/2.2))
 const skin=swatch(look.skin.map((v,i)=>v*gripBase[i])),cloth=swatch(look.cloth)
 let skinSamples=0,fabricSamples=0
 const widths=[]
 for(const hand of [10,16]){
  const label=id+' '+hand,watch=hand===10&&(id==='mikado'||id==='rusa')
  const side=hand===10?'L':'R'
  const [oldShoulder,oldElbow]=h.joints['UpperArm.'+side].map(mm)
  const oldWrist=mm(h.joints['Hand.'+side][0])
  const [shoulder,seam]=joints[hand-2], [elbow,wrist]=joints[hand-1]
  const upper=1000*shoulder.distanceTo(seam)-oldShoulder.distanceTo(oldElbow)
  const fore=1000*elbow.distanceTo(wrist)-oldElbow.distanceTo(oldWrist)
  assert.ok(upper>8&&upper<18&&fore>5&&fore<13,label+' fixed exterior fit')
  assert.ok(shoulder.distanceTo(oldShoulder.clone().multiplyScalar(.001))<1e-6,label+' shoulder')
  assert.ok(elbow.distanceTo(seam)<1e-6&&wrist.distanceTo(joints[hand][0])<1e-6,label+' seam')
  assert.ok(Math.abs(1000*reach-oldShoulder.distanceTo(oldElbow)-oldElbow.distanceTo(oldWrist))<.1,label+' driving reach')
  const axis=wrist.clone().sub(elbow).normalize()
  const x=axis.clone().cross(new Vector3(0,0,-1)).normalize(),y=axis.clone().cross(x)
  const before=new Box2(),after=new Box2(),p=new Vector3(),q=new Vector3()
  let fingers=0,metal=0
  for(let i=first;i<first+count;i++){
   const bone=bones.getX(i)
   if(bone<hand-2||bone>hand)continue
   const r=paint.getX(i),g=paint.getY(i),b=paint.getZ(i)
   if(Math.hypot(skin[0]-r,skin[1]-g,skin[2]-b)<6)skinSamples++
   if(Math.hypot(cloth[0]-r,cloth[1]-g,cloth[2]-b)<12)fabricSamples++
   if(bone===hand-2)continue
   p.fromArray(raw,i*3).multiplyScalar(1/16).sub(oldWrist)
   q.fromBufferAttribute(position,i).multiplyScalar(1/16).addScaledVector(wrist,-1000)
   const d=p.dot(axis)
   const band=watch&&d> -55&&d< -14&&(id==='mikado'?r<=220||r-g<=40:r<=178||r-g<=51)
   if(d>=89||band||id==='tsubame'&&d>=-88){
    assert.ok(p.distanceTo(q)<.055,label+' rigid grip '+i)
    for(let j=0;j<3;j++)assert.equal(normal.array[i*3+j],rawNormals[i*3+j],label)
    if(band)metal++
    if(d>=89)fingers++
   }
   if(d>1.5&&d<13&&(id!=='tsubame'||r>204)){
    before.expandByPoint(new Vector2(p.dot(x),p.dot(y)))
    after.expandByPoint(new Vector2(q.dot(x),q.dot(y)))
   }
  }
  assert.ok(fingers>30&&(!watch||metal>300),label+' fingertip and watch coverage')
  const base=before.getSize(new Vector2()),fit=after.getSize(new Vector2())
  if(id==='tsubame')assert.ok(fit.distanceTo(base)<.1,label+' original courier wrist')
  else{
   assert.ok(fit.x>base.x*1.12&&fit.x<base.x*1.30,label+' width '+fit.x/base.x)
   assert.ok(fit.y>base.y*1.26&&fit.y<base.y*1.52,label+' depth '+fit.y/base.y)
  }
  widths.push(fit)
 }
 assert.ok(skinSamples>150&&fabricSamples>120,id+' cockpit palette vs walk-up '+[skinSamples,fabricSamples])
 assert.ok(widths[0].distanceTo(widths[1])<1.5,id+' wrist asymmetry')
}
console.log('Both wrists on six drivers, rigid watches, fingertips and matched cockpit swatches')
