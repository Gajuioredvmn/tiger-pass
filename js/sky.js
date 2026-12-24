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
export const dirOf=(az,el)=>{const a=az*Math.PI/180,e=el*Math.PI/180;return new T.Vector3(Math.cos(e)*Math.cos(a),Math.sin(e),Math.cos(e)*Math.sin(a));};
export function makeSky(sh){
 const g=new T.SphereGeometry(1,48,32);const U=Object.assign({},sh,{uSkyT:{value:null},uSkyR:{value:0},uSkyK:{value:1},uShift:{value:0},uStar:{value:0},uGal:{value:0},uHaze:{value:0},uMoon:{value:0},uDisc:{value:new T.Vector4(1,1,1,1)}});
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.BackSide,depthWrite:false,depthTest:true,vertexShader:VCOM+`in vec3 position;out vec3 vD;void main(){vD=position;vW=cameraPosition+position*1000.;vZ=6000.;vec4 v=viewMatrix*vec4(vW,1.);gl_Position=(projectionMatrix*v).xyww;}`,
 fragmentShader:FCOM+`uniform sampler2D uSkyT;uniform float uSkyR,uSkyK,uShift,uStar,uGal,uHaze,uMoon;uniform vec4 uDisc;in vec3 vD;
 void main(){vec3 d=normalize(vD);float el=asin(clamp(d.y,-1.,1.))*180./PI-uShift;float az=atan(d.z,d.x)/(2.*PI);vec2 uv=vec2(fract(az+uSkyR),1.-clamp(el,.12,89.9)/90.);vec2 gx=vec2(dFdx(az),dFdx(uv.y)),gy=vec2(dFdy(az),dFdy(uv.y));gx.x-=floor(gx.x+.5);gy.x-=floor(gy.x+.5);
 vec3 e=textureGrad(uSkyT,vec2(uv.x,uv.y),gx,gy).rgb;{float hz=smoothstep(4.5,.3,el);if(hz>0.)e=mix(e,(textureLod(uSkyT,vec2(uv.x-.012,uv.y),5.5).rgb+textureLod(uSkyT,vec2(uv.x+.012,uv.y),5.5).rgb+textureLod(uSkyT,uv,5.).rgb)/3.,hz);}vec3 c=e/max(1.-e,vec3(.012));c*=uSkyK;
 float s=dot(d,uSunDir);if(uStar>0.){/* moonlit clouds have a body, not only a bright rim */vec3 e4=textureLod(uSkyT,uv,4.2).rgb,c4=e4/max(1.-e4,vec3(.012))*uSkyK;c=mix(c,max(c,c4*1.05),.85);}
 if(uStar>0.){vec3 q=d*170.;vec3 i=floor(q);float st=0.;for(int k=0;k<2;k++){vec3 w=i+float(k)*19.;vec3 r=vec3(h21(w.xy+w.z*7.1),h21(w.yz+w.x*3.3),h21(w.zx+w.y*5.7));float t=step(.985,r.x*.5+r.y*.5+.02*0.);vec3 pp=fract(q)-(.25+.5*r);st+=smoothstep(.09,.0,length(pp))*step(.965,h21(w.xz+w.y*1.7))*(.2+pow(r.z,6.)*3.);q=q*1.7+3.;i=floor(q);}
  float cl=dot(c,vec3(.333));c+=vec3(.75,.85,1.)*st*.16*uStar*smoothstep(3.,25.,el)*smoothstep(.05,.018,cl);
  if(uMoon>0.){vec3 mc_=mat3(viewMatrix)*uSunDir,dc=mat3(viewMatrix)*d;/* measured in the picture, not in the sky: a wide lens would pull it into an egg */vec2 u=mc_.z<-.05?(dc.xy/-dc.z-mc_.xy/-mc_.z)/tan(uMoon*PI/180.):vec2(9.);float r2=dot(u,u),fw=fwidth(u.x)+fwidth(u.y);if(dc.z<0.&&r2<1.2){float h=sqrt(max(1.-r2,0.));vec2 e=u*(1.+.35*r2);float sea=vns(e*1.7+vec2(3.1,1.4))*.55+vns(e*3.9+vec2(7.7,2.))*.30+vns(e*9.+5.)*.15,g=1.;for(int k=0;k<2;k++){float z=k==0?5.5:11.;vec2 c=e*z+float(k)*7.3,i=floor(c),f=fract(c)-.5;vec2 o=vec2(h21(i+3.),h21(i+17.))-.5;float a=length(f-o*.45),b=.12+.20*h21(i+41.);if(h21(i+9.)>.42)g+=(smoothstep(b*1.35,b,a)-smoothstep(b,b*.80,a)*1.35)*.15;}float ry=length(e-vec2(-.12,-.62));g+=.18*smoothstep(.75,.0,ry)*smoothstep(.35,.75,vns(vec2(atan(e.y+.62,e.x+.12)*7.,1.)));vec3 mc=mix(vec3(.62,.58,.49),vec3(.20,.21,.23),smoothstep(.42,.64,sea))*g*(.78+.22*h);c=mix(c,mc,smoothstep(1.+fw,1.-fw,r2));}if(dc.z<0.)c+=vec3(.12,.15,.22)*(exp(-max(sqrt(r2)-1.,0.)*1.7)*.26+exp(-max(sqrt(r2)-1.,0.)*.30)*.12);}else{float mr=smoothstep(.99985,.99990,s);vec3 lp=normalize(cross(uSunDir,vec3(0,1,0)));vec2 mu=vec2(dot(d,lp),dot(d,cross(lp,uSunDir)))*70.;c=mix(c,vec3(1.25,1.22,1.1)*(.62+.38*vns(mu*2.+4.)),mr);c+=vec3(.10,.14,.22)*(pow(max(s,0.),900.)*.9+pow(max(s,0.),60.)*.10);}}
 else{c+=uDisc.rgb*(smoothstep(.99990,.99996,s)*uDisc.w*22.+pow(max(s,0.),1800.)*1.6+pow(max(s,0.),160.)*.16);}
 // below the horizon the panorama blends into the haze colour
 float b=smoothstep(2.5,-1.5,d.y*57.3);if(uHaze>0.)b=max(b,smoothstep(uHaze,-.5,d.y*57.3)*1.05);vec3 fg=uFogA+uFogS*(pow(max(s,0.),5.)*.35+pow(max(s,0.),40.)*.8);c=mix(c,fg,b*.85+.0);
 if(uSea.z>0.&&d.y<-.0015){vec4 w=sea(d,60000.,-3000.);c=mix(fg,w.rgb,w.a);}
 oC=vec4(min(max(c,0.),vec3(60.)),1./6000.);}`});
 const k=new T.Mesh(g,m);k.frustumCulled=false;k.renderOrder=50;k.matrixAutoUpdate=false;return{mesh:k,U};}
