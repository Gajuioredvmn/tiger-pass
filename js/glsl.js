// Shared GLSL. Every world material uses the same light, fog and headlight code so the picture stays coherent.
export const HEAD=`precision highp float;precision highp int;precision highp sampler2DArray;precision highp samplerCube;precision highp sampler2DShadow;\n#define PI 3.14159265\n#define sat(x) clamp(x,0.,1.)\n`;
export const VCOM=HEAD+`
uniform mat4 viewMatrix,projectionMatrix,modelMatrix;uniform vec3 cameraPosition;
out highp vec3 vW;out highp float vZ;
void place(vec3 w){vW=w;vec4 v=viewMatrix*vec4(w,1.);vZ=-v.z;gl_Position=projectionMatrix*v;}
`;
export const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
// The pole, umbrella or parked van between a walking player and the
// lens should not shove the camera into the back of the player's head.
// Use screen-door coverage just over the silhouette, without a new pass.
export const LOOKOUT=`
uniform vec4 uTerrace;
bool inSight(vec3 p){
 if(uTerrace.w<.01)return false;
 vec3 ray=uTerrace.xyz-cameraPosition;
 vec3 v=p-cameraPosition;
 float t=dot(v,ray)/max(.001,dot(ray,ray));
 if(t>=1.||t<0.)return false;
 vec3 q=v-t*ray;
 q.y*=.55;
 float cover=1.-smoothstep(.23,.60,length(q)-.17*t);
 float nearEye=1.-smoothstep(.34,.77,length(v));
 float cut=max(cover,nearEye)*(1.-smoothstep(.81,1.,t))*uTerrace.w;
 float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 return cut>h;
}
`
export const FCOM=HEAD+`
uniform vec3 cameraPosition;uniform mat4 viewMatrix;
uniform float uRain;uniform vec3 uSunDir,uSunCol,uSH[9];uniform vec4 uRange,uLmSel,uTk,uTs;/* road: tunnel from, to, 1/length of the parameter strip, 1/height of the light atlas; start, finish, tea */uniform vec3 uLampK;uniform float uNight,uTime,uEmis,uWetK;
// street lamps follow the hour, tunnel lamps never go out
vec3 lampK(float s){return max(uLampK,vec3(8.1)*(smoothstep(uTk.x,uTk.x+13.,s)*(1.-smoothstep(uTk.y-13.,uTk.y,s))));}
uniform float uSnow,uCast;/* uCast: how far the sky is shut */uniform vec4 uWind;/* which way it blows, how hard, how far it has blown */uniform vec4 uFog;uniform vec3 uFogA,uFogB,uFogS;uniform vec4 uSea;uniform vec3 uSeaA,uSeaS;uniform sampler2D uSeaT;
uniform mat4 uHM[2];uniform vec4 uHP[2],uHC[2];uniform vec4 uTailP[2];uniform vec4 uTailK;uniform sampler2D uCookie;
uniform mat4 uShM[3];uniform sampler2DShadow uShT;uniform vec4 uBlob[3],uBlobF[3],uContact[12];uniform vec2 uCarN;/* two cars, sometimes a third; the share of the shadow picture each one has */
in highp vec3 vW;in highp float vZ;layout(location=0) out highp vec4 oC;
// fireworks (fireworks.js): the three brightest of this moment are lamps for everything. uFwP: where, and how wide it has opened; uFwC: its colour, and how far open it is; uFwM: the shadow pictures of the first two; uFwS: how many of those there are, the share of the picture each one has, which is the first, how fast they grow soft
uniform vec4 uFwP[3],uFwC[3],uFwS;uniform float uFwK,uEve;uniform mat4 uFwM[2];
/* the light is as wide as a street: sharp at the shoes, soft further away, and softer while the shell opens */
/* 0: this surface lies behind glass and works out for itself what gets in (cabin.js) */float fwOn=1.;
float fwS(int i,vec3 P){if(float(i)>=uFwS.x)return 1.;vec3 c=(uFwM[i]*vec4(P,1.)).xyz;float a=(uFwS.z+float(i))*uFwS.y;if(c.z>=1.||c.z<=0.||c.x<a+.003||c.x>a+uFwS.y-.003||c.y<.006||c.y>.994)return 1.;
 float w=clamp(uFwP[i].w/max(distance(uFwP[i].xyz,P),1.)*max(c.z-.415,0.)*uFwS.w,.0014,.055),g=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;
 for(int k=0;k<9;k++){float f=float(k),r=sqrt((f+.5)/9.)*w,t=f*2.39996+g;vec2 o=vec2(cos(t)*uFwS.y,sin(t))*r;s+=texture(uShT,vec3(clamp(c.x+o.x,a+.002,a+uFwS.y-.002),c.y+o.y,c.z-.0009));}return s/9.;}
/* a colour as light on a thing: paler than the spark itself, the eye makes up for some of it */
vec3 fwT(vec3 c){return mix(vec3(max(dot(c,vec3(.30,.52,.24)),0.)),max(c,vec3(0.)),.62);}
vec3 fwI(vec3 n){vec3 c=vec3(0.);for(int i=0;i<3;i++){vec3 L=uFwP[i].xyz-vW;float d2=dot(L,L),nl=dot(n,L)*inversesqrt(d2),s=i<2&&nl>-.1?fwS(i,vW+n*.035):1.;c+=fwT(uFwC[i].rgb)*(sat(nl*.88+.12)*s+.075)*(2.6e5/(d2+2.2e5));}return c*1.30;}
/* what a smooth thing shows of them: a flower of light, blurred by b */
vec3 fwR(vec3 r,float b){vec3 c=vec3(0.);for(int i=0;i<3;i++){vec3 L=uFwP[i].xyz-vW;float d=length(L);L/=d;float ca=dot(r,L);if(ca<.2)continue;float w=uFwP[i].w/d+.012+b;vec3 X=normalize(vec3(L.z,0.,-L.x)),Y=cross(L,X);vec2 q=vec2(dot(r,X),dot(r,Y))/w;float l=length(q),a=atan(q.y,q.x)*2.5464791,h=fract(sin(floor(a*2.)*7.13+float(i))*43.7);
  float k=exp(-l*l*1.5),ray=pow(abs(cos(a*3.14159265)),5.)*smoothstep(1.25,.75,l+.25*h)*smoothstep(.0,.35,l);c+=uFwC[i].rgb*mix(k*.55+ray*1.5,k,sat(b*9.));}return c;}
vec3 shI(vec3 n){vec3 r=uSH[0]*.282095+uSH[1]*(.488603*n.y)+uSH[2]*(.488603*n.z)+uSH[3]*(.488603*n.x)+uSH[4]*(1.092548*n.x*n.y)+uSH[5]*(1.092548*n.y*n.z)+uSH[6]*(.315392*(3.*n.z*n.z-1.))+uSH[7]*(1.092548*n.x*n.z)+uSH[8]*(.546274*(n.x*n.x-n.y*n.y));r=max(r,vec3(0.));return uFwK>0.&&fwOn>.5?r+fwI(n):r;}
${NOISE}
float ggx(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d+1e-5);}
float vis(float nl,float nv,float a){float k=a*.5+.0001;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
vec3 lit(vec3 L,vec3 N,vec3 V,vec3 alb,float ro,float f0){float nl=dot(N,L);if(nl<=0.)return vec3(0.);vec3 H=normalize(L+V);float a=ro*ro,nh=sat(dot(N,H)),nv=abs(dot(N,V))+.02;float F=f0+(1.-f0)*pow(1.-sat(dot(L,H)),5.);return (alb/PI+vec3(min(ggx(nh,a)*vis(nl,nv,a)*F,40.)))*nl;}
// two cars' headlights: projected beam pattern, inverse-square with a soft near limit
vec3 beams(vec3 P,vec3 N,vec3 V,vec3 alb,float ro){vec3 c=vec3(0.);if(uNight<.01)return c;for(int i=0;i<2;i++){if(uHC[i].w<=0.)continue;vec4 q=uHM[i]*vec4(P,1.);if(q.w<.25)continue;vec2 u=q.xy/q.w;if(abs(u.x)>1.||abs(u.y)>1.)continue;vec3 L=uHP[i].xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);float b=texture(uCookie,u*.5+.5).r;/* a wall right in front of the lamps: the eye stops down, it is not burnt white */b*=1.-.74*smoothstep(.22,.80,dot(N,L))*exp(-d2/75.);c+=uHC[i].rgb*(uHC[i].w*b/(d2+22.))*lit(L,N,V,alb,ro,.04)*smoothstep(150.,60.,q.w);}return c;}
// the lamp on the roof of an unmarked police car: two beams that sweep round, red one way and blue the other (beacon.js). uBea: where it stands, how strong; uBeaD: which way the red one points
uniform vec4 uBea;uniform vec2 uBeaD;
vec3 beaK(vec3 P,out vec3 L){L=uBea.xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);float a=dot(normalize(L.xz+vec2(1e-4)),uBeaD);return(vec3(1.,.035,.02)*(pow(sat(-a),6.)+.045)+vec3(.06,.20,1.)*1.15*(pow(sat(a),6.)+.045))*uBea.w/(d2+24.)*smoothstep(5600.,900.,d2);}
// something burns on the road. uFir: where, how hot
uniform vec4 uFir;
vec3 firK(vec3 P,out vec3 L){L=uFir.xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);return vec3(1.,.40,.10)*uFir.w/(d2+4.)*smoothstep(8100.,900.,d2);}
vec3 beacon(vec3 P,vec3 N,vec3 alb){vec3 c=vec3(0.),L;if(uBea.w>0.){c=beaK(P,L);c*=sat(dot(N,L)*.85+.15);}if(uFir.w>0.){vec3 f=firK(P,L);c+=f*sat(dot(N,L)*.8+.2);}return c*alb;}
vec3 tails(vec3 P,vec3 N,vec3 alb){vec3 c=beacon(P,N,alb);for(int i=0;i<2;i++){float k=uTailK[i];if(k<=0.)continue;vec3 L=uTailP[i].xyz-P;float d2=dot(L,L);if(d2>90.)continue;c+=vec3(.46,.018,.010)*k*alb*sat(dot(N,L*inversesqrt(d2))+.15)/(d2+.7);}return c;}
float carShadow(vec3 P){float s=1.;for(int i=0;i<3;i++){float n=float(i);if(n>=uCarN.x)break;vec4 q=uShM[i]*vec4(P,1.);vec3 c=q.xyz;if(c.z<1.&&c.x>n*uCarN.y+.004&&c.x<(n+1.)*uCarN.y-.004&&c.y>.004&&c.y<.996){float t=0.;const float e=.9/1024.;t+=texture(uShT,vec3(c.xy+vec2(-e,-e),c.z));t+=texture(uShT,vec3(c.xy+vec2(e,-e),c.z));t+=texture(uShT,vec3(c.xy+vec2(-e,e),c.z));t+=texture(uShT,vec3(c.xy+vec2(e,e),c.z));s*=t*.25;}}return s;}
// contact shadow under each car (box ambient occlusion on the ground)
float carAO(vec3 P){float a=1.;for(int i=0;i<3;i++){if(float(i)>=uCarN.x)break;vec3 r=P-uBlob[i].xyz;if(dot(r,r)>30.+uBlob[i].w)continue;/* f.zw: how much longer and wider than a car */vec4 f=uBlobF[i];float big=step(1.,f.z);vec2 q=vec2(r.x*f.x+r.z*f.y,-r.x*f.y+r.z*f.x);vec2 d=max(abs(q)-vec2(1.72,.62)-f.zw,0.);float k=exp(-dot(d,d)*mix(7.,2.6,big));a*=1.-mix(.78,.60,big)*k*sat(1.-(abs(r.y)-.25)*1.2);
 // Only evaluate the nearest footprint in each quadrant, in car space.
 int j=4*i+(q.x<0.?2:0)+(q.y>0.?1:0);
 vec4 hub=uContact[j];
 vec2 delta=abs(q-hub.xz);
 vec2 patchDist=max(delta-vec2(.064+big*(q.x<0.?.70:.04),.43*hub.w),0.)*vec2(5.4,8.);
 float gap=abs(r.y+.02-hub.y);
 float contact=exp(-dot(patchDist,patchDist)-gap*12.);
 float footprint=exp(-dot(delta,delta)*13.-gap*7.);
 a*=1.-.37*footprint;
 // A wider penumbra connects the contact patches to the underside.
 float falloff=exp(-dot(d,d)*2.4)*sat(1.-abs(r.y)*1.3);
 a*=(1.-.23*falloff)*(1.-.91*contact);}return a;}
// the sea of clouds that fills the valleys on both sides of the ridge: a heap of puffs in a texture (height, light by day, dusk, moon), met by walking down the line of sight
uniform sampler2D uDap;
// soft shade of a crown breaks into spots of light: same mean, but with the grain of leaves. The pattern lies along the sun, so it wraps over walls and cars
float dap(float s,vec3 w,float z){float k=smoothstep(.02,.18,s)*(1.-smoothstep(.90,1.,s))*(1.-smoothstep(32.,92.,z));if(k<.01)return s;vec2 L=normalize(uSunDir.xz+vec2(1e-4)),p=w.xz-uSunDir.xz/max(uSunDir.y,.12)*w.y;vec2 q=vec2(dot(p,vec2(-L.y,L.x)),dot(p,L)*clamp(uSunDir.y*1.25,.34,1.));
 q+=vec2(.12*sin(uTime*1.6+q.y*.33),.074*sin(uTime*2.3+q.x*.42));
 float n=texture(uDap,q/5.3).r*.58+texture(uDap,vec2(q.x*.8-q.y*.6,q.x*.6+q.y*.8)/12.7+.31).r*.42;n+=(texture(uDap,q/47.+.11).r-.5)*.34;return mix(s,smoothstep(-.13,.13,(n-.5)*1.16+s-.5),k*.82);}
vec4 seaT(vec2 q,float l){return textureLod(uSeaT,(q+uTime*vec2(1.1,.45))/1600.,l);}
vec4 sea(vec3 r,float d,float yP){float Y=uSea.x,H=uSea.y,c=cameraPosition.y;if(r.y>-.0012&&c>Y+H)return vec4(0.);float t=c>Y+H?(Y+H-c)/r.y:0.;if(t>=d)return vec4(0.);float sl=max(-r.y,.02),l=0.;vec4 s;bool hit=false;
 for(int i=0;i<13;i++){l=log2(max(t*.00058*(1.+.35/(sl+.05)),1.));s=seaT(cameraPosition.xz+r.xz*t,l);float h=c+r.y*t-(Y+(s.r-.5)*2.*H);if(h<1.5+t*.0012){hit=true;break;}t+=h/(sl+.75)*(1.+t*.00022);if(t>=d)return vec4(0.);}
 float L=dot(s.gba,vec3(uLmSel.x,uLmSel.y,uLmSel.w)),g=max(dot(r,uSunDir),0.);L=mix(L,.55,smoothstep(1500.,9000.,t)*.6);vec3 a=uSeaA*(.52+.75*s.r)+uSeaS*(.10+.90*L)+uSeaS*.45*pow(g,7.)*(.4+.6*s.r);return vec4(a,(1.-exp(-(d-t)*uSea.w))*uSea.z*exp(-t*.000075));}
// Feather distant opaque surfaces before their bounds leave the draw list.
bool beyondRange(vec3 p,float limit){
 float range2=dot(p-cameraPosition,p-cameraPosition);
 if(range2<.64*limit*limit)return false;
 float threshold=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 return smoothstep(.64,1.,range2/(limit*limit))>=threshold;
}
// a belt of cloud that lies against the mountain; the road dives into it and comes out below. uLay: lower edge, upper edge, how soft they are, how dense it is (0: no belt); uLayC: its colour, and how far the eye is in it or under it (view.js)
uniform vec4 uLay,uLayC;
vec4 belt(vec3 r,float d){float c=cameraPosition.y,y1=c+r.y*d,mid=(uLay.x+uLay.y)*.5;
 // density = the difference of two soft steps; its sum along the line of sight has a closed form
 vec4 q=(vec4(c,y1,c,y1)-uLay.xxyy)/uLay.z,g=max(q,0.)+log(1.+exp(-abs(q)));vec2 G=uLay.z*(g.xy-g.zw);float dy=y1-c;
 float tau=abs(dy)>.4?d*(G.y-G.x)/dy:d*(1./(1.+exp(-q.x))-1./(1.+exp(-q.z)));if(tau<.02)return vec4(0.);
 // drifting banks: near the eye they hang between the trees, from below they are the ragged ceiling
 float lw=smoothstep(uLay.x+6.,uLay.x-14.,c),L=clamp(mix(34.,(mid-c)/max(r.y,.015),lw),0.,min(d,3200.));float n=textureLod(uSeaT,(cameraPosition.xz+r.xz*L+uTime*vec2(2.1,.9))/mix(520.,1100.,lw),log2(max(L*.0011,1.))).r;if(lw>.02&&L>150.){/* seen from below: torn edges, grey bellies */vec2 q=(cameraPosition.xz+r.xz*L+uTime*vec2(3.1,1.7))/310.;n=n*.72+textureLod(uSeaT,q,log2(max(L*.0034,1.))).r*.28;/* at the horizon the ceiling is too far away to have a shape */n=mix(n,.5,smoothstep(900.,2600.,L)*lw);}tau*=mix(mix(.55,1.45,n),2.2*smoothstep(.34,.86,n),lw);
 float u=sat((uLay.y-c)/(uLay.y-uLay.x)),k=max(dot(r,uSunDir),0.);vec3 a=uLayC.rgb*(mix(1.10,.84,u)+.26*r.y+(n-.5)*mix(.16,.42,lw))+uSeaS*(pow(k,4.)*.13+pow(k,24.)*.30)*(1.-.62*u);
 return vec4(max(a,vec3(0.)),1.-exp(-tau*uLay.w));}
// something heavy went through the barrier here: what stood within this circle is gone. uRift: x, z, how wide, height of the road
uniform vec4 uRift;
bool holed(vec3 w){if(uRift.z<=0.)return false;return distance(w.xz,uRift.xy)+(vns(w.xz*1.9+w.y*2.7)-.5)*1.5<uRift.z&&w.y>uRift.w;}
// a cloud has just emptied its hail over one bend: how much of it lies here. uHail: middle (x, z), how far it reaches, how thick
uniform vec4 uHail;
float hailed(vec2 p){return uHail.w>0.?uHail.w*smoothstep(uHail.z,uHail.z*.62,distance(p,uHail.xy)):0.;}
// dust left hanging over the road by the car in front: as high as a house, so the sky shows through sooner than the next bend. uVeil: its colour, how thick
uniform vec4 uVeil;
vec3 dusty(vec3 c,vec3 r,float d){return mix(c,uVeil.rgb,1.-exp(-uVeil.w*min(d,6./max(abs(r.y),.03))));}
vec3 fogC(vec3 c,vec3 P){vec3 v=P-cameraPosition;float d=length(v);vec3 r=v/d;if(uSea.z>0.&&P.y<uSea.x+uSea.y&&uLayC.w<1.){vec4 w=sea(r,d,P.y);c=mix(c,w.rgb,w.a*(1.-uLayC.w));}
 float y0=cameraPosition.y-uFog.z,dy=v.y;float k=dy/uFog.y;float f=abs(k)>.001?(1.-exp(-k))/k:1.;float t=uFog.x*exp(-max(y0,-60.)/uFog.y)*f*d;t+=d*(uFog.w+.0014*uRain+.0017*uWind.z*uCast);
 // Aerial perspective rises gradually beyond the next corner.
 t+=smoothstep(48.,590.,d)*(.30-.18*uNight)*uTs.w;
 // More suspended haze down in the valley than along the ridgeline.
 // Blend in only beyond the roadside, scaled by each course's air clarity.
 float valley=1.-smoothstep(-.20,.09,r.y);
 float layers=smoothstep(85.,520.,d)*(.55+.45*uTs.w);
 t+=layers*valley*(.19-.126*uNight);
 t+=smoothstep(180.,1450.,d)*(.14-.09*uNight);
 if(uCast>0.){// Rain in the mountains: rags of cloud cling to the slopes, thicker down in the valley.
  float L=min(d,1700.),n=textureLod(uSeaT,(cameraPosition.xz+r.xz*L)/560.+P.y*.0009+uTime*vec2(.0028,.0011)+uWind.xy*uWind.w*.010,log2(max(L*.0016,1.))).r;
  t+=uCast*smoothstep(90.,460.,d)*(.04+.95*smoothstep(.48,.86,n)*mix(.45,1.2,valley));
 }
 t=1.-exp(-t);float s=max(dot(r,uSunDir),0.);vec3 a=mix(uFogA,uFogB,sat(r.y*3.+.25));a+=uFogS*(pow(s,5.)*.35+pow(s,40.)*.8);// Narrow light shafts and cooler, less saturated mountain layers.
 float ray=pow(s,14.)*(1.-uNight)*smoothstep(8.,56.,d)*(1.-smoothstep(70.,240.,d));
 if(ray>.001)a+=uFogS*ray*.36*smoothstep(.37,.74,texture(uDap,r.xy*2.7+uTime*.002).r);
 c=mix(c,vec3(dot(c,vec3(.21,.72,.07))),.17*layers);
 c=mix(c,a,t);if(uLayC.w>0.){vec4 b=belt(r,d);c=mix(c,b.rgb,b.a*uLayC.w);}if(uVeil.w>0.)c=dusty(c,r,d);return c;}
void fin(vec3 c,vec3 P){
 // Moving cloud cover on the whole valley, including the road shoulders.
 float shade=sin(dot(P.xz,vec2(.017,.011))+.17*uTime)+.42*sin(P.z*.035-.12*uTime);
 c*=1.-.16*(1.-uNight)*smoothstep(-.32,.91,shade);
 if(uRain>0.){
  float sheen=pow(max(0.,normalize(cameraPosition-P).y),2.);
  c=c*(1.-.23*uRain)+uRain*sheen*vec3(.043,.057,.073)*(1.-.86*uNight);
 }
 c=fogC(c,P);oC=vec4(min(max(c,0.),vec3(60.)),1./vZ);}
`;
