// Comic-page direction: close-up sets (feet on the pedals, hand on the lever), an ink pass that turns any HDR render into
// black, white and screentone, and slanted panels composited over the picture. One panel is live at a time; the rest are frozen ink.
import * as T from '../lib/three.module.min.js';
import {HEAD} from './glsl.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},rad=Math.PI/180;
const QV=HEAD+`in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const SV=HEAD+`in vec4 position;in vec4 aN;in vec2 aU;in vec4 aC;uniform mat4 modelMatrix,viewMatrix,projectionMatrix,uSM;uniform mat3 uNM;uniform float sc;out vec3 vN,vW;out vec2 vU;out vec3 vC,vO;out float vZ;out vec4 vS;
void main(){vO=position.xyz*sc;vec4 w=modelMatrix*vec4(position.xyz*sc,1.);vW=w.xyz;vN=uNM*aN.xyz;vU=aU/32000.;vC=aC.xyz;vS=uSM*w;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}`;
const SF=HEAD+`in vec3 vN,vW;in vec2 vU;in vec3 vC,vO;in float vZ;in vec4 vS;uniform sampler2D tex;uniform sampler2DShadow uSh;uniform vec3 L,cameraPosition,uTone;uniform float amb,key;out vec4 o;
void main(){vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vW);if(!gl_FrontFacing)N=-N;float a=vC.x,g=vC.y;
 if(vC.z>.5){vec3 t=texture(tex,vU).rgb;float up=1.-smoothstep(.20,.55,t.r);a=mix(.05,.95,up);
  /* a driving boot of our own: toe cap, heel counter, one slash down the side, laces, dark collar */
  vec3 Q=vO;float ax=abs(Q.x);float cap=-.222+ax*ax*22.;float dt=Q.z-cap;float hl=Q.z+.052+(Q.y-.03)*.35;float w=max(fwidth(Q.z),.0004)*1.6;
  float tone=1.;tone=mix(tone,.50,smoothstep(w,-w,dt));tone=mix(tone,.42,smoothstep(-w,w,hl)*step(Q.y,.092));
  float ln=min(min(abs(dt)-.0011,abs(hl)-.0011),abs(abs(Q.z+.128+(Q.y-.045)*.75)-.0215)-.0009);float side=step(.024,ax)*step(Q.y,.084);
  float slash=abs(Q.z+.128+(Q.y-.045)*.75)-.0165;tone=mix(tone,.06,smoothstep(w,-w,slash)*side);
  float lace=step(ax,.021)*step(-.176,Q.z)*step(Q.z,-.088);float lz=abs(fract((Q.z+ax*.35)/.0135)-.5)*.0135-.0024;tone=mix(tone,.10,lace*smoothstep(w*.7,-w*.7,lz));float eye=length(vec2(ax-.0245,(fract((Q.z+ax*.35)/.0135)-.5)*.0135))-.0019;tone=mix(tone,.05,step(-.176,Q.z)*step(Q.z,-.088)*smoothstep(w*.7,-w*.7,eye));
  tone=mix(tone,.05,smoothstep(w*.8,-w*.8,ln)*step(Q.y,.092));tone=mix(tone,.10,smoothstep(.0935,.0955,Q.y));a*=mix(1.,tone,up);vec3 dx=dFdx(vW),dy=dFdy(vW);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 Tn=normalize(dx*uy.y-dy*ux.y+1e-7),Bn=normalize(dy*ux.x-dx*uy.x+1e-7);vec2 q=t.gb*2.-1.;N=normalize(N+(Tn*q.x-Bn*q.y)*.75*sign(ux.x*uy.y-ux.y*uy.x));}
 float nl=dot(N,L);vec3 p=vS.xyz/vS.w*.5+.5;float s=0.;for(int i=0;i<4;i++)s+=texture(uSh,vec3(p.xy+vec2(i&1,i>>1)*.0011-.00055,p.z-.0016));s*=.25;s=mix(1.,s,step(abs(p.x-.5),.5)*step(abs(p.y-.5),.5));
 vec3 H=normalize(L+V);float sp=pow(sat(dot(N,H)),mix(12.,120.,g))*g*g*2.2*s;float fr=pow(1.-sat(dot(N,V)),4.)*(.10+.5*g);
 float c=a*(amb*(.65+.35*N.y)+key*sat(nl)*s)+sp+fr*(.35+.65*sat(N.y));o=vec4(vec3(c)*uTone,1./vZ);}`;
const DF=`precision mediump float;void main(){}`;
// ink: s = source colour (HDR) with 1/depth in alpha
const INK=HEAD+`in vec2 vU;out vec4 o;uniform sampler2D tS;uniform vec2 px,tile;uniform vec4 uK;/* exposure, dot size, line weight, colour */ uniform float sceneInk;uniform vec4 bend,flow;
float lum(vec3 c){return dot(c,vec3(.30,.55,.15));}
// Stable screen-space tooth. No per-frame random seed: stationary lines stay still.
float tooth(vec2 p){
 return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));
}
float pencil(vec2 p,float pitch,float weight){
 float row=p.y/pitch;
 float seed=tooth(vec2(floor(row),pitch));
 float pressure=.54+.46*sin(p.x*.050+seed*38.);
 float bow=.15*sin(p.x*.048+seed*32.)+.07*sin(p.x*.15);
 float dist=abs(fract(row+.22*seed+bow)-.5)*pitch;
 return (1.-smoothstep(.0,.55+weight*pressure,dist))*(.43+.57*pressure);
}
void main(){vec4 s=texture(tS,vU);vec3 c=s.rgb*uK.x;float z=abs(s.a);float l=lum(c);l=1.-exp(-l*1.55);
 float w=uK.z;vec2 e=px*w;vec4 signedZ=vec4(texture(tS,vU-vec2(e.x,0.)).a,texture(tS,vU+vec2(e.x,0.)).a,
 texture(tS,vU+vec2(0.,e.y)).a,texture(tS,vU-vec2(0.,e.y)).a);
 vec4 depth=abs(signedZ);
 float zl=depth.x,zr=depth.y,zu=depth.z,zd=depth.w;
 float ed=max(abs(zl+zr-2.*z),abs(zu+zd-2.*z))/max(z,.0001);float line=smoothstep(.018,.045,ed);
 vec3 a=texture(tS,vU+e*vec2(1,1)).rgb,b=texture(tS,vU-e*vec2(1,1)).rgb,d=texture(tS,vU+e*vec2(1,-1)).rgb,f=texture(tS,vU+e*vec2(-1,1)).rgb;
 float la=1.-exp(-lum(a)*uK.x*1.55),lb=1.-exp(-lum(b)*uK.x*1.55),ld=1.-exp(-lum(d)*uK.x*1.55),lf=1.-exp(-lum(f)*uK.x*1.55);float g=abs(la-lb)+abs(ld-lf);line=max(line,smoothstep(.22,.42,g)*.9);
 if(sceneInk>.5){
   // Negative reciprocal depth identifies vehicle surfaces. Stroke both
   // sides of the silhouette without losing the edges between two cars.
   bool body=s.a<0.;
   bool border=body?any(greaterThanEqual(signedZ,vec4(0.))):any(lessThan(signedZ,vec4(0.)));
   vec2 paperXY=vU*vec2(tile.x,tile.x*px.x/px.y);
   float grain=tooth(floor(vU*tile));
   float pressure=.5+.5*sin(paperXY.x*.21+paperXY.y*.15+grain*.77);
   // Stretch the actual scenery along the projected trajectory. Neighbouring
   // pencil strokes have different shutter lengths but share the same path.
   float trail=body||border?0.:flow.z;
   float striation=0.;
   if(trail>0.){
    vec2 ratio=vec2(px.y/px.x,1.);
    vec2 q=(vU-.5)*ratio-bend.xy;
    float radius=max(.05,length(q));
    bool curved=bend.z>0.;
    // The inside of a hairpin hardly moves. Fade near the arc centre
    // instead of drawing a bullseye over the apex.
    if(curved)trail*=smoothstep(.16,.85,radius/bend.z);
    vec2 dir=curved?vec2(-q.y,q.x)/radius:flow.xy;
    float lane=(curved?radius:dot(q,vec2(-dir.y,dir.x)))*172.;
    float seed=tooth(vec2(floor(lane),3.));
    float along=curved?atan(q.y,q.x+.0001):dot(q,dir)*3.;
    float taper=.54+.46*sin(along*4.+seed*41.+flow.w*7.);
    float nib=1.-smoothstep(.09,.49,abs(fract(lane)-.5));
    float reach=(.095+.16*seed+.07*taper)*trail;
    vec3 sum=c*.55;
    float total=.55;
    for(int i=0;i<14;i++){
     float t=((float(i)+.5)/14.-.5)*reach;
     vec2 offset=dir*t;
     if(curved)offset-=q*(.5*t*t/(radius*radius));
     vec4 tap=textureLod(tS,vU+offset/ratio,0.);
     if(tap.a>=0.){sum+=min(tap.rgb*uK.x,vec3(6.));total+=1.;}
    }
    c=mix(c,sum/total,.80*trail);
    striation=(seed-.5)*nib*(.46+.54*taper)*trail;
   }
   float value=max(0.,lum(c));
   float grey=clamp(pow(value/(value+.38),.55)+striation*.72,0.,1.);
   float shade=1.-smoothstep(.12,.88,grey);
   vec2 slant=mat2(.82,.57,-.57,.82)*paperXY;
   float h=pencil(slant,4.6,1.25)*smoothstep(.08,.54,shade);
   float crossH=pencil(vec2(slant.y,-slant.x),5.7,1.1)*smoothstep(.39,.85,shade);
   float strokes=(h+crossH*.87)*(body?.87:.54);
   float crease=max(smoothstep(.022,.17,ed),smoothstep(.13,.60,g)*.86);
   float lineWeight=border?1.:crease*(body?.94:.67)*(1.-.63*trail);
   // An offset, broken second stroke follows the actual contour.
   if(body||border){
    vec2 nib=vec2(1.5+pressure,1.2-pressure*.9)/tile;
    float echo=texture(tS,vU+nib).a;
    if((echo<0.)!=body)lineWeight=max(lineWeight,.28+.4*pressure);
   }
   float paper=1.-shade*(body?.61:.52)-strokes*.73*(1.-.86*trail);
   paper=mix(max(.025,paper),.012,lineWeight*(.86+.14*pressure));
   paper=clamp(paper+(grain-.5)*(.044+.20*(1.-paper)),0.,1.);
   // Long tapered arcs outside the racing line, short dry strokes inside.
   // The car mask and the gap around the apex keep silhouettes legible.
   if(bend.z>0.&&!body&&!border){
    vec2 q=(vU-.5)*vec2(px.y/px.x,1.)-bend.xy;
    float radius=length(q);
    float offset=radius-bend.z;
    float outside=smoothstep(-.08,.15,offset);
    float margin=smoothstep(.08,.32,abs(offset));
    float ring=radius*88.+.12*sin(radius*53.+q.x*14.);
    float seed=tooth(vec2(floor(ring),11.));
    float phi=atan(q.y,q.x+.00001)/6.283185;
    float phase=fract(phi*(9.-5.*step(.5,outside))+seed*17.+floor(bend.w*16.)*.036);
    float tip=smoothstep(.0,.22,phase)*(1.-smoothstep(.33+.38*outside,.99,phase));
    float width=(.05+.32*seed)*tip;
    float mark=1.-smoothstep(width,width+.10,abs(fract(ring)-.5));
    float dry=step(.10+.32*(1.-outside),seed)*(.68+.32*grain);
    paper=mix(paper,step(.78,seed),mark*tip*dry*smoothstep(.20,.72,radius/bend.z)*(.5+.5*margin)*(.63+.37*outside));
   }
   vec3 inked=mix(vec3(.032,.035,.046),vec3(1.,.987,.948),paper);
   float brake=smoothstep(.55,.93,(c.r-max(c.g,c.b))/max(c.r,.02))*smoothstep(.65,2.5,c.r);
   o=vec4(mix(inked,vec3(.93,.095,.04),brake*.82),1.);
   return;
 }
 float lm=l*.5+(la+lb+ld+lf)*.125;
 vec2 q=vU*tile/uK.y;q=mat2(.7071,-.7071,.7071,.7071)*q;vec2 h=fract(q)-.5;float r=length(h);
 float ink;float aa=.9/uK.y;
 float t=smoothstep(.14,.60,lm);/* 0 black .. 1 white */
 if(t<.5){float rr=sqrt(t*.62)*.80;ink=1.-smoothstep(rr-aa,rr+aa,length(fract(q+.5)-.5));if(t<.05)ink=1.;}
 else{float rr=sqrt((1.-t)*.62)*.80;ink=1.-smoothstep(rr-aa,rr+aa,r);if(t>.97)ink=0.;}
 ink=max(ink,line);vec3 k=mix(vec3(1.),vec3(.035,.03,.04),ink);
 /* one spot colour: lamps and warning red stay red */
 float red=smoothstep(.35,.75,(c.r-max(c.g,c.b))/max(c.r,.02))*smoothstep(.10,.35,c.r);k=mix(k,mix(vec3(.86,.07,.05),vec3(.16,.0,.0),line),red);
 vec3 full=c/(c+.55);full=pow(full,vec3(.4545));k=mix(k,full*(1.-line*.8),uK.w);
 o=vec4(k,z>.0045?1.:0.);}`;
// panel: ink tile over speed lines, inside a slanted black frame
const PVS=HEAD+`in vec3 position;in vec2 uv;uniform vec2 scr;out vec2 vT,vP;void main(){vT=uv;vP=position.xy;gl_Position=vec4(position.x/scr.x*2.-1.,1.-position.y/scr.y*2.,0.,1.);}`;
const PFS=HEAD+`in vec2 vT,vP;out vec4 o;uniform sampler2D tA;uniform vec4 rc;/* tile rect in atlas uv */ uniform vec4 P0,P1;/* corners px */ uniform vec4 bg;/* mode, cx, cy, angle */ uniform vec4 st;/* alpha, flash, seed, scale */ uniform vec2 fr;/* frame, gutter px */ uniform vec4 sh;/* pan xy, zoom, invert */uniform vec4 dl;/* needle, target, half window, aspect */uniform sampler2D tD;
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
float ed(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return (d.x*(p.y-a.y)-d.y*(p.x-a.x))/length(d);}
void main(){vec2 a=P0.xy,b=P0.zw,c=P1.xy,d=P1.zw;float e=min(min(ed(vP,a,b),ed(vP,b,c)),min(ed(vP,c,d),ed(vP,d,a)));if(e<-fr.y)discard;
 bool rd=bg.x>5.5;float rA=1.;vec3 k;if(!rd&&e<0.)k=vec3(1.);else if(!rd&&e<fr.x)k=vec3(.02);else if(bg.x>4.5){vec2 p=(vT-.5)*vec2(dl.w,1.)-(rd?vec2(0.):vec2(0.,-.085));float R=rd?.462:.545;if(rd){float q=length(p)/R;if(q>1.075)discard;rA=smoothstep(1.075,1.055,q);}vec2 f=p/R*.5+.5;k=(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.)?texture(tD,vec2(f.x,1.-f.y)).rgb:vec3(.03);float r=length(p)/R,an=atan(p.y,p.x);
  if(dl.y>-9.){float da=abs(mod(an-dl.y+3.14159,6.28318)-3.14159);float q=smoothstep(dl.z*2.3+.012,dl.z*2.3-.012,da)*step(.50,r)*step(r,.985);float q2=smoothstep(dl.z+.012,dl.z-.012,da)*step(.42,r)*step(r,1.03);vec2 z=mat2(.7071,-.7071,.7071,.7071)*(vP/4.);k=mix(k,vec3(1.),q*step(length(fract(z)-.5),.40));k=mix(k,vec3(1.),q2);}
  vec2 d=vec2(cos(dl.x),sin(dl.x));float al=dot(p,d)/R,ac=abs(dot(p,vec2(-d.y,d.x)))/R;float w=mix(.058,.010,sat(al/.95));float nd=step(-.20,al)*step(al,.95);k=mix(k,vec3(.02),nd*smoothstep(w+.040,w+.026,ac));k=mix(k,vec3(.90,.08,.05),nd*smoothstep(w+.008,w-.008,ac));k=mix(k,vec3(.02),smoothstep(.135,.12,r));k=mix(k,vec3(1.),smoothstep(.095,.08,r));if(rd){k=mix(k,vec3(.02),smoothstep(.99,1.005,r));k=mix(k,vec3(1.),smoothstep(1.02,1.035,r));}k=mix(k,vec3(1.),st.y);}else{
  vec2 u=(vT-.5)/sh.z+.5+sh.xy;vec4 t=texture(tA,rc.xy+clamp(u,.002,.998)*rc.zw);
  // u follows the uncropped drawing, so eyelids stay registered through
  // every pan, punch-in and mirror crop. Cover the iris rather than scaling it.
  if(dl.w==0.&&dl.y>0.){
    float x=min(u.x,1.-u.x);
    bool rival=dl.z==1.;
    bool shock=dl.z==2.;
    float along=clamp((x-.165)/.255,0.,1.);
    float arc=4.*along*(1.-along);
    float lid=mix(.527,.645,along)-(shock?.237:rival?.112:.148)*arc;
    float low=mix(.54,.654,along)+(rival?.092:.089)*arc;
    float y=1.-u.y;
    float closeY=low-.026*arc;
    float upper=mix(lid,closeY,dl.y);
    float lower=mix(low,closeY,dl.y);
    float ink=.012+.019*arc;
    float visible=smoothstep(.155,.186,x)*(1.-smoothstep(.398,.425,x));
    float mask=smoothstep(lid-.058,lid-.018,y)*(1.-smoothstep(low+.006,low+.026,y));
    float cover=1.-smoothstep(upper-.005,upper+.005,y)*(1.-smoothstep(lower-.004,lower+.004,y));
    float line=1.-smoothstep(ink*.52,ink*.85,abs(y-upper));
    float shade=step(.73,fract((vP.x+vP.y)*.21))*.18*(1.-smoothstep(.01,.085,upper-y));
    t.rgb=mix(t.rgb,vec3((1.-line)*(1.-shade)),visible*mask*max(cover,line)*smoothstep(.0,.19,dl.y));
  }
  vec3 g=vec3(1.);vec2 q=vT-bg.yz;float aa;
  if(bg.x<1.5){q.x*=st.w;float an=atan(q.y,q.x),r=length(q);float n=74.;float x=an/6.28318*n+17.;float i=floor(x),f=fract(x);float w=h1(i+st.z*7.)*.46+.03,s0=.20+.34*h1(i*3.1+st.z);aa=.02+.02/max(r,.05);float ln=smoothstep(w*smoothstep(s0,s0+.62,r)*1.25+aa,w*smoothstep(s0,s0+.62,r)*1.25-aa,abs(f-.5))*step(s0,r);g=mix(vec3(1.),vec3(.03),ln);}
  else if(bg.x<2.5){float cs=cos(bg.w),sn=sin(bg.w);vec2 m=vec2(q.x*st.w*cs+q.y*sn,-q.x*st.w*sn+q.y*cs);float y=m.y*46.;float i=floor(y),f=fract(y);float w=h1(i+st.z*5.)*.40;float s0=h1(i*1.7+st.z)*2.2-1.1,l=.5+h1(i*2.3)*1.4;float x=m.x-s0;w*=smoothstep(0.,.25,x+l*.5)*smoothstep(l*.5,-.2*l,x)*step(.25,h1(i*9.1+st.z));g=mix(vec3(1.),vec3(.04),smoothstep(w+.05,w-.05,abs(f-.5))*step(.02,w));}
  else if(bg.x<3.5){float y=vT.y;vec2 z=mat2(.7071,-.7071,.7071,.7071)*(vP/5.);float rr=sqrt(mix(.55,.0,sat(y*1.25)))*.75;g=mix(vec3(1.),vec3(.05),smoothstep(rr+.12,rr-.12,length(fract(z)-.5)));}
  else g=vec3(.03);
  k=mix(g,t.rgb,t.a);if(sh.w>.5)k=1.-k;
  // Lines wrap around the car in a drift, and stream straight past it in a duel.
  if(abs(dl.w)>.5){
    vec2 uv=vT-.5;
    float dir=sign(dl.w),drift=1.-step(1.5,abs(dl.w));
    float across=uv.y+.16*dir*uv.x+drift*.73*uv.x*uv.x;
    float lane=across*83.;
    float seed=h1(floor(lane)+17.);
    float phase=fract(dir*uv.x*.82+seed*5.-floor(dl.y*14.)*.094);
    float tail=smoothstep(.04,.68,phase)*(1.-smoothstep(.69,.94,phase));
    float mask=smoothstep(.28,.55,length(uv*vec2(.92,1.2)));
    float stroke=1.-smoothstep(.02,.06+.31*tail,abs(fract(lane)-.5));
    k=mix(k,vec3(step(.63,seed)),mask*stroke*tail*.92);
  }
  // Two ink colours identify the rivals even in the rear-view mirror.
  if(abs(dl.x)>.5){
    vec3 accent=dl.x>0.?vec3(1.,.21,.055):vec3(.02,.69,.95);
    float edge=smoothstep(.19,.51,abs(vT.x-.5));
    float hatch=step(.68,fract((vP.x+dl.x*vP.y*2.)*.09));
    k=mix(vec3(.026,.032,.056),vec3(1.,.974,.90),k.g);
    k=mix(k,accent,edge*(.33+.46*hatch));
    if(e<fr.x*2.)k=dl.x>0.?vec3(.02):accent;
  }k=mix(k,vec3(1.),st.y);}
 o=vec4(k,rd?st.x*rA:st.x*smoothstep(-fr.y,-fr.y+1.2,e));}`;
const TFS=HEAD+`in vec2 vT;out vec4 o;void main(){float a=vT.x,b=vT.y;float w=max(fwidth(a),fwidth(b))*1.6+.0001;float e=min(a/(a+b+.0001),b/(a+b+.0001))*(a+b);float ln=smoothstep(w*2.1,w*1.1,min(a,b));vec3 c=mix(vec3(1.),vec3(.02),ln);o=vec4(c,mix(.62,1.,ln));}`;
export class Manga{
 static FEET={b0:48.5,b1:38,br:-2,by:-6,ry:13,rz:22,bx:.046,rx:.030,bz:-.004,t0:41,t1:31,tz:-.010,cx:-.112,cz:-.008,c0:48.5,c1:35.5};
 constructor(r,sh){this.r=r;this.world=sh;this.on=true;this.cam=new T.PerspectiveCamera(36,1.4,.02,60);this.list=[];this.D={brk:0,clu:0,gas:0,roll:0,rf:0,lf:0,a:0,b:0};
  const o={type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,stencilBuffer:false};this.rt=new T.WebGLRenderTarget(704,512,{...o,depthBuffer:true,samples:4});
  this.AW=2112;this.AH=1536;this.atlas=new T.WebGLRenderTarget(this.AW,this.AH,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:false});
  this.sm=new T.WebGLRenderTarget(1024,1024,{depthBuffer:true});this.sm.depthTexture=new T.DepthTexture(1024,1024,T.UnsignedIntType);this.sm.depthTexture.compareFunction=T.LessEqualCompare;this.sm.depthTexture.magFilter=this.sm.depthTexture.minFilter=T.LinearFilter;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));this.ink=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:QV,fragmentShader:INK,uniforms:{tS:{value:this.rt.texture},px:{value:new T.Vector2(1/704,1/512)},tile:{value:new T.Vector2(704,512)},uK:{value:new T.Vector4(1,5,1.2,0)},sceneInk:{value:0},bend:{value:new T.Vector4(0,0,0,0)},flow:{value:new T.Vector4(0,0,0,0)}},depthTest:false,depthWrite:false});
  this.q=new T.Mesh(g,this.ink);this.q.frustumCulled=false;this.qs=new T.Scene();this.qs.add(this.q);this.qc=new T.Camera();
  this.ts=new T.Scene();{const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));b.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,0,1,0,0,1]),2));this.tm=new T.Mesh(b,new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:PVS,fragmentShader:TFS,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,uniforms:{scr:{value:new T.Vector2(1,1)}}}));this.tm.frustumCulled=false;this.ts.add(this.tm);}
  this.ps=new T.Scene();this.pm=[];for(let i=0;i<9;i++){const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));b.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,1,1,1,1,0,0,0]),2));b.setIndex([0,1,2,0,2,3]);const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:PVS,fragmentShader:PFS,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,uniforms:{tA:{value:this.atlas.texture},scr:{value:new T.Vector2(1,1)},rc:{value:new T.Vector4()},P0:{value:new T.Vector4()},P1:{value:new T.Vector4()},bg:{value:new T.Vector4()},st:{value:new T.Vector4(1,0,0,1)},fr:{value:new T.Vector2(4,4)},sh:{value:new T.Vector4(0,0,1,0)},dl:{value:new T.Vector4()},tD:{value:null}}});const q=new T.Mesh(b,m);q.frustumCulled=false;q.visible=false;q.renderOrder=i;this.ps.add(q);this.pm.push(q);}}
 /** build the close-up sets from sets.bin */
 load(pk,shoe){this.PV=pk.h.PV;this.KH=pk.h.KH;const U=this.U={tex:{value:shoe},uSh:{value:this.sm.depthTexture},uSM:{value:new T.Matrix4()},L:{value:new T.Vector3(.4,.75,.5).normalize()},amb:{value:.42},key:{value:1.5},uTone:{value:new T.Vector3(1,1,1)}};const geo={};
  for(const k in pk.h.parts){const p=pk.h.parts[k],g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pk.get(p.p),4));g.setAttribute('aN',new T.BufferAttribute(pk.get(p.n),4,true));g.setAttribute('aU',new T.BufferAttribute(pk.get(p.u),2));g.setAttribute('aC',new T.BufferAttribute(pk.get(p.c),4,true));g.setIndex(new T.BufferAttribute(pk.get(p.i),1));geo[k]={g,sc:p.sc};}
  const mk=(k,sc)=>{const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:SV,fragmentShader:SF,side:k==='well'?T.FrontSide:T.DoubleSide,uniforms:{...U,sc:{value:geo[k].sc},uNM:{value:new T.Matrix3()}}});const q=new T.Mesh(geo[k].g,m);q.frustumCulled=false;q.matrixAutoUpdate=false;q.onBeforeRender=()=>{m.uniforms.uNM.value.getNormalMatrix(q.matrixWorld);m.uniformsNeedUpdate=true;};sc.add(q);return q;};
  const F=this.feet=new T.Scene(),H=this.hand=new T.Scene();for(const s of[F,H])s.matrixWorldAutoUpdate=false;const p=this.P={};for(const k of['well','pedC','pedB','pedT','shoe','leg'])p[k]=mk(k,F);p.shoeL=mk('shoe',F);p.legL=mk('leg',F);for(const k of['console','boot','lever','hand'])p[k]=mk(k,H);
  this.dm=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:HEAD+`in vec4 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;uniform float sc;void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position.xyz*sc,1.);}`,fragmentShader:`precision mediump float;void main(){}`,uniforms:{sc:{value:1}},side:T.DoubleSide,colorWrite:false});this.sc=new T.OrthographicCamera(-.42,.42,.42,-.42,.1,3);this.pose();}
 /** sole of the shoe as a few hundred points: the floor and the pedals are pushed by these, so nothing ever passes through */
 soles(){const g=this.P.shoe.geometry.attributes.position,sc=this.P.shoe.material.uniforms.sc.value;const m=new Map();for(let i=0;i<g.count;i++){const x=g.getX(i)*sc,y=g.getY(i)*sc,z=g.getZ(i)*sc;if(y>.052)continue;const k=Math.round(x/.006)+'_'+Math.round(z/.006);const o=m.get(k);if(!o||y<o[1])m.set(k,[x,y,z]);}this.sole=[...m.values()];}
 /** where the pad ends up when this shoe rests on it: rotation about the pivot in degrees, 0 = nobody touches it */
 push(shoe,k){const[w,h,py,pz,tilt,ex,top]={C:[.070,.066,-.262,.085,-38,-.10,.0086],B:[.074,.066,-.258,.083,-38,.035,.0086],T:[.052,.128,-.292,.073,-44,.128,.0086]}[k];const e=shoe.matrix.elements,PV=this.PV,ct=Math.cos(tilt*rad),st=Math.sin(tilt*rad);const Q=[];for(const v of this.sole){const x=e[0]*v[0]+e[4]*v[1]+e[8]*v[2]+e[12]-ex;if(Math.abs(x)>w/2+.004)continue;Q.push(e[1]*v[0]+e[5]*v[1]+e[9]*v[2]+e[13]-PV[1],e[2]*v[0]+e[6]*v[1]+e[10]*v[2]+e[14]-PV[2]);}
  const gap=f=>{const c=Math.cos(f*rad),s=Math.sin(f*rad);let mn=9;for(let i=0;i<Q.length;i+=2){const y=Q[i]*c+Q[i+1]*s-py,z=-Q[i]*s+Q[i+1]*c-pz;const uy=y*ct+z*st,uz=-y*st+z*ct;if(Math.abs(uy)<h/2+.004&&uz>-.05)mn=Math.min(mn,uz-top);}return mn;};if(gap(0)>=0)return 0;let a=0,b=30;for(let i=0;i<14;i++){const m=(a+b)/2;if(gap(m)>=0)b=m;else a=m;}return b;}
 /** heel on the mat: the height that puts the lowest point of the sole on the floor */
 heelY(shoe,lift){const e=shoe.matrix.elements;let mn=9;for(const v of this.sole)mn=Math.min(mn,e[1]*v[0]+e[5]*v[1]+e[9]*v[2]);e[13]=.0126-mn+lift;shoe.matrixWorld.copy(shoe.matrix);}
 /** put feet, pedals, lever and hand where the driver has them right now */
 pose(){const D=this.D,p=this.P,PV=this.PV,M=(q,x,y,z,rx=0,ry=0,rz=0,sx=1)=>{const e=this._e||(this._e=new T.Euler());e.set(rx*rad,ry*rad,rz*rad,'YXZ');q.matrix.makeRotationFromEuler(e);if(sx<0)q.matrix.scale(new T.Vector3(-1,1,1));q.matrix.setPosition(x,y,z);q.matrixWorld.copy(q.matrix);};if(!this.sole)this.soles();const C=Manga.FEET;
  M(p.well,0,0,0);
  // right foot: ball on the brake, rolls its outer edge onto the throttle for the blip, or lives on the throttle
  const f=D.rf,q=D.roll,arc=Math.sin(Math.PI*f);const rx=mix(C.b0-(C.b0-C.b1)*D.brk+C.br*q,C.t0-(C.t0-C.t1)*D.gas,f)+9*arc,ry=mix(C.by+C.ry*q,-3,f),rz=-C.rz*q*(1-f);M(p.shoe,mix(C.bx+C.rx*q,.126,f),0,mix(C.bz,C.tz,f)+.012*arc,rx,ry,rz);this.heelY(p.shoe,.010*arc);
  const v=this._v||(this._v=new T.Vector3());v.set(0,.088,-.052).applyMatrix4(p.shoe.matrix);M(p.leg,v.x,v.y,v.z,-3+5*mix(D.brk,D.gas,f),4+5*q,-3-5*q*(1-f));
  // left foot: dead pedal, then clutch
  const l=D.lf,al=Math.sin(Math.PI*l);M(p.shoeL,mix(-.236,C.cx,l),0,mix(-.020,C.cz,l)+.012*al,mix(50,C.c0-(C.c0-C.c1)*D.clu,l)+7*al,mix(6,3,l),0,-1);this.heelY(p.shoeL,.012*al+(l<.02?.012:0));v.set(0,.088,-.052).applyMatrix4(p.shoeL.matrix);M(p.legL,v.x,v.y,v.z,-3+6*D.clu*l,-5,3,-1);
  // the pedals go exactly as far as the shoes push them
  const fc=this.push(p.shoeL,'C'),fb=this.push(p.shoe,'B'),ft=this.push(p.shoe,'T');this.ped=[fc,fb,ft];M(p.pedC,-.10,PV[1],PV[2],fc);M(p.pedB,.035,PV[1],PV[2],fb);M(p.pedT,.128,PV[1],PV[2],ft);
  const la=D.a*13,lb=-D.b*10;M(p.console,0,0,0);M(p.boot,0,0,0,la*.62,0,lb*.62);M(p.lever,0,0,0,la,0,lb);v.set(0,this.KH,0).applyMatrix4(p.lever.matrix);M(p.hand,v.x,v.y,v.z,la*.45+D.a*3,D.b*5,lb*.5);}
 /** render one of the sets into the working buffer */
 /** a second, wide working buffer for full-page shots; made the first time a film asks for it */
 bigRT(){if(!this.rtB){const o={type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,stencilBuffer:false};this.rtB=new T.WebGLRenderTarget(1280,592,{...o,depthBuffer:true,samples:4});this.big=new T.WebGLRenderTarget(1280,592,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:false});}return this.rtB;}
 page(k={}){const r=this.r,u=this.ink.uniforms,b=this.bigRT();u.sceneInk.value=0;u.tS.value=b.texture;u.px.value.set(1/b.width,1/b.height);u.tile.value.set(b.width,b.height);u.uK.value.set(k.exp??1.15,k.dot??6,k.line??1.5,k.col??0);r.setRenderTarget(this.big);r.render(this.qs,this.qc);u.tile.value.set(704,512);}
 shoot(set,c,o={}){const r=this.r,S=this[set],cam=this.cam,RT=o.big?this.bigRT():this.rt;this.pose();cam.aspect=RT.width/RT.height;cam.fov=c.fov||34;cam.near=.02;cam.far=60;cam.position.set(...c.p);cam.up.set(0,1,0);cam.lookAt(...c.q);if(c.roll)cam.rotateZ(c.roll);cam.updateProjectionMatrix();cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const L=this.U.L.value.set(...(c.L||[.45,.75,.5])).normalize();const s=this.sc,t=set==='feet'?[0,.16,-.10]:[0,.18,.02];s.position.set(t[0]+L.x*1.5,t[1]+L.y*1.5,t[2]+L.z*1.5);s.up.set(0,1,0);s.lookAt(...t);s.updateMatrixWorld();s.matrixWorldInverse.copy(s.matrixWorld).invert();s.updateProjectionMatrix();this.U.uSM.value.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse);this.U.amb.value=c.amb??.42;this.U.key.value=c.key??1.5;
  const kids=S.children,om=kids.map(q=>q.material);r.setRenderTarget(this.sm);r.setClearColor(0,1);r.clear(true,true,false);for(const q of kids){this.dm.uniforms.sc.value=q.material.uniforms.sc.value;this.dm.uniformsNeedUpdate=true;}
  S.overrideMaterial=null;kids.forEach(q=>{const d=q.userData.d||(q.userData.d=(()=>{const m=this.dm.clone();m.uniforms.sc.value=q.material.uniforms.sc.value;return m;})());q.material=d;});r.render(S,s);kids.forEach((q,i)=>{q.material=om[i];});
  r.setRenderTarget(RT);r.setClearColor(0,1/300);r.clear(true,true,false);r.render(S,cam);}
 /** ink the working buffer into tile i (0..8) */
 tile(i,k={},src){const r=this.r,u=this.ink.uniforms;u.sceneInk.value=k.scene?1:0;if(k.flow)u.flow.value.copy(k.flow);else u.flow.value.set(0,0,0,0);if(k.arc)u.bend.value.copy(k.arc);else u.bend.value.set(0,0,0,0);u.tS.value=(src||this.rt).texture;const w=(src||this.rt).width,h=(src||this.rt).height;u.px.value.set(1/w,1/h);u.uK.value.set(k.exp??1.15,k.dot??5.2,k.line??1.25,k.col??0);this.atlas.viewport.set((i%3)*704,Math.floor(i/3)*512,704,512);this.atlas.scissor.copy(this.atlas.viewport);this.atlas.scissorTest=true;r.setRenderTarget(this.atlas);r.render(this.qs,this.qc);}
 rc(i,v){return v.set((i%3)*704/this.AW,Math.floor(i/3)*512/this.AH,704/this.AW,512/this.AH);}
 /** inked rev counter for one engine */
 face(max,red){const k=max+'_'+red;if(this.fk===k)return this.ft;this.fk=k;const c=this.fc||(this.fc=document.createElement('canvas'));c.width=c.height=640;const x=c.getContext('2d');x.fillStyle='#08080a';x.fillRect(0,0,640,640);x.translate(320,320);const an=r=>-(222-264*r/max)*rad;x.lineWidth=46;x.strokeStyle='#dc1a10';x.beginPath();x.arc(0,0,285,an(red),an(max));x.stroke();for(let r=0;r<=max;r+=200){const M=r%1000===0,h=r%500===0;x.save();x.rotate(an(r));x.fillStyle='#fff';x.beginPath();const w=M?9:h?5:2.6,l=M?56:h?36:24;x.moveTo(308,-w*.35);x.lineTo(308,w*.35);x.lineTo(308-l,w);x.lineTo(308-l,-w);x.fill();x.restore();}x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='800 74px Num,"Arial Narrow",sans-serif';for(let r=0;r<=max;r+=1000){const a=an(r);x.fillText(r/1000,Math.cos(a)*206,Math.sin(a)*206+4);}x.font='700 25px Num,sans-serif';x.fillText('×1000 r/min',0,150);if(!this.ft){this.ft=new T.CanvasTexture(c);this.ft.flipY=false;}this.ft.needsUpdate=true;return this.ft;}
 /** the spike from a panel to the part it shows */
 tailTo(p,w,h){const P=p.poly,[x,y]=p.tail,c=[(P[0]+P[2]+P[4]+P[6])/4,(P[1]+P[3]+P[5]+P[7])/4];const x0=Math.min(P[0],P[6]),x1=Math.max(P[2],P[4]),y0=Math.min(P[1],P[3]),y1=Math.max(P[5],P[7]);if(x>x0&&x<x1&&y>y0&&y<y1)return;const dx=x-c[0],dy=y-c[1],W=(x1-x0)/2,H=(y1-y0)/2;const b=H*.24;let A,B;if(Math.abs(dx)/W>Math.abs(dy)/H){const ex=dx>0?x1-W*.10:x0+W*.10,my=Math.max(y0+b*1.2,Math.min(y1-b*1.2,c[1]+dy*.35));A=[ex,my-b];B=[ex,my+b];}else{const ey=dy>0?y1-H*.10:y0+H*.10,mx=Math.max(x0+b*1.2,Math.min(x1-b*1.2,c[0]+dx*.35));A=[mx-b,ey];B=[mx+b,ey];}const a=this.tm.geometry.attributes.position;a.array.set([x,y,0,A[0],A[1],0,B[0],B[1],0]);a.needsUpdate=true;this.tm.material.uniforms.scr.value.set(w,h);this.r.render(this.ts,this.qc);}
 /** panels: [{tile,poly:[x,y ×4] px clockwise from top left,bg,alpha,flash,pan,zoom,inv,seed}] */
 draw(list,w,h,fr=4,gut=4){for(const p of list)if(p.tail)this.tailTo(p,w,h);const V=this.pm;for(let i=0;i<V.length;i++){const p=list[i],q=V[i];q.visible=!!p;if(!p)continue;const a=q.geometry.attributes.position.array,P=p.poly,u=q.material.uniforms;const cx=(P[0]+P[2]+P[4]+P[6])/4,cy=(P[1]+P[3]+P[5]+P[7])/4;const g=1+(gut+3)/Math.min(Math.abs(P[2]-P[0])+1,Math.abs(P[7]-P[1])+1)*2.4;
   // texture coordinates come from the panel's bounding box so the picture is not sheared
   const x0=Math.min(P[0],P[6]),x1=Math.max(P[2],P[4]),y0=Math.min(P[1],P[3]),y1=Math.max(P[5],P[7]);const uv=q.geometry.attributes.uv.array;const W=x1-x0,H=y1-y0,A=W/H,TA=p.aspect||(p.dial?A:p.wide?2.75:p.big?1280/592:704/512);for(let j=0;j<4;j++){const x=cx+(P[j*2]-cx)*g,y=cy+(P[j*2+1]-cy)*g;a[j*3]=x;a[j*3+1]=y;let s=(x-x0)/W-.5,t=.5-(y-y0)/H;if(A>TA)t*=TA/A;else s*=A/TA;uv[j*2]=s+.5;uv[j*2+1]=t+.5;}
   q.geometry.attributes.position.needsUpdate=true;q.geometry.attributes.uv.needsUpdate=true;u.scr.value.set(w,h);if(p.big){u.rc.value.set(0,0,1,1);u.tA.value=this.big.texture;}else{this.rc(p.tile,u.rc.value);u.tA.value=this.atlas.texture;}u.P0.value.set(P[0],P[1],P[2],P[3]);u.P1.value.set(P[4],P[5],P[6],P[7]);const b=p.bg||[1,.5,.5,0];u.bg.value.set(...b);u.st.value.set(p.alpha??1,p.flash||0,p.seed||0,TA);u.fr.value.set(p.fr??fr,p.gut??gut);u.sh.value.set(p.pan?p.pan[0]:0,p.pan?p.pan[1]:0,p.zoom||1,p.inv?1:0);u.dl.value.set(p.accent||0,p.blink||0,p.row||0,p.sweep||0);if(p.sweep)u.dl.value.y=p.age;if(p.dial){const d=p.dial,an=r=>(222-264*cl(r/d.max,0,1.02))*rad;u.bg.value.x=p.round?6:5;u.dl.value.set(an(d.rpm),d.tgt>300?an(d.tgt):-99,264*rad*.05*d.tgt/d.max,A);u.tD.value=this.face(d.max,d.red);}}
  this.r.render(this.ps,this.qc);}
}
