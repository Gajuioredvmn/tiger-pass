// Serve the repository root and run await (await import('./tests/grip.js')).checkGrip()
// in the browser console. Capture the actual vertex shader's cabin-space output.
// Pass true to exercise the six Blender variants and the smoking pinch.
export async function checkGrip(studio=false){
const {Cabin,DRAW}=await import('../js/cabin.js'),{fetchBuf,parsePack}=await import('../js/pack.js')
const k=new Cabin({},parsePack(await fetchBuf(new URL('../data/cabin.png',import.meta.url).href)),{})
const gl=document.createElement('canvas').getContext('webgl2')
const {attrs,bind,count,data,capture}=feedback(gl,k.p.handL)
if(studio){
 const {loadHands}=await import('../js/hand-mesh.js')
 await loadHands()
 return study(k,gl,bind,capture,DRAW)
}

let min=1,bad=0,total=0,thumbMin=1,worst,thumbBad=0,thumbTotal=0
const ix=k.p.handL.geometry.index.array,local=new Float32Array(data.length),spread=attrs.aP3.array,sc=k.h.parts.hand.sc
// The exposed wrist used to fold along an abrupt palm/arm boundary.
// Compare rendered triangle edges with the same edges in the grip mesh.
// In particular, check the little-finger side while crossing the rim.
const rest=attrs.position
const nearWrist=i=>rest.getZ(i)*sc>.033&&rest.getZ(i)*sc<.088
const edges=[]
for(let p=0;p<ix.length;p++){
 const i=ix[p],j=ix[p%3===2?p-2:p+1]
 if(i>=j||!nearWrist(i)||!nearWrist(j))continue
 const len=Math.hypot(rest.getX(i)-rest.getX(j),rest.getY(i)-rest.getY(j),rest.getZ(i)-rest.getZ(j))*sc
 if(len>.001)edges.push([3*i,3*j,len])
}
if(!edges.length)throw Error('missing wrist mesh')
let wristStretch=0
for(const habit of ['mikado','kun','shihu','rusa','okami']){
 for(const steer of [-3.81,-1.2,-.8,0,.79,1.21,3.81]){
  k.pose({habit,steer,dt:1/60,driveTime:8,resetHands:true,car:{spd:22,beta:0},a:0,b:0,ax:0,ay:0})
  for(const h of [k.p.handL,k.p.handR]){
   capture(h,count,data)
   for(const [i,j,len] of edges){
    const ratio=Math.hypot(data[i]-data[j],data[i+1]-data[j+1],data[i+2]-data[j+2])/len
    if(!(ratio<2.1))throw Error('stretched wrist '+[habit,steer,i,j,ratio])
    wristStretch=Math.max(wristStretch,ratio)
   }
  }
 }
}
k.pose({dt:0,resetHands:true,car:{spd:22,beta:0},steer:0,a:0,b:0,ax:0,ay:0})
const tr={k:[],at:(_,s)=>s>=23?.03:0}
let rested=false,caught=false,crossed=false
let tapped=0,peak=0,seat=Infinity
let contacts=0,filterClearance=1
for(let i=-420;i<255;i++){
 const t=i/30
 if(i < -60){
  const road=Math.max(0,(i+395)/60)
  k.pose({dt:1/60,driveTime:14,habit:'okami',steer:.46*Math.sin(3*t),road,gesture:road||null,car:{spd:22,beta:0},ax:0,ay:0,a:0,b:0})
 }else if(i<0){
  // another driver takes over here: his hands start on the rim
  k.pose({dt:1/60,resetHands:i===-60,driveTime:4.9+i/60,steer:0,car:{spd:22,beta:0},ax:0,ay:0,a:0,b:0})
 }else if(i>=180){
  const steer=i<212?0:i<232?2:-2
  k.pose({dt:1/30,a:0,b:0,cruise:true,steer,reach:0,car:{tr,s:(i-180)*.7,beta:steer*.15,spd:21},ax:0,ay:0})
  if(i<212&&k.lean===0) caught=true
  if(k.phase===1)crossed=true
 }else k.pose({dt:1/30,a:-1,b:0,cruise:i>=120,steer:i>=120?0:3.75*Math.sin(5*t),reach:+(t>1.1&&t<1.3),car:{beta:i>=120?0:.32,spd:21},ax:0,ay:0})
 if(i===179)rested=k.lean===1
 for(let h of [k.p.handL,k.p.handR]){
  capture(h,count,data)
  const m=k.U.rimInv.value.elements
  const tapping=i>=-60&&i<0&&h===k.p.handR
  let tip=Infinity,touch=Infinity
  for(let j=0;j<data.length;j+=3){
   let q=n=>m[n]*data[j]+m[n+4]*data[j+1]+m[n+8]*data[j+2]+m[n+12]
   local[j]=q(0);local[j+1]=q(1);local[j+2]=q(2);let d=Math.hypot(Math.hypot(q(0),q(1))-k.h.RR,q(2))
   const v=j/3
   if(tapping&&spread[4*v+1]*sc>.015&&spread[4*v+2]*sc<-.076)tip=Math.min(tip,d)
   // At three o'clock the finger lies stretched out behind a spoke, a few millimetres off the leather.
   if(tapping&&spread[4*v+1]*sc>.015&&spread[4*v+1]*sc<.036&&spread[4*v+2]*sc<-.030)touch=Math.min(touch,d)
   if(!(d>.01749))bad++
   min=Math.min(min,d);total++
  }
  if(i < -60&&h===k.p.handL&&((i+395)/60<DRAW.lips||(i+395)/60>=DRAW.taken)){
   const stick=k.props.stick.matrix.elements
   const gap=[1,1]
   for(let j=0;j<data.length;j+=3){
    const x=data[j]-stick[12],y=data[j+1]-stick[13],z=data[j+2]-stick[14]
    const d=x*stick[0]+y*stick[1]+z*stick[2]
    if(d<-.024||d>.068)continue
    const finger=+(spread[j/3*4+1]*sc>.012)
    gap[finger]=Math.min(gap[finger],Math.sqrt(x*x+y*y+z*z-d*d))
   }
   const axis=k.U.rimInv.value.clone().multiply(k.props.stick.matrix).elements
   let clearance=1
   for(let d=-.024;d<=.068;d+=.001){
    const q=n=>axis[n+12]+d*axis[n]
    clearance=Math.min(clearance,Math.hypot(Math.hypot(q(0),q(1))-k.h.RR,q(2)))
   }
   // Radius of the paper is 4.0–4.3 mm. Check both pads after the
   // shader's rim correction, including while moving to the mouth.
   if(!k.props.stick.visible||gap.some(d=>!(d>.0038&&d<.0048)))throw Error('lost pinch '+i+' '+gap)
   if(!(clearance>.021))throw Error('filter in rim '+i)
   filterClearance=Math.min(filterClearance,clearance)
   contacts++
  }
  if(tapping){
   if(h.material.uniforms.uFlex.value.z>.65)peak=Math.max(peak,tip)
   if(i===-35||i===-13){
    tapped++
    seat=Math.min(seat,touch)
    if(touch>(h.material.uniforms.tipOpen.value.x>.05?.0240:.0190))throw Error('index did not return to the rim: '+touch)
   }
  }
  // A clear vertex can still belong to a triangle crossing the leather.
  // Sample the interiors of the thumb and web triangles too.
  for(let m=0;m<ix.length;m+=3){
    const tri=[ix[m],ix[m+1],ix[m+2]];
    if(!tri.some(v=>spread[4*v+1]*sc>.036&&spread[4*v+2]*sc<.033))continue;
    for(let a=0;a<=5;a++)for(let b=0;b<=5-a;b++){
      const value=n=>(a*local[3*tri[0]+n]+b*local[3*tri[1]+n]+(5-a-b)*local[3*tri[2]+n])/5
      let dist=Math.hypot(Math.hypot(value(0),value(1))-k.h.RR,value(2))
      if(dist<thumbMin){thumbMin=dist;worst=[i,k.phase,tri,value(2),h===k.p.handL]}
      if(dist<.0165)thumbBad++
      thumbTotal++
    }
  }
 }
}
// Check the rendered thumb against the filter before, at and after
// contact. The cigarette radius is about 4.3 mm.
const flickCar={sp:{id:'okami'},spd:24,brk:0,steerA:0,beta:0}
const gaps=[]
for(const phase of [1.4,1.88,2.15]){
 flickCar.flick=phase
 k.pose({resetHands:true,car:flickCar,cruise:true,habit:'okami',dt:1/60,steer:0,reach:0,ax:0,ay:0,a:0,b:0})
 capture(k.p.handL,count,data)
 const stick=k.props.stick.matrix.elements
 let gap=Infinity
 for(let j=0;j<data.length;j+=3){
  if(spread[j/3*4+1]*sc<.044||spread[j/3*4+2]*sc>.025)continue
  const x=data[j]-stick[12],y=data[j+1]-stick[13],z=data[j+2]-stick[14]
  const a=Math.max(-.024,Math.min(.068,x*stick[0]+y*stick[1]+z*stick[2]))
  gap=Math.min(gap,Math.hypot(x-a*stick[0],y-a*stick[1],z-a*stick[2]))
 }
 gaps.push(gap)
 if(!Number.isFinite(gap)||(phase===1.88?gap<.00365||gap>.0048:gap<.016))
  throw Error('thumb/filter gap '+[phase,gap])
}
// Check the actual sleeve vertices through both full locks and a fast
// reversal. A sleeve can be attached at the wrist but end in mid-air.
// The far ring should be behind the near plane or outside the image.
const sleeve=k.p.slL.geometry.attributes
for(let i=0;i<gl.getParameter(gl.MAX_VERTEX_ATTRIBS);i++)gl.disableVertexAttribArray(i)
bind(sleeve)
const n=sleeve.position.count,points=new Float32Array(n*3)
gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,points.byteLength,gl.STREAM_READ)
let rings=0
for(const rate of [30,60,120]){
 for(let j=0;j<rate*2;j++){
  const steer=j<rate?3.81:-3.81
  k.pose({dt:1/rate,resetHands:j===0,car:{spd:18,beta:0},steer,ax:0,ay:0,a:0,b:0})
  for(const h of [k.p.slL,k.p.slR]){
   if(!h.visible||h.material.uniforms.hiddenHand.value)throw Error('missing sleeve')
   capture(h,n,points)
   let cap=0
   for(let i=0;i<n;i++){
    if(sleeve.position.getZ(i)*k.h.parts.sleeve.sc<.299)continue
    const x=points[3*i]-.02,y=points[3*i+1]-.05,z=.12-points[3*i+2]
    if(!Number.isFinite(x+y+z))throw Error('invalid sleeve')
    // A low trailing elbow used to send the open end of the sleeve
    // past the shoulder and into the bottom corner of the picture.
    const m=h.material.uniforms.pickupArm.value.elements
    const tip=Math.hypot(points[3*i]-m[6],points[3*i+1]-m[7],points[3*i+2]-m[8])
    if(Math.abs(tip-.043)>.001)throw Error('shoulder extension '+[j,rate,tip])
    for(const yaw of [-.56,.055,.68]){
     const depth=x*Math.sin(yaw)+z*Math.cos(yaw)
     const dist=depth*.985-y*.173
     if(dist>.12&&Math.abs(y*.985+.173*depth)<dist*.59&&
        Math.abs(x*Math.cos(yaw)-z*Math.sin(yaw))<dist*1.36)
       throw Error('visible elbow seam '+[j,rate,yaw,x,y,z])
    }
    cap++
   }
   if(!cap)throw Error('missing elbow ring')
   rings++
  }
 }
}
// At full lean, check the rendered sleeve around the two bones as
// well as the CPU pose. A long straight tube misses the bent elbow.
// Beyond the shoulder seam the fabric closes over the joint.
const lockPhase=k.phase
k.pose({dt:1/60,resetHands:true,car:{spd:0,beta:0},habit:'rusa',gesture:.64,steer:0,ax:0,ay:0,a:0,b:0})
const right=k.p.slR,arm=right.material.uniforms.pickupArm.value.elements
capture(right,n,points)
for(const [joint,z] of [[0,0],[1,.15],[2,.2686]]){
 const mean=[0,0,0]
 let vertices=0
 for(let i=0;i<n;i++){
  if(Math.abs(sleeve.position.getZ(i)*k.h.parts.sleeve.sc-z)>.0041)continue
  for(let j=0;j<3;j++)mean[j]+=points[3*i+j]
  vertices++
 }
 const offset=Math.hypot(...mean.map((v,j)=>v/vertices-arm[3*joint+j]))
 if(!(offset<.024))throw Error('sleeve missed joint '+joint+' by '+offset)
}
// Bone lengths alone cannot catch a sleeve that tapers down to a
// spindly wrist. Measure the rendered rings, including the watch fit.
// Select the original mesh rings by their baked Z, before bending.
const ringAt=d=>{
 const ring=[]
 for(let i=0;i<n;i++){
  const z=sleeve.position.getZ(i)*k.h.parts.sleeve.sc
  if(Math.abs(z-d)<.001)ring.push(3*i)
 }
 if(ring.length<6)throw Error('missing cross-section '+d)
 return ring
}
const near=ringAt(.011),middle=ringAt(.0614),full=ringAt(.1053)
const {handProfile}=await import('../js/hand-style.js')
// Sample in metres along the arm. The baked z of this ring is .1053
// but its distance down the deformed sleeve is .1464 (sleeveDistance).
// A rolled cuff on the host or ranger exposes this section too.
const z=.1053,u=(z-.06)/(.24-.06),span=z+.26*u*u*(3-2*u)
function diameter(ring){
 const mean=[0,0,0]
 for(const i of ring)for(let j=0;j<3;j++)mean[j]+=points[i+j]/ring.length
 let sum=0
 for(const i of ring)sum+=Math.hypot(points[i]-mean[0],points[i+1]-mean[1],points[i+2]-mean[2])
 return 2*sum/ring.length
}
for(const habit of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
 const car={sp:{id:habit},spd:30,beta:0}
 for(const steer of [0,3.8,-3.8]){
  for(let i=0;i<60;i++){
   k.pose({dt:1/60,resetHands:i===0&&steer===0,car,habit,steer,ax:0,ay:0,a:0,b:0})
   if(i!==0&&i!==16&&i!==59)continue
   for(const h of [k.p.slL,k.p.slR]){
    capture(h,n,points)
    const wrist=diameter(near),forearm=diameter(middle)
    if(!(wrist>.050&&wrist<.063&&forearm>.061&&forearm<.073&&wrist/forearm>.74))
     throw Error('wrist taper '+[habit,steer,i,wrist,forearm])
    // Keep the cuff close to the wrist, then allow the cloth to flare.
    // The short-sleeved driver has exposed skin here.
    const width=diameter(full),bare=handProfile(habit).shape[3]>span
    if(!(width>(bare?.076:.09)&&width<(bare?.087:.108)))
     throw Error('forearm width '+[habit,steer,i,width])
    const joints=h.material.uniforms.pickupArm.value.elements
    const centre=[0,0,0]
    for(const at of middle)for(let j=0;j<3;j++)centre[j]+=points[at+j]/middle.length
    const cuff=Math.hypot(...centre.map((v,j)=>v-joints[j]))
    if(Math.abs(cuff-.0614)>.004)throw Error('cuff stretched '+[habit,steer,i,cuff])
   }
  }
 }
}
const report={wristStretch,rings,gaps,contacts,filterClearance,tapped,peak,seat,thumbTotal,thumbMin,thumbBad,worst,min,total,bad,rested,caught,crossed,phase:lockPhase,error:gl.getError()}
if(contacts!==194||tapped!==2||!(peak>seat+.008&&peak<.085)||!thumbTotal||thumbBad||bad||report.error||!rested||!caught||!crossed||lockPhase!==-2)throw Error(JSON.stringify(report))
return report
}

function study(k,gl,bind,capture,DRAW){
 const names=['tsubame','shihu','kitsune','mikado','rusa','okami']
 const sc=k.h.parts.hand.sc
 let count,out,open,min=1,contacts=0,clearance=1,padMin=1,padMax=0
 const rim=[1,1],tap=[]
 // Transform feedback includes the normal-driven soft tissue, final
 // finger overlap correction, rim pressure and animated thumb.
 function check(hand,filter=false,flick=false){
  capture(hand,count,out)
  const m=k.U.rimInv.value.elements
  const stick=filter&&k.props.stick.matrix.elements
  const gaps=[1,1,1]
  for(let j=0;j<out.length;j+=3){
   const x=out[j],y=out[j+1],z=out[j+2]
   const at=n=>m[n]*x+m[n+4]*y+m[n+8]*z+m[n+12]
   const d=Math.hypot(Math.hypot(at(0),at(1))-k.h.RR,at(2))
   min=Math.min(min,d)
   if(!stick)continue
   const sy=open.getY(j/3)*sc,sz=open.getZ(j/3)*sc
   const a=x-stick[12],b=y-stick[13],c=z-stick[14]
   const depth=Math.max(-.024,Math.min(.068,a*stick[0]+b*stick[1]+c*stick[2]))
   const r=Math.hypot(a-depth*stick[0],b-depth*stick[1],c-depth*stick[2])
   if(sy>=.044&&sz<=.025)gaps[2]=Math.min(gaps[2],r)
   if(sz<-.028){
    const finger=sy>.012?1:0
    gaps[finger]=Math.min(gaps[finger],r)
    if(sy<-.016){
     const i=+(sy<-.042)
     rim[i]=Math.min(rim[i],d)
    }
   }
  }
  if(stick){
   const axis=k.U.rimInv.value.clone().multiply(k.props.stick.matrix).elements
   for(let j=-24;j<=68;j++){
    const at=n=>axis[n+12]+.001*j*axis[n]
    clearance=Math.min(clearance,Math.hypot(Math.hypot(at(0),at(1))-k.h.RR,at(2)))
   }
   padMin=Math.min(padMin,gaps[0],gaps[1])
   padMax=Math.max(padMax,gaps[0],gaps[1])
   contacts++
   if(flick)tap.push(gaps[2])
  }
 }
 for(const [i,habit] of names.entries()){
  const car={sp:{id:habit},spd:22,brk:0,steerA:0,beta:0}
  const pose=(extra={})=>k.pose({habit,dt:1/60,driveTime:14,car,steer:0,ax:0,ay:0,a:0,b:0,...extra})
  pose({resetHands:true})
  const g=k.p.handL.geometry
  if(g.userData.driverStyle!==i+1||g!==k.p.handR.geometry)throw Error('wrong hands '+habit)
  for(let j=0;j<gl.getParameter(gl.MAX_VERTEX_ATTRIBS);j++)gl.disableVertexAttribArray(j)
  bind(g.attributes)
  open=g.attributes.aP3
  count=open.count
  out=new Float32Array(count*3)
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.STREAM_READ)
  // Do both sides, the top hand moving over and the rim slipping back.
  for(let j=0;j<240;j++){
   const steer=j<36?3.74:j<100?-3.74:j<155?0:j<194?1.75:0
   pose({steer})
   if(j%4&&habit!=='okami')continue
   check(k.p.handL,habit==='okami')
   check(k.p.handR)
  }
  if(habit!=='okami')continue
  for(let j=-25;j<294;j++){
   const road=Math.max(0,j/60)
   pose({road,gesture:road||null,steer:.46*Math.sin((j-395)/10)})
   check(k.p.handL,road<DRAW.lips||road>=DRAW.taken)
  }
  // A cut can be less than 150 ms from the preceding sample and must
  // still restore the sill pose before the ash leaves the filter.
  for(const phase of [1.4,1.79,1.88,2.15]){
   car.flick=phase
   pose({cruise:true,resetHands:true})
   check(k.p.handL,true,true)
  }
 }
 const error=gl.getError()
 const report={count,min,contacts,clearance,padMin,padMax,rim,tap,error}
 if(error||!(min>.01749&&contacts===397&&clearance>.0215&&padMin>.0038&&padMax<.0048)
     ||rim.some(d=>!(d<.021))||!(tap[0]>.016&&tap[1]>.008&&tap[2]>.00365&&tap[2]<.0048&&tap[3]>.016))
  throw Error(JSON.stringify(report))
 return report
}

// Read the post-deformation XYZ with the actual hand material.
export function feedback(gl,mesh){
const p=gl.createProgram()
for(const [kind,source] of [[gl.VERTEX_SHADER,mesh.material.vertexShader],[gl.FRAGMENT_SHADER,'precision highp float;out vec4 o;void main(){o=vec4(1.);}']]){
 const sh=gl.createShader(kind)
 gl.shaderSource(sh,'#version 300 es\n'+source)
 gl.compileShader(sh)
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
 gl.attachShader(p,sh)
}
gl.transformFeedbackVaryings(p,['vP'],gl.INTERLEAVED_ATTRIBS)
gl.linkProgram(p)
if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
gl.useProgram(p)
function bind(attrs){
for(const [name,a] of Object.entries(attrs)){
 const loc=gl.getAttribLocation(p,name);if(loc<0)continue
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(a.array,x=>a.normalized?x/(a.array instanceof Int8Array?127:255):x),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(loc)
 gl.vertexAttribPointer(loc,a.itemSize,gl.FLOAT,false,0,0)
}
}
const attrs=mesh.geometry.attributes
bind(attrs)
const count=attrs.position.count
const target=gl.createBuffer(),data=new Float32Array(count*3)
gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,target)
gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,data.byteLength,gl.STREAM_READ)
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,target)
gl.enable(gl.RASTERIZER_DISCARD)
// The linked program is constant for this readback session. Cache
// inactive uniforms too, so the sweep does not query each per vertex pass.
const slots=new Map()
function capture(h,count,data){
  for(let [name,u] of Object.entries({...h.material.uniforms,modelMatrix:{value:h.matrix}})){
   if(!slots.has(name))slots.set(name,gl.getUniformLocation(p,name))
   const loc=slots.get(name)
   if(!loc)continue
   let z=u.value
   if(typeof z==='number')gl.uniform1f(loc,z)
   else if(z.isMatrix4)gl.uniformMatrix4fv(loc,false,z.elements)
   else if(z.isMatrix3)gl.uniformMatrix3fv(loc,false,z.elements)
   else if(Array.isArray(z))gl['uniform'+z[0].toArray().length+'fv'](loc,z.flatMap(v=>v.toArray()))
   else {const a=z.toArray();gl['uniform'+a.length+'fv'](loc,a)}
  }
  gl.beginTransformFeedback(gl.POINTS)
  gl.drawArrays(gl.POINTS,0,count)
  gl.endTransformFeedback()
  gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data)
}
return {attrs,bind,count,data,capture}
}

// Use the live steering path and the six loaded meshes. Unlike checkGrip,
// this also drives the actual rack through the contacts in both directions.
export async function drivingGrip(){
 const [{Cabin,loadGrips},{fetchBuf,parsePack},{seatMotion},{rack,reach,steeringAngle,parkingGrip},{MODES,DT},{buildSpec}]=await Promise.all(
  ['cabin','pack','posture','steering','race','cars'].map(n=>import('../js/'+n+'.js')))
 const pack=async name=>parsePack(await fetchBuf(new URL('../data/'+name+'.png',import.meta.url).href))
 const k=new Cabin({},await pack('cabin'),{})
 await loadGrips()
 const gl=document.createElement('canvas').getContext('webgl2')
 const {bind,capture}=feedback(gl,k.p.handL)
 let closest=1,furthest=0,poses=0,vertices=0,markers=0,maxGap=0,maxRadial=0,insideHolds=0,worst
 const drivers=['tsubame','shihu','kitsune','mikado','rusa','okami']
 for(const habit of drivers){
  const pk=await pack('cab/'+habit)
  k.dress({pk,h:pk.h,id:habit,face:{id:habit}})
  let attr,count,out
  for(const mode of ['parked','city','suhua','beiyi','leftLock','rightLock']){
   const lock=mode==='leftLock'?-1:mode==='rightLock'?1:0
   const parked=mode==='parked',mountain=!!lock||mode==='suhua'||mode==='beiyi'
   const speed=parked?0:lock?13:25
   const car={tr:{kit:{id:lock?'suhua':mode,city:!mountain}},sp:buildSpec(habit,{}),spd:speed,fwd:speed,asst:MODES.normal.asst,wheelA:0,steerA:0,brk:0,ax:0,ay:0,aS:15}
   for(let i=0;i<=118;i++){
    const axis=lock?(i<6?0:i<75?lock:0):(mode==='beiyi'?-1:1)*(i<6?0:i<46?1:i<92?-1:0)
    car.beta=!parked&&!lock&&i>15&&i<59?-.24:0
    car.kd=car.beta?.96:0
    for(let j=0;j<4;j++){
     car.steerA+=Math.max(-7.5*DT,Math.min(7.5*DT,axis*reach(car)-car.steerA))
     rack(car,DT,axis,!!lock)
    }
    const t=i/60,road=habit==='okami'?2.28:0
    k.pose({habit,dt:1/60,driveTime:t,car,steer:steeringAngle(car),road,gesture:road||null,
      resetHands:i===0,ax:0,ay:0,a:0,b:0,posture:seatMotion(car,t,1/60)})
    // Include every exchange, even at the fastest angular velocity.
    const g=k.p.handL.geometry
    if(g.userData.driverStyle!==drivers.indexOf(habit)+1)throw Error('missing mesh '+habit)
    if(attr!==g.attributes){
     attr=g.attributes
     for(let j=0;j<gl.getParameter(gl.MAX_VERTEX_ATTRIBS);j++)gl.disableVertexAttribArray(j)
     bind(attr)
     count=attr.position.count
     out=new Float32Array(count*3)
     gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.STREAM_READ)
    }
    const m=k.U.rimInv.value.elements
    for(const hand of [k.p.handL,k.p.handR]){
     capture(hand,count,out)
     let min=1,gap=1,radial=1
     const side=hand===k.p.handL?-1:1
     const q=hand.material.uniforms.wheelAt.value
     const grip=parkingGrip(k.st,side,!k.shuffling)
     const hold=k.passHold?.[side<0?'left':'right']
     const check=hold?!(hold.release||hold.feed||hold.lift):!k.slipContact&&!grip.release
     if(lock&&i===63&&side===-lock&&!(hold?.reverse===1&&check))
      throw Error('no inside contact '+[habit,mode,i])
     if(hold?.reverse===1&&check){
      const dir=hand.material.uniforms.gripOut.value
      if(dir.x*q.x+dir.y*q.y>=0)throw Error('outward grip '+[habit,mode,i])
      insideHolds++
     }
     if(hold)grip.roll=0
     const target=Math.atan2(q.y,q.x)-grip.roll,ux=Math.cos(target),uy=Math.sin(target)
     for(let j=0;j<out.length;j+=3){
      const x=out[j],y=out[j+1],z=out[j+2]
      const a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[1]*x+m[5]*y+m[9]*z+m[13],d=m[2]*x+m[6]*y+m[10]*z+m[14]
      const dist=Math.hypot(Math.hypot(a,b)-k.h.RR,d)
      min=Math.min(min,dist)
      if(check&&dist<.0205&&a*ux+b*uy>0)gap=Math.min(gap,Math.abs(a*uy-b*ux))
      if(check&&a*ux+b*uy>0&&Math.abs(a*uy-b*ux)<.005)radial=Math.min(radial,dist)
     }
     if(check){
      // There must be skin within 5 mm of the loaded leather marker,
      // including when that marker is off the centre of the palm.
      if(!(gap<.005&&radial<.0205))throw Error('missed marker '+[habit,parked,i,side,grip.roll,gap,radial])
      markers++
      if(gap>maxGap){maxGap=gap;worst=[habit,parked,i,side,grip.roll]}
      maxRadial=Math.max(maxRadial,radial)
     }
     closest=Math.min(closest,min);if(!hold?.lift)furthest=Math.max(furthest,min)
     if(!(min>.01749&&(hold?.lift||min<.0205)))throw Error('live leather '+[habit,mode,i,side,min,hold?.lift])
     poses++;vertices+=count
    }
   }
  }
 }
 const error=gl.getError()
 if(error)throw Error('driver shader '+error)
 return {poses,vertices,closest,furthest,markers,insideHolds,maxGap,maxRadial,worst,error}
}
