import assert from 'node:assert/strict'
import {Matrix4,Quaternion,Vector3} from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {ids,streetView,joint,doorContact} from './foot-scene.js'

// A wrist can pass a pitch-only test even when the palm spins 180°
// around the arm. Track the entire frame along with the finger pads.
const rad=180/Math.PI
const V=()=>new Vector3()
function shoeProbe(actor,index){
 const {position,bones}=actor.body.attributes,samples=[],v=V()
 for(let k=0;k<position.count;k++)if(bones.getX(k)===index&&position.getY(k)<1190){
  samples.push(V().fromBufferAttribute(position,k).multiplyScalar(1/16000))
 }
 return (w,label)=>{
  let low=Infinity,sill=Infinity
  const d=w.door.spec
  for(const p of samples){
   v.copy(p).applyMatrix4(w.figure.m[index])
   low=Math.min(low,v.y)
   if(v.z>=-d.width-.026&&v.z<=-.664)sill=Math.min(sill,v.y-d.bottom)
  }
  assert.ok(sill>=0,label+' shoe '+index+' below sill by '+(-sill))
  return low
 }
}

// Sample the jacket and shoulder against the actual sloping side window.
// A thin window can be completely crossed between frames, so measure
// signed clearance from the inside instead of testing for close points.
function glassProbe(actor,door){
 const {position,bones,weights}=actor.body.attributes
 const vertices=[]
 for(let i=0;i<position.count;i++){
  const n=bones.getX(i)
  if((n===2||n===8)&&weights.getX(i)>243){
   vertices.push([n,V().fromBufferAttribute(position,i).multiplyScalar(1/16000)])
  }
 }
 assert.ok(vertices.length>80)
 const glass=door.leaves[1].leaf
 const {index,attributes}=glass.geometry
 const point=i=>V().fromBufferAttribute(attributes.position,index.getX(i)).multiply(glass.scale)
 const faces=[]
 for(let i=0;i<index.count;i+=3){
  const a=point(i),b=point(i+1).sub(a),c=point(i+2).sub(a)
  const den=b.x*c.y-b.y*c.x
  if(Math.abs(den)>.00001)faces.push({a,b,c,den})
 }
 assert.ok(faces.length>0)
 const v=V(),m=new Matrix4()
 return (w,label)=>{
  const p=w.door.spec.pivot
  m.makeRotationY(w.angle)
  m.setPosition(p.clone().sub(p.clone().applyMatrix4(m)))
  for(const [n,base] of vertices){
   v.copy(base).applyMatrix4(w.figure.m[n]).applyMatrix4(m)
   if(v.y<w.door.spec.top||v.z>-.42)continue
   for(const {a,b,c,den} of faces){
    const x=v.x-a.x,y=v.y-a.y
    const u=(x*c.y-y*c.x)/den,r=(y*b.x-x*b.y)/den
    if(u<0||r<0||u+r>1)continue
    const gap=v.z-(a.z+u*b.z+r*c.z)
    assert.ok(gap>=0,label+' shoulder through glass '+gap)
   }
  }
 }
}

for(const id of ids){
 const {view,actor,car}=await streetView(id)
 const latch=doorContact(actor,16),release=doorContact(actor,10)
 const left=shoeProbe(actor,7),right=shoeProbe(actor,13)
 let exitPeak=0,entrancePeak=0,gap=0,inner=0
 for(const steps of [[60],[30],[30,54,46,60,37,25,59,60]])for(const out of [false,true]){
  const w=new OnFoot(view,actor,()=>{},{car})
  if(!out){
   w.stood([w.start.x,w.start.z,0])
   w.enter=true;w.follow=0;w.age=1.9
  }
  w.street({g:0,k:0},.78,.85,false,0,.5)
  const old=[],leg=[]
  const glass=steps[0]===60&&!out?glassProbe(actor,w.door):null
  const standing=actor.joints[0][0].y
  let lowest=Infinity
  let samples=0
  for(let i=0;i<600;i++){
   const dt=1/steps[i%steps.length]
   if(i)w.step(dt)
   if(out?!w.leaving:w.done)break
   w.draw({},dt)
   const t=out?w.exitTime:w.elapsed
   const label=[id,out?'out':'in',t.toFixed(3)].join(' ')
   for(const n of [8,14]){
    const shoulder=joint(w,n),elbow=joint(w,n+1),wrist=joint(w,n+2)
    const u=elbow.clone().sub(shoulder),v=wrist.clone().sub(elbow)
    assert.ok(Math.abs(u.length()-actor.lengths[n])<.0001&&
     Math.abs(v.length()-actor.lengths[n+1])<.0001,label+' changed arm length')
    const flex=v.angleTo(joint(w,n+2,1).sub(wrist))*rad
    assert.ok(flex<31,label+' wrist '+flex)
    for(const k of [n,n+1,n+2]){
     const q=new Quaternion().setFromRotationMatrix(w.figure.m[k])
     if(old[k]){
      const angle=q.angleTo(old[k])*rad/(dt*60)
      assert.ok(angle<17,label+' bone '+k+' turned '+angle+' degrees per 1/60s')
      if(k===n+2){
       if(out)exitPeak=Math.max(exitPeak,angle)
       else entrancePeak=Math.max(entrancePeak,angle)
      }
     }
     old[k]=q
    }
   }
   if(!out&&t>.4&&t<.705){
    const h=w.door.spec.handle
    const dist=latch(w,v=>Math.max(Math.abs(v.x-h.x)-.052,Math.abs(v.y-h.y)-.014,h.z-v.z))
    assert.ok(dist>-.001&&dist<.007,label+' finger gap '+dist)
    gap=Math.max(gap,dist)
    samples++
   }
   if(out&&t>.582&&t<.696){
    const d=w.door.spec,x=d.rear+.645*(d.front-d.rear),y=d.bottom+.805*(d.top-d.bottom)
    const dist=release(w,v=>Math.hypot(Math.max(0,Math.abs(v.x-x)-.029),
     Math.max(0,Math.abs(v.y-y)-.009),v.z+.72))
    assert.ok(dist<.009,label+' missed the inside release by '+dist)
    inner=Math.max(inner,dist)
    samples++
   }
   const hip=joint(w,0).y
   if(!out&&t>1.30&&t<2.20)glass?.(w,label)
   if(!out&&t>1.54&&t<2.64){
    lowest=Math.min(lowest,hip)
    assert.ok(hip-lowest<.012,label+' rose again before sitting')
    if(t<1.73)assert.ok(standing-hip<.124,label+' squatted before reaching the sill')
    if(t<2.19)assert.ok(joint(w,12).y-hip<.059,label+' entering knee too high')
   }
   if(out&&t>3.39&&t<4.85){
    assert.ok(standing-hip<.049,label+' dropped again after standing')
    const n=t>3.45&&t<3.55?11:t>4.26&&t<4.49?5:0
    if(n){
     const knee=joint(w,n+1)
     const bend=knee.clone().sub(joint(w,n)).angleTo(joint(w,n+2).sub(knee))*rad
     assert.ok(bend<31,label+' stayed crouched on support knee '+bend)
    }
   }
   if(!out&&t<1.3)
    assert.ok(hip>actor.joints[0][0].y-.057,label+' ducked before taking the first step in')
   if(t>.95&&t<4.85){
    for(const shoe of [7,13]){
     const q=new Quaternion().setFromRotationMatrix(w.figure.m[shoe])
     const shin=joint(w,shoe-1).sub(joint(w,shoe))
     assert.ok(Math.abs(shin.length()-actor.lengths[shoe-1])<.0001,label+' changed shin length')
     // Measure the calf in shoe space. The foot cannot remain facing
     // the pedals after the knee and heel have turned out of the car.
     shin.normalize().applyQuaternion(q.invert())
     const tilt=Math.asin(shin.z)*rad,flex=Math.atan2(shin.x,shin.y)*rad
     assert.ok(Math.abs(tilt)<27&&Math.abs(flex)<41,label+' ankle '+shoe+' tilted '+tilt+' flexed '+flex)
    }
    const l=left(w,label),r=right(w,label)
    if(t>1.82&&t<3.33)leg.push({t,left:l,right:r,hip})
   }
  }
  if(out){
   assert.ok(samples>=2,id+' inside handle')
   const support=leg.filter(f=>f.t>2.06&&f.t<2.52)
   assert.ok(support.length>7&&support.every(f=>f.left<.011&&f.right>.105),id+' left shoe first')
   assert.ok(leg.at(-1).hip>support[0].hip+.25,id+' rise after planting')
  }else{
   assert.ok(samples>=6)
   const down=leg.find(f=>f.t>2.39&&f.right<.211)
   const seated=leg.find(f=>f.hip<leg.at(-1).hip+.022)
   const lift=leg.find(f=>f.t>2.26&&f.left>.011)
   assert.ok(down&&seated&&lift&&down.t<seated.t&&seated.t<lift.t,id+' foot, seat, trailing foot')
  }
  w.dispose()
 }
 console.log(id,'peak palm turn at 60 Hz',entrancePeak.toFixed(1),exitPeak.toFixed(1),'outside / inside latch mm',(1000*gap).toFixed(1),(1000*inner).toFixed(1))
}
