// Roadside furniture: guard rails, signs, lamps, bridge, tunnel portals, tea house, shrine, hot-spring street
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM,LOOKOUT} from './glsl.js';import {TOWN,TOWNH} from './town.js';
/** how everything built by hand is painted: posts, houses, stone, and the little train (train.js) */
export const PROPF=`uniform sampler2D uSg,uSkyT;uniform sampler2DArray uA,uN;uniform float uSkyR,uSkyK,uShift,uScr;in vec4 vN;in vec3 vC;in vec2 vU;in vec4 vL;in vec3 vE;flat in int vM;
  vec3 skyR(vec3 d){float el=asin(clamp(d.y,-1.,1.))*57.29578-uShift;float az=atan(d.z,d.x)/(2.*PI);vec3 e=textureLod(uSkyT,vec2(fract(az+uSkyR),1.-clamp(el,.5,89.)/90.),2.).rgb;vec3 c=e/max(1.-e,vec3(.03))*uSkyK;return mix(uFogA*.35,c,smoothstep(-.06,.04,d.y));}
  float retro(vec3 P,vec3 V){float s=0.;if(uNight<.01)return s;for(int i=0;i<2;i++){if(uHC[i].w<=0.)continue;vec4 q=uHM[i]*vec4(P,1.);if(q.w<.25)continue;vec2 u=q.xy/q.w;if(abs(u.x)>1.||abs(u.y)>1.)continue;vec3 L=uHP[i].xyz-P;float d2=dot(L,L);s+=uHC[i].w*(texture(uCookie,u*.5+.5).r+.02)/(d2+30.)*smoothstep(.90,.992,dot(L*inversesqrt(d2),V));}return s;}
  void main(){if(beyondRange(vW,uRange.x)||holed(vW))discard;vec3 n=normalize(vN.xyz);vec3 V=normalize(cameraPosition-vW);if(!gl_FrontFacing&&vM!=2&&vM!=8)n=-n;if(dot(n,V)<0.&&(vM==1||vM==0||vM==5||vM==6))n=-n;vec3 N=n;float ro=vN.w;vec3 a=pow(vC,vec3(2.2));float f0=.04;vec3 em=vec3(0.);float sn=dot(vL,uLmSel),ao=mix(.10,1.,vL.b);
   float n1=vns(vW.xz*1.7+vW.y*2.1),n2=vns(vW.xz*6.+vW.y*9.);
   // Parked cars. One shared pass with the street, no window pass or cabin.
   // Drop the fine ribs and the wheel spokes as their spacing approaches a pixel.
   if(vM>=30&&vM<=39){
    if(vM==30){
     a*=.99+.018*n1;
     f0=.052;
    }else if(vM==31){
     vec2 g=abs(vU*2.-1.);
     float v=max(g.x,g.y),w=clamp(fwidth(v),.003,.24);
     float gap=1.-smoothstep(.895-w,.929+w,v);
     float hh=1.-smoothstep(.0,.38,length((vec2(g.x-.48,vU.y-.33))*vec2(1.95,1.39)));
     // Deeper glass at the foot, with a soft sky line and dark seat shapes.
     vec3 r=reflect(-V,N);
     float veil=smoothstep(-.25,.58,r.y);
     float band=1.-smoothstep(.04,.29,abs(r.y-.1));
     float rise=clamp(vU.y,0.,1.);
     a*=mix(.28,.68+rise*.73-.54*hh,gap);
     a+=vec3(.028,.053,.088)*gap*(veil+.69*band);
     ro=mix(.63,.21,gap);f0=.094;
    }else if(vM==32){
     float y=6.*vU.y,fade=1.-smoothstep(.14,.88,fwidth(y));
     a*=.48+fade*(.24+.61*cos(6.283*y));
    }else if(vM==33||vM==34){
     vec2 g=2.*vU-1.;
     float k=1.-smoothstep(.03,.28,max(fwidth(vU.x)*1.2,fwidth(vU.y)));
     float b=max(abs(g.x),abs(g.y));
     float cap=1.-smoothstep(.77,.99,b);
     // Recessed parabolic cups and the slight highlight along the lens.
     // Front corners use shallow, fluted reflectors. Rear lenses stay red.
     float hi=smoothstep(.08,.46,g.y)*(1.-smoothstep(.49,.89,g.y));
     float rib=.045*cos(vU.y*31.416);
     vec2 uv=vec2(fract(3.125*vU.x)-.5,g.y*.55);
     float cup=length(uv),cupEdge=1.-smoothstep(.014,.093,abs(cup-.358));
     float dotCore=1.-smoothstep(.045,.184,cup);
     float front=1.-smoothstep(.595,.66,vU.x);
     float reflector=vM==33?mix(-.058+.095*cos(6.283*g.y),
       .35*cupEdge+.82*dotCore-.18*(1.-smoothstep(.22,.38,cup)),front)
       :.22*cos(12.566*g.y);
     a*=.42+.28*cap+k*(cap*(.32*hi+reflector+rib)-.32*(1.-cap));
     f0=.105;
     if(uNight>.01&&vM==34){float rk=retro(vW,V)*4.;em+=a*rk/(1.+rk);}
    }else if(vM==35){
     vec2 p=2.*vU-1.;
     float r=length(p),w=clamp(fwidth(r),.009,.21);
     // Six scoops via cos(3 angle), no angular seam on the hub.
     float x=p.x/max(.001,r),q=abs(x*(4.*x*x-3.));
     float kind=vC.b;
     float x2=2.*x*x-1.;
     if(kind<.29)q=abs(x2*(2.*x2*x2-1.)*1.6);
     else if(kind<.48)q=abs(2.*x2*x2-1.);
     else if(kind>.65&&kind<.76)q=abs(x*(16.*x*x*x*x-20.*x*x+5.));
     else if(kind>.76)q=abs(2.*q*q-1.);
     float spoke=smoothstep(.69-w,.78+w,q);
     float rim=1.-smoothstep(.673-w,.692+w,r);
     float disk=1.-smoothstep(.592-w,.603+w,r);
     float k=1.-smoothstep(.06,.31,w);
     float hub=1.-smoothstep(.166-w,.188+w,r);
     float hole=disk*(1.-hub)*mix(.56,(1.-spoke),k);
     float edge=smoothstep(.556-w,.62+w,r);
     a=mix(vec3(.012),vec3(a.g)*vec3(.98,1.,1.038)*(.57-.53*hole+.19*hub+.30*edge),rim);
     ro=.84-.43*rim;f0=.039;
    }else if(vM==36){
     // Low-resolution plate impression without allocating a font atlas.
     vec2 t=(vU-.5)*vec2(9.33,1.68);
     float d=abs(t.x);vec2 k=vec2(fract(d),t.y+.5);
     int pos=int(floor(d));
     int seq=int(vC.b*255.+.5);
     int code=(seq>>(2*(pos%4)))+pos*3;
     int bits=pos==0?0:t.x<0.?(pos==1?31599:pos==2?31727:32301):code%4==0?23469:code%4==1?31183:code%4==2?31657:29650;
     int shift=int(clamp(floor(k.x*4.-.5)+floor(k.y*5.)*3.,0.,14.));
     float ink=float((bits>>shift)&1)*step(abs(t.y),.5)*step(abs(k.x-.5),.377)*step(d,4.);
     if(d<.56)ink=step(abs(t.y),.06);
     a=vec3(.615,.627,.635)*(.93-.84*ink*(1.-smoothstep(.19,.85,fwidth(t.x))));
    }else if(vM==38){f0=.15;}
    else if(vM==39&&vU.x<0.){ro=1.;f0=.0;a*=.68;}
   }
   else if(vM==1){a*=.80+.28*n1;float ru=smoothstep(.66,.88,n1*.6+n2*.5);a=mix(a,vec3(.13,.05,.022),ru*.65);ro=mix(ro,.9,ru);f0=.09;
    if(uNight>.01)em+=a*min(.65,retro(vW,V)*2.6)*(1.-ru);}
   else if(vM==0){a*=.84+.24*n1;if(ro>.93){/* painted plaster: rain has run down it for thirty years */float st=vns(vec2((vW.x+vW.z)*1.7,vW.y*.20+2.)),s2=vns(vec2((vW.x-vW.z)*5.1,vW.y*.55));a*=1.-.30*smoothstep(.46,.88,st*.72+s2*.28);a=mix(a,a*vec3(.66,.70,.58),smoothstep(.62,.9,n1*.6+st*.45)*.7);}ro+=.1*n2-.05;}
   else if(vM==5){
    // Some barrier caps have a single UV for the whole triangle.
    // An anisotropic lookup with no footprint can return NaN, even
    // through dense fog. Sample the averaged concrete on those caps.
    vec2 u=vU/2.2,dx=dFdx(u),dy=dFdy(u);
    vec3 tile=dot(dx,dx)+dot(dy,dy)>1e-16?
      textureGrad(uA,vec3(u,0.),dx,dy).rgb:textureLod(uA,vec3(u,0.),6.).rgb;
    a*=tile*3.3;ro=.9;
    /* where rain can rest it turns green in patches, down a wall it runs in streaks */a=mix(a,vec3(.035,.045,.018),smoothstep(.55,.85,mix(vns(vec2((vW.x+vW.z)*1.6,vW.y*.17))*.68+n2*.26,n1*.7+n2*.4,smoothstep(.3,.7,n.y)))*.55*step(.2,n.y+.6));
   }
   else if(vM==6){a*=.55+.7*vns(vec2(vW.y*14.,(vW.x+vW.z)*1.3));ro=.85;}
   else if(vM>=10){vec3 dx=dFdx(vW),dy=dFdy(vW);vec2 ux=dFdx(vU),uy=dFdy(vU);float dt=ux.x*uy.y-ux.y*uy.x;dt=abs(dt)<1e-12?1e-12:dt;vec3 tu=normalize((dx*uy.y-dy*ux.y)/dt+vec3(1e-6)),tv=normalize((dy*ux.x-dx*uy.x)/dt+vec3(1e-6));vec2 fw=abs(ux)+abs(uy);
    if(vM==15){// bark of old cedars and of logs cut from them; moss wherever rain can rest
     vec2 u=vU/vec2(1.25,2.3);vec3 t=mix(texture(uA,vec3(u,10.)).rgb,texture(uA,vec3(u*.37+.4,10.)).rgb,.4),q=texture(uN,vec3(u,10.)).rgb;a*=mix(t,vec3(dot(t,vec3(.33))),.42)*4.7;N=normalize(N+(tu*(q.x*2.-1.)+tv*(q.y*2.-1.))*1.15);float k=vns(vec2(vW.x*1.3+vW.z*1.7,vW.y*.7));a*=.62+.75*vns(vec2(vU.x*9.,vU.y*.8));float mo=smoothstep(.50,.80,k*.55+n2*.18+.62*max(n.y,0.)+.20*n1);a=mix(a,mix(vec3(.028,.048,.013),vec3(.080,.110,.028),n2)*(.55+.8*vns(vW.xz*19.+vW.y*17.)),mo*.92);ro=.92;}
    else if(vM==16){// stone that stands in the clouds all year: lichen, moss in the joints
     vec2 u=vU/2.1;vec3 t=texture(uA,vec3(u,14.)).rgb,q=texture(uN,vec3(u,14.)).rgb;a*=mix(vec3(t.g),t,.6)*7.4;N=normalize(N+(tu*(q.x*2.-1.)+tv*(q.y*2.-1.))*.9);float mo=smoothstep(.52,.82,n1*.55+n2*.22+.55*max(n.y,0.));a=mix(a,mix(vec3(.028,.048,.013),vec3(.076,.104,.028),n2)*(.55+.8*vns(vW.xz*21.+vW.y*19.)),mo*.80);a*=1.-.30*smoothstep(.5,.9,vns(vec2((vW.x+vW.z)*1.9,vW.y*.25)));ro=.9;}
    else if(vM==17){// living rock where a road was hewn into it. vC: tint; a small vN.w: water runs over it and it shines
     float wt=1.-smoothstep(.45,.80,vN.w);vec2 u=vU/6.2;vec3 t=mix(texture(uA,vec3(u,14.)).rgb,texture(uA,vec3(u*.37+.31,14.)).rgb,.38),q=texture(uN,vec3(u,14.)).rgb;float w2=vns(vec2((vW.x+vW.z)*.9,vW.y*.20)),b2=vns(vec2(vW.y*2.6+(vW.x-vW.z)*.35,(vW.x+vW.z)*.12));
     a*=t*vec3(1.42,1.40,1.33)*(.80+.30*b2);N=normalize(N+(tu*(q.x*2.-1.)+tv*(q.y*2.-1.))*1.25);float mo=smoothstep(.55,.86,n1*.45+n2*.20+.50*max(n.y,0.)+.12*wt)*step(vN.w,.985)/* 1: it broke off yesterday, nothing grows on it yet */;a=mix(a,mix(vec3(.026,.046,.012),vec3(.072,.104,.026),n2)*(.55+.8*vns(vW.xz*17.+vW.y*15.)),mo*.72);a*=1.-.38*smoothstep(.52,.86,w2)*step(n.y,.6);ro=mix(q.z*.9+.05,.40+.22*n2,wt);a*=1.-.34*wt;f0=.04;}
    else if(vM==18){// what came down the slope last night: broken stone in its own dust
     vec2 u=vU/2.4;vec3 t=mix(texture(uA,vec3(u,uScr)).rgb,texture(uA,vec3(u*.41+.3,uScr)).rgb,.30),q=texture(uN,vec3(u,uScr)).rgb;a*=mix(vec3(dot(t,vec3(.33))),t,.75)*1.72*(.66+.44*n1+.22*n2);N=normalize(N+(tu*(q.x*2.-1.)+tv*(q.y*2.-1.))*1.35);ro=.93;}
    else if(vM==10){// small glazed wall tiles, every second course shifted; soot under the sills
     vec2 g=vU/vec2(.24,.075);g.x+=.5*mod(floor(g.y),2.);vec2 f=abs(fract(g)-.5),w=fw/vec2(.24,.075);float k=1.-sat(max(w.x,w.y)*1.5-.35);float ln=max(smoothstep(.5-.035-w.x,.5-.01,f.x),smoothstep(.5-.09-w.y,.5-.03,f.y));a*=1.+(h21(floor(g))-.5)*.22*k;a=mix(a,a*.60,ln*k);float st=vns(vec2(vU.x*2.6,vU.y*.22+3.));a*=1.-.34*smoothstep(.52,.88,st*.7+n1*.4);a*=.90+.16*n1;ro=.34+.4*ln*k;}
    else if(vM==11){// corrugated steel, sun-bleached, rust creeping from the edges
     float w=fw.x/.19,k=1.-sat(w*1.8-.4),q=vU.x/.19*6.28318;N=normalize(N+tu*cos(q)*.62*k*sign(dot(cross(tu,tv),N)+1e-5)*1.);a*=.88+.20*sin(q)*k+.14*n1;float ru=smoothstep(.58,.92,vns(vec2(vU.x*3.1,vU.y*.45))*.34+vns(vec2(vU.x*13.,vU.y*2.1)+7.)*.22+n2*.18+n1*.30);a=mix(a,mix(vec3(.20,.085,.038),vec3(.11,.042,.020),n2),ru*.66);ro=mix(.42,.9,ru);f0=.05;}
    else if(vM==12){// temple tiles: round ridges running down the slope, a joint every hand's breadth
     float w=fw.x/.25,k=1.-sat(w*1.7-.4),q=fract(vU.x/.25)*2.-1.,b=abs(q);float up=step(b,.58),c=up>.5?q/.58:(q-sign(q))/.42;N=normalize(N+tu*c*(up>.5?.95:-.7)*k);a*=mix(1.,up>.5?1.16:.58,k)*(.85+.25*n2);float jt=smoothstep(.5-.05-fw.y/.3,.5,abs(fract(vU.y/.3)-.5));a*=1.-.35*jt*(1.-sat(fw.y*4.));ro=.24;f0=.05;}
    else{// tea: tight clipped leaves, dark skirts, fresh yellow-green tops
     vec2 q=vW.xz*8.+vW.yy*3.;float l1=vns(q),l2=vns(q*2.7+3.),l3=vns(vW.xz*.9);float top=sat(n.y*1.15);a*=mix(vec3(.016,.040,.010),mix(vec3(.040,.092,.018),vec3(.095,.155,.030),l3*.5+l1*.5),top*top)*(.45+.55*l2+.45*l1)*1.35;vec3 e=vec3(l1-.5,0.,l2-.5);N=normalize(N+e*.9);ro=.72;f0=.03;ao*=.55+.45*top;}}
   else if(vM==2||vM==8){if(vU.x>0.){vec4 t=texture(uSg,vU);if(t.a<.5)discard;a*=t.rgb;}a*=.9;ro=.5;if(vM==2){float rk=retro(vW,V)*14.;em+=a*rk/(1.+rk*.85);}}
   else if(vM==3){vec3 t=vU.x>0.?texture(uSg,vU).rgb:vec3(1.);bool at=vU.x>0.;em+=a*t*(at?mix(.9,2.2,uEmis):mix(.35,16.,uEmis*uEmis));a*=t*.6;}
   else if(vM==7){vec3 t=texture(uSg,vU).rgb;float on=step(.5,vC.r);a=vec3(1.);em+=t*on*vec3(1.,.76,.48)*uEmis*uEmis*1.05;a*=t*.35;ro=.25;}
   if(vM==4){vec3 R=reflect(-V,N);vec3 c=skyR(R)*vec3(.82,.88,.92)*mix(.35,1.,ao);em+=beams(vW,N,V,vec3(.02),.2);oC=vec4(min(fogC(c+em,vW),vec3(60.)),1./vZ);return;}
   if(uSnow>.01&&vM!=3&&vM!=7){float k=smoothstep(.34,.60,n.y+(n2-.5)*.30+(n1-.5)*.2)*uSnow;a=mix(a,vec3(.80,.83,.88),k);ro=mix(ro,.8,k);em*=1.-k;}
   vec3 c=a*shI(N)*ao*mix(.85,1.,sat(n.y*.5+.6));c+=uSunCol*sn*lit(uSunDir,N,V,a,max(ro,.2),f0);float fr=f0+(1.-f0)*pow(1.-sat(dot(N,V)),5.);if(ro<.6)c+=skyR(reflect(-V,N))*fr*ao*(1.-ro)*.8;
   c+=vE*vE*uLampK*a/PI*2.2;c+=beams(vW,N,V,a,max(ro,.25))+tails(vW,N,a);fin(c+em,vW);}`;
/** the same painter with the surfaces of a town added */
const TOWNF=PROPF.replace('uniform sampler2D uSg,uSkyT;','uniform sampler2D uSg,uSkyT,uShop,uShopZ;uniform float uDeep;').replace('  void main(){if(beyondRange',()=>TOWNH+'  void main(){if(beyondRange').replace('else{// tea:',()=>TOWN+'else{// tea:').replace('mix(.35,16.,uEmis*uEmis)',()=>'mix(.30,5.,uEmis*uEmis)').replace('vec3 c=a*shI(N)*ao*mix(.85,1.,sat(n.y*.5+.6));',()=>'vec3 am=shI(N);/* what lies under a ledge in town is tarmac, not a meadow */am=mix(am,vec3(dot(am,vec3(.34)))*vec3(1.04,1.,.95),.85*sat(-N.y*1.5));vec3 c=a*am*ao*mix(.85,1.,sat(n.y*.5+.6));').replace('if(ro<.6)c+=skyR(reflect(-V,N))*fr*ao*(1.-ro)*.8;',()=>'if(ro<.6)c+=(vM>=19?streetR(reflect(-V,N),vW,vM==23?1.:0.)*(1.-ro):skyR(reflect(-V,N))*(1.-ro)*.8)*fr*ao;');
export function buildProps(pk,sh,tex){const city=!!tex.city,common=(tex.clear||(q=>q))(FCOM);
 const U=Object.assign({},sh,{uSg:tex.sg,uShop:tex.shop||tex.sg,uShopZ:tex.shopZ||tex.sg,uDeep:tex.deep||{value:0},uA:{value:tex.arrA},uN:{value:tex.arrN},uSkyT:tex.sky.uSkyT,uSkyR:tex.sky.uSkyR,uSkyK:tex.sky.uSkyK,uShift:tex.sky.uShift,uScr:{value:tex.scr??13}});
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec4 position;in vec4 aN;in vec4 aC;in vec2 aU;in vec4 aL;in vec4 aE;out vec4 vN;out vec3 vC;out vec2 vU;out vec4 vL;out vec3 vE;flat out int vM;${city?'flat out vec2 vH;flat out float vP;':''}
  void main(){vM=int(position.w+.5);vN=aN;vC=aC.rgb;vU=vM==5||vM>=10&&vM<30${city?'&&vM!=21&&vM!=22&&vM<28':''}?aU/200.:aU/32000.;vL=aL;vE=aE.rgb;${city?'vH=abs(vU);vP=aC.a*255.;':''}place((modelMatrix*vec4(position.xyz,1.)).xyz);}`,
 fragmentShader:common+(city?TOWNF:LOOKOUT+PROPF.replace('holed(vW)','holed(vW)||inSight(vW)'))});
 /* panes of the shops: only what they mirror is laid over the room behind them */const gl=()=>gl.m||(gl.m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},U,{uRange:{value:new T.Vector4(150,150,150,150)}}),vertexShader:m.vertexShader,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,fragmentShader:FCOM+TOWNF.slice(0,TOWNF.indexOf('  void main(){if(beyondRange'))+`  /* the other side of the street, as a pane sees it: houses a dozen metres off, their windows, the arcade under them, above them the sky. It slides along when one drives by */
  vec3 across(vec3 P,vec3 N,vec3 R){float t=min(15./max(dot(R,N),.05),120.);vec3 h=P+R*t;float u=dot(h.xz,vec2(-N.z,N.x)),y=h.y-cameraPosition.y+1.7,id=floor(u/5.2),r=h21(vec2(id,3.)),r2=h21(vec2(id,9.)),H=8.+13.*r,w=.02+t*.004;vec2 q=vec2(fract(u/2.6)-.5,fract((y-3.7)/3.12)-.5),c=floor(vec2(u/2.6,(y-3.7)/3.12));
   vec3 am=shI(vec3(-N.x,.2,-N.z)),ton=mix(vec3(.52,.48,.42),vec3(.34,.37,.40),r2)*(.75+.5*r);float win=smoothstep(.0,w,.33-abs(q.x))*smoothstep(0.,w,.27-abs(q.y))*step(3.7,y),e=smoothstep(.0,w*3.,min(fract(u/5.2),1.-fract(u/5.2)));
   vec3 b=ton*(am*.95+uSunCol*sat(dot(uSunDir,-N))*.30)*(.55+.45*e);b=mix(b,am*.07+.10*skyR(vec3(N.x,.5,N.z)),win*.85);float on=step(.62,h21(c+id*.7));vec3 lc=lampC(h21(c+3.));b+=lc*win*on*uEmis*uEmis*.42;
   float ar=1.-smoothstep(2.7,2.9,y),sg=smoothstep(2.8,2.95,y)*(1.-smoothstep(4.0,4.15,y));vec3 sc=.5+.5*cos(6.283*(r2+vec3(0.,.33,.67)));b=mix(b,sc*(am*.60+uEmis*uEmis*.75),sg*step(.30,r));b=mix(b,am*.10+lampC(r)*uEmis*uEmis*(.30+.35*vns(vec2(u*2.3,y*1.7))),ar);b=mix(b,am*.20,1.-smoothstep(-.1,.1,y));
   return mix(b,skyR(R),smoothstep(H-.1-w*4.,H+w*4.,y));}
  void main(){if(beyondRange(vW,uRange.x))discard;vec3 V=normalize(cameraPosition-vW),N=normalize(vN.xyz);if(dot(N,V)<0.)N=-N;/* no pane is quite flat */vec3 M=normalize(N+(vec3(vns(vW.zx*.9+vW.y*.6),0.,vns(vW.xz*.8+vW.y*.5+7.))-vec3(.5,0.,.5))*.030);float F0=mix(.155,.075,sat(uEmis)),F=F0+(1.-F0)*pow(1.-sat(dot(N,V)),5.),k=F*.92+.018+.035*vns(vW.xy*3.+vW.z*2.);vec3 c=across(vW,N,reflect(-V,M))*F+shI(N)*.008;oC=vec4(min(fogC(c/k,vW),vec3(40.))*k,k);}`}));
 /* small things melt away at a distance of their own */const Nr={},near_=f=>Nr[f]||(Nr[f]=Object.assign(m.clone(),{uniforms:Object.assign({},U,{uRange:{value:new T.Vector4(f,f,f,f)}})}));
 const g=new T.Group();for(const o of pk.h.m){const q=new T.BufferGeometry();const at=(n,a,k,nz)=>q.setAttribute(n,new T.BufferAttribute(pk.get(a),k,nz));at('position',o.p,4,false);at('aN',o.n,4,true);at('aC',o.c,4,true);at('aU',o.u,2,false);at('aL',o.l,4,true);at('aE',o.e,4,true);q.setIndex(new T.BufferAttribute(pk.get(o.i),1));q.boundingSphere=new T.Sphere(new T.Vector3(),o.r/o.sc);const k=new T.Mesh(q,o.t?gl():o.f?near_(o.f):m);if(o.t){k.renderOrder=40;o.thin=1;}k.matrixAutoUpdate=false;const e=k.matrix.elements;e[0]=e[5]=e[10]=o.sc;e[12]=o.o[0];e[13]=o.o[1];e[14]=o.o[2];k.matrixWorld.copy(k.matrix);k.userData=o;g.add(k);}
 // overhead wires: ribbons that never get thinner than a pixel
 const w=pk.h.wire,W=pk.get(w.p),pos=[],nx=[],sd=[],ix=[];for(let i=0;i<w.n;i++)for(let j=0;j<9;j++){const a=(i*9+j)*4,b=(i*9+Math.min(8,j+1))*4,c=(i*9+Math.max(0,j-1))*4;const d=[W[b]-W[c],W[b+1]-W[c+1],W[b+2]-W[c+2]];for(const s of[-1,1]){pos.push(W[a],W[a+1],W[a+2],W[a+3]);nx.push(...d,s);}if(j<8){const k=(i*9+j)*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}}
 const wg=new T.BufferGeometry();wg.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),4));wg.setAttribute('aD',new T.BufferAttribute(new Float32Array(nx),4));const wm=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},sh,{uPx:{value:.0012}}),side:T.DoubleSide,vertexShader:VCOM+`in vec4 position;in vec4 aD;uniform float uPx;out float vK;void main(){vec3 v=cameraPosition-position.xyz;float d=length(v);vec3 s=normalize(cross(aD.xyz,v));float r=max(position.w,uPx*d*.55);vK=position.w/r;place(position.xyz+s*aD.w*r);}`,fragmentShader:FCOM+`in float vK;void main(){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(n>=min(vK*1.6+.12,1.)*(1.-smoothstep(205.,320.,vZ)))discard;fin(vec3(.012)+shI(vec3(0,1,0))*.02,vW);}`});
 // in squares of 150 m, so that only those near the eye are drawn. A span is 18 corners, 48 indices
 const near=new Map();for(let i=0;i<w.n;i++){const a=(i*9+4)*4,k=Math.floor(W[a]/150)+','+Math.floor(W[a+2]/150);(near.get(k)||near.set(k,[]).get(k)).push(i);}
 for(const L of near.values()){const q=new T.BufferGeometry(),I=[],b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const k in wg.attributes)q.setAttribute(k,wg.attributes[k]);
  for(const i of L){for(let j=i*48;j<i*48+48;j++)I.push(ix[j]);for(let j=0;j<9;j++)for(let k=0;k<3;k++){const v=W[(i*9+j)*4+k];b[k]=Math.min(b[k],v);b[k+3]=Math.max(b[k+3],v);}}
  q.setIndex(I);const c=[0,1,2].map(k=>(b[k]+b[k+3])/2),R=Math.hypot(b[3]-c[0],b[4]-c[1],b[5]-c[2])+.5;q.boundingSphere=new T.Sphere(new T.Vector3(...c),R);
  const l=new T.Mesh(q,wm);l.matrixAutoUpdate=false;l.userData={o:c,r:R,f:325,bx:b,thin:1};g.add(l);}
 return{group:g,mat:m,U,wire:wm,common};}

// Finish street. Positions are centre-line metres at the existing arcade bays.
// Bake the small props into one mesh, with a shared canvas for the shop signs.
export function finishStreet(track,sh,shops,group){
 // Clear the original ground-floor shop inserts only. The pack also contains
 // the arch, pavement, hanging signs and upper floors in these same meshes.
 const startS=4401.5,endS=4493.9;
 const ref=track.pos(startS,0),ct=Math.cos(ref.th),st=Math.sin(ref.th);
 for(const mesh of group.children){
  const {s,o,sc}=mesh.userData;
  if(!o||s<4288)continue;
  const geo=mesh.geometry,p=geo.attributes.position.array,ix=geo.index.array,keep=[];
  for(let i=0;i<ix.length;i+=3){
   const a=4*ix[i],b=4*ix[i+1],c=4*ix[i+2];
   const avg=k=>(p[a+k]+p[b+k]+p[c+k])*sc/3+o[k];
   const x=avg(0)-ref.x,z=avg(2)-ref.z,along=startS+x*ct+z*st,d=Math.abs(z*ct-x*st);
   const h=avg(1)-track.at(track.y,along);
   if(along>startS&&along<endS&&d>5.2&&d<9.35&&h>.27&&h<3.86)continue;
   keep.push(ix[i],ix[i+1],ix[i+2]);
  }
  geo.setIndex(keep);
 }
 const names=['溪月咖啡','阿明豆漿','合成五金','山嵐茶舖','禾光烘焙','山城書局','福安藥房','河灣洗衣'];
 const colors=['#126682','#993523','#133653','#98291f','#a8501e','#236760','#632d44','#154c3c'];
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.textAlign='center';ctx.textBaseline='middle';
 names.forEach((name,i)=>{
  const y=i*128;ctx.fillStyle=colors[i];ctx.fillRect(0,y,512,128);
  ctx.strokeStyle='#f1cc84';ctx.lineWidth=3;ctx.strokeRect(8,y+7,496,114);
  ctx.font='900 84px "Noto Serif CJK TC",serif';ctx.fillStyle='#fff0ca';
  ctx.fillText(name,256,y+63,448);
 });
 const atlas=new T.CanvasTexture(canvas);atlas.flipY=false;atlas.anisotropy=4;
 const positions=[],normals=[],colors4=[],coords=[],indices=[];
 const block=new T.BoxGeometry(),oval=new T.SphereGeometry(1,10,7);
 const bays=[];
 for(const side of [-1,1]){
  let start=startS;
  for(const id of side<0?[0,1,4,2,3,6,5,7,5,1,3,4,0,6]:[7,5,3,1,0,2,6,4,2,7,4,1,5,3]){
   const w=shops.h[id][0];
   bays.push([side,start+w/2,id]);start+=w;
  }
 }
 for(const [side,s,id] of bays){
  const origin=track.pos(s,0),cs=Math.cos(origin.th),sn=Math.sin(origin.th);
  const world=(x,y,z)=>[origin.x+cs*x-sn*z*side,track.at(track.y,s+x)+y,origin.z+sn*x+cs*z*side];
  const put=(geo,x,y,z,w,h,d,hex,light=0,tilt=0)=>{
   const base=positions.length/3,col=new T.Color(hex);
   const a=geo.attributes.position,n=geo.attributes.normal;
   for(let i=0;i<a.count;i++){
    positions.push(...world(x+w*a.getX(i),y+h*a.getY(i)+tilt*a.getZ(i),z+d*a.getZ(i)));
    normals.push(cs*n.getX(i)-sn*side*n.getZ(i),n.getY(i),sn*n.getX(i)+cs*side*n.getZ(i));
    colors4.push(col.r,col.g,col.b,light);coords.push(-1,0);
   }
   for(const j of geo.index.array)indices.push(base+j);
  };
  const box=(...args)=>put(block,...args),ball=(...args)=>put(oval,...args);
  // Outpost shell coordinates run from the left jamb toward the right,
  // with positive Z going into the shop. Mirror the whole row across the road.
  const [w,...buffers]=shops.h[id];
  const [p,n,c,ix]=buffers.map(d=>shops.get(d)),offset=positions.length/3;
  for(let j=0,k=0;j<p.length;j+=3,k+=4){
   const depth=p[j+2]*.001,nx=-side*n[j]/127,nz=side*n[j+2]/127;
   positions.push(...world(-side*(p[j]*.001-w*.5),.175+p[j+1]*.00084,6.4+depth*.94));
   normals.push(cs*nx-sn*nz,n[j+1]/127,sn*nx+cs*nz);
   const interior=Math.min(1,Math.max(0,depth/1.55)),height=p[j+1]*.001;
   const shade=(.77-.44*interior)*(.55+.45*Math.min(1,height*2))*(1-.38*Math.max(0,Math.min(1,height-2)));
   for(let q=k;q<k+3;q++)colors4.push((c[q]/255)**2.2*shade);
   colors4.push(c[k+3]===4?.55:.52*interior);
   coords.push(-2-c[k+3],height);
  }
  for(const j of ix)indices.push(offset+j);
  const ink='#242531',color=colors[id],width=Math.min(w-.4,4.8);
  box(0,.17,7.52,w,.05,4.9,'#847565');
  box(0,1.85,9.43,w,3.4,.08,'#40352a');
  // Depth behind the storefront: staggered displays, stock and ceiling lights.
  const bay=Math.min(1.2,w*.25);
  for(const sign of [-1,1]){
   const x=sign*bay;
   box(x,2.76,7.3,1.15,.06,.24,'#ffe4b5',1.35);
   box(x,1.23,8.61,1.32,2.04,.15,'#433832');
   for(let level=0;level<3;level++){
    const y=.54+level*.54;
    box(x,y,8.32,1.34,.046,.5,'#93725a');
    for(let j=0;j<4;j++){
     const h=.16+.054*((j+level+id)%4);
     box(x-.46+.3*j,y+.025+h/2,8.21,.23,h,.19,[color,'#c7b891','#82754b','#ded4bd'][(j+id+level)%4]);
    }
   }
  }
  box(0,3.66,5.65,width,.99,.19,ink);
  box(0,4.19,5.38,width*.86,.045,.085,'#fff0cd',1.2);
  const base=positions.length/3;
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   positions.push(...world((.5-u)*side*(width-.09),4.11-v*.9,5.54));
   normals.push(sn*side,0,-cs*side);colors4.push(1,1,1,1.25);coords.push(u,(id+.012+.976*v)/8);
  }
  indices.push(base,base+1,base+2,base,base+2,base+3);
  // Sloping canvas, scalloped hem and fluorescent tube underneath.
  const strips=[1,3,4].includes(id)?13:0;
  for(let j=0;j<strips;j++){
   const x=width*((j+.5)/strips-.5),c=j%2?'#ead7a9':color;
   box(x,2.94,5.52,width/strips,.045,1.09,c,0,.41);
   box(x,2.64,4.99,width/strips,.2+.028*(j%2),.044,c);
  }
  box(0,2.82,5.74,2.6,.052,.065,'#fff2c2',2);
  if(id===1||id===3)for(const sideX of [-1,1]){
   const x=sideX*1.65;
   box(x,2.54,5.33,.018,.51,.018,ink);
    ball(x,2.16,5.33,.165,.245,.165,id%3?'#d02b12':'#ffb547',1.1);
    for(const dy of [-.222,.222])box(x,2.16+dy,5.33,.17,.056,.17,ink);
    box(x,1.82,5.33,.045,.2,.045,'#dfa342');
  }
 }
 const geo=new T.BufferGeometry();
 for(const [key,data,n] of [['position',positions,3],['normal',normals,3],['color',colors4,4],['uv',coords,2]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n));
 geo.setIndex(indices);geo.computeBoundingSphere();
 const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{...sh,signAtlas:{value:atlas}},
  vertexShader:VCOM+`in vec3 position,normal;in vec4 color;in vec2 uv;out vec3 N;out vec4 C;out vec2 U;
   void main(){N=normal;C=color;U=uv;place(position);}`,
  fragmentShader:FCOM+`in vec3 N;in vec4 C;in vec2 U;uniform sampler2D signAtlas;
   void main(){
    if(beyondRange(vW,uRange.x))discard;
    vec3 n=normalize(N),a=C.rgb;
    a*=.89+.16*vns(vW.xz*15.+vW.y*38.);
    float wall=vW.x+vW.z;
    if(U.x==-3.){
     vec2 g=vec2(wall/.25,vW.y/.09);
     g.x+=.5*mod(floor(g.y),2.);
     vec2 f=abs(fract(g)-.5);
     float mortar=max(smoothstep(.45,.49,f.x),smoothstep(.40,.49,f.y));
     a*=1.+(.2*(h21(floor(g))-.5)-.38*mortar)*(1.-smoothstep(9.,28.,distance(cameraPosition,vW)));
    }else if(U.x==-4.)a*=.72+.45*vns(vec2(wall*2.,vW.y*38.));
    else if(U.x==-5.){
     float rib=fract(U.y*9.);
     float fade=1.-smoothstep(10.,27.,distance(cameraPosition,vW));
     a*=1.+fade*(.22*cos(rib*6.283)-.53*smoothstep(.8,.99,rib));
     a+=.07*pow(max(0.,1.-abs(dot(n,normalize(cameraPosition-vW)))),3.);
    }
    else if(U.x<0.)a*=.8+.26*vns(vec2(wall*3.,vW.y*.42));
    if(U.x>=0.)a*=pow(texture(signAtlas,U).rgb,vec3(2.2));
    vec3 light=shI(n)*.76+uSunCol*max(0.,dot(n,uSunDir))*.17;
    light+=vec3(1.,.72,.42)*(.10+uEmis*.22);
    vec3 c=a*(light+C.w*(.24+uEmis*1.55)*vec3(1.,.88,.69));
    fin(c+beams(vW,n,normalize(cameraPosition-vW),a,.6),vW);
   }`});
 const mesh=new T.Mesh(geo,mat);
 mesh.userData={o:geo.boundingSphere.center.toArray(),r:geo.boundingSphere.radius};
 return mesh;
}
