// 虎口車業, the workshop at the foot of the pass: a tin roof, six double tubes, a pair of roller axles in the floor. The car stands at its origin, nose to the door.
// The light in it was worked out beforehand, twice: once for the tubes, once for the day outside; here the two are mixed to the hour. What moves: rollers, fan, straps,
// the screen on the desk and the board with the times.
import * as T from '../lib/three.module.min.js';
import {parsePack,fetchBuf} from './pack.js';import {VCOM,FCOM} from './glsl.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v;
/** the tubes' colour and strength; for every hour: the day through the door, the yard, how wide the eye opens */
const LAMP=[8.6,8.35,7.7],HOURS={day:{sky:[5.6,6.1,6.6],street:1.55,exp:1.02,key:.55},dusk:{sky:[2.1,1.10,.62],street:1.0,exp:1.10,key:.42},night:{sky:[.050,.075,.15],street:.55,exp:1.18,key:.36}};
const PARK=[4.9,0,-3.9],BLOW=[3.62,0,0];
export class Shop{
 constructor(v){this.v=v;this.on=false;this.ready=null;this.w=0;this.fan=0;this.fk=0;this.tie=0;}
 /** everything the room needs, fetched the first time somebody drives in */
 load(prog){return this.ready||(this.ready=this.build(prog).catch(e=>{this.ready=null;throw e;}));}
 async build(prog){let got=0;const N=1.02e6,P=n=>{got+=n;prog&&prog(Math.min(.95,got/N));};const v=this.v,sh=v.sh,names=['day','dusk','night'];
  const[b,...im]=await Promise.all([fetchBuf('data/shop/shop.png',P),...['data/shop/sign.webp',...names.map(k=>`data/shop/yard_${k}.webp`)].map(u=>fetchBuf(u,P).then(b=>createImageBitmap(new Blob([b],{type:'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'})))]);
  const pk=parsePack(b),H=this.h=pk.h,tex=(i,an=4)=>{const t=new T.Texture(i);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=an;t.needsUpdate=true;return t;};
  this.yard={};names.forEach((k,i)=>this.yard[k]=tex(im[i+1],1));
  const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const t=new T.CanvasTexture(c);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;return{c,x:c.getContext('2d'),t};};this.board=cv(720,410);this.crt=cv(256,192);
  this.cube=new T.WebGLCubeRenderTarget(v.qn==='low'?128:256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});this.mips=Math.log2(this.cube.width)-1.2;
  const U=this.U=Object.assign({},sh,{uM0:{value:H.m0},uM1:{value:H.m1},uLa:{value:new T.Vector3(...LAMP)},uDay:{value:new T.Vector3()},uAt:{value:tex(im[0],8)},uBo:{value:this.board.t},uScr:{value:this.crt.t},uYd:{value:this.yard.day},uYk:{value:1},uA:{value:v.vt.arrA},uN:{value:v.vt.arrN},uAx:{value:1.25},uRoom:{value:null},uRm:{value:0},uCap:{value:0},uTb:{value:H.fix.map(f=>new T.Vector3(...f))},uBody:{value:[new T.Vector4(),new T.Vector4(),new T.Vector4(),new T.Vector4()]},uTint:{value:new T.Vector3()},uPit:{value:0}});
  const mat=(move,extra='')=>new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec4 position;in vec4 aN;in vec4 aC;in vec2 aU;in vec4 aL;out vec4 vN;out vec3 vC;out vec2 vU;out vec4 vL;out vec3 vO;flat out int vM;
   void main(){vM=int(position.w+.5);vN=vec4(mat3(modelMatrix)*aN.xyz,aN.w);vC=aC.rgb;vU=aU;vL=aL;vO=position.xyz*length(modelMatrix[0].xyz);place((modelMatrix*vec4(position.xyz,1.)).xyz);}`,fragmentShader:FCOM+(move?'#define MOVE\n':'')+FS});
  const geo=l=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pk.get(l.p),4));g.setAttribute('aN',new T.BufferAttribute(pk.get(l.n),4,true));g.setAttribute('aC',new T.BufferAttribute(pk.get(l.c),4,true));g.setAttribute('aU',new T.BufferAttribute(pk.get(l.u),2,true));g.setAttribute('aL',new T.BufferAttribute(pk.get(l.l),4,true));g.setIndex(new T.BufferAttribute(pk.get(l.i),1));return g;};
  const still=mat(0),moves=mat(1),part=(k,m,par)=>{const h=new T.Group();for(const l of H.parts[k]){const q=new T.Mesh(l.geo||(l.geo=geo(l)),m);q.scale.setScalar(l.sc);q.frustumCulled=false;q.layers.enable(1);h.add(q);}par.add(h);return h;};
  const g=this.g=new T.Group();part('room',still,g);part('deck',still,g);this.ax=[part('axle',still,g),part('axle',still,g)];this.rolls=[0,1,2,3].map(()=>part('roll',moves,g));this.fanG=part('fan',still,g);this.blade=part('blade',moves,this.fanG);this.blade.position.set(-.03,.62,0);
  // the picture of the road outside
  const yd=new T.Mesh(new T.PlaneGeometry(27,13.5),new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec3 position;in vec2 uv;out vec2 vU;void main(){vU=uv;place((modelMatrix*vec4(position,1.)).xyz);}`,fragmentShader:FCOM+`uniform sampler2D uYd;uniform float uYk;in vec2 vU;void main(){vec3 c=textureLod(uYd,vec2(vU.x,1.-vU.y),1.6).rgb;oC=vec4(c*uYk*1.25,1./vZ);}`}));yd.rotation.y=-Math.PI/2;yd.position.set(13.9,1.62,0);yd.layers.enable(1);yd.frustumCulled=false;g.add(yd);
  // four straps from the hooks under the car to eyes in the floor
  this.straps=[0,1,2,3].map(()=>{const q=new T.Mesh(new T.BoxGeometry(1,.003,.046),new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec3 position;in vec3 normal;in vec2 uv;out vec3 vP;out vec3 vK;void main(){vP=position;vK=normalize(mat3(modelMatrix)*normal);place((modelMatrix*vec4(position,1.)).xyz);}`,fragmentShader:FCOM+`in vec3 vP;in vec3 vK;void main(){float w=vP.z/.023,s=step(.72,abs(w));vec3 a=mix(vec3(.62,.17,.012),vec3(.03),s*.8);float b=.86+.14*sin(vP.x*900.);if(abs(vP.x-.18)<.035)a=vec3(.20,.21,.22);oC=vec4(a*b*shI(vK)*1.1,1./vZ);}`}));q.frustumCulled=false;q.visible=false;g.add(q);return q;});
  // what they hold on to: a steel plate let into the slab, a ring in it
  {const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec3 position;in vec3 normal;out vec3 vK;void main(){vK=normalize(mat3(modelMatrix)*normal);place((modelMatrix*vec4(position,1.)).xyz);}`,fragmentShader:FCOM+`in vec3 vK;void main(){vec3 n=normalize(vK),V=normalize(cameraPosition-vW),R=reflect(-V,n);float w=vns(vW.xz*60.);float rs=smoothstep(.45,.8,vns(vW.xz*31.+vW.y*40.));vec3 c=mix(vec3(.105,.11,.112),vec3(.075,.045,.028),rs*.7)*(.6+.6*w)*shI(n)+vec3(.30)*shI(R)*(1.-.7*rs)*(.22+.6*pow(1.-clamp(dot(n,V),0.,1.),5.));oC=vec4(c*carAO(vW),1./vZ);}`}),pl=new T.CylinderGeometry(.075,.078,.008,28),rg=new T.TorusGeometry(.036,.0075,10,26);
   this.eyes=[0,1,2,3].map(()=>{const h=new T.Group(),a=new T.Mesh(pl,m),b=new T.Mesh(rg,m);a.position.y=.004;b.position.y=.036;b.rotation.z=.5;for(const q of[a,b]){q.frustumCulled=false;q.layers.enable(1);h.add(q);}g.add(h);return h;});}
  g.updateMatrixWorld(true);this.den=new T.Scene();this.den.matrixWorldAutoUpdate=false;await new Promise(r=>setTimeout(r,0));prog&&prog(1);return this;}
 /** drive in: the hour decides what comes through the door */
 enter(tod){const v=this.v,sh=v.sh,h=HOURS[tod]||HOURS.night,U=this.U,H=this.h;this.on=true;this.hour=tod;this.h0=h;U.uDay.value.set(...h.sky);U.uYd.value=this.yard[tod]||this.yard.night;U.uYk.value=h.street;
  const L=LAMP;sh.uSH.value.forEach((q,i)=>q.set(...[0,1,2].map(c=>(H.sh0[i][c]+H.sht[i][c])*L[c]+H.sh1[i]*h.sky[c])));
  sh.uSunDir.value.set(.30,.90,.32).normalize();sh.uSunCol.value.set(1,.97,.90).multiplyScalar(h.key);sh.uLmSel.value.set(0,0,0,0);sh.uLampK.value.set(0,0,0);sh.uNight.value=.84;sh.uEmis.value=1;sh.uFog.value.set(0,1e6,0,0);sh.uSea.value.set(-999,1,0,0);sh.uLayC.value.w=0;sh.uSnow.value=0;sh.uRain.value=sh.uCast.value=0;sh.uWeather.value.set(0,0);sh.uTs.value.w=0;
  const P=v.post.U;P.sat.value=1.08;P.con.value=1.06;P.lift.value.set(.002,.003,.004);P.tint.value.set(1.0,1.0,.99);P.bl.value=.085;P.expo.value=h.exp;this.place(false);this.shoot();v.cut=true;}
 leave(){this.on=false;for(const c of this.v.cars)if(c)c.u.uOpt.value.w=0;const v=this.v;v.sh.uTs.value.w=1;v.tod(v.todN,v.cast);v._cl=null;v.cut=true;}
 /** set the machine to this car: the axles slide to hers, the rollers up to her tyres. blow: the fan stands in front of the grille */
 place(blow){const c=this.v.cars[0];if(!c)return;const G=c.geo,U=this.U;U.uAx.value=G.ax;this.ax[0].position.x=G.ax;this.ax[1].position.x=-G.ax;const y=G.R-Math.sqrt((G.R+.16)**2-.18**2);this.rolls.forEach((r,i)=>{r.position.set((i<2?1:-1)*G.ax+(i%2?.18:-.18),y,0);});const f=blow?BLOW:PARK;this.fanG.position.set(...f);this.fanG.rotation.y=blow?0:.55;
  // two boxes that stand for the car where the floor mirrors her
  const L=c.d&&c.id?SIZE[c.id]:SIZE.tsubame,B=U.uBody.value;this.eyes.forEach((e,i)=>{const f=i<2?1:-1,s=i%2?1:-1;e.position.set(f*(L[0]*.5+.92),0,s*.86);e.rotation.y=f*s*-.45+(f<0?Math.PI:0);});B[0].set(0,.55,0,0);B[1].set(L[0]*.5-.06,.29,L[1]*.5-.03,0);B[2].set(L[3],L[2]*.5+.42,0,0);B[3].set(.92,L[2]*.5-.42,L[1]*.5-.26,0);const p=c.u.uPaint.value;U.uTint.value.set(p.x,p.y,p.z);this.g.updateMatrixWorld(true);}
 /** one picture of the empty room all round, for the paint, the chrome and the glass */
 shoot(){const r=this.v.r,cc=this.v.rig.cc,D=this.den,U=this.U;U.uCap.value=1;U.uRoom.value=null;const par=this.g.parent;D.children=[this.g];const f0=this.fanG.visible;cc.position.set(0,.95,0);cc.updateMatrixWorld(true);for(let f=0;f<6;f++){const c=cc.children[f];r.setRenderTarget(this.cube,f);r.setClearColor(0,1);r.clear(true,true,false);c.matrixWorldInverse.copy(c.matrixWorld).invert();r.render(D,c);}this.fanG.visible=f0;D.children=[];this.g.parent=par;U.uCap.value=0;U.uRoom.value=this.cube.texture;U.uRm.value=this.mips;}
 /** how the car stands here: level, on her four wheels. st as for step, and pit, bob (m), lamps */
 stand(c,st={}){const sp=c.sp,w=[0,1,2,3].map(i=>{const on=i<2?st.front:st.rear;return{y:0,load:3400+(st.tie||0)*1200,spin:on?st.spin||0:0,om:on?st.om||0:0};}),L=st.head||0;return{x:0,y:c.zcg,z:0,hcg:c.zcg,psi:0,pit:st.pit||0,rol:st.rol||0,steer:0,steerIn:0,s:0,d:0,th:0,spd:0,rpm:st.rpm||0,drop:(sp.drop||0)+(st.bob||0),camber:.03+(sp.tune?.susp||0)*.014,w,shiftA:0,shiftB:0,hand:0,headOn:L>.1,head:L,pos:st.pos||0,tail:st.pos||0,brake:st.brake||0,turnL:0,turnR:0,rev:0,fog:0,glow:0};}
 /** st: {om: wheels (rad/s), front, rear: which axle is driven, blow 0…1, tie 0…1} */
 step(dt,st={}){const c=this.v.cars[0],G=c&&c.geo;if(!G)return;const om=(st.om||0)*G.R/.16;this.w=(this.w+om*dt)%6.283185;this.rolls.forEach((r,i)=>{const on=i<2?st.front:st.rear;r.rotation.z=on?this.w:0;});this.fk+=((st.blow||0)-this.fk)*Math.min(1,dt*1.2);this.fan=(this.fan+this.fk*dt*46)%6.283185;this.blade.rotation.x=this.fan;
  const t=this.tie=st.tie||0;this.straps.forEach((q,i)=>{q.visible=t>.02;if(!q.visible)return;const f=i<2?1:-1,s=i%2?1:-1,L=SIZE[c.id]||SIZE.tsubame,a=[f*(L[0]*.5-.16),.235,s*.40],b=[f*(L[0]*.5+.90),.050,s*.85],e=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];const d=[e[0]-a[0],e[1]-a[1],e[2]-a[2]],n=Math.hypot(...d)||1;q.position.set((a[0]+e[0])/2,(a[1]+e[1])/2,(a[2]+e[2])/2);q.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),new T.Vector3(d[0]/n,d[1]/n,d[2]/n));q.scale.set(n,1,1);});this.g.updateMatrixWorld(true);}
}
/** length, width, height, middle of the cabin */
const SIZE={tsubame:[4.215,1.655,1.300,-.30],kitsune:[4.520,1.755,1.265,-.30],okami:[4.600,1.795,1.345,-.30],shihu:[4.060,1.690,1.345,-.45],mikado:[4.285,1.760,1.230,-.30],rusa:[4.380,1.745,1.410,-.25]};
const FS=`
uniform sampler2D uAt,uBo,uScr;uniform sampler2DArray uA,uN;uniform float uM0,uM1,uAx,uRm,uCap,uPit;uniform vec3 uLa,uDay,uTb[6],uTint;uniform vec4 uBody[4];uniform samplerCube uRoom;
in vec4 vN;in vec3 vC;in vec2 vU;in vec4 vL;in vec3 vO;flat in int vM;
// the picture was taken from the middle of the room: bend the ray to where it meets the walls
vec3 room(vec3 P,vec3 R,float l){if(uCap>.5)return vec3(0.);vec3 a=(vec3(6.6,4.4,5.4)-P)/R,b=(vec3(-6.3,-.2,-5.4)-P)/R;vec3 m=max(a,b);float t=min(m.x,min(m.y,m.z));return min(textureLod(uRoom,P+R*t-vec3(0.,.95,0.),l*uRm).rgb,vec3(14.));}
// does the ray meet the car on its way up? near 1 well inside the box, soft at its edges with distance
float box(vec3 P,vec3 R,vec4 c,vec4 h,out float t){vec3 k=1./R,n=(c.xyz-P)*k,e=abs(k)*h.xyz,a=n-e,b=n+e;float t0=max(max(a.x,a.y),a.z),t1=min(min(b.x,b.y),b.z);t=max(t0,0.);return smoothstep(-.10,.22,t1-t0)*step(0.,t1);}
// six double tubes in a polished floor
float tubes(vec3 P,vec3 R,float ro){float s=0.;for(int i=0;i<6;i++){float t=(uTb[i].y-P.y)/max(R.y,.02);vec2 d=abs(P.xz+R.xz*t-uTb[i].xz)-vec2(.60,.066);float w=.022+ro*ro*t*.95;s+=smoothstep(w,-w,d.x)*smoothstep(w,-w,d.y)*min(1.,.075/(w*.55+.02));}return s;}
void main(){
 vec3 n=normalize(vN.xyz),V=normalize(cameraPosition-vW);if(!gl_FrontFacing)n=-n;vec3 N=n;vec3 a=pow(vC,vec3(2.2));float ro=vN.w,f0=.04,met=0.,cc=0.;vec3 em=vec3(0.);vec2 u=vU;
#ifdef MOVE
 vec3 E=shI(N)*(.35+.65*smoothstep(-.25,.10,vW.y));
#else
 vec3 E=vL.rgb*vL.rgb*uM0*uLa+vL.a*vL.a*uM1*uDay;
#endif
 float n1=vns(vW.xz*1.3+vW.y*2.1),n2=vns(vW.xz*6.+vW.y*9.),n3=vns(vW.zx*23.+vW.y*31.);
 if(vM==15){oC=vec4(vec3(1.,.985,.93)*13.,1./vZ);return;}
 if(vM==14){vec3 c=uDay*(.62+.30*n1)*vec3(.98,1.,.90)+E*a*.55;oC=vec4(c,1./vZ);return;}
 if(vM==5){oC=vec4(a*(3.+1.5*sin(uTime*3.+vW.x*9.)*step(.9,a.r)*step(a.g,.3)),1./vZ);return;}
 if(vM==12){vec3 t=texture(uScr,vec2(u.x,1.-u.y)).rgb;float sl=.82+.18*sin(vW.y*2600.);em=t*sl*1.9;a=vec3(.02);ro=.12;cc=1.;}
 else if(vM==11){a=texture(uBo,vec2(1.-u.x,u.y)).rgb;ro=.22;cc=.6;}
 else if(vM==4){a=texture(uAt,u).rgb;a*=.90+.12*n2;}
 else if(vM==9){vec3 t=texture(uAt,u).rgb;em=t*vec3(1.,.97,.90)*1.20;a=t*.4;ro=.2;cc=.7;}
 else if(vM==3||vM==7||vM==10||vM==13){
  vec3 dx=dFdx(vW),dy=dFdy(vW);vec2 q=u*16.,ux=dFdx(q),uy=dFdy(q);float dt=ux.x*uy.y-ux.y*uy.x;dt=abs(dt)<1e-9?1e-9:dt;vec3 tu=normalize((dx*uy.y-dy*ux.y)/dt+vec3(1e-6)),tv=normalize((dy*ux.x-dx*uy.x)/dt+vec3(1e-6));vec2 fw=abs(ux)+abs(uy);
  if(vM==3){// folded sheet: flat, flank, flat, flank; dust on the ledges, rust where the screws let the rain in
   float k=1.-sat(fw.x/.19*1.7-.45),p=fract(q.x/.19),s=smoothstep(.30,.36,p)*(1.-smoothstep(.44,.50,p))-smoothstep(.80,.86,p)*(1.-smoothstep(.94,1.,p));N=normalize(N+tu*s*.85*k);a*=1.-.16*abs(s)*k;a*=.86+.20*n1;float ru=smoothstep(.62,.90,vns(vec2(q.x*2.1,vW.y*.9+vW.x))*.62+n2*.30);a=mix(a,vec3(.20,.085,.035),ru*.55);ro=mix(ro,.85,ru);f0=.06;E*=1.+.30*s*k*sign(N.y+.001)*.0;}
  else if(vM==7){// painted twice, green below, white above; the shoulder of every car that ever turned here left something
   vec2 w=abs(n.x)>.5?vW.zy:vW.xy;vec3 t=texture(uA,vec3(w/1.9,0.)).rgb;float lum=dot(t,vec3(.33))*3.1;float gr=smoothstep(.886,.880,vW.y);a=mix(a*.93,vec3(.085,.215,.185),gr);a*=mix(1.,lum,.40);a=mix(a,vec3(.03,.07,.062),(1.-smoothstep(.006,.010,abs(vW.y-.893)))*.8);
   float d=smoothstep(.34,.0,vW.y+n2*.10);a*=1.-.50*d;float sc=smoothstep(.72,.90,vns(vec2(w.x*2.3,w.y*17.)))*smoothstep(1.0,.4,vW.y);a=mix(a,vec3(.40,.39,.36),sc*.35);ro=mix(.42,.80,.5*n1+.5*sc);cc=.25*gr;}
  else if(vM==10){// checker plate, windows where the wheels stand
   if(abs(abs(vW.x)-uAx)<.392&&abs(abs(vW.z)-.72)<.300)discard;vec2 g=vW.xz/.034,c=floor(g),f=fract(g)-.5;float od=mod(c.x+c.y,2.);vec2 e=od>.5?vec2(f.x+f.y,f.x-f.y):vec2(f.x-f.y,f.x+f.y);e*=.7071;vec2 fg=fwidth(vW.xz);float k=1.-smoothstep(.10,.34,(fg.x+fg.y)/.034),h=smoothstep(.15,.09,abs(e.x))*smoothstep(.46,.36,abs(e.y));N=normalize(N+vec3((od>.5?1.:1.)*sign(e.x),0.,(od>.5?1.:-1.)*sign(e.x))*smoothstep(.02,.12,abs(e.x))*h*.55*k);
   a=mix(a*.62,a*1.5,h*k*.7+.3*(1.-k));a*=.72+.45*n1;float wr=smoothstep(.45,.75,n2*.6+n1*.4);a=mix(a,vec3(.07,.06,.052),wr*.5);ro=mix(.30,.62,wr);met=.65;}
  else{// knurled steel, polished where the tyres run
   vec2 g=q/.0115;float k=1.-smoothstep(.16,.46,(fw.x+fw.y)/.0115),h=max(sin((g.x+g.y)*3.14159),sin((g.x-g.y)*3.14159));N=normalize(N+(tu*cos((g.x+g.y)*3.14159)+tv*cos((g.x-g.y)*3.14159))*.30*k);a*=.80+.35*smoothstep(.2,1.,h)*k;float rn=smoothstep(.16,.08,abs(abs(vW.z)-.72)-.03);a=mix(a,vec3(.045),rn*.55*vns(vec2(q.x*9.,q.y*3.)));ro=.36;met=.8;}}
 else if(vM==2){// the slab: poured, sealed, driven on for thirty years
  vec3 t=texture(uA,vec3(vW.xz/2.6,0.)).rgb,t2=texture(uA,vec3(vW.zx/7.3+.31,0.)).rgb;float g1=dot(t,vec3(.333))*3.2,g2=dot(t2,vec3(.333))*3.2;a=vec3(.150,.158,.150)*mix(1.,g1,.34)*mix(1.,g2,.42);a*=.84+.26*n1;
  float seam=1.-smoothstep(.004,.009,min(abs(fract(vW.x/3.15+.5)-.5)*3.15,abs(fract(vW.z/3.6+.5)-.5)*3.6));a*=1.-.75*seam;
  float oil=smoothstep(.60,.80,vns(vW.xz*.9+3.7)*.62+n2*.28+n3*.10)*smoothstep(.3,2.2,length(vW.xz*vec2(.55,1.)-vec2(.2,2.6)));a=mix(a,a*vec3(.20,.18,.16),oil*.85);
  // tyre marks from the door to the rollers, a border of black and yellow round the pit
  float mk=smoothstep(.13,.07,abs(abs(vW.z+.03*sin(vW.x*.9))-.735))*smoothstep(1.9,2.6,vW.x)*(.45+.55*vns(vec2(vW.x*1.4,vW.z*30.)));a*=1.-.62*mk;
  vec2 b=abs(vW.xz)-vec2(1.985,1.195);float bd=max(b.x,b.y),wear=smoothstep(.36,.62,n2*.55+n3*.25+n1*.2);if(bd>0.&&bd<.125){float s=step(.5,fract((vW.x*sign(vW.z)*(b.y>b.x?1.:-1.)+vW.z)/.155));vec3 y=mix(vec3(.62,.37,.018),vec3(.022),s);a=mix(y*(.8+.3*n1),a,wear*.55);}
  ro=clamp(.09+.20*smoothstep(.40,.85,n1)+.30*seam+.18*mk+.10*n3*n2-.04*oil,.07,.8);cc=1.;}
 else if(vM==16){vec3 t=texture(uA,vec3(vW.xz/2.2,8.)).rgb;a=t*.85;ro=.9;E=mix(E,uDay*.34+uLa*.012,smoothstep(6.6,11.5,vW.x));float e=smoothstep(12.2,13.7,vW.x);vec3 c=a*E;oC=vec4(mix(c,uDay*.05,e*.6),1./vZ);return;}
 else if(vM==1){met=.9;a*=.92+.12*n2;}
 else if(vM==8){cc=1.;}
 else if(vM==6){ro=.92;f0=.03;a*=.8+.4*n2;}
 else a*=.90+.16*n1;
 // light: what was baked, less where the car stands in its way
 float sh=1.;
 if(uCap<.5&&vW.y<.32){float ca=carAO(vW);sh=ca*mix(.72,1.,carShadow(vW+n*.01));if(vM==2||vM==10)E*=sh;else E*=mix(1.,sh,.6);}
 vec3 c=a*E*(1.-met*.82);
 vec3 R=reflect(-V,N);float nv=clamp(dot(N,V),.001,1.),fr=pow(1.-nv,5.);
 if(uCap<.5){
  if(vM==2){// the floor mirrors tubes, door and car; the rougher the patch, the softer
   vec3 Rf=R;float t0,t1;float h0=box(vW,Rf,uBody[0],uBody[1],t0),h1=box(vW,Rf,uBody[2],uBody[3],t1),hh=max(h0,h1*.92),soft=1./(1.+ro*6.*min(h0>h1?t0:t1,3.));vec3 r=room(vW,Rf,.10+ro*1.05)*.85+vec3(1.,.985,.93)*tubes(vW,Rf,ro)*11.;vec3 cr=(uTint*.55+.02)*shI(normalize(vec3(-Rf.x,.25,-Rf.z)))*.9;r=mix(r,cr,hh*mix(.55,.96,soft));float F=.050+.85*fr;c+=r*F*(1.-ro*.75)*mix(.55,1.,sh);}
  else{float F=f0+(max(1.-ro,f0)-f0)*fr;vec3 r=room(vW,R,ro*1.05);c+=r*mix(vec3(F)*(1.-ro*.6),a*1.05,met)*mix(.5,1.,sh);if(cc>0.)c+=room(vW,R,.10)*cc*(.035+.75*fr);}}
 else c+=a*met*E*.9;
 c+=em;oC=vec4(min(max(c,0.),vec3(40.)),1./vZ);}
`;
