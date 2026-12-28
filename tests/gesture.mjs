import {LIGHT_EXHALE} from '../js/smoke.js'
import {Recorder,Player} from '../js/replay.js'
import {cupSeat,topRoll} from '../js/betel.js'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Game,roadHands} from '../js/game.js'
import {Cabin,DRAW,decodeGrips,roadsideDriver} from '../js/cabin.js'
import {Vector3,Group} from '../lib/three.module.min.js'
const bytes=await readFile(new URL('../data/cabin.png',import.meta.url))
decodeGrips(await readFile(new URL("../data/grips77.bin",import.meta.url)).then(b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))
const pk=parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
const pos=m=>new Vector3().setFromMatrixPosition(m.matrix)
const smooth=(a,b,x)=>{
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
function checkLighter(mesh){
 const {position,joint}=mesh.geometry.attributes
 const press=mesh.material.uniforms.press.value
 const gaps=Array(6).fill(Infinity)
 for(let j=0;j<position.count;j++){
  const id=joint.getZ(j)
  if(!id)continue
  const {x,y,z}=new Vector3().fromBufferAttribute(position,j).multiplyScalar(1000)
  if(id!==5){
   if(y< -16&&y> -78)gaps[id]=Math.min(gaps[id],(Math.hypot(x/13.2,z/8.1)-1)*8.1)
   continue
  }
  // Follow the rolling thumb pad in the striker's frame, in mm.
  const along=joint.getX(j),w=smooth(.24,.75,along),arc=Math.sin(Math.PI*press)
  const angle=.23*smooth(.51,.76,along)*press,c=Math.cos(angle),s=Math.sin(angle)
  const dx=c*(x-20)-s*(y-8)+14+8*w*press
  const dy=s*(x-20)+c*(y-8)+10+w*(-4.4*press+1.36*arc)
  gaps[id]=Math.min(gaps[id],Math.max(Math.hypot(dx,dy)-5,Math.abs(z+w*arc)-8.5))
 }
 for(const d of gaps.slice(1,5))assert.ok(Math.abs(d)<.45,'lighter case contact '+d)
 assert.ok(Math.abs(gaps[5])<.85,'thumb on striker '+gaps[5])
}
for(const id of ['okami','rusa'])for(const fps of [30,60,120]){
 const cabin=new Cabin({},pk,{})
 const c={sp:{id},s:10,spd:0,gear:1,brk:0,beta:0,steerA:0,ax:0,ay:0}
 const g={state:'grid',race:{},lev:[{request:{to:3},h:1}],src:[c],stT:0}
 const dt=1/fps
 let across=false,closed=false,carried=false,prevNut
 let burning=0,pinched=0,lip=null,struck=false,guard=false,puffed=false,retaken=false
 for(let i=0;i<3.55*fps;i++){
  g.stT=i*dt
  if(id==="okami")c.exhaleTime=Math.max(0,g.stT-LIGHT_EXHALE)
  Game.prototype.shiftLever.call(g,0,c,dt)
  cabin.pose({...Game.prototype.cabI.call(g,c,0),dt})
  const props=cabin.props
  assert.equal(cabin.reach,0)
  if(!props)continue
  for(const side of ["L","R"])assert.equal(cabin.p["sl"+side].material.uniforms.hiddenHand.value,cabin.p["hand"+side].material.uniforms.hiddenHand.value)
  for(const m of Object.values(props))if(m.visible)assert.ok(m.matrix.elements.every(Number.isFinite))
  const closing=id==='rusa'?g.stT>1.8&&g.stT<2.15:g.stT>2.21&&g.stT<2.4
  if(closing){
   const hand=id==='rusa'?props.leaf:props.smoker
   assert.ok(hand.visible)
   const {digits,opposition}=hand.material.uniforms
   const {x,y,z,w}=digits.value
   assert.ok(0<w&&w<z&&z<y&&y<x&&x<opposition.value&&opposition.value<1)
  }
  if(props.nut.visible){
   assert.equal(id,'rusa')
   assert.equal(cabin.p.handR.material.uniforms.hiddenHand.value,0)
   assert.equal(cabin.p.handR.material.uniforms.releaseGrip.value,0)
   if(prevNut)assert.ok(pos(props.nut).distanceTo(prevNut)<2.6/fps,'nut jumped')
   prevNut=pos(props.nut)
   if(g.stT<.66){
    assert.ok(pos(props.nut).distanceTo(topRoll)<1e-6,'nut left box before pinch')
    if(g.stT>.23){
     const pad=new Vector3(-.009,-.00058,.00256).applyMatrix4(props.leaf.matrix)
     if(pad.x<0)across=true
     if(g.stT>.57){
      assert.ok(across&&pad.distanceTo(topRoll)<.001)
      closed=true
     }
    }
    continue
   }
   assert.ok(closed&&props.leaf.visible)
   if(g.stT>1.14&&g.stT<1.18){
    assert.ok(pos(props.nut).x<0&&pos(props.nut).y>-.06)
    carried=true
   }
   const local=pos(props.nut).applyMatrix4(props.leaf.matrix.clone().invert())
   assert.ok(Math.abs(props.nut.matrix.getMaxScaleOnAxis()-1)<1e-6)
   if(g.stT>=1.16)assert.ok(props.leaf.matrix.elements[10]>.89,'never present the back of the hand')
   if(g.stT<1.17)assert.ok(local.distanceTo(new Vector3(-.009,-.00058,.00256))<.001)
   if(g.stT>1.42)assert.ok(local.distanceTo(new Vector3(-.063,-.024,.02614))<.001)
   const {position,spread,joint}=props.leaf.geometry.attributes
   // Left palm facing the driver, thumb uppermost. In the open pose the
   // thumb tip ends near the index base, well short of the index tip.
   if(!pinched){
    const point=(id,at)=>{
     const sum=new Vector3(),p=new Vector3(),d=new Vector3()
     let count=0
     for(let j=0;j<position.count;j++){
      if(joint.getZ(j)!==id||Math.abs(joint.getX(j)-at)>.07)continue
      sum.add(p.fromBufferAttribute(position,j)).add(d.fromBufferAttribute(spread,j))
      count++
     }
     assert.ok(count>0)
     return sum.divideScalar(count)
    }
    const thumb=point(5,1),root=point(1,.125)
    assert.ok(Math.abs(thumb.x-root.x)<.012&&thumb.y-root.y>.03)
    assert.ok(point(1,1).x-thumb.x>.055&&point(4,1).y<root.y)
   }
   const weight=props.leaf.material.uniforms.press.value
   const relative=props.nut.matrix.clone().invert().multiply(props.leaf.matrix)
   const v=new Vector3(),delta=new Vector3()
   const sections=[.375,.625,1.065].map(u=>({u,sum:new Vector3(),n:0}))
   const pads=[Infinity,Infinity]
   let gap=Infinity
   for(let j=0;j<position.count;j++){
    const id=joint.getZ(j)
    const tip=id===5?props.leaf.material.uniforms.opposition.value:props.leaf.material.uniforms.digits.value.getComponent(Math.max(0,id-1))
    const f=Math.max(0,Math.min(1,(joint.getX(j)-.13)/.30))
    const flexion=weight+(tip-weight)*f*f*(3-2*f)
    v.fromBufferAttribute(position,j).addScaledVector(delta.fromBufferAttribute(spread,j),flexion)
    if(id===1){
     const along=joint.getX(j),arc=4*flexion*(1-flexion)
     v.addScaledVector(new Vector3(.001,-.00021,-.00001),arc*smooth(.125,.375,along))
     v.addScaledVector(new Vector3(.00031,.00003,.00037),arc*smooth(.625,.93,along))
     for(const section of sections)if(Math.abs(along-section.u)<.055){
      section.sum.add(v)
      section.n++
     }
    }
    // Keep the web below the index contour throughout the release.
    // In a pinch leave daylight between the thumb and index pads.
    if(id!==5&&v.x>-.054&&v.x<-.043)
     assert.ok(v.y<.010+.003*weight,'raised ridge in thumb web')
    if(weight===0&&v.x>-.035&&v.x<-.025)
     assert.ok(v.y<.005||v.y>.010,'filled-in pinch')
    v.applyMatrix4(relative)
    const d=Math.hypot(v.x/.013,v.y/.011,v.z/.018)
    gap=Math.min(gap,(d-1)*13)
    if(id===1||id===5){
     const k=id===1?0:1
     pads[k]=Math.min(pads[k],(d-1)*13)
    }
   }
   // Measure the bent index along the joints, never a foreshortened
   // straight line from knuckle to tip. Check both pads independently.
   // Use the MCP pivot from indexPose. The newly exposed web biases
   // a centroid taken from the partial surface around the knuckle.
   const mcp=new Vector3(-.042,-.006,-.006).lerp(new Vector3(-.043,.001,-.005),weight)
   const points=[mcp,...sections.map(({sum,n})=>sum.divideScalar(n))]
   const length=points.slice(1).reduce((d,p,i)=>d+p.distanceTo(points[i])*1000,0)
   assert.ok(length>71&&length<75,'index length '+length+' mm')
   if(g.stT<=1.17)for(const d of pads)assert.ok(Math.abs(d)<.5,'pinch contact '+d)
   assert.ok(gap>-.85&&gap<.6,'finger or palm contact '+g.stT+' '+gap+' mm')
   pinched++
  }
  if(props.stick.visible){
   const filter=new Vector3(-.024,0,0).applyMatrix4(props.stick.matrix)
   const distance=pos(props.stick).distanceTo(pos(props.smoker))
   if(props.smoker.visible)assert.ok(props.smoker.matrix.elements[10]>.56)
   else assert.equal(cabin.p.handL.material.uniforms.hiddenHand.value,0)
   if(g.stT>.63&&g.stT<.95&&fps===30){
    const {position,joint}=props.smoker.geometry.attributes
    const rel=props.stick.matrix.clone().invert().multiply(props.smoker.matrix)
    const p=new Vector3(),nearest=[Infinity,Infinity,Infinity]
    for(let j=0;j<position.count;j++){
     const finger=joint.getZ(j)
     if(finger!==1&&finger!==2)continue
     p.fromBufferAttribute(position,j).applyMatrix4(rel)
     if(p.x>-.024&&p.x<.068)nearest[finger]=Math.min(nearest[finger],Math.hypot(p.y,p.z))
    }
    for(const d of nearest.slice(1))assert.ok(d>.0035&&d<.0048,'index and middle finger contact')
   }
   if(g.stT>.96&&g.stT<2.64){
    lip??=filter.clone()
    assert.ok(filter.distanceTo(lip)<1e-5,'filter must not move with shielding hand')
   }
   if(g.stT>1.3&&g.stT<1.78){
    assert.ok(distance>.075&&props.smoker.material.uniforms.press.value>.95)
    guard=true
   }
   if(props.breath.visible){
    assert.ok(retaken&&g.stT>=LIGHT_EXHALE)
    assert.ok(filter.distanceTo(lip)>.3)
    puffed=true
   }
   if(g.stT>=2.63){
    const hand=cabin.p.handL
    assert.ok(!props.smoker.visible&&hand.material.uniforms.pinch.value===1)
    const pads=new Vector3(.029,.016,-.030).applyMatrix4(hand.matrix)
    const paper=new Vector3(-.012,0,0).applyMatrix4(props.stick.matrix)
    assert.ok(paper.distanceTo(pads)<1e-6,'lost the filter on the way back to the rim')
    retaken=true
   }
  }
  if(props.lighter?.visible)checkLighter(props.lighter)
  if(props.flame.visible){
   assert.equal(id,'okami')
   assert.ok(props.lighter.visible&&props.smoker.visible&&props.stick.visible)
   assert.ok(pos(props.lighter).x>pos(props.smoker).x)
   const gap=pos(props.flame).distanceTo(cabin.tip)
   if(g.stT<1.28&&gap>.05)struck=true
   if(g.stT>1.54&&g.stT<1.77)assert.ok(struck&&guard&&gap<.016)
   burning++
  }
  if(g.stT>3.3){
   assert.equal(props.stick.visible,id==="okami")
   assert.equal(props.breath.visible,id==="okami",'the first exhale should outlast the lighting gesture')
   assert.ok(!Object.values(props).some(m=>m.visible&&m!==props.stick&&m!==props.trail&&m!==props.breath))
   for(const h of [cabin.p.handL,cabin.p.handR]){
    const v=pos(h).applyMatrix4(cabin.U.rimInv.value)
    assert.ok(Math.abs(Math.hypot(v.x,v.y)-pk.h.RR)<.0001)
    assert.equal(h.material.uniforms.hiddenHand.value,0)
   }
  }
 }
 assert.ok(id==='okami'?retaken&&puffed&&burning>fps*.45:carried&&pinched>fps*.90)
 g.state='race'
 assert.equal(Game.prototype.cabI.call(g,c,0).gesture,null)
 console.log(id,fps,'fps grip, prop and return passed')
}

const cv={id:'okami',body:new Group(),parts:{driver:{visible:true}},u:{uWindow:{value:0}}}
const view={cars:[cv],sh:{}}
const car={spd:28,steerA:0,beta:0,r:0,s:20,tr:{k:[],at:()=>0}}
let tick=0
function advance(n){
 for(let j=0;j<n;j++)roadsideDriver(view,0,car,false,true,true,tick++/60,1/60,0)
}
advance(100)
const rig=cv.driverRig
assert.ok(!cv.parts.driver.visible&&rig.group.visible)
assert.ok(cv.u.uWindow.value>.99&&rig.fingers.visible&&rig.stick.visible)
assert.ok(rig.fingers.position.z<-.88&&rig.fingers.position.y<.86)
assert.ok(new Vector3(1,0,0).applyQuaternion(rig.stick.quaternion).x>.8)
assert.ok(rig.wind.value>.8)
car.tr.at=()=>.04
advance(35)
assert.ok(!rig.stick.visible&&!rig.fingers.visible&&rig.left.fist.visible)
advance(130)
assert.ok(cv.u.uWindow.value<.01&&rig.wind.value<.01)
console.log('Sill clearance, one set of hands, wind and pre-bend return passed')

// The right index is sampled from the same race-relative clock when
// playing, seeking in replay or switching to the rival.
for(const fps of [30,60,120]){
 const cab=new Cabin({},pk,{})
 const car={sp:{id:'rusa'},spd:30,s:100,brk:0,beta:0,steerA:0,ax:0,ay:0}
 const game={lev:[{h:0,a:0,b:0}],race:{time:0},rec:{start:3.6},pl:{},src:[car]}
 const sample=(t,state='race',extra={})=>{
  game.state=state
  game.race.time=t
  game.pl.t=t+game.rec.start
  cab.pose({...Game.prototype.cabI.call(game,car,0),dt:1/fps,...extra})
  assert.equal(cab.p.handL.material.uniforms.uFlex.value.z,0)
  return cab.p.handR.material.uniforms.uFlex.value.z
 }
 let taps=0,previous=0
 for(let j=0;j<fps*15;j++){
  const t=j/fps
  const lift=sample(t)
  if(lift>0&&previous===0)taps++
  assert.ok(Math.abs(sample(t,'replay')-lift)<1e-6)
  previous=lift
 }
 assert.equal(taps,3)
 assert.ok(sample(4.215,'replay')>.98)
 for(const override of [{brk:.15},{scr:1},{shT:.4},{beta:.12},{r:.5},{spd:1},{tr:{k:[],at:()=>.03}}])
  assert.equal(sample(4.215,'race',{car:{...car,...override}}),0)
 assert.equal(sample(4.215,'race',{steer:-1}),0)
 assert.equal(sample(4.215,'race',{reach:1}),0)
 console.log('Index taps and driving overrides passed at',fps,'fps')
}
// Both drivers perform a complete moving gesture, then seek straight
// into each step. The cup may never be in the holder and hand at once.
{
 const cars=['rusa','okami'].map(id=>({sp:{id},x:0,y:0,z:0,psi:0,s:0,d:0,spd:24,
  steerA:0,beta:0,r:0,brk:0,gear:4,brkT:[0,0],w:Array.from({length:4},()=>({sf:{}}))}))
 const rec=new Recorder(20),cabin=new Cabin({},pk,{})
 rec.clear()
 const g={state:'race',race:{},lev:[{h:0,a:0,b:0},{h:0,a:0,b:0}],src:cars,rv:'okami'}
 const seen={}
 for(let j=1;j<=19*240;j++){
  g.race.time=j/240
  for(const c of cars)roadHands(c,g.race.time,1/240)
  rec.step(1/240,cars)
  if(j%4)continue
  for(const i of [0,1]){
   const c=cars[i],phase=c.roadGesture
   if(!phase)continue
   cabin.pose({...Game.prototype.cabI.call(g,c,i),dt:1/60})
   const props=cabin.props
   if(!props)continue
   const at=key=>seen[key]??=rec.len-1/60
   const hidden=side=>cabin.p['hand'+side].material.uniforms.hiddenHand.value
   assert.ok(!(hidden('L')&&hidden('R')))
   if(i===1){
    assert.ok(!props.lighter?.visible&&!props.flame.visible&&!hidden('R'))
    if(props.stick.visible){
     assert.ok(props.stick.material.transparent&&props.moving.value===1)
     assert.ok(!props.smoker?.visible&&!hidden('L'))
     const u=cabin.p.handL.material.uniforms
     if(phase<DRAW.lips||phase>=DRAW.taken)assert.equal(u.pinch.value,1)
     if(phase>1.85&&phase<2.4){
      assert.equal(u.pinch.value,0)
      assert.equal(u.releaseGrip.value,0)
      assert.equal(props.draw.value,1)
      at('inhale')
     }
     assert.deepEqual(cabin.p.handR.material.uniforms.handTone.value,cabin.p.handL.material.uniforms.handTone.value)
    }
    if(props.breath.visible){
     assert.ok(phase>DRAW.taken&&props.draw.value===0)
     at('exhale')
     seen.end=rec.len
    }
   }else if(phase<0){
    assert.ok(!props.nut.visible&&!hidden('L'))
    if(phase< -1.08&&phase> -1.13){
     assert.ok(hidden('R')&&props.cup.visible)
     const [,rim,wall,juice,wad,jet]=cabin.packet.children
     for(const item of [rim,wall,juice])assert.ok(item.matrix.equals(props.cup.matrix))
     assert.ok(wad.visible&&jet.visible)
     assert.ok(pos(rim).y>-.18)
     if(!seen.spit){
      // Five pads meet the tapered cup wall, in millimetres.
      const {position,joint}=props.cup.geometry.attributes
      const gap=Array(6).fill(Infinity)
      for(let k=0;k<position.count;k++){
       const finger=joint.getZ(k)
       const d=1000*(Math.hypot(position.getX(k),position.getZ(k))-.092*position.getY(k))-29.25
       gap[finger]=Math.min(gap[finger],d)
      }
      for(const d of gap.slice(1))assert.ok(Math.abs(d)<.15,'cup grip contact '+d)
     }
     at('spit')
    }
   }else if(props.nut.visible){
    assert.ok(seen.spit&&!hidden('R')&&!props.cup.visible)
    assert.ok(pos(cabin.packet.children[1]).distanceTo(cupSeat)<1e-6)
    if(phase<.66)assert.ok(pos(props.nut).distanceTo(topRoll)<1e-6)
    if(phase>.7&&phase<1.1){
     const pinch=new Vector3(-.009,-.00058,.00256).applyMatrix4(props.leaf.matrix)
     assert.ok(pos(props.nut).distanceTo(pinch)<1e-6)
     at('bite')
    }
   }
  }
 }
 assert.ok(seen.inhale<seen.exhale&&seen.end-seen.exhale>2.5&&seen.spit<seen.bite)
 const player=new Player(rec,cars)
 for(const [key,i] of [['bite',0],['spit',0],['inhale',1],['exhale',1]]){
  player.seek(seen[key])
  const phase=player.c[i].roadGesture
  assert.ok(key==='spit'?phase< -1.08:phase>0)
  cabin.pose({...Game.prototype.cabI.call({...g,state:'replay',pl:player,rec},player.c[i],i),dt:1/60})
  if(key==='inhale')assert.ok(cabin.props.draw.value>.99&&!cabin.props.breath.visible)
  if(key==='exhale')assert.ok(cabin.props.breath.visible)
 }
 // A missed cup pass does not authorize a bite. Bends and shifts have priority.
 const c=cars[0]
 for(let j=1;j<1200;j++){
  c.brk=j>555&&j<590?.6:0
  roadHands(c,j/60,1/60)
  if(j===590)assert.ok(!c.handRoutine.ready&&!c.roadGesture)
  if(j>590&&c.roadGesture){assert.ok(c.roadGesture<0);break}
 }
 c.shT=.2
 for(let j=0;j<30;j++)roadHands(c,20+j/60,1/60)
 assert.equal(c.roadGesture,0)
 c.shT=0;c.tr={k:[],at:()=>.05}
 for(let j=0;j<300;j++)roadHands(c,21+j/60,1/60)
 assert.equal(c.roadGesture,0)
 console.log('Moving grip, cup before bite, exhale, interrupts and replay passed')
}

// A bend during the second reach leaves the cigarette at the mouth.
// There is no rewind through pickup when steering is released again.
{
 const c={sp:{id:'okami'},spd:23,brk:0,beta:0,steerA:0}
 let turn=false,wait=false,done=false
 for(let i=0;i<60*23;i++){
  if(!turn&&c.roadGesture>3.23){turn=i;c.steerA=.5}
  if(turn&&i-turn===120)c.steerA=0
  roadHands(c,i/60,1/60)
  if(turn&&i-turn>20&&i-turn<120){
   assert.equal(c.roadGesture,DRAW.wait)
   wait=true
  }
  if(wait&&c.roadGesture>5.8)done=true
 }
 assert.ok(turn&&wait&&done)
}

// A sudden turn just as the filter reaches the lips frees the left
// hand quickly. The cigarette stays at the mouth through the turn.
for(const fps of [30,60,120]){
 const c={sp:{id:'okami'},spd:23,brk:0,beta:0,steerA:0}
 const dt=1/fps
 let i=0
 while(i<14*fps&&!(c.roadGesture>=DRAW.lips))roadHands(c,i++*dt,dt)
 assert.ok(c.roadGesture>=DRAW.lips&&c.roadGesture<DRAW.held)
 c.steerA=-.65
 for(let j=0;j<Math.ceil(fps*.25);j++)roadHands(c,i++*dt,dt)
 assert.ok(c.roadGesture>=DRAW.held&&c.roadGesture<=DRAW.wait)
 for(let j=0;j<2*fps;j++)roadHands(c,i++*dt,dt)
 assert.equal(c.roadGesture,DRAW.wait)
}

// Lean across the console with the same arm lengths at the grid, at
// speed and on an interrupted reach. The right hand stays on the rim.
for(const fps of [30,60,120])for(const moving of [false,true])for(const lock of [0,-3.81,3.81]){
 const cabin=new Cabin({},pk,{})
 const car={sp:{id:'rusa'},spd:moving?24:0,beta:0}
 let reached=false
 for(let i=0;i<=Math.ceil(fps*1.2);i++){
  const now=i/fps,gesture=lock?Math.min(.65,now):now
  const exit=lock?Math.min(1,Math.max(0,(now-.65)/.24)):0
  cabin.pose({dt:1/fps,car,habit:'rusa',gesture,road:moving?gesture:0,exit,
   steer:exit?lock:0,a:0,b:0,ax:0,ay:0})
  const right=cabin.p.slR.material.uniforms,left=cabin.props?.leaf
  const weight=right.pickupBlend.value
  assert.ok(new Vector3().setFromMatrixColumn(cabin.p.slR.matrix,2).length()<=1.201)
  if(now>=1.16||exit===1)assert.equal(weight,0)
  if(!weight)continue
  assert.equal(right.hiddenHand.value,0)
  for(const mesh of left?.visible?[cabin.p.slR,left]:[cabin.p.slR]){
   const joints=mesh.material.uniforms.pickupArm.value.elements
   const [wrist,elbow,shoulder]=[0,3,6].map(j=>new Vector3().fromArray(joints,j))
   assert.ok(Math.abs(wrist.distanceTo(elbow)-.28)<1e-6,'forearm stretched')
   assert.ok(Math.abs(elbow.distanceTo(shoulder)-.32)<1e-6,'upper arm stretched')
   if(weight===1&&exit===0){
    assert.ok(shoulder.x>(mesh===left?-.13:.27),'shoulder did not follow reach')
    if(mesh===left)reached=true
   }
  }
 }
 assert.ok(reached)
}
console.log('Fixed-length reach, shoulder lean and interrupted returns passed')
