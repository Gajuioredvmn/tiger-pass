// Fine contour strokes for the walk-up camera. Like the ink on the
// main mesh these are solid, tapered geometry, with no alpha sorting.
// Author the resting curve and its wind-blown guide in head space (mm).
import * as T from '../lib/three.module.min.js'
import {billowVS} from './hair.js'
const {sin,sqrt}=Math
const V=()=>new T.Vector3()
const shade={
 tsubame:[48,45,48],kitsune:[39,36,45],shihu:[54,47,48],
 mikado:[49,43,48],rusa:[55,52,55],okami:[98,89,89]
}
export function looseEnds(id){
 const P=[],A=[],N=[],F=[],C=[],I=[]
 let seed=433
 const pick=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
 const sym=n=>(2*pick()-1)*n
 const [red,green,blue]=shade[id]
 const normal=V(),offset=V(),axis=V(),bin=V(),tangent=V()
 const rest=V(),swept=V(),dot=V()
 const pigment=(base,tone)=>Math.max(22,Math.round(base+tone))
 // A flattened triangular cross-section that also reads edge-on.
 // Collapse all three points to a single vertex at the very tip.
 const ring=(phase,radius,t,lag,colour,style)=>{
  const begin=P.length/3,tip=t===1
  for(let j=0;j<3;j++){
   const vertex=begin+j,next=j===2?begin:vertex+1
   if(t){
    I.push(vertex-3,next-3,tip?begin:vertex)
    if(!tip)I.push(vertex,next-3,next)
   }
   if(tip&&j)continue
   const cs=j?-0.5:1,sn=j===0?0:j===1?.47631:-.47631
   offset.copy(axis).multiplyScalar(cs).addScaledVector(bin,sn)
   dot.copy(rest).addScaledVector(offset,radius).multiplyScalar(10).round()
   P.push(dot.x,dot.y,dot.z)
   dot.copy(swept).addScaledVector(offset,radius).multiplyScalar(10).round()
   A.push(dot.x,dot.y,dot.z)
   offset.normalize().multiplyScalar(127).round()
   N.push(offset.x,offset.y,offset.z)
   F.push(Math.round(255*t),Math.round(255*lag),Math.round(255*phase),style)
   const tone=colour+(j===0?9:-3)
   C.push(pigment(red,tone),pigment(green,tone),pigment(blue,tone),3)
  }
 }
 // A broader brushstroke with one or two fine ends. Disturb the
 // end points, never the buried root. Nearby strokes share a gesture
 // but trail it by slightly different amounts.
 // Stroke families 0-4 in the vertex shader: contour, fringe,
 // long bob, short hair and loose brow curls.
 const a=new T.CubicBezierCurve3(),w=new T.CubicBezierCurve3()
 const lock=(style,width,root,at,wind,lag,num=2,light=0)=>{
  const phase=pick()
  a.v0.fromArray(root);w.v0.copy(a.v0)
  a.v1.fromArray(at[0]);w.v1.fromArray(wind[0])
  normal.copy(a.v0).sub(dot.set(-10,29,0)).normalize()
  for(let j=0;j<num;j++){
   const weight=j?Math.min(width,.72+pick()*.94):width
   const curl=sym(j?10:2),fork=sym(j?15:3),lift=sym(j?11:2)
   const tint=light+sym(8)+(j===1?-8:j===2?15:0)
   a.v2.fromArray(at[1]).add(dot.set(0,0,fork*.39))
   a.v3.fromArray(at[2]).add(dot.set(curl,lift,fork))
   w.v2.fromArray(wind[1]).add(dot.set(lift*.57,curl*.66,fork*.37))
   w.v3.fromArray(wind[2]).add(dot.set(fork,curl,lift))
   const key=(phase+j*.097)%1,delay=T.MathUtils.clamp(lag+j*.076,0,1)
   const n=(style===3?5:style===2?10:8)-(j?2:0)
   for(let i=0;i<=n;i++){
    const t=i/n,h=1-t
    tangent.subVectors(a.v1,a.v0).multiplyScalar(h*h)
     .addScaledVector(dot.subVectors(a.v2,a.v1),2*t*h)
     .addScaledVector(dot.subVectors(a.v3,a.v2),t*t)
    if(!i)axis.crossVectors(tangent,normal).normalize()
    bin.crossVectors(axis,tangent).normalize()
    axis.crossVectors(tangent,bin).normalize()
    const fade=h*(.62+1.62*t)
    const turn=sin(6.28*t+phase*6.28)*t
    a.getPoint(t,rest)
    w.getPoint(t,swept).addScaledVector(bin,turn*(style===3?3:9))
    ring(key,weight*fade,t,delay,tint,style)
   }
  }
 }

 if(id==='tsubame'||id==='kitsune'){
  const bob=id==='kitsune',count=bob?12:20
  // Broken fringe. Leave a few short wisps on the brow and give
  // the central locks room to turn back between their neighbours.
  for(let i=0;i<count;i++){
   const s=2*(i+.4)/count-1,z=76*s,y=12*s*s
   const h=(bob?53:42)+sym(14)-y
   const ht=(bob?153:156)+sym(bob?14:22)-1.5*y
   const x=(bob?109:125)-y
   const f=bob?5+sym(33):-14+sym(34)
   lock(1,(bob?2:3.6)+pick()*4,[59-y,114-y,.5*z],
    [[x-28,146-y,z*.75],[x+16,91-y,z*.9],[x-5,h,z+sym(8)]],
    [[x+3,129-y,z*.72],[68+sym(17),ht+29,z*1.1],[f,ht+sym(12),z*1.12+sym(22)]],
    pick()*.79,i%3===0?3:2)
  }
 }
 if(id==='tsubame'||id==='mikado'){
  const curl=id==='mikado'
  for(let i=0;i<26;i++){
   const s=(i+.45)/13-1,z=81*s,y=29*s*s
   const x=50+sym(34),h=153+sym(7)-y-(curl?3:0)
   const tip=h+11+sym(16)
   const length=107+sym(19)
   lock(0,4.7+pick()*5,[x*.75,111-y,.6*z],
    [[x+10,h,z],[x-36,h+6,z],[x-74+sym(22),h-7,z+sym(18)]],
    [[x+36,h+26,z],[x-53,tip+12,z+sym(15)],[x-length,tip-17+sym(14),z+sym(30)]],
    .26+pick()*.65,i%3?2:3)
  }
  // Separate fan over the nape.
  for(let i=0;i<24;i++){
   const s=i/11.5-1,z=s*89,h=144-39*s*s
   const x=-51+sym(22),fall=sym(27)
   lock(0,(curl?5:3)+pick()*5,[x,h-33,z*.83],
    [[x-24,h+16,z],[x-71,h-16,z*1.31],[x-82,h-70+sym(21),z*1.28]],
    [[x-8,h+26,z],[x-91,h-24+fall,z*1.18],[x-131+sym(22),h-40+fall+sym(22),z*1.11]],
    .16+pick()*.7,2)
  }
 }
 for(const sign of [-1,1]){
  const z=x=>x*sign
  if(id==='tsubame'){
   for(let i=0;i<12;i++){
    const f=i/11,r=51-146*f,h=96+sym(20)-39*f
    const d=127-19*f+sym(6)
    lock(0,3.2+pick()*3,[r,h,z(76)],
     [[r+14,h+17,z(d)],[r-7,h-37,z(d+21)],[r-39,h-82+sym(18),z(d-14)]],
     [[r+14,h+23,z(d+5)],[r-19,h-12,z(d+37)],[r-88-f*10,h-4+sym(42),z(d+13+sym(12))]],
     .14+.51*f,3)
   }
  }else if(id==='kitsune'){
   for(let i=0;i<18;i++){
    const f=i/17,x=54-161*f,h=-145+sym(22)
    const d=103+23*sin(3.41*f)+sym(6)
    const y=-86+sym(67)
    lock(2,3.1+pick()*5,[x*.84,68,z(79)],
     [[x+26,54,z(d+23)],[x-21,-93,z(d)],[x+sym(14),h,z(d+sym(18))]],
     [[x+10,16,z(d+28)],[x-56,y-32+sym(25),z(d+41)],[x-131+sym(38),y,z(d+18+sym(24))]],
     .18+pick()*.72,i%3?2:3)
   }
   for(let i=0;i<23;i++){
    const f=i/22,x=-125+sym(14),d=z(97*f),h=-117+sym(23)
    const y=-65+sym(51)
    lock(2,5.3+pick()*6,[x*.7,58,d*.74],
     [[x-36,17,d],[x-31,-109,d*1.06],[x+sym(14),h,d+sym(10)]],
     [[x-31,9,d],[x-78,y-36,d*1.25],[x-152+sym(38),y,d*1.36+sym(24)]],
     .10+pick()*.75,2)
   }
  }else if(id==='mikado'){
   for(let i=0;i<16;i++){
    const t=i/15,x=82-134*t,h=145-37*t+sym(16)
    const d=122+sym(11)
    lock(0,2+pick()*4.5,[x*.56,h-33,z(40)],
     [[x+26,h+40,z(73)],[x-15,h-46,z(d)],[x-26,h-67+sym(31),z(d+9)]],
     [[x+18,h+50,z(98)],[x-51,h-19,z(d+36)],[x-116,h-22+sym(36),z(d+5+sym(17))]],
     .18+pick()*.63,3)
   }
  }else if(id==='shihu'){
   for(let i=0;i<9;i++){
    const x=44+sym(13),d=z(83+sym(12)),h=24+sym(11)
    lock(0,1.9+pick()*2.4,[x,52,d*.73],
     [[x+45,h+59,d*.87],[x+43,h-22,d*1.42],[x+6,h-59,d*1.16]],
     [[x+56,h+30,d],[x+19,h-46,d*1.61],[x-64,h-42+sym(15),d*1.51]],pick()*.73)
   }
   for(let i=0;i<10;i++){
    const x=-74+sym(21),y=86+sym(46),d=z(27+sym(20))
    lock(0,2.21,[x*.9,Math.min(y,105),d*.64],[[x-13,y+40,d*1.9],[x-67,y+22,d*1.52],[x-56,y-15,d]],
     [[x-16,y+44,d*1.59],[x-78,y+3,d*1.6],[x-92+sym(26),y-13+sym(34),d]],pick()*.85)
   }
  }else{
   const grey=id==='okami'
   for(let i=0;i<31;i++){
    const f=i/30,x=(grey?74:93)-179*f
    const d=z((grey?97:108)*sqrt(1-.73*(f*2-1)**2)*(.1+pick()*.92))
    const y=(grey?139:155)-.0023*x*x-.0018*d*d
    const width=grey?1.71:1.24
    lock(3,width,[x*.76,y-29,d*.38],[[x-1,y+7,d*.5],[x-21,y-6,d*.62],[x-41,y-9+sym(12),d*.81]],
     [[x-18,y+12,d*.49],[x-29,y+2,d*.66],[x-(grey?65:43),y+9+sym(13),d*.91+sym(14)]],pick(),2,grey?sym(28):sym(16))
   }
  }
 }
 // Fine curls that stay lower and occasionally fall back over the brow.
 for(const sign of [-1,1]){
  const z=x=>x*sign
  if(id==='tsubame'||id==='kitsune'){
   const bob=id==='kitsune'
   for(let i=0;i<7;i++){
    const u=i/6,d=z(25+u*60),x=(bob?102:117)-21*u*u
    const h=47+sym(13)-28*u
    const ht=(bob?38:60)+sym(21)+25*u
    lock(4,1.5+pick()*3,[x*.56,109-u*22,d*.66],
     [[x-7,134,d*.82],[x+4,66,d],[x-6,h,d]],
     [[x+14,120,d*.81],[x+(bob?15:26),75,d*1.32],[x-23+sym(17),ht,d*1.64+sym(13)]],
     .13+pick()*.74,2)
   }
  }
  if(id==='mikado'){
   for(let i=0;i<16;i++){
    const a=i/15,h=119-63*a+sym(15),x=-59+sym(22),d=z(67+37*a)
    lock(0,2.9+pick()*5,[x,h-26,d*.55],
     [[x-6,h+31,d*1.28],[x-58,h-56,d*1.34],[x-69,h-43,d*.75]],
     [[x+27,h+65,d*1.44],[x-70,h-52,d*1.44],[x-115+sym(27),h-20+sym(29),d]],
     .06+.68*pick(),2)
   }
  }
  if(id==='rusa'||id==='okami'){
   const grey=id==='okami'
   for(let i=0;i<15;i++){
    const f=i/14,x=72-154*f,d=z(30+sym(22))
    const y=(grey?136:151)-.0031*x*x
    lock(3,1.6+pick()*3,[x*.78,y-30,d*.62],
     [[x+11,y+7,d],[x-27,y+5,d*1.35],[x-48,y-5+sym(7),d*1.43]],
     [[x+4,y+8,d],[x-12,y+19,d*1.38],[x-45+sym(20),y+14+sym(12),d*1.65+sym(20)]],
     pick()*.69,2,grey?sym(22):sym(12))
   }
  }
 }
 // Only the fine hairs below the tie give way. The bun keeps its
 // weight and silhouette, and the earrings don't drag the hair.
 if(id==='shihu'){
  for(const s of [-1,1]){
   for(let i=0;i<10;i++){
    const f=i/9,x=-47-49*f,y=-46-19*f+sym(11),d=s*(113-20*f+sym(3))
    lock(0,1.4+pick()*.93,[x+9,y+43,d*.74],
     [[x-9,y+21,d*1.19],[x+6,y-7,d*1.05],[x+3,y-17,d*.96]],
     [[x-8,y+8,d*1.19],[x-44,y+22,d*1.24],[x-71,y-11+sym(21),d*1.21]],
     .32+.59*pick(),i%3?1:2)
   }
   for(let i=0;i<12;i++){
    const f=i/11,x=-136+39*f*f,y=-62-16*f+sym(6),d=s*(82*f+3)
    lock(0,1.73+pick()*.88,[x+12,y+49,d*.68],
     [[x-20,y+14,d*1.18],[x-2,y+5,d*1.05],[x+13,y-13,d*.99]],
     [[x-18,y+12,d*1.17],[x-36,y+17,d*1.38],[x-41+sym(20),y-19+sym(18),d*1.28]],
     .11+pick()*.79,i%2?2:1)
   }
  }
 }
 // Close-cut temples. Let the tips break up the outline just behind
 // the ears and over the collar, following the combed part on Chen.
 if(id==='rusa'||id==='okami'){
  const grey=id==='okami'
  for(const s of [-1,1]){
   for(let i=0;i<14;i++){
    const f=i/13,x=2-89*f,y=55-37*f+sym(25)
    const d=s*((grey?110:124)-15*f*f+sym(4))
    lock(3,1.46+pick()*.98,[x+9,y+11,d*.71],
     [[x-9,y+7,d*1.02],[x-32,y-13,d*.99],[x-51,y-32,d*.82]],
     [[x-12,y+8,d*1.08],[x-31,y+1,d*1.10],[x-56,y-8+sym(15),d*.96]],
     .14+pick()*.78,2,grey?sym(37):sym(19))
   }
   for(let i=0;i<14;i++){
    const f=i/13,x=(grey?-116:-141)+(grey?27:29)*f*f
    const y=grey?23-42*f+sym(20):8-45*f+sym(23),d=s*(71*f+2)
    lock(3,1.42+pick()*1.06,[x+17,y+31,d*.76],
     [[x-12,y+11,d*.97],[x-5,y-11,d],[x+11,y-24,d*.92]],
     [[x-14,y+13,d*1.14],[x-19,y+7,d*1.20],[x-24+sym(11),y+sym(14),d*1.19]],
     .25+pick()*.67,i%2?2:1,grey?-21+sym(20):sym(17))
   }
  }
 }

 const g=new T.BufferGeometry()
 for(const [name,a,size] of [['position',new Int16Array(P),3],['air',new Int16Array(A),3],
  ['normal',new Int8Array(N),3],['fibre',new Uint8Array(F),4],['paint',new Uint8Array(C),4]])
  g.setAttribute(name,new T.BufferAttribute(a,size))
 g.setIndex(I)
 return g
}

export const fibreVS=`
 ${billowVS}
 in vec3 position,air,normal;
 in vec4 fibre,paint;
 uniform vec3 locksL,locksR,locksBack,forelock;
 uniform vec4 sweep,ripple;
 uniform float strokeZoom;
 vec3 stroke(){
  vec3 p=position*.0001;
  float t=fibre.x/255.,lag=fibre.y/255.,seed=fibre.z/255.;
  float style=fibre.w;
  float delay=clamp(lag*2.,0.,2.);
  float load=mix(mix(forelock.x,forelock.y,min(delay,1.)),forelock.z,max(0.,delay-1.));
  float k=6.28*seed-4.91*t+1.03*lag;
  float gust=sin(k+.5*ripple.y);
  float wave=sin(6.53*t+k*.31-ripple.y);
  float wake=sin(7.9*t+5.*seed-ripple.z)*ripple.w;
  float y=wave*.007+wake*.0026;
  float side=clamp(p.z*10.,-1.,1.);
  float lift=load*(.84+.22*seed+.19*side*sweep.x)+.074*gust*ripple.x;
  if(style==4.)lift+=.41*ripple.x*gust;
  if(style==3.)lift*=3.23;
  float ratio=clamp(.67*lift+.043*ripple.x,0.,1.);
  float gain=mix(ratio,smoothstep(0.,1.,ratio),.39);
  float scale=style==3.?.46:1.;
  vec3 flow=mix(mix(locksL,locksR,.5+.5*side),locksBack,lag);
  p=mix(p,air*.0001,gain);
  if(style==1.){
   float roll=t*gain*(1.-gain);
   p.xy+=roll*vec2(.144,.104);
  }
  float edge=t*t*(2.-t);
  p+=flow*t*(style==2.?.48:.35);
  p.z+=edge*scale*(.030*sweep.x+(.010*gust+.005*wave)*ripple.x);
  p.y+=edge*scale*((style==2.?.017:.011)*gust+y)*ripple.x;
  if(style==4.)p.x+=.014*edge*gust*ripple.x;
  p.x+=edge*scale*(.010*gust+.006*wake+.013*sweep.y)*ripple.x;

  // Preserve a few silhouette strokes as the head shrinks. Vary
  // their width between root and end, keeping taper at both ends.
  float pen=strokeZoom*step(fract(79.17*seed),.275);
  float flare=pen*smoothstep(0.,.39,t)*(1.-smoothstep(.71,1.,t));
  p+=normal*(flare*(.0051/127.)*(style==3.?.77:1.));
  float fan=pen*edge*clamp(ripple.x*1.84,0.,1.);
  float tilt=seed+.31*wave+.13*gust;
  if(style==0.||style==2.||style==3.){
   p+=fan*scale*vec3(-.018-.021*seed,.012+.026*tilt,.019*(side+gust));
  }else if(style==1.){
   p+=fan*vec3(.022-.040*gain,.031*tilt,.016*side);
  }
  if(style==2.){
   p.xy+=hemArc(position*.0001,p,t,seed);
   // Hair peels out into the flow at the crest. Guide the longest
   // wisps back rather than letting their tips point straight up.
   float excess=max(0.,p.y+.073+.016*seed+.012*gust);
   float guide=smoothstep(.24,.83,t)*smoothstep(.19,.79,ripple.x);
   p.y-=guide*(excess*excess/(.028+excess));
   float reach=max(0.,-p.x-.255-.026*seed);
   p.x+=guide*(reach*reach/(.135+reach));
  }else if(style==0.||style==3.){
   vec2 gusts=gustAngle(position.z*.0001);
   float flip=mix(gusts.x,gusts.y,t)*edge;
   flip*=1.-.57*smoothstep(.06,.196,p.y)*smoothstep(-.1,.86,flip);
   float weight=style==3.?.21:sweep.w>.4?1.:.65;
   p.xy+=flip*weight*vec2(-.011,.022+.009*seed);
   if(sweep.w>.4){
    float crest=max(0.,p.y-.123+.027*seed);
    float reach=max(0.,-p.x-.167);
    float spread=max(0.,abs(p.z)-.132);
    p.z-=sign(p.z)*spread*edge*ripple.x*.46;
    p.xy+=edge*ripple.x*vec2(reach*reach/(.109+reach),-.68*crest);
   }
  }
  return p;
 }`
