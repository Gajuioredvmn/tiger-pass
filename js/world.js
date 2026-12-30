// Static world: road, roadside strip, terrain. Geometry comes quantised from data/world.png
import {roadWater,jointPitch,JOINT_WIDTH} from './weather.js';import {paving} from './paving.js';
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';import {PLF} from './plain.js';import {LAND,TERR,floodU} from './land.js';
export const LAYERS=['conc','leaves','moss','grass','rock','block','stone','lining','asph','asph2','barkA','barkB','litter'];
import {fetchBuf,parsePack} from './pack.js';export {fetchBuf,parsePack};
export async function bitmap(u,prog){const b=await fetchBuf(u,prog);const m=new Blob([b],{type:u.endsWith('.png')?'image/png':u.endsWith('.jpg')?'image/jpeg':'image/webp'});return createImageBitmap(m,{premultiplyAlpha:'none',colorSpaceConversion:'none'});}
export function texArray(ren,imgs,size,srgb,aniso){const gl=ren.getContext(),t=new T.DataArrayTexture(null,size,size,imgs.length+4),g=gl.createTexture();ren.state.activeTexture(gl.TEXTURE0);ren.state.bindTexture(gl.TEXTURE_2D_ARRAY,g);const lv=Math.log2(size)+1;gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,size,size,imgs.length+4);ren.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);ren.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);ren.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);ren.state.pixelStorei(gl.UNPACK_ALIGNMENT,4);
 imgs.forEach((im,i)=>gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,im));gl.generateMipmap(gl.TEXTURE_2D_ARRAY);for(const[k,v]of[[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,v);
 const e=gl.getExtension('EXT_texture_filter_anisotropic');if(e)gl.texParameterf(gl.TEXTURE_2D_ARRAY,e.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(aniso,gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));const p=ren.properties.get(t);p.__webglTexture=g;p.__webglInit=true;return t;}
/** put pictures of one road into the last places of the stack */
export function setLayers(ren,t,i,imgs){const gl=ren.getContext();ren.state.activeTexture(gl.TEXTURE0);ren.state.bindTexture(gl.TEXTURE_2D_ARRAY,ren.properties.get(t).__webglTexture);ren.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);ren.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);ren.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);ren.state.pixelStorei(gl.UNPACK_ALIGNMENT,4);
 imgs.forEach((im,k)=>gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i+k,im.width,im.height,1,gl.RGBA,gl.UNSIGNED_BYTE,im));gl.generateMipmap(gl.TEXTURE_2D_ARRAY);}
const SURF=`
uniform sampler2DArray uA,uN;uniform sampler2D uLMs,uLMa,uLM2,uTea;uniform highp sampler2D uFx;
/* the light atlas holds the road in rows of 512 m; which row is decided at every pixel, because a piece of road can straddle two */vec2 lmUV(vec2 q){float r=floor(q.x/512.);return vec2((q.x-r*512.)/512.,(r*113.+56.5+clamp(q.y,-13.8,13.8)*4.)*uTk.w);}
vec3 nrm(vec3 t){return vec3(t.xy*2.-1.,0.);}
`;
const GROUND=`
// forest floor / moss / grass / rock blended by slope and noise. returns albedo, writes normal offset (world xz) and roughness
vec3 ground(vec3 P,vec3 n,float open,inout vec3 N,out float ro){vec2 p=P.xz;float n1=vns(p*.07),n2=vns(p*.31+7.),n3=vns(p*1.7);
 float rk=smoothstep(.62,.46,n.y+(n2-.5)*.22);float gr=sat(open+.38+(n1-.42)*1.7);float ms=smoothstep(.45,.75,n1*.6+n2*.5);
 vec2 u=p/2.7,u2=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)/4.3;
 vec3 a=mix(texture(uA,vec3(u,1.)).rgb*vec3(.60,.74,.50),texture(uA,vec3(u2,12.)).rgb*vec3(.72,.80,.62),smoothstep(.35,.65,n2)*.7);vec3 q=texture(uN,vec3(u,1.)).rgb;
 if(ms>.01){a=mix(a,texture(uA,vec3(u2*1.3,2.)).rgb,ms*.8);}
 if(gr>.01){a=mix(a,texture(uA,vec3(u*1.2,3.)).rgb*mix(vec3(.86,1.02,.80),vec3(1.10,1.04,.62),n1),gr);q=mix(q,texture(uN,vec3(u*1.2,3.)).rgb,gr);}
 vec2 g=q.xy*2.-1.;ro=mix(.92,q.z,.5);N=normalize(n+vec3(g.x,0.,-g.y)*.8);
 if(rk>.01){vec3 b=abs(n);vec2 ru=b.x>b.z?vec2(P.z,-P.y):vec2(P.x,-P.y);ru/=5.5;vec3 r=texture(uA,vec3(ru,4.)).rgb;vec3 rn=texture(uN,vec3(ru,4.)).rgb;vec3 tx=b.x>b.z?vec3(0,0,1):vec3(1,0,0);vec3 R=normalize(n+(tx*(rn.x*2.-1.)+vec3(0,1,0)*(rn.y*2.-1.))*.9);r=mix(r,r*vec3(.55,.68,.38),smoothstep(.3,.8,n1)*.6);a=mix(a,r,rk);N=normalize(mix(N,R,rk));ro=mix(ro,.85,rk);}
 a*=.62+.5*n3*n2+.18*n1;{float g2=smoothstep(.30,.72,vns(p*.55+3.)*.55+vns(p*2.3)*.35+n1*.22);a=mix(a,mix(vec3(.034,.056,.016),vec3(.070,.088,.026),n3)*(.55+.9*vns(p*7.)),g2*.66*(1.-rk));}
 if(uTs.z>.5){vec2 tq=(p-vec2(380.,860.))/640.;if(tq.x>0.&&tq.x<1.&&tq.y>0.&&tq.y<1.){float t=texture(uTea,tq).r*(1.-rk);a=mix(a,mix(vec3(.115,.058,.030),vec3(.060,.058,.022),smoothstep(.3,.8,n2*.6+n3*.4))*(.65+.6*n3),t*.92);}}return a;}
`;
/* walls of stone are not painted on: the eye slides down between the stones, each keeps the sun off the joint beside it (tex/height.webp: rock, blocks, squared stones) */
const RELIEF=`uniform sampler2D uHt;
vec2 sink(vec2 u,float sc,int k,float dep,vec3 V,vec3 n,vec3 t,vec3 up,inout float cav,inout float sunK){
 vec2 w=fwidth(u)*512.;float lod=max(0.,log2(max(w.x,w.y))-1.3),near=1.-smoothstep(14.,30.,vZ);dep*=near/sc;float vn=max(dot(V,n),.22);vec2 st=vec2(-dot(V,t),dot(V,up))/vn*dep/7.;
 float z=0.,h=1.-textureLod(uHt,u,lod)[k],h0=h;vec2 q=u;for(int i=0;i<7;i++){if(z>=h)break;h0=h-z;q+=st;z+=1./7.;h=1.-textureLod(uHt,q,lod)[k];}
 float a=h-z,b=h0,f=z>0.?clamp(a/min(a-b,-1e-4),0.,1.):0.;q-=st*f;h=textureLod(uHt,q,lod)[k];cav=mix(1.,.40+.72*smoothstep(.02,.62,h),near);
 float ln=dot(uSunDir,n);if(ln>.04){vec2 sd=vec2(dot(uSunDir,t),-dot(uSunDir,up))/max(ln,.25)*dep;float s=0.;for(int i=1;i<4;i++){float e=float(i)*.24;s=max(s,textureLod(uHt,q+sd*e,lod)[k]-h-e);}sunK=1.-near*.85*smoothstep(.0,.22,s);}
 return q;}
`;
export function buildWorld(ren,pack,sh,arrA,arrN,lm,fx){
 const g={road:new T.Group(),strip:new T.Group(),terrain:new T.Group()};
 const U=Object.assign({},sh,{uA:{value:arrA},uN:{value:arrN},uLMs:lm.s,uLMa:lm.a,uLM2:lm.l,uFx:{value:fx},uTea:{value:lm.tea},uSg:lm.sg},lm.hgt?{uHt:{value:lm.hgt}}:{},lm.pl?{uPl:{value:lm.pl.map},uGl:{value:lm.pl.glow},uSkyT:lm.pl.sky.uSkyT,uSkyR:lm.pl.sky.uSkyR,uSkyK:lm.pl.sky.uSkyK,uShift:lm.pl.sky.uShift,uF0:{value:new T.Vector4(...lm.pl.f0)}}:{},lm.ld?{uNd:{value:lm.ld.nd},uGm:{value:lm.ld.gm},uNr:{value:new T.Vector4(...lm.ld.nr,0)}}:{},lm.ld?floodU(lm.ld.flood):{});const J=!!(pack.h.track&&pack.h.track.mouths);/* streets that open into each other: the tarmac of a mouth carries, instead of the half width, how far away the kerb is (below nought; tools: corner.py) *//* what is not tarmac: paving.js */const SF=paving(lm.surf,{land:lm.ld?.kind,scree:lm.scree});const ld=lm.ld,AUT=ld&&ld.kind==='bh',GRD=ld?LAND[ld.kind]:GROUND,MUD=ld&&ld.kind==='mn',DAMP=ld&&ld.kind==='al';
 const VS=VCOM+`in vec4 position;in vec4 aN;in vec2 aS;out vec3 vN;out vec3 vSD;flat out int vM;
 void main(){vec3 w=(modelMatrix*vec4(position.xyz,1.)).xyz;float s0=modelMatrix[0][3];vN=aN.xyz;vM=int(aN.w*127.+.5);vSD=vec3(s0+aS.x*.004,aS.y*.004,position.w*.004);place(w);}`;
 const spans=(lm.bridges||[]).map(([a,b])=>`if(s>=${a}.&&s<${b}.){deckPitch=${jointPitch(a,b)}.;deck=mod(s-${a}.,deckPitch);}`).join('');
 const road=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VS,fragmentShader:FCOM+SURF+roadWater+`uniform vec2 uTide;${SF?SF.head:''}uniform vec2 uWeather;uniform vec4 uTracks[12],uFlood;uniform float uFloodK;
/* the low places of the road in a typhoon: a brown sheet with a ragged edge */float standing(float s,float d){vec4 q=abs(vec4(s)-uFlood)/34.;float m=min(min(q.x,q.y),min(q.z,q.w));m+=(vns(vec2(s*.21,d*.55))-.5)*.34+.030*abs(d);return uFloodK*(1.-smoothstep(.42,1.,m));}
uniform sampler2D uSg;in vec3 vN;in vec3 vSD;flat in int vM;

 /* the share of a footprint w wide, x in its middle, that lies between a and b */float within(float x,float a,float b,float w){return clamp((min(x+w*.5,b)-max(x-w*.5,a))/w,0.,1.);}
 /* a comb: 1 where fract(x) lies above t */float teeth(float x,float t,float w){float f=fract(x);return mix(min(clamp((f-t)/w+.5,0.,1.),clamp((1.-f)/w+.5,0.,1.)),1.-t,smoothstep(.4,.95,w));}
 void main(){if(beyondRange(vW,uRange.z))discard;vec2 vL=lmUV(vSD.xy);float s=vSD.x,d=vSD.y,hw=vSD.z;vec2 p=vec2(d,s);vec4 fx=texture(uFx,vec2(s*uTk.z,.75));float ad=abs(d);
  vec2 dv=fwidth(p);float lay=step(hw+.16,ad);if(lay>.5)p=vW.xz;vec3 a=texture(uA,vec3(p.x/2.6,p.y/2.6,8.)).rgb;vec3 q=texture(uN,vec3(p/2.6,8.)).rgb;vec3 m=texture(uA,vec3(p/11.+.3,9.)).rgb;float mg=m.g*9.;
  ${J?'float jn=step(hw,-.5),kq=max(0.,-1.-hw);':''}float n1=vns(p*${J?'mix(vec2(.6,.09),vec2(.27),jn)':'vec2(.6,.09)'}),n2=vns(p*${J?'mix(vec2(3.,.8),vec2(1.6),jn)':'vec2(3.,.8)'}+3.),n3=vns(p*vec2(9.,7.));
  a*=mix(.72,1.32,sat(mg))*(.86+.28*n1);
  float wt=exp(-pow((ad-1.02)/.30,2.))+exp(-pow((ad-2.62)/.30,2.));a*=1.-.16*wt;float ro=mix(.86,q.z,.45)-.10*wt;
  // rubber laid down in the braking zones and corners
  float sk=fx.a*(exp(-pow((ad-.95-.5*n1)/.42,2.))*.8+exp(-pow((ad-2.45)/.5,2.))*.7)*smoothstep(.25,.75,vns(vec2(d*5.,s*.05)));a*=1.-.55*sk;ro-=.12*sk;
  ${J||lm.wide>1?`/* the streets of a town have been dug up for every pipe: long strips of younger, blacker tarmac with sealed edges, dead straight along the lane; drops of oil down the middle of each lane */
  float trench=0.;{float street=step(0.,hw);for(int i=0;i<2;i++){float L=i==0?87.:53.,o=i==0?0.:31.,c0=floor((s+o)/L);vec2 r=vec2(h21(vec2(c0,71.+o)),h21(vec2(c0,13.+o)));float u=mod(s+o,L),l0=L*(.10+.25*r.y),l1=L*(.55+.42*r.x),w=.42+.40*r.y,x=(r.x-.5)*2.*(hw-1.7);
    float in_=min(min(u-l0,l1-u),w-abs(d-x)+(n3-.5)*.03),on=step(.30,h21(vec2(c0,5.+o)))*street*(1.-lay)*step(2.6,hw);float k=on*smoothstep(-dv.x-.02,dv.x+.02,in_);trench=max(trench,k);float e=on*(1.-smoothstep(.02,.05+dv.x,abs(in_)))*min(1.,.05/max(dv.x,.02));a=mix(a,a*(.62+.16*n1),k*.85);a=mix(a,vec3(.016),e*.75);ro=mix(ro,.62,e*.6);}
   float lane=abs(ad-1.85);a*=1.-street*(1.-lay)*.20*exp(-lane*lane/.10)*(.35+.65*n1);a*=mix(vec3(.60,.63,.675),vec3(.92,.94,.97),uNight);}`:''}
  // Local repairs in road coordinates, with worn borders and polished ruts.
  float cell=floor(s/18.);
  vec2 seed=vec2(h21(vec2(cell,17.)),h21(vec2(cell,52.)));
  vec2 box=abs(vec2(d-(seed.x-.5)*5.,mod(s,18.)-9.))-vec2(.45+seed.y,1.+seed.x*3.);
  float cut=max(box.x,box.y)+(n3-.5)*.11;
  float repair=step(.66,seed.y)*(1.-lay)*(1.-smoothstep(32.,76.,vZ));
  float inset=repair*(1.-smoothstep(-.025,.025,cut));
  float tar=repair*(1.-smoothstep(.01,.055,abs(cut)));
  float closeUp=1.-smoothstep(.016,.09,max(dv.x,dv.y));
  float aggregate=(vns(p*43.)-.5)*closeUp;
  // Broken sealant and loose aggregate collect at the shoulder.
  float shoulder=${J?'mix(smoothstep(hw-1.05,hw,ad),smoothstep(1.05,0.,kq),jn)':'smoothstep(hw-1.05,hw,ad)'};
  float seam=abs(mod(s+1.3*d+.35*n2+.12*n3,13.)-6.5);
  float fracture=(1.-smoothstep(.007,.039,seam))*smoothstep(.38,.61,n1)*closeUp;
  a*=1.-.44*fracture+.34*aggregate*shoulder-.08*shoulder*n3;
  a*=1.+aggregate*.42-.24*inset-.33*tar-.09*wt*n2;
  ro=clamp(ro-(.13*inset+.19*tar)*${lm.pl?'(1.-.85*smoothstep(.40,.15,uSunDir.y))':'1.'}-.08*wt+.16*aggregate,.32,.97);
  // tar seams & cracks
  float cj=smoothstep(.022,.008,abs(d+.07+.05*(vns(vec2(s*.35,2.))-.5)));a=mix(a,vec3(.018),cj*.5*step(.4,n1));
  float tr=abs(vns(vec2(s*.23,9.))*6.-3.-d);float cr=smoothstep(.03,.01,tr)*step(.62,vns(vec2(s*.03,4.)));a=mix(a,vec3(.017,.017,.018),cr*.85);ro=mix(ro,.5,cr*.6);
  // Crumbled edges along old repairs, and paired grooves in laid rubber.
  float chip=smoothstep(.53,.85,vns(p*17.))*closeUp;
  float score=.5+.5*cos(138.*d+.7*n2);
  a*=1.-.34*tar*chip-.19*sk*score*closeUp-.23*cr*chip;
  ro=clamp(ro+.12*tar*chip-.08*sk*closeUp,.30,.98);
  ${SF?SF.body:''}
  // paint
  float pn=.55*n2+.45*n3;float wear=smoothstep(.16,.34,pn+.12);float aa=max(dv.x,.004);
  float ed=smoothstep(aa,-aa,abs(ad-(hw-.27))-.075);
  float yl=step(.5,fx.g);// no overtaking: two yellow lines 10 cm wide, 10 cm apart. Where the road is straight: one yellow line, 4 m on, 6 m off
  float ce=mix(smoothstep(aa,-aa,abs(d)-.06)*smoothstep(0.,.12,.4-abs(fract(s/10.)-.5)-.2),smoothstep(aa,-aa,abs(abs(d)-.105)-.055),yl);
  float ow=0.;/* everybody goes the same way there: the line in the middle is white */
  ${J?'/* no line along the edge where a street opens */{vec4 f0=texture(uFx,vec2(s*uTk.z,.25));ed*=1.-step(.5,d<0.?f0.g:f0.b);ow=step(.5,f0.a);}ce*=(1.-jn)*step(2.95,hw);/* an alley has no line in the middle */':''}vec3 pc=vec3(.60,.60,.57);float pw=ed;// rumble bars: six white stripes of 10 cm, 20 cm between them, in groups
  float gz=mod(s,12.),bz=fract(gz/.30)*.30,bw=max(dv.y,.004);float zb=fx.b*step(gz,1.72)*mix(smoothstep(-bw,bw,.10-bz)*smoothstep(-bw,bw,bz),.36,smoothstep(.05,.28,dv.y))*smoothstep(hw-.55,hw-.6,ad)*smoothstep(.32,.37,ad);pw=max(pw,zb);
  ${lm.wide>1?`// Keep two streams through the short pinch at the bottom of the ramp.
  float split=step(6.45,hw);
  ${lm.taipei?'if(s>=2820.&&s<=2890.)split=1.;':''}
  float lineD=abs(ad-mix((hw-.27)*.5,4.15,smoothstep(9.,9.6,hw))),dashD=abs(fract(s*.1+.35)-.5);
  float dashAA=clamp(dv.y*.06,.016,.18);
  float dashed=(1.-smoothstep(.20-dashAA,.20+dashAA,dashD));
  dashed=mix(dashed,.4,smoothstep(3.,9.,dv.y));
  float midLine=(1.-smoothstep(.065-aa,.065+aa,lineD))*min(1.,.125/aa);
  pw=max(pw,split*midLine*dashed*(1.-lay));
  // Kaohsiung keeps a continuous line outside the two fast lanes.
  float sideLine=(1.-smoothstep(.05-aa,.05+aa,abs(ad-7.35)))*min(1.,.10/aa);
  pw=max(pw,smoothstep(9.2,9.5,hw)*sideLine);
  ${lm.taipei?`// Narrow white bars at the outer edges of the lanes give a
  // stationary reference for speed and close up before the bend.
  // Positive d travels with increasing s. Read backwards on return.
  if(lay<.5&&split>.5){
   float u=d>=0.?(s<2950.?2827.:3177.)-s:s-(s<1510.?1357.:1600.);
   if(u>0.&&u<84.){
    float spacing=7.+.065*u;
    float beat=abs(fract(u*(.17-.00058*u)+.22)-.5)*spacing;
    float aaY=max(.04,.65*dv.y);
    float tick=(1.-smoothstep(.16-aaY,.16+aaY,beat))*min(1.,.21/aaY);
    float inLane=abs(abs(ad-.5*(hw-.27))-.25*(hw-.27));
    float shoulder=.25*(hw-.27)-inLane;
    float bars=smoothstep(.17-aa,.17+aa,shoulder)*(1.-smoothstep(.46-aa,.46+aa,shoulder));
    pw=max(pw,tick*bars*.86*smoothstep(0.,7.,min(u,84.-u)));
   }
  }`:''}`:''}
  // words on the tarmac, for both directions: r carries how far along the word we are
  float yk=0.;int i2=int(s*.5);float r0=texelFetch(uFx,ivec2(i2,1),0).r,r1=texelFetch(uFx,ivec2(i2+1,1),0).r;if(r0>.03&&r1>.03&&abs(r0-r1)<.12){float wr=mix(r0,r1,fract(s*.5));float ty=step(.5,wr),q0=(wr-(ty>.5?.54:.04))/.42*12.-4.;if(q0>0.&&q0<4.){vec2 wq=vec2((ad-1.86)/1.62+.5,1.-q0/4.);if(d<0.)wq.y=1.-wq.y;if(wq.x>0.&&wq.x<1.){vec2 a0=(ty>.5?vec2(790.,518.):vec2(716.,518.))+wq*vec2(72.,144.);float k=textureGrad(uSg,a0/vec2(${1280*(lm.wide||1)}.,1280.),vec2(dFdx(d)/1.62*72.,dFdx(s)/4.*144.)/vec2(${1280*(lm.wide||1)}.,1280.),vec2(dFdy(d)/1.62*72.,dFdy(s)/4.*144.)/vec2(${1280*(lm.wide||1)}.,1280.)).r;k=smoothstep(.35,.62,k);if(k>pw){pw=k;yk=ty;}}}}
  ${SF?'pw*=paint;ce*=paint;':''}pw=max(pw,step(abs(s-uTs.x),.22)*smoothstep(hw-.3,hw-.35,ad));pw=max(pw,step(abs(s-uTs.y),.6)*smoothstep(hw-.3,hw-.35,ad)*step(.5,fract((floor(d/.6)+floor(s/.6))*.5)));${J?`/* an alley in Taipei: on one side a green strip for those who walk, on the other a red line where nobody may stop */
  float al=step(0.,hw)*step(hw,2.95)*step(2.62,hw)*(1.-lay);if(al>.5){float op=step(.5,texture(uFx,vec2(s*uTk.z,.25)).b),e1=max(dv.x,.004),gw=smoothstep(-e1,e1,d-(hw-1.58))*smoothstep(-e1,e1,(hw-.35)-d)*(1.-op),wl=smoothstep(e1,-e1,abs(d-(hw-1.63))-.05)*(1.-op);float worn=smoothstep(.10,.34,.5*n2+.5*n3+.06)*(1.-.30*smoothstep(.5,.8,vns(p*vec2(1.1,.35)+5.)));a=mix(a,vec3(.040,.150,.082)*(.72+.45*n3+.25*n1),gw*worn*.90);ro=mix(ro,.72,gw*.6);pw=max(pw,wl);pc=mix(pc,vec3(.46,.040,.022),step(d,-hw*.5));}`:''}vec3 cc=mix(vec3(.62,.38,.035),pc,ow);vec3 pt=pw>ce?mix(pc,cc,yk):cc;pw=max(pw,ce)*wear*(1.-.35*wt)*(1.-.5*sk);a=mix(a,pt*(.75+.35*n3),pw*.92);ro=mix(ro,.55,pw*.6);
  // Match the contact shapes in weather.fitting, antialiased at distance.
  float deck=-1.,deckPitch=26.;
  ${spans}
  if(lay<.5&&vZ<70.${SF?'&&(kd==0||kd==2||kd==9||kd==15||kd==19)&&loose<.3&&water<.5':''}){
   float seam=deck;
   float radius=length(vec2(d-mix(-1.14,1.14,mod(floor(s/113.),2.)),mod(s,113.)-52.));
   float fade=1.-smoothstep(26.,70.,vZ);
   float metal=-1.;
   // How much of the point a plate covers, and the mean of its teeth where they are finer than a point: nothing glitters in the distance.
   vec2 fp=max(dv,vec2(.0005));float cover=0.;
   if(deck>=0.){
    cover=within(seam>deckPitch*.5?seam-deckPitch:seam,0.,${JOINT_WIDTH},fp.y);
    if(cover>0.)metal=.019+.042*teeth(seam*9.,.39,fp.y*9.);
   }else if(abs(ad-hw+.28)<.24+fp.x&&abs(mod(s,47.)-19.)<.42+fp.y){
    cover=within(ad-hw+.28,-.24,.24,fp.x)*within(mod(s,47.)-19.,-.42,.42,fp.y);
    metal=.009+.075*teeth(s*13.,.47,fp.y*13.);
   }else if(radius<.34+max(fp.x,fp.y)){
    float fr=max(fp.x,fp.y);cover=min(within(radius,-.34,.34,fr),1.);
    metal=.024+.025*mix(step(0.,cos(d*78.)*cos(s*78.)),.5,smoothstep(.25,.8,fr*25.))+.046*smoothstep(.285-fr*.5,.285+fr*.5,radius);
   }
   if(cover<=0.)metal=-1.;
   // The shallow depressions use the same tyre coordinates as sim.js.
   if(metal<0.&&ad<hw-.39){
    float lane=mix(-1.42,1.42,mod(floor(s/83.),2.));
    vec2 basin=vec2((d-lane)/.54,(mod(s,83.)-40.8)/.8);
    float radius2=dot(basin,basin)+.31*(n3-.5);
    float worn=fade*(1.-smoothstep(.38,1.,radius2));
    a*=1.-worn*(.36+.19*basin.y);
    ro=mix(ro,.74,worn);
   }
   if(metal>=0.){
    a=mix(a,metal*vec3(.91,1.,1.08),fade*cover);
    ro=mix(ro,.29,fade*cover);
   }
  }
  // dirt and leaves gathered at the edge
  float eg=${J?'mix(smoothstep(hw-.75,hw+.25,ad+(n2-.5)*.7)*(1.-.80*lay*step(4.9,hw)),smoothstep(.62,-.25,kq+(n2-.5)*.7)*.75,jn)':'smoothstep(hw-.75,hw+.25,ad+(n2-.5)*.7)*(1.-.80*lay*step(4.9,hw))'}${SF?'*(kd==4||kd==5||kd==7?0.:1.)*(1.-.85*loose)':''};vec3 lf=texture(uA,vec3(p/1.9,${DAMP||AUT?'12.':'1.'})).rgb*${DAMP?'vec3(.98,.80,.62)':AUT?'mix(vec3(1.75,.50,.17),vec3(1.55,1.02,.30),smoothstep(.35,.7,vns(p*vec2(2.7,1.9)+5.)))':'vec3(.62,.62,.44)'};a=mix(a,lf,eg*smoothstep(.50,.78,n3*.5+n2*.6)*.72);a=mix(a,a*vec3(.8,.74,.62),eg*.6);${ld?"if(uSnow>.01){/* ploughed: bare wheel tracks, a grey film between them, a white rim */float f1=vns(p*vec2(.8,.16)+3.),f2=vns(p*vec2(2.1,.62)+9.),f3=vns(p*vec2(6.,3.1));float rim=smoothstep(hw-1.0,hw-.15,ad+(f2-.5)*1.1+(f1-.5)*.8+(f3-.5)*.25),sl=smoothstep(.50,.86,f1*.55+f2*.33+f3*.16)*(1.-.92*wt)*.42;vec3 sw=mix(vec3(.46,.47,.49),vec3(.74,.77,.82),rim)*(.86+.2*f3);float k=sat(max(rim,sl))*uSnow;a=mix(a*mix(1.,.70,uSnow),sw,k);ro=mix(ro*.88,.72,k);}":''}
  vec3 N0=normalize(vN);// Recover the road's local frame, including camber, from its UV gradients.
  vec3 wx=dFdx(vW),wy=dFdy(vW);
  vec3 tx=cross(wy,N0),ty=cross(N0,wx);
  vec3 across=tx*dFdx(p.x)+ty*dFdy(p.x);
  vec3 along=tx*dFdx(p.y)+ty*dFdy(p.y);
  float handed=sign(dot(wx,tx));
  vec2 grainSlope=(q.xy*2.-1.)*(.36+.16*closeUp-.17*pw)${SF?'*grain':''};
  float height=(.0028*pw-.005*inset-.0035*tar-.003*cr)*closeUp${SF?'*(kd==0?1.:0.)+relie*closeUp':''};
  vec3 relief=(tx*dFdx(height)+ty*dFdy(height))/max(abs(dot(wx,tx)),.000001);
  vec3 fine=grainSlope.x*across/max(length(across),.000001)+grainSlope.y*along/max(length(along),.000001);
  vec3 N=normalize(N0+handed*(fine-clamp(relief,vec3(-.23),vec3(.23))));
  ${SF?'if(tilt.x!=0.||tilt.y!=0.)N=normalize(N-(across/max(length(across),1e-6)*tilt.x+along/max(length(along),1e-6)*tilt.y));':''}
  vec3 V=normalize(cameraPosition-vW);vec3 l2=texture(uLM2,vL).rgb;float ao=texture(uLMa,vL).r,sn=dap(texture(uLMs,vL).r,vW,vZ);float cs=carShadow(vW);float bl=carAO(vW);
  // dry, coarse tarmac: it never shows a picture of what is above it. Only looking far along it, a faint broad sheen of the sky
  float level=uWeather.x>0.?uWeather.x*waterLevel(s,uWeather.y):0.,stood=uFloodK>0.?standing(s,d):0.;
  // Baked sun occlusion and canopy AO protect the thin surface film.
  // Standing water still shares its depth with the tyre simulation.
  float shadeFilm=(1.-smoothstep(.32,.87,sn*ao))*level*(1.-level);
  float slick=(max(level,.40*uCast*smoothstep(0.,.2,uWeather.x))+.82*shadeFilm)*(1.-lay${J?'*(1.-jn)':''})*(.55+.45*smoothstep(.18,.84,n2));
  float pool=0.,glimmer=1.;
  if(s>uTk.x&&s<uTk.y)slick=0.;
  ${SF?'slick=mix(slick,1.,water);slick=max(slick,damp);slick*=(1.-.55*loose)*(1.-ice_);':''}
  if(slick>0.){
   // The tyre model samples a broad water-depth field. Do not show
   // its regular lobes as bright decals. Break up just the optical
   // surface with existing road grain and longitudinal wear.
   float depth=max(puddle(s,d,level),stood);
   float broken=smoothstep(.18,.83,.30*n1+.42*n2+.28*n3);
   pool=depth*mix(mix(.30,.94,broken)*(1.-.26*wt),.93,smoothstep(.35,.8,stood));${SF?'pool=max(pool,water*(.34+.50*n2));':''}
   if(vZ<68.){
    float drained=0.,imprint=0.;
    for(int j=0;j<12;j++){
     if(j==5||j==11)continue;
     vec4 b=uTracks[j+1],a0=uTracks[j];
     if(s<b.x||s>a0.x||b.z<0.||a0.w*b.w<.5)continue;
     vec4 q=mix(b,a0,clamp((s-b.x)/max(.01,a0.x-b.x),0.,1.));
     float strip=abs(abs(d-q.y)-.76);
     imprint=max(imprint,(q.w-1.)*(1.-smoothstep(.062,.15,strip))*(1.-smoothstep(.22,.91,uWeather.y-q.z)));
     drained=max(drained,(1.-smoothstep(.065,.19,strip))*(1.-smoothstep(.04,.56,uWeather.y-q.z)));
    }
    drained*=1.-smoothstep(40.,68.,vZ);
    imprint*=1.-smoothstep(40.,68.,vZ);
    a*=1.-.26*imprint*(1.-smoothstep(.18,.7,slick));
    slick=max(.25*imprint,slick*(1.-.48*drained));
    pool*=1.-.78*drained;
   }
   vec2 rings=fract(p*2.)-.5;
   float phase=fract(uTime*1.8+h21(floor(p*2.)));
   float ripple=sin((length(rings)-phase*.42)*83.)*(1.-phase)*
     (1.-smoothstep(.015,.085,abs(length(rings)-phase*.42)));
   glimmer=clamp(.68+.44*n3+.35*ripple*uRain,.36,1.12);
   N=normalize(mix(N,N0,pool*.67)+vec3(rings.x,0.,rings.y)*ripple*pool*uRain*.14);
${SF?`   if(water>.01){// it runs from the pool under the fall to the edge of the ravine
    vec2 w1=vec2(d*1.1-uTime*2.6,s*2.4),w2=vec2(d*2.9-uTime*4.1,s*5.3+3.);vec2 e=vec2(.09,0.);float h0=vns(w1)*.6+vns(w2)*.4;vec2 g2=vec2(vns(w1+e)*.6+vns(w2+e)*.4-h0,vns(w1+e.yx)*.6+vns(w2+e.yx)*.4-h0)/.09;
    N=normalize(N+(across/max(length(across),1e-5)*g2.x+along/max(length(along),1e-5)*g2.y)*-.30*water*(1.-smoothstep(20.,90.,vZ)));
    // threads of white where it breaks over the rough concrete: long, thin, bent, never two alike
    float bd=s+.55*(vns(vec2(d*.55-uTime*.9,s*.8))-.5)+.20*(vns(vec2(d*1.9-uTime*2.4,s*2.3))-.5),fa=smoothstep(.010,.075,max(dv.x,dv.y));float l1=1.-abs(vns(vec2(d*.60-uTime*2.7,bd*3.1))*2.-1.),l3=1.-abs(vns(vec2(d*1.10-uTime*3.6+7.,bd*7.7))*2.-1.);
    float br=smoothstep(.44,.74,vns(vec2(d*.8-uTime*2.0,s*1.3+3.))*.65+vns(vec2(d*2.7-uTime*3.0,s*4.1))*.35);foam=max(foam,mix((pow(smoothstep(.62,1.,l1),3.)*.60+pow(smoothstep(.68,1.,l3),3.)*.55)*br,.10,fa)*water*smoothstep(.15,.9,water));}
`:''}  }
  a*=1.-.44*slick-.15*pool;
${SF?'  a=mix(a,vec3(.46,.50,.50),sat(foam)*.55);\n':''}  ro=mix(mix(ro,.38+.19*aggregate,slick),.31,pool);
  // a low place in a typhoon: muddy water from kerb to kerb, driven along by the wind. It hides the paint and shows no picture of the sky
  float mud=smoothstep(.10,.50,stood);
  if(mud>.01){vec2 u=vec2(dot(vW.xz,uWind.xy),dot(vW.xz,vec2(-uWind.y,uWind.x))),w=vec2(u.x*1.15-uTime*2.1,u.y*.62);w+=.6*vec2(vns(w*.7),vns(w*.7+9.));vec2 e=vec2(.11,0.);float h0=vns(w*1.9)*.6+vns(w*4.3+3.)*.4;vec2 g=vec2(vns((w+e)*1.9)*.6+vns((w+e)*4.3+3.)*.4-h0,vns((w+e.yx)*1.9)*.6+vns((w+e.yx)*4.3+3.)*.4-h0)/.11;
   float far_=1.-smoothstep(30.,110.,vZ);N=normalize(mix(N,vec3(0.,1.,0.),mud*.9)+vec3(g.x*uWind.x-g.y*uWind.y,0.,g.x*uWind.y+g.y*uWind.x)*-.34*mud*far_);a=mix(a,vec3(.180,.146,.096)*(.70+.60*h0),mud*.95);a+=smoothstep(.70,.88,vns(vec2(u.x*.34-uTime*.9,u.y*2.6+vns(u*.4)*3.)))*.20*mud;ro=mix(ro,.27,mud);}
  float sheet=mud;
  float cloud=smoothstep(.32,.72,vns(vW.xz*.013+vec2(.012,.006)*uTime));
  float foliage=smoothstep(.28,1.24,sin(s*.08)+.52*sin(s*.173))*(1.-uRain);
  sn*=1.-.32*cloud-.46*uRain;
  sn*=1.-.28*foliage*(1.-smoothstep(.32,.72,n2));
  float edgeShade=${J?'mix(smoothstep(hw-.58,hw+.04,ad)*(1.-lay),smoothstep(.5,0.,kq),jn)':'smoothstep(hw-.58,hw+.04,ad)*(1.-lay)'};
  vec3 c=a*shI(N)*ao*bl*(1.-.34*edgeShade);c+=uSunCol*sn*cs*mix(.28,1.,smoothstep(.015,.22,bl))*lit(uSunDir,N,V,a,ro,.035);
  float fr=pow(1.-sat(dot(N0,V)),5.);c+=shI(normalize(reflect(-V,N0)+N0*.7))*fr*(.086+.043*wt+.065*inset${lm.pl?'*smoothstep(.15,.40,uSunDir.y)':''})*(1.-.5*ro)*ao*bl;
  if(slick>0.){
   vec3 reflected=reflect(-V,normalize(mix(N0,N,.24)));
   // Stretch paired red reflections away from the rear lights in the
   // ground plane. The asphalt grain breaks up the reflection at its edges.
   for(int i=0;i<2;i++){
    vec2 r=vW.xz-uTailP[i].xz;
    vec2 f=uBlobF[i].xy;
    float back=-dot(r,f);
    if(back<0.||back>15.||uTailK[i]<=0.)continue;
    float side=abs(dot(r,vec2(-f.y,f.x))+.13*(n3-.5));
    float delta=(side-.59)/(.11+.038*back);
    float streak=exp(-delta*delta-.24*back)*smoothstep(0.,.35,back);
    c+=vec3(.87,.025,.008)*streak*(.18+.72*n2)*uTailK[i]*(slick*.18+pool*.53)*glimmer*bl;
   }
   // Broad highlights on damp aggregate, stronger only in pooled water.
   // Under your feet a wet road is black, toward the horizon it turns to
   // silver: the film takes the light of the sky, more of it the flatter you look.
   vec3 film=shI(normalize(reflected+vec3(0.,.30,0.)))*(.03+.97*fr)*mix(.30,1.,ao);
   c+=(.34*slick+.13*pool)*bl*glimmer*(1.-.35*wt)*film;
   c+=(.30*slick+.28*pool)*bl*glimmer*(l2*l2*lampK(vSD.x)*(.24+.68*fr)+
      min(.52*beams(vW,N,V,a,.36),vec3(1.5))+tails(vW,N0,a)*.52);
${SF?`   if(water>.01){// running water: on one side it shows the cliff, on the other the open sky, and it throws the sun about
    vec3 Nw=normalize(mix(N0,N,.92)),Rw=reflect(-V,Nw);Rw.y=abs(Rw.y);float cf=smoothstep(.15,-.45,dot(Rw,across/max(length(across),1e-5)))*smoothstep(.97,.60,Rw.y);vec3 rf=mix(shI(Rw)*1.05,shI(vec3(0.,1.,0.))*vec3(.085,.088,.066),cf);
    c=mix(c,rf*mix(.5,1.,ao),sat((.03+.97*pow(1.-sat(dot(Nw,V)),5.))*1.1)*water*(1.-.6*sat(foam)));float glt=sat(dot(Nw,normalize(V+uSunDir)));c+=uSunCol*sn*cs*pow(glt,340.)*1.5*water;}
`:''}   // Drops burst on the tarmac: a fine dance of specks near the lens, no two in step.
   if(vZ<19.&&uRain>.04&&uSnow<.5){
    float px=max(dv.x,dv.y),spark=0.;
    for(int i=0;i<2;i++){
     vec2 g=p*(7.3+4.4*float(i))+float(i)*vec2(3.7,9.1)+.9*vec2(n3,n2),cell=floor(g);
     float clock=uTime*(4.1+2.7*h21(cell+3.))+17.*h21(cell),turn=floor(clock),age=fract(clock);
     vec2 at=vec2(h21(cell+turn*.37),h21(cell*1.7+turn*.61))*.8-.4;
     float r=(.05+.10*age)/(7.3+4.4*float(i))*1.3;
     spark+=(1.-smoothstep(.2,1.,length(fract(g)-.5-at)/(7.3+4.4*float(i))/max(r*.5,px*.8)))*min(1.,r/(px*1.6))*(1.-age)*step(h21(cell+turn*.13),.10+.42*uRain);
    }
    c+=spark*(1.-smoothstep(6.,19.,vZ))*bl*(shI(vec3(0.,1.,0.))*.20+l2*l2*lampK(vSD.x)*.10+tails(vW,N0,vec3(.4)));
   }
  }
  if(sheet>.01)c+=sheet*bl*mix(shI(vec3(0.,1.,0.)),uFogA,.5)*(.03+.30*pow(1.-sat(dot(N,V)),3.));
  c+=l2*l2*lampK(vSD.x)*(a/PI*2.2+fr*.015)*bl;c+=(beams(vW,N,V,a,ro)+tails(vW,N0,a))*smoothstep(.0,.36,bl);fin(c,vW);}`});
 const strip=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VS,fragmentShader:FCOM+SURF+GRD+(lm.hgt?RELIEF:'')+`in vec3 vN;in vec3 vSD;flat in int vM;
 void main(){if(beyondRange(vW,uRange.w)||holed(vW))discard;vec2 vL=lmUV(vSD.xy);float s=vSD.x,d=vSD.y,h=vSD.z;vec3 n=normalize(vN);vec3 V=normalize(cameraPosition-vW);if(dot(n,V)<0.&&vM!=2)n=-n;vec3 N=n,a;float ro=.9;vec3 l2=texture(uLM2,vL).rgb;float ao=texture(uLMa,vL).r;
  vec3 T1=normalize(vec3(dFdx(vW)*dFdy(s)-dFdy(vW)*dFdx(s)));vec2 uv=vec2(s,-h);float n1=vns(vec2(s*.21,h*.6)),n2=vns(vec2(s*1.3,h*1.7)),dk=1.;
  if(vM==2${MUD?'||vM==4':''}){vec4 fx=texture(uFx,vec2(s*uTk.z,.25));a=ground(vW,n,${ld?'0.':'fx.r*1.4-.5'},N,ro);}
  else{float L=0.,sc=2.4,ns=.8;vec2 u=uv;if(vM==3){L=5.;sc=2.9;ns=1.15;}else if(vM==4){L=${ld?"14.":"4."};sc=${ld?"6.2":"4.6"};ns=1.25;}else if(vM==5){L=6.;sc=2.1;ns=1.2;}else if(vM==6){L=7.;sc=3.6;ns=.6;}
   u/=sc;float cav=1.,sunK=1.;${lm.hgt?`int hk=vM==3?1:vM==5?0:vM==4&&L<4.5?2:-1;if(hk>=0&&vZ<30.){vec3 y1=normalize(vec3(0,1,0)-n*n.y);u=sink(u,sc,hk,hk==2?.20:hk==1?.10:.08,V,n,normalize(T1-n*dot(n,T1)),y1,cav,sunK);}`:''}a=texture(uA,vec3(u,L)).rgb*cav;vec3 q=texture(uN,vec3(u,L)).rgb;ro=q.z*.9+.05;vec2 g=q.xy*2.-1.;
   vec3 up=abs(n.y)>.9?normalize(cross(n,vec3(1,0,0))):normalize(vec3(0,1,0)-n*n.y);vec3 tt=cross(up,n);N=normalize(n+(tt*g.x+up*g.y)*ns);dk=sunK;
   if(vM==1||vM==3){ // rain streaks, moss, dirt at the foot
     float st=smoothstep(.45,.9,vns(vec2(s*2.1,h*.22+3.))*.7+n1*.45);a*=1.-.42*st*step(.3,abs(h)+.5*float(vM==3));a=mix(a,vec3(.032,.045,.016)*(.6+n2),sat(smoothstep(${DAMP?'.36,.70':'.52,.85'},n1*.7+n2*.45-${DAMP?'.07':'.12'}*abs(h)))*${DAMP?'.86':'.72'});a=mix(a,a*vec3(.62,.53,.42),smoothstep(.7,.0,h)*.55*float(vM==3));
     if(vM==3){float jt=min(abs(fract(s/8.)-.5)*8.,99.);a*=1.-.5*smoothstep(.03,.012,abs(jt-4.)*1.);}}
   if(vM==1&&abs(n.y)>.6&&h<0.6){float e=smoothstep(.35,.75,n2*.6+vns(vec2(s*6.,d*8.))*.5);a=mix(a,texture(uA,vec3(uv/1.9,1.)).rgb*vec3(.58,.62,.46),e*.6);}
   ${lm.wide>1?`if(vM==1&&abs(n.y)>.6){/* the pavement of a town: slabs of pressed stone, a red line of blind-man's studs, gum, stains */vec2 p=vec2(s,d);float kb=smoothstep(.10,.115,h);vec2 sz=vec2(.60,.30),z=p/sz;z.x+=.5*mod(floor(z.y),2.);vec2 i=floor(z),f=.5-abs(fract(z)-.5),w=(abs(dFdx(p))+abs(dFdy(p)))/sz+1e-4,j=vec2(.0045)/sz;float k=1.-sat(max(w.x,w.y)*1.25-.25),jo=mix(min(1.,2.*(j.x+j.y)),1.-min(sat((f.x-j.x)/w.x+.5),sat((f.y-j.y)/w.y+.5)),k),r=h21(i);vec3 t=texture(uA,vec3(p/2.4,7.)).rgb;vec3 c=mix(vec3(dot(t,vec3(.33))),t,.35)*mix(vec3(.92,.90,.86),vec3(.74,.70,.66),step(.72,r))*(1.+(r-.5)*.26*k);c=mix(c,c*.42,jo*.85);float g1=vns(p*.7),g2=vns(p*2.3+5.);c*=.70+.42*g1;c=mix(c,c*.60,smoothstep(.60,.82,g2)*.7);c=mix(c,vec3(.045),smoothstep(.82,.87,vns(p*8.7))*.45*k);a=mix(a*.9,c,kb);ro=mix(ro,mix(.70,.92,jo),kb);N=normalize(mix(N,n,kb*.8));}else if(vM==1)a=mix(vec3(dot(a,vec3(.33))),a,.45)*.92;`:''}
   ${ld?"if(vM==4)a*=ROCKC;":""}if(vM==4){a=mix(a,a*vec3(.45,.6,.3),smoothstep(.45,.8,n1*.6+n.y*.6)*.75);float w=smoothstep(.6,.85,vns(vec2(s*.8,h*.13+9.)));a*=1.-.35*w;ro-=.25*w;}
   ${DAMP?"if(vM==5||vM==4){/* a wall in the clouds never dries: cushions of moss in every joint, more toward the top and wherever it lies back */float mo=smoothstep(.34,.66,vns(vec2(s*.9,h*1.3))*.45+vns(vec2(s*3.1,h*3.7)+7.)*.30+n1*.35+.16*n.y);a=mix(a,mix(vec3(.026,.046,.012),vec3(.072,.104,.026),n2)*(.5+.9*vns(vec2(s*13.,h*15.))),mo*.80);}":''}if(vM==6){a*=.55+.45*smoothstep(.2,2.6,h);a=mix(a,vec3(.5,.5,.47),smoothstep(1.32,1.30,h)*smoothstep(.45,.47,h)*0.);a*=1.-.35*smoothstep(.5,.9,n1);}
  }
  ${ld?'if(vM!=2)snowOn(a,ro,N,n,vW,.45,step(.6,n.y));':''}float sn=dap(texture(uLMs,vL).r,vW,vZ)*dk;vec3 c=a*shI(N)*ao*mix(.82,1.,sat(n.y*.5+.6))*carAO(vW);c+=uSunCol*sn*carShadow(vW)*lit(uSunDir,N,V,a,ro,.035);
  c+=l2*l2*lampK(vSD.x)*a/PI*2.2;c+=beams(vW,N,V,a,ro)+tails(vW,N,a);${MUD?'if(vM==2||vM==4)c+=a*flood(vW,N);':''}fin(c,vW);}`});
 const terr=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec4 position;in vec4 aN;in vec4 aL;out vec3 vN;out vec4 vLt;out float vFw;void main(){vFw=aN.w;vec3 w=(modelMatrix*vec4(position.xyz,1.)).xyz;vN=aN.xyz;vLt=aL;place(w);}`,
 fragmentShader:ld?FCOM+SURF+GRD+TERR:FCOM+SURF+(lm.pl?'#define PLAIN\n'+PLF:'')+GROUND+`in vec3 vN;in vec4 vLt;in float vFw;void main(){vec3 n=normalize(vN),N;float ro;vec3 V=normalize(cameraPosition-vW);vec3 a=ground(vW,n,${lm.pl?'mix(-.35,.80,max(-vFw,0.))':'-.35'},N,ro);
  float far=smoothstep(180.,520.,vZ)${lm.pl?'*(1.+max(min(vFw,0.),-1.))':''};if(far>.01){vec2 q=vW.xz;float a1=vns(q/9.),a2=vns(q/27.+5.),a3=vns(q/110.+2.),a4=vns(q/4.1);vec3 cn=mix(vec3(.030,.048,.022),vec3(.060,.075,.024),a1);vec3 au=mix(vec3(.060,.098,.020),vec3(.098,.122,.030),a2);au=mix(au,vec3(.034,.070,.018),smoothstep(.6,.9,a1));vec3 cc=mix(cn,au*.8,smoothstep(.50,.78,a3*.55+a2*.32+a1*.2)*.85);cc*=.62+.55*a4*a1+.25*a4;float e=1.1;vec3 bn=vec3(vns((q-vec2(e,0.))/6.)-vns((q+vec2(e,0.))/6.),0.,vns((q-vec2(0.,e))/6.)-vns((q+vec2(0.,e))/6.));float pl=1.;a=mix(a,mix(a*.9,cc,pl),far*mix(1.,.92,smoothstep(.55,.4,n.y)));N=normalize(mix(N,normalize(n+bn*1.6),far*pl));}float ao=vLt.b*mix(1.,.80,far);vec3 c=a*shI(N)*ao;c+=uSunCol*dap(dot(vLt,uLmSel),vW,vZ)*lit(uSunDir,N,V,a,ro,.03);c+=beams(vW,N,V,a,ro);
#ifdef PLAIN
 c*=mix(1.,.62,smoothstep(26.,110.,vZ)*(1.-min(abs(vFw)*1.6,1.)));/* under the trees a thick undergrowth swallows the light */if(vFw>.02){vec3 M=vec3(0.,1.,0.);float r2,wa;vec3 b=plainA(vW,vZ,M,r2,wa);vec3 g=plainL(b,M,V,r2,wa,vLt.b,dap(dot(vLt,uLmSel),vW,vZ)*cloudS(vW))+glowL(b,vW);g+=beams(vW,M,V,b,r2);c=mix(c,g,smoothstep(.15,.60,vFw));}
#endif
 fin(c,vW);}`});
 const mats={road,strip,terrain:terr};const RU=road.uniforms;
 for(const[k,o,sc,s0,ap,an,as,ai,r,a2]of pack.h.meshes){const ge=new T.BufferGeometry();ge.setAttribute('position',new T.BufferAttribute(pack.get(ap),4));ge.setAttribute('aN',new T.BufferAttribute(pack.get(an),4,true));if(k==='terrain')ge.setAttribute('aL',new T.BufferAttribute(pack.get(as),4,true));else ge.setAttribute('aS',new T.BufferAttribute(pack.get(as),2));ge.setIndex(new T.BufferAttribute(pack.get(ai),1));ge.boundingSphere=new T.Sphere(new T.Vector3(),r/sc);
  const m=new T.Mesh(ge,mats[k]);m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;const e=m.matrix.elements;e[0]=e[5]=e[10]=sc;e[12]=o[0];e[13]=o[1];e[14]=o[2];if(k!=='terrain')e[3]=s0;m.matrixWorld.copy(m.matrix);m.userData={k,s0,o,r,g:[ge,ge]};if(a2){const g2=new T.BufferGeometry();for(const q in ge.attributes)g2.setAttribute(q,ge.attributes[q]);g2.setIndex(new T.BufferAttribute(pack.get(a2),1));g2.boundingSphere=ge.boundingSphere;m.userData.g[1]=g2;}g[k].add(m);}
 /** does the ground, a wall or the guard rail's bank stand between two points? used to place the replay lenses */
 const blocked=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L2=dx*dx+dy*dy+dz*dz;for(const k of['strip','terrain'])for(const m of g[k].children){const u=m.userData,o=u.o;let t=((o[0]-a.x)*dx+(o[1]-a.y)*dy+(o[2]-a.z)*dz)/L2;t=t<0?0:t>1?1:t;const x=a.x+dx*t-o[0],y=a.y+dy*t-o[1],z=a.z+dz*t-o[2];if(x*x+y*y+z*z>u.r*u.r)continue;
  const sc=m.matrix.elements[0],P=u.g[0].attributes.position.array,I=u.g[0].index.array,ax=(a.x-o[0])/sc,ay=(a.y-o[1])/sc,az=(a.z-o[2])/sc,ux=dx/sc,uy=dy/sc,uz=dz/sc;const x0=Math.min(ax,ax+ux),x1=Math.max(ax,ax+ux),z0=Math.min(az,az+uz),z1=Math.max(az,az+uz);
  for(let i=0;i<I.length;i+=3){const A=I[i]*4,B=I[i+1]*4,C=I[i+2]*4;const Ax=P[A],Az=P[A+2],Bx=P[B],Bz=P[B+2],Cx=P[C],Cz=P[C+2];if(Math.max(Ax,Bx,Cx)<x0||Math.min(Ax,Bx,Cx)>x1||Math.max(Az,Bz,Cz)<z0||Math.min(Az,Bz,Cz)>z1)continue;const Ay=P[A+1],e1x=Bx-Ax,e1y=P[B+1]-Ay,e1z=Bz-Az,e2x=Cx-Ax,e2y=P[C+1]-Ay,e2z=Cz-Az;const px=uy*e2z-uz*e2y,py=uz*e2x-ux*e2z,pz=ux*e2y-uy*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-6)continue;const q=1/det,sx=ax-Ax,sy=ay-Ay,sz=az-Az,uu=(sx*px+sy*py+sz*pz)*q;if(uu<0||uu>1)continue;const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,vv=(ux*qx+uy*qy+uz*qz)*q;if(vv<0||uu+vv>1)continue;const tt=(e2x*qx+e2y*qy+e2z*qz)*q;if(tt>.004&&tt<.996)return true;}}return false;};
 /** 這一點的地面多高（地形和路邊那一條，不看路面）；top：從多高往下找。找不到就給 -99 */
 const height=(x,z,top=1e4)=>{let best=-99;for(const k of['strip','terrain'])for(const m of g[k].children){const u=m.userData,o=u.o,X=x-o[0],Z=z-o[2];if(X*X+Z*Z>u.r*u.r)continue;const sc=m.matrix.elements[0],P=u.g[0].attributes.position.array,I=u.g[0].index.array,ax=X/sc,az=Z/sc;for(let i=0;i<I.length;i+=3){const A=I[i]*4,B=I[i+1]*4,C=I[i+2]*4,Ax=P[A],Bx=P[B],Cx=P[C];if(ax<Math.min(Ax,Bx,Cx)||ax>Math.max(Ax,Bx,Cx))continue;const Az=P[A+2],Bz=P[B+2],Cz=P[C+2];if(az<Math.min(Az,Bz,Cz)||az>Math.max(Az,Bz,Cz))continue;const D=(Bz-Cz)*(Ax-Cx)+(Cx-Bx)*(Az-Cz);if(Math.abs(D)<1e-6)continue;const p=((Bz-Cz)*(ax-Cx)+(Cx-Bx)*(az-Cz))/D,q=((Cz-Az)*(ax-Cx)+(Ax-Cx)*(az-Cz))/D;if(p<0||q<0||p+q>1)continue;const y=(P[A+1]*p+P[B+1]*q+P[C+1]*(1-p-q))*sc+o[1];if(y>best&&y<top)best=y;}}return best;};
 return{RU,g,mats,U,blocked,height};}
