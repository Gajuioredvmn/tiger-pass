// People behind the glass share the town's face atlas, hair, contours and
// daylight. The coach has a higher floor but uses the same rows of seats.
// One draw per range for all buses, even when they have different liveries.
import * as T from '../lib/three.module.min.js'
import {wheelHands} from './street-grip.js'
import {passengerGrip,satchel} from './passenger-grip.js'
import {VCOM} from './glsl.js'
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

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
// A single window seat can briefly notice a person walking by. The
// reader, sleeping passenger and driver keep their own business. Measure
// from the player, not from the camera orbiting several metres behind.
function sightline(w,b,c,s,side,dx,dz,seatX){
 const path=Math.hypot(dx,dz)
 const steps=Math.ceil(path/.23),outer=side*1.41
 const x0=b.x+c*(seatX-b.K.x0)-s*outer,z0=b.z+s*(seatX-b.K.x0)+c*outer
 const vx=c*dx-s*dz,vz=s*dx+c*dz
 for(let j=0;j<steps;j++){
  const x=x0+vx*j/steps,z=z0+vz*j/steps
  if(!w.people.clear(x,z,.04,w.body.y))return false
 }
 // A person standing in the way also hides the passer-by.
 for(const p of w.people.close){
  if(Math.abs(p.y-w.body.y)>.58)continue
  const x=p.x-x0,z=p.z-z0
  const a=vx*x+vz*z
  if(a>0&&a<path*path&&Math.abs(x*vz-z*vx)<path*p.radius)return false
 }
 return true
}

// Share one short glance per visit, with a quiet interval even when
// someone waits right at the glass. The bus and the pedestrian keep
// moving independently. The last two instance values are head cues.
export function lookOutside(mem,b,w,c,s,t,ride,index,row){
 ride.setXYZW(index,row,b.kind==='coach'?.30:0,0,0)
 const p=w?.body
 const state=mem.get(b)
 if(state&&state.weight===0&&t>=state.start+1.57&&t<state.until)return
 let watch=0,angle=0
 if(p?.man&&!w.enter&&!w.leaving&&!w.done&&w.people&&Math.abs(b.v)<2.4&&
    Math.abs(p.y-b.y)<.72){
  const dx=p.x-b.x,dz=p.z-b.z
  const x=dx*c+dz*s+b.K.x0,z=dz*c-dx*s
  const side=z>0?1:-1,seatX=seats[side>0?1:5][1]
  const along=x-seatX,away=Math.abs(z)
  // Beside the window or approaching it. Don't crank the neck
  // backwards to follow somebody who is already behind the seat.
  if(away>1.46&&away<4&&along>-.7&&along<2.4&&
     (!state||state.until<=t||state.side===side&&t-state.start<1.57)&&
     sightline(w,b,c,s,side,along,z-side*1.41,seatX)){
   watch=side
   angle=Math.min(1.10,Math.atan2(away-.8,Math.max(.18,along))*.82)
  }
 }
 if(!watch&&!state)return
 const q=state||{start:-20,until:-1,weight:0,last:t}
 if(!state)mem.set(b,q)
 if(watch&&t>=q.until){
  q.side=watch;q.start=t;q.until=t+8+(b.no%11)*.32;q.angle=angle
 }
 const h=t-q.last
 q.last=t
 if(h<0||h>.24)q.weight=0
 const age=t-q.start
 if(watch&&watch===q.side&&age>=0&&age<1.57){
  const f=smooth(.12,.51,age)*(1-smooth(.91,1.57,age))
  q.weight=Math.min(f,q.weight+3.9*Math.max(0,h))
  q.angle+=(angle-q.angle)*(1-Math.exp(-14*Math.max(0,h)))
 }else{
  q.weight*=Math.exp(-11*Math.max(0,h))
  if(q.weight<.001)q.weight=0
 }
 if(q.weight>.001){ride.setZ(index,q.side*q.weight);ride.setW(index,q.angle)}
}

const VS=VCOM+`
uniform highp sampler2D uCar;
uniform float uTime,uFN;
// Bus: row, deck height, signed glance and angle. Cars: row, y, x, z of neck.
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
 // Only the sprung part, with road pitch and bank subtracted.
 vec2 load=clamp(tilt.xy-vec2(row(2).w,row(3).w),vec2(-.055),vec2(.055));
 if(aTile.w>.5){
  float pole=sign(aRig.z);
  float yaw=mix(.40*glance+pole*(.07+.12*sin(phase)),.105*glance+clamp(row(7).z,-.55,.55)*.46,driver);
  // A passenger follows the phone screen. Two at the windows
  // glance out at different times. The older man is dozing.
  float nod=mix(-.034+.048*cos(.92*clock+phase),.012*sin(2.2*clock),driver);
  if(driver>.5&&aRide.y<.9){
   // The bus seat is much higher than a rider's eye line. Aim the
   // driver's gaze down the road, checking a side mirror only briefly.
   float check=smoothstep(.89,.99,sin(.56*clock+.23*sin(phase+.3*clock)));
   float side=sin(.21*clock)<0.?-1.:1.;
   float steer=clamp(row(7).z*2.,-.68,.68);
   yaw=.018*glance+.29*steer+side*.18*check;
   nod-=.178+.026*check+.014*abs(steer);
   vLook.y=clamp(.13*glance-.62*steer-side*.63*check,-.77,.77);
  }else if(seat==3.){
   float check=smoothstep(.67,.97,sin(clock*.56));
   nod-=.43-.33*check;
   // Look down and across the aisle at her left hand, then up at
   // the next stop. Her left is -Z here, as it is for the driver.
   yaw=mix(-.25+.032*sin(clock*1.4),pole*.31,check);
   vLook.y=mix(.38,.55,check);
  }else if(seat==6.){
   float doze=smoothstep(-.55,.21,sin(clock*.56));
   nod-=doze*.17;vLook.x=max(doze,vLook.x);yaw*=.42;
  }else if(seat==1.||seat==5.){
   yaw+=pole*.39*smoothstep(.03,.7,cos(.56*clock));
   float greeting=max(0.,pole*aRide.z);
   yaw=mix(yaw,pole*aRide.w,greeting);
   nod=mix(nod,-.135-.08*aRide.y,greeting);
   vLook.y=mix(vLook.y,-pole*.72,greeting);
   vLook.w+=.31*greeting;
  }
  // With the nose down, heads pitch slightly forward. Drivers
  // anticipate braking, passengers react more, especially the dozer.
  nod+=load.x*(seat==6.?1.2:mix(.86,.36,driver));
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
   float handset=aTile.w< -1.5?smoothstep(.10,.19,aUV.z):0.;
   if(handset>0.){
    // A brief lift to read. Ease the rotation in from the elbow.
    float focus=1.-smoothstep(.67,.97,sin(clock*.56));
    mat2 angle=turn((.15*focus+.024*sin(1.64*clock))*handset);
    vec2 pivot=vec2(aRig.x+.046,1.185);
    p.xy=pivot+angle*(p.xy-pivot);
    n.xy=angle*n.xy;
   }
   // On braking the nose dips (negative X pitch). The passenger
   // goes forward relative to the seat and to the outside of a bend.
   float upper=smoothstep(.98,1.68,mix(p.y,1.335,handset));
   p.xz-=upper*load*(.47+.11*seed);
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
 wheelHands(add,skin,level,coarse)
 const patch=(c,...pts)=>{
  const [a,b,d,e]=pts.map(([x,y,z])=>add([x,y,z-.74],[.92,.39,0,.80],[-z,y-.55,x-3.47],c,8,0,0,0))
  level.push(a,b,d)
  if(e!==undefined)level.push(d,e,a)
 }
 for(const i of [-1,1]){
  patch(cloth.white,[3.539,1.572,.010*i],[3.526,1.583,.069*i],[3.561,1.529,.046*i])
 }
 if(!coarse){
  // A driver's work jacket: stitched lapels, shoulder tabs, and
  // an enamel badge slipped over the breast pocket. Positions follow
  // the curved shirt front. The diagonal belt passes on the other side.
  const lapel=[.032,.067,.128],seam=[.068,.129,.218]
  const brass=[.62,.43,.18],thread=[.21,.315,.45]
  for(const i of [-1,1]){
   patch(lapel,[3.529,1.581,.069*i],[3.511,1.55,.108*i],[3.541,1.538,.081*i],[3.574,1.441,.018*i])
   patch(seam,[3.541,1.538,.081*i],[3.535,1.526,.100*i],[3.574,1.441,.018*i])
   patch(thread,[3.541,1.538,.081*i],[3.541,1.538,.086*i],[3.575,1.441,.018*i])
   patch(lapel,[3.511,1.567,.098*i],[3.482,1.561,.161*i],[3.505,1.553,.157*i],[3.530,1.56,.094*i])
   patch(brass,[3.525,1.566,.106*i],[3.521,1.565,.117*i],[3.526,1.558,.117*i],[3.530,1.559,.105*i])
  }
  const id=(c,y1,y2,z1,z2,d)=>{
   const v=(y,z)=>[3.548+.22*(1.5-y)+.21*(z+.09)+d,y,z]
   patch(c,v(y1,z1),v(y1,z2),v(y2,z2),v(y2,z1))
  }
  id(lapel,1.47,1.446,-.126,-.048,.002)
  id(thread,1.47,1.466,-.126,-.048,.004)
  id(lapel,1.505,1.474,-.124,-.059,.004)
  id(brass,1.502,1.478,-.121,-.062,.006)
  id(lapel,1.499,1.481,-.118,-.065,.008)
  id(cloth.white,1.494,1.487,-.090,-.071,.010)
  id(brass,1.496,1.484,-.111,-.098,.010)
 }
 const silk=[.028,.056,.124]
 patch(silk,[3.539,1.57,-.018],[3.539,1.57,.018],[3.555,1.545,.010],[3.555,1.545,-.010])
 patch(silk,[3.555,1.545,-.010],[3.555,1.545,.010],[3.579,1.493,.019],[3.579,1.493,-.019])
 patch(silk,[3.579,1.493,-.019],[3.579,1.493,.019],[3.588,1.443,0])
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
  const bag=!driver&&/^(sitman|sitlady|sitclerk)$/.test(id)
  const hands=!driver&&(bag||id==='sitgirl')
  if(hands)passengerGrip(id,(p,n,m,light,moving)=>{
   const point=[p.x*.001,p.y*.001,p.z*.001]
   const color=(m===0?skin:m===9?[.014,.018,.033]:[.62,.915,1.]).map(t=>t*light)
   return add(fit(point),[n.z,n.y,-n.x,.93],point,color,m,0,moving?-2:-.25)
  },tri,j)
  if(bag)satchel(id,(face,color)=>{
   const q=face.map(fit),v=new T.Vector3()
   v.fromArray(q[1]).sub(new T.Vector3().fromArray(q[0])).cross(new T.Vector3().fromArray(q[2]).sub(new T.Vector3().fromArray(q[0]))).normalize()
   const [a,b,c,d]=q.map((p,i)=>add(p,[v.x,v.y,v.z,.78],face[i],color,8,0,0,0))
   tri.push(a,b,c,a,c,d)
  },j)
  const portrait=!driver&&!j&&source.seatedFace(id)
  if(portrait){
   const start=xyz.length/3
   for(const [X,Y,Z,nx,ny,nz,ao,shade] of portrait.face){
    add([x+Z*shape[2],y+(Y-1.2)*shape[1]-shape[3],z-X*shape[0]],
     [nz,ny,-nx,ao],[X,Y,Z+.024],skin.map(c=>c*shade),1,0,1,0)
   }
   for(const k of portrait.tri)tri.push(start+k)
  }
  const map=new Int32Array(P.count).fill(-1)
  for(let i=0;i<I.length;i+=3){
   if(driver&&G.array[4*I[i]]!==5)continue
   const group=G.array[4*I[i]],material=P.getW(I[i])
   // Discard ink drawn for the old food-prop silhouette as well.
   if(portrait&&(group===5&&material===1||group!==5&&material===11))continue
   if(id==='sitman'&&group===0&&(material===10||material===9))continue
   if(hands&&(group===3||group===4)&&(material===0||material===9||material===10))continue
   // Closed chassis. Trade hidden shoe detail for the fingers visible
   // through the glass. Keep the entire front row and the lap under
   // the reader's hand. Back rows are occluded by the rail and seats.
   const threshold=row===3&&material===4?.51:.601
   if(!driver&&row!==1&&Math.max(P.getY(I[i]),P.getY(I[i+1]),P.getY(I[i+2]))*sc<threshold)continue
   for(let u=0;u<3;u++){
    const k=I[i+u],v=k*4
    if(map[k]===-1){
     const m=P.array[v+3],head=G.array[v]===5
     const X=P.getX(k)*sc,Y=P.getY(k)*sc,Z=P.getZ(k)*sc-a.head[2]
     // A fixed seat cushion, slightly different spine heights.
     const joint=[X,Y,Z+a.head[2]],normal=[N.getX(k),N.getY(k),N.getZ(k)]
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
 g.setAttribute('aRide',new T.InstancedBufferAttribute(new Float32Array(4*cap),4).setUsage(T.DynamicDrawUsage))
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
// Fit the wheel directly to the chassis so even empty buses keep it.
function restoreTube(g,scale,black,retained,lift){
 const xyz=[],norm=[],n=28,k=6,base=g.attributes.position.count
 for(let i=0;i<n;i++)for(let j=0;j<k;j++){
  const a=i*2*Math.PI/n,b=(j+.5)*2*Math.PI/k
  const c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b)
  const r=.22+.014*u,y=r*s,t=.014*v
  xyz.push(Math.round((3.95+.61566*y+.78801*t)/scale),
   Math.round((1.385+lift+.78801*y-.61566*t)/scale),Math.round((-.74+r*c)/scale),black)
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
export function busFrame(mesh,mats,l,mid,coach=false){
 const geo=mesh.geometry,P=geo.attributes.position,I=geo.index.array
 if(!l.frame)return
 const cloth=mats.indexOf('cloth'),led=mats.indexOf('led')
 const retained=[],corners=[],black=mats.indexOf('black')
 const shirt=mats.indexOf(coach?'paint':'white'),lift=coach?.30:0
 // These six pieces (body, collar, both sleeves and forearms) were
 // exported as white bodywork on the bus and livery on the coach.
 // Bound all three vertices, preserving window pillars, rails and trim.
 const inShirt=i=>Math.abs(P.getX(i)*l.sc+.05)<.22&&
  Math.abs(P.getZ(i)*l.sc+.80)<.35&&Math.abs(P.getY(i)*l.sc-1.31)<.47
 let tube=false
 for(let k=0;k<l.frame;k+=3){
  const i=I[k],m=P.getW(i)
  // Two old dark torsos were exported with the chassis, even on empty
  // buses. Blue cushions and backs use a separate material (cloth2).
  if(m===cloth||m===shirt&&inShirt(i)&&inShirt(I[k+1])&&inShirt(I[k+2]))continue
  // The coach conversion lifted the top of the rim by .30 m and
  // stretched its lower arc. Restore its circle at both distances.
  if((mid||coach)&&m===black&&Math.hypot(P.getX(i)*l.sc-3.95,
    P.getY(i)*l.sc-1.385-lift,P.getZ(i)*l.sc+.74)<.30){
   tube=true
   continue
  }
  if(!coach&&m===led&&P.getX(i)*l.sc>5.21){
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
 if(tube)restoreTube(geo,l.sc,black,retained,lift)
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
export function driverTones(seats,tones){
 for(let i=0;i<cast.length;i++){
  const actor=seats.at(cast[i],0)?.a
  if(actor)tones[i].copy(seats.uniforms.uTone.value[actor.skin[0]])
 }
}
export function driverStyle(kind,number){
 // A driver doesn't change when cars swap draw order on the road.
 const pick=Math.imul(number^0xb519,0x9e3779b1)>>>30
 return kind==='farm'?3:kind==='police'||kind==='amb'?pick&1:pick
}
export function driverBatches(source,carTexture){
 return [0,1].flatMap(j=>cast.map(id=>source.at(id,j)?
  seatedBatch(source,null,null,j,8,carTexture,id):null))
}
