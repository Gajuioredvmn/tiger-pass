// Test real triangles throughout the handoff. The moving door used to
// clear the cup at both endpoints and wipe out its bottom in between.
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {Cams} from '../js/cam.js'
import {Cabin} from '../js/cabin.js'
import {doorCamera} from '../js/door-camera.js'
import {bend,flat,seen} from '../js/eyelens.js'
import {ids,streetView,packed} from './foot-scene.js'

for(const fov of [52,55,58,62,66,78]){
 const lens=bend({},fov)
 for(const x of [-.87,-.52,-.38,.34,.78]){
  // Both directions of the mapping must leave a vertical edge
  // straight across the boundary between glass and dashboard.
  const anchor=flat(lens,x,.35)
  for(let j=0;j<=100;j++){
   const y=.35-.0135*j
   assert.ok(Math.abs(flat(lens,x,y).x-anchor.x)<1e-8)
   assert.ok(Math.abs(seen(lens,anchor.x,y).x-x)<1e-8)
  }
 }
}

function region(k,name){
 const {piece,at}=k.meshes.get(name)
 const g=piece.geometry,p=g.attributes.position,scale=piece.material.uniforms.sc?.value??1
 const v=new T.Vector3(),bounds=new T.Box3()
 for(const i of new Set(g.index?g.index.array:Array.from({length:p.count},(_,n)=>n))){
  if(name==='dials'&&g.attributes.aK.getX(i)!==9)continue
  bounds.expandByPoint(v.fromBufferAttribute(p,i).multiplyScalar(scale).applyMatrix4(at).applyMatrix4(k.frame))
 }
 assert.ok(!bounds.isEmpty(),name)
 return bounds
}

function check(k){
 const h=k.meshes.get('door'),g=h.piece.geometry
 const p=g.attributes.position,idx=g.index.array,sc=h.piece.material.uniforms.sc.value
 const point=i=>new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(sc)
 const vertices=new Map(Array.from(new Set(idx),i=>[i,point(i)]))
 const skin=[]
 for(let i=0;i<idx.length;i+=3)skin.push([vertices.get(idx[i]),vertices.get(idx[i+1]),vertices.get(idx[i+2])])
 const cup=new T.Box3()
 for(const n of ['cup','lid','rack'])if(k.meshes.has(n))cup.union(region(k,n))
 const display=region(k,'dials')
 const drink=(k.meshes.get('cup')||k.meshes.get('lid')).fit
 const trim=k.meshes.get('dials').fit,mat=new T.Matrix4(),panel=new T.Matrix4()
 const I=new T.Matrix4(),tri=new T.Triangle(),rig={cube:{texture:null},mips:2}
 return (w,t,label)=>{
  const mix=w.settleView
  const test=(box,fit,pad)=>{
   mat.copy(fit)
   for(let i=0;i<16;i++)mat.elements[i]+=(I.elements[i]-mat.elements[i])*mix
   return box.clone().applyMatrix4(mat).expandByScalar(pad)
  }
  const b=test(cup,drink,.004),screen=test(display,trim,.01)
  if(w.inSeat){
   if(k.carry(w)){
    panel.multiplyMatrices(k.frame,h.piece.matrixWorld)
    k.putBack()
   }else panel.copy(k.frame)
  }else{
   // The outer steel and the glass must travel with the panel during
   // the exterior draw, then return to the hinge for the next frame.
   const hinge=w.door.group.matrix.clone()
   assert.equal(w.reveal(rig,null,t),k)
   panel.multiplyMatrices(k.frame,h.piece.matrixWorld)
   const pivot=w.door.spec.pivot
   assert.ok(Math.abs(w.door.group.position.z-pivot.z+w.panelTravel)<1e-6)
   k.hide()
   assert.ok(w.door.group.matrix.equals(hinge),label+' door restored')
  }
  for(const [a,c,d] of skin){
   tri.a.copy(a).applyMatrix4(panel)
   tri.b.copy(c).applyMatrix4(panel)
   tri.c.copy(d).applyMatrix4(panel)
   if(b.intersectsTriangle(tri))assert.fail(label+' cup at '+t)
   if(screen.intersectsTriangle(tri))assert.fail(label+' navigation at '+t)
  }
 }
}

const base=await packed('data/cabin.png')
for(const id of ids){
 const {view,actor,car,sh}=await streetView(id)
 car.id=car.sp.id=id
 Object.assign(car,{s:0,d:0,pit:0,rol:0,ax:0,ay:0,r:0,beta:0,spd:0,vx:0,vz:0,w:Array(4).fill({sf:{rough:0}})})
 const pk=await packed('data/cab/'+id+'.png')
 const cab=view.cabin=new Cabin(sh,base,{})
 cab.dress({id,h:pk.h,pk,face:null})
 for(const weight of [0,2]){
  cab.tune({weight,engine:weight})
  const cam=new Cams({th_:()=>0,at:()=>0})
  cam.mode='chase'
  const w=new OnFoot(view,actor,()=>{},{car}),dt=1/60
  const validate=check(w.doorKit())
  for(const out of [true,false]){
   if(!out){w.stood([w.start.x,w.start.z,0]);w.enter=true;w.age=1.9}
   let count=0
   for(let i=0;i<420;i++){
    if(i)w.step(dt)
    const t=out?4.67-w.exitTime:w.elapsed
    if(out?t<3.18:w.done)break
    if(t<3.18)continue
    w.follow=0
    w.draw(cam,dt)
    doorCamera(w,cam,car,dt,20/9,'cockpit')
    validate(w,t,id+' '+weight+' '+(out?'exit':'entry'))
    count++
   }
   assert.ok(count>65)
  }
  w.dispose()
 }
}
console.log('Rigid navigation and drinks clear the hinged trim, both ways in all six cabins')
