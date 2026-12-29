// People behind the glass share the town's face atlas, hair, contours and
// daylight. The coach has a higher floor but uses the same rows of seats.
// One draw per range for all buses, even when they have different liveries.
import * as T from '../lib/three.module.min.js'
import {VCOM} from './glsl.js'

// name, eye position (metres in the body frame), jacket palette, face offset
const seats=[
 ['sitman',   3.496,1.751,-.74,0,1],
 ['sitlady',  1.938,1.685, .80,1,0],
 ['sitclerk',  .918,1.730,-.80,2,1],
 ['sitgirl',  -.102,1.670,-.80,0,3],
 ['sitman',  -1.122,1.720, .80,1,0],
 ['sitgranny',-1.122,1.664,-.80,0,1],
 ['situncle',-2.142,1.700, .80,2,2],
 ['sitlady', -4.182,1.675,-.80,3,2]
]
const VS=VCOM+`
uniform highp sampler2D uCar;
uniform float uTime,uFN;
// Bus: instance row, deck height. Other vehicles: row, y, x, z of neck.
in vec4 aRide;
in vec3 position,aUV;
in vec4 aN,aHair,aInk,aRig,aTile;
out vec4 vN,vHair;
out vec3 vP,vC,vE;
out float vSh;
flat out vec4 vF,vLook;
flat out int vM,vPt;
flat out vec2 vS;
vec4 row(int c){return texelFetch(uCar,ivec2(c,int(aRide.x+.5)),0);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 vec4 b=row(0),tilt=row(1);
 float seat=aRig.w,seed=fract(row(6).w*.328171+seat*.61803399);
 float phase=6.283185*seed,clock=uTime+phase*5.;
 float look=sin(.78*clock+phase)+.53*sin(.42*clock);
 float glance=smoothstep(.38,1.44,look)-smoothstep(.73,1.45,-look);
 float driver=1.-step(.5,seat);
 float blink=abs(fract(clock/(3.3+2.35*seed))-.5)*(3.3+2.35*seed);
 vLook=vec4(1.-smoothstep(.024,.102,blink),glance,0.,.1*max(.0,cos(.67*clock)));
 vec3 p=position,n=aN.xyz;
 if(aTile.w>.5){
  float pole=sign(aRig.z);
  float yaw=mix(.40*glance+pole*(.07+.12*sin(phase)),.105*glance+clamp(row(7).z,-.55,.55)*.46,driver);
  // A passenger follows the phone screen. Two at the windows
  // glance out at different times. The older man is dozing.
  float nod=mix(-.034+.048*cos(.92*clock+phase),.012*sin(2.2*clock),driver);
  if(seat==3.){
   nod-=.43-.33*smoothstep(.67,.97,sin(clock*.56));yaw=.17+.08*glance;
   vLook.y=.41;
  }else if(seat==6.){
   float doze=smoothstep(-.55,.21,sin(clock*.56));
   nod-=doze*.17;vLook.x=max(doze,vLook.x);yaw*=.42;
  }else if(seat==1.||seat==5.){
   yaw+=pole*.39*smoothstep(.03,.7,cos(.56*clock));
  }
  p-=aRig.xyz;
  mat2 a=turn(nod),c=turn(yaw);
  p.xy=a*p.xy;n.xy=a*n.xy;
  p.xz=c*p.xz;n.xz=c*n.xz;
  p+=aRig.xyz;
 }
 if(aRide.y>.9){
  // The waist and arms are part of the original body mesh.
  p=.88*p+vec3(aRide.z,aRide.y,aRide.w);
 }else{
  if(driver<.5){
   // Respond to the sprung body, ignoring a constant road grade or bank.
   vec2 load=clamp(tilt.xy-vec2(row(2).w,row(3).w),vec2(-.055),vec2(.055));
   float upper=smoothstep(.98,1.68,p.y);
   p.xz+=upper*load*(.47+.11*seed);
   p.y+=upper*(.003*sin(clock*1.55)-.15*length(load));
  }else if(aTile.w<-.5||p.x>3.62){
   // The driver rolls the wheel around its column. The palm stays on
   // the rim. Taper the movement down the sleeve towards the elbow.
   vec3 hub=vec3(3.95,1.385,-.74),axis=vec3(.78801,-.61566,0.);
   float turnBy=.50*tanh(4.*row(7).z)*(aTile.w<-.5?1.:smoothstep(3.62,3.86,p.x));
   float s=sin(turnBy),c=cos(turnBy);
   p-=hub;
   p=p*c+cross(axis,p)*s+axis*dot(p,axis)*(1.-c)+hub;
   n=n*c+cross(axis,n)*s+axis*dot(n,axis)*(1.-c);
  }
  p.y+=aRide.y;
 }
 mat2 roll=turn(-tilt.y),pitch=turn(tilt.x),dir=turn(b.w);
 p.yz=roll*p.yz;n.yz=roll*n.yz;
 p.xy=pitch*p.xy;n.xy=pitch*n.xy;
 p.xz=dir*p.xz;n.xz=dir*n.xz;
 vP=aUV;vN=vec4(n,aN.w);vHair=aHair;vC=aInk.rgb;
 vPt=int(aInk.w);vM=int(aTile.x);
 float face=seed>.54?aTile.z:aTile.y;
 vF=vec4(mod(face,uFN),floor(face/uFN),seed,0.);
 vE=vec3(.63,.589,.53);vS=vec2(-1.,.86);vSh=.14;
 place(b.xyz+p);
}`

function collar(X,Y,Z,add,skin,level){
 // The old neck shared vertices with the jaw. Fit a continuous,
 // tapered neck from inside the collar to the new pivot instead.
 const count=12
 let previous
 for(const [x,y,w,h,shade] of [[-.039,-.236,.072,.075,.55],[-.035,-.176,.066,.062,.72],
   [-.023,-.119,.059,.057,.65],[-.016,-.065,.065,.069,.59]]){
  const ring=[]
  for(let i=0;i<count;i++){
   const a=i*(Math.PI*2/count),c=Math.cos(a),s=Math.sin(a)
   ring.push(add([X+x+w*c,Y+y,Z+h*s],[c,.03,s,shade],[-h*s,y+1.2,x+w*c],skin,0,0,0,0))
  }
  if(previous)for(let i=0;i<count;i++){
   const j=(i+1)%count
   level.push(previous[i],ring[i],ring[j],previous[i],ring[j],previous[j])
  }
  previous=ring
 }
}

// Coordinates on the bus wheel in the plane of its rim. The original
// chassis already has the torus, but the hub needs to turn with the hands.
function spokes(add,level){
 const pad=[.027,.035,.046],alloy=[.18,.22,.25],ink=[.009,.012,.016]
 function vert(x,y,t,c,n=[0,0,1]){
  return add([3.95+.61566*y+.78801*t,1.385+.78801*y-.61566*t,-.74+x],
   [.61566*n[1]+.78801*n[2],.78801*n[1]-.61566*n[2],n[0],.84],[x,y,t],c,8,0,-1,0)
 }
 for(const a of [-.16,Math.PI+.16,Math.PI*1.5]){
  const c=Math.cos(a),s=Math.sin(a)
  const spoke=(r,w,t,k)=>vert(c*r-s*w,s*r+c*w,t,k)
  for(const side of [-1,1]){
   const k=side===-1?ink:pad
   const a=spoke(.045,-.035,side*.012,k),b=spoke(.045,.035,side*.012,k)
   const d=spoke(.219,.019,side*.007,k),e=spoke(.219,-.019,side*.007,k)
   level.push(a,b,d,a,d,e)
   const h=spoke(.092,.020,side*.013,alloy),i=spoke(.092,-.020,side*.013,alloy)
   const j=spoke(.15,-.015,side*.011,alloy),m=spoke(.15,.015,side*.011,alloy)
   level.push(h,i,j,h,j,m)
  }
 }
 let prev
 for(const [r,t,k] of [[.064,-.039,ink],[.077,-.028,pad],[.077,.018,pad],[.062,.030,ink]]){
  const ring=[]
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6
   ring.push(vert(r*Math.cos(a),r*Math.sin(a),t,k,[Math.cos(a),Math.sin(a),0]))
  }
  if(prev){
   for(let j=0;j<12;j++){
    const i=(j+1)%12
    level.push(prev[j],prev[i],ring[j],prev[i],ring[i],ring[j])
   }
  }
  prev=ring
 }
 for(const s of [-1,1]){
  const center=vert(0,0,s*.039,pad,[0,0,s])
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,b=(j+1)*Math.PI/6
   const edge=a=>vert(.065*Math.cos(a),.065*Math.sin(a),s<0?-.039:.03,pad,[0,0,s])
   level.push(center,edge(a),edge(b))
  }
 }
}

// Same local frame as the spokes. Measure along the rim in metres,
// maintaining a small hollow for the steering tube. The fingertips
// curl over the outside. The thumb returns on the driver's side.
function busHands(add,skin,level,coarse){
 const cos=Math.cos,sin=Math.sin
 for(const side of [-1,1]){
  function point(u,r,t,a,b,c,light){
   const angle=.43+u/.22,ca=cos(angle),sa=sin(angle)
   const x=side*ca*(.22+r),y=sa*(.22+r)
   const nx=side*(b*ca-a*sa),ny=b*sa+a*ca
   const p=[3.95+.61566*y+.78801*t,1.385+.78801*y-.61566*t,-.74+x]
   const n=[.61566*ny+.78801*c,.78801*ny-.61566*c,nx,light]
   return add(p,n,[u,r,t],skin,0,0,-1,0)
  }
  function strip(rows,count){
   let prev
   for(const [u,r,t,w,d,angle,light] of rows){
    const A=cos(angle),B=sin(angle),ring=[]
    for(let j=0;j<count;j++){
     const a=j*2*Math.PI/count,c=cos(a),s=sin(a)
     const k=1/Math.hypot(d*c,w*s)
     ring.push(point(u+w*c,r+d*s*A,t+d*s*B,d*c*k,w*s*A*k,w*s*B*k,light))
    }
    if(prev)for(let j=0;j<count;j++){
     const i=(j+1)%count
     level.push(prev[j],prev[i],ring[i],prev[j],ring[i],ring[j])
    }
    prev=ring
   }
  }
  strip([
   [-.026,.010,-.080,.030,.026,-.2,.64],
   [-.011,.012,-.057,.038,.024,-.51,.77],
   [-.003,.020,-.036,.043,.017,-.79,.87],
   [.000,.029,-.017,.041,.012,-.45,.94],
   [.000,.029,-.005,.038,.008,-.19,.92],
  ],coarse?6:10)
  // The second LOD keeps a separate thumb and a single curved grip.
  for(let j=0;j<(coarse?1:4);j++){
   const root=coarse?0:[.030,.0096,-.0106,-.0294][j]
   const size=coarse?.009:[.0095,.0099,.0093,.0083][j]
   const rows=[]
   for(const [arc,k,shade] of [
    [-.48,.97,.84],[.03,1,.98],[.62,1,.96],[1.18,.96,.91],
    [1.78,.89,.81],[2.32,.86,.75],[2.73,.75,.67],[2.91,.29,.6]
   ]){
    const a=arc*[.97,1.03,.96,.81][j],r=.0271
    rows.push([root-.002*a,r*cos(a),r*sin(a),coarse?.037*k:size*k,size*k,a,shade])
   }
   strip(rows,coarse?5:6)
  }
  strip([
   [.014,-.002,-.047,.015,.014,-1.21,.8],
   [.026,-.016,-.034,.014,.013,-1.75,.88],
   [.032,-.026,-.019,.012,.011,-2.47,.94],
   [.034,-.031,-.005,.011,.011,-2.95,.91],
   [.034,-.032,.002,.007,.005,-3.22,.74]
  ],coarse?4:7)
 }
}

// Keep the original driver's jacket, lapels and belt. Omit the two
// mitten shapes and rebuild the cuffs just shy of the rim.
function uniform(mesh,mats,add,skin,level,coarse){
 const {position:P,aN:N}=mesh.geometry.attributes,I=mesh.geometry.index.array
 const s=mesh.matrix.elements[0],ids=new Map()
 const cloth={suit:[.051,.101,.194],leather:[.013,.018,.029],white:[.86,.87,.85],metal:[.38,.39,.42]}
 for(let i=mesh.frame;i<I.length;i+=3){
  const a=I[i],b=I[i+1],c=I[i+2]
  const x=(P.getX(a)+P.getX(b)+P.getX(c))*s/3
  if(x<3)continue
  const y=(P.getY(a)+P.getY(b)+P.getY(c))*s/3
  const mat=mats[P.getW(a)]
  if(!cloth[mat])continue
  if(x<3.75&&y>1.613&&mat!=='suit')continue
  const tone=cloth[mat]
  for(const k of [a,b,c]){
   if(!ids.has(k)){
    const p=[P.getX(k)*s,P.getY(k)*s,P.getZ(k)*s]
    const n=[N.getX(k),N.getY(k),N.getZ(k),Math.abs(N.getW(k))]
    if(p[0]>3.8){
     const t=(p[0]-3.95)*.78801-(p[1]-1.385)*.61566
     const shorten=smooth(-.14,-.020,t)*.027
     p[0]-=.78801*shorten;p[1]+=.61566*shorten
    }
    const uv=[-.74-p[2],p[1]-.55,p[0]-3.47]
    ids.set(k,add(p,n,uv,tone,8,0,0,0,0))
   }
   level.push(ids.get(k))
  }
 }
 spokes(add,level)
 busHands(add,skin,level,coarse)
 const patch=(c,...pts)=>{
  const [a,b,d,e]=pts.map(([x,y,z])=>add([x,y,z-.74],[.92,.39,0,.80],[-z,y-.55,x-3.47],c,8,0,0,0))
  level.push(a,b,d)
  if(e!==undefined)level.push(d,e,a)
 }
 for(const i of [-1,1]){
  patch(cloth.white,[3.539,1.572,.010*i],[3.526,1.583,.069*i],[3.561,1.529,.046*i])
 }
 const silk=[.028,.056,.124]
 patch(silk,[3.539,1.57,-.018],[3.539,1.57,.018],[3.555,1.545,.010],[3.555,1.545,-.010])
 patch(silk,[3.555,1.545,-.010],[3.555,1.545,.010],[3.579,1.493,.019],[3.579,1.493,-.019])
 patch(silk,[3.579,1.493,-.019],[3.579,1.493,.019],[3.588,1.443,0])
}

// Ease the raised conversational forearm down onto the strap. Rotate
// around the elbow, leaving the sleeve attached to the shoulder.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function fold(id,group,p,n){
 if(group!==3&&group!==4)return
 const [x,y,z]=p
 let lower=0,tuck=0
 if(id==='sitman'){
  if(group===4){lower=.28;tuck=-.13}
  else{lower=.055;tuck=-.034}
 }else if(id==='sitlady'||id==='sitclerk'){
  if(group===4){lower=id==='sitclerk'?.57:.42;tuck=.44}
  else{
   // Let the lower hand wrap the front corner of the case. The
   // original forearm rests underneath a much smaller table prop.
   p[2]+=.047*smooth(.062,.248,z)
   lower=-.21
  }
 }else return
 const w=smooth(.016,.16,z)
 if(!w)return
 const rot=(p,i,j,a,u,v)=>{
  const c=Math.cos(a),s=Math.sin(a),a0=p[i]-u,a1=p[j]-v
  p[i]=u+c*a0-s*a1;p[j]=v+c*a1+s*a0
  const b0=n[i],b1=n[j];n[i]=c*b0-s*b1;n[j]=c*b1+s*b0
 }
 rot(p,2,1,-lower*w,.043,.70)
 rot(p,2,0,-tuck*w,.043,.21)
}

// The seated-town pack includes a bowl with the lunch gesture.
// Replace it with a fitted satchel. Each hand lands on the top fold.
function satchel(id,emit){
 const man=id==='sitman',h=id==='sitclerk'?.742:man?.78:.784
 const m=man?[.072,.084,.12]:id==='sitlady'?[.29,.109,.06]:[.043,.067,.09]
 const leather=[.038,.026,.024],stitch=[.57,.38,.18]
 const part=(x,y,z,w,t,d,c)=>{
  const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
  for(const [i,j,k,l] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]]){
   emit([i,j,k,l].map(index=>{
    const [a,b,f]=corners[index]
    return [x+w*a-.008*b*a,y+t*b,z+d*f-.024*b]
   }),c)
  }
 }
 part(0,(.593+h)/2,.223,.149,(h-.593)/2,.049,m)
 part(0,h-.038,.264,.152,.039,.016,m.map(k=>k*.72))
 part(0,h-.079,.29,.144,.003,.003,leather)
 part(-.012,h-.069,.297,.016,.009,.005,stitch)
}
export function seatedBatch(source,bus,mats,j,cap,carTexture,motorist=null){
 const xyz=[],norm=[],uv=[],ink=[],tile=[],rig=[],hair=[],tri=[]
 const {uTone,uFc,uFN,uFabric,uTime}=source.uniforms
 const layout=motorist?[[motorist,0,0,0,0,0]]:seats
 for(let row=0;row<layout.length;row++){
  const [id,x,y,z,palette,face]=layout[row],driver=row===0
  const lod=driver?j:j+1
  const {a,q,shape,faces}=source.at(id,lod)
  const {position:P,aN:N,aG:G,aHair:H}=q.attributes
  const I=q.index.array,sc=a.l[lod].sc
  const skin=uTone.value[a.skin[palette%a.skin.length]].toArray()
  const dark=uTone.value[5+a.hair].toArray()
  const add=(p,n,flat,color,m,pt,head,h,k)=>{
   const i=xyz.length/3
   xyz.push(...p);norm.push(...n);uv.push(...flat);ink.push(...color,pt)
   tile.push(m,faces[face%faces.length],faces[(face+1)%faces.length],head)
   rig.push(x-.021,y-.107,z,row)
   if(h)hair.push(h[k],h[k+1],h[k+2],h[k+3])
   else hair.push(0,0,0,0)
   return i
  }
  if(driver){
   collar(x,y,z,add,skin,tri)
   if(!motorist)uniform(bus[j],mats,add,skin,tri,j)
  }
  const size=(y-.925)/.76
  const fit=([X,Y,Z])=>[x+Z-a.head[2],.925+(Y-.44)*(Y>.44?size:1.08),z-X]
  if(!driver&&/^(sitman|sitlady|sitclerk)$/.test(id))satchel(id,(face,color)=>{
   const q=face.map(fit),v=new T.Vector3()
   v.fromArray(q[1]).sub(new T.Vector3().fromArray(q[0])).cross(new T.Vector3().fromArray(q[2]).sub(new T.Vector3().fromArray(q[0]))).normalize()
   const [a,b,c,d]=q.map((p,i)=>add(p,[v.x,v.y,v.z,.78],face[i],color,8,0,0,0))
   tri.push(a,b,c,a,c,d)
  })
  const map=new Int32Array(P.count).fill(-1)
  for(let i=0;i<I.length;i+=3){
   if(driver&&G.array[4*I[i]]!==5)continue
   if(id==='sitman'&&G.array[4*I[i]]===0&&P.getW(I[i])===10)continue
   for(let u=0;u<3;u++){
    const k=I[i+u],v=k*4
    if(map[k]===-1){
     const m=P.array[v+3],head=G.array[v]===5
     const X=P.getX(k)*sc,Y=P.getY(k)*sc,Z=P.getZ(k)*sc-a.head[2]
     // A fixed seat cushion, slightly different spine heights.
     const joint=[X,Y,Z+a.head[2]],normal=[N.getX(k),N.getY(k),N.getZ(k)]
     if(!head)fold(id,G.array[v],joint,normal)
     const p=head?[x+Z*shape[2],y+(Y-1.2)*shape[1]-(driver?0:shape[3]),z-X*shape[0]]:fit(joint)
     const n=[normal[2],normal[1],-normal[0],N.getW(k)]
     const c=a.pal[palette][m]||[0,0,0,0],shade=G.array[v+3]/200
     let color=(m<=1?skin:c.slice(0,3).map(t=>(t/255)**2.2)).map(t=>t*shade)
     let pt=head&&m===0?-1:c[3]
     if(m===2||m===12){
      const strand=head&&G.array[v+2]>188,h=G.array[v+3]/255
      const bright=dark[0]+dark[1]+dark[2]>.24
      color=dark
      if(strand){
       pt=-2
       color=dark.map((t,i)=>m===2?(t+(bright?0:.016))*(.23+1.47*h*h):
        h<.4?t*.28:t+((bright?[.74,.73,.7]:[.17,.161,.184])[i]-t)*(.67*h-.21))
      }else if(m===12)color=dark.map(t=>bright?t*.34:t*1.6+.055)
     }
     map[k]=add(p,n,[X,Y,Z+.024],color,m,pt,+head,H.array,v)
    }
    tri.push(map[k])
   }
  }
 }
 const g=new T.InstancedBufferGeometry()
 const attr=(name,a,n)=>g.setAttribute(name,new T.Float32BufferAttribute(a,n))
 attr('position',xyz,3);attr('aN',norm,4);attr('aUV',uv,3)
 attr('aRig',rig,4);attr('aInk',ink,4);attr('aTile',tile,4)
 g.setAttribute('aHair',new T.Uint8BufferAttribute(hair,4,true))
 g.setIndex(tri);g.instanceCount=0
 const stride=motorist?4:2
 g.setAttribute('aRide',new T.InstancedBufferAttribute(new Float32Array(stride*cap),stride).setUsage(T.DynamicDrawUsage))
 const uniforms={...source.uniforms,uCar:carTexture,uFc,uFN,uFabric,uTime,uNear:{value:j?0:1},
  uHd:{value:new T.Vector3(0,1.2,.024)},uCut:{value:new T.Vector4(0,0,0,0)},
  uRange:{value:new T.Vector4(130,130,130,130)}}
 const mesh=new T.Mesh(g,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms,
  side:T.DoubleSide,vertexShader:VS,fragmentShader:source.fragment}))
 mesh.name=motorist?'driver-'+motorist+'-'+j:'bus-seats-'+j
 mesh.frustumCulled=false;mesh.matrixAutoUpdate=false
 mesh.visible=false;mesh.n=0
 return mesh
}

// Replace the permanently modelled destination with a single LED panel.
// The face and the painted side of the bus sample one route in the atlas.
export function localBoard(id){
 return id==='nfa'?['紅2　南方澳','蘇澳火車站 → 漁港']:
  id==='tp'?['紅2　市區循環','台北　市區公車']:['紅2　區間接駁','沿線各站停靠']
}
// The decimator joined opposite edges of the round grip at medium
// distance. One 60-degree chord passed straight through a turning hand.
// Only replace that decimated tube, leaving a chassis even with no driver.
function restoreTube(g,scale,black,retained){
 const xyz=[],norm=[],n=28,k=6,base=g.attributes.position.count
 for(let i=0;i<n;i++)for(let j=0;j<k;j++){
  const a=i*2*Math.PI/n,b=(j+.5)*2*Math.PI/k
  const c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b)
  const r=.22+.014*u,y=r*s,t=.014*v
  xyz.push(Math.round((3.95+.61566*y+.78801*t)/scale),
   Math.round((1.385+.78801*y-.61566*t)/scale),Math.round((-.74+r*c)/scale),black)
  norm.push(Math.round(127*(.61566*u*s+.78801*v)),Math.round(127*(.78801*u*s-.61566*v)),
   Math.round(127*u*c),116)
  const x=base+i*k,z=base+(i+1)%n*k,h=(j+1)%k
  retained.push(x+j,z+j,x+h,x+h,z+j,z+h)
 }
 function extend(key,data){
  const a=g.attributes[key],b=new a.array.constructor(a.array.length+data.length)
  b.set(a.array);b.set(data,a.array.length)
  g.setAttribute(key,new T.BufferAttribute(b,4,a.normalized))
 }
 extend('position',xyz)
 extend('aN',norm)
}
export function busFrame(mesh,mats,l,mid){
 const geo=mesh.geometry,P=geo.attributes.position,I=geo.index.array
 if(!l.frame)return
 const cloth=mats.indexOf('cloth'),led=mats.indexOf('led')
 const retained=[],corners=[],black=mats.indexOf('black')
 let tube=false
 for(let k=0;k<l.frame;k+=3){
  const i=I[k],m=P.getW(i)
  // Two old dark torsos were exported with the chassis, even on empty
  // buses. Blue cushions and backs use a separate material (cloth2).
  if(m===cloth)continue
  if(mid&&m===black&&Math.hypot(P.getX(i)*l.sc-3.95,P.getY(i)*l.sc-1.385,P.getZ(i)*l.sc+.74)<.24){
   tube=true
   continue
  }
  if(m===led&&P.getX(i)*l.sc>5.21){
   if(corners.length<4)for(let j=k;j<k+3;j++)if(!corners.includes(I[j]))corners.push(I[j])
   continue
  }
  retained.push(i,I[k+1],I[k+2])
 }
 if(corners.length>=4){
  const p=P.clone(),n=geo.attributes.aN.clone()
  for(let j=0;j<4;j++){
   const i=corners[j]
   p.setXYZ(i,Math.round(5.22/l.sc),Math.round((j<2?2.367:2.591)/l.sc),Math.round((j===0||j===3?.85:-.85)/l.sc))
   n.setXYZW(i,1,0,0,1)
  }
  geo.setAttribute('position',p);geo.setAttribute('aN',n)
  const [a,b,c,d]=corners
  retained.push(a,b,c,a,c,d)
 }
 if(tube)restoreTube(geo,l.sc,black,retained)
 mesh.frame=retained.length
 const result=new I.constructor(mesh.frame+I.length-l.frame)
 result.set(retained);result.set(I.subarray(l.frame),mesh.frame)
 geo.setIndex(new T.BufferAttribute(result,1))
}

// In the local frame of each street chassis, metres. Taxi, police car and
// sedan share a seat; the flatbeds and tankers share a different cab.
// Don't derive this from vehicle length (the cargo can overhang the cab).
const car=[-.433,1.195,-.36],utility=[-.411,1.327,-.36],van=[.4,1.311,-.36]
const light=[.933,1.372,-.36],heavy=[2.819,2.175,-.525]
export const driverSeat={
 sedan:car,taxi:car,police:car,suv:utility,pickup:utility,hatch:[-.441,1.169,-.36],
 van,amb:van,truck:light,reefer:light,veg:light,canvas:light,
 garbage:heavy,dumper:heavy,reeferL:heavy,lorry:heavy,mixer:heavy,container:heavy,
 farm:[-.024,1.437,0]
}
const cast=['sitman','sitlady','sitclerk','situncle']
export function driverStyle(kind,number){
 // A driver doesn't change when cars swap draw order on the road.
 const pick=Math.imul(number^0xb519,0x9e3779b1)>>>30
 return kind==='farm'?3:kind==='police'||kind==='amb'?pick&1:pick
}
export function driverBatches(source,carTexture){
 return [0,1].flatMap(j=>cast.map(id=>source.at(id,j)?
  seatedBatch(source,null,null,j,8,carTexture,id):null))
}
