import {HairSweep,scalpMap} from './hair-sweep.js'
import {parsePack} from './pack.js'
import {portrait,fitProfile} from './town-head.js'
// The silhouette is drawn in head space, in millimetres. A guide describes
// a parting, the sweep down the skull, and where that lock leaves the head.
// Head-space axes are +z towards the face, +y up. Angles on the pattern
// start at the brow and go round to the nape. The hands and neck keep the
// exact same weights as before. The colour and shadow passes share a mesh.
const {sin,cos,max,min,sign,abs,round,sqrt,PI}=Math
const rad=PI/180
const sat=x=>max(0,min(1,x))
const smooth=t=>t*t*(3-2*t)
const rise=(a,b,t)=>smooth(sat((t-a)/(b-a)))
const mix=(a,b,t)=>a+(b-a)*t
const arc=(a,b,c,t)=>mix(mix(a,b,t),mix(b,c,t),t)
const cubic=(a,b,c,d,t)=>mix(arc(a,b,c,t),arc(b,c,d,t),t)

// Forelocks are ordered from the left temple to the right. Each group
// follows a common line, with a few spaces for an eyebrow or the part.
// [start bearing, control bearing, tip bearing, tip height, width, lift]
const fringe={
 boy:[
  [-26,-61,-65,7,25,7],[-21,-46,-54,18,29,8],[-18,-43,-39,24,23,9],
  [-10,-28,-34,11,20,6],[-8,-12,-22,22,28,9],[-5,-16,-7,10,22,8],
  [-3,0,6,30,26,10],[-3,9,20,16,32,12],[9,28,34,28,28,8],
  [22,45,41,20,23,8],[24,56,58,13,29,8],[34,55,67,-22,19,5]],
 clerk:[
  [-7,-48,-64,11,28,6],[-2,-25,-55,27,34,10],
  [8,-4,-37,23,38,10],[10,2,-22,29,30,10],[15,17,-12,38,18,7],
  [19,38,52,35,30,9],[24,48,65,11,31,8],[40,55,67,-10,17,6]],
 courier:[
  [-45,-62,-72,13,22,8],[-42,-41,-64,27,36,16],[-19,-25,-48,28,37,13],
  [-9,11,-25,31,29,15],[-5,18,1,47,23,18],[11,32,22,23,27,11],
  [20,28,41,44,35,14],[36,41,58,20,28,10],[46,59,70,5,24,11]],
 girl:[
  [-34,-53,-59,18,19,7],[-31,-49,-43,30,26,4],[-20,-34,-34,24,19,7],
  [-15,-21,-23,25,27,6],[-12,-19,-9,18,16,7],[-9,-5,4,28,27,8],
  [-6,2,17,22,30,9],[1,20,29,27,25,7],[10,32,39,22,23,7],
  [22,44,53,32,31,5],[31,52,61,5,17,7]],
 lady:[
  [-28,-52,-61,1,28,6],[-26,-39,-52,24,29,10],[-13,-35,-45,32,25,8],
  [-12,3,32,24,42,10],[-11,12,50,35,44,12],[5,27,60,14,43,10],[18,38,67,-39,32,8]],
 child:[
  [-59,-68,-74,-4,23,4],[-47,-47,-57,27,23,8],[-36,-44,-43,29,25,7],
  [-26,-34,-34,30,26,8],[-15,-20,-23,26,24,8],[-4,-10,-10,32,30,10],
  [4,6,3,31,28,10],[15,19,17,29,30,9],[25,33,31,26,23,8],
  [33,48,44,30,27,8],[49,61,57,15,26,7],[60,69,73,-5,21,6]],
 sitlady:[
  [-44,-68,-71,-13,25,7],[-33,-48,-55,17,27,6],[-25,-44,-42,18,34,7],
  [-19,-34,-31,21,25,9],[-11,-22,-20,17,27,8],[-8,-4,-8,19,28,7],
  [-3,1,4,23,28,8],[6,10,16,19,26,8],[16,26,29,17,30,8],
  [27,37,41,20,26,7],[40,49,53,7,31,9],[48,61,65,-17,25,7]],
 sitgirl:[
  [-14,-46,-63,2,28,6],[-10,-34,-51,25,31,6],[-6,-12,-36,25,31,8],
  [-5,5,-18,18,17,7],[3,17,39,31,36,8],[7,34,51,18,34,7],[25,49,66,-17,22,6]],
 sitclerk:[
  [-25,-44,-67,9,31,8],[-19,-27,-48,35,33,12],
  [-10,-5,-32,41,27,12],[-7,6,41,37,41,10],[-2,23,59,26,48,14],
  [9,39,65,16,27,7],[36,46,68,-9,23,5]],
 sitman:[
  [-28,-60,-65,12,27,6],[-21,-43,-53,23,34,9],[-7,-37,-48,30,28,16],
  [-2,-28,-25,17,28,14],[11,-5,-6,22,20,8],[14,9,29,46,24,20],
  [17,39,47,25,41,11],[22,53,63,17,28,10],[32,54,68,-11,20,6]],
 porter:[[-40,-34,-44,44,34,3],[-10,-26,-24,50,37,4],[9,-11,-7,42,23,4],[27,24,7,46,33,5],[46,43,32,38,32,4],[62,56,64,10,25,4]],
 auntie:[[-42,-54,-66,3,40,15],[-31,-21,-45,34,43,18],[-16,-18,-38,37,38,17],
  [-9,12,-7,46,36,15],[1,20,44,34,45,21],[5,44,56,27,41,19],[42,49,70,7,33,16]],
 sitgranny:[[-31,-38,-66,8,36,8],[-10,-11,-52,24,46,17],[23,2,-32,35,44,15],
  [24,8,-12,43,37,16],[23,41,53,32,41,14],[38,41,70,3,39,16]]
}

// Part, crown height, half-width, depth, base fringe, nape and comb.
// No random tufts. Front, temple, crown, ear and neck are one design.
const pattern={
 boy:[-9,155,111,133,38,-60,1],clerk:[16,155,113,132,51,-57,-1],
 courier:[25,159,109,132,50,-67,1],sitman:[13,152,113,131,48,-62,-1],
 sitclerk:[-15,155,114,131,51,-64,1],child:[-4,166,127,136,41,-55,1],
 girl:[-15,153,107,129,45,-53,1],sitgirl:[6,154,109,129,47,-50,1],
 lady:[-18,157,113,128,49,-75,1],sitlady:[-5,159,114,131,36,-71,-1],
 auntie:[-24,161,119,133,50,-56,1],sitgranny:[19,159,120,133,53,-57,-1],
 porter:[-13,149,107,126,49,-57,1]
}

// Compiled once per style and detail level. The flat stock triangles
// stop at the jaw and the brow, so keep an inset skull behind them.
const drawings=new Map()
let building
// Start as soon as the compressed town pack arrives. The viewport
// loads the road, lamps and foliage while one short-lived worker
// traces the skulls. WebViews without module workers use draw below.
export function prepareCrowdHair(bytes){
 if(building||typeof Worker==='undefined'||drawings.size)return building
 building=new Promise(resolve=>{
  let worker,timer
  const finish=()=>{
   clearTimeout(timer);worker?.terminate();resolve()
  }
  try{
   worker=new Worker(new URL(import.meta.url),{type:'module',name:'town-hair'})
   worker.onerror=e=>{e.preventDefault();finish()}
   worker.onmessageerror=finish
   worker.onmessage=({data})=>{
    if(data instanceof Map)for(const [key,cut] of data)drawings.set(key,cut)
    finish()
   }
   timer=setTimeout(finish,7500)
   // Leave the game its copy for bodies, props and a possible retry.
   worker.postMessage(bytes)
  }catch{finish()}
 })
 return building
}

if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=({data})=>{
  try{
   const pk=parsePack(data)
   for(const a of pk.h.a){
    if(/^(dog|cat)/.test(a.n))continue
    for(let j=0;j<2;j++){
     const l=a.l[j],mesh={...l,p:pk.get(l.p),n:pk.get(l.n),i:pk.get(l.i),g:pk.get(l.g)}
     draw(a,j?fitProfile(a,mesh):portrait(a,mesh),j>0)
    }
   }
   const transfer=[]
   for(const cut of drawings.values())for(const field of Object.values(cut))transfer.push(field.buffer)
   self.postMessage(drawings,transfer)
  }catch{self.postMessage(null)}
 }
}

function draw(actor,meshData,small){
 const name=actor.n
 const key=name+(small?'1':'0')
 if(drawings.has(key))return drawings.get(key)
 const shape=pattern[name]
 const bald=name==='uncle'||name==='situncle'
 const bonnet=name==='fishwife'||name==='granny'
 const lid=!shape&&!bald
 const visor=name==='tourist'
 const rider=name==='rideM'||name==='rideMd'
 const bike=name==='rideW'||name==='rideWd'
 const perm=name==='auntie'||name==='sitgranny'
 const tie=name==='girl'||name==='sitgirl'
 const long=name==='lady'||bike
 const bob=name==='sitlady'
 const crop=name==='porter',kid=name==='child'
 const [part,top,w,h,brow,nape,dir]=shape||[0,150,visor?112:106,125,50,-54,-1]
 const point=[],normal=[],data=[],shell=[],pen=[]
 const bank=new HairSweep(small?2:1,[0,23,-13])
 const {p:source,i:triangles,g:group,sc:scale}=meshData
 const skull=scalpMap(-13,135,-85,i=>{
  const j=4*i
  if(group[j]!==5||source[j+3]!==1)return
  return [0,1,2].map(k=>(source[j+k]*scale-actor.head[k])*1000)
 },triangles,3*(meshData.ts||meshData.t))
 const mesh=(q,n,tone=164,free=0,delay=0,mat=2)=>{
  const i=point.length/4
  point.push(q[0],q[1],q[2],mat)
  const l=127/(Math.hypot(...n)||1)
  normal.push(round(l*n[0]),round(l*n[1]),round(l*n[2]),mat===0?101:111)
  data.push(5,round(255*sat(free)),192+round(60*sat(delay)),round(max(0,min(255,tone))))
  return i
 }
 function surface(rows,cols,at,outline=false,flip=false){
  const idx=outline?shell:pen
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const next=at(i/rows,j/cols,i,j)
   if(i===0||j===0)continue
   const l=next-cols-2,r=l+1,m=next-1
   if(flip)idx.push(l,r,m,r,next,m)
   else idx.push(l,m,r,r,m,next)
  }
 }
 function skin(){
  // An inset behind the cut line guards against a gap between the
  // original ear, temples and face, even with an off-centre part.
  surface(small?3:7,small?9:18,(t,u)=>{
   const a=2*PI*u,lat=PI*(.035+.87*t),x=sin(lat)*sin(a),z=sin(lat)*cos(a)
   const y=cos(lat),tuck=rise(-.38,-.91,y)
   const rear=rise(.19,-.41,z)
   const v=mesh([x*(kid?99:92)*(1-.21*tuck),8+123*y+9*rear*tuck,
    -13+z*106+tuck*(12+20*rear)],[x,y,z],183,0,0,0)
   normal[4*v+3]=round(101-49*tuck)
   return v
  })
 }
 function edge(a){
  const v=abs(a)
  if(bald)return mix(48,61,rise(109,175,v))
  if(lid)return mix(36,12,rise(53,88,v))
  const partLift=1-rise(3,24,abs(a-part))
  const forehead=brow+10+partLift*9-15*rise(0,56,v)-14*rise(49,73,v)
  const ear=8+6*rise(65,87,v)-18*rise(92,106,v)
  const back=tie?nape-8+8*rise(138,110,v)+2.5*cos(6*a*rad):nape+7*cos(5*a*rad)
  return mix(mix(forehead,ear,rise(58,86,v)),back,rise(93,tie?132:143,v))
 }
 // A change of part moves the crown and its shadow, independently
 // of the centre of the jaw. There is no cylindrical scalp seam.
 function scalp(angle,y,extra=0){
  const az=angle*rad
  const back=rise(94,149,abs(angle))
  const lat=(y-23)/(top-23),u=sqrt(max(.0001,1.-lat*lat))
  const s=sin(az),c=cos(az),ny=lat
  const cap=u*(1+.015*rise(86,37,y))
  const volume=perm?4.2*sin(az*6+1.2*cos(y*.06))*sin(y*.098+.61):0
  const tuck=rise(-2,-71,y)*(1-back)
  const dx=part*.80*rise(88,top,y)
  const z0=-13-6*rise(76,top,y)
  // Project the contour above the real temple. The stroke can dip
  // inside the dark underlayer, but not below the skin.
  const r0=Math.hypot(cap*(w-11*tuck)*s,cap*(h+3*back)*c)
  const temple=rise(43,64,abs(angle))*(1-rise(88,97,abs(angle)))
  const guard=skull(angle,y)+1.8-r0
  const r=max(guard,min(0,guard)+max(0,extra)*.51*temple,extra+volume-(lid?7:0))
  // Draw in the hair just above the nape under the gathered roots.
  const pull=tie?rise(17,-59,y)*back:0
  const x=dx+(cap*(w-11*tuck)+r-5*pull)*s
  const z=z0+(cap*(h+3*back)+r)*c+18*pull
  return [[x,y,z],[s*u,ny,c*u]]
 }
 function form(){
  skin()
  const cols=small?13:27
  if(bald||lid){
   // Let the hair emerge under the band. Always expose the ears.
   const start=visor?42:bike?93:bonnet?76:bald?72:67
   const high=bonnet?name==='granny'?32:19:bike?12:bald?30:64
   surface(small?2:5,cols,(t,u)=>{
    const a=mix(start,360-start,u)
    const v=(a>180?a-360:a)-sign(180-a)*sin(PI*t)*4.5
    const low=mix(12,nape+13,rise(92,147,abs(v)))
    const frame=rise(54,84,abs(v))
    let y=mix(high-(1-frame)*(bald?15:9)+4*sin(v*rad*4),low,t)
    if(bald)y+=21*rise(114,170,abs(v))*(1-t)
    const inset=lid?rise(41,62,y)*10:rise(25,54,y)*5
    const [q,n]=scalp(v,y,(bald?1:5)+4*sin(t*PI)-inset-3*t)
    if(bike)q[0]*=.86
    return mesh(q,n,mix(155,123,t))
   },true)
   return
  }
  const rows=small?4:8
  surface(rows,cols,(t,u,i)=>{
   const b=360*u-180,y0=edge(b),theta=Math.acos((y0-23)/(top-23))
   const y=23+(top-23)*cos(.003+t*(theta-.003))
   const [q,n]=scalp(b,y)
   return mesh(q,n,mix(165,104,t*t),0,.22)
  },true)
  const cap=mesh([part*.80,top,-19],[0,1,0])
  const start=cap-(rows+1)*(cols+1)
  for(let j=0;j<cols;j++){
   shell.push(cap,start+j,start+j+1)
   const i=start+rows*(cols+1)+j
   if(!j)mesh([0,-28,-20],[0,-1,0],79)
   shell.push(i+1,i,cap+1)
  }
 }
 // Shape and thickness are independent. A cross-section follows
 // the guide's tangent and rolls away from the part as it descends.
 function brush(sample,style,tone,phase,kind){
  const head=kind==='bang',curl=kind==='curl'
  return bank.guide(t=>{
   const [p,n]=sample(t,0)
   const [l]=sample(t,-.8),[r]=sample(t,.8)
   const span=Math.hypot(l[0]-r[0],l[1]-r[1],l[2]-r[2])*.625
   const width=max(.22,min(29,span))
   const h=width*(kind==='fall'?.24:perm?.38:head?.35:.31)
   const bury=(h*.42+(curl?1.4:.3))*(1-t**6)/(Math.hypot(...n)||1)
   return {p:[p[0]-bury*n[0],p[1]-bury*n[1],p[2]-bury*n[2]],n,w:width,h}
  },{tone:tone/180,delay:phase,hold:sample(1,0)[2],pull:kind==='fall'?.32:.16,
   kids:!small&&kind!=='nib'&&(style%5===1||head&&style%3===0)?1:0,trail:kind==='fall',family:style})
 }
 // Bearings rather than independent 3D noise keep the locks following
 // the same part, including their run behind the ear.
 function lock(spec,num,kind='bang'){
  const [a,b,c,tip,width,lift]=spec
  const bang=kind==='bang',side=kind==='side',roll=kind==='roll'
  const start=spec[6]??(bang?top-13-num%4*5:top-27-num%3*8)
  const root=spec[7]??-5
  const loose=tie?.14:lid||bald?.10:crop?.05:perm?.13:.26
  const delay=(num*7%13)/13
  const pick=rise(90,152,abs(c))
  const sample=(t,d,push=0)=>{
   const r=rise(.05,.72,t)
   const fall=t*(.90+.10*t)
   const wide=width*arc(.54,1.36,.014,t*t)
   const height=mix(start,tip,fall)+wide*d*(.10*dir-.006*(c-a))
   const swing=roll?7.5*sin(1.92*PI*t):side&&!crop?
     (dir*3+sign(c)*(num%2?2.5:-3))*sin(1.56*PI*t):0
   const split=bang?rise(.25,1,t)*sin(t*5.4+.5*num)*2.7:0
   const angle=arc(a,b,c,t)+swing+split+d*wide*.282
   const mass=rise(0,.45,t)
   let thick=mix(root,lift,mass)+push
   thick-=abs(d)*(crop?1.9:bang?5:4)*(1-fall)
   thick+=(bang?5.5:3)*sin(t*PI)
   const [q,n]=scalp(angle,height,thick)
   const rim=rise(18,-70,height)
   // Do not send long pieces under the skull as they pass the ear.
   const hold=rise(0,1,rim)
   q[0]+=sign(c)*(side?17:9)*hold*(1-.63*pick)
   q[2]-=pick*hold*(crop?5:9+2*(num%4))
   const az=angle*rad
   n[0]+=.49*d*cos(az);n[2]-=.49*d*sin(az)
   return [q,n,loose*r*fall]
  }
  brush(sample,num,166+(num*19%5)*11,delay,kind)
 }
 // A second, much finer pass follows selected guides. It crosses
 // the edge of a fringe or passes the ear, with an independent tip
 // and a common root. Small heads keep only the broad silhouette.
 function flyaways(){
  if(small||bike||rider||bonnet)return
  if(shape){
   const rows=fringe[name]
   for(let i=0;i<rows.length;i++){
    if((i+1)%3===0||crop&&i%2===0)continue
    const [a,b,c,y,,lift]=rows[i]
    const s=(i%2?1:-1)
    const low=(kid?4:crop?2:6)+3*sin(i*.8)
    const r=58+4*(i%4)+(crop?13:19)
    lock([mix(a,b,.68),b-4*s,c+s*(i%4?4:8),y-low,5+i%4,lift+4,r,-5],i+3,'nib')
   }
  }
  if(long||bob)return
  for(const s of [-1,1]){
   const count=tie?4:crop?2:6
   for(let j=0;j<count;j++){
    const az=103+j*14+sin(3*j+s)*5,k=j+(s+1)
    const y=(tie?-40:nape-(lid?2:5))+25*(1-rise(103,146,az))+sin(k*2.7)*6
    const z=(az+(j%2?4:0))*s
    lock([z-s*(clerkStyle?29:16),z-5*s,z+s*(k%2?6:-2),y,5+j%3,
     (bald?5:lid?13:perm?19:10)+j%3,bonnet?0:bald?25:lid?29:56,-2],k,'nib')
   }
   if(perm||crop||lid||bald||tie)continue
   for(let j=0;j<2;j++){
    const a=s*(69-4*j)
    lock([a-s*17,a-s*5,a-s*(2+j*4),-23-14*j+9*s,6-j,9,69-5*j],j+7,'nib')
   }
  }
 }
 function cut(){
  if(!shape)return
  const items=fringe[name]
  for(let j=0;j<items.length;j++)lock(items[j],j)
  if(long||bob)return
  for(const s of [-1,1]){
   const longSide=tie?-15:crop?-10:clerkStyle?-18:-29
   const ends=perm?[6,-12,21,12,2,-16,-42,-51,-54,-48,-57,-48,-53]:
     clerkStyle||kid||crop?[longSide+11,longSide,9,2,-15,-23,-38,nape+6,nape-4,nape-8,nape,nape-11,nape-4]:
     [longSide+15,longSide,13,7,-21,-36,-55,nape-3,nape-18,nape-2,nape-6,nape-12,nape-23]
   for(let j=tie?2:0;j<(tie?9:ends.length);j++){
    if(small&&(j===3||j===6||j===9||j===11))continue
    const v=[62,68,78,90,98,113,120,131,144,151,162,171,179][j],az=v*s
    const temple=j<2
    const y=ends[j]+(j%3-1)*s*3
    const taper=j<3||crop,flair=perm?15:crop?2:clerkStyle?5:7
    const run=perm?24:crop?4:tie?29:clerkStyle?43:18
    const x=az-s*run
    const knot=tie&&j>2
    const tip=knot?mix(az,s*177,.49):az
    const l=[x,az+(-s*run*.55+dir*13),tip,knot?mix(y,15,.7):y,
     temple?18:taper?31:perm?45:35,flair+(j%3-1)*1.5]
    lock(l,4+j+(s>0?2:1),perm?'roll':'side')
   }
  }
 }
 const clerkStyle=name==='clerk'||name==='sitclerk'
 // Lift a lock off the outline with a cubic centre line and a tapered
 // section. A wide ribbon can turn on its way to the tip. The second
 // pen line is inset into the ribbon, not a row of straight spikes.
 function curl(path,axis,width,id,free=.31,tone=185,wrap=true){
  const [a,b,c,d]=path
  const sample=(t,x,push=0)=>{
   const q=[0,1,2].map(k=>cubic(a[k],b[k],c[k],d[k],t))
   const half=(.42+2.72*t)*(1-t)*width*.57
   const n=[q[0]/110,(q[1]-28)/138,(q[2]+13)/130]
   const normal=Math.hypot(...n)
   const high=push+(1-x*x)*half*.24
   for(let j=0;j<3;j++){
    q[j]+=x*axis[j]*half+n[j]*high/normal
    n[j]+=axis[j]*x*.5
   }
   if(wrap&&width>6){
    // Follow the actual off-centre part. Keep volume in the cut,
    // without leaving a gap between the first sweep and the scalp.
    const v=rise(84,top,q[1])
    const cx=part*.8*v,cz=-13-6*v
    const l=Math.hypot((q[0]-cx)/w,(q[1]-23)/(top-23),(q[2]-cz)/h)
    const lift=.981+(.038+.012*cos(6*t))*sin(PI*t)
    const r=min(1,lift/max(.01,l))
    q[0]=cx+(q[0]-cx)*r;q[1]=23+(q[1]-23)*r;q[2]=(q[2]-cz)*r+cz
   }
   return [q,n,t*t*free]
  }
  brush(sample,id,tone,(id%9)/9,'curl')
 }
 function crown(){
  if(!shape||crop)return
  const flip=name==='sitclerk'?-1:1
  const base=clerkStyle?[
   [[27,125,12],[17,174,13],[-82,170,45],[-102,59,35],45],
   [[28,106,51],[2,174,92],[-92,141,132],[-104,38,36],42],
   [[35,110,30],[78,168,55],[127,87,45],[106,23,21],30],
   [[13,142,21],[-4,167,13],[-69,164,-7],[-99,107,-9],8]
  ]:name==='boy'||name==='sitman'?[
   [[17,131,12],[12,157,24],[-68,170,54],[-100,69,34],37],
   [[8,130,27],[57,168,52],[103,125,52],[110,43,46],30],
   [[-6,122,22],[37,180,47],[107,121,87],[105,24,52],36],
   [[-7,137,-10],[-57,172,-8],[-111,92,-12],[-119,55,-8],18],
   [[-2,143,21],[-4,170,10],[-29,173,5],[-45,159,1],6.5]
  ]:name==='courier'?[
   [[-59,44,74],[-80,144,149],[-124,120,-29],[-110,71,-76],43],
   [[-18,63,92],[-50,187,115],[-82,167,-34],[-77,90,-91],62],
   [[10,81,81],[-16,186,130],[-18,191,9],[-49,117,-89],64],
   [[64,64,38],[103,163,98],[117,133,-52],[88,110,-91],40],
   [[43,75,83],[52,176,118],[86,187,15],[63,104,-88],59],
   [[-3,104,71],[-21,190,122],[-88,160,3],[-96,106,-32],10]
  ]:kid?[
   [[3,140,12],[-5,167,29],[-84,150,55],[-101,70,41],20],
   [[-2,148,-24],[4,182,-9],[29,191,24],[46,172,37],6]
  ]:[]
  for(let i=0;i<base.length;i++){
   const row=base[i],shape=row.slice(0,4).map(([x,y,z])=>[x*flip,y,z])
   if(small&&row[4]<5)continue
   const axis=name==='courier'?[1,.02,.12]:[.05,.11,.99]
   curl(shape,axis,row[4],i+1,.29,180+i%3*16)
  }
  if(perm){
   for(let j=0;j<10;j++){
    if(small&&j%2)continue
    const a=j*PI*.2
    const az=(d,y,r)=>[sin(a+d)*r,y,cos(a+d)*r-18]
    curl([az(-.8,121,31),az(-.4,198,87),az(.33,137,122),az(-.06,67,118)],
     [cos(a),0,-sin(a)],55,j,.15,161+17*(j%3))
   }
  }
  // At the back of a part, hair converges into a tie, or divides
  // into two curtains. Run over the top on a meridian, avoiding
  // a plain patch where the left and right banks used to meet.
  if(long||bob||tie){
   const n=small?3:6
   for(let j=-n;j<=n;j++){
    const ratio=j/n,phase=j*1.82+dir
    const tieHeight=name==='girl'?58:14
    const end=tie?tieHeight+5*cos(phase):10+24*sin(phase)
    const bottom=Math.acos((end-23)/(top-23))
    bank.guide(t=>{
     const bend=mix(-.22+.045*sin(phase),bottom,t)
     const pull=tie?1-.89*rise(.45,1,t):1-.24*rise(.48,1,t)
     const a=PI+ratio*1.34*pull+.17*dir*sin(PI*t)+(tie&&name==='sitgirl'?-.13*t:0)
     const y=23+(top-23)*cos(bend)
     const az=(bend<0?a-PI:a)/rad
     const [q,normal]=scalp(az>180?az-360:az,y)
     const lift=sin(PI*t)*(5.1+1.5*cos(phase))-3*(1-rise(0,.26,t))-(tie?2:6)*rise(.68,1,t)
     for(let k=0;k<3;k++)q[k]+=normal[k]*lift
     const width=.2+(small?26:16.5)*sin(PI*t)*(.6+.86*pull*t)
     return {p:q,n:normal,w:width,h:.22*width}
    },{hold:tie?.04:.15,tone:1.01+.10*sin(j*2.43),family:j+n,kids:small||j%3?0:1})
   }
  }
 }
 // Hair below a brim has its own hairline. There is no second layer
 // through the cap, and no short spikes sticking out of a headscarf.
 function underBrim(){
  if(bike)return
  if(bald&&!small){
   const cut=name==='uncle'?1:-1
   for(let j=0;j<6;j++){
    const u=29-j*12,x=cut
    curl([[92*x,39,u],[101*x,143,u],[-28*x,158+5*sin(j),u-11],[-68*x,98,u-18]],
     [.16,.43,1],1.1+.17*j,j,.026,132+14*(j%4),false)
   }
  }
  if(visor){
   for(let j=0;j<8;j++){
    const a=j*14-43
    lock([a-16,a-20,a,20+(j*13%15),36,7,48,-4],j)
   }
  }
  for(const s of [-1,1]){
   if(!bonnet||name==='granny'){
    const start=bald?25:39
    const sweep=bald?78:72
    lock([s*sweep,63*s,70*s,-15,18,bald?12:17,start,3],2,'side')
    if(!small)lock([s*sweep,70*s,72*s,-23,8,bald?13:19,start-4,2],4,'side')
    if(!bonnet){
     lock([s*73,62*s,74*s,-12,24,bald?10:13,start,-1],1,'side')
     if(!small)lock([s*72,s*77,s*84,1,21,bald?8:10,start-3,1],3,'side')
    }
    const strands=small?2:6
    for(let j=0;j<strands;j++){
     const h=j/strands
     const temple=(t,d)=>{
      const angle=(mix(61+9*h,113+6*sin(j),t)+d*3*sin(PI*t))*s
      const y=cubic(-17+48*h,12+40*h,24+19*h,-8+23*h,t)
      const [q,n]=scalp(angle,y+d*5*sin(t*PI),-1+17*sin(t*PI)+2*sin(j*3))
      return [q,n,.14]
     }
     brush(temple,5+j,151+13*(j%5),h,'side')
    }
   }
   if(name==='granny')continue
   const ark=bald?33:bonnet?-6:49
   const ends=bonnet?[-21,-37,-38,-46,-54,-59,-55,-64]:[-25,-37,-49,-57,-62,-56,-67,-60]
   for(let j=0;j<ends.length;j++){
    const a=bonnet?121+8*j:100+11*j,c=bonnet?5:bald?12:17
    const d=bonnet?4:bald?-6:0
    const b=(j%3)*2
    lock([(a-c)*s,(a-5)*s,(a+6)*s,ends[j]+s*b,32,12+d,ark+2*sin(a),-3],j,'side')
    if(!small){
     lock([(a-c)*s,(a-6)*s,(a+7)*s,ends[j]-5,9,14+d,ark-4,-3],j+1,'side')
     if(j%2===0)lock([(a-c)*s,(a-4)*s,(a+2)*s,ends[j]-7,3,16+d,ark-7,-3],j+3,'side')
    }
   }
  }
 }
 // Join the swept hairline to the front of the ear. A close, almost
 // still wedge stays on the temple while a finer lock can lift away.
 // Around the ear the skull isn't circular: anchor the root to the
 // skin, then let the ends turn back towards the cheek.
 function sideburns(){
  const low=name==='sitgirl'
  for(const s of [-1,1]){
   const f=s*dir
   function stroke(zs,ys,span,lift,weight,k){
    bank.guide(t=>{
     const y=cubic(...ys,t),z=cubic(...zs,t)
     const u=(y-23)/(top-23)
     const x=(w-11*rise(-2,-71,y))*sqrt(max(.01,1-u*u-((z+13)/h)**2))
     const a=Math.atan2(x,z+13)/rad
     const skin=skull(s*a,y)*sin(a*rad)
     const curve=rise(0,.64,t)
     const px=max(skin+1.6,x-2.5*curve)+lift*sin(PI*.77*t)-5*(1-rise(0,.32,t))
     const wide=span*arc(.68,1.25,.012,t*t)
     return {p:[s*px,y,z],n:[s,.12*u,(z+13)/153],w:wide,h:wide*.25}
    },{hold:weight,pull:.38,tone:[.76,1.08,.89,.83][k],family:14+k,delay:.17+.2*k,kids:0})
   }
   if(perm||bonnet){
    const root=bonnet?5:65,tip=(bonnet?-28:-36)+4*f
    stroke([49,21,19,15],[root,root*.4,-6,tip],13,3,.022,0)
    if(!small)stroke([56,28,13,24],[root+4,root*.29,tip+12,tip-6],6.1,6.8,.15,1)
    continue
   }
   const end=(low?-40:-34)+f*4
   stroke([57,23,23,9],[68,25,-7,end],16,2.2,.023,0)
   stroke([74,39,30,16],[78,30,-12,end+f*3],11,5,.108,1)
   if(!small){
    stroke([21,6,17,11],[49,19,-1,end+8],6.3,3.2,.063,2)
    stroke([65,35,19,29],[52,12,end+5,end-15],2.95,6.7,.23,3)
   }
  }
 }
 // A ponytail has a short section that rises out of its tie, one
 // heavy curve and a lighter second sweep on the outside of the bend.
 function pony(){
  const high=name==='girl',ox=high?-4:17,y0=high?58:14
  const end=high?-174:-162
  const path=(t,az,extra=0,dy=0)=>{
   const x=cubic(ox,ox+9,high?-21:58,high?24:-15,t)
   const y=cubic(y0,y0+(high?53:1),end+78,end,t)
   const z=cubic(-118,high?-282:-244,high?-160:-153,high?-215:-177,t)
   const size=arc(13,high?56:63,1,t)+extra
   const side=sin(az),back=cos(az)
   const turn=1.62*(1-rise(0,.47,t))
   const v=sin(turn),u=cos(turn)
   const n=[side,v*back,-u*back]
   return [[x+side*size,y+v*back*size*.89+dy,z-u*back*size*.83],n,.85*t*t]
  }
  surface(small?4:10,small?5:10,(t,u)=>{
   const [q,n,f]=path(t,u*2*PI)
   return mesh(q,n,145,f,.5)
  },true,true)
  const loops=small?5:11
  const ends=[-22,6,-17,14,-4,-16,7,17,-2,12,-15]
  for(let j=0;j<loops;j++){
   const a=j*2*PI/loops
   const outside=(t,s,offset=0)=>{
    const tip=rise(.52,1,t)
    const angle=a+sin(PI*t)*.36+.39*s*(1-tip)+tip*.46
    const spread=sin(PI*t)*8+tip*(8+6*(j%3))
    const [q,n,f]=path(t,angle,(1-.42*abs(s))*spread+offset-1.4,ends[j]*tip*tip)
    return [q,n,f]
   }
   brush(outside,5+j,161+j%4*14,j/loops,'fall')
  }
  // The ring and the first roots are rigid.
  if(!small)surface(4,10,(t,u)=>{
   const a=u*2*PI,b=t*2*PI,r=22+cos(b)*4
   const n=[sin(a),cos(a),.38*sin(b)]
   return mesh([ox+r*n[0],y0+(high?8:0)+r*n[1],-149+6*sin(b)],n,81)
  },true)
  for(const s of [-1,1]){
   // Below the tie the comb changes direction. Trace the hair from
   // the nape up toward the elastic instead of cutting a hard line.
   for(let j=0;j<(small?3:8);j++){
    const f=j/(small?2:7),az=s*(109+69*f)
    const y=-29-34*f+5*sin(4*j+s)
    const sweep=(t,d)=>{
     const w=(.08+sin(PI*t)*1.18)*(1-.60*t)
     const a=az+(s*179-az)*(.41*t+.49*t*t)+d*9.4*w
     const height=mix(y,y0+4*(j%3),t)+d*7*w
     const [q,n]=scalp(a,height,8+5*sin(PI*t)-8*rise(.58,1,t))
     q[2]-=2.8*(1-t)
     return [q,n,0]
    }
    brush(sweep,j,175+15*(j%4),f,'nib')
   }
   curl([[76*s,82,37],[116*s,38,71],[94*s,-21,46],[87*s,-58+s*7,32]],[.46,0,-.88*s],10,3+s,.28,192,false)
   if(!small)curl([[96*s,40,-1],[124*s,5,-59],[78*s,-40,-72],[81*s,-67+s*3,-49]],[.72,0,-.56],5,3+s,.21,140)
  }
 }
 // Long hair turns over the shoulder. The bob curls under the jaw.
 // Give the front and back edges different lengths, with a second
 // layer of strokes disappearing into the dark middle of the cut.
 function curtain(){
  const start=bike?76:bob?62:68
  const base=bike?-14:126
  function drop(a){
   const v=abs(a),rear=rise(78,142,v)
   return bob?mix(-119,-94,rear)-6*cos(3*a*rad):mix(-167,-267,rear)-13*sin(4*a*rad)
  }
  function strand(t,a,y2,extra=0){
   const y=mix(base,y2,t)
   const tuck=!bike?rise(58,-22,y)*(1-rise(56,128,abs(a))):0
   const behind=tuck*(a<0?bob?32:36:bob?3:5)
   const az=a+sign(a)*behind
   const v=abs(az),side=sin(az*rad),front=cos(az*rad)
   const drift=rise(38,-130,y)
   const wave=sin(5.1*t+side*.7)
   const e=bob?7*sin(t*PI)-21*drift:9*drift+8*wave
   const take=bike?108:w-1
   const u=sqrt(max(.12,1-Math.pow(max(0,y-20)/(top-18),2)))
   const press=bike?rise(-92,-23,y)*rise(128,88,v):0
   const X=(take+3)*u+e+extra-28*press
   const Z=h*u+extra
   const inward=rise(.76,1,t)
   const z=-13+Z*front-(bob?0:28)*drift*rise(91,144,v)+(bob?11:15)*inward+(bob?5:12)*side*drift-18*press
   const normal=[side,(1-u)*1.4-drift*.12,front]
   const weight=rise(18,-246,y)*(bob?.24:.65)
   return [[side*X+(bob?4:8)*drift,y,z],normal,weight]
  }
  const cols=small?13:23
  surface(small?5:9,cols,(t,u)=>{
   const a=mix(start,360-start,u),b=a>180?a-360:a
   const [q,n,f]=strand(t,b,drop(b)+6+6*sin(9*b*rad),-4)
   return mesh(q,n,116,f,.42)
  },true)
  const groups=small?10:21
  const lengths=[16,11,22,6,31,26,10,9,24,18,25]
  for(let j=0;j<=groups;j++){
   const a=mix(start-1,361-start,j/groups)
   const angle=a>180?a-360:a
   const y2=drop(angle)-lengths[j%11]*(bob?.61:1.07)
   const trail=(t,s,bump=0)=>{
    const width=11*arc(.58,1.6,.008,t*t)
    const sweep=arc(-12,j%3?-9:5,4,t)*sin(a*rad)+rise(.69,1,t)*(j%4?5:-1)+3.7*sin(7*t+j*.6)
    const az=angle+s*width+sweep
    const lift=sin(t*PI)*(5+3*(j%3))+bump+1.1-4*abs(s)-11*(1-rise(0,.26,t))
    const [q,n,f]=strand(t,az,y2,lift)
    n[0]+=.33*s*cos(az*rad);n[2]-=.33*s*sin(az*rad)
    return [q,n,f]
   }
   brush(trail,j,160+(j*23)%51,j/groups,'fall')
  }
  if(!bike)for(const s of [-1,1]){
   const y=bob?-145:-210
   const axis=[.61,0,-.79*s]
   if(s<0){
    curl([[-42,104,50],[-104,59,63],[-104,9,34],[-101,-34,13]],axis,23,4,.19,178,false)
    if(!small||bob)curl([[-83,74,31],[-98,0,60],[-99,-32,33],[-84,-72,47]],axis,5,2,.36,159,false)
    curl([[-98,63,-44],[-132,7,-37],[-90,-48,-13],[-80,bob?-108:-159,-27]],
     [.22,0,.96],51,9,.15,163,false)
    if(!small)curl([[-111,46,-24],[-139,-20,-50],[-60,-61,12],[-72,bob?-124:-137,-9]],
     [.22,0,.96],8,3,.31,159,false)
    continue
   }
   curl([[49,92,60],[114,44,82],[111,-70,17],[88,y+28,41]],axis,29,6,bob?.32:.56,187,false)
   if(!small){
    curl([[78,67,58],[117,33,64],[109,-73,53],[79,y-5,57]],axis,5,7,bob?.35:.59,129,false)
    curl([[52,83,73],[104,21,95],[112,-40,24],[95,y+52,41]],axis,8,3,.32,192,false)
   }
  }
 }
 const hem=[]
 if(rider){
  // Only a few short locks are visible below the helmet padding.
  // Keep the visor clear and leave the original shell intact.
  const count=small?9:15
  for(let j=0;j<count;j++){
   const a=103+j*154/(count-1)
   const low=-82-6*sin(j*4.2)-9*sin((a-90)*rad)
   const below=(t,d)=>{
    const b=(a-9+12*t+12*d*(1-t*t))*rad
    return [[sin(b)*(63+7*t),mix(-52,low,t),cos(b)*(57+8*t)-22],
     [sin(b),-.37,cos(b)],.12]
   }
   const strand=brush(below,j,141+12*(j%5),j/count,'side')
   if(small&&j%2===0){
    const ridge=strand.first+1
    hem.push(ridge,ridge+strand.steps*strand.sides)
   }
  }
 }else{
  form()
  cut()
  crown()
  if(lid||bald)underBrim()
  if(tie)pony()
  if(bob||long)curtain()
  flyaways()
  if(tie||perm||name==='fishwife')sideburns()
 }
 bank.finish()
 const base=point.length/4
 const ink=new Uint8Array(base*4+bank.ink.length)
 for(let i=0;i<bank.point.length/3;i++){
  const v=i*3,j=i*4
  const f=bank.motion[j],phase=(bank.motion[j+1]+bank.motion[j+3])/12
  mesh(bank.point.slice(v,v+3),bank.normal.slice(v,v+3),bank.colour[i*2]*188,f,phase)
  for(let k=0;k<4;k++)ink[base*4+j+k]=round(sat(bank.ink[j+k])*255)
 }
 for(const v of bank.index)pen.push(base+v)
 // Never retain the JS authoring arrays for a whole town.
 const result={point:new Float32Array(point),normal:new Int8Array(normal),
  data:new Uint8Array(data),shell:new Uint16Array(shell),pen:new Uint16Array(pen),ink,hem:new Uint16Array(hem)}
 drawings.set(key,result)
 return result
}

// At 20 m a head can occupy as little as 5 px. Fit the distant hull
// to the same part, fringe and ponytail as the other two sizes. Project
// along the original rays to preserve the face seam and triangle order.
function distant(a,mesh){
 const ref=draw(a,mesh,true),{point,data}=ref
 const p=mesh.p.slice(),g=mesh.g.slice(),hair=new Uint8Array(p.length)
 const {head}=a,k=mesh.sc*1000
 if(a.n==='rideM'||a.n==='rideMd'){
  // No hair in the distant pack for a helmet. Reduce the nine short
  // sweeps to a single eight-triangle strip below the back padding.
  const offset=p.length/4
  const out=new Int16Array(p.length+40),ink=new Uint8Array(out.length)
  const bones=new Uint8Array(out.length),ns=new Int8Array(out.length)
  const ix=new Uint16Array(mesh.i.length+24)
  out.set(p);ns.set(mesh.n);bones.set(g);ix.set(mesh.i)
  for(let j=0;j<10;j++){
   const i=ref.hem[j]*4
   const dst=p.length+4*j
   for(let c=0;c<3;c++)out[dst+c]=round((point[i+c]+head[c]*1000)/k)
   out[dst+3]=2
   bones.set(data.subarray(i,i+4),dst)
   ns.set(ref.normal.subarray(i,i+4),dst)
   const b=offset+j
   if(j>1)ix.set([b-2+(j%2),b-1-(j%2),b],mesh.i.length+(j-2)*3)
  }
  return {...mesh,p:out,n:ns,g:bones,hair:ink,i:ix,t:mesh.t+8}
 }
 for(let i=0;i<p.length;i+=4){
  if(g[i]!==5||p[i+3]!==2)continue
  const x=p[i]*k-head[0]*1000,y=p[i+1]*k-head[1]*1000-23,z=p[i+2]*k-head[2]*1000+13
  const r=Math.hypot(x,y,z)
  let best=Infinity,hit=-1
  for(let j=0;j<point.length;j+=4){
   if(point[j+3]!==2)continue
   const dx=point[j]-x,dy=point[j+1]-23-y,dz=point[j+2]+13-z
   const d=dx*dx+dy*dy+dz*dz-.65*(x*dx+y*dy+z*dz)
   if(d<best){best=d;hit=j}
  }
  if(hit===-1||r<20)continue
  const length=Math.hypot(point[hit],point[hit+1]-23,point[hit+2]+13)
  const factor=Math.min(23,Math.max(-20,length-r))*.82/(r*k)
  p[i]+=round(factor*x);p[i+1]+=round(factor*y);p[i+2]+=round(factor*z)
  g[i+1]=0;g[i+2]=192;g[i+3]=data[hit+3]
 }
 return {...mesh,p,g,hair}
}

// Reuse the actor's existing instancing and ink passes. The helmet and
// brim are original clothing. Never discard a hat seam, jaw or eyebrow.
export function combTown(a,mesh,level=0){
 const name=a.n
 if(/^(?:dog|cat)/.test(name))return mesh
 if(level>1)return distant(a,mesh)
 const {point,normal,data,shell,pen,ink}=draw(a,mesh,level>0)
 const {p:P,g:G,n:N,i:I,sc}=mesh
 const end=(mesh.ts||mesh.t)*3
 const pool=new Int32Array(P.length/4)
 let free=0
 for(let i=0;i<P.length;i+=4){
  if(G[i]===5&&(P[i+3]===2||P[i+3]===12))pool[i/4]=-1
  else pool[i/4]=free++
 }
 const n=free*4+point.length
 const p=new Int16Array(n),g=new Uint8Array(n),normalOut=new Int8Array(n)
 for(let j=0;j<P.length;j+=4){
  const dst=pool[j/4]*4
  if(dst<0)continue
  for(let k=0;k<4;k++){
   p[dst+k]=P[j+k]
   g[dst+k]=G[j+k]
   normalOut[dst+k]=N[j+k]
  }
 }
 const start=free*4
 for(let j=0;j<point.length;j+=4){
  for(let k=0;k<3;k++)p[start+j+k]=round((point[j+k]*.001+a.head[k])/sc)
  p[start+j+3]=point[j+3]
 }
 const hair=new Uint8Array(n)
 hair.set(ink,start)
 g.set(data,start)
 normalOut.set(normal,start)
 const index=new Uint16Array(I.length+shell.length+pen.length)
 let count=0
 function include(lo,hi,extra){
  for(let j=lo;j<hi;j+=3){
   const a=pool[I[j]],b=pool[I[j+1]],c=pool[I[j+2]]
   if(a<0||b<0||c<0)continue
   index[count++]=a;index[count++]=b;index[count++]=c
  }
  for(let j=0;j<extra.length;j++)index[count++]=free+extra[j]
 }
 include(0,end,shell)
 const ts=count/3
 include(end,I.length,pen)
 return {p,g,hair,n:normalOut,i:index.subarray(0,count),ts,t:count/3,sc}
}
