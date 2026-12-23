// Roadside furniture: guard rails, signs, lamps, bridge, tunnel portals, tea house, shrine, hot-spring street
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
export function buildProps(pk,sh,tex){
 const U=Object.assign({},sh,{uSg:{value:tex.signs},uA:{value:tex.arrA},uN:{value:tex.arrN},uSkyT:tex.sky.uSkyT,uSkyR:tex.sky.uSkyR,uSkyK:tex.sky.uSkyK,uShift:tex.sky.uShift});
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec4 position;in vec4 aN;in vec4 aC;in vec2 aU;in vec4 aL;in vec4 aE;out vec4 vN;out vec3 vC;out vec2 vU;out vec4 vL;out vec3 vE;flat out int vM;
  void main(){vM=int(position.w+.5);vN=aN;vC=aC.rgb;vU=vM==5?aU/200.:aU/32000.;vL=aL;vE=aE.rgb;place((modelMatrix*vec4(position.xyz,1.)).xyz);}`,
 fragmentShader:FCOM+`uniform sampler2D uSg,uSkyT;uniform sampler2DArray uA,uN;uniform float uSkyR,uSkyK,uShift;in vec4 vN;in vec3 vC;in vec2 vU;in vec4 vL;in vec3 vE;flat in int vM;
  vec3 skyR(vec3 d){float el=asin(clamp(d.y,-1.,1.))*57.29578-uShift;float az=atan(d.z,d.x)/(2.*PI);vec3 e=textureLod(uSkyT,vec2(fract(az+uSkyR),1.-clamp(el,.5,89.)/90.),2.).rgb;vec3 c=e/max(1.-e,vec3(.03))*uSkyK;return mix(uFogA*.35,c,smoothstep(-.06,.04,d.y));}
  float retro(vec3 P,vec3 V){float s=0.;if(uNight<.01)return s;for(int i=0;i<2;i++){if(uHC[i].w<=0.)continue;vec4 q=uHM[i]*vec4(P,1.);if(q.w<.25)continue;vec2 u=q.xy/q.w;if(abs(u.x)>1.||abs(u.y)>1.)continue;vec3 L=uHP[i].xyz-P;float d2=dot(L,L);s+=uHC[i].w*(texture(uCookie,u*.5+.5).r+.02)/(d2+30.)*smoothstep(.90,.992,dot(L*inversesqrt(d2),V));}return s;}
  void main(){vec3 n=normalize(vN.xyz);vec3 V=normalize(cameraPosition-vW);if(!gl_FrontFacing&&vM!=2&&vM!=8)n=-n;if(dot(n,V)<0.&&(vM==1||vM==0||vM==5||vM==6))n=-n;vec3 N=n;float ro=vN.w;vec3 a=pow(vC,vec3(2.2));float f0=.04;vec3 em=vec3(0.);float sn=dot(vL,uLmSel),ao=mix(.10,1.,vL.b);
   float n1=vns(vW.xz*1.7+vW.y*2.1),n2=vns(vW.xz*6.+vW.y*9.);
   if(vM==1){a*=.80+.28*n1;float ru=smoothstep(.66,.88,n1*.6+n2*.5);a=mix(a,vec3(.13,.05,.022),ru*.65);ro=mix(ro,.9,ru);f0=.09;}
   else if(vM==0){a*=.84+.24*n1;ro+=.1*n2-.05;}
   else if(vM==5){vec2 u=vU/2.2;vec3 t=texture(uA,vec3(u,0.)).rgb;a*=t*3.3;vec3 q=texture(uN,vec3(u,0.)).rgb;ro=.9;a=mix(a,vec3(.035,.045,.018),smoothstep(.55,.85,n1*.7+n2*.4)*.55*step(.2,n.y+.6));}
   else if(vM==6){a*=.55+.7*vns(vec2(vW.y*14.,(vW.x+vW.z)*1.3));ro=.85;}
   else if(vM==2||vM==8){if(vU.x>0.){vec4 t=texture(uSg,vU);if(t.a<.5)discard;a*=t.rgb;}a*=.9;ro=.5;if(vM==2){float rk=retro(vW,V)*11.;em+=a*rk/(1.+rk*.85);}}
   else if(vM==3){vec3 t=vU.x>0.?texture(uSg,vU).rgb:vec3(1.);bool at=vU.x>0.;em+=a*t*(at?mix(.9,2.2,uEmis):mix(.35,16.,uEmis*uEmis));a*=t*.6;}
   else if(vM==7){vec3 t=texture(uSg,vU).rgb;float on=step(.5,vC.r);em+=t*a*on*vec3(1.,.78,.5)*uEmis*uEmis*2.4;a*=t*.35;ro=.25;}
   if(vM==4){vec3 R=reflect(-V,N);vec3 c=skyR(R)*vec3(.82,.88,.92)*mix(.35,1.,ao);em+=beams(vW,N,V,vec3(.02),.2);oC=vec4(min(fogC(c+em,vW),vec3(60.)),1./vZ);return;}
   vec3 c=a*shI(N)*ao*mix(.85,1.,sat(n.y*.5+.6));c+=uSunCol*sn*lit(uSunDir,N,V,a,max(ro,.2),f0);float fr=f0+(1.-f0)*pow(1.-sat(dot(N,V)),5.);if(ro<.6)c+=skyR(reflect(-V,N))*fr*ao*(1.-ro)*.8;
   c+=vE*vE*uLampK*a/PI*2.2;c+=beams(vW,N,V,a,max(ro,.25))+tails(vW,N,a);fin(c+em,vW);}`});
 const g=new T.Group();for(const o of pk.h.m){const q=new T.BufferGeometry();const at=(n,a,k,nz)=>q.setAttribute(n,new T.BufferAttribute(pk.get(a),k,nz));at('position',o.p,4,false);at('aN',o.n,4,true);at('aC',o.c,4,true);at('aU',o.u,2,false);at('aL',o.l,4,true);at('aE',o.e,4,true);q.setIndex(new T.BufferAttribute(pk.get(o.i),1));q.boundingSphere=new T.Sphere(new T.Vector3(),o.r/o.sc);const k=new T.Mesh(q,m);k.matrixAutoUpdate=false;const e=k.matrix.elements;e[0]=e[5]=e[10]=o.sc;e[12]=o.o[0];e[13]=o.o[1];e[14]=o.o[2];k.matrixWorld.copy(k.matrix);k.userData=o;g.add(k);}
 // overhead wires: ribbons that never get thinner than a pixel
 const w=pk.h.wire,W=pk.get(w.p),pos=[],nx=[],sd=[],ix=[];for(let i=0;i<w.n;i++)for(let j=0;j<9;j++){const a=(i*9+j)*4,b=(i*9+Math.min(8,j+1))*4,c=(i*9+Math.max(0,j-1))*4;const d=[W[b]-W[c],W[b+1]-W[c+1],W[b+2]-W[c+2]];for(const s of[-1,1]){pos.push(W[a],W[a+1],W[a+2],W[a+3]);nx.push(...d,s);}if(j<8){const k=(i*9+j)*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}}
 const wg=new T.BufferGeometry();wg.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),4));wg.setAttribute('aD',new T.BufferAttribute(new Float32Array(nx),4));wg.setIndex(ix);const wm=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},sh,{uPx:{value:.0012}}),side:T.DoubleSide,vertexShader:VCOM+`in vec4 position;in vec4 aD;uniform float uPx;out float vK;void main(){vec3 v=cameraPosition-position.xyz;float d=length(v);vec3 s=normalize(cross(aD.xyz,v));float r=max(position.w,uPx*d*.55);vK=position.w/r;place(position.xyz+s*aD.w*r);}`,fragmentShader:FCOM+`in float vK;void main(){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(n>vK*1.6+.12||vZ>260.)discard;fin(vec3(.012)+shI(vec3(0,1,0))*.02,vW);}`});const wmesh=new T.Mesh(wg,wm);wmesh.frustumCulled=false;wmesh.matrixAutoUpdate=false;g.add(wmesh);
 return{group:g,mat:m,U,wire:wm};}
