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
 return {billow:{value:new T.Vector4(0,0,0,0)},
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
 uniform vec3 locksL,locksR,locksBack,forelock;
 uniform vec4 sweep,ripple;

 float layerLift(float lag){
  return mix(mix(forelock.x,forelock.y,min(1.,lag*2.)),forelock.z,max(0.,lag*2.-1.));
 }
 vec3 comb(vec3 p){
  if(lockWeight.x==0.)return p;
  vec3 flow=mix(mix(locksL,locksR,lockWeight.y),locksBack,lockWeight.z);
  float u=strand.x,lag=strand.y,seed=strand.z;
  float bang=strand.w;
  bool bob=sweep.w<-.5,ming=sweep.w>.95,curl=!ming&&sweep.w>.1;
  float layer=smoothstep(0.,1.,u);
  float side=clamp(11.2*p.z,-1.,1.);
  float tip=clamp((.146-p.y)*8.62,0.,1.);
  float loose=step(.001,lag+seed);
  float gust=min(1.,sweep.z);
  float crossWind=sweep.x;
  float end=layer*u;
  // Travel along the painted strand. The shell inside the locks
  // carries the roots but does not follow the free end one for one.
  float k=6.62*u+4.31*seed-2.16*lag;
  float slow=sin(k-ripple.y),bend=cos(k-ripple.y);
  float flick=sin(k*1.17-ripple.z)*ripple.w*u;
  float wave=sin(9.*seed+1.72*side-4.8*u+.5*ripple.y);
  float hood=smoothstep(.051,.134,p.y);
  float wind=lockWeight.x*(1.-bang*.74);
  vec3 d=flow*wind*(.64+.37*layer-.39*hood);
  float mellow=lockWeight.w*max(0.,-d.x);
  d.x+=.85*mellow;
  d.y+=.23*mellow;
  float crown=hood*(1.-.63*bang);
  d.x-=crown*sweep.z*(.008+.006*lockWeight.x);
  d.y+=crown*sweep.z*(.005+.004*lockWeight.x);
  d.z+=crown*crossWind*.012;
  if(bob){
   // Sweep around the base of the ear, with longer strands trailing.
   // A low hem on the inside breaks up the silhouette from behind.
   float skirt=1.-smoothstep(-.142,.045,p.y);
   float loft=clamp(.74*sweep.z-.19*flow.x+.22*ripple.x,0.,1.18);
   // Sweep the middle of the lock first and let the ripples travel
   // down the last few centimetres. Turning every point by its local
   // wave angle folds the tip over on itself.
   float radius=clamp(.036-p.y,0.,.211);
   float flutter=sin(20.2*seed+.8*side-.5*ripple.y);
   float skirtTip=radius*4.74;
   float wing=sin(29.1*seed+1.74*side);
   float a=loft*(.36+loose*(.31+.21*wing+.19*flutter));
   float fall=loft*skirtTip*loose;
   d.x*=1.-.78*skirt;
   d.y*=1.-.62*skirt;
   d.z*=1.-.44*skirt;
   float hem=smoothstep(.32,1.,skirtTip);
   d.x-=radius*sin(a)*(.53+.24*hem)+.044*fall*skirtTip;
   d.y+=radius*(1.-cos(a))*(.26+.69*hem)+(.012*wave+.010*slow)*fall;
   d.y-=.013*sin(3.14*skirtTip)*loose*loft;
   d.xy+=hemArc(p,p+d,layer,seed);
   float crest=max(0.,p.y+d.y+.066);
   float drop=hem*crest*crest/(.039+crest)*gust;
   d.xy-=drop*vec2(.25,.73);
   d.z+=skirt*(.028*crossWind+side*gust*(loose*(.015+.013*bend)-.008));
  }
  if(max(bang,lockWeight.w)>0.&&tip>0.){
   float load=layerLift(lag);
   float lift=load*(.99+.19*seed-.32*lag+.36*crossWind*side);
   if(ming)lift*=1.-.58*smoothstep(.55,.94,lag);
   if(bob)lift*=1.-.61*smoothstep(.44,.93,lag);
   float span=clamp((lift-.056)/1.56,0.,1.);
   float fan=mix(span,smoothstep(0.,1.,span),.58);
   float rippleGate=layer*gust;
   float amp=ming?1.44:bob?1.32:curl?.31:1.05;
   float a=fan*tip*(.34+.66*tip)*(amp+.28*(seed-.43));
   vec2 r=p.xy+vec2(.016,-.037);
   float flare=fan*tip*tip*(.013+.018*seed+.011*slow);
   if(ming){
    a+=fan*tip*.14;
    flare+=fan*(.0035*sin(4.2*tip)+.003*wave*tip-.031*tip*tip);
   }
   if(bob){
    a+=.17*fan*tip*tip;
    flare-=fan*tip*(.009+.021*tip);
   }
   float ca=cos(a),sa=sin(a);
   vec2 at=vec2(r.x*ca-r.y*sa,r.x*sa+r.y*ca);
   d.xy+=bang*(at-r+flare*vec2(ca,sa));
   d.x+=bang*tip*(.019*sweep.y-.014*rippleGate*seed);
   d.y-=bang*end*fan*.013*abs(side);
   d.z+=bang*tip*((.021*fan+.005*wave*gust)*(side+seed-.5)+
    (ming?.043:.032)*crossWind);
   // Infill shadows between the locks are much closer to the skin.
   float cover=lockWeight.w*(1.-bang)*tip*fan;
   d.xy+=cover*vec2(-.015,.014);
   d.z+=cover*(.021*side+.012*crossWind);
  }
  if(ming||curl){
   float back=(1.-smoothstep(-.142,.053,p.x))*lockWeight.x;
   float temple=smoothstep(.061,.132,abs(p.z))*smoothstep(-.047,.056,p.y);
   float slip=(.49+.51*loose)*(.32+.68*layer);
   float edge=(back+.38*temple)*slip*(ming?1.:.53);
   d.x-=(.050*edge+.012*crown)*sweep.z;
   vec2 wake=gustAngle(p.z);
   float whip=mix(wake.x,wake.y,layer);
   d.y+=((.027+.023*seed+.014*wave)*sweep.z+.019*whip)*edge;
   d.x-=.009*edge*whip;
   d.z+=edge*(.031*crossWind+(.016+.012*wave)*gust*side);
   // Once clear of the temple, a side gust skims the crown.
   float z=p.z+d.z;
   float rim=max(0.,abs(z)-.112);
   float turn=min(max(0.,sign(z)*d.z),.94*rim*rim/(.009+rim));
   d.z-=sign(z)*turn;
   d.x-=.19*turn;
   float tuft=smoothstep(.135,.184,p.y);
   d.x-=.009*tuft*sweep.z;
   d.y-=.013*tuft*sweep.z;
  }
  if(u>0.&&ripple.x>0.){
   float shape=u*u*(2.-u)*ripple.x;
   float sway=(.006*slow+.0029*flick)*shape;
   d.x+=sway*mix(.89,.61,bang);
   d.y+=mix(.0047*bend*shape,.76*sway,bang);
   d.z+=.006*bend*shape*(.78+.52*lag);
  }
  float z=p.z+d.z;
  float rim=bang*smoothstep(.079,.142,abs(z));
  float spill=rim*gust*max(0.,abs(z)-.083);
  d.x-=.67*spill;
  d.z-=sign(z)*.76*spill;
  vec2 radial=normalize(vec2(p.x+.024,p.z)+vec2(.00001));
  float toward=min(0.,dot(d.xz,radial));
  d.xz-=radial*toward*mix(.23,.94,smoothstep(-.16,-.053,p.y))*(1.-max(bang*bang,smoothstep(.053,.126,p.y+d.y)));
  // Wind from behind can press hair through the occiput. Seat the
  // short underlayer against the neck, leaving the long hem free.
  if(!bob){
   float rear=(1.-smoothstep(-.09,-.023,p.x))*(1.-smoothstep(.059,.123,abs(p.z)));
   float nape=rear*(1.-smoothstep(-.048,.024,p.y));
   d*=1.-.98*nape*smoothstep(-.017,.001,flow.x+.32*abs(flow.z));
  }
  return p+d;
 }`
