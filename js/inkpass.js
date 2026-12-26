// The drawing hand of the comic: takes the finished 3D picture (light in rgb, 1/distance in alpha, cars negative) and draws it again
// as a printed page would show it: contour lines, solid blacks, screentone, and a background that is nothing but strokes when it flies past.
import * as T from '../lib/three.module.min.js';
import {HEAD} from './glsl.js';
const QV=HEAD+`in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
/** first pass: how light each point looks to the eye, what is car, where the outlines run, how light the cars alone are. Mip levels give the soft versions of it */
const PREP=HEAD+`in vec2 vU;out vec4 o;uniform sampler2D tS;uniform vec2 px;uniform float expo,solid;/* solid: everything that is there at all counts as car: the pedals on their stage */
float lum(vec3 c){return dot(c,vec3(.30,.55,.15));}
void main(){vec4 s=texture(tS,vU);vec3 c=clamp(s.rgb*expo,0.,60.);float L=lum(c),v=pow(L/(L+.32),.60);
 float a=abs(s.a),car=s.a<0.||solid>.5&&a>.02?1.:0.;
 vec4 n=vec4(texture(tS,vU-vec2(px.x,0.)).a,texture(tS,vU+vec2(px.x,0.)).a,texture(tS,vU-vec2(0.,px.y)).a,texture(tS,vU+vec2(0.,px.y)).a),b=abs(n);
 // distance runs straight across every flat surface when written as 1/z, so whatever bends it is an edge
 float e=max(abs(b.x+b.y-2.*a),abs(b.z+b.w-2.*a))/max(max(a,max(max(b.x,b.y),max(b.z,b.w))),1e-4);
 vec4 m=solid>.5?.02-b:n;float rim=(car>.5?any(greaterThanEqual(m,vec4(0.))):any(lessThan(m,vec4(0.))))?1.:0.;
 o=vec4(v,car,max(rim,smoothstep(.02,.16,e)*(car>.5?.95:.85)),v*car);}`;
const PV=HEAD+`in vec3 position;in vec2 uv;uniform vec2 scr;out vec2 vU,vP;void main(){vU=uv;vP=position.xy;gl_Position=vec4(position.x/scr.x*2.-1.,1.-position.y/scr.y*2.,0.,1.);}`;
const PF=HEAD+`in vec2 vU,vP;out vec4 o;uniform sampler2D tA,tS;uniform vec2 pxA;uniform float pitch,mode,flash,seed,tm,expo;
uniform vec4 tone;/* gain, lift, black below, white above */uniform vec4 foc;/* x, y in the picture, strength, radius left free */uniform float streak;uniform float wet,calm,key;/* key: how far the page follows the light of the day: by day the middle grey is a bright one *//* calm: a view, not an action: big quiet shapes, the far mountains pale */uniform vec4 tint;/* second colour of a cover: rgb, how strong */uniform vec4 cut;/* accent, how much a car's own colour counts, car gain, line weight */
uniform mat4 iPV,pPV;uniform vec3 cam,camF;uniform vec2 box;/* panel size in page pixels */uniform vec4 fld;/* the way the world runs: x, y of the point it comes out of and 1, or of the way itself and 0; w: hairs round the point */
float h11(float p){p=fract(p*.1031);p*=p+33.33;return fract(p*(p+p));}
float h21(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vr(vec2 p,float N){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,N),b=mod(i.x+1.,N);return mix(mix(h21(vec2(a,i.y)),h21(vec2(b,i.y)),f.x),mix(h21(vec2(a,i.y+1.)),h21(vec2(b,i.y+1.)),f.x),f.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
/* how much ink a dot screen of coverage k lays on this point */
float dots(vec2 p,float k,float P){p=mat2(.7071,-.7071,.7071,.7071)*p/P;vec2 a=fract(p)-.5,b=fract(p+.5)-.5;float aa=.75/P;
 float r=sqrt(max(k,0.)/PI),q=sqrt(max(1.-k,0.)/PI);return k<.5?smoothstep(r+aa,r-aa,length(a)):1.-smoothstep(q+aa,q-aa,length(b));}
void main(){vec2 u=vU;vec4 A=texture(tA,u);float P=pitch;
 float s0=textureLod(tA,u,.55).r,s1=textureLod(tA,u,1.7+calm*.55).r,s2=textureLod(tA,u,2.7).r,m=textureLod(tA,u,5.6).r,mm=textureLod(tA,u,8.).r;
 float car=smoothstep(.35,.65,textureLod(tA,u,.4).g),nearCar=textureLod(tA,u,3.).g;
 // ---- where this point was a moment ago: the direction the world runs in ----
 float z=1./max(abs(texture(tS,u).a),1e-4);vec2 nd=u*2.-1.;vec4 q=iPV*vec4(nd,1.,1.);vec3 rd=q.xyz/q.w-cam;rd/=max(dot(rd,camF),1e-3);vec4 pp=pPV*vec4(cam+rd*z,1.);vec2 vel=(u-(pp.xy/pp.w*.5+.5))*streak*(1.-car);vel.y/=box.x/box.y;
 float sp=length(vel),run=smoothstep(.010,.06,sp);sp=min(sp,.16);
 // the whole panel has one vanishing point (or one direction): that is how a hand draws speed
 vec2 qa=vec2(u.x*box.x/box.y,1.-u.y),dc=fld.xy;float acr,alo;if(fld.z>.5){vec2 c=qa-fld.xy;float r=length(c)+1e-4;dc=c/r;acr=atan(c.y,c.x)/6.2831853*fld.w;alo=log(r)*2.6;}else{acr=dot(qa,vec2(-dc.y,dc.x))*fld.w/3.2;alo=dot(qa,dc)*2.2;}
 // ---- tone: how dark, against what lies around it ----
 float local_=mix(m,mm,.45),ref=mix(.46,clamp(mm,.30,.86),key),t=.5+(s1-local_)*tone.x*(1.+.10*calm)+(local_-ref)*.95+tone.y;t+=calm*(smoothstep(90.,900.,z)*.17-.10*(1.-smoothstep(20.,140.,z)));
 if(car>.02){/* a car is measured against itself, so a black one still shows its shape in the dark */vec4 c5=textureLod(tA,u,4.6),c7=textureLod(tA,u,6.6);float mc=mix(c5.a/max(c5.g,.04),c7.a/max(c7.g,.03),.5),tc=.5+(s0-mc)*cut.z+(mc-.40)*cut.y+tone.y*.6;t=mix(t,tc,car);}
 // the world flying past: its light smeared along the way it runs, broken into strokes that follow the same way
 if(run>.01&&car<.98){float b=0.,w=0.,n=0.;vec2 st=vec2(dc.x*box.y/box.x,-dc.y)*sp/8.;float j=h21(floor(vP*.5));
  for(int i=-4;i<=4;i++){vec2 uu=u+st*(float(i)+j-.5);vec4 B=textureLod(tA,uu,2.2);float k=1.-B.g;b+=B.r*k;w+=k;}
  b=w>0.?b/w:s1;
  // brush hairs: noise that is long along the way and thin across it
  n=vr(vec2(acr,alo*.8+seed),fld.w)*.60+vr(vec2(acr*.5+9.,alo*.5+seed*2.),fld.w*.5)*.40;
  float tb=.5+(b-local_)*tone.x*1.25+(local_-ref)*.95+tone.y;float ink=smoothstep(-.10,.10,(1.-tb)-(.22+.72*n));ink=mix(ink,1.,smoothstep(.10,-.02,tb));ink*=smoothstep(.97,.80,tb);
  t=mix(t,1.-ink,run*(1.-car));}
 // ---- lay it down ----
 float k=1.-t;float lv=floor(sat(k)*6.+.5)/6.;k=mix(k,lv,.62);k*=smoothstep(1.-tone.w,1.-tone.w+.14,k+.0001);
 float scr=dots(vP,sat(k)*.94,P);scr=mix(scr,1.,smoothstep(1.-tone.z-.05,1.-tone.z+.03,1.-t));
 // strokes are ink already, no dots on them
 float ink=mix(scr,1.-t,run*(1.-car));
 // ---- lines ----
 float d=s2-s0,ln=max(smoothstep(.045,.13,d)*mix(.55,1.,car),smoothstep(.30,.62,textureLod(tA,u,.0).b)*mix(.8,1.,car));ln*=mix(1.,(1.-run)*(1.-calm*.35*smoothstep(8.,60.,z)),1.-car);
 float rim=smoothstep(.10,.40,textureLod(tA,u,1.2).b*step(.06,abs(textureLod(tA,u,1.5).g-.5)<.47?1.:0.));ln=max(ln,rim);
 ln*=.80+.35*vn(vP/P*.21+seed);ink=max(ink,sat(ln*cut.w));
 // the sharp light on paint and glass stays paper, and so does a thin line of light round the car
 float hi=smoothstep(.13,.24,s0-s2)*car;ink*=1.-hi*.92;float halo=(1.-car)*smoothstep(.02,.24,nearCar)*(1.-smoothstep(.45,.62,nearCar));ink*=1.-halo*.75*(1.-rim);
 // ---- lines drawn towards one point ----
 if(foc.z>0.){vec2 c=(vU-foc.xy)*vec2(box.x/box.y,1.);float r=length(c),an=atan(c.y,c.x)/6.2831853,N=150.;for(int i=0;i<2;i++){float f=an*N+float(i)*37.3+seed*7.,id=floor(f),h=h11(id+seed*13.+floor(tm*12.)*3.*mode),r0=foc.w*(.72+.75*h),w=.10+.42*h11(id*1.7+5.)*smoothstep(0.,.55,r-r0);float l=smoothstep(w+.06,w-.02,abs(fract(f)-.5))*smoothstep(r0,r0+.05,r)*foc.z;ink=mix(ink,i==0?1.:0.,l*(1.-car*.94));N*=.63;}}
 ink=mix(ink,smoothstep(.30,.70,ink),.8);
 // rain falls in strokes that turn white over black and black over white; snow in flakes
 if(wet>.5&&wet<1.5)for(int i=0;i<2;i++){float fi=float(i),S=P*(2.1+fi*1.5),sl=.20+.05*fi;vec2 r=vec2(vP.x+vP.y*sl,vP.y)/S;float id=floor(r.x),h=h11(id+fi*71.+seed),y=r.y/(17.+9.*h)+h*31.+tm*(3.+h);float on=step(.80-.05*fi,h21(vec2(id,floor(y))+seed)),fy=fract(y),l=smoothstep(.10,.03,abs(fract(r.x)-.5)*(1.+2.*fy))*smoothstep(0.,.08,fy)*smoothstep(.62,.5,fy)*on;ink=mix(ink,ink>.5?.0:.85,l*.85);}
 else if(wet>1.5){for(int i=0;i<2;i++){float fi=float(i),S=P*(9.+fi*7.);vec2 r=(vP+vec2(tm*30.,-tm*70.)*(1.+fi))/S,id=floor(r);float h=h21(id+fi*37.+seed);vec2 c=fract(r)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.6;float l=smoothstep(.10+.10*h,.06+.08*h,length(c))*step(.55,h);ink=mix(ink,0.,l);}}
 float gr=vn(vP*.9)*.5+vn(vP*.31)*.5;vec3 paper=vec3(.985,.972,.940)-gr*.030;paper=mix(paper,tint.rgb-gr*.05,tint.a*smoothstep(26.,90.,z)*(1.-car));vec3 black=vec3(.050,.046,.058)+gr*.030;
 vec3 c=mix(paper,black,ink);vec3 hc=max(texture(tS,u).rgb,0.)*expo;float red=smoothstep(.55,.88,(hc.r-max(hc.g,hc.b))/max(hc.r,.02))*smoothstep(.45,1.6,hc.r)*cut.x*smoothstep(.05,.3,nearCar);c=mix(c,mix(vec3(.90,.10,.05),vec3(.62,.03,.03),ink*.6),smoothstep(.18,.55,red));
 c=mix(c,vec3(1.),flash);o=vec4(c,1.);}`;
/** a drawing that already is ink: the eyes. Dots stay dots, however large it is shown */
const CF=HEAD+`in vec2 vU;out vec4 o;uniform sampler2D t;uniform float flash;void main(){vec2 d=fwidth(vU*vec2(textureSize(t,0)));float v=dot(texture(t,vU).rgb,vec3(.33)),w=clamp(max(d.x,d.y)*.42,.12,.5);v=smoothstep(.5-w,.5+w,v);o=vec4(mix(mix(vec3(.050,.046,.058),vec3(.985,.972,.940),v),vec3(1.),flash),1.);}`;
/** what is car in a small trial picture */
const SV=HEAD+`in vec2 vU;out vec4 o;uniform sampler2D t;uniform vec2 px;void main(){float n=0.;for(int i=0;i<4;i++)n+=texture(t,vU+px*(vec2(i&1,i>>1)-.5)).a<0.?.25:0.;o=vec4(n,0.,0.,1.);}`;
const SF=HEAD+`in vec2 vU;out vec4 o;uniform sampler2D t;uniform vec2 off;void main(){vec2 u=vU+off;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)o=vec4(.965,.952,.920,1.);else o=vec4(texture(t,u).rgb,1.);}`;
const M=(v,f,u)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:v,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,side:T.DoubleSide});
export const STYLE={day:{key:.88,tone:[2.7,.05,.17,.80],cut:[1,1.0,2.5,1]},dusk:{key:.55,tone:[2.7,.06,.16,.78],cut:[1,1.0,2.6,1]},night:{key:.10,tone:[2.5,.02,.24,.74],cut:[1,.72,3.0,1]}};
export class InkPass{
 constructor(r){this.r=r;this.cam=new T.Camera();const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));this.fq=new T.Mesh(g);this.fq.frustumCulled=false;this.fs=new T.Scene();this.fs.add(this.fq);
  this.prep=M(QV,PREP,{tS:{value:null},px:{value:new T.Vector2()},expo:{value:1},solid:{value:0}});this.show=M(QV,SF,{t:{value:null},off:{value:new T.Vector2()}});
  const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(new Float32Array(18),3));b.setAttribute('uv',new T.BufferAttribute(new Float32Array(12),2));b.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);
  this.pen=M(PV,PF,{tA:{value:null},tS:{value:null},pxA:{value:new T.Vector2()},pitch:{value:5},mode:{value:0},wet:{value:0},calm:{value:0},key:{value:0},tint:{value:new T.Vector4()},expo:{value:1},flash:{value:0},seed:{value:0},tm:{value:0},tone:{value:new T.Vector4()},foc:{value:new T.Vector4()},streak:{value:0},cut:{value:new T.Vector4()},iPV:{value:new T.Matrix4()},pPV:{value:new T.Matrix4()},fld:{value:new T.Vector4()},cam:{value:new T.Vector3()},camF:{value:new T.Vector3()},box:{value:new T.Vector2()},scr:{value:new T.Vector2()}});
  this.pq=new T.Mesh(b,this.pen);this.pq.frustumCulled=false;this.ps=new T.Scene();this.ps.add(this.pq);this.copy=M(PV,CF,{t:{value:null},flash:{value:0},scr:{value:new T.Vector2()}});this.sv=M(QV,SV,{t:{value:null},px:{value:new T.Vector2()}});}
 size(sw,sh,w,h){if(this.a&&this.a.width===sw&&this.a.height===sh&&this.page.width===w&&this.page.height===h)return;this.drop();const o={minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,depthBuffer:false,stencilBuffer:false};this.a=new T.WebGLRenderTarget(sw,sh,o);this.page=new T.WebGLRenderTarget(w,h,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false});this.w=w;this.h=h;}
 drop(){this.a?.dispose();this.page?.dispose();this.a=this.page=null;}
 clear(c=[.965,.952,.920]){const r=this.r;r.setRenderTarget(this.page);r.setClearColor(new T.Color().setRGB(...c),1);r.clear(true,false,false);r.setRenderTarget(null);}
 /** read the picture that was just drawn */
 read(rt,expo,solid=0){const r=this.r,u=this.prep.uniforms;u.solid.value=solid;u.tS.value=rt.texture;u.px.value.set(1/rt.width,1/rt.height);u.expo.value=this.expo=expo;this.fq.material=this.prep;r.setRenderTarget(this.a);r.render(this.fs,this.cam);this.src=rt;}
 /** draw it into the polygon P (page pixels, 3 to 6 corners) of the page. o: post (matrices), style, foc, streak, flash, seed, time, uv: [x0,y0,x1,y1] part of the picture */
 draw(P,o){const r=this.r,g=this.pq.geometry,a=g.attributes.position.array,b=g.attributes.uv.array,u=this.pen.uniforms;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const[x,y]of o.fit||P){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}const uv=o.uv||[0,0,1,1];
  for(let i=0;i<6;i++){const[x,y]=P[Math.min(i,P.length-1)];a[i*3]=x;a[i*3+1]=y;a[i*3+2]=0;b[i*2]=uv[0]+(x-x0)/(x1-x0)*(uv[2]-uv[0]);b[i*2+1]=1-(uv[1]+(y-y0)/(y1-y0)*(uv[3]-uv[1]));}g.attributes.position.needsUpdate=g.attributes.uv.needsUpdate=true;
  const S=o.style||STYLE.day,U=o.U;u.tA.value=this.a.texture;u.tS.value=this.src.texture;u.pitch.value=o.pitch||Math.max(3.4,this.h*.0056);u.tone.value.set(...S.tone);u.cut.value.set(...S.cut);u.foc.value.set(...(o.foc||[0,0,0,0]));u.streak.value=o.streak||0;u.flash.value=o.flash||0;u.expo.value=this.expo;u.seed.value=o.seed||0;u.wet.value=o.wet||0;u.calm.value=o.calm||0;u.key.value=S.key||0;u.tint.value.set(...(o.tint||[0,0,0,0]));u.tm.value=o.time||0;u.mode.value=o.live?1:0;u.box.value.set(x1-x0,y1-y0);this.field(U,(x1-x0)/(y1-y0),o.z||8,u.fld.value,o.hair||1);u.scr.value.set(this.w,this.h);
  u.iPV.value.copy(U.iPV.value);u.pPV.value.copy(U.pPV.value);u.cam.value.copy(U.cam.value);u.camF.value.copy(U.camF.value);r.setRenderTarget(this.page);r.autoClear=false;r.render(this.ps,this.cam);}
 /** lay a finished drawing into the polygon. rc: x, y, width, height of the part that is shown, from the top left */
 pic(P,tex,rc,o={}){const g=this.pq.geometry,a=g.attributes.position.array,b=g.attributes.uv.array,u=this.copy.uniforms;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const[x,y]of P){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}for(let i=0;i<6;i++){const[x,y]=P[Math.min(i,P.length-1)];a[i*3]=x;a[i*3+1]=y;b[i*2]=rc[0]+(x-x0)/(x1-x0)*rc[2];b[i*2+1]=rc[1]+(y-y0)/(y1-y0)*rc[3];}g.attributes.position.needsUpdate=g.attributes.uv.needsUpdate=true;u.t.value=tex;u.flash.value=Math.max(0,o.flash||0);u.scr.value.set(this.w,this.h);this.pq.material=this.copy;this.r.setRenderTarget(this.page);this.r.autoClear=false;this.r.render(this.ps,this.cam);this.pq.material=this.pen;}
 sieve(){return this.sv;}
 sift(from,to){const u=this.sv.uniforms;u.t.value=from.texture;u.px.value.set(1/from.width,1/from.height);this.fq.material=this.sv;this.r.setRenderTarget(to);this.r.render(this.fs,this.cam);}
 /** how a sheet of the world z metres away runs across the panel: out of one point, or all one way */
 field(U,asp,z,out,hair){const P=this._p||(this._p=new T.Vector4()),Q=this._q||(this._q=new T.Vector3()),C=U.cam.value,F=U.camF.value;let sx=0,sy=0,kn=0,kd=0;const L=[[.5,.5],[.1,.1],[.9,.1],[.1,.9],[.9,.9],[.5,.1],[.5,.9]],V=[];
  for(const[x,y]of L){P.set(x*2-1,y*2-1,1,1).applyMatrix4(U.iPV.value);Q.set(P.x/P.w-C.x,P.y/P.w-C.y,P.z/P.w-C.z);const k=z/Math.max(.001,Q.dot(F));P.set(C.x+Q.x*k,C.y+Q.y*k,C.z+Q.z*k,1).applyMatrix4(U.pPV.value);const vx=(x-(P.x/P.w*.5+.5))*asp,vy=-(y-(P.y/P.w*.5+.5));V.push([(x-.5)*asp,.5-y,vx,vy]);sx+=vx;sy+=vy;}
  sx/=V.length;sy/=V.length;for(const[x,y,a,b]of V){kn+=(a-sx)*x+(b-sy)*y;kd+=x*x+y*y;}const k=kn/kd,m=Math.hypot(sx,sy);
  if(Math.abs(k)*3.2>m+1e-7){const cx=-sx/k,cy=-sy/k,r=Math.hypot(cx,cy);out.set(cx+.5*asp,cy+.5,1,Math.round(230*hair*Math.max(1,r*.9)));}else{const n=m||1;out.set(m?sx/n:1,sy/n,0,Math.round(230*hair));}return out;}
 /** the page, on the screen; dx: how far it is pushed aside */
 blit(dx=0){const r=this.r,u=this.show.uniforms;u.t.value=this.page.texture;u.off.value.set(dx,0);this.fq.material=this.show;r.setRenderTarget(null);r.render(this.fs,this.cam);}
}
