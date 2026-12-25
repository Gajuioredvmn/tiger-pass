// HDR pipeline: MSAA scene -> bloom chain -> motion blur / depth of field / grade in one final pass
import * as T from '../lib/three.module.min.js';
import {HEAD} from './glsl.js';
const QV=HEAD+`in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const Q=(fs,u)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:QV,fragmentShader:HEAD+`in vec2 vU;out highp vec4 o;`+fs,uniforms:u,depthTest:false,depthWrite:false});
export class Post{
 constructor(r,samples){this.r=r;this.samples=samples;this.scene=new T.Scene();this.cam=new T.Camera();const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));this.q=new T.Mesh(g);this.q.frustumCulled=false;this.scene.add(this.q);this.mip=[];
  this.down=Q(`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 S(vec2 u){vec3 c=min(max(texture(t,u).rgb,0.),vec3(40.));return c;}void main(){vec3 a=S(vU+px*vec2(-1,-1)),b=S(vU+px*vec2(1,-1)),c=S(vU+px*vec2(-1,1)),d=S(vU+px*vec2(1,1)),e=S(vU);
   if(th>0.){vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));vec3 s=(a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1.));float l=max(s.r,max(s.g,s.b));s*=smoothstep(th*.35,th*1.6,l);o=vec4(s,1.);}else o=vec4((a+b+c+d)*.2+e*.2,1.);}`,{t:{value:null},px:{value:new T.Vector2()},th:{value:0}});
  this.up=Q(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=texture(t,vU+px*vec2(-1,0)).rgb*2.+texture(t,vU+px*vec2(1,0)).rgb*2.+texture(t,vU+px*vec2(0,1)).rgb*2.+texture(t,vU+px*vec2(0,-1)).rgb*2.+texture(t,vU+px*vec2(-1,-1)).rgb+texture(t,vU+px*vec2(1,-1)).rgb+texture(t,vU+px*vec2(-1,1)).rgb+texture(t,vU+px*vec2(1,1)).rgb;o=vec4(texture(b,vU).rgb+s/12.*k,1.);}`,{t:{value:null},b:{value:null},px:{value:new T.Vector2()},k:{value:1}});
  this.U={runoff:{value:0},weather:{value:new T.Vector4()},cabInv:{value:new T.Matrix4()},inside:{value:0},printPass:{value:0},tN:{value:null},ttl:{value:new T.Vector4(0,0,0,0)},tS:{value:null},tB:{value:null},tP:{value:null},px:{value:new T.Vector2()},ink:{value:0},shp:{value:.66},expo:{value:1},bl:{value:.06},iPV:{value:new T.Matrix4()},pPV:{value:new T.Matrix4()},cam:{value:new T.Vector3()},camF:{value:new T.Vector3()},mb:{value:0},dof:{value:new T.Vector4(0,10,.0,0)},tm:{value:0},sat:{value:1},con:{value:1},lift:{value:new T.Vector3()},tint:{value:new T.Vector3(1,1,1)},vig:{value:.35},ca:{value:0},grain:{value:.03},fade:{value:1},lb:{value:0},asp:{value:1.8},zone:{value:0},sunS:{value:new T.Vector4()},sunC:{value:new T.Vector3()},pnl:{value:new T.Vector4(0,0,0,0)},pnlS:{value:0},flash:{value:0}};
  this.fin=Q(`uniform sampler2D tS,tB,tP;uniform vec2 px;uniform float ink,shp,expo,bl,mb,tm,sat,con,vig,ca,grain,fade,lb,asp,zone,pnlS,flash;uniform mat4 iPV,pPV;uniform vec3 cam,camF,lift,tint,sunC;uniform mat4 cabInv;uniform float runoff,inside,printPass;uniform vec4 weather;uniform vec4 dof,sunS,pnl,ttl;uniform sampler2D tN;
   float hs(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
   // Wet glass is evaluated where the camera ray crosses the actual
   // sloping windshield. Both blade and clearing use the same polar angle.
   vec3 pane(vec3 c,vec2 u,vec3 rd,float z){
    vec3 d=mat3(cabInv)*rd,p=(cabInv*vec4(cam,1.)).xyz;
    vec3 normal=vec3(0.,.54,-.39);
    float k=dot(normal,vec3(0.,-.185,-1.04)-p)/max(.001,dot(normal,d));
    vec3 q=p+k*d;
    float h=(q.y+.185)/.39;
    if(k<0.||k>z+.025||abs(q.x-.27)>.82-.12*h||h<0.||h>1.)return c;
    vec2 uv=vec2(q.x,h*.666);
    float phase=fract(weather.y*.79);
    float sweep=.5-.5*cos(phase*6.283185);
    float angle=.055+sweep*1.90;
    float wiped=0.,blade=0.,trim=0.,trace=0.;
    for(int i=0;i<2;i++){
     vec2 r=uv-vec2(-.288+.744*float(i),-.022);
     float a=atan(r.y,r.x),len=length(r);
     float reach=step(.09,len)*step(len,.686);
     float hit=acos(clamp(1.-2.*(a-.055)/1.90,-1.,1.))/6.283185;
     float age=min(fract(phase-hit),fract(phase+hit));
     trace+=reach*pow(.5+.5*sin(419.*len+.67*sin(len*109.)),9.)*exp(-age*6.);
     wiped=max(wiped,reach*step(.055,a)*step(a,1.955)*(1.-smoothstep(.04,.77,age)));
     float dist=abs(a-angle)*len;
     blade=max(blade,reach*(1.-smoothstep(.005,.008,dist)));
     trim=max(trim,reach*(1.-smoothstep(.0006,.002,abs(dist-.004))));
    }
    vec2 grid=uv*vec2(67.,51.);
    float seed=hs(vec2(floor(grid.x),47.));
    grid.y+=seed*13.+runoff*(.25+seed);
    grid.y+=.25*sin(grid.x*1.7);
    vec2 cell=floor(grid);
    float id=hs(cell+3.);
    vec2 offset=fract(grid)-.5+.5*(vec2(id,hs(cell+24.))-.5);
    float radius=length(offset*vec2(1.,1.13-.42*clamp(weather.z/36.,0.,1.)));
    float strength=weather.x*(1.-.98*wiped)*smoothstep(.32,.78,id);
    float bead=(1.-smoothstep(.078,.19,radius/(.62+.58*hs(cell-4.))))*strength;
    if(bead>.01){
     vec3 lens=texture(tS,u+offset*vec2(.045,.064)).rgb;
     float glint=exp(-180.*dot(offset+vec2(.065,-.07),offset+vec2(.065,-.07)));
     c=mix(c,lens*.77+vec3(.14,.18,.21)+glint*.64,bead);
    }
    c+=vec3(.021,.032,.04)*weather.x*(1.-wiped+.52*trace*wiped);
    return mix(c,vec3(.007,.009,.012)+vec3(.065,.084,.102)*trim,blade);
   }
   vec3 agx(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
    c=A*c;c=clamp(log2(max(c,1e-10)),-12.47393,4.026069);c=(c+12.47393)/16.5;vec3 x=c,x2=x*x,x4=x2*x2;c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;return B*c;}
   vec3 S(vec2 u){vec3 c=min(max(texture(tS,u).rgb,0.),vec3(30.));return c/(1.+max(c.r,max(c.g,c.b))*.25);}
   // Sharpen within one vehicle surface. Do not borrow sky or road colour
   // at the silhouette, or pull foreground trim into the windows.
   vec3 carDetail(vec2 uv,vec3 centre,float depth){
    vec4 tap=texture(tS,uv);
    float weight=1.-smoothstep(.025,.13,abs(tap.a/depth-1.));
    vec3 sampleC=clamp(tap.rgb,0.,30.);
    sampleC/=1.+max(sampleC.r,max(sampleC.g,sampleC.b))*.25;
    return (centre-sampleC)*weight;
   }
   // Reciprocal depth is affine on a flat surface. Opposite samples
   // cancel road pitch and leave creases, wheel wells and contact shadows.
   float recess(vec2 u,vec2 offset,float z){
    float nearA=abs(textureLod(tS,u+offset,0.).a)*z-1.;
    float nearB=abs(textureLod(tS,u-offset,0.).a)*z-1.;
    vec2 d=vec2(nearA,nearB);
    vec2 range=1.-smoothstep(vec2(.075),vec2(.34),abs(d));
    float bend=dot(clamp(d,vec2(-.12),vec2(.12)),range);
    return smoothstep(.003,.055,bend)-.30*smoothstep(.01,.07,-bend);
   }
   float relief(vec2 u,float z){
    vec2 r=px*clamp(.008/px.y,2.,9.);
    float k=recess(u,vec2(r.x,0.),z)+recess(u,vec2(0.,r.y),z);
    k+=recess(u,r*1.39,z)+recess(u,vec2(r.x,-r.y)*1.39,z);
    // A second, wider pair of opposing samples darkens contact areas
    // under rails and around the dashboard. Shrink it with distance.
    float nearWeight=1.-smoothstep(9.,36.,z);
    float soft=0.;
    if(nearWeight>0.){
     vec2 span=r*clamp(4.5/(1.+z*.16),1.5,3.8);
     soft=recess(u,span*vec2(1.,.36),z)+recess(u,span*vec2(-.36,1.),z);
    }
    return 1.-clamp(k*.16+nearWeight*soft*.14,-.065,.53)*(1.-smoothstep(30.,88.,z));
   }
   void main(){vec2 u=vU;vec2 cc=(u-.5);float r2=dot(cc*vec2(asp,1.),cc*vec2(asp,1.));vec4 s0=texture(tS,u);float z=1./max(abs(s0.a),1.5e-4);float n=hs(gl_FragCoord.xy+tm*vec2(5.588,3.17));vec3 c;
    vec2 nd=u*2.-1.;vec4 a=iPV*vec4(nd,1.,1.);vec3 rd=a.xyz/a.w-cam;rd/=dot(rd,camF);vec3 wp=cam+rd*z;vec4 pp=pPV*vec4(wp,1.);vec2 v=(u-(pp.xy/pp.w*.5+.5))*mb;// Negative depth belongs to cars or cockpit geometry. Keep them sharp.
    if(s0.a<0.)v=vec2(0.);
    else{
      float edge=smoothstep(.14,.49,max(abs(cc.x),abs(cc.y)*.80));
      v*=mix(.78,1.06,edge);
    }
    float vl=length(v*vec2(asp,1.));float limit=.075;if(vl>limit)v*=limit/vl;
    float co=dof.x*clamp((z-dof.y)/max(z,.3),-1.,1.);if(s0.a<0.&&dof.w<.5)co*=.0+abs(co)/(abs(co)+.0001);float ab=abs(co);
    if(vl*float(textureSize(tS,0).x)>1.6||ab>.0012){c=S(u);float w=1.;for(int i=0;i<8;i++){float t=(float(i)+n)/8.-.5;vec2 o2=v*t;if(ab>.0012){float an=(float(i)+n)*2.39996;float rr=sqrt((float(i)+.5)/8.)*ab;o2+=vec2(cos(an)/asp,sin(an))*rr;}vec2 q=u+o2;vec4 k=texture(tS,q);float kz=1./max(abs(k.a),1.5e-4);float ok=(s0.a>=0.&&k.a<0.&&dof.x<=0.)?0.:1.;if(ab>.0012&&kz<z*.8&&dof.x*clamp((kz-dof.y)/max(kz,.3),-1.,1.)<.001)ok=.15;vec3 tap=clamp(k.rgb,0.,30.);c+=tap*(ok/(1.+max(tap.r,max(tap.g,tap.b))*.25));w+=ok;}c/=w;}
    else if(s0.a<0.){
     c=S(u);
     vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
     vec3 detail=.25*(carDetail(u-dx,c,s0.a)+carDetail(u+dx,c,s0.a)
                    +carDetail(u-dy,c,s0.a)+carDetail(u+dy,c,s0.a));
     float gain=shp*(1.+.68*smoothstep(.85,1.65,z)*(1.-smoothstep(19.,55.,z)));
     vec3 bound=min(vec3(.135),.018+.42*c);
     c=max(c+clamp(detail*gain,-bound,bound),0.);
    }
    else{c=S(u);vec3 n4=(S(u+vec2(px.x,0.))+S(u-vec2(px.x,0.))+S(u+vec2(0.,px.y))+S(u-vec2(0.,px.y)))*.25;vec3 hi=c-n4;c=max(c+clamp(hi*shp,-.10,.10),0.);if(ca>0.){vec2 d=cc*r2*ca;c.r=S(u+d).r*.6+c.r*.4;c.b=S(u-d).b*.6+c.b*.4;}}
    c=c/max(1.-max(c.r,max(c.g,c.b))*.25,.02);
    if(z<88.)c*=relief(u,z);
    c+=texture(tB,u).rgb*bl;
    if(sunS.z>0.){vec2 d=(sunS.xy-u);float vs=0.;vec2 q=u;for(int i=0;i<10;i++){q+=d/14.*(1.+n*.0)*(i==0?n:1.);vs+=step(abs(texture(tS,q).a),3.4e-4)*(1.-float(i)/12.);}float g=exp(-dot(d*vec2(asp,1.),d*vec2(asp,1.))*2.6);float halo=exp(-dot(d,d)*38.);
    c+=sunC*vs*(.145*g+.056*halo)*sunS.z;}
    vec3 surface=cross(dFdx(wp),dFdy(wp));
    if(weather.x>0.&&z>.72){
      // Broken reflections on the wet road, using the visible lights above it.
      if(s0.a>0.&&rd.y<-.055&&z<58.){
       vec3 norm=surface/max(length(surface),.000001);
       float ground=smoothstep(.89,.99,abs(norm.y))*(1.-smoothstep(1.,3.,abs(wp.y-cam.y)));
       vec2 tap=vec2(u.x+.007*(n-.5),u.y+min(.53,-rd.y*.78));
       vec3 light=texture(tS,tap).rgb;
       c+=min(vec3(1.45),max(light-.32,0.))*ground*.27*weather.x;
      }
      vec2 rain=u*vec2(192.*asp,27.);
      rain.x+=rain.y*.64;
      rain.y+=weather.y*26.+hs(vec2(floor(rain.x),13.))*16.;
      float bead=hs(floor(rain));
      float mist=step(.946,bead)*(1.-smoothstep(.025,.17,abs(fract(rain.x)-.5)))*(1.-smoothstep(.03,.43,abs(fract(rain.y)-.5)));
      c=mix(c,c*vec3(.81,.88,.95)+vec3(.033,.042,.054)+mist*.20,weather.x*smoothstep(.8,6.,z));
      if(inside>.5)c=pane(c,u,rd,z);
    }
    if(weather.w>.5&&s0.a>0.&&z>3.&&z<48.){
      float dust=smoothstep(.978,1.,hs(floor(u*vec2(510.*asp,510.)+weather.y*vec2(11.,-16.))));
      c+=dust*min(c,vec3(.53))*.28;
    }
    c*=expo;c*=1.-vig*smoothstep(.12,1.05,r2);c=max(c*tint+lift*.2,0.);
    float zl=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(zl)*vec3(.72,.92,1.18),zone*.55);
    c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.28);
    // big letters between the car and the view behind it (choosing a car)
    if(ttl.y>0.){vec4 w=texture(tN,vec2(vU.x+ttl.z,vU.y));c=mix(c,w.rgb,w.a*ttl.y*(s0.a<0.?0.:smoothstep(ttl.x,ttl.x+1.1,z)));}
    // Print ink on the outside of the turn for a fraction of a second.
    // Leave the vanishing point and the cockpit instruments in colour.
    float contour=length(vec2(dFdx(l),dFdy(l)));
    if(ink>0.&&s0.a>=0.){
      float edge=smoothstep(.13,.43,abs(cc.x))*.89;
      float line=smoothstep(.055,.26,contour);
      // A coarse 45-degree screen and a torn, stepped brush front.
      vec2 dots=fract(mat2(.71,-.71,.71,.71)*gl_FragCoord.xy/5.)-.5;
      float hatch=1.-smoothstep(.41-.30*l,.55-.30*l,length(dots));
      float paper=smoothstep(.16,.65,l)*(1.-.72*line)*(1.-.66*hatch*(1.-l));
      c=mix(c,mix(vec3(.018,.014,.02),vec3(1.,.99,.95),paper),min(1.,ink*edge*1.38));
    }
    if(printPass>0.&&s0.a>=0.)c=mix(c,vec3(dot(c,vec3(.25,.67,.08))),printPass);
    c+=(n-.5)*grain*(1.-l*.6);c+=flash;
    c*=fade;if(lb>0.){float e=smoothstep(lb-.001,lb+.001,min(u.y,1.-u.y));c*=e;}
    o=vec4(c,1.);}`,this.U);
  this.fin.uniforms.tS=this.U.tS;}
 size(w,h){this.w=w;this.h=h;const o={type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:false,stencilBuffer:false};this.rt?.dispose();this.mip.forEach(m=>{m.d.dispose();m.u?.dispose();});this.mip=[];
  this.rt=new T.WebGLRenderTarget(w,h,{...o,depthBuffer:true,samples:this.samples});let a=Math.max(8,Math.round(w/2)),b=Math.max(8,Math.round(h/2));for(let i=0;i<6;i++){this.mip.push({w:a,h:b,d:new T.WebGLRenderTarget(a,b,o),u:i<5?new T.WebGLRenderTarget(a,b,o):null});a=Math.max(4,a>>1);b=Math.max(4,b>>1);}}
 pass(m,t){this.q.material=m;this.r.setRenderTarget(t);this.r.render(this.scene,this.cam);}
 bloom(th){let s=this.rt.texture,pw=this.w,ph=this.h;const D=this.down.uniforms,U=this.up.uniforms;this.mip.forEach((m,i)=>{D.t.value=s;D.px.value.set(1/pw,1/ph);D.th.value=i?0:th;this.pass(this.down,m.d);s=m.d.texture;pw=m.w;ph=m.h;});let t=s;for(let i=this.mip.length-2;i>=0;i--){const m=this.mip[i],n=this.mip[i+1];U.t.value=t;U.b.value=m.d.texture;U.px.value.set(1/n.w,1/n.h);U.k.value=.92;this.pass(this.up,m.u);t=m.u.texture;}this.U.tB.value=t;}
 render(target){this.bloom(1.1);this.U.tS.value=this.rt.texture;this.U.px.value.set(1/this.w,1/this.h);this.U.asp.value=this.w/this.h;this.pass(this.fin,target||null);}
}
