// Rest-space zones for the loose ends of each haircut. Use the same
// deformation for the ink strokes and their fill. Eyes, ears, bandanna,
// glasses and skin keep their own facial animation.
import * as T from '../lib/three.module.min.js'
const {smoothstep:fade,clamp}=T.MathUtils
const V=()=>new T.Vector3()

// Every painted lock (and its narrow ink stroke) occupies a connected
// range of the artist's mesh. Bind once, in rest space. Two nearly
// identical strips are one lock: its outline mustn't lag behind its fill.
function bindLocks(mesh,start,end,short){
 const {position:p,paint}=mesh.attributes,index=mesh.index.array
 const reach=new Uint16Array(p.count),strips=new Uint8Array(4*p.count)
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2],first=Math.min(a,b,c)
  if(first>=start&&first<=end)reach[first]=Math.max(reach[first],a,b,c)
 }
 const layers=[]
 let last
 for(let a=start,b;a<=end;a=b+1){
  let crown=-1,tip=1,tx=0,tz=0,front=0
  b=a
  for(let i=a;i<=b;i++){
   b=Math.max(b,reach[i])
   const y=p.getY(i)*.00001,x=p.getX(i)*.00001
   crown=Math.max(crown,y)
   front=Math.max(front,x)
   if(y<tip){tip=y;tx=x;tz=p.getZ(i)*.00001}
  }
  // The large scalp shell is the foundation. Do not ripple earrings,
  // the tied headband or the moustache below the lip.
  if(b-a>180||crown<.043||crown-tip<.018||paint.getX(a)>127)continue
  const bang=fade(front,.055,.099)*(1-fade(Math.abs(tz),.07,.106))*fade(tip,-.035,.024)
  const depth=.58*front+.42*tx+.30*Math.abs(tz)-.135*tip
  const phase=.5+.5*Math.sin(129*tz-41*tx+29*tip)
  const root=Math.max(tip+.008,Math.min(crown-.008,.11+.036*(1-bang)))
  let strip={tx,tz,tip,root,bang,depth,phase,a,b}
  if(last&&Math.abs(tx-last.tx)+Math.abs(tz-last.tz)+Math.abs(tip-last.tip)<.006){
   strip=last
   strip.b=b
  }else{
   last=strip
   if(bang>.105&&(short||tip<.072))layers.push(strip)
  }
  for(let i=a;i<=b;i++){
   const j=i*4
   const u=clamp((strip.root-p.getY(i)*.00001)/(strip.root-strip.tip),0,1)
   strips[j]=Math.round(255*u)
   strips[j+1]=Math.round(255*clamp(.5-.3*strip.tx+.24*strip.tz,0,1))
   strips[j+2]=Math.round(255*strip.phase)
   strips[j+3]=Math.round(255*strip.bang)
  }
 }
 // Sort within a haircut. A deep layer of a straight bob can sit
 // farther forward than a swept-back lock of Chen's grey hair.
 layers.sort((l,r)=>r.depth-l.depth)
 for(let k=0;k<layers.length;k++){
  const {a,b}=layers[k]
  const delay=Math.round(255*fade((k+.5)/layers.length,.12,.88))
  for(let i=a;i<=b;i++)strips[i*4+1]=delay
 }
 mesh.setAttribute('strand',new T.BufferAttribute(strips,4,true))
}


// The artist tagged moving hair with channel 3. The untagged infill
// between these runs is part of the locks, too. Build the weights once,
// in four bytes per vertex, only for the detailed walk-up head.
export function hairUniforms(actor){
 const mesh=actor.face
 const {paint,position}=mesh.attributes
 if(!mesh.attributes.lockWeight){
  let start=0,end=paint.count-1
  while(start<=end&&paint.getW(start)!==3)start++
  while(end>start&&paint.getW(end)!==3)end--
  const weights=new Uint8Array(4*paint.count)
  const bob=actor.id==='kitsune',bun=actor.id==='shihu'
  const short=actor.id==='rusa'||actor.id==='okami'
  bindLocks(mesh,start,end,short)
  for(let i=start;i<=end;i++){
   // The gold hoops sit inside the bun's index range. Even the
   // shaded back of each hoop is brighter than its neighbouring ink.
   if(bun&&paint.getW(i)!==3&&paint.getX(i)>80)continue
   const x=position.getX(i)*.00001,y=position.getY(i)*.00001,z=position.getZ(i)*.00001
   // Chen's moustache shares the hair pigment. Leave it on his lip.
   if(actor.id==='okami'&&x>.021&&y<0)continue
   const temple=fade(x,.011,.102),front=temple*(1-fade(Math.abs(z),.068,.109))
   const nape=1-fade(y,-.14,.062)
   const fringe=front*(1-fade(y,.026,.119))
   const side=(1-front)*nape
   const outer=fade(Math.hypot((x+.022)*.93,y-.031,z*1.12),.109,.163)
   const crown=fade(y,.112,.189)*outer
   // Close-cropped strokes move at the tips. A heavy bob carries
   // through lower down. The bun rocks very little under its tie.
   let free=short?.24*side+.41*outer+.27*crown:
     .32*outer+.82*fringe+(.87+.12*temple)*side+.59*crown
   if(bob)free=.15*outer+.40*fringe+side*(.41+.68*nape)+.19*crown
   if(bun)free*=.97-.68*fade(y,.015,.091)
   const index=i*4
   weights[index]=Math.round(255*clamp(free,0,1))
   weights[index+1]=Math.round(255*fade(z,-.105,.105))
   weights[index+2]=Math.round(255*clamp(.58*side+.47*(1-fade(x,-.154,.047)),0,1))
   weights[index+3]=Math.round(255*front)
  }
  mesh.setAttribute('lockWeight',new T.BufferAttribute(weights,4,true))
 }
 return {billow:{value:new T.Vector4(0,0,0,0)},tuft:{value:Array.from({length:12},V)},
  locksL:{value:V()},locksR:{value:V()},locksBack:{value:V()},forelock:{value:V()},
  sweep:{value:new T.Vector4()},ripple:{value:new T.Vector4()}}
}

// Both the broad strokes and the outline turn through the same arc.
// Rotate the part below the ear about its rest position. A drooping
// end can fall back towards the collar, never through the neck.
export const billowVS=`
 uniform vec4 billow;
 vec2 gustAngle(float side){
  return mix(billow.xz,billow.yw,smoothstep(-.084,.084,side));
 }
 vec2 hemArc(vec3 rest,vec3 bent,float layer,float seed){
  if(all(equal(billow,vec4(0.))))return vec2(0.);
  float fall=clamp(.028-rest.y,0.,.206);
  vec2 wind=gustAngle(rest.z);
  float tip=smoothstep(.042,.189,fall)*(.71+.29*layer);
  float angle=mix(wind.x,wind.y,tip)*(.35+.081*seed)*smoothstep(.009,.152,fall);
  // Once the arc has straightened, leave only a flick at the tip.
  angle*=1.-.78*smoothstep(-.116,.034,bent.y)*smoothstep(-.025,.207,angle);
  vec2 arm=clamp(vec2(rest.x-bent.x,.028-bent.y),vec2(0.),vec2(.189,.184));
  angle=clamp(angle,-.88*arm.x/(arm.y+.51*arm.x+.006),.58);
  float a=angle*angle;
  return vec2(-arm.y,arm.x)*(angle*(1.-a/6.))+arm*(a*(.5-a/24.));
 }
`
export const strandVS=`
 ${billowVS}
 in vec4 lockWeight,strand;
 in float bundle;
 uniform vec3 tuft[12];
 uniform vec3 locksL,locksR,locksBack,forelock;
 uniform vec4 sweep,ripple;

 float layerLift(float lag){
  return mix(mix(forelock.x,forelock.y,min(1.,lag*2.)),forelock.z,max(0.,lag*2.-1.));
 }
 vec3 comb(vec3 p){
  float free=lockWeight.x;
  if(free==0.)return p;
  float u=strand.x,lag=strand.y,seed=strand.z;
  bool bob=sweep.w<-.5,ming=sweep.w>.95,curl=!ming&&sweep.w>.1;
  float side=clamp(9.4*p.z,-1.,1.);
  float bang=strand.w,layer=smoothstep(.04,.93,u);
  vec3 flow=mix(mix(locksL,locksR,lockWeight.y),locksBack,lockWeight.z);
  float gust=clamp(sweep.z,0.,1.),crossWind=sweep.x;
  float phase=6.62*u+4.31*seed-2.16*lag;
  float slow=sin(phase-ripple.y),bend=cos(phase-ripple.y);
  float flick=sin(phase*1.17-ripple.z)*ripple.w;
  float wave=sin(9.*seed+1.72*side-4.8*u+.5*ripple.y);
  vec2 wake=gustAngle(p.z);
  float whip=mix(wake.x,wake.y,layer);
  float hood=smoothstep(.046,.143,p.y);
  float temple=smoothstep(.056,.127,abs(p.z));
  vec3 d=flow*free*(.65+.28*layer-.31*hood)*(1.-.89*bang);
  vec3 inertia=tuft[int(bundle)]*free;
  // Short hair bends around the crown, not straight through it.
  float trailing=1.-smoothstep(-.116,.036,p.x);
  float gustSide=temple*(1.-trailing);
  float edge=trailing+.8*gustSide;
  if(ming||curl){
   float fan=(ming?1.:.76)*edge*free;
   float speed=.42+.58*layer;
   d.x-=fan*speed*(.030*gust+.007*whip);
   d.y+=fan*((.019+.009*wave+.009*seed)*gust+.013*whip);
   d.z+=fan*(.017*crossWind+(.011+.005*bend)*side*gust);
  }
  d.x-=free*hood*.015*gust;
  d.y+=free*hood*.008*gust;
  d.z+=free*hood*.010*crossWind;
  if(bob){
   // Bend the bob around the ear. The hem travels further than the
   // middle but uses a shorter lever as the ends approach the shoulder.
   float radius=clamp(.031-p.y,0.,.21);
   float skirt=smoothstep(.034,.166,radius);
   float fall=clamp(.56*gust-.18*flow.x+.27*ripple.x,0.,1.);
   float flutter=sin(12.7*seed+.83*side-.5*ripple.y);
   float phaseLift=.10*sin(13.1*seed+1.7*side)+.11*flutter;
   float angle=fall*(.78+phaseLift)*smoothstep(.0,.19,radius);
   float spread=.26+.74*skirt;
   float caught=fall*skirt*free;
   d*=1.-vec3(.72,.66,.42)*skirt;
   d.x-=radius*sin(angle)*(.64+.36*free);
   d.y+=radius*(1.-cos(angle))*(.59+.40*skirt)+(.006*wave+.009*slow)*caught;
   d.xy+=hemArc(p,p+d,layer,seed)*spread;
   d.z+=spread*free*(.026*crossWind+side*gust*(.007+.010*bend));
   float crest=max(0.,p.y+d.y+.061);
   d.y-=caught*crest*crest/(.025+crest);
  }
  if(bang>.001){
   // The fringe rides a curved skull. Turn the outer locks first,
   // keeping a much shorter layer just skimming the brow.
   float tip=clamp((.155-p.y)*7.8,0.,1.);
   float load=layerLift(lag)*(.94+.16*seed+.19*crossWind*side);
   float lift=clamp((load-.035)/1.37,0.,1.);
   lift*=1.-(ming?.72:bob?.67:.53)*smoothstep(.09,1.,lag);
   float fan=mix(lift,smoothstep(0.,1.,lift),.39);
   float weight=bang*smoothstep(.02,.62,free);
   float a=fan*tip*(.55+.45*tip)*(ming?1.60:bob?1.46:curl?.39:1.15)*(.93+.14*seed);
   float ca=cos(a),sa=sin(a);
   vec2 r=p.xy+vec2(.014,-.033);
   vec2 at=vec2(r.x*ca-r.y*sa,r.x*sa+r.y*ca);
   float flare=fan*tip*(.003+.011*seed+.006*slow);
   d.xy+=weight*(at-r+flare*vec2(ca,sa));
   d.x+=weight*tip*(.017*sweep.y-.007*gust*seed);
   d.z+=weight*tip*((.017*fan+.004*wave*gust)*(side+seed-.5)+.027*crossWind);
  }
  float shake=ripple.x*free;
  d+=vec3(.0047*slow+.0022*flick,.0053*bend+.0016*flick,.0045*bend)*shake;
  d+=inertia;
  // A shoulder turn or a following wind may press hair against the
  // skull. Remove only inward displacement; never fan through an ear.
  vec3 radial=normalize(vec3(p.x+.014,max(-.032,p.y-.024),p.z)+vec3(.00001));
  float rim=min(0.,dot(d,radial));
  float relief=(1.-smoothstep(.17,.77,bang))*(1.-.75*smoothstep(.047,.144,-p.y));
  d-=radial*rim*relief;
  float spread=max(0.,abs(p.z+d.z)-.130);
  d.z-=sign(p.z+d.z)*min(abs(d.z),spread*.57);
  // Smoothly bury the first rings, including the inner lining.
  return p+d*smoothstep(0.,.19,free);
 }`
