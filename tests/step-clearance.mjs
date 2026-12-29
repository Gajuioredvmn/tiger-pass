// Exercise the real lookout geometry and both boots of every actor.
// In particular the tall slab is narrower than its 2.5 x 1.3 m base.
import assert from 'node:assert/strict'
import {OnFoot,placeOf} from '../js/onfoot.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {ids,packed,streetView,joint} from './foot-scene.js'

const kit=TRACKS.suhua,track=trackFromPack(await packed(kit.dir+'world.png'))
track.dress(kit,false)
const pack=await packed(kit.dir+'props.png')
const props={group:{children:pack.h.m.map(meta=>({
 userData:meta,geometry:{attributes:{position:{array:pack.get(meta.p)}},index:{array:pack.get(meta.i)}}
}))}}
const land=placeOf(track),park=track.pos(60,1.7,0,{}),psi=track.th_(60)
land.look(props.group,park.x,park.z)
for(const s of [46.88,48,49.12])for(const d of [19.27,20.33]){
 const q=track.pos(s,d,0,{})
 assert.ok(land.S.sd(q.x,q.z)<.05,'include the outside of the low plinth')
}
const paths=[[48,16.17,0,1],[44,19.8,1,0],[52,19.8,-1,0],[45,17.3,1,1],[48,21.31,0,-1]]

// Retain the bottom vertex of each small strip across the sole.
function probes(actor,n){
 const {position,bones}=actor.body.attributes,points=new Map()
 for(let j=0;j<position.count;j++){
  if(bones.getX(j)!==n||position.getY(j)>800)continue
  const p=actor.joints[n][0].clone().fromBufferAttribute(position,j).multiplyScalar(1/16000)
  const strip=Math.round(p.x*28)*8+Math.sign(p.z-actor.joints[n][0].z)
  if(!points.has(strip)||points.get(strip).y>p.y)points.set(strip,p)
 }
 return [...points.values()]
}

for(const [i,id] of ids.entries()){
 const {view,actor,car,cv}=await streetView(id)
 const shoes=[7,13].map(n=>({n,points:probes(actor,n)}))
 const sample=actor.joints[0][0].clone()
 // A toe landing a few millimetres past a sharp sill used to snap
 // the whole leg to the upper level in a single update. Hit both
 // edges with a walking heel and a running toe, slightly out of phase.
 for(const [r,width,offset] of [[0,.135,.27],[1,.30,0]]){
  const ground=x=>x>-.022&&x<width-.022?.132:0
  view.track.land.y=ground
  view.track.at=()=>0
  const w=new OnFoot(view,actor,()=>{},{car,stand:[-3+offset,-8,0]})
  const prev=[]
  let peak=0,low=Infinity,pace=Infinity
  for(let frame=0;frame<290&&w.body.x<1.3;frame++){
   w.move(1,0,r,r,r);w.step(1/60);w.pose()
   if(w.body.x< -1)continue
   pace=Math.min(pace,w.travelSpeed)
   for(const {n,points} of shoes){
    const y=joint(w,n).y
    if(prev[n]!==undefined)peak=Math.max(peak,Math.abs(y-prev[n]))
    prev[n]=y
    for(const v of points){
     sample.copy(v).applyMatrix4(w.figure.m[n])
     low=Math.min(low,sample.y-ground(sample.x))
    }
   }
  }
  assert.ok(w.body.x>=1.3&&pace>(r?1.8:1),id+' stuck at sill '+pace)
  assert.ok(peak<.068&&low>-.008,id+' sudden rise or penetration '+[peak,low])
  w.dispose()
 }
 view.track=track;view.props=props
 Object.assign(car,{x:park.x,y:park.y+.5,z:park.z,psi,spd:0,vx:0,vz:0})
 cv.pose({...car,th:psi,s:60,d:1.7,hcg:.5,gx:0,gy:1,gz:0,pit:0,rol:0,
  w:[0,1,2,3].map(()=>({sp:0,st:0,z:0,rot:0,y:0})),st:0,steerIn:0},0)
 cv.g.updateMatrixWorld(true)
 const cross=([s,d,x,z],run,stone)=>{
  const w=new OnFoot(view,actor,()=>{},{car,traffic:()=>null,folk:null})
  w.up=1;w.frame()
  const start=track.pos(s,d,0,{}),p=w.local(start.x,start.z,{})
  assert.ok(w.stood([p.x,p.z,w.psi-track.th_(s)-Math.atan2(z,x)]))
  const hz=run?60:30
  const apex=[0,0]
  let near=10,step=0,hip,pace=10,finish
  for(let tick=0;tick<(run?2:4)*hz;tick++){
   w.move(1,0,run,run,run);w.step(1/hz);w.pose()
   const loc=track.locateFull(w.body.x,w.body.z,{})
   const y=joint(w,0).y
   if(hip!=null)assert.ok(Math.abs(y-hip)*hz<2,id+' vertical jump')
   hip=y;finish=loc.d
   if(stone){
    if(Math.abs(loc.s-48)>2.3||Math.abs(loc.d-19.8)>1.7)continue
   }else{
    if(Math.abs(loc.d-14.6)>.83)continue
    pace=Math.min(pace,w.travelSpeed)
   }
   for(const [k,{n,points}] of shoes.entries()){
    let bottom=10
    for(const v of points){
     sample.copy(v).applyMatrix4(w.figure.m[n]).applyMatrix4(w.M)
     if(stone){
      const at=track.locateFull(sample.x,sample.z,{})
      near=Math.min(near,Math.max(Math.abs(at.s-48)-1.25,Math.abs(at.d-19.8)-.65))
     }else bottom=Math.min(bottom,sample.y-w.high(sample.x,sample.z))
    }
    if(!stone){
     step=Math.min(step,bottom)
     apex[k]=Math.max(apex[k],bottom)
    }
   }
  }
  if(stone)assert.ok(near>0&&near<.39,id+' plinth clearance '+near)
  else{
   assert.ok(step>-.012,id+' toe '+step)
   assert.ok(apex.every(v=>v>.065),id+' both feet clear the lip '+apex)
   assert.ok(pace>(run?1.8:.92)&&z*(finish-14.6)>.65,id+' carries through the step '+[pace,finish])
  }
  w.dispose()
 }
 for(const run of [0,1]){
  cross(paths[(i+run)%paths.length],run,true)
  cross([64,run?18.1:12.05,0,run?-1:1],run,false)
 }
}
console.log('Six actors clear the Suhua monument and step up and down the terrace in stride')
