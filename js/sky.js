import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
// time-of-day presets. az = compass angle (deg, 0=+x east, 90=+z south) of the sun or moon
export const TOD={
 day:{sky:'day',az:118,el:47,sun:[1.0,.92,.80],sunI:8.2,shK:2.5,skyK:1.0,exp:1.0,lm:[1,0,0,0],lamp:.0,night:0,emis:.12,fog:[.00020,150,420,.00001],fA:[.36,.46,.62],fB:[.26,.38,.60],fS:[.42,.36,.26],sea:[448,66,.985,.030],sA:[.44,.53,.68],sS:[1.02,.97,.90],shift:0,
  grade:{sat:1.10,con:1.06,lift:[.0,.0,.0],tint:[1.015,1.0,.985]},bloom:.045,wet:[.12,.05,0,0]},
 dusk:{sky:'dusk',az:151,el:9.5,sun:[1.0,.50,.20],sunI:8.6,shK:1.15,skyK:.95,exp:1.12,lm:[0,1,0,0],lamp:.75,night:.55,emis:.8,fog:[.00042,130,410,.00002],fA:[.62,.43,.36],fB:[.34,.40,.52],fS:[1.35,.62,.24],sea:[450,68,.985,.030],sA:[.36,.33,.43],sS:[1.45,.72,.40],shift:6,
  grade:{sat:1.12,con:1.07,lift:[.004,.0,.006],tint:[1.03,.99,.97]},bloom:.07,wet:[.42,.17,0,0]},
 night:{sky:'night',az:62,el:38,sun:[.62,.76,1.0],sunI:.24,shK:2.7,skyK:1.15,exp:2.3,lm:[0,0,0,1],lamp:1,night:1,emis:1,fog:[.00036,120,400,.00002],fA:[.040,.040,.056],fB:[.012,.018,.036],fS:[.03,.04,.06],sea:[445,64,.97,.030],sA:[.016,.021,.036],sS:[.050,.064,.090],shift:0,
  grade:{sat:1.08,con:1.08,lift:[.0,.002,.006],tint:[.985,1.0,1.03]},bloom:.08,wet:[.78,.40,0,0]},
};
// The same hours when it rains. Nothing throws a shadow, the light comes from the whole sky, the valleys fill with cloud and the lamps are on by day.
// skyC, shT: tint of the one grey panorama and of the light that falls from it (tex/sky_rain.webp, tools: sky_rain.py)
const WET={
 day:{sun:[.86,.93,1.0],sunK:.05,shK:2.8,shT:[.92,.985,1.06],skyK:1,skyC:[.92,.985,1.07],exp:1.14,lamp:.55,night:.10,emis:.55,fA:[.262,.290,.320],fB:[.275,.308,.345],fS:[.02,.02,.02],sA:[.215,.240,.270],sS:[.10,.11,.12],bloom:.06,
  grade:{sat:.95,con:1.09,lift:[.0,.001,.003],tint:[.99,1.0,1.015]}},
 dusk:{sun:[.50,.66,1.0],sunK:.02,shK:1.45,shT:[.60,.79,1.14],skyK:.40,skyC:[.66,.84,1.20],exp:1.38,lamp:1,night:.80,emis:1,fA:[.088,.110,.148],fB:[.086,.110,.152],fS:[.20,.105,.055],sA:[.085,.105,.145],sS:[.05,.05,.06],bloom:.08,
  grade:{sat:1.04,con:1.07,lift:[.0,.001,.006],tint:[.995,.995,1.02]}},
 night:{sun:[.62,.76,1.0],sunK:.10,shK:.20,shT:[.46,.60,1.0],skyK:.115,skyC:[.52,.64,.94],exp:2.5,lamp:1,night:1,emis:1,fA:[.027,.033,.047],fB:[.016,.021,.034],fS:[.0,.0,.0],sA:[.012,.016,.026],sS:[.012,.015,.022],bloom:.09,
  grade:{sat:1.06,con:1.07,lift:[.0,.002,.006],tint:[.99,1.0,1.025]}},
 /* the same at night: the lamps are the only light, and every flake catches it */
 snight:{sun:[.62,.76,1.0],sunK:.05,shK:.34,shT:[.50,.62,1.0],skyK:.15,skyC:[.52,.64,.94],exp:2.2,lamp:1,night:1,emis:1,fA:[.046,.054,.072],fB:[.034,.042,.058],fS:[.0,.0,.0],sA:[.022,.027,.040],sS:[.012,.015,.022],bloom:.10,
  grade:{sat:1.0,con:1.06,lift:[.0,.002,.006],tint:[.985,1.0,1.03]}},
 /* white ground under a white sky: it snows */
 snow:{sun:[.90,.95,1.0],sunK:.05,shK:3.5,shT:[.94,.985,1.05],skyK:1.45,skyC:[.95,.985,1.05],exp:.94,lamp:.55,night:.10,emis:.55,fA:[.43,.46,.50],fB:[.43,.47,.52],fS:[.02,.02,.02],sA:[.42,.45,.49],sS:[.10,.11,.12],bloom:.06,
  grade:{sat:.95,con:1.08,lift:[.0,.001,.003],tint:[.99,1.0,1.015]}}};
/** p: an hour with everything filled in */
export function wet(p){const w=WET[p.snow?p.night>.5?'snight':'snow':p.sky],f=p.fog,o={...p,...w,hour:p.sky,sky:'rain',sunI:p.sunI*w.sunK,air:1,haze:15,moon:0,gal:0,shift:0,shaft:0,fog:[f[0]*1.6+.00006,f[1],f[2],f[3]+.00022]};if(p.lay)o.layC=w.fB.map(x=>x*1.04);return o;}
export const dirOf=(az,el)=>{const a=az*Math.PI/180,e=el*Math.PI/180;return new T.Vector3(Math.cos(e)*Math.cos(a),Math.sin(e),Math.cos(e)*Math.sin(a));};
export function makeSky(sh){
 const g=new T.SphereGeometry(1,48,32);const U=Object.assign({},sh,{uSkyT:{value:null},uSkyR:{value:0},uSkyC:{value:new T.Vector3(1,1,1)},uDeck:{value:1},uSkyK:{value:1},uShift:{value:0},uStar:{value:0},uGal:{value:0},uHaze:{value:0},uMoon:{value:0},uDisc:{value:new T.Vector4(1,1,1,1)}});
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.BackSide,depthWrite:false,depthTest:true,vertexShader:VCOM+`in vec3 position;out vec3 vD;void main(){vD=position;vW=cameraPosition+position*1000.;vZ=6000.;vec4 v=viewMatrix*vec4(vW,1.);gl_Position=(projectionMatrix*v).xyww;}`,
 fragmentShader:FCOM+`uniform sampler2D uSkyT;uniform vec3 uSkyC;uniform float uSkyR,uSkyK,uShift,uStar,uGal,uHaze,uMoon,uDeck;/* uDeck: the photograph of the closed sky is here */uniform vec4 uDisc;in vec3 vD;
 void main(){vec3 d=normalize(vD);float el=asin(clamp(d.y,-1.,1.))*180./PI-uShift;float az=atan(d.z,d.x)/(2.*PI);vec2 uv=vec2(fract(az+uSkyR+uCast*uTime*.0005),1.-clamp(el,.12,89.9)/90.);vec2 gx=vec2(dFdx(az),dFdx(uv.y)),gy=vec2(dFdy(az),dFdy(uv.y));gx.x-=floor(gx.x+.5);gy.x-=floor(gy.x+.5);
 vec3 e=textureGrad(uSkyT,vec2(uv.x,uv.y),gx,gy).rgb;{float hz=smoothstep(4.5,.3,el);if(hz>0.)e=mix(e,(textureLod(uSkyT,vec2(uv.x-.012,uv.y),5.5).rgb+textureLod(uSkyT,vec2(uv.x+.012,uv.y),5.5).rgb+textureLod(uSkyT,uv,5.).rgb)/3.,hz);}vec3 c=e/max(1.-e,vec3(.012));c*=uSkyK*uSkyC;
 float s=dot(d,uSunDir);if(uStar>0.){/* moonlit clouds have a body, not only a bright rim */vec3 e4=textureLod(uSkyT,uv,4.2).rgb,c4=e4/max(1.-e4,vec3(.012))*uSkyK;c=mix(c,max(c,c4*1.05),.85);}
 if(uStar>0.){vec3 q=d*170.;vec3 i=floor(q);float st=0.;for(int k=0;k<2;k++){vec3 w=i+float(k)*19.;vec3 r=vec3(h21(w.xy+w.z*7.1),h21(w.yz+w.x*3.3),h21(w.zx+w.y*5.7));float t=step(.985,r.x*.5+r.y*.5+.02*0.);vec3 pp=fract(q)-(.25+.5*r);st+=smoothstep(.09,.0,length(pp))*step(.965,h21(w.xz+w.y*1.7))*(.2+pow(r.z,6.)*3.);q=q*1.7+3.;i=floor(q);}
  float cl=dot(c,vec3(.333));c+=vec3(.75,.85,1.)*st*.16*uStar*smoothstep(3.,25.,el)*smoothstep(.05,.018,cl);
  if(uMoon>0.){vec3 mc_=mat3(viewMatrix)*uSunDir,dc=mat3(viewMatrix)*d;/* measured in the picture, not in the sky: a wide lens would pull it into an egg */vec2 u=mc_.z<-.05?(dc.xy/-dc.z-mc_.xy/-mc_.z)/tan(uMoon*PI/180.):vec2(9.);float r2=dot(u,u),fw=fwidth(u.x)+fwidth(u.y);if(dc.z<0.&&r2<1.2){float h=sqrt(max(1.-r2,0.));vec2 e=mat2(.866,.5,-.5,.866)*u;vec3 D=vec3(e,h);const vec4 MR[22]=vec4[22](vec4(-0.231,0.545,0.806,0.349),vec4(0.273,0.469,0.840,0.218),vec4(0.510,0.139,0.849,0.253),vec4(0.406,0.035,0.913,0.175),vec4(0.820,0.292,0.493,0.131),vec4(0.771,-0.122,0.625,0.192),vec4(0.669,0.000,0.743,0.157),vec4(0.554,-0.259,0.791,0.113),vec4(-0.242,-0.358,0.902,0.209),vec4(-0.222,-0.174,0.960,0.140),vec4(-0.575,-0.407,0.710,0.122),vec4(-0.779,0.342,0.525,0.262),vec4(-0.715,0.105,0.691,0.253),vec4(-0.677,0.602,0.423,0.192),vec4(-0.462,-0.174,0.870,0.175),vec4(-0.495,0.139,0.858,0.192),vec4(0.051,0.208,0.977,0.105),vec4(0.199,0.292,0.935,0.105),vec4(-0.305,0.839,0.452,0.122),vec4(-0.128,0.848,0.514,0.122),vec4(0.057,0.839,0.542,0.122),vec4(0.258,0.809,0.528,0.105));float nz=(vns(e*4.3+vec2(3.1,1.4))-.5)*.17+(vns(e*11.+5.)-.5)*.07,sea=0.,g=1.;for(int k=0;k<22;k++){float q_=smoothstep(MR[k].w*1.30,MR[k].w*.60,length(D-MR[k].xyz)+nz*(.5+MR[k].w*2.));sea=1.-(1.-sea)*(1.-q_);}sea*=.66+.50*vns(e*3.3+9.);for(int k=0;k<2;k++){float z=k==0?5.5:11.;vec2 c=e*z+float(k)*7.3,i=floor(c),f=fract(c)-.5;vec2 o=vec2(h21(i+3.),h21(i+17.))-.5;float a=length(f-o*.45),b=.12+.20*h21(i+41.);if(h21(i+9.)>.42)g+=(smoothstep(b*1.35,b,a)-smoothstep(b,b*.80,a)*1.35)*.15;}float ry=length(e-vec2(-.14,-.68));g+=.16*smoothstep(.80,.0,ry)*smoothstep(.40,.75,vns(vec2(atan(e.y+.68,e.x+.14)*7.,1.)));vec3 mc=mix(vec3(.60,.565,.48),vec3(.185,.185,.19),sat(sea))*g*(.80+.20*h);c=mix(c,mc,smoothstep(1.+fw,1.-fw,r2));}if(dc.z<0.)c+=vec3(.12,.15,.22)*(exp(-max(sqrt(r2)-1.,0.)*1.7)*.26+exp(-max(sqrt(r2)-1.,0.)*.30)*.12);}else{float mr=smoothstep(.99985,.99990,s);vec3 lp=normalize(cross(uSunDir,vec3(0,1,0)));vec2 mu=vec2(dot(d,lp),dot(d,cross(lp,uSunDir)))*70.;c=mix(c,vec3(1.25,1.22,1.1)*(.62+.38*vns(mu*2.+4.)),mr);c+=vec3(.10,.14,.22)*(pow(max(s,0.),900.)*.9+pow(max(s,0.),60.)*.10);}}
 else{c+=uDisc.rgb*(smoothstep(.99990,.99996,s)*uDisc.w*22.+pow(max(s,0.),1800.)*1.6+pow(max(s,0.),160.)*.16);}
 vec2 windUV=d.xz/(.19+abs(d.y))*.84+uTime*vec2(.012,.007);
 float bank=smoothstep(.43,.76,.67*vns(windUV)+.33*vns(windUV*3.));
 c=mix(c,vec3(.56,.66,.78),.21*bank*(1.-uNight)*(1.-uCast)*smoothstep(.01,.18,d.y));
 float shut=uCast*uDeck;c*=1.-.26*uRain*shut;
 if(uRain+uCast>0.){
  vec2 low=windUV;
  float cloud=.62*vns(low)+.25*vns(low*3.)+.13*vns(low*8.);
  vec3 overcast=mix(vec3(.105,.134,.17),vec3(.36,.41,.45),cloud)*(1.-.91*uNight);
  c=mix(c,overcast,max(smoothstep(.18,.85,uRain),uCast)*(1.-shut));
  float scud=vns(low*2.7+vec2(.025,.009)*uTime);
  c=mix(c,overcast*.62,uRain*smoothstep(.34,.78,scud)*(1.-smoothstep(.04,.34,abs(d.y))));
 }
 // below the horizon the panorama blends into the haze colour
 float b=smoothstep(2.5,-1.5,d.y*57.3);if(uHaze>0.)b=max(b,smoothstep(uHaze,-.5,d.y*57.3)*1.05);vec3 fg=uFogA+uFogS*(pow(max(s,0.),5.)*.35+pow(max(s,0.),40.)*.8);c=mix(c,fg,b*.85+.0);
 if(uSea.z>0.&&d.y<-.0015&&uLayC.w<1.){vec4 w=sea(d,60000.,-3000.);c=mix(c,mix(fg,w.rgb,w.a),1.-uLayC.w);}
 if(uLayC.w>0.){vec4 b=belt(d,9000.);c=mix(c,b.rgb,b.a*uLayC.w);}if(uVeil.w>0.)c=dusty(c,d,9000.);
 oC=vec4(min(max(c,0.),vec3(60.)),1./6000.);}`});
 const k=new T.Mesh(g,m);k.frustumCulled=false;k.renderOrder=50;k.matrixAutoUpdate=false;return{mesh:k,U};}
