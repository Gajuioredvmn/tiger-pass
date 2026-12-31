// Hand and wardrobe measurements for the cockpit. Keep separate from
// race AI so viewing a driver's hands never switches on their behaviour.
// Shape: palm breadth, soft tissue offset (mm), forearm girth, exposed
// wrist length (m). Bone lengths and contact anchors stay in grip space.
function look(style,skin,cloth,shape){return {style,skin,cloth,shape}}
// Swatches from the six walk-up meshes, in their original paint space.
// The cabin's base is a multiplier shared with the older uncostumed grip.
export const gripBase=[.53,.224,.115]
const pigment=c=>(c/255)**2.2
function painted(style,palm,coat,shape){
 return look(style,palm.map((v,i)=>pigment(v)/gripBase[i]),coat.map(pigment),shape)
}
const plain=look(0,[1,1,1],[.0302,.0356,.0528],[1,0,1,0])
const styles={
 tsubame:painted(1,[242,192,153],[74,107,167],[.965,-.39,1,0]),
 shihu:  painted(2,[242,184,139],[135,63,57],[.90,-1.12,.985,.35]),
 kitsune:painted(3,[249,204,177],[125,106,135],[.855,-1.52,.966,0]),
 mikado: painted(4,[243,195,159],[96,134,125],[.944,-.58,.995,.150]),
 rusa:   painted(5,[194,133,89],[61,71,101],[1.036,.42,1.025,.160]),
 okami:  painted(6,[217,158,115],[140,105,85],[.985,-.32,1,.111]),
 // Fitting studies only. These do not register cars or opponents.
 kai:    look(7,[.93,.89,.85],[.021,.021,.026],[1.006,.17,1,.355]),
 kun:    look(8,[1.04,1.05,1.04],[.45,.366,.25],[1.064,.64,1.04,.325])
}
export const handProfile=id=>styles[id]??plain

// Metres from the wrist crease towards the elbow. The bracelet fit,
// contact shadow and watch centre share the same cross-section.
export const watchOffset=.036
export const watchRadius=style=>style===4 ? .0294 : style===5 ? .0308 : .0262

// Use the same dimensions and taper on baked and articulated hands.
// Keep the joint bulges at ~38% and ~62%, preserve the tips and the
// opposing pads, and take most of the width from the finger flanks.
export const handFit=`
uniform vec4 handShape;
uniform float handSide, handStyle;
// Blend the two exposed surfaces onto a shared wrist section. The
// cut ends turn inside the skin so their flat normals stay hidden.
void fitWrist(inout vec3 p,inout vec3 normal,vec3 centre,vec3 axis,bool hand){
 vec3 offset=p-centre;
 float d=dot(offset,axis);
 float weight=smoothstep(-.052,-.004,d)*(1.-smoothstep(.009,.042,d));
 if(weight<=0.)return;
 vec3 radial=offset-axis*d;
 float r=length(radial);
 if(r<.005)return;
 vec3 outDir=radial/r;
 float sink=hand?smoothstep(.001,.014,d):1.-smoothstep(-.012,-.001,d);
 // Ease the heel of the palm into the exposed wrist. Both meshes
 // meet on the same ring, including a rolled sleeve in a tight turn.
 float radius=(handStyle==2.||handStyle==6.) ? .0301 :
              (handStyle==4.||handStyle==5.) ? .0292 : .026;
 float target=handShape.z*(radius+.0011*smoothstep(.0,.041,d))-.0035*sink;
 p+=outDir*weight*(target-r)*smoothstep(.005,.014,r);
 normal=mix(normal,outDir,weight);
}
void seatBracelet(inout vec3 p,mat3 joints){
 if(handSide>=0.||(handStyle!=4.&&handStyle!=5.&&handStyle!=8.))return;
 vec3 axis=normalize(joints[1]-joints[0]);
 float d=dot(p-joints[0],axis);
 vec3 offset=p-joints[0]-axis*d;
 float r=max(.00001,length(offset));
 float band=1.-smoothstep(.012,.032,abs(d-${watchOffset}));
 float radius=handStyle==4. ? ${watchRadius(4)} : handStyle==5. ? ${watchRadius(5)} : ${watchRadius(8)};
 p+=offset*band*(radius/r-1.);
}
float skinOffset(float t,float digit,float thumb){
 float joint=exp(-pow(abs(t-.38)*18.,2.))+exp(-pow(abs(t-.62)*23.,2.));
 float shaft=smoothstep(.04,.24,t)*(1.-smoothstep(.83,1.,t));
 float taper=mix(1.,1.29,t)-.21*joint;
 return handShape.y*.001*mix(.44,taper*shaft,digit)*(1.-.48*thumb);
}
float bareArm(float d){
 return handShape.w>0.?1.-smoothstep(handShape.w-.002,handShape.w+.002,d):0.;
}
float armWidth(float d){
 float roll=smoothstep(.001,.018,handShape.w);
 float hem=roll*(1.-smoothstep(.001,.014,abs(d-handShape.w-.006)));
 // The wrist seam is already shaped by fitWrist. Taper the exposed
 // forearm once and keep the rolled hem close to the underlying skin.
 float taper=.038*bareArm(d)*(1.-smoothstep(.024,.124,d));
 // Keep the cuff fitted until the fabric opens up past the wrist.
 float skin=.14*smoothstep(.014,.081,d);
 float cloth=.02+.22*smoothstep(.058,.112,d);
 float fullness=mix(cloth,skin,bareArm(d));
 return handShape.z*(1.+.034*hem-taper+fullness);
}`

export const handFinish=`
uniform float handSide,panel;
uniform vec4 handShape;
vec3 matchSkin(vec3 a,vec2 mm,float nail,float back,float joint,float grain){
 if(handStyle==2.)a=mix(a,vec3(.59,.25,.19),nail*.34);
 if(handStyle==3.)a=mix(a,vec3(.78,.51,.43),nail*.34);
 if(handStyle==5.||handStyle==6.){
  float sun=handStyle==6.?.53:.31;
  float spots=smoothstep(.79,.95,vns(mm*.30))*back;
  float line=abs(mm.x+8.+5.*sin(mm.y*.073)+1.7*sin(mm.y*.165));
  float vein=(1.-smoothstep(.5,2.4,line))*back;
  a*=1.-sun*(vec3(.32,.075,.065)*vein+vec3(.23,.34,.38)*spots);
  a*=1.+sun*(.23*grain-.14*joint);
 }
 if(handStyle==7.){
  float grit=smoothstep(.42,.84,vns(mm*.16)+.31*grain);
  a*=1.-grit*(.11+.17*joint+.26*nail);
 }
 return a;
}
// Distances along the sleeve and around its circumference in metres.
// Both grips use this mapping, so a prop swap can't lose a watch or cuff.
vec3 sleevePaint(float d,float angle,float rib,vec3 skin,inout vec3 spec,inout float rough){
 float u=angle*.031;
 float edge=d-handShape.w;
 vec3 a=armTone*mix(.66+.14*rib,1.,smoothstep(.047,.053,edge));
 if(handStyle==0.)a=mix(vec3(.056,.012,.0125)*(1.+.42*rib),armTone,smoothstep(.060,.064,d));
 // Gathered ribbing on the hoodie and windbreaker. The rolled shirts
 // have a double turn of fabric instead, with ink under the top fold.
 if(handStyle==1.||handStyle==3.){
  vec3 ribbing=handStyle==1.?vec3(.0143,.0356,.0871):vec3(.0892,.0582,.114);
  if(panel>0.)ribbing=armTone*.44;
  a=mix(ribbing*(1.+.085*rib),armTone,smoothstep(.047,.051,edge));
 }else if(handStyle>=2.&&handStyle<=6.){
  float roll=edge+.0035*sin(4.*angle+.7);
  float stitch=abs(roll-(handStyle==2.?.018:.035));
  a=armTone*(.76+.24*smoothstep(.003,.012,roll))*(1.-.51*(1.-smoothstep(.0005,.0023,stitch)));
 }
 if(handStyle==1.&&panel==0.){
  float tape=(1.-smoothstep(.092,.16,abs(cos(angle))))*smoothstep(.045,.057,d);
  a=mix(a,vec3(.73,.435,.083),tape);
 }
 if(handStyle==5.){
  float seam=abs(edge-.029);
  a*=1.+.57*(1.-smoothstep(.0006,.002,seam));
  a*=1.-.42*(1.-smoothstep(.001,.006,abs(edge-.035)));
 }
 if(handStyle==6.&&panel==0.){
  // Follow the weave down the sleeve, even on the compressed inside
  // of a bent elbow. Subpixel stripes converge to their area coverage.
  vec2 plaid=vec2(u*25.67,edge*24.);
  vec2 b=abs(fract(plaid)-.5);
  vec2 width=fwidth(plaid);
  vec2 band=mix(1.-smoothstep(vec2(.116),vec2(.16),b),vec2(.276),
                smoothstep(vec2(.11),vec2(.44),width));
  vec2 line=mix(1.-smoothstep(vec2(.012),vec2(.049),abs(b-vec2(.237,.236))),vec2(.122),
                smoothstep(vec2(.026),vec2(.18),width));
  a*=1.-.38*band.x-.32*band.y;
  a+=vec3(.092,.064,.046)*(line.x+line.y);
 }
 if(handShape.w>0.&&edge<.002){
  float v=sin(2.*angle+14.*d);
  float tendon=exp(-abs(sin(angle*3.+d*4.))*8.)*(1.-smoothstep(.02,.114,d));
  float fold=exp(-abs(d-.010-.002*sin(angle*2.))*980.);
  vec3 wrist=skin*mix(1.,.91+.05*v+.045*tendon-.066*fold+.072*(vns(vec2(u,d)*220.)-.5),smoothstep(0.,.02,d));
  wrist*=1.-.22*smoothstep(-.013,0.,edge);
  a=mix(wrist,a,smoothstep(-.002,.002,edge));
  rough=.69;spec=vec3(.022,.018,.014);
 }
 if((handStyle==4.||handStyle==5.||handStyle==8.)&&handSide<0.){
  // A contact shadow under the articulated bracelet.
  a*=.53+.47*smoothstep(.008,.017,abs(d-${watchOffset}));
 }
 return a;
}`
