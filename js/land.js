// Open land: the high grass ridges, the sea cliffs, the badlands. Near and far ground read the same pictures of the terrain, so a slope keeps its shape at any distance
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';import {buildSea} from './sea.js';import {buildPonds} from './pond.js';
const FAR='gl_Position.z=min(gl_Position.z,gl_Position.w*.999995);';
/** what the ground is made of. uNd: normal x, z and hollows; uGm: three covers whose meaning belongs to the road; layers 13-15 of the texture stack belong to the road as well */
const COM=`
uniform sampler2D uNd,uGm;uniform vec4 uNr;
vec3 ndN(vec2 q,out float cv,out float in_){vec4 t=texture(uNd,q);cv=t.b;vec2 e=min(q,1.-q);in_=smoothstep(0.,.012,min(e.x,e.y));vec2 m=t.xy*2.-1.;return vec3(m.x,sqrt(max(1.-dot(m,m),.02)),m.y);}
// a picture laid on a steep face from the side
vec3 onWall(sampler2DArray s,vec3 P,vec3 b,float sc,float l){vec2 u=b.x>b.z?vec2(P.z,-P.y):vec2(P.x,-P.y);return texture(s,vec3(u/sc,l)).rgb;}
vec3 wallN(vec3 n,vec3 b,vec3 t,float k){vec3 tx=b.x>b.z?vec3(0,0,1):vec3(1,0,0);return normalize(n+(tx*(t.x*2.-1.)+vec3(0,1,0)*(t.y*2.-1.))*k);}
`;
const SNOW=`
#define ROCKC vec3(2.15,2.05,1.96)
void snowOn(inout vec3 a,inout float ro,vec3 N,vec3 n,vec3 P,float cv,float open){float h_=hailed(P.xz)*open;if(h_>.01){float b=vns(P.xz*3.1)*.45+vns(P.xz*11.)*.55;b=mix(smoothstep(.40,.62,b+.16*(n.y-.7)-.10*(1.-h_)),.30+.55*vns(P.xz*.55),smoothstep(12.,48.,vZ));a=mix(a,vec3(.60,.655,.71)*(.82+.30*vns(P.xz*37.)),b*h_*.88);ro=mix(ro,.55,b*h_);}if(uSnow<.01)return;float q=vns(P.xz*.9)*.5+vns(P.xz*.17+4.)*.5;float k=smoothstep(.50,.78,n.y+(cv-.5)*-.55+(q-.5)*.5+(uSnow-.6)*.5)*open;vec3 s=texture(uA,vec3(P.xz/5.,15.)).rgb*1.9;a=mix(a,mix(vec3(.62,.66,.74),vec3(.84,.86,.90),n.y)*clamp(s,.75,1.1),k);ro=mix(ro,.72,k);}`;
export const LAND={
 // 合歡山: a carpet of dwarf bamboo, black slate, fir woods
 hh:SNOW+COM+`
vec3 ground(vec3 P,vec3 n,float open,inout vec3 N,out float ro){vec2 p=P.xz,q=(p-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_);n=normalize(mix(n,m,in_*max(open,0.)*.92));vec3 gm=texture(uGm,q).rgb;
 float n1=vns(p*.07),n2=vns(p*.31+7.),n3=vns(p*1.7),n4=vns(p*.021+3.),z=vZ;
 float rk=sat(gm.r*1.15+(n2-.5)*.5-.06)*step(.02,gm.r)+smoothstep(.58,.44,n.y+(n2-.5)*.2);rk=sat(rk);float gold=sat(gm.b+(n1-.5)*.7+(n4-.5)*.6);
 // the carpet of dwarf bamboo. The same picture at four sizes: leaves, clumps, patches, slopes - so it never turns into plain colour
 vec2 r1=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8),r2=vec2(p.x*.28-p.y*.96,p.x*.96+p.y*.28);
 vec2 dx_=dFdx(p),dy_=dFdy(p);float L_=.25*log2(max(dot(dx_,dx_)*dot(dy_,dy_),1e-12))+9.;/* the broad patches are only light and shade: one plain lookup at the right size does for them */
 vec3 g=texture(uA,vec3(p/1.55,13.)).rgb,g2=texture(uA,vec3(r1/4.7,13.)).rgb;float g3=textureLod(uA,vec3(r2/17.,13.),max(L_-3.0,0.)).g,g4=textureLod(uA,vec3(r1/71.,13.),max(L_-5.0,0.)).g,g5=textureLod(uA,vec3(r2/290.,13.),max(L_-7.0,0.)).g;vec3 qn=texture(uN,vec3(p/1.55,13.)).rgb,q3=textureLod(uN,vec3(r2/17.,13.),max(L_-4.0,0.)).rgb;
 float far=smoothstep(22.,120.,z),vf=smoothstep(200.,1100.,z);float lum=mix(g.g,g2.g,.45)*8.2;lum*=mix(1.,pow(g3*8.2,1.25),.62)*mix(1.,pow(g4*8.2,1.2),.35+.35*far)*mix(1.,pow(g5*8.2,1.2),.30+.45*vf);
 gold=sat(gold+(g4*8.2-1.)*.55+(g5*8.2-1.)*.35);
 vec3 gr=mix(vec3(.036,.062,.012),vec3(.072,.092,.017),n1),au=mix(vec3(.125,.100,.030),vec3(.185,.145,.052),n2);vec3 a=mix(gr,au,smoothstep(.36,.95,gold))*(.30+.78*lum);
 a*=.62+.62*cv;a=mix(a,vec3(.018,.028,.010)*(.7+.6*n3),smoothstep(.42,.14,cv)*.55);
 vec2 w=qn.xy*2.-1.,w3=(q3.xy*2.-1.)*vec2(1.);ro=.93;N=normalize(n+vec3(w.x,0.,-w.y)*mix(.95,.30,far)+vec3(w3.x,0.,-w3.y)*.55*far+vec3(vns(p*.5)-vns(p*.5+vec2(1.3,0.)),0.,vns(p*.5)-vns(p*.5+vec2(0.,1.3)))*.55);
 if(rk>.01){vec3 b=abs(n);vec3 r=onWall(uA,P,b,7.5,14.),r2_=onWall(uA,P,b,31.,14.),r3=onWall(uA,P,b,130.,14.),t=onWall(uN,P,b,7.5,14.),t2=onWall(uN,P,b,31.,14.);r=mix(r,r2_,mix(.45,.8,far));r*=mix(1.,r3.g*16.,.5);r*=mix(vec3(1.35,1.33,1.32),vec3(1.95,1.82,1.62),n1);float led=smoothstep(.50,.74,n.y+(n3-.5)*.25+(g3*8.2-1.)*.25)*(1.-smoothstep(.70,1.,gm.r));r=mix(r,a,led*.85);
  // loose stones where the rock lies flatter, dark wet lines down the face
  vec3 sc=texture(uA,vec3(p/2.3,4.)).rgb*vec3(.62,.62,.66);r=mix(r,sc,smoothstep(.72,.86,n.y)*.7);r*=1.-.35*smoothstep(.55,.85,vns(vec2(dot(p,vec2(.8,.6))*.22,P.y*.02)));a=mix(a,r*(.50+.72*cv),rk);N=normalize(mix(N,normalize(wallN(n,b,t,mix(1.05,.35,far))+(wallN(n,b,t2,1.)-n)*far*.9),rk));ro=mix(ro,.80,rk);}
 snowOn(a,ro,N,n,P,cv,1.);return a;}
// firs beyond the last billboard: a dark pelt with pointed tops
void woods(inout vec3 a,inout vec3 N,vec3 n,vec3 P,float cv,float f){if(f<.02)return;vec2 q=P.xz;float a1=vns(q/7.),a2=vns(q/23.+5.),a4=vns(q/3.3);vec3 c=mix(vec3(.016,.030,.016),vec3(.040,.060,.026),a1*.6+a2*.4)*(.55+.75*a4*a1+.3*a4);if(uSnow>.01)c=mix(c,vec3(.55,.58,.64),uSnow*.55*smoothstep(.45,.8,a1));vec3 b=vec3(vns((q-vec2(1.,0.))/5.)-vns((q+vec2(1.,0.))/5.),0.,vns((q-vec2(0.,1.))/5.)-vns((q+vec2(0.,1.))/5.));a=mix(a,c,f);N=normalize(mix(N,normalize(n+b*2.2),f));}
`,
 // 舊蘇花: walls of banded marble, scrub on every ledge, pebbles and fresh debris
 sh:`
#define ROCKC mTint(vW)
#define WATER
void snowOn(inout vec3 a,inout float ro,vec3 N,vec3 n,vec3 P,float cv,float open){}
`+COM+`
vec3 mTint(vec3 P){vec2 p=P.xz;float w=vns(vec2(dot(p,vec2(.7,.7))*.018,P.y*.02)+5.);float bd=P.y*.16+dot(p,vec2(.036,.021))+w*3.4;float k=vns(vec2(bd*1.7,3.)),k2=vns(vec2(bd*5.3,9.)),n=vns(p*.11);vec3 c=mix(vec3(.62,.63,.66),vec3(1.08,1.06,1.00),smoothstep(.30,.72,k*.7+n*.3));c=mix(c,vec3(.40,.42,.45),smoothstep(.58,.80,k2)*.7);c=mix(c,vec3(.92,.70,.44),smoothstep(.66,.86,n*.6+k2*.4)*.45);return c*(1.-.45*smoothstep(.52,.80,vns(vec2(dot(p,vec2(.8,-.6))*.55,P.y*.05))));}
vec3 marble(vec3 P,vec3 b,vec3 r,float n1,float n2,float far){ // white and grey beds, folded, with ochre seams
 vec2 p=P.xz;float w=vns(vec2(dot(p,vec2(.7,.7))*.018,P.y*.02)+5.);float bd=P.y*.105+dot(p,vec2(.036,.021))+w*3.4+vns(P.xy*.05)*.9;float k=vns(vec2(bd*1.7,3.)),k2=vns(vec2(bd*5.3,9.)),k3=vns(vec2(bd*17.,1.));
 vec3 c=mix(vec3(1.02,1.03,1.05),vec3(1.70,1.66,1.56),smoothstep(.34,.70,k));c=mix(c,vec3(.50,.52,.55),smoothstep(.60,.78,k2)*.75);c=mix(c,vec3(1.30,.98,.60),smoothstep(.70,.86,k3*.55+n1*.5)*.60);
 float st=vns(vec2(dot(p,vec2(.8,-.6))*.34,P.y*.030))*.6+vns(vec2(dot(p,vec2(.8,-.6))*1.3,P.y*.06))*.4;c*=1.-.48*smoothstep(.55,.82,st);return r*c;}
vec3 ground(vec3 P,vec3 n,float open,inout vec3 N,out float ro){vec2 p=P.xz,q=(p-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_);n=normalize(mix(n,m,in_*max(open,0.)*.92));vec3 gm=texture(uGm,q).rgb;
 float n1=vns(p*.07),n2=vns(p*.31+7.),n3=vns(p*1.7),n4=vns(p*.021+3.),z=vZ,far=smoothstep(22.,130.,z),vf=smoothstep(200.,1100.,z);
 float rk=sat(gm.r*1.35+(n2-.5)*.55*(1.-.5*vf)-.16);rk=max(rk,smoothstep(.52,.36,n.y+(n2-.5)*.24));float pl=sat(gm.b*1.3+(n1-.5)*.35-.12);
 // scrub: one picture at four sizes, bushes as bumps
 vec2 r1=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8),r2=vec2(p.x*.28-p.y*.96,p.x*.96+p.y*.28);
 vec3 g=texture(uA,vec3(p/1.9,15.)).rgb,g2=texture(uA,vec3(r1/6.3,15.)).rgb;float g3=texture(uA,vec3(r2/23.,15.)).g*8.2,g4=texture(uA,vec3(r1/91.,15.)).g*8.2;vec3 qn=texture(uN,vec3(p/1.9,15.)).rgb;
 float bu=vns(p*.42)*.55+vns(p*.95+3.)*.45;float lum=mix(g.g,g2.g,.5)*8.2*mix(1.,pow(g3,1.2),.6)*mix(1.,pow(g4,1.15),.3+.4*far);
 vec3 a=mix(vec3(.017,.040,.012),vec3(.046,.078,.017),n1*.6+n4*.4)*(.26+.74*lum)*(.55+.9*bu);a=mix(a,vec3(.150,.140,.062)*(.4+.6*lum),smoothstep(.62,.84,n4*.6+n2*.4)*.45);a*=.58+.66*cv;
 vec2 w=qn.xy*2.-1.;ro=.93;vec2 e=vec2(1.4,0.);N=normalize(n+vec3(w.x,0.,-w.y)*mix(.9,.25,far)+vec3(vns(p*.42)-vns(p*.42+e.xy*.42),0.,vns(p*.42)-vns(p*.42+e.yx*.42))*1.5);
 if(rk>.01){vec3 b=abs(n);vec3 r=onWall(uA,P,b,8.5,14.),r2_=onWall(uA,P,b,34.,14.);float r3=onWall(uA,P,b,140.,14.).g*3.7;vec3 t=onWall(uN,P,b,8.5,14.),t2=onWall(uN,P,b,34.,14.);r=mix(r,r2_,mix(.42,.78,far));r=mix(vec3(r.g),r,.6)*mix(1.,r3,.45);r=marble(P,b,r,n1,n2,far)*.92;
  // green on every ledge and in the cracks
  float led=smoothstep(.44,.70,n.y+(n3-.5)*.22+(g3-1.)*.22+(n4-.5)*.25)*(1.-smoothstep(.80,1.,gm.r)*.6);led=max(led,smoothstep(.62,.80,vns(vec2(dot(p,vec2(.6,.8))*.12,P.y*.10)+2.)*.6+n2*.4)*.75*smoothstep(8.,24.,P.y));r=mix(r,a*1.15,led*.92);
  // washed by the waves: dark and wet, a pale line above it
  float wet=smoothstep(5.2,.6,P.y+(n2-.5)*3.6);r*=mix(1.,.34,wet);r=mix(r,vec3(.020,.026,.012),smoothstep(2.6,.8,P.y+(n3-.5)*1.4)*.55);
  a=mix(a,r*(.52+.70*cv),rk);N=normalize(mix(N,normalize(wallN(n,b,t,mix(1.15,.45,far))+(wallN(n,b,t2,1.1)-n)*far*.9),rk));ro=mix(ro,mix(.78,.42,wet),rk);}
 if(pl>.01){vec3 s1=texture(uA,vec3(p/1.7,13.)).rgb,s2=texture(uA,vec3(r1/7.5,13.)).rgb;vec3 s=mix(s1,s2,mix(.35,.8,far))*mix(vec3(1.30,1.28,1.22),vec3(1.95,1.92,1.84),n1*.6+n2*.4);s*=.72+.4*n4;vec3 tn=texture(uN,vec3(p/1.7,13.)).rgb;vec2 w2=tn.xy*2.-1.;
  float low=smoothstep(7.5,4.5,P.y),wt=smoothstep(1.9,.35,P.y+(n2-.5)*.9)*low;s*=mix(1.,.42,wt);s=mix(s,s*vec3(.95,.92,.85),(1.-low)*.6);a=mix(a,s,pl);N=normalize(mix(N,normalize(n+vec3(w2.x,0.,-w2.y)*mix(1.1,.3,far)),pl));ro=mix(ro,mix(.86,.36,wt),pl);}
 return a;}
// beyond the last billboard: rounded broadleaf crowns pressed close together
void woods(inout vec3 a,inout vec3 N,vec3 n,vec3 P,float cv,float f){if(f<.02)return;vec2 q=P.xz;float a1=vns(q/6.5),a2=vns(q/21.+5.),a4=vns(q/3.1),a3=vns(q/90.);vec3 c=mix(vec3(.018,.040,.015),vec3(.062,.092,.024),a1*.5+a2*.3+a3*.2)*(.50+.80*a4*a1+.35*a4)*(.7+.5*cv);vec3 b=vec3(vns((q-vec2(1.,0.))/4.6)-vns((q+vec2(1.,0.))/4.6),0.,vns((q-vec2(0.,1.))/4.6)-vns((q+vec2(0.,1.))/4.6));a=mix(a,c,f);N=normalize(mix(N,normalize(n+b*2.4),f));}
`,
 // 月世界: bare grey mudstone. Every shower cuts it afresh, hardly anything can take root
 mn:`
#define ROCKC vec3(1.)
#define FLOOD
void snowOn(inout vec3 a,inout float ro,vec3 N,vec3 n,vec3 P,float cv,float open){}
uniform vec4 uFp[4];uniform vec3 uFc[4];
// coloured lamps on the cliffs behind the pond
vec3 flood(vec3 P,vec3 N){vec3 c=vec3(0.);if(uNight<.6)return c;for(int i=0;i<4;i++){vec3 L=uFp[i].xyz-P;float d2=dot(L,L),r=uFp[i].w;if(d2>r*r*2.)continue;float d=sqrt(d2);c+=uFc[i]*sat(dot(N,L/d)*.75+.25)*smoothstep(r*1.4,r*.35,d)*(420./(d2+420.)+.12);}return c*1.9;}
`+COM+`
// rills washed into a bare slope. The picture always hangs down the slope: eight faces of the compass, two neighbours mixed
void rill(vec3 P,vec3 n,vec3 X,vec3 Y,float sc,float s,out float al,out vec3 dn){float a=atan(n.z,n.x)*1.2732395,k=floor(a),f=smoothstep(.38,.62,a-k),h=s<0.?.66:-1.25;al=0.;dn=vec3(0.);
 for(int i=0;i<2;i++){float w=i==0?1.-f:f;if(w<.01)continue;float j=k+float(i),e=j*.78539816;vec2 t=vec2(-sin(e),cos(e));vec3 u=vec3(vec2(dot(P.xz,t),P.y*h)/sc+mod(j,8.)*vec2(.37,.13),14.);vec2 gx=vec2(dot(X.xz,t),X.y*h)/sc,gy=vec2(dot(Y.xz,t),Y.y*h)/sc;al+=textureGrad(uA,u,gx,gy).g*2.78*w;vec2 q=textureGrad(uN,u,gx,gy).xy*2.-1.;q.x*=s;dn+=vec3(t.x*q.x,q.y,t.y*q.x)*w;}
 if(s<0.)al=max(2.-al,.05);}
vec3 ground(vec3 P,vec3 n,float open,inout vec3 N,out float ro){vec3 X=dFdx(P),Y=dFdy(P);vec2 p=P.xz,q=(p-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_);n=normalize(mix(n,m,in_*max(open,0.)*.92));vec3 gm=texture(uGm,q).rgb;
 float n1=vns(p*.07),n2=vns(p*.31+7.),n3=vns(p*1.7),n4=vns(p*.021+3.),z=vZ,far=smoothstep(26.,170.,z),vf=smoothstep(200.,1100.,z);vec2 r1=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8),r2=vec2(p.x*.28-p.y*.96,p.x*.96+p.y*.28);
 float L1=1.,L2=1.,L3;vec3 d1=vec3(0.),d2=vec3(0.),d3;if(z<260.)rill(P,n,X,Y,4.6,-1.,L1,d1);if(z<2600.)rill(P,n,X,Y,27.,1.,L2,d2);rill(P,n,X,Y,131.,1.,L3,d3);float cut=1.-.72*(1.-open);L2=mix(1.,L2,cut);d2*=cut;
 // the bare slope: thin beds, nearly level; crests dry and pale, hollows damp
 float bd=P.y*.15+dot(p,vec2(.010,.016))+vns(p*.011)*6.,k=vns(vec2(bd,1.5)),k2=vns(vec2(bd*4.1,7.));vec3 a=mix(vec3(.148,.144,.133),vec3(.212,.204,.186),sat(n1*.5+n4*.6));a=mix(a,vec3(.112,.118,.124),smoothstep(.50,.76,k)*.65);a*=1.-.20*smoothstep(.60,.80,k2);
 a*=.12+.90*pow(mix(L1,1.,far)*mix(1.,L2,.70)*mix(1.,L3,.30+.45*vf),1.35);a*=mix(.46,1.20,smoothstep(.12,.82,cv));float sa=smoothstep(.66,.96,cv*.72+n2*.22+(L1-1.)*.35*(1.-far));a=mix(a,vec3(.330,.320,.297),sa*.34);
 N=normalize(n+d1*1.05*(1.-far)+d2*mix(.75,1.15,far)*(1.-.5*vf)+d3*.9*vf);ro=.93;
 // what the rain carried down lies flat and dries to scales
 float fl=smoothstep(.86,.955,n.y+(n3-.5)*.05);if(fl>.01){vec3 dm=texture(uA,vec3(p/2.3,13.)).rgb*3.3,tn=texture(uN,vec3(p/2.3,13.)).rgb;float dg=texture(uA,vec3(r1/9.7,13.)).g*3.3;vec3 b=mix(vec3(.140,.136,.126),vec3(.192,.186,.172),n1*.6+n2*.3)*mix(dm,vec3(1.),far*.8)*mix(.75,1.12,dg*.5+n2*.3)*(.72+.36*cv);a=mix(a,b,fl);vec2 w=tn.xy*2.-1.;N=normalize(mix(N,normalize(n+vec3(w.x,0.,-w.y)*mix(.9,.1,far)),fl));}
 // dry grass and low scrub on whatever is not too steep
 float gr=sat(gm.b*1.25+(n2-.5)*.7*(1.-.6*vf)+(n1-.5)*.4-.18)*smoothstep(.70,.86,n.y+(n3-.5)*.14);gr=max(gr,smoothstep(.10,.45,gm.g)*smoothstep(.50,.70,n.y));
 if(gr>.01){vec3 g=texture(uA,vec3(p/1.7,15.)).rgb;float g2=texture(uA,vec3(r1/6.1,15.)).g*8.2,g3=texture(uA,vec3(r2/23.,15.)).g*8.2;vec3 qn=texture(uN,vec3(p/1.7,15.)).rgb;float lum=mix(g.g*8.2,g2,.5+.3*far)*mix(1.,pow(g3,1.15),.55);float dry=smoothstep(.30,.72,n4*.45+n2*.35+n1*.25);
  vec3 c=mix(vec3(.040,.056,.017),vec3(.128,.112,.054),dry)*(.30+.72*lum)*(.62+.55*cv);float ho=smoothstep(.30,.62,lum*.5+gr*.75-.35*(1.-gr));a=mix(a,c,ho*smoothstep(.02,.35,gr));vec2 w=qn.xy*2.-1.;N=normalize(mix(N,normalize(n+vec3(w.x,0.,-w.y)*mix(.95,.25,far)+vec3(vns(p*.5)-vns(p*.5+vec2(.7,0.)),0.,vns(p*.5)-vns(p*.5+vec2(0.,.7)))*.8),ho*gr));}
#ifdef PLAINW
 // far to the west the land is flat: fields, orchards, fish ponds
 float pl=smoothstep(58.,30.,P.y)*smoothstep(-4300.,-5200.,P.x)*smoothstep(.97,.995,n.y);if(pl>.01){vec2 c=vec2(p.x*.96+p.y*.28,p.y*.96-p.x*.28)/vec2(210.,120.),i=floor(c),f=fract(c);float h=h21(i),h2=h21(i+31.);vec3 b=h<.34?vec3(.050,.088,.020):h<.60?vec3(.036,.058,.018):h<.76?vec3(.110,.100,.050):h<.88?vec3(.075,.100,.034):vec3(.060,.080,.080);b*=.8+.4*h2;vec2 e=min(f,1.-f)*vec2(210.,120.);float w=fwidth(c.x)*210.+fwidth(c.y)*120.;b=mix(vec3(.056,.072,.030),b,smoothstep(3.,9.+w,min(e.x,e.y)));b=mix(b,vec3(.20,.19,.175),smoothstep(.62,.74,vns(p/520.+9.)*.7+vns(p/140.)*.3)*.7);a=mix(a,b,pl);N=normalize(mix(N,vec3(0.,1.,0.),pl));}
#endif
 return a;}
// bamboo beyond the last billboard: feathery heads, yellow-green, close together
void woods(inout vec3 a,inout vec3 N,vec3 n,vec3 P,float cv,float f){if(f<.02)return;vec2 q=P.xz;float a1=vns(q/7.5),a2=vns(q/19.+5.),a4=vns(q/2.7),a3=vns(q/80.);vec3 c=mix(vec3(.026,.044,.014),vec3(.090,.112,.030),a1*.55+a2*.25+a3*.2)*(.45+.75*a4*a1+.45*a4)*(.7+.5*cv);vec3 b=vec3(vns((q-vec2(1.,0.))/5.)-vns((q+vec2(1.,0.))/5.),0.,vns((q-vec2(0.,1.))/5.)-vns((q+vec2(0.,1.))/5.));a=mix(a,c,f);N=normalize(mix(N,normalize(n+b*2.6),f));}
`,
 // 阿里山公路: needles and moss under old cedars, ferns, rows of tea along the contour
 al:`
#define ROCKC vec3(1.05,1.08,1.0)
#define DAMP
void snowOn(inout vec3 a,inout float ro,vec3 N,vec3 n,vec3 P,float cv,float open){}
`+COM+`
vec3 ground(vec3 P,vec3 n,float open,inout vec3 N,out float ro){vec2 p=P.xz,q=(p-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_);n=normalize(mix(n,m,in_*max(open,0.)*.92));vec3 gm=texture(uGm,q).rgb;
 float n1=vns(p*.07),n2=vns(p*.31+7.),n3=vns(p*1.7),n4=vns(p*.021+3.),z=vZ,far=smoothstep(22.,130.,z),vf=smoothstep(200.,1100.,z);
 float rk=sat(gm.r*1.2+(n2-.5)*.55*step(.02,gm.r)-.10);rk=max(rk,smoothstep(.50,.36,n.y+(n2-.5)*.2));float wood=smoothstep(.22,.62,gm.g+(n2-.5)*.34);
 vec2 r1=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8),r2=vec2(p.x*.28-p.y*.96,p.x*.96+p.y*.28);
 // open ground: rough grass
 vec3 g=texture(uA,vec3(p/1.7,15.)).rgb,g2=texture(uA,vec3(r1/6.1,15.)).rgb;float g3=texture(uA,vec3(r2/23.,15.)).g*8.2;vec3 qn=texture(uN,vec3(p/1.7,15.)).rgb;float lum=mix(g.g,g2.g,.45)*8.2*mix(1.,pow(g3,1.2),.6);
 vec3 a=mix(vec3(.030,.058,.013),vec3(.074,.094,.022),n1*.6+n4*.4)*(.28+.76*lum);a=mix(a,vec3(.135,.118,.052)*(.4+.6*lum),smoothstep(.60,.86,n4*.5+n2*.5)*.40);vec2 w=qn.xy*2.-1.;
 // under the trees: rust-brown needles and twigs, cushions of moss, a green film of ferns
 if(wood>.01){vec3 l1=texture(uA,vec3(p/2.3,12.)).rgb,l2=texture(uA,vec3(r1/5.9,12.)).rgb,ms=texture(uA,vec3(r1/3.1,2.)).rgb;vec3 ln=texture(uN,vec3(p/2.3,12.)).rgb;float mk=smoothstep(.40,.66,n1*.5+n2*.5+(n3-.5)*.22+(1.-cv)*.10);
  vec3 f=mix(l1,l2,.42)*mix(vec3(1.02,.82,.66),vec3(.80,.74,.62),n2);f=mix(f,ms*mix(vec3(.62,.92,.40),vec3(.95,1.12,.44),n3)*1.05,mk*.88);float fe=smoothstep(.46,.74,vns(p*.62+4.)*.6+n1*.45);f=mix(f,mix(vec3(.022,.046,.012),vec3(.060,.098,.022),n3)*(.45+.85*vns(p*5.)),fe*.62);
  a=mix(a,f*(.62+.50*n4+.2*n1),wood);w=mix(w,ln.xy*2.-1.,wood*(1.-.4*mk));}
 a*=.62+.60*cv;ro=.94;N=normalize(n+vec3(w.x,0.,-w.y)*mix(.95,.25,far)+vec3(vns(p*.5)-vns(p*.5+vec2(1.3,0.)),0.,vns(p*.5)-vns(p*.5+vec2(0.,1.3)))*.7);
 // tea: one row for every 34 cm of height, so the rows run along the slope as they are planted
 float te=smoothstep(.38,.62,gm.b);if(te>.01){float sl=clamp(length(n.xz)/max(n.y,.2),.07,.9),t=P.y/.34,aa=fwidth(t),f=abs(fract(t)-.5),half_=min(.60*sl/.34,.46);float b=mix(smoothstep(half_+aa*.5+.02,half_-aa*.5-.02,f),clamp(half_*2.,0.,1.),smoothstep(.35,.9,aa));
  vec3 lf=mix(texture(uA,vec3(p/1.6,13.)).rgb,texture(uA,vec3(r1/5.3,13.)).rgb,.35+.4*far);lf=lf*mix(vec3(.62,.80,.40),vec3(1.05,1.02,.52),n4*.6+n1*.4)*1.05;vec3 so=mix(vec3(.105,.062,.036),vec3(.062,.050,.026),n2)*(.55+.7*n3);
  float rd=clamp((fract(t)-.5)/max(half_,.05),-1.,1.);vec3 up=vec3(n.x,0.,n.z)/max(length(n.xz),.02);a=mix(a,mix(so*.62,lf*(.55+.55*(1.-rd*rd)),b),te);N=normalize(mix(N,normalize(n+up*-rd*.85*b*(1.-smoothstep(.3,.8,aa))+vec3(w.x,0.,-w.y)*.4),te));}
 if(rk>.01){vec3 b=abs(n);vec3 r=onWall(uA,P,b,6.5,14.),r2_=onWall(uA,P,b,27.,14.);float r3=onWall(uA,P,b,120.,14.).g*8.;vec3 t=onWall(uN,P,b,6.5,14.),t2=onWall(uN,P,b,27.,14.);r=mix(r,r2_,mix(.42,.78,far))*mix(1.,r3,.45)*mix(vec3(1.15,1.12,1.05),vec3(1.75,1.62,1.42),n1);
  float led=smoothstep(.50,.76,n.y+(n3-.5)*.25+(n4-.5)*.2)*(1.-smoothstep(.72,1.,gm.r));r=mix(r,a,led*.85);r*=1.-.40*smoothstep(.55,.85,vns(vec2(dot(p,vec2(.8,.6))*.22,P.y*.02)));a=mix(a,r*(.50+.72*cv),rk);N=normalize(mix(N,normalize(wallN(n,b,t,mix(1.05,.35,far))+(wallN(n,b,t2,1.)-n)*far*.9),rk));ro=mix(ro,.80,rk);}
 return a;}
// the wood beyond the last billboard: pointed cedar tops, here and there the rounder, lighter crowns of broadleaf trees
void woods(inout vec3 a,inout vec3 N,vec3 n,vec3 P,float cv,float f){if(f<.02)return;vec2 q=P.xz;float a1=vns(q/6.),a2=vns(q/23.+5.),a4=vns(q/2.9),a3=vns(q/130.+2.),br=smoothstep(.52,.70,a3*.7+a2*.35);vec3 c=mix(vec3(.013,.029,.015),vec3(.036,.060,.024),a1*.6+a2*.4)*(.50+.80*a4*a1+.35*a4);c=mix(c,mix(vec3(.030,.052,.015),vec3(.082,.108,.030),a1*.6+a2*.4)*(.55+.6*a4),br*.8);c*=.68+.55*cv;vec3 b=vec3(vns((q-vec2(1.,0.))/4.4)-vns((q+vec2(1.,0.))/4.4),0.,vns((q-vec2(0.,1.))/4.4)-vns((q+vec2(0.,1.))/4.4));a=mix(a,c,f);N=normalize(mix(N,normalize(n+b*2.5),f));}
`,
 // 北橫: bedded grey sandstone, forest floor under fallen maple leaves, gravel bars, fresh debris
 bh:`
#define ROCKC vec3(1.42,1.40,1.33)
void snowOn(inout vec3 a,inout float ro,vec3 N,vec3 n,vec3 P,float cv,float open){}
`+COM+`
vec3 ground(vec3 P,vec3 n,float open,inout vec3 N,out float ro){vec2 p=P.xz,q=(p-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_);n=normalize(mix(n,m,in_*max(open,0.)*.92));vec3 gm=texture(uGm,q).rgb;
 float n1=vns(p*.07),n2=vns(p*.31+7.),n3=vns(p*1.7),n4=vns(p*.021+3.),z=vZ,far=smoothstep(22.,130.,z),vf=smoothstep(200.,1100.,z);
 float rk=sat(gm.r*1.25+(n2-.5)*.55*step(.02,gm.r)-.12);rk=max(rk,smoothstep(.52,.36,n.y+(n2-.5)*.22));float gv=sat(gm.b*1.30+(n1-.5)*.35*step(.02,gm.b)+(n3-.5)*.12-.14);float wood=smoothstep(.22,.62,gm.g+(n2-.5)*.34)*(1.-gv);
 vec2 r1=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8),r2=vec2(p.x*.28-p.y*.96,p.x*.96+p.y*.28);
 // open ground: rough grass, half of it dry by now
 vec3 g=texture(uA,vec3(p/1.7,15.)).rgb,g2=texture(uA,vec3(r1/6.1,15.)).rgb;float g3=texture(uA,vec3(r2/23.,15.)).g*8.2;vec3 qn=texture(uN,vec3(p/1.7,15.)).rgb;float lum=mix(g.g,g2.g,.45)*8.2*mix(1.,pow(g3,1.2),.6);
 vec3 a=mix(vec3(.034,.058,.013),vec3(.084,.096,.022),n1*.6+n4*.4)*(.28+.76*lum);a=mix(a,vec3(.165,.130,.055)*(.4+.6*lum),smoothstep(.42,.78,n4*.5+n2*.5)*.55);vec2 w=qn.xy*2.-1.;
 // under the trees: what fell this week lies on what fell last year
 if(wood>.01){float fz=smoothstep(16.,62.,z);vec3 l1=mix(texture(uA,vec3(p/2.1,12.)).rgb,textureLod(uA,vec3(p/2.1,12.),7.).rgb*(.72+.56*vns(p*.63+1.)),fz),l2=mix(texture(uA,vec3(r1/1.5,1.)).rgb,textureLod(uA,vec3(r1/1.5,1.),7.).rgb*(.66+.68*vns(r1*.47+5.)),fz),ms=texture(uA,vec3(r1/3.1,2.)).rgb;vec3 ln=texture(uN,vec3(r1/1.5,1.)).rgb;/* from afar a carpet of leaves has no pattern, only drifts */float fr=vns(p*.17+9.),hue=vns(p*.9+vec2(3.,7.));
  vec3 f=l1*mix(vec3(1.02,.84,.62),vec3(.82,.72,.56),n2);vec3 au=l2*mix(mix(vec3(2.1,.42,.16),vec3(2.0,.95,.22),smoothstep(.35,.62,hue)),vec3(1.55,1.35,.34),smoothstep(.66,.84,hue));f=mix(f,au*.72,smoothstep(.40,.66,fr*.65+n3*.35)*.62);f=mix(f,ms*mix(vec3(.62,.86,.40),vec3(.92,1.05,.44),n3),smoothstep(.60,.80,n1*.6+n2*.4)*.55);float fe=smoothstep(.52,.78,vns(p*.62+4.)*.6+n1*.45);f=mix(f,mix(vec3(.022,.044,.012),vec3(.060,.092,.022),n3)*(.45+.85*vns(p*5.)),fe*.55);
  a=mix(a,f*(.62+.50*n4+.2*n1),wood);w=mix(w,ln.xy*2.-1.,wood*.9);}
 a*=.62+.60*cv;ro=.94;N=normalize(n+vec3(w.x,0.,-w.y)*mix(.95,.25,far)+vec3(vns(p*.5)-vns(p*.5+vec2(1.3,0.)),0.,vns(p*.5)-vns(p*.5+vec2(0.,1.3)))*.7);
 if(rk>.01){// sandstone in thick beds, dark shale between them, all of it tilted the way the island was pushed
  vec3 b=abs(n);vec3 Q=P;Q.y+=dot(p,vec2(.17,-.11));vec3 r=onWall(uA,Q,b,7.5,14.),r2_=onWall(uA,Q,b,29.,14.);float r3=onWall(uA,Q,b,118.,14.).g*7.8;vec3 t=onWall(uN,Q,b,7.5,14.),t2=onWall(uN,Q,b,29.,14.);r=mix(r,r2_,mix(.42,.78,far))*mix(1.,r3,.45);
  float bd=Q.y*.135+vns(vec2(dot(p,vec2(.7,.7))*.02,Q.y*.02)+5.)*2.6,k=vns(vec2(bd*1.6,3.)),k2=vns(vec2(bd*4.7,9.));vec3 tn=mix(vec3(1.62,1.60,1.52),vec3(2.35,2.24,2.02),smoothstep(.30,.72,k*.7+n1*.3));tn=mix(tn,vec3(.98,1.0,1.02),smoothstep(.58,.80,k2)*.75);tn=mix(tn,vec3(2.35,1.72,1.02),smoothstep(.64,.86,n1*.55+k2*.35)*.42);r*=tn;
  float led=smoothstep(.46,.72,n.y+(n3-.5)*.25+(n4-.5)*.2)*(1.-smoothstep(.78,1.,gm.r)*.7);led=max(led,smoothstep(.60,.78,vns(vec2(dot(p,vec2(.6,.8))*.12,P.y*.11)+2.)*.6+n2*.4)*.62);r=mix(r,a*1.1,led*.88);r*=1.-.42*smoothstep(.52,.84,vns(vec2(dot(p,vec2(.8,.6))*.26,P.y*.022)));
  a=mix(a,r*(.50+.72*cv),rk);N=normalize(mix(N,normalize(wallN(n,b,t,mix(1.15,.40,far))+(wallN(n,b,t2,1.05)-n)*far*.9),rk));ro=mix(ro,.80,rk);}
 if(gv>.01){// broken stone: coarse on the slide, rounded and pale by the water
  vec3 s1=texture(uA,vec3(p/2.6,13.)).rgb,s2=texture(uA,vec3(r1/9.7,13.)).rgb;float s3=texture(uA,vec3(r2/41.,13.)).g*3.8;vec3 s=mix(s1,s2,mix(.40,.82,far))*mix(1.,s3,.45)*mix(vec3(.92,.89,.83),vec3(1.24,1.20,1.10),n1*.5+n4*.5);s=mix(s,s*vec3(1.05,.88,.68),smoothstep(.50,.78,n2*.5+n1*.5)*.55);float st_=smoothstep(.95,.80,n.y);/* on the slide: darker, wet shale in long tongues, brown earth between them */s*=mix(1.,.62,st_);s=mix(s,s*vec3(.62,.64,.68),smoothstep(.46,.70,vns(vec2(dot(p,vec2(.8,.6))*.21,P.y*.035))*.7+n3*.3)*st_*.75);s=mix(s,s*vec3(1.16,.84,.56),smoothstep(.52,.74,vns(vec2(dot(p,vec2(.8,.6))*.09+7.,P.y*.05)))*st_*.6);s*=.52+.72*cv;vec3 tn=texture(uN,vec3(p/2.6,13.)).rgb;vec2 w2=tn.xy*2.-1.;a=mix(a,s,gv);N=normalize(mix(N,normalize(n+vec3(w2.x,0.,-w2.y)*mix(1.3,.35,far)),gv));ro=mix(ro,.92,gv);}
 return a;}
// the wood beyond the last billboard: dark evergreens, and through them drifts of red, orange and gold
void woods(inout vec3 a,inout vec3 N,vec3 n,vec3 P,float cv,float f){if(f<.02)return;vec2 q=P.xz;float a1=vns(q/6.4),a2=vns(q/21.+5.),a4=vns(q/3.0),a3=vns(q/140.+2.),a5=vns(q/8.6+17.),hi=smoothstep(1250.,850.,P.y+(a3-.5)*260.);
 vec3 c=mix(vec3(.017,.034,.014),vec3(.056,.080,.023),a1*.55+a2*.45);vec3 au=mix(vec3(.255,.040,.013),vec3(.330,.130,.018),smoothstep(.32,.62,a2));au=mix(au,vec3(.285,.200,.032),smoothstep(.60,.80,a1*.6+a5*.4));c=mix(c,au*.74,smoothstep(.50,.66,a3*.42+a5*.62)*hi*.86);c=mix(c,vec3(.016,.030,.017)+.02*a1,smoothstep(1150.,1500.,P.y)*.7);
 c*=(.50+.80*a4*a1+.35*a4)*(.68+.55*cv);vec3 b=vec3(vns((q-vec2(1.,0.))/4.5)-vns((q+vec2(1.,0.))/4.5),0.,vns((q-vec2(0.,1.))/4.5)-vns((q+vec2(0.,1.))/4.5));a=mix(a,c,f);N=normalize(mix(N,normalize(n+b*2.4),f));}
`,
 // 台北: a basin of roofs and tarmac, green hills round it, the mud of the river bank
 tp:`
#define ROCKC vec3(1.2)
#define TOWNL
void snowOn(inout vec3 a,inout float ro,vec3 N,vec3 n,vec3 P,float cv,float open){}
`+COM+`
/* what grows under and between the trees: knee-high ferns and creepers near the road, the crowns of the lower wood further up. Domes of leaves with the dark between them. q: how high, which one, the way it bulges */
vec4 brush(vec2 p,float cell){vec2 g=p/cell,i=floor(g-.5);vec4 b=vec4(.0,0.,0.,0.);for(int k=0;k<4;k++){vec2 c=i+vec2(float(k&1),float(k>>1));float r=h21(c+cell),r2=h21(c+cell+31.7);vec2 d=g-c-.5-(vec2(r,r2)-.5)*.66;float R=.50+.22*r2,h=(1.-dot(d,d)/(R*R))*(.62+.38*r);if(h>b.x)b=vec4(h,r2,d/(R*R));}return b;}
vec3 ground(vec3 P,vec3 n,float open,inout vec3 N,out float ro){vec2 p=P.xz,q=(p-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_);n=normalize(mix(n,m,in_*max(open,0.)*.92));vec3 gm=texture(uGm,q).rgb;float n1=vns(p*.07),n2=vns(p*.31+7.),n3=vns(p*1.7),z=vZ,far=smoothstep(22.,130.,z);
 vec3 g=texture(uA,vec3(p/2.3,3.)).rgb,qn=texture(uN,vec3(p/2.3,3.)).rgb;vec3 a=mix(g,textureLod(uA,vec3(p/2.3,3.),7.).rgb*(.6+.8*n2),far*.7)*mix(vec3(.80,1.,.74),vec3(1.10,1.04,.62),n1);a=mix(a,a*vec3(1.0,.80,.58),smoothstep(.3,.7,gm.r));/* under the trees: ferns and creepers, not lawn (tex/under, tools2/under.py); on a steep face they hang, so the picture is laid on from the side */float wd=WOODY;vec2 bulge=vec2(0.);if(wd>.01){vec3 ab=abs(n);float sd_=smoothstep(.80,.62,n.y+(n2-.5)*.10),up=smoothstep(60.,170.,z);vec2 r1=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8);
  vec3 u=texture(uA,vec3(p/2.8,15.)).rgb,u2=texture(uA,vec3(r1/7.9,15.)).rgb,un=texture(uN,vec3(p/2.8,15.)).rgb;if(sd_>.01){u=mix(u,onWall(uA,P,ab,2.8,15.),sd_);u2=mix(u2,onWall(uA,P+vec3(3.1),ab,7.9,15.),sd_);un=mix(un,onWall(uN,P,ab,2.8,15.),sd_);}
  vec4 b2=vec4(0.,.5,0.,0.);if(up>.01)b2=brush(p+1.6*vec2(vns(p*.4),vns(p*.4+9.)),5.2);u=mix(u,u2,mix(.34,.70,far))*(.62+.80*mix(vns(p*.33+2.),.30+.42*b2.x+.30*vns(p*.9),up))*mix(vec3(.80,1.,.72),vec3(1.16,1.06,.72),n1*.6+b2.y*.4);
  a=mix(a,u,wd);bulge=((un.xy*2.-1.)*vec2(1.,-1.)*1.25*(1.-.7*far)+b2.zw*.26*up*step(.02,b2.x))*wd;}
 /* between the houses: slabs somebody poured forty years ago, tarmac that has been opened and closed, oil under parked cars, moss where the eaves drip, a weed in every joint. No lawn: nobody in this town has one */
 vec3 t0=texture(uA,vec3(p/3.1,0.)).rgb,t1=texture(uA,vec3(p.yx/2.2+.37,0.)).rgb;float gr0=dot(t0,vec3(.333))*3.2,gr1=dot(t1,vec3(.333))*3.2,n4=vns(p*4.3),n5=vns(p*.9+13.),lot=smoothstep(.60,.64,vns(p/17.)+.10*(n2-.5));vec2 sl=vec2(3.4,4.1),sq=p/sl;sq.x+=.37*floor(sq.y);vec2 si=floor(sq),sf=(.5-abs(fract(sq)-.5))*sl,sw=fwidth(p)+1e-3;float jt=1.-smoothstep(.012,.012+max(sw.x,sw.y)*1.3+.012,min(sf.x,sf.y)),r0=h21(si);
 vec3 cc=vec3(.108,.104,.095)*(.72+.34*gr1)*(.84+.30*r0)*mix(.80,1.12,n5),tt=vec3(.062,.064,.069)*(.45+.85*gr0)*mix(.82,1.25,n1);float pt=smoothstep(.60,.64,vns(p/5.2+floor(p/19.)*3.1));tt=mix(tt,tt*.62,pt);vec3 b=mix(tt,cc,lot);b=mix(b,b*.52,jt*lot*(1.-smoothstep(30.,90.,z)));
 /* where a pipe was laid: a long straight cut, filled again with something blacker, sealed along both edges; drain covers of cast iron */{vec2 gc=floor(p/vec2(31.,27.));float ra=h21(gc+2.),rb=h21(gc+8.);vec2 u=fract(p/vec2(31.,27.))*vec2(31.,27.);bool hz=ra>.5;float x_=hz?u.y-27.*(.2+.6*rb):u.x-31.*(.2+.6*rb),w_=.35+.3*ra,k_=step(.35,rb)*smoothstep(sw.x+sw.y+.01,0.,abs(x_)-w_)*(1.-smoothstep(60.,120.,z));b=mix(b,tt*(.50+.2*n5),k_*.85);b=mix(b,vec3(.016),k_*smoothstep(.05+sw.x,.02,w_-abs(x_))*.8);}
 float oil=smoothstep(.70,.86,vns(p*.62+3.));b*=1.-.38*oil;float ms=smoothstep(.62,.84,n1*.45+n5*.35+n4*.25+.16*jt*lot);b=mix(b,vec3(.052,.072,.026)*(.7+.6*n4),ms*.62);b=mix(b,vec3(.050,.070,.022)*(.6+.8*n4),jt*lot*smoothstep(.70,.86,n3)*.45*(1.-smoothstep(14.,40.,z)));/* from afar: roofs and streets */vec2 k=floor(p/vec2(17.,21.));b=mix(b,mix(vec3(.10,.10,.105),mix(vec3(.24,.22,.20),vec3(.10,.17,.16),step(.78,h21(k+3.))),step(.24,h21(k)))*(.7+.5*h21(k+7.)),smoothstep(260.,700.,z));
 float bu=smoothstep(.3,.6,gm.b);a=mix(a,b,bu);a*=.72+.45*cv;ro=mix(.92,mix(.88,.60,oil*.7),bu);vec2 w=qn.xy*2.-1.;N=normalize(n+vec3(w.x,0.,-w.y)*(.7-.6*far)*(1.-bu)+vec3(bulge.x,0.,bulge.y)*(1.-bu));return a;}
vec3 glim(vec3 P,float b){vec2 g=P.xz/19.,i=floor(g),f=fract(g)-.5;float r=h21(i),d=length(f-(vec2(h21(i+5.),h21(i+9.))-.5)*.6)*19.,w=max(fwidth(P.x)+fwidth(P.z),.6);float s=min(1.,2.6/(w*w)+.02)*exp(-d*d/(w*w*1.4+1.2))*step(.42,r);vec3 c=mix(vec3(1.,.56,.20),mix(vec3(.80,.92,1.),vec3(1.,.86,.62),step(.5,fract(r*7.))),step(.55,fract(r*17.)));return c*(s*5.+.035*smoothstep(900.,3000.,vZ))*b;}
void woods(inout vec3 a,inout vec3 N,vec3 n,vec3 P,float cv,float f){if(f<.02)return;vec2 q=P.xz;float a1=vns(q/7.),a2=vns(q/23.+5.),a4=vns(q/3.1);vec3 c=mix(vec3(.018,.040,.014),vec3(.060,.092,.026),a1*.6+a2*.4)*(.50+.80*a4*a1+.35*a4)*(.68+.55*cv);vec3 b=vec3(vns((q-vec2(1.,0.))/5.)-vns((q+vec2(1.,0.))/5.),0.,vns((q-vec2(0.,1.))/5.)-vns((q+vec2(0.,1.))/5.));a=mix(a,c,f);N=normalize(mix(N,normalize(n+b*2.3),f));}
`,
};
// 南方澳: the same roofs and tarmac, the pebbles of 內埤 where a river bank was, and water below
LAND.nfa=LAND.tp.replace('WOODY',`max(smoothstep(.12,.45,gm.g),/* behind the beach, above the reach of the waves: morning glory and screw pine over the sand */smoothstep(.30,.62,gm.r+(n2-.5)*.22)*smoothstep(5.2,6.6,P.y+(n2-.5)*1.6+(n1-.5)*1.2)*smoothstep(.16,.34,.55*n2+.45*n1))`).replace('mix(vec3(.80,1.,.74),vec3(1.10,1.04,.62),n1)','mix(vec3(.50,.92,.36),vec3(.80,1.02,.42),n1)').replace('b=mix(b,a*.9,smoothstep(.60,.72,vns(p/13.+31.))*.8)','b=mix(b*vec3(.86,.88,.90),a*.8,smoothstep(.66,.80,vns(p/13.+31.))*.35)').replace('mix(t*.92,c*.52,lot)','mix(t*.92,c*.44,lot)').replace('#define ROCKC vec3(1.2)','#define ROCKC vec3(.58,.56,.50)\n#define WATER').replace('vec2 w=qn.xy*2.-1.;',`float be=smoothstep(.30,.62,gm.r+(n2-.5)*.22)*(1.-.94*wd);if(be>.01){vec3 e1=texture(uA,vec3(p/1.7,13.)).rgb,e2=texture(uA,vec3(p/7.5,13.)).rgb,s=mix(e1,e2,mix(.35,.8,far))*mix(vec3(.46,.43,.37),vec3(.74,.68,.57),n1*.6+n2*.4);float we=smoothstep(1.2,.35,P.y+.5*(n3-.5));s*=mix(1.,.46,we)*(.85+.3*vns(p*5.));a=mix(a,s,be);ro=mix(ro,mix(.9,.35,we),be);}vec2 w=qn.xy*2.-1.;`);
/* 高雄: the same, and grass that the sun has burnt a little */LAND.kh=LAND.nfa.replace('#define ROCKC vec3(.58,.56,.50)','#define ROCKC vec3(.86,.82,.72)');
/* 台南: 高雄's ground, and rice on the plain behind the town. Each field its own green, one just planted and still water, one ripe; banks of mud between them, rows one can count from close by */LAND.tnn=LAND.kh.replace('+vec3(bulge.x,0.,bulge.y)*(1.-bu));return a;}',`+vec3(bulge.x,0.,bulge.y)*(1.-bu));
 {vec4 F0=vec4(1560.,1960.,60.,700.),F1=vec4(1560.,1960.,830.,1500.),F2=vec4(1130.,1960.,-700.,120.),F3=vec4(480.,1960.,1200.,1560.);float fl=0.;
#define FLD(F) fl=max(fl,smoothstep(0.,6.,min(min(p.x-F.x,F.y-p.x),min(p.y-F.z,F.w-p.y))));
 FLD(F0)FLD(F1)FLD(F2)FLD(F3)fl*=smoothstep(6.4,4.6,P.y)*(1.-bu);if(fl>.01){vec2 ce=vec2(57.,37.),g2=p/ce;g2.x+=.43*floor(g2.y);vec2 i2=floor(g2),f2=(.5-abs(fract(g2)-.5))*ce;float r=h21(i2+3.),r2=h21(i2+17.),e=min(f2.x,f2.y);vec3 c=r<.30?vec3(.118,.185,.038):r<.62?vec3(.070,.138,.030):r<.80?vec3(.235,.185,.050):vec3(.050,.066,.052);c*=.80+.30*r2+.22*n2;
  float ro2=r<.80?.95:.16,rw=r2<.5?p.x:p.y,st=smoothstep(.1,.9,.5+.5*sin(rw*(r<.8?10.5:14.)))*smoothstep(70.,14.,z);c=mix(c,c*(r<.8?vec3(.52,.55,.45):vec3(1.6,2.4,.9)),st*.8);float bk=smoothstep(1.15+fwidth(e),.55,e);c=mix(c,mix(vec3(.105,.092,.052),vec3(.070,.110,.030),n3),bk);a=mix(a,c*(.72+.45*cv),fl);ro=mix(ro,mix(ro2,.95,bk),fl);if(r>=.80)N=normalize(mix(N,n,fl*(1.-bk)*.8));}}
 return a;}`);
/* 嘉義: the same fields, where the plain reaches the boulevard from outside (r_cyi.py FIELDS) */LAND.cyi=LAND.tnn.replace(/vec4 F0=.*?;float fl=0\.;/,'vec4 F0=vec4(-1400.,176.,-900.,1580.),F1=vec4(160.,1076.,-900.,104.),F2=vec4(1060.,1740.,-900.,250.),F3=vec4(-1400.,330.,1180.,1580.),F4=vec4(314.,1150.,1300.,1580.),F5=vec4(1250.,2000.,1240.,1580.);float fl=0.;').replace('FLD(F3)','FLD(F3)FLD(F4)FLD(F5)');
/* 台北東區: the same town ground, no rice */LAND.tpe=LAND.kh;
/* 台中: rice by the river road and south of the town (r_tch.py FIELDS) */LAND.tch=LAND.tnn.replace(/vec4 F0=.*?;float fl=0\.;/,'vec4 F0=vec4(-1400.,140.,-900.,1560.),F1=vec4(196.,366.,604.,1500.),F2=vec4(372.,1100.,1400.,1560.),F3=vec4(-1400.,1380.,-900.,100.);float fl=0.;');
/* 台北 seen from the expressway: yards, parking places and weeds between the blocks, not a desert */LAND.tp=LAND.tp.replace('mix(t*.92,c*.52,lot)*(.75+.5*n1);b=mix(b,a*.9,smoothstep(.60,.72,vns(p/13.+31.))*.8)','mix(t*.66,c*.34,lot)*(.75+.5*n1);b=mix(b,a*vec3(.62,.80,.50),smoothstep(.44,.58,vns(p/13.+31.)*.7+.3*n2)*.85)');
/* the bank of the river: reeds and long grass, mud where the water comes and goes */LAND.tp=LAND.tp.replace('a=mix(a,a*vec3(1.0,.80,.58),smoothstep(.3,.7,gm.r));','{float bk=smoothstep(.3,.7,gm.r);a=mix(a,a*mix(vec3(.50,.84,.34),vec3(.92,.96,.50),n2),bk);a=mix(a,vec3(.150,.130,.095)*(.7+.6*n3),bk*smoothstep(17.4,16.1,P.y+(n2-.5)*1.4));}');
LAND.tp=LAND.tp.replace('WOODY','smoothstep(.12,.45,gm.g)');
/** the terrain tiles and the far mesh use the same words */
export const TERR=`in vec3 vN;in vec4 vLt;in float vFw;void main(){
#ifdef WATER
if(vW.y<-.6)discard;
#endif
vec3 n=normalize(vN),N;float ro;vec3 V=normalize(cameraPosition-vW);vec3 a=ground(vW,n,1.,N,ro);vec2 q=(vW.xz-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_);
 woods(a,N,m,vW,cv,smoothstep(.35,.62,texture(uGm,q).g+(vns(vW.xz/11.)-.5)*.35)*smoothstep(240.,520.,vZ));
 float ao=vLt.b*mix(.55,1.,cv);vec3 c=a*shI(N)*ao;c+=uSunCol*dap(dot(vLt,uLmSel),vW,vZ)*lit(uSunDir,N,V,a,ro,.03);c+=beams(vW,N,V,a,ro);
#ifdef FLOOD
 c+=a*flood(vW,N);
#endif
#ifdef TOWNL
 if(uEmis>.2)c+=glim(vW,smoothstep(.3,.6,texture(uGm,q).b)*smoothstep(330.,620.,vZ))*uEmis*uEmis;
#endif
 fin(c,vW);}`;
/** the lamps that light a slope at night */
export const floodU=L=>L?{uFp:{value:L.map(q=>new T.Vector4(q[0],q[1],q[2],q[3]))},uFc:{value:L.map(q=>new T.Vector3(q[4],q[5],q[6]))}}:{};
export function buildLand(pk,sh,tex,kind){
 const h=pk.h,group=new T.Group(),U=Object.assign({},sh,{uA:{value:tex.arrA},uN:{value:tex.arrN},uNd:{value:tex.fn},uGm:{value:tex.fc},uNr:{value:new T.Vector4(h.fr[0],h.fr[1],h.fr[2],0)}},floodU(h.flood));
 const g=new T.BufferGeometry(),f=h.far;g.setAttribute('position',new T.BufferAttribute(pk.get(f.p),4));g.setIndex(new T.BufferAttribute(pk.get(f.i),1));
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec4 position;void main(){place((modelMatrix*vec4(position.xyz,1.)).xyz);${FAR}}`,
  fragmentShader:FCOM+`uniform sampler2DArray uA,uN;`+(kind==='mn'?'\n#define PLAINW\n':'')+LAND[kind]+`void main(){
#ifdef WATER
if(vW.y<0.)discard;
#endif
vec2 q=(vW.xz-uNr.xy)*uNr.z;float cv,in_;vec3 m=ndN(q,cv,in_),N;float ro;vec3 V=normalize(cameraPosition-vW);vec3 a=ground(vW,m,1.,N,ro);N=normalize(mix(N,m,smoothstep(2000.,6000.,vZ)*.7));woods(a,N,m,vW,cv,smoothstep(.40,.60,texture(uGm,q).g+(vns(vW.xz/60.)-.5)*.3));
   // the land shades itself: a slope turned from a low sun lies in the dark of the ridge in front of it
   float sd=smoothstep(-.06,.20,dot(m,uSunDir)+(cv-.5)*.25);vec3 c=a*shI(N)*mix(.52,1.,cv)+uSunCol*sd*lit(uSunDir,N,V,a,ro,.03);${kind==='tp'||kind==='nfa'||kind==='kh'||kind==='tnn'||kind==='cyi'||kind==='tpe'||kind==='tch'?'if(uEmis>.2)c+=glim(vW,smoothstep(.3,.6,texture(uGm,q).b))*uEmis*uEmis;':''}fin(c,vW);}`,side:T.DoubleSide});
 const q=new T.Mesh(g,m);q.frustumCulled=false;q.renderOrder=16;q.matrixAutoUpdate=false;q.matrix.makeScale(f.sc,f.sc,f.sc);q.matrix.setPosition(...f.o);q.matrixWorld.copy(q.matrix);q.matrixWorldAutoUpdate=false;group.add(q);
 const S=tex.shore?buildSea(sh,{...tex,fr:h.fr}):h.pond?buildPonds(pk,sh,tex):null;if(S)for(const o of[...S.group.children])group.add(o);
 return{group,U,sea:S,update(cam,time,q,ph){S&&S.update(cam,time,q,ph);},dispose(){}};}
