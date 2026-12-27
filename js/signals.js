// 紅綠燈：燈箱是街景的一部分，亮的那一顆、倒數的秒數、晚上的光暈在這裡畫。什麼時候亮什麼燈跟路上的車看的是同一個時鐘（traffic.js lightAt）
// The lamps of the traffic lights. The boxes stand there as part of the town; which lamp burns, the seconds left and the glare at night are drawn here, by the same clock the traffic obeys.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {lightAt} from './traffic.js'
const VS=VCOM+`in vec2 position;in vec4 aP;in vec4 aN;in vec4 aC;out vec2 vQ;flat out vec4 vC;flat out vec2 vK;uniform float uNight;
void main(){vQ=position;vK=aN.zw;vec3 n=vec3(aN.x,0.,aN.y),r=vec3(-n.z,0.,n.x),d=cameraPosition-aP.xyz;vC=aC;
if(aN.z<1.5){vec2 h=aN.z>.5?vec2(aP.w,aP.w*.78):vec2(aP.w);place(aP.xyz-r*position.x*h.x+vec3(0.,position.y*h.y,0.)+n*.006);if(dot(n,d)<0.)gl_Position=vec4(2.,2.,2.,1.);return;}
float f=max(dot(normalize(d),n),0.);vC.a*=pow(f,1.5);vec4 v=viewMatrix*vec4(aP.xyz+normalize(d)*.3,1.);vZ=-v.z;vW=aP.xyz;v.xy+=position*aP.w*(1.+.010*min(vZ,170.));gl_Position=projectionMatrix*v;if(vC.a<.004)gl_Position=vec4(2.,2.,2.,1.);}`
// 0: a lamp made of many small ones. 1: two figures. 2: glare
const FS=FCOM+`in vec2 vQ;flat in vec4 vC;flat in vec2 vK;
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float fig(vec2 p,int n){const int M[10]=int[10](119,36,93,109,46,107,123,37,127,111);int m=M[n];float d=9.;/* top, upper left, upper right, middle, lower left, lower right, bottom */
 if((m&1)!=0)d=min(d,seg(p,vec2(-.5,1.),vec2(.5,1.)));if((m&2)!=0)d=min(d,seg(p,vec2(-.6,.9),vec2(-.6,.1)));if((m&4)!=0)d=min(d,seg(p,vec2(.6,.9),vec2(.6,.1)));if((m&8)!=0)d=min(d,seg(p,vec2(-.5,0.),vec2(.5,0.)));if((m&16)!=0)d=min(d,seg(p,vec2(-.6,-.1),vec2(-.6,-.9)));if((m&32)!=0)d=min(d,seg(p,vec2(.6,-.1),vec2(.6,-.9)));if((m&64)!=0)d=min(d,seg(p,vec2(-.5,-1.),vec2(.5,-1.)));return d;}
float fogA(vec3 P){vec3 a=fogC(vec3(1.),P)-fogC(vec3(0.),P);return clamp(dot(a,vec3(.333)),0.,1.);}
void main(){float w=length(fwidth(vQ));
 if(vK.x<.5){float r=length(vQ);if(r>1.)discard;vec2 g=vQ*7.;g.x+=mod(floor(g.y),2.)*.5;float dot_=smoothstep(.50,.28,length(fract(g)-.5));vec3 c=vC.rgb*mix(mix(.35,1.25,dot_),.80,smoothstep(.05,.22,w))*vC.a*(1.-.35*r*r);oC=vec4(fogC(c,vW),1.);return;}
 if(vK.x<1.5){int n=int(vK.y+.5);vec2 p=vQ*vec2(1.62,1.42);float d=min(n>9?fig(vec2(p.x*1.9+1.45,p.y),n/10):9.,fig(vec2(p.x*1.9-1.45,p.y),n%10));float a=smoothstep(.20+w*1.5,.10-w*.5,d);oC=vec4(fogC(vC.rgb*vC.a*a+vec3(.006),vW),1.);return;}
 float r=length(vQ);if(r>1.)discard;float a=.55*exp(-r*r*22.)+.10*exp(-r*2.8)*(1.-r);oC=vec4(vC.rgb*a*vC.a*fogA(vW),0.);}`
const COL=[[.04,1.,.42],[1.,.50,.03],[1.,.035,.02]],CAP=48
export class Signals{
 /** sig: every head [junction, side street?, red xyz, yellow xyz, green xyz, normal x z, (figures xyz)]; lights: [[where, seconds ahead]…] */
 constructor(info,sh,scene){this.H=info.sig;this.L=info.lights;this.scene=scene;this.g=new T.Group();this.g.matrixAutoUpdate=false;const mk=(o,ro)=>{const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,1,-1,-1,1,1,1]),2));q.setIndex([0,1,2,1,3,2]);q.boundingSphere=new T.Sphere(new T.Vector3(),1e6);for(const k of['aP','aN','aC']){const a=new T.InstancedBufferAttribute(new Float32Array(CAP*4),4);a.setUsage(T.DynamicDrawUsage);q.setAttribute(k,a)}q.instanceCount=0;const m=new T.Mesh(q,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:sh,vertexShader:VS,fragmentShader:FS,side:T.DoubleSide,...o}));m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=ro;this.g.add(m);return m}
  this.lens=mk({},2);this.halo=mk({transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor},38);scene.add(this.g)}
 dispose(){this.scene.remove(this.g);for(const m of[this.lens,this.halo]){m.geometry.dispose();m.material.dispose()}}
 draw(time,p,night){let a=0,b=0;const A=this.lens.geometry.attributes,B=this.halo.geometry.attributes,put=(q,i,P,N,C)=>{q.aP.array.set(P,i*4);q.aN.array.set(N,i*4);q.aC.array.set(C,i*4)}
  for(const h of this.H){const dx=h[2]-p.x,dz=h[4]-p.z;if(dx*dx+dz*dz>420*420||a>CAP-2)continue;const[c,left]=lightAt(time,this.L[h[0]][1],h[1]),k=c===2?2:c===1?5:8,col=COL[c],i=night;
   put(A,a++,[h[k],h[k+1],h[k+2],.142],[h[11],h[12],0,0],[...col,3.4-1.2*i]);put(B,b++,[h[k],h[k+1],h[k+2],.75+.55*i],[h[11],h[12],2,0],[...col,.42+1.25*i]);
   if(h.length>13&&c!==1&&left<99)put(A,a++,[h[13],h[14],h[15],.27],[h[11],h[12],1,Math.min(99,Math.ceil(left))],[...col,2.6-1.0*i])}
  for(const[m,n]of[[this.lens,a],[this.halo,b]]){m.geometry.instanceCount=n;m.visible=n>0;if(n)for(const k of['aP','aN','aC']){const q=m.geometry.attributes[k];q.clearUpdateRanges();q.addUpdateRange(0,n*4);q.needsUpdate=true}}}
}
