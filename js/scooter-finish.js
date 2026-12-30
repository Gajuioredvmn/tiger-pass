// One small street-vehicle material for the whole stand. The local U,V
// domain belongs to the individual part, not the parking space. Only the
// registration plate samples a town atlas. No new image or light passes.
export const scooterFinish=`
uniform sampler2D uSg;
#ifdef STREET_GLASS
uniform samplerCube uStreetCube;
uniform float uStreetMip;
vec3 streetSample(vec3 r,float blur){
 vec3 c=textureLod(uStreetCube,r,blur*uStreetMip).rgb;
 float peak=max(c.r,max(c.g,c.b));
 return c*min(1.,mix(4.2,2.5,uNight)/max(.001,peak));
}
#endif
in vec4 vN,vL;
in vec3 vC,vE;
in vec2 vU;
flat in int vM;
float beadLine(float d,float r,float w){
 return 1.-smoothstep(r,r+w,abs(d));
}
void main(){
 if(beyondRange(vW,uRange.x)||holed(vW))discard;
 vec3 n=normalize(vN.xyz),V=normalize(cameraPosition-vW);
 if(dot(n,V)<0.)n=-n;
 float ao=mix(.11,1.,vL.b),sn=dot(vL,uLmSel),nv=sat(dot(V,n));
 vec3 a=pow(vC,vec3(2.2)),R=reflect(-V,n);
 float ro=vN.w,f0=.04;
 vec2 uv=2.*vU-1.;
 float m=sat((15.-vZ)*.11);
 float px=clamp(max(fwidth(uv.x),fwidth(uv.y)),.005,.75);
 float k=m*(1.-smoothstep(.06,.48,px));
 if(vM==30){
  // Paint, deep pressed flanges and clear coat.
  a*=.88+.11*sat(n.y*2.+.6);
  f0=.051;
  ro=max(.22,ro-.05*uRain);
 }else if(vM==31){
  // Saddle panels. Let the seam and piping survive as the grain recedes.
  float g=vns(vec2(vW.x+vW.z,vW.y-vW.x)*99.);
  float edge=beadLine(vU.y-.104,.007,.005+px*.42);
  float stitch=beadLine(vU.y-.148,.003,.007+px*.36)*smoothstep(.07,.25,abs(fract(vU.x*36.)-.5));
  a*=.9+.4*sat(n.y)+k*(.24*(g-.5)-.61*edge);
  a+=vec3(.072,.059,.046)*stitch*k;
  ro=.625+k*.04*(g-.5);
 }else if(vM==32){
  // Staggered chevrons around the contact surface, raised rim protector.
  float f=vU.x*27.-.44*abs(uv.y)+.33*step(0.,uv.y);
  float w=clamp(fwidth(f),.01,.7);
  float cut=beadLine(fract(f)-.48,.032,w)*smoothstep(.0,.17,abs(uv.y));
  float bead=beadLine(abs(uv.y)-.84,.018,.04);
  float contact=1.-smoothstep(.30,.72,abs(uv.y));
  a*=.79+contact*.61+m*(.27*bead-.63*cut*contact*(1.-smoothstep(.15,.54,w)));
  ro=.83;
 }else if(vM==33){
  // A clear turn-signal cover leaves the amber insert legible.
  float line=beadLine(abs(uv.x)-.71,.034,.039+px);
  a*=.34+.061*k*cos(vU.y*51.)+.28*line;
  ro=.36;f0=.033;
 }else if(vM==40||vM==44||vM==46||vM==47||vM==48){
  // Parked, unlit lenses. Inset rings shade the reflector. A separate
  // silver cutoff and bulb cover are visible through the fluted glass.
  vec2 g=uv;
  float d=length(g);
  float w=clamp(px*.62,.008,.12);
  float chrome=beadLine(d-.927,.019,w+.012);
  float split=beadLine(g.y-.18+.31*g.x*g.x,.027,w);
  float glass=.5+.5*cos(62.*g.x-9.*g.y*g.y);
  float pool=(.46+.54*glass)*smoothstep(.36,.82,d);
  float projector=beadLine(d-.43,.043,.016+w);
  float slash=beadLine(g.y-.42+.28*g.x,.036,.031+w);
  float mask=1.-smoothstep(.85,1.,d);
  float shell=.091+.34*sat(-g.y+.05);
  float light=.0;
  if(vM==48){
   // Two dark, swept LED housings under a thin luminous eyebrow.
   g.x=fract(vU.x*2.0)*2.-1.;
   float d1=length(g*vec2(1.3,.82));
   light=.21+.31*sat(-g.y)+.51*beadLine(d1-.55,.09,w)+.41*beadLine(g.y-.78,.069,w);
   light+=.18*(1.-smoothstep(.42,.62,d1));
  }else if(vM==44){
   float side=beadLine(abs(g.x)-.636,.033,w);
   float bar=beadLine(g.y-.07,.08,.014+w);
   float ellipse=beadLine(length(g*vec2(1.27,1.06))-.714,.069,w);
   light=.114+.18*pool+.29*bar+.37*ellipse+.071*slash+.07*side;
  }else if(vM==46){
   float cup=length(g*vec2(1.56,1.29));
   float seam=beadLine(abs(g.x)-.542,.043,w);
   light=.12+.25*pool+.49*beadLine(cup-.705,.052,w)+.36*seam+.3*split+
    .27*beadLine(cup,.16,.088)+.081*slash;
  }else{
   float visor=beadLine(g.y+.05+.04*g.x*g.x,.048,w+.016);
   float lens=beadLine(length(g+vec2(.072,-.087))-.19,.046,w+.013);
   light=(vM==47?.106+.19*mask+.47*projector+.17*lens:
    .124+.31*pool+.26*split+.57*beadLine(d-.27,.03,w)+.24*visor)+.19*slash;
   light=light*mask+.57*chrome+.047;
  }
  float edge=1.-smoothstep(.92,1.03,d);
  float reflect=smoothstep(-.21,.29,g.y-.07*g.x+.36*R.y);
  a*=mix(.30,shell*.32+light*(.89-.28*reflect),k);
  a+=k*edge*vec3(.11,.136,.154)*beadLine(g.y-.515+.19*g.x*g.x,.033,w+.043);
  ro=.275;f0=.045;
 }else if(vM==45){
  vec2 p=vU*vec2(44.,12.);
  vec2 grid=vec2(p.x+p.y,p.x-p.y);
  vec2 wire=abs(fract(grid)-.5);
  vec2 width=min(fwidth(grid),vec2(.46));
  float coverage=1.-min(smoothstep(.045,.082+.28*width.x,wire.x),smoothstep(.045,.082+.28*width.y,wire.y));
  if(coverage<.52)discard;
  a*=.85;
 }else if(vM==34){
  float d=max(abs(uv.x),abs(uv.y));
  float rim=1.-smoothstep(.63,.98,d);
  float ridge=.55+.45*cos(uv.y*19.);
  float facet=beadLine(fract(vU.x*8.)-.5,.23,.13);
  a*=.31+.22*rim+k*(.28*ridge+.12*facet+.022-.27*(1.-rim));
  ro=.27;f0=.066;
 }else if(vM==35){
  // Wheel at a distance. Keep the wall and brake dark.
  float d=length(uv),x=uv.x/max(.001,d),s=abs(x*(16.*x*x*x*x-20.*x*x+5.));
  float w=clamp(px,.012,.13);
  float spoke=smoothstep(.78-w,.89+w,s);
  float metal=1.-smoothstep(.64,.68+w,d);
  a=mix(vec3(.010),vec3(.029+.065*spoke+.15*beadLine(d-.617,.018,w)),metal);
  a+=vec3(.14)*beadLine(d,.18,w);
  ro=.53;
 }else if(vM==38){
  f0=.112;
 }else if(vM==39){
  // A parked LCD is dark, even at night. Distinguish the five
  // cutouts by their bezel, scale, annunciator positions and glass.
  int model=int(vC.r*7.96875+.5);
  vec2 q=uv;
  a=vec3(.008,.012,.017);
  float w=.009+px*.59;
  if(model<3){
   vec2 s=(q+vec2(model==1?.258:.417,.018))*vec2(model==1?1.98:2.25,1.11);
   float d=length(s),t=atan(s.y,s.x);
   float arc=smoothstep(-.74,-.68,s.y);
   float tick=max(step(.64,cos(51.*t))*beadLine(d-.84,.032,w),
    step(.81,cos(17.*t))*beadLine(d-.80,.092,w))*arc;
   float needle=beadLine(s.y-.62*s.x,.019,w)*smoothstep(-.77,-.62,s.x)*step(s.x,.14);
   a+=k*(vec3(.36,.4,.41)*(tick+.66*beadLine(d-.945,.013,w))+
    vec3(.008,.28,.23)*beadLine(d-.70,.009,w)*arc+vec3(.79,.08,.008)*needle);
   a+=vec3(.057)*beadLine(d,.084,w);
   if(model==1){
    float panel=max(abs(s.x+.03)/.32,abs(s.y+.43)/.11);
    a+=vec3(.081,.089,.087)*(1.-smoothstep(.94,1.02,panel));
    vec2 fuel=(q-vec2(.549,.12))*vec2(3.48,1.94);
    float fd=length(fuel);
    a+=k*(vec3(.26)*beadLine(fd-.93,.024,w)*step(-.54,fuel.y)+
     vec3(.78,.054,.01)*beadLine(fuel.y+.65*fuel.x,.038,w)*step(-.72,fuel.x)*step(fuel.x,.08));
   }else{
    float lcd=max(abs(q.x-.455)/.412,abs(q.y-.09)/.366);
    a+=vec3(.064,.076,.08)*(1.-smoothstep(.90,.98,lcd));
    a+=vec3(.091)*beadLine(lcd-1.,.015,w);
   }
  }else{
   vec2 span=abs(q)*vec2(model==5?1.47:1.58,model==4?1.66:1.49);
   float d=model==3?length(q*vec2(1.116,1.11)):max(max(span.x,span.y),dot(span,vec2(.58)));
   a+=vec3(.028,.043,.054)*(1.-smoothstep(.89,1.,d));
   a+=vec3(.13)*beadLine(d-1.,.011,w)*k;
   if(model==3)a+=vec3(.041,.08,.076)*(1.-smoothstep(.63,.69,max(span.x,span.y)));
  }
  vec2 lamps=q;
  if(model<3)lamps=vec2(q.y*.63+.37,q.x-.36);
  float icon=beadLine(abs(lamps.x)-.75,.044,w)*beadLine(abs(fract(lamps.y*3.4)-.5),.141,w)*step(abs(lamps.y),.48);
  a+=vec3(.09,.074,.057)*icon*k;
  a+=vec3(.023,.034,.037)*smoothstep(.38,.47,q.y-.32*q.x);
  f0=.074;
 }else if(vM==41){
  float d=length(uv),w=.008+px*.35,t=atan(uv.y,uv.x);
  float groove=beadLine(d-.971,.002,w)+beadLine(d-.766,.003,w);
  float slots=beadLine(fract(t*3.81972+.54*d)-.5,.033,.036+px)*beadLine(d-.845,.043,w);
  float holes=beadLine(fract(t*3.81972+.98)-.5,.044,.05+px)*beadLine(d-.919,.012,w);
  a*=.87+k*(.078*cos(113.*d)-.22*groove-.775*max(slots,holes));
  f0=.108;
 }else if(vM==8){
  vec4 col=texture(uSg,vU);if(col.a<.5)discard;
  a*=col.rgb*.85;ro=.48;
 }else if(vM==4){
  // A soft horizon, interrupted by darker shop-front silhouettes.
  float horizon=R.y+.09*sin(R.x*11.)-.032*cos(R.z*29.);
  a=mix(vec3(.035,.047,.055),vec3(.247,.304,.376),smoothstep(-.10,.08,horizon));
  a+=vec3(.036,.037,.044)*beadLine(horizon+.23,.01,.042);
  f0=.253;
 }else if(vM==42){
  // Two narrow non-slip grooves along each side of the foot well.
  float row=fract(6.*abs(uv.x));
  a*=.75+.3*step(.27,row);
 }
 if(uSnow>.01&&vM!=8&&vM!=4){
  float snow=smoothstep(.34,.65,n.y+.16*(vns(vW.xz*9.)-.5))*uSnow;
  a=mix(a,vec3(.80,.83,.88),snow);ro=mix(ro,.82,snow);
 }
 // Dim undercuts and ground-facing rubber, while leaving raised
 // seams legible. The lamp shield stops parked optics blooming.
 vec3 c=a*shI(n)*ao*mix(.52,1.,sat(n.y*.64+.47));
 vec3 spec=lit(uSunDir,n,V,a,max(ro,.26),f0);
 if(vM==33||vM==40||vM>=44)spec=spec/(vec3(1.)+spec*6.);
 else if(vM==30||vM==38)spec=spec/(vec3(1.)+spec*.85);
 c+=uSunCol*sn*spec;
 if(ro<.58){
  float sky=smoothstep(.05,.78,R.y);
  float glint=beadLine(R.y-.39,.039,.143)+.48*beadLine(R.y+.23,.011,.056);
  vec3 env=mix(shI(vec3(0.,-1.,0.))*.14,shI(vec3(0.,1.,0.))*.54,sky);
  env+=shI(vec3(.0,.6,.0))*(.16+.17*glint);
  float fr=f0+(.52-f0)*pow(1.-nv,4.);
  c+=env*fr*ao*(1.-ro)*.95;
 }
 c+=vE*vE*uLampK*a/PI*2.2+beams(vW,n,V,a,max(ro,.25))+tails(vW,n,a);
 #ifdef STREET_GLASS
 if(vM==4&&vZ<16.){
  // A slightly convex pane reflects more than one strip of sky.
  vec3 U=normalize(cross(vec3(0.,1.,0.),n));
  vec3 T=cross(n,U);
  vec3 r=normalize(R+.52*uv.x*U+(.41*uv.y-.09)*T);
  vec3 glass=streetSample(r,.065+.19*px);
  glass=glass*vec3(.72,.785,.83)+vec3(.016,.024,.034)*(1.-.82*uNight);
  c=mix(c,glass,.94*(1.-smoothstep(8.,16.,vZ)));
 }else if(vZ<9.&&(vM==30||vM==38||vM==40||vM>=44)){
  float edge=f0+(.46-f0)*pow(1.-nv,4.);
  float gloss=(vM==38?.71:vM==30?.38:.29)*ao*(1.-smoothstep(4.,9.,vZ));
  c+=streetSample(R,.18+.64*ro)*gloss*edge;
 }
 #endif
 fin(c,vW);
}`
