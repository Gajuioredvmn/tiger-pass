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
  this.U={trails:{value:new T.Vector3()},tN:{value:null},ttl:{value:new T.Vector4(0,0,0,0)},tS:{value:null},tB:{value:null},tP:{value:null},px:{value:new T.Vector2()},ink:{value:0},slide:{value:0},shp:{value:.66},expo:{value:1},bl:{value:.06},iPV:{value:new T.Matrix4()},pPV:{value:new T.Matrix4()},cam:{value:new T.Vector3()},camF:{value:new T.Vector3()},mb:{value:0},dof:{value:new T.Vector4(0,10,.0,0)},tm:{value:0},sat:{value:1},con:{value:1},lift:{value:new T.Vector3()},tint:{value:new T.Vector3(1,1,1)},vig:{value:.35},ca:{value:0},grain:{value:.03},fade:{value:1},lb:{value:0},asp:{value:1.8},zone:{value:0},sunS:{value:new T.Vector4()},sunC:{value:new T.Vector3()},pnl:{value:new T.Vector4(0,0,0,0)},pnlS:{value:0},rad:{value:0},flash:{value:0},spd:{value:new T.Vector3()}};
  this.fin=Q(`uniform sampler2D tS,tB,tP;uniform vec2 px;uniform float ink,slide,shp,expo,bl,mb,tm,sat,con,vig,ca,grain,fade,lb,asp,zone,pnlS,rad,flash;uniform mat4 iPV,pPV;uniform vec3 cam,camF,lift,tint,sunC;uniform vec4 dof,sunS,pnl,ttl;uniform vec3 spd,trails;uniform sampler2D tN;
   float hs(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
   vec3 agx(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
    c=A*c;c=clamp(log2(max(c,1e-10)),-12.47393,4.026069);c=(c+12.47393)/16.5;vec3 x=c,x2=x*x,x4=x2*x2;c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;return B*c;}
   vec3 S(vec2 u){vec3 c=min(max(texture(tS,u).rgb,0.),vec3(30.));return c/(1.+max(c.r,max(c.g,c.b))*.25);}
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
    return 1.-min(.44,k*.151)*(1.-smoothstep(24.,74.,z));
   }
   void main(){vec2 u=vU;vec2 cc=(u-.5);float r2=dot(cc*vec2(asp,1.),cc*vec2(asp,1.));vec4 s0=texture(tS,u);float z=1./max(abs(s0.a),1.5e-4);float n=hs(gl_FragCoord.xy+tm*vec2(5.588,3.17));vec3 c;
    vec2 nd=u*2.-1.;vec4 a=iPV*vec4(nd,1.,1.);vec3 rd=a.xyz/a.w-cam;rd/=dot(rd,camF);vec3 wp=cam+rd*z;vec4 pp=pPV*vec4(wp,1.);vec2 v=(u-(pp.xy/pp.w*.5+.5))*mb;// Negative depth belongs to cars or cockpit geometry. Keep them sharp.
    float drag=0.,ribbon=0.;
    if(s0.a<0.)v=vec2(0.);
    else{
      float edge=smoothstep(.14,.49,max(abs(cc.x),abs(cc.y)*.80));
      float close=1.-smoothstep(8.,56.,z);
      vec2 away=u-vec2(.5+spd.z,.55);
      v*=mix(.78,1.06+slide*.82,edge);
      v+=cc*rad*r2+away*slide*edge*(.025+.072*close);
      v.x-=spd.z*slide*edge*(.16+.20*close);
      if(trails.x>.01){
       // The cockpit needs a wider quiet zone around the vanishing point.
       vec2 ray=away*vec2(asp,1.);
       float radius=length(ray);
       drag=trails.x*smoothstep(.07+.08*trails.z,.36+.13*trails.z,radius);
       float theta=atan(ray.y,ray.x+.00001);
       float lane=theta*112.;
       float seed=hs(vec2(floor(lane),4.));
       float pulse=.5+.5*sin(radius*11.-spd.y*10.+seed*37.);
       ribbon=(seed-.5)*(1.-smoothstep(.08,.48,abs(fract(lane)-.5)))*(.44+.56*pulse);
       vec2 path=ray/max(.03,radius);
       path.x-=spd.z*slide*2.;
       v=mix(v,path/vec2(asp,1.)*(.115+.15*seed+.04*close+.025*trails.y),drag);
      }
    }
    float vl=length(v*vec2(asp,1.));float limit=.075+.030*slide+.18*drag;if(vl>limit)v*=limit/vl;
    float co=dof.x*clamp((z-dof.y)/max(z,.3),-1.,1.);if(s0.a<0.&&dof.w<.5)co*=.0+abs(co)/(abs(co)+.0001);float ab=abs(co);
    if(vl*float(textureSize(tS,0).x)>1.6||ab>.0012){c=S(u);float w=1.;int taps=drag>.15?16:8;for(int i=0;i<taps;i++){float t=(float(i)+n)/float(taps)-.5;vec2 o2=v*t;if(ab>.0012){float an=(float(i)+n)*2.39996;float rr=sqrt((float(i)+.5)/float(taps))*ab;o2+=vec2(cos(an)/asp,sin(an))*rr;}vec2 q=u+o2;vec4 k=texture(tS,q);float kz=1./max(abs(k.a),1.5e-4);float ok=(s0.a>=0.&&k.a<0.&&dof.x<=0.)?0.:1.;if(ab>.0012&&kz<z*.8&&dof.x*clamp((kz-dof.y)/max(kz,.3),-1.,1.)<.001)ok=.15;vec3 tap=clamp(k.rgb,0.,30.);c+=tap*(ok/(1.+max(tap.r,max(tap.g,tap.b))*.25));w+=ok;}c/=w;}
    else{c=S(u);vec3 n4=(S(u+vec2(px.x,0.))+S(u-vec2(px.x,0.))+S(u+vec2(0.,px.y))+S(u-vec2(0.,px.y)))*.25;vec3 hi=c-n4;c=max(c+clamp(hi*shp,-.10,.10),0.);if(ca>0.){vec2 d=cc*r2*ca;c.r=S(u+d).r*.6+c.r*.4;c.b=S(u-d).b*.6+c.b*.4;}}
    c=c/max(1.-max(c.r,max(c.g,c.b))*.25,.02);
    if(z<74.)c*=relief(u,z);
    c+=texture(tB,u).rgb*bl;
    if(sunS.z>0.){vec2 d=(sunS.xy-u);float vs=0.;vec2 q=u;for(int i=0;i<10;i++){q+=d/14.*(1.+n*.0)*(i==0?n:1.);vs+=step(abs(texture(tS,q).a),3.4e-4)*(1.-float(i)/12.);}float g=exp(-dot(d*vec2(asp,1.),d*vec2(asp,1.))*2.6);float halo=exp(-dot(d,d)*38.);
    c+=sunC*vs*(.105*g+.038*halo)*sunS.z;}
    c*=expo;c*=1.-vig*smoothstep(.12,1.05,r2);c=max(c*tint+lift*.2,0.);
    float zl=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(zl)*vec3(.72,.92,1.18),zone*.55);
    c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.28);
    c=clamp(c+drag*ribbon*.48,0.,1.);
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
      vec2 q=cc-vec2(spd.z,.05);
      float lane=(q.y+slide*q.x*q.x*.67)/max(.12,abs(q.x));
      float pen=lane*43.;
      float seed=hs(vec2(floor(pen),floor(tm*12.)));
      float taper=smoothstep(.15+.19*seed,.48,abs(q.x));
      float scratch=1.-smoothstep(.02,.05+.29*taper,abs(fract(pen)-.5));
      edge*=.76+.24*seed;
      float paper=smoothstep(.16,.65,l)*(1.-.72*line)*(1.-.66*hatch*(1.-l));
      paper=mix(paper,step(.59,seed),taper*scratch);
      c=mix(c,mix(vec3(.018,.014,.02),vec3(1.,.99,.95),paper),min(1.,ink*edge*1.38));
    }
    // air tearing past the edges of the picture at speed
    if(spd.x>.01 && abs(u.x-.5)>.20){
      // Fixed rays with moving tips. Keep the driving line and both cars clear.
      vec2 q=u-vec2(.5+spd.z,.55);
      float ray=atan(q.y,q.x*asp)*38.;
      float id=floor(ray);
      vec2 rnd=fract(sin(id*vec2(47.1,91.7))*vec2(9631.1,4375.5));
      float phase=fract(spd.y*(1.6+rnd.x*1.9)+rnd.y);
      float r=length(q*vec2(1.9,1.45));
      float tip=.43+.76*phase;
      float stroke=smoothstep(tip,tip+.38,r)*(1.-smoothstep(tip+.41,tip+.65,r));
      float width=(.04+.18*rnd.x)*stroke;
      float line=1.-smoothstep(width,width+.065,abs(fract(ray)-.5));
      float mask=smoothstep(.20,.49,abs(u.x-.5))*step(0.,s0.a);
      float fade=smoothstep(0.,.18,phase)*(1.-smoothstep(.75,1.,phase));
      c=mix(c,mix(vec3(.80,.92,1.),vec3(1.,.47,.18),step(.91,rnd.y)),
            .62*spd.x*mask*fade*line*stroke);
    }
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
