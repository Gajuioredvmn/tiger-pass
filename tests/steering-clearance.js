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
function surfaces(cab,gl,fb,elbows){
 const keys=elbows?['slL','slR']:['handL','handR','slL','slR','wheel']
 const pairs=elbows?[[0,0],[1,1]]:[[0,1],[0,3],[2,1],[2,3],[0,4],[1,4],[2,4],[3,4]]
 const parts=[],bindings=new Map()
 let n=0
 for(const key of keys){
  const mesh=cab.p[key],geo=mesh.geometry,attr=geo.attributes.position
  const idx=Array.from(geo.index.array,x=>3*x+n)
  parts.push({key,mesh,geo,idx,n,count:attr.count})
  n+=3*attr.count
 }
 const p=new Float32Array(n),v=new Vector3()
 // The first fitted pose supplies the median split positions. Subsequent
 // frames refit every bounding box without assuming rigid skin.
 for(const part of parts){
  const {geo,mesh,n,count,key}=part
  part.out=p.subarray(n,n+3*count)
  if(key==='wheel')continue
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
    const sc=mesh.material.uniforms.sc.value
    for(let i=0;i<count;i++)
     v.fromBufferAttribute(geo.attributes.position,i).multiplyScalar(sc).applyMatrix4(mesh.matrix).toArray(out,3*i)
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
  check(report){
   pose()
   for(const [u,j] of pairs){
    const a=parts[u],b=parts[j]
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
 cases=Object.keys(actions),sides=[-1,1],hz=60,detail=false,city=false,elbows=false}={}){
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
  const test=surfaces(cab,gl,fb,elbows)
  for(const key of cases)for(const sign of sides){
   const v=key==='counter'&&id==='kitsune'?46:13
   Object.assign(car,{fwd:v,spd:v,wheelA:0,wheelV:0,steerA:0})
   const input=actions[key],dt=1/hz,road=id==='okami'?2.28:0
   let acc=0,backhand=false
   for(let i=0;i<2*hz;i++){
    const t=i/hz,control=sign*input(t)
    acc+=dt
    while(acc>=DT-1e-9){
     car.steerA=control*reach(car)
     rack(car,DT,control,true)
     acc-=DT
    }
    const posture=seatMotion(car,t,dt)
    eye.position.set(posture.eyeRight,posture.breath,-posture.eyeForward)
    eye.rotation.set(-.12,0,posture.roll*.2)
    eye.updateMatrixWorld()
    cab.pose({habit:id,car,eye,posture,dt,driveTime:t,steer:steeringAngle(car),
     road,gesture:road||null,resetHands:!i,ax:0,ay:0,a:0,b:0,reach:0,roam:true})
    if(cab.passHold?.next?.reverse){holds++;backhand=true}
    test.check((a,b)=>{
     const sample=[id,key,v,sign,i,a,b,Math.round(cab.st*180/Math.PI)]
     hits.push(sample)
     if(detail)console.log('crossed',sample.join(' '))
    })
    frames++
   }
   if(city&&backhand)throw Error('unexpected street backhand '+[id,sign])
   if(!city&&key==='turn'&&!backhand)throw Error('absent backhand '+[id,sign])
   if(detail)console.log('checked',id,key,v,sign,frames,hits.length)
  }
  test.dispose()
 }
 if(hits.length)throw Error(hits.length+' intersections in '+frames+' frames '+JSON.stringify(hits.slice(0,8)))
 return {frames,holds,pairs:frames*(elbows?2:8)}
}
