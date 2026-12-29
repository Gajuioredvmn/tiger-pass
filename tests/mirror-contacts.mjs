import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {sharedUniforms} from '../js/env.js'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {DriverReflection,loadHead,portraitSpan} from '../js/mirror-driver.js'
import {seatMotion} from '../js/posture.js'

const ids=['tsubame','shihu','kitsune','mikado','rusa','okami']
const bytes=name=>readFileSync(new URL('../data/'+name,import.meta.url))
const pack=name=>fetchBuf('data:image/png;base64,'+bytes(name+'.png').toString('base64')).then(parsePack)
const cabin=await pack('cabin')
const rig=bytes('grips77.bin')
decodeGrips(rig.buffer.slice(rig.byteOffset,rig.byteOffset+rig.byteLength))
const d=new DriverReflection(),dt=1/60
// Use the shipping camera, model matrices and uniforms without a GPU.
let renders=0
const r={getRenderTarget(){},getClearAlpha(){return 1},getClearColor(){},
 setRenderTarget(){},setClearColor(){},clear(){},render(scene,camera){
  renders++
  scene.updateMatrixWorld(true)
  camera.updateMatrixWorld(true)
 }}
const native=globalThis.fetch
const local=async p=>p.startsWith('data:')?native(p):new Response(bytes(p.slice(5).split('?')[0]))
// Start with only an old mirror kit cached. Restoring a driver must
// update the camera even if the seat ID hasn't changed.
const warn=console.warn
try{
 let missing=true,reported=false
 console.warn=(msg,...a)=>{
  if(msg==='Using the lightweight driver'&&a[0]===ids[0])reported=true
  else warn(msg,...a)
 }
 globalThis.fetch=p=>missing&&p.startsWith('data/drivers/')?Promise.reject(Error('offline')):local(p)
 const old=await loadHead(ids[0]),sh=sharedUniforms()
 assert.ok(reported&&old.isBufferGeometry&&!old.userData.driver)
 sh.uNight={value:0}
 const cab=new Cabin(sh,cabin,{}),kit=await pack('cab/'+ids[0])
 cab.dress({pk:kit,h:kit.h,id:ids[0],face:{}})
 const opts={habit:ids[0],car:{spd:12},steer:0}
 d.draw(r,cab,opts)
 const height=d.cam.top
 missing=false
 await Promise.all(ids.map(id=>loadHead(id,true)))
 d.draw(r,cab,opts)
 assert.notEqual(d.cam.top,height)
 assert.ok(d.head.geometry.userData.lip)
 assert.equal(renders,2)
 for(let i=0;i<40;i++)d.draw(r,cab,opts)
 assert.equal(renders,2)
 assert.equal(d.active,ids[0])
 const glass=cab.p.mir.material.uniforms
 assert.equal(glass.uHasDriver.value,1)
 assert.equal(glass.uPortrait.value,d.target.texture)
 for(let i=1;i<=6;i++)d.draw(r,cab,{...opts,posture:{eyeRight:i*.00013}})
 // Six subpixel changes add up, even without a large single step.
 assert.equal(renders,3)
 d.draw(r,cab,{...opts,car:{...opts.car,response:{blink:1}}})
 assert.equal(renders,4)
 d.draw(r,cab,opts)
 assert.equal(renders,5)
 cab.U.uWindow.value=.9
 d.draw(r,cab,opts)
 d.draw(r,cab,opts)
 assert.equal(renders,7)
 cab.U.uWindow.value=0
 d.draw(r,cab,opts)
 assert.equal(renders,8)
 d.draw(r,cab,{...opts,habit:ids[1]})
 assert.equal(cab.p.mir.material.uniforms.uHasDriver.value,0)
 assert.equal(d.active,null)
}finally{globalThis.fetch=native;console.warn=warn}

function point(mesh,i,uniform){
 const a=mesh.attributes
 const x=new Vector3().fromBufferAttribute(a.position,i).multiplyScalar(.00001)
 const f=uniform.face.value,p=uniform.pose.value,part=a.paint.getW(i)
 const key=part===1?f.z:part===2?f.y:part===4?p.w:part===5?p.y:p.x
 const q=new Vector3()
 x.addScaledVector(q.fromBufferAttribute(a.lids,i),.00025*f.x)
 x.addScaledVector(q.fromBufferAttribute(a.jaw,i),.00025*f.w)
 x.addScaledVector(q.fromBufferAttribute(a.motion,i),.00025*key)
 if(part===1)x.y-=.003*p.z*(1-f.x)
 const fit=uniform.fit.value
 return x.set(-x.z*fit.x,x.y*fit.x+fit.y,x.x*fit.x)
}
// Minimum signed distance from the lower face to the outer surface
// of the raised can or flask. Radii vary along the rolled metal lip.
function clearance(m,d,b,u){
 const shell=b.top?[[100,29],[105,28.6],[112,25],[116,21],[120,22],[141,22],[146,20]]:
  [[93,26.2],[98,25.8],[101,22],[104,23.7],[105,22.6]]
 const inv=d.utensil.matrix.clone().invert(),P=m.attributes.position
 let closest=Infinity
 for(let i=0;i<P.count;i++){
  if(P.getX(i)<6100||P.getY(i)>1100||Math.abs(P.getZ(i))>4100)continue
  const q=point(m,i,u).applyMatrix4(inv).add(b.lip).multiplyScalar(1000)
  let r=shell[0][1]
  for(let j=1;j<shell.length;j++){
   const [y0,r0]=shell[j-1],[y1,r1]=shell[j]
   if(q.y>=y0)r=r0+(r1-r0)*Math.min(1,(q.y-y0)/(y1-y0))
  }
  closest=Math.min(closest,Math.max(Math.hypot(q.x,q.z)-r,q.y-shell.at(-1)[0]))
 }
 return closest
}
for(const id of ids){
 const kit=await pack('cab/'+id)
 const sh=sharedUniforms()
 sh.uNight={value:0}
 const c=new Cabin(sh,cabin,{})
 c.dress({pk:kit,h:kit.h,id,face:{id}})
 const m=loadHead(id),u=d.head.material.uniforms
 const eyes=[[],[]],a=m.attributes
 for(let i=0;i<a.paint.count;i++){
  if(a.paint.getW(i)===1)eyes[+(a.position.getZ(i)>0)].push(i)
 }
 assert.ok(eyes.every(e=>e.length>40))
 const root=m.userData.lip,project=v=>v.applyMatrix4(d.head.matrixWorld).project(d.cam)
 const car={sp:{id},ax:0,ay:0,spd:31,beta:0,brk:0,response:{}}
 const opts={habit:id,car,steer:0,reach:0,a:0,b:0,dt,ax:0,ay:0,actExit:0,driveTime:1}
 let near=1,far=0,lipMin=1,lipMax=0,lipX=0
 function draw(tags,name,measure=true){
  const o={...opts,posture:car.posture,...tags}
  c.pose(o)
  d.draw(r,c,o)
  assert.equal(d.active,id)
  if(!measure)return
  const p=project(root.clone())
  lipMin=Math.min(lipMin,.5-.5*p.y)
  lipMax=Math.max(lipMax,.5-.5*p.y)
  lipX=Math.max(lipX,Math.abs(p.x))
  for(const group of eyes){
   const eye=new Vector3()
   for(const i of group)eye.add(point(m,i,u))
   eye.multiplyScalar(1/group.length)
   const v=project(eye)
   const y=.5-.5*v.y
   near=Math.min(y,near)
   far=Math.max(y,far)
   assert.ok(v.x>-.98&&v.x<.98,id+' eye beyond portrait '+name)
  }
 }
 draw({resetHands:true},'normal')
 let left=1,right=-1
 for(let i=0;i<a.position.count;i++){
  const v=project(point(m,i,u))
  if(Math.abs(v.y-.5)>.2)continue
  left=Math.min(v.x,left)
  right=Math.max(v.x,right)
 }
 const width=portraitSpan*(Math.min(1,right)-Math.max(-1,left))*.5
 assert.ok(width>.42&&width<.55,id+' face width')
 const sip=(actTime,actExit=0)=>draw({activity:'drink',actTime,actExit,resetHands:true},'sip')
 for(const t of [.12,.51,.72,1.01,1.14,1.18,1.19,1.22,1.28,1.35,1.45,1.51,1.54,1.75,2.06,2.33,2.6,1.25]){
  sip(t)
  const b=c.beverage
  assert.equal(!!d.utensil?.visible,!!(c.drinkPose&&c.toLips>0))
  if(!d.utensil?.visible)continue
  assert.ok(b.mesh.visible)
  assert.equal(d.tool.visible,!!b.top)
  assert.equal(d.cup.visible,b.mesh.geometry.index.count>0)
  assert.equal(d.cup.geometry,b.mesh.geometry)
  assert.equal(d.cup.material.uniforms.atlas.value,c.kit.face)
  if(b.top){
   assert.equal(d.tool.geometry,b.top.geometry)
   assert.ok(b.lip.clone().add(d.tool.position).length()<.000001)
  }
  const local=b.lip.clone().add(b.base).add(d.cup.position)
  assert.ok(local.length()<.000001)
  if(!b.straw&&c.toLips>.95){
   const mm=clearance(m,d,b,u)
   assert.ok(mm>-.75&&(c.toLips<.999||mm<2),id+' drink clearance '+mm+' at '+t)
  }
  if(c.toLips>.999){
   const tip=d.utensil.position
   // A straw tip touches the lip directly. The open vessels meet
   // it at the edge, with the centre of the opening farther forward.
   assert.ok(tip.distanceTo(root)<(b.straw?.004:b.top?.021:.015))
   assert.ok(project(tip.clone()).y>-.97,id+' lost drink')
  }
 }
 sip(1.25,.75)
 assert.ok(!d.utensil.visible&&!d.item.visible)
 if(id==='rusa'){
  // A reach following a shift starts from the returning hand. Dropping
  // its early frames would teleport from the knob to the side of the cup.
  for(let i=0;i<14;i++)draw({reach:1,resetHands:i===0},'shift',false)
  assert.ok(c.reach>.9)
  let previous=c.p.handR.matrix.clone()
  for(let i=1;i<=55;i++){
   draw({road:-1.27*i*dt},'cup',false)
   assert.ok(c.cupRaised)
   const xyz=m=>new Vector3().setFromMatrixPosition(m)
   const step=xyz(previous).distanceTo(xyz(c.p.handR.matrix))
   assert.ok(step<.065,'cup jumps '+step)
   previous.copy(c.p.handR.matrix)
  }
  assert.ok(c.cupLift>.99)
  draw({resetHands:true},'reset',false)
  assert.ok(!c.cupRaised)
 }
 if(id==='shihu'){
  draw({activity:'meal',actTime:1.24,resetHands:true},'spoon')
  assert.ok(d.tool.visible&&d.rice.visible&&!d.cup.visible)
  assert.equal(d.tool.geometry,c.snacks.spoon.geometry)
 }
 if(id==='kitsune'||id==='okami'){
  const o=id==='okami'?{gesture:2.2,road:2.2}:{activity:'pop',actTime:2.4}
  draw({...o,resetHands:true},'stick')
  assert.ok(d.item.visible)
  assert.ok(d.item.position.distanceTo(root)<.012)
 }
 if(id==='okami'){
  const yaw=[]
  for(const sign of [-1,1]){
   Object.assign(car,{wheelA:sign*.66,spd:0})
   for(let i=0;i<64;i++){
    seatMotion(car,4+i*dt,dt)
    draw({driveTime:4+i*dt,steer:sign*5.8,gesture:2.2,road:2.2},'smoke',false)
    assert.ok(d.item.visible&&d.item.position.distanceTo(root)<.012)
   }
   yaw.push(d.item.rotation.y)
  }
  assert.ok(yaw[0]-yaw[1]>.075,'reflection stem did not follow the lean')
  delete car.wheelA
  car.spd=31
 }
 draw({resetHands:true},'reset')
 assert.ok(!d.utensil.visible&&!d.item.visible)
 for(let i=0;i<600;i++){
  const t=i*dt,w=Math.sin(3*t),lock=3.58*w
  Object.assign(car,{ax:5.5*Math.sin(2*t)-4,ay:10*w,brk:Math.max(0,Math.cos(4*t)),
   rol:-.045*w,pit:.03*Math.sin(t),beta:.32*Math.sin(1.6*t),steerA:.42*w})
  car.response.passBehind=Math.max(0,Math.sin(1.4*t))
  car.response.passAhead=Math.max(0,-Math.sin(1.4*t))
  seatMotion(car,t,dt,0,undefined,lock)
  draw({steer:lock,driveTime:t,ax:car.ax,ay:car.ay},'lock '+i,i%3===0)
 }
 assert.ok(near>.11&&far<.40,id+' eye height')
 assert.ok(lipMin>.57&&lipMax<1.025&&lipX<.50,id+' mouth framing')
 console.log(id,'width',width.toFixed(3),'eye height',near.toFixed(3),far.toFixed(3))
}
