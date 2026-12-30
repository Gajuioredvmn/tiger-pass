// A switch from a GPU path to a step around the driver must be
// reversible. Exercise the city data as well as opposing lines, a
// crowded square, and somebody already standing at the driver's door.
import assert from 'node:assert/strict'
import {Quaternion} from '../lib/three.module.min.js'
import {OnFoot} from '../js/onfoot.js'
import {doorOccupied} from '../js/foot-traffic.js'
import {roomFor,stepSize,laneSteps,habitOf} from '../js/street-motion.js'
import {sidestep,contact,respond} from '../js/pedestrian-step.js'
import {buildFolk} from '../js/folk.js'
import {arrangeStreet} from '../js/street-space.js'
import {lanePosition} from '../js/street-people.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Feet} from '../js/feet.js'
import {ids,packed,streetView,joint} from './foot-scene.js'

const dt=1/30
const gap=(b,p)=>Math.hypot(b.x-p.x,b.z-p.z)-p.room
const close=(a,b,t=.002)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const clothes=['uncle','auntie','child','fishwife','clerk','girl']
const scale=name=>name==='child'?.69:1
// The turn decelerates over the last step. A collision test, the
// path on the GPU and the heel in contact all use this same speed.
for(const [extent,v] of [[.31,.93],[1.2,1.17],[6.02,1.36]]){
 const count=laneSteps("girl",1,v,extent)
 assert.ok(count%2===1)
 const pose={},dt=.00002,period=extent*4/v
 let prev
 const steps=2*Math.ceil(30*period)
 for(let j=-steps;j<=steps;j++){
  const f=j/steps
  const centre=lanePosition(extent,count,f,pose)
  const d=(lanePosition(extent,count,f+dt/period)-lanePosition(extent,count,f-dt/period))/(2*dt)
  assert.ok(Math.abs(centre)<=extent)
  close(Math.abs(d),pose.k*v,.0001)
  if(prev!=null)assert.ok(Math.abs(prev-pose.yaw)<.18)
  if((j*2)%steps===0){close(pose.k,0);close(pose.yaw,Math.PI*.5)}
  prev=pose.yaw
 }
}
// A bench, two diners face to face, a duplicate chair and a stall.
// Ordinary seating stays occupied even where a circle test would fail.
{
 const spots=[[0,0,0],[.56,0,0],[0,1.04,Math.PI],[.32,.09,0],[2,0,0],[2,.39,Math.PI]]
 const base=new Float32Array(spots.length*8),off=new Uint8Array(spots.length)
 const da=new Uint8Array(spots.length*16)
 spots.forEach(([x,z,a],i)=>base.set([x,0,z,a,0,0,0,1],i*8))
 da[16*5+3]=1<<3
 arrangeStreet({groups:[{a:0,m:5,kind:4},{a:5,m:1,kind:2}],base,off,da})
 assert.deepEqual([...off],[0,0,0,2,2,0])
}
// Both late and early answers to a passing nod; preserve sign even
// after the shader's 32-bit upload. Neither ankle can jump on landing.
for(const k of [.69,1,1.1]){
 const p={x:0,z:0,shownX:0,shownZ:0,key:19,facing:0,scale:k}
 const ground={y:(x,z)=>.067*x+.013*z}
 let last,prev,contacts=0,ack=0
 for(let i=0;i<216;i++){
  p.shownX=p.x;p.shownZ=p.z
  p.x=k*.265*(1-Math.cos(Math.min(i,135)*Math.PI/67.5))
  p.look=Math.sin(i*.08)
  respond(p,1,.2,.9,1/60)
  if(p.nod>.01)ack++
  const packed=Math.fround(contact(p))*640
  assert.ok(packed>0&&packed<64)
  close((Math.floor(packed)-2)/56,p.nod,.01)
  close((packed%1-.5)/.48,p.look,.00005)
  const moving=sidestep(p,1/60,ground)
  const feet=[0,1].map(j=>{
   if(!moving)return [0,0,0]
   const a=-(j?p.ankleR:p.ankleL)
   assert.equal(Math.fround(a),a)
   return [(a%256-128)*.002,((a>>>8)%256-128)*.002,((a>>>16)-96)*.001]
  })
  if(last!=null)for(const j of [0,1]){
   const first=feet[j],old=prev[j]
   assert.ok(Math.hypot(first[0]-old[0]+(p.x-last)/k,first[1]-old[1],first[2]-old[2])<.055)
  }
  assert.ok(feet[0][0]-.094<feet[1][0]+.094)
  if(moving)contacts++
  prev=feet;last=p.x
 }
 assert.ok(contacts>65&&!p.feet&&ack>5&&ack<50)
}

const rows=(n,m,fn)=>Array.from({length:n*m},(_,j)=>fn(j%n,Math.floor(j/n)))
const wall=(x,z)=>({x,z,fixed:true})
const realWalkers=await packed('data/crowd.png')
const routes=await Promise.all([['tp',[2162.37,1021.3],4303.3,-3.67,-1,Math.PI],
 ['nfa',357,926.2,-3.67,.36,.55205]].map(async ([key,ref,s,dx,dz,angle])=>{
 const K=TRACKS[key],t=trackFromPack(await packed(K.dir+'world.png'))
 const ground=await packed(K.dir+'ground.png')
 t.dress(K,false);lie(t,new Ground(ground))
 t.land.feet=new Feet(ground,t.land)
 return {key,t,ref,s,dx,dz,angle,data:await packed(K.dir+'folk.png')}
}))
for(const id of ids){
 const {actor,view,car,cv,sh}=await streetView(id)
 const list=[]
 let time=0,nudges=0,nods=0
 const street={visit(x,y,z,take,keep,radius=5.5){
  for(let i=0;i<list.length;i++){
   const {x:X,z:Z,v=0,fixed=false,chair=false,name='uncle'}=list[i]
   const a=X-v*time,k=scale(name),length=stepSize(name,k,v)
   if((a-x)**2+(Z-z)**2>radius*radius&&!keep?.(i))continue
   take(i,a,0,Z,chair?-.52*(1+i%4):-Math.PI/2,+!!v,v*time/length*Math.PI,
    chair?.59:roomFor(name,k),fixed,v,!v,length,k,chair)
  }
 },paint(){},restore(){}}
 const folk={street}
 const traffic={L:[],walk:{G:[{P:[],far:12}]},err:{P:[]}}
 const atDoor={x:-.22,y:0,z:-1.54,k_:1,c:0,spd:1,id:'lady',yaw:0}
 for(const slots of [traffic.walk.G[0].P,traffic.err.P]){
  slots.push(atDoor)
  assert.ok(doorOccupied(car,street,traffic))
  const p=new OnFoot(view,actor,()=>{},{car,folk,traffic:()=>traffic,stand:[-1.4,-2.8,0]})
  p.move(.81,0);p.step(dt);p.people.present()
  assert.ok(p.people.people.has(atDoor))
  assert.ok(gap(p.body,p.people.people.get(atDoor))>=0)
  p.dispose();slots.pop()
 }
 assert.equal(doorOccupied(car,street,traffic),false)
 list.push(wall(atDoor.x,atDoor.z))
 assert.ok(doorOccupied(car,street,null))
 let events=[]
 const approach=new OnFoot(view,actor,e=>events.push(e),{car,folk,stand:[-1.22,-2.28,0]})
 approach.use()
 for(let i=0;i<240&&approach.auto;i++){
  approach.step(dt);approach.people.present()
  assert.ok(!approach.enter)
 }
 assert.ok(events.includes('occupied')&&!approach.auto,id+' free the controls')
 list.length=0;approach.use()
 for(let i=0;i<270&&!approach.enter;i++){
  approach.step(dt);approach.people.present()
 }
 assert.ok(approach.enter,id+' approach after the person moves')
 approach.dispose()

 // A running start from an empty street. Test head-on traffic and a
 // stick release four metres before a shopper, beyond the usual
 // neighbourhood for steering. A collision clamp alone comes too late.
 for(const stop of [false,true]){
  time=0
  list.push({x:13.6,z:-6.5,v:stop?0:1.31})
  const runner=new OnFoot(view,actor,()=>{},{car,folk,stand:[-8.7,-6.5,0]})
  let peak=0,closeSpeed=0,closest=10,released=false
  for(let i=0;i<(stop?6:7.5)*30;i++){
   if(stop&&13.6-runner.body.x<4.1)released=true
   if(released)runner.move(0,0)
   else runner.move(1,0,1,1,1)
   runner.step(1/30);time+=1/30
   runner.people.present();runner.draw({},1/30)
   peak=Math.max(peak,runner.body.spd)
   for(const p of runner.people.near){
    const d=gap(runner.body,p)
    closest=Math.min(closest,d)
    if(d<.69)closeSpeed=Math.max(closeSpeed,runner.body.spd)
   }
  }
  assert.ok(peak>.97*runner.gait.sprint&&closest>0,id+' sprint approach '+closest)
  assert.ok(closeSpeed<2.67,id+' yield before contact '+closeSpeed)
  if(stop)assert.ok(released&&runner.body.spd<.01&&runner.body.x<13.1,id+' stop before shopper')
  else{
   const walker=list[0].x-list[0].v*time
   assert.ok(runner.body.x>walker+5.5&&runner.body.spd>runner.gait.speed,id+' pass and regain speed')
  }
  runner.dispose();list.length=0
 }

 for(const scenario of ['square','oncoming','turn','aisle','family']){
  time=0;list.length=0
  if(scenario==='square'||scenario==='turn')list.push(...rows(9,6,(i,j)=>({
   x:i*.84,z:-6.5+(j-2.5)*.84,name:clothes[j]
  })))
  if(scenario==='oncoming')list.push(...rows(8,2,(i,j)=>({
   x:i*1.29,z:-6.5+(j?1:-1)*.94,v:1.34,name:j?'auntie':'clerk'
  })))
  if(scenario==='aisle'){
   list.push(...rows(7,2,(i,j)=>({...wall(i*1.35,-6.5+(j?1:-1)*1.25),chair:true})))
   list.push(...rows(6,1,i=>({x:i*1.373,z:-6.496,v:1.303,name:'boy'})))
  }
  if(scenario==='family'){
   list.push({x:.21,z:-6.136,name:'auntie'},{x:-.21,z:-6.864,name:'child'})
   street.family=[1,0]
  }
  const w=new OnFoot(view,actor,()=>{},{car,folk,stand:[-3.73,-6.5,0]})
  const step=scenario==='turn'||scenario==='aisle'?1/20:dt
  const arms=[],before=new Map()
  let tight=0,closest=5,beside=0
  for(let i=0;i<8.6/step;i++){
   // A sleeve turning in world space can flip half a turn even when
   // shoulder, elbow and wrist positions are all perfectly smooth.
   const a=scenario!=='turn'?0:time<2?0:time<3.13?.64:time<4.28?-1.67:time<5.24?Math.PI:time<6.15?-1:0
   w.move(Math.cos(a),Math.sin(a),1)
   w.step(step);time+=step;w.people.present();w.draw({},step)
   for(const j of [8,9,10,14,15,16]){
    const q=new Quaternion().setFromRotationMatrix(w.figure.m[j])
    if(arms[j])assert.ok(q.angleTo(arms[j])<step*13,id+' sleeve twist '+j)
    arms[j]=q
   }
   tight=Math.max(tight,w.people.tight)
   if(scenario==='family'&&w.people.near.length===2){
    const [a,b]=w.people.near
    close(a.x-b.x,.42)
    close(a.z-b.z,.728)
    if(Math.abs(a.dz)>.12)beside++
   }
   for(const p of w.people.close){
    const d=gap(w.body,p)
    assert.ok(d>=-.002,id+' '+scenario+' body '+d)
    closest=Math.min(closest,d)
    if(Math.hypot(p.dx,p.dz)>.12)nudges++
    if(p.nod>.01)nods++
    if(p.fixed)assert.equal(Math.hypot(p.dx,p.dz),0)
    const last=before.get(p.key)
    if(scenario==='aisle'&&last&&last.i===i-1){
     assert.ok(Math.hypot(p.x-last.x,p.z-last.z)<2.84*step,id+' pedestrian jump')
    }
    before.set(p.key,{x:p.x,z:p.z,i})
    if(d>.25)continue
    for(const j of [4,7,9,10,13,15,16]){
     const h=joint(w,j)
     assert.ok(Math.hypot(h.x-p.x,h.z-p.z)>p.radius-.002,id+' joint '+j)
    }
   }
  }
  assert.ok(tight>.25&&closest<.6,id+' encounter '+scenario)
  if(scenario==='family')assert.ok(beside>5)
  if(scenario==='square'||scenario==='family')assert.ok(w.body.x>4,id+' unable to pass '+w.body.x)
  w.dispose()
 }
 assert.ok(nudges>50&&nods>4,id+' did not yield')
 const gaps=[]
 for(const {key,t,s,ref:who,dx,dz,angle:turn,data} of routes){
  const o=t.pos(s,0),psi=t.th_(s)
  const player={...car,x:o.x,y:o.y+.5,z:o.z,psi,vx:0,vz:0,spd:0,r:0}
  view.track=t
  cv.pose({x:o.x,y:player.y,z:o.z,psi,th:psi,s,d:0,hcg:.5,gx:0,gy:1,gz:0,
   pit:0,rol:0,w:[0,1,2,3].map(()=>({sp:0,st:0,z:0,rot:0,y:0})),st:0,steerIn:0},0)
  cv.g.updateMatrixWorld(true)
  const f=buildFolk(data,sh,{U:sh,mat:{fragmentShader:''}},realWalkers)
  f.tidy(t);f.hour('day')
  const {pa,base,partner,family,da}=f.street
  // A town that is still being built: the person is named by where he
  // stands, and the way there is counted from where he looks.
  let ref=who,angle=turn
  if(Array.isArray(who)){
   let near=9
   for(const {kind,a,m} of f.street.groups)if(kind<4)for(let j=a;j<a+m;j++){
    const d=Math.hypot(base[8*j]-who[0],base[8*j+2]-who[1])
    if(f.street.off[j]!==2&&!base[8*j+4]&&d<near){near=d;ref=j}
   }
   angle=turn-base[8*ref+3]
  }
  const relatives=family.filter(j=>j>=0)
  assert.ok(relatives.length>=10)
  for(const i of relatives){
   const j=family[i]
   assert.equal(family[j],i)
   assert.equal(partner[i],j)
   assert.equal(da[16*i+7],da[16*i+3]>>3===6?3:4)
   assert.equal(f.take(i),null)
  }
  const empty=[]
  let seated=0
  for(const {a,m,kind} of f.street.groups)if(kind===4||kind===5){
   for(let j=a;j<a+m;j++){
    seated++
    if(f.street.off[j]===2){
     empty.push(j)
     assert.equal(partner[j],-1)
    }
   }
  }
  // The harbour's new seating plan fits every diner, and since V146
  // so does Taipei. Two diners are put on one stool here, so that the
  // rejection path is still walked.
  assert.ok(seated>=900&&empty.length<seated*.02)
  if(key==='nfa')assert.equal(empty.length,0)
  else if(!empty.length){
   const g=buildFolk(data,sh,{U:sh,mat:{fragmentShader:''}},realWalkers)
   const {a}=g.street.groups.find(q=>q.kind===4&&q.m>1),b=g.street.base
   const was=b.slice(8*a+8,8*a+16)
   b.copyWithin(8*a+8,8*a,8*a+8)
   g.tidy(t)
   assert.ok([a,a+1].some(j=>g.street.off[j]===2))
   b.set(was,8*a+8)
  }
  const links=partner.filter(j=>j>=0)
  assert.ok(links.length>40)
  for(const i of links)assert.equal(partner[partner[i]],i)
  for(const a of f.C.A.slice(0,21))assert.ok(habitOf(a.n)[4])
  // On the outer line a partition used to stop the driver until a
  // passer-by caught up. Require progress there, and test an actual
  // close pass on a direct line to the same vendor at the same time.
  const start=sh.uTime.value
  for(const offset of key==='tp'?[dz,0]:[dz]){
   const arcade=key==='tp'&&offset===dz
   sh.uTime.value=start
   const x=base[8*ref]+dx*Math.cos(angle)-offset*Math.sin(angle)
   const z=base[8*ref+2]+dx*Math.sin(angle)+offset*Math.cos(angle)
   const w=new OnFoot(view,actor,()=>{},{car:player,folk:f})
   assert.equal(w.land,t.land.feet)
   const pos=w.local(x,z,{})
   assert.ok(w.stood([pos.x,pos.z,w.psi-angle]))
   let painted=0,small=9
   for(let i=0;i<255;i++){
    w.move(i>222?0:.84,0,0);w.step(dt);sh.uTime.value+=dt
    w.people.present()
    for(const p of w.people.near){
     small=Math.min(small,gap(w.body,p))
     if(!p.active)continue
     painted++
     const j=p.key*8
     if(p.counter){
      // The vendor reaches over the counter. The centre of the
      // contact disc moves toward the hands, the boots stay put.
      close(pa[j],base[j]);close(pa[j+2],base[j+2])
      close(p.x-pa[j],.151*p.scale*Math.sin(p.yaw))
      close(p.z-pa[j+2],.151*p.scale*Math.cos(p.yaw))
     }else{
      close(pa[j],p.x);close(pa[j+2],p.z)
     }
     assert.ok(pa[j+4]>0&&pa[j+4]<=.1)
    }
   }
   assert.ok(painted>50&&small>=-.002,id+' street '+key+' '+small)
   if(arcade){
    const along=(w.body.x-x)*Math.cos(angle)+(w.body.z-z)*Math.sin(angle)
    assert.ok(along>5.1&&small>.36,id+' blocked at partition '+along+' m, gap '+small)
   }else assert.ok(small<(key==='tp'?.15:.4),id+' missing encounter '+key+' '+small)
   gaps.push(small.toFixed(3))
   w.dispose()
   for(const {a,m} of f.street.groups)
    assert.deepEqual(pa.slice(a*8,(a+m)*8),base.slice(a*8,(a+m)*8),'restore GPU paths')
  }
  const i=links.find(j=>family[j]<0),other=partner[i]
  assert.ok(f.take(i))
  assert.equal(partner[other],-1)
  f.hour('night');f.hour('day')
  for(const j of empty)assert.equal(f.street.off[j],2)
  assert.ok(f.street.off[i]&&f.street.partner[i]===-1)
  f.dispose()
 }
 console.log(id,'closest free space (m)',...gaps)
}
