// From the driver's side, walk around the parked Blue Magpie, put
// away the newspapers, board, get back out and take the same bag.
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from '../lib/three.module.min.js'
import {joint,streetView,packed} from './foot-scene.js'
import {Cabin} from '../js/cabin.js'
import {OnFoot} from '../js/onfoot.js'
import {onDoor} from '../js/car-door.js'

for(const hz of [20,60,120]){
 const {actor,cv,view,car}=await streetView('tsubame')
 const original=[cv.meshL[0].geometry,cv.glassL[0].geometry]
 const events=[],say=k=>events.push(k),dt=1/hz
 let w=new OnFoot(view,actor,say,{car})
 const tick=()=>{
  w.move(0,0)
  w.step(dt)
  const cam={}
  w.draw(cam,dt)
  assert.ok(Number.isFinite(cam.fov+cam.p.x+cam.q.y))
 }
 const exit=()=>{
  assert.equal(w.mail.available,false)
  for(let i=0;i<7*hz&&w.leaving;i++)tick()
  assert.ok(!w.leaving&&!w.enter&&w.mail.available)
 }
 const transfer=()=>{
  const {mail,figure:f}=w,otherDoor=cv.meshL[0].geometry
  const from=mail.stowed
  const base=w.start
  let inside=0,seen=false,open=0,frame=null,hadBag=null
  assert.ok(mail.request())
  assert.equal(mail.request(),false)
  for(let i=0;i<19*hz&&w.auto;i++){
   tick()
   assert.ok(!w.enter&&!w.done)
   if(!mail.playing){
    if(w.auto)assert.ok(Math.abs(w.pos.z)>w.hull.w+.23||Math.abs(w.pos.x)>car.sp.L/2+.22)
    continue
   }
   seen=true
   const u=mail.time
   const bag=cv.mailBag
   assert.equal(bag.parent,cv.body)
   assert.equal(+bag.visible,f.U.mailAway.value,'duplicate strap')
   assert.ok(w.door.group.rotation.y===0)
   const door=mail.door,d=door.spec
   open=Math.max(open,door.group.rotation.y)
   if((u>.36&&u<.70)||(u>7&&u<7.30)){
    const handle=onDoor(d,d.handle,door.group.rotation.y)
    assert.ok(joint(w,10,1).distanceTo(handle)<.082,'missed passenger latch')
   }
   for(const k of [8,9,14,15]){
    assert.ok(Math.abs(joint(w,k).distanceTo(joint(w,k,1))-actor.lengths[k])<1e-6)
   }
   const pose=[4,7,9,10,13,15,16].map(k=>joint(w,k))
   if(frame)pose.forEach((p,j)=>assert.ok(p.distanceTo(frame[j])*hz<3.45,'transfer jump '+hz+' Hz '+j+' '+u))
   frame=pose
   const head=new Vector3().setFromMatrixPosition(f.head.matrix)
   if(head.z<d.width-.086){
    inside++
    assert.ok(head.y+actor.crown<cv.geo.cab[2],'head in roof')
   }
   if(bag.visible){
    const p=new Vector3().setFromMatrixPosition(bag.matrix)
    if(hadBag)assert.ok(hadBag.distanceTo(p)*hz<2.6,'teleported the newspapers')
    hadBag=p
   }
  }
  assert.ok(seen&&open>1.01&&inside>.35*hz&&!w.auto)
  assert.equal(cv.meshL[0].geometry,otherDoor)
  assert.equal(mail.stowed,!from)
  assert.equal(car.mailStowed,!from)
  assert.equal(f.U.mailAway.value,+!from)
  assert.equal(w.behavior.noMail,!from)
  assert.equal(w.start,base)
  assert.equal(w.mail.available,true)
 }
 exit()
 // A load-bearing wall beside the front passenger seat and a cancelled
 // approach should both leave the original door and bag untouched.
 const sd=w.land.sd
 w.land.sd=(x,z)=>z>1.3?0:100
 assert.equal(w.mail.request(),false)
 w.land.sd=sd
 assert.equal(events.at(-1),'mailBlocked')
 assert.ok(w.mail.request())
 tick()
 w.move(1,0)
 w.step(dt)
 assert.ok(!w.mail.pending&&w.start.z<0&&!w.mail.stowed)
 for(let i=0;i<hz;i++)tick()
 transfer()
 const stored=cv.mailBag
 assert.ok(stored.geometry.index.count>1000)
 assert.equal(stored.geometry.attributes.paint,actor.body.attributes.paint)
 const p=new Vector3().setFromMatrixPosition(stored.matrix)
 assert.ok(p.x<0&&p.z>.24&&p.z<.55&&p.y>.50&&p.y<.60)
 assert.equal(stored.material.uniforms.pouch.value.y,1)
 w.use()
 for(let i=0;i<18*hz&&!w.done;i++){
  tick()
  assert.equal(w.figure.U.mailAway.value,1)
  assert.equal(cv.mailBag,stored)
 }
 assert.ok(w.enter&&w.done)
 w.dispose(true)
 assert.equal(cv.meshL[0].geometry,original[0])
 assert.equal(cv.glassL[0].geometry,original[1])
 w=new OnFoot(view,actor,say,{car})
 assert.equal(cv.mailBag,stored)
 exit()
 transfer()
 assert.equal(cv.mailBag,null)
 assert.equal(stored.parent,null)
 assert.deepEqual(events.filter(e=>e.startsWith('mail')),['mailBlocked','mailIn','mailOut'])
 assert.equal(events.filter(e=>e==='parcel').length,4)
 w.dispose()
 assert.equal(cv.meshL[0].geometry,original[0])
 assert.equal(cv.glassL[0].geometry,original[1])
}

{
 const {actor,view,cv,car,sh}=await streetView('tsubame')
 const body=cv.meshL[0].geometry
 const cab=view.cabin=new Cabin(sh,await packed('data/cabin.png'),{})
 const pk=await packed('data/cab/tsubame.png')
 cab.dress({id:'tsubame',h:pk.h,pk,face:null})
 cab.tune({weight:0,engine:0})
 const rig={cube:{texture:null},mips:2}
 cv.g.updateMatrixWorld(true)
 const probe=new Raycaster(new Vector3(-.126,.61,1.48),new Vector3(0,0,-1),0,.82)
 const closed=()=>probe.intersectObject(cv.meshL[0],false).length>0
 const w=new OnFoot(view,actor,()=>{},{car,stand:[-.69,1.239,0]})
 const normal=w.reveal(rig,null,0)
 assert.ok(closed())
 normal.hide()
 const quick=()=>{
  assert.ok(w.mail.request())
  for(let i=0;i<92&&!w.mail.playing;i++)w.step(1/60)
  assert.ok(w.mail.playing)
  // Draw the real dashboard, panels and upholstery. Reusing the
  // driver-side cut here used to put a second, shut door on the car.
  let before
  for(const a of [0,1.06]){
   const d=w.mail.door
   d.set(a)
   const k=w.reveal(rig,null,2)
   assert.equal(k.door,d)
   assert.ok(!closed(),'a second door skin obstructed the passenger side')
   const panel=name=>{
    const m=k.meshes.get(name).piece,g=m.geometry
    return new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(50))
     .multiplyScalar(m.material.uniforms.sc.value).applyMatrix4(m.matrixWorld).applyMatrix4(cab.U.uCab.value)
   }
   const pair=[panel('door'),panel('passenger door')]
   if(a){
    assert.ok(before[0].distanceTo(pair[0])<1e-5)
    assert.ok(onDoor(d.spec,before[1],a).distanceTo(pair[1])<1e-5)
   }
   before=pair
   k.hide()
  }
 }
 quick()
 w.skip()
 assert.ok(closed())
 assert.equal(w.doorKit(),normal)
 assert.ok(w.mail.stowed&&!w.done&&!w.enter)
 quick()
 w.dispose()
 assert.equal(cv.meshL[0].geometry,body)
 assert.equal(cv.mailBag,null)
}
console.log('Newspaper bag, two working doors, seat persistence and free-roam return passed')
