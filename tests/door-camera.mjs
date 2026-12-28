import * as T from '../lib/three.module.min.js'
import {Legs} from '../js/legs.js'
import {Cabin} from '../js/cabin.js'
import {cabinFrame} from '../js/seated-driver.js'
import {packed,joint,streetView,ids} from './foot-scene.js'
import {doorCamera} from '../js/door-camera.js'
import {Cams} from '../js/cam.js'
import {OnFoot} from '../js/onfoot.js'
import assert from 'node:assert/strict'
// Follow the real hinge, footing and cockpit springs in both directions.
// Measure angular rate, not distance to the look target (its range changes).
const rig={cube:{texture:null},mips:2}
// During the approach the small exterior hand is hidden individually
// as each cockpit wrist comes into view. Both should share the moving
// car's frame, including the full arm lengths and the cuff seam.
function checkHands(w,cab,msg){
 for(const h of ['L','R']){
  const hand=cab.p['hand'+h],arm=cab.p['sl'+h].material.uniforms.pickupArm
  assert.equal(hand.material.uniforms.pickupArm,arm)
  const [wrist,elbow,shoulder]=[0,3,6].map(i=>new T.Vector3().fromArray(arm.value.elements,i))
  assert.ok(Math.abs(elbow.distanceTo(wrist)-.28)<1e-5,msg+' forearm '+h)
  assert.ok(Math.abs(elbow.distanceTo(shoulder)-.32)<1e-5,msg+' upper arm '+h)
  if(!w.leaving||w.exitTime>.16){
   const z=new T.Vector3().setFromMatrixColumn(hand.matrix,2)
   assert.ok(z.angleTo(elbow.sub(wrist))<31*Math.PI/180,msg+' wrist bend '+h)
  }
 }
}
function checkDoor(w,cab,msg){
 const trim=w.reveal(rig,null,0)
 assert.equal(w.figure.U.armCut.value,w.leftArm?2:1,msg)
 for(const h of ['L','R'])for(const type of ['hand','sl']){
  const src=cab.p[type+h],copy=trim.borrow.get(src)
  const expected=h==='R'||w.leftArm
  assert.equal(!!copy?.visible,expected,msg+' '+type+h)
  if(expected){
   assert.equal(copy.geometry,src.geometry,msg)
   assert.ok(copy.matrixWorld.equals(src.matrix),msg)
  }
 }
 checkHands(w,cab,msg)
 trim.hide()
 assert.equal(w.figure.U.armCut.value,0,msg)
 for(const mesh of trim.borrow.values())assert.ok(!mesh.visible,msg)
}
const base=await packed('data/cabin.png')
for(const id of ids){
 const {view,actor,car,cv,sh}=await streetView(id)
 car.id=car.sp.id=id
 Object.assign(car,{s:0,d:0,pit:0,rol:0,ax:0,ay:0,r:0,beta:0,spd:0,vx:0,vz:0,w:Array(4).fill({sf:{rough:0}})})
 const road={th_:()=>0,at:()=>0}
 const pk=await packed('data/cab/'+id+'.png')
 for(const [hz,aspect]of [[60,2.22],[30,1.78],[20,2.37]]){
  const dt=1/hz,cam=new Cams(road)
  cam.mode='chase'
  const cab=view.cabin=new Cabin(sh,base,{})
  cab.dress({id,h:pk.h,pk,face:null})
  const pedal=cab.p.wheel
  const legs=new Legs(actor,sh,{P:{pedC:pedal,pedB:pedal,pedT:pedal}},cab.h)
  const local=cabinFrame(cv,cab),inv=local.clone().invert()
  const camera=new T.PerspectiveCamera(65,aspect,.12,100)
  const toPanel=new T.Matrix4()
  const world=new T.Matrix4()
  const w=new OnFoot(view,actor,()=>{},{car})
  w.street({g:0,k:0},.78,.85,false,0,.5)
  for(const out of [true,false]){
   if(!out){w.stood([w.start.x,w.start.z,0]);w.enter=true;w.age=1.9}
   let prev,matched=0,switches=0,handoff=0,did=false,wrists=0,joined=false
   const label=id+' '+hz+'Hz '+(out?'out':'in')
   for(let i=0;i<hz*7;i++){
    if(i)w.step(dt)
    if(out?!w.leaving:w.done)break
    w.follow=0
    w.draw(cam,dt)
    const t=out?4.67-w.exitTime:w.elapsed
    const p=cam.p,q=cam.q
    doorCamera(w,cam,car,dt,aspect,'cockpit')
    assert.equal(p,cam.p)
    assert.equal(q,cam.q)
    const aim=q.clone().sub(p).normalize()
    const fov=cam.fov
    if(w.seatMix>0&&w.seatMix<1)handoff++
    if(t>2.20&&prev&&prev.t>2.20){
     const v=prev.p.distanceTo(p)*hz,spin=prev.aim.angleTo(aim)*hz,zoom=Math.abs(fov-prev.fov)*hz
     assert.ok(v<4&&spin<2.85&&zoom<35,label+' camera velocity at '+t)
     if(prev.inside!==w.inSeat){
      switches++
      assert.ok(v<.78&&spin<.16&&zoom<18,label+' view jumped at handoff')
     }
    }
    assert.ok(w.seatMix>=0&&w.seatMix<=1&&w.panelMix>=0&&w.panelMix<=1)
    assert.equal(w.figure.head.visible,!w.figure.U.eyeCut.value)
    assert.equal(w.figure.g.visible,!w.inSeat)
    const msg=label+' '+t
    if(w.borrowArms&&!w.inSeat){
     checkDoor(w,cab,msg)
     wrists|=w.leftArm?2:1
    }
    if(w.inSeat){
     assert.equal(w.settleView,1)
     world.multiplyMatrices(cv.body.matrixWorld,local)
     cab.place(world)
     cab.pose({steer:0,dt,a:0,b:0,reach:0,ax:0,ay:0,car,habit:id,roam:true,boarding:w})
     checkHands(w,cab,msg)
     legs.frame(world,car,dt,w)
     const lower=legs.man
     assert.equal(lower.skin.geometry.attributes.ease,w.figure.skin.geometry.attributes.ease)
     for(const edge of lower.skin.children)assert.ok(edge.matrixWorld.equals(lower.skin.matrixWorld),msg)
     if(out?w.exitTime>=.79:t<=3.91){
      if(id==='shihu'){
       assert.equal(lower.skin.geometry.drawRange.start,actor.h.body.spans.lining[2])
       assert.ok(lower.U.drape.value.clone().sub(w.figure.U.drape.value).length()<1e-5,msg+' apron')
      }
      for(const n of [5,6,7,11,12,13]){
       const seat=actor.joints[n][0].clone().applyMatrix4(lower.m[n]).applyMatrix4(lower.skin.matrixWorld)
       const step=joint(w,n).applyMatrix4(cv.body.matrixWorld)
       assert.ok(seat.distanceTo(step)<1e-5,msg+' leg '+n+' '+seat.distanceTo(step))
      }
      joined=true
     }
     // Compare the visible grip to the hidden exterior skeleton on
     // the same 216px-tall frame when control returns to the wheel.
     if(w.seatMix>.1&&w.seatMix<.9){
      camera.fov=fov
      camera.position.copy(p)
      camera.lookAt(q)
      camera.rotateZ(cam.roll)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      toPanel.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(world)
      const point=v=>v.applyMatrix4(toPanel).multiply(new T.Vector3(108*aspect,108,0))
      for(const [n,h] of [[10,'L'],[16,'R']]){
       const wrist=joint(w,n).applyMatrix4(inv)
       const arm=cab.p['sl'+h].material.uniforms.pickupArm.value.elements
       const seat=new T.Vector3().fromArray(arm)
       const axis=new T.Vector3().fromArray(cab.p['hand'+h].matrix.elements,8)
       const angle=axis.angleTo(new T.Vector3().fromArray(arm,3).sub(seat))
       const error=point(wrist).distanceTo(point(seat))
       assert.ok(error<8,label+' '+h+' wrist offset at '+t)
       assert.ok(angle<26*Math.PI/180,label+' '+h+' wrist angle at '+t)
       matched++
      }
     }
     if(!did){
      did=true
      doorCamera(w,cam,car,dt,aspect,'chase')
      assert.ok(!w.inSeat&&!w.borrowArms&&w.figure.g.visible&&w.figure.head.visible&&!w.figure.U.eyeCut.value)
      w.draw(cam,dt)
      doorCamera(w,cam,car,dt,aspect,'cockpit')
     }
    }
    prev={p:p.clone(),aim,inside:w.inSeat,t,fov}
    if(out&&t<2.15)break
   }
   assert.equal(wrists,3,label+' must pick up each arm separately')
   if(hz===60)assert.ok(joined,label+' missing leg transition')
   assert.ok(matched>=2,label+' missing wrist handoff')
   assert.equal(switches,1,label+' should switch once')
   assert.ok(did&&handoff>=2,label+' grip must settle across several frames')
  }
  legs.frame(world,car,dt)
  assert.equal(legs.man.U.shelter.value,.42)
  if(id==='shihu')assert.equal(legs.man.skin.geometry.drawRange.start,actor.h.body.spans.carry[2])
  legs.dispose()
  w.dispose()
 }
}
console.log('Six cockpit approaches and exits at 60, 30 and 20 Hz')
