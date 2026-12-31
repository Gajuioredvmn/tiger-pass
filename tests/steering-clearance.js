// Offline WebGL2 regression. Run steeringClearance() on a local server.
// Read back the actual arm vertex shader, including the rolled wrist,
// fingertip curl, cuff and folds. Test indexed triangles on both sides
// of the wheel, not just the distance from the centre of the palm.
import {faceTree,treeOverlap,faceHit} from './mesh-contact.js'
import {feedback} from './grip.js'
import {Cabin,loadGrips} from '../js/cabin.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {seatMotion} from '../js/posture.js'
import {rack,reach,steeringAngle} from '../js/steering.js'
import {buildSpec} from '../js/cars.js'
import {MODES,DT} from '../js/race.js'
import {Vector3,PerspectiveCamera} from '../lib/three.module.min.js'

// A tight bend can fold one sleeve back into itself even though it
// clears the other arm. Isolate the elbow in the undeformed garment
// (the elbow ring is at z = .15), then test the deformed triangles.
function elbowFaces(geo,sc){
 const {position}=geo.attributes,faces=[]
 for(let i=0;i<geo.index.count;i+=3){
  for(let j=i;j<i+3;j++){
   const z=position.getZ(geo.index.array[j])*sc
   if(z>=.095&&z<=.200){faces.push(i);break}
  }
 }
 if(!faces.length)throw Error('missing elbow rings')
 return faces
}
// A fix that clears the wheel can still separate the two fingertips
// from the filter. Use the same final vertices and paper radius as
// tests/grip.js, after all the rim and spoke corrections.
function checkPinch(cab,part){
 const stick=cab.props?.stick
 const u=part.mesh.material.uniforms
 if(u.pinch.value<.999999||!stick?.visible||u.hiddenHand.value)return false
 const axis=stick.matrix.elements,spread=part.geo.attributes.aP3
 const sc=u.sc.value,v=part.out,gap=[Infinity,Infinity]
 for(let i=0;i<part.count;i++){
  const x=v[3*i]-axis[12],y=v[3*i+1]-axis[13],z=v[3*i+2]-axis[14]
  const d=x*axis[0]+y*axis[1]+z*axis[2]
  if(d<-.024||d>.068)continue
  const finger=+(spread.getY(i)*sc>.012)
  gap[finger]=Math.min(gap[finger],Math.sqrt(Math.max(0,x*x+y*y+z*z-d*d)))
 }
 if(!gap.every(d=>d>.0038&&d<.0048))throw Error(part.key+' finger/filter distance '+gap)
 return true
}

function surfaces(cab,gl,fb,elbows,shifts=false,smoking=false){
 const keys=elbows?['slL','slR']:['handL','handR','slL','slR','wheel']
 const pairs=elbows?[[0,0],[1,1]]:[[0,1],[0,3],[2,1],[2,3],[0,4],[1,4],[2,4],[3,4]]
 if(shifts&&!elbows){
  keys.push('lever')
  pairs.push([1,5],[3,5])
 }
 if(smoking&&!elbows){
  pairs.push([keys.length,4])
  keys.push('stick')
 }
 const parts=[],bindings=new Map()
 let n=0
 for(const key of keys){
  const mesh=key==='stick'?cab.props.stick:cab.p[key]
  const geo=mesh.geometry,attr=geo.attributes.position
  const idx=Array.from(geo.index.array,x=>3*x+n)
  parts.push({key,mesh,geo,idx,n,count:attr.count})
  n+=3*attr.count
 }
 const p=new Float32Array(n),v=new Vector3(),fixed=new Vector3()
 // The first fitted pose supplies the median split positions. Subsequent
 // frames refit every bounding box without assuming rigid skin.
 for(const part of parts){
  const {geo,mesh,n,count,key}=part
  part.out=p.subarray(n,n+3*count)
  if(key==='wheel'||key==='lever'||key==='stick')continue
  if(!bindings.has(geo)){
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   fb.bind(geo.attributes)
   bindings.set(geo,vao)
  }
  part.vao=bindings.get(geo)
 }
 gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,p.byteLength,gl.STREAM_READ)
 function pose(){
  for(const part of parts){
   const {mesh,geo,count,out,vao}=part
   if(vao){
    gl.bindVertexArray(vao)
    fb.capture(mesh,count,out)
   }else{
    const paper=part.key==='stick'
    if(paper&&!mesh.visible)continue
    const sc=paper?1:mesh.material.uniforms.sc.value
    // Match trimVS. The knob and shaft move rigidly, but the leather
    // gaiter stays attached to the console at its outer edge.
    const boot=part.key==='lever'
    for(let i=0;i<count;i++){
     v.fromBufferAttribute(geo.attributes.position,i).multiplyScalar(sc)
     if(paper)v.x-=Math.max(0,v.x/.068)*(cab.props.burn.value-cab.props.ashSize.value)
     if(boot)fixed.setFromMatrixPosition(mesh.matrix).add(v)
     v.applyMatrix4(mesh.matrix)
     if(boot)v.lerp(fixed,-geo.attributes.aN.getW(i))
     v.toArray(out,3*i)
    }
   }
   part.fit??=faceTree({index:geo.index,attributes:{position:{array:out}}},
    elbows?elbowFaces(geo,mesh.material.uniforms.sc.value):Array.from({length:geo.index.count/3},(_,i)=>3*i),out)
   part.tree=part.fit()
  }
  const error=gl.getError()
  if(error)throw Error('arm readback '+error)
 }
 function intersect(A,B,i,j){
  const a=A[i],b=A[i+1],c=A[i+2],d=B[j],e=B[j+1],f=B[j+2]
  for(let k=0;k<3;k++)if(Math.min(p[a+k],p[b+k],p[c+k])>Math.max(p[d+k],p[e+k],p[f+k])||
   Math.max(p[a+k],p[b+k],p[c+k])<Math.min(p[d+k],p[e+k],p[f+k]))return false
  return faceHit(p,a,b,d,e,f)||faceHit(p,b,c,d,e,f)||faceHit(p,c,a,d,e,f)||
   faceHit(p,d,e,a,b,c)||faceHit(p,e,f,a,b,c)||faceHit(p,f,d,a,b,c)
 }
 function folded(idx,s,t){
  if(s>=t)return false
  // Neighbours share a vertex, including the duplicated UV seam.
  for(let a=s;a<s+3;a++)for(let b=t;b<t+3;b++)if(idx[a]===idx[b])return false
  if(!intersect(idx,idx,s,t))return false
  for(let a=s;a<s+3;a++)for(let b=t;b<t+3;b++){
   const i=idx[a],j=idx[b]
   if(Math.hypot(p[i]-p[j],p[i+1]-p[j+1],p[i+2]-p[j+2])<.00006)return false
  }
  return true
 }
 return {
  pinch(side=0){
   return !elbows&&checkPinch(cab,parts[side])
  },
  check(report){
   pose()
   for(const [u,j] of pairs){
    const a=parts[u],b=parts[j]
    if(a.key==='stick'&&!a.mesh.visible)continue
    if(treeOverlap(a.tree,b.tree,(s,t)=>elbows?folded(a.idx,s,t):intersect(a.idx,b.idx,s,t)))report(a.key,b.key)
   }
  },
  dispose(){
   gl.bindVertexArray(null)
   for(const vao of bindings.values())gl.deleteVertexArray(vao)
  }
 }
}
const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t))
const actions={
 turn:t=>ease((t-.2)/.12)-ease((t-1.32)/.17),
 counter:t=>ease((t-.2)/.10)-2*ease((t-.85)/.12)+ease((t-1.45)/.14),
 close:t=>.95*ease((t-.14)/.27)*(1-ease((t-.45)/.15)),
 s:t=> t<.20?0:t<1.45?Math.sin((t-.20)*Math.PI*3.2)*.91:0
}
export async function steeringClearance({drivers=['tsubame','shihu','kitsune','mikado','rusa','okami'],
 shifts=false,cases=shifts?['12','23','34','45','54','43','32','21']:Object.keys(actions),
 sides=shifts?[0,1,-1]:[-1,1],hz=60,phases=[0],catchOnly=false,detail=false,city=false,elbows=false}={}){
 // steeringClearance({shifts:true}) exercises both directions across
 // the gate and checks every hand and cuff against the wheel as well.
 const Game=shifts?(await import('../js/game.js')).Game:null
 if(shifts&&cases.some(k=>!/^[1-5]{2}$/.test(k)||Math.abs(k[0]-k[1])!==1))throw Error('use gear pairs for shifts')
 // Shift the onset within one display frame without changing DT.
 // Coarse sampling otherwise misses a spoke crossing during a quick
 // reversal, even when the simulator is running all 240 physics steps.
 if(!Array.isArray(phases)||!phases.length||phases.some(x=>!(x>=0&&x<1)))throw Error('invalid frame offsets')
 if(catchOnly&&(city||cases.length!==1||cases[0]!=='turn'))throw Error('catchOnly needs the mountain turn')
 const pack=async name=>parsePack(await fetchBuf(new URL('../data/'+name+'.png',import.meta.url).href))
 const cab=new Cabin({},await pack('cabin'),{})
 await loadGrips()
 const gl=document.createElement('canvas').getContext('webgl2')
 const fb=feedback(gl,cab.p.handL)
 const eye=new PerspectiveCamera(48,2.22,.12,9000)
 const hits=[]
 let frames=0,holds=0
 for(const id of drivers){
  const pk=await pack('cab/'+id)
  cab.dress({pk,h:pk.h,id,face:{id}})
  const car={s:3511,tr:{kit:city?{id:'kh',city:true}:{id:'suhua'}},sp:buildSpec(id,{}),asst:MODES.normal.asst,
    fwd:13,spd:13,ax:0,ay:0,aS:16,wheelA:0,wheelV:0,steerA:0,beta:0}
  cab.pose({habit:id,dt:0,resetHands:true,car,steer:0,ax:0,ay:0,a:0,b:0,reach:0})
  if(!cab.p.handL.geometry.userData.driverStyle)throw Error('missing driver geometry '+id)
  const test=surfaces(cab,gl,fb,elbows,shifts)
  for(const key of cases)for(const sign of sides)for(const phase of phases){
   const v=key==='counter'&&id==='kitsune'?46:13
   Object.assign(car,{fwd:v,spd:v,wheelA:0,wheelV:0,steerA:0})
   const input=actions[key],dt=1/hz,road=id==='okami'?2.28:0
   let acc=0,backhand=false,checked=false,held=false,returned=false
   const game=shifts?{race:{time:0},state:'race',lev:[{}],v:{cabin:cab,cam:eye},cam:{mode:'cockpit'},handDt:dt,emit(){}}:null
   for(let i=0;i<2*hz;i++){
    const t=(i+phase)/hz,control=sign*(shifts?
      ease((t-.1)/.13)-1.4*ease((t-.39)/.17)+.4*ease((t-.79)/.17):input(t))
    acc+=dt
    while(acc>=DT-1e-9){
     car.steerA=control*reach(car)
     rack(car,DT,control,true)
     acc-=DT
    }
    let L
    if(shifts){
     const k=t-.18
     car.gear=k>=.08?+key[1]:+key[0]
     car.shT=k>=0&&k<.08?.08-k:0
     car.shTo=+key[1]
     L=Game.prototype.shiftLever.call(game,0,car,dt)
    }
    const posture=seatMotion(car,t,dt,L?.h)
    eye.position.set(posture.eyeRight,posture.breath,-posture.eyeForward)
    eye.rotation.set(-.12,0,posture.roll*.2)
    eye.updateMatrixWorld()
    cab.pose({habit:id,car,eye,posture,dt,driveTime:t,steer:steeringAngle(car),
     road,gesture:road||null,resetHands:!i,ax:0,ay:0,roam:true,
     a:L?.a??0,b:L?.b??0,gate:L?.gate,row:L?.row,column:L?.column,reach:L?.h??0})
    if(shifts){
     if(cab.reach>=.98)held=true
     if(!cab.reach){
      if(!held)continue
      returned=true
     }
    }
    const hook=cab.passHold?.next?.reverse
    if(hook)backhand=true
    // Simulate every step. Read back just the roll and the first
    // closed frame when sampling the approach at high frequency.
    if(catchOnly&&!cab.passHold?.moving?.scoop&&!(hook&&!checked))continue
    if(hook){holds++;checked=true}
    test.check((a,b)=>{
     const sample=[id,key,v,sign,i,a,b,Math.round(cab.st*180/Math.PI)]
     if(shifts)sample.push(cab.reach)
     if(phases.length>1||phase)sample.push(phase)
     hits.push(sample)
     if(detail)console.log('crossed',sample.join(' '))
    })
    frames++
    if(returned)break
   }
   if(shifts&&!returned)throw Error('shift did not complete '+[id,key,hz,sign,phase])
   if(catchOnly&&!checked)throw Error('missing reverse contact '+[id,sign,phase])
   if(city&&backhand)throw Error('unexpected street backhand '+[id,sign])
   if(!city&&key==='turn'&&!backhand)throw Error('absent backhand '+[id,sign])
   if(detail)console.log('checked',id,key,v,sign,frames,hits.length)
  }
  test.dispose()
 }
 if(hits.length)throw Error(hits.length+' intersections in '+frames+' frames '+JSON.stringify(hits.slice(0,8)))
 return {frames,holds,pairs:frames*(elbows?2:shifts?10:8)}
}

// Reverse during the lift, during the catch and with the filter held
// at the mouth. Keep this input identical to the lens/IK regression.
export function linkedPull(t){
 const phase=t%11-[2.6,3.9,4.7][Math.floor(t/11)%3]
 const curve=ease(phase/.21)-2*ease((phase-.49)/.17)
      +1.98*ease((phase-.92)/.19)-.98*ease((phase-1.64)/.18)
 const series=.86*Math.sin(phase*6.12)+.2*Math.cos(phase*13.23)
 return Math.min(1,Math.max(-1,phase>2.16&&phase<5.8?series:curve))
}

// Include the return from a drink with the rim still turned. The
// hand holding the filter can reach the low point before it rotates.
export function cruisePull(phase){
 if(phase<0)return 0
 const k=phase%4.1,index=Math.floor(phase/4.1),start=[1,.8,.42,-1,.59,-.52,1,-1][index%8]
 const turn=start*(ease(k/.23)-ease((k-1.25)/.37))
 return index%2?turn-start*(ease((k-1.28)/.28)-ease((k-2.3)/.29)):turn
}

// Use the same driver, eye, gesture state and physics tick order as
// smoker-wrist.mjs. Only read back the mesh during the requested
// interval. Always simulate from t=0 so motion history is preserved.
export async function repeatedClearance({id='okami',hz=60,sides=[-1,1],from=2.6,to=9,
 elbows=false,detail=false,city=false,parking=false}={}){
 if(parking)city=true
 const [{Game,roadHands},{emptyGrip},{driversStep},{TRACKS},{Cams,cabinLens},
  {bend},{CarView,carMaterials},{sharedUniforms},{locateCabin}]=await Promise.all(
  ['game','smoke','driver-response','tracks','cam','eyelens','carview','env','view'].map(k=>import('../js/'+k+'.js')))
 const pack=async name=>parsePack(await fetchBuf(new URL('../data/'+name+'.png',import.meta.url).href))
 const cab=new Cabin({},await pack('cabin'),{})
 await loadGrips()
 const pk=await pack('cab/'+id),eye=new PerspectiveCamera(48,2.22,.12,9000)
 cab.dress({pk,h:pk.h,id,face:{id}})
 const cv=new CarView(id,await pack('cars/'+id),carMaterials(sharedUniforms(),{sg:{value:null}}),0)
 locateCabin(cab.U.uCab.value,cv,cab.h,new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1))
 const gl=document.createElement('canvas').getContext('webgl2')
 const fb=feedback(gl,cab.p.handL)
 let frames=0,pinches=0,paperFrames=0,rightPinches=0
 const hits=[],track=city?TRACKS.kh:TRACKS.suhua
 const spd=parking?4:city?14:13,dt=1/hz
 let test
 for(const sign of sides){
  const car={tr:{kit:track},s:city?403:3301,d:0,spd,fwd:spd,sp:buildSpec(id,{}),asst:MODES.normal.asst,
   w:Array.from({length:4},()=>({sf:{rough:0}})),x:0,y:0,z:0,psi:0,pit:0,rol:0,vx:spd,vz:0,
   brk:0,rw:0,steerA:0,wheelA:0,wheelV:0,kd:0,aS:16,gear:2,rpm:3000,calm:city?1:0,resetId:4}
  const view=new Cams({at:()=>0,th_:()=>0,kit:track})
  view.mode='cockpit';view.reset()
  if(id==='okami'&&!city)emptyGrip(car)
  const g={race:{time:0},state:'race',v:{cabin:cab,cam:eye},cam:{mode:'cockpit'},lev:[{}],ro:{},S:{tod:'day'},handDt:dt,emit(){}}
  let tick=0
  for(let i=0;i<to*hz;i++){
   const t=i/hz,st=sign*(city?cruisePull(t-2.2):linkedPull(t))
   car.ax=city?0:Math.sin(t*1.72)
   car.beta=city?0:st*.04
   car.thr=city?(i?.31:0):.24
   car.brk=+(city&&!i)
   car.ay=st*(parking?spd*.75:city?9.1:9.6)
   car.r=car.ay/Math.max(spd,5)
   const count=Math.round(t*240)+1
   while(tick<count){
    car.steerA=st*reach(car)
    rack(car,DT,st,true)
    roadHands(car,14+tick*DT,DT)
    driversStep([car],[],14+tick*DT,DT,false)
    tick++
   }
   g.race.time=14+t
   const L=Game.prototype.shiftLever.call(g,0,car,dt)
   seatMotion(car,14+t,dt,L.h)
   view.drive(car,cv,dt,{lean:cab.lean})
   const lens=bend({},cabinLens(view.fov,eye.aspect))
   eye.fov=lens.fov;eye.updateProjectionMatrix()
   eye.position.copy(view.p);eye.lookAt(view.q.x,view.q.y,view.q.z)
   if(view.roll)eye.rotateZ(view.roll)
   eye.updateMatrixWorld()
   cab.pose({...Game.prototype.cabI.call(g,car,0),dt,roam:true,resetHands:!i})
   if(t<from)continue
   test??=surfaces(cab,gl,fb,elbows,false,id==='okami')
   test.check((a,b)=>{
    const q=[id,hz,sign,i,a,b,Math.round(180*cab.st/Math.PI)]
    hits.push(q)
    if(detail)console.log('crossed',q.join(' '))
   })
   if(id==='okami'){
    if(!elbows&&cab.props?.stick?.visible)paperFrames++
    try{
     if(test.pinch())pinches++
     if(city&&test.pinch(1))rightPinches++
    }
    catch(e){throw Error([id,hz,sign,i].join('/')+' '+e.message)}
   }
   frames++
  }
  if(detail)console.log('checked',id,hz,sign,frames,hits.length)
 }
 test?.dispose()
 if(hits.length)throw Error(hits.length+' intersections in '+frames+' frames '+JSON.stringify(hits.slice(0,8)))
 if(!frames)throw Error('empty frame interval')
 if(city&&!parking&&id==='okami'&&!elbows&&from<=5.9&&to>=8.4&&!rightPinches)
  throw Error('did not exercise the right-hand transfer')
 return {frames,pairs:frames*(elbows?2:8)+paperFrames,pinches,paperFrames,...(city?{rightPinches}:{})}
}

// Replay the same Suhua bend as tests/road-grip.mjs. The input events
// and physics steps run even outside [from, to] so the reverse grip,
// slide and post-slide shift start with the right contact history.
export async function roadClearance({drivers,hz=60,from=0,to=4,elbows=false}={}){
 const [{bends,suhuaFrames},{trackFromPack},{Line},{TRACKS},{CARS}]=await Promise.all([
  import('./suhua-grip.js'),import('../js/track.js'),import('../js/ai.js'),
  import('../js/tracks.js'),import('../js/cars.js')])
 const url=path=>new URL('../'+path,import.meta.url).href
 const packed=async path=>parsePack(await fetchBuf(url(path+'.png')))
 const kit=TRACKS.suhua
 const pack=await packed('data/cabin')
 await loadGrips()
 const t=trackFromPack(await packed(kit.dir+'world'))
 t.dress(kit,false)
 const line=new Line(t,await (await fetch(url(kit.dir+'line.json'))).json())
 const gl=document.createElement('canvas').getContext('webgl2')
 if(!gl)throw Error('WebGL2 required for roadClearance')
 let fb,runs=0,frames=0
 for(const id of drivers??Object.keys(CARS)){
  const pk=await packed('data/cab/'+id)
  for(const {rain,gain} of bends(id)){
   let test,count=0
   try{
    for(const {cab,i} of suhuaFrames({t,line,pack,pk,id,rain,gain,hz})){
     if(i/60<from||i/60>to)continue
     fb??=feedback(gl,cab.p.handL)
     test??=surfaces(cab,gl,fb,elbows,true)
     test.check((a,b)=>{
      throw Error([id,rain?'wet':'dry',gain,hz+' Hz',(i/60).toFixed(4)+' s',a,b].join(' '))
     })
     count++
    }
    if(!count)throw Error('empty Suhua frame range')
    runs++
    frames+=count
   }finally{
    test?.dispose()
   }
  }
 }
 if(!runs)throw Error('no Suhua drivers')
 return {runs,frames,pairs:frames*(elbows?2:10)}
}
