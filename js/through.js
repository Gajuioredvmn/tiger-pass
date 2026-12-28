// 換地方不切畫面：兩條路中間挖一條真的隧道。車子開進去，外面的那條路收掉、下一條路在外面鋪好，開出來就到了
// From one road to the next without a cut. The two roads are joined by a real tunnel (tools: thru.py): its lining, lamps and fans, and a track that overlaps both roads by some sixty metres. Deep inside nothing of either road can be seen; there the one is cleared away and the other one laid.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {Track,trackFromPack} from './track.js'
import {Line} from './ai.js'
/** which end of which road (0: where its numbers begin) runs into which tunnel */
export const LINK={nfa:{1:'nfa_sh'},suhua:{0:'nfa_sh'}}
const ROAD={nfa:'nfa',sh:'suhua'}
export const linksOf=id=>Object.values(LINK[id]||{}).map(n=>`data/thru/${n}.png`)
export const GAP=15,FIRST=6,LAMP=54
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
/** how far into the bore the daylight reaches */
const SPILL=8
const VS=VCOM+`in vec3 position;in vec4 aN;in vec4 aS;in vec4 aC;uniform float uTh[96];uniform vec4 uAB;out vec3 vN;out vec4 vS;out vec4 vC;out vec2 vT;
void main(){vN=aN.xyz;vS=aS;vC=aC;float q=clamp((aS.x-uAB.x)/uAB.z,0.,94.99);int i=int(q);float a=mix(uTh[i],uTh[i+1],q-float(i));vT=vec2(cos(a),sin(a));place((modelMatrix*vec4(position,1.)).xyz);}`
const FS=FCOM.replace('if(uNight<.01)return c;','')+`in vec3 vN;in vec4 vS;in vec4 vC;in vec2 vT;uniform sampler2DArray uA,uN;uniform vec4 uAB,uHW;
const vec3 SOD=vec3(1.,.56,.215);
vec3 toW(vec3 l){return vec3(vT.x*l.x-vT.y*l.y,l.z,vT.y*l.x+vT.x*l.y);}
void main(){float s=vS.x,d=vS.y,h=vS.z;int part=int(vS.w+.5);vec3 n=normalize(vN),V=cameraPosition-vW;float dist=length(V);V/=dist;if(part==3&&dot(n,V)<0.)n=-n;
 vec3 N=n,a;float ro=.8,f0=.04,ao=1.;vec3 em=vec3(0.);float hw=mix(uHW.x,uHW.y,smoothstep(uAB.x+20.,uAB.y-60.,s)),ad=abs(d);
 float n1=vns(vec2(s*.21,d*.5+h*.45)),n2=vns(vec2(s*1.7,h*2.3+d*1.9)),n3=vns(vec2(s*.55,3.1));
 if(part==0){vec2 p=vec2(d,s);a=texture(uA,vec3(p/2.6,8.)).rgb;vec3 q=texture(uN,vec3(p/2.6,8.)).rgb;float mg=texture(uA,vec3(p/11.+.3,9.)).g*9.;a*=mix(.72,1.30,sat(mg))*(.86+.28*n1)*.92;
  float wt=exp(-pow((ad-1.02)/.30,2.))+exp(-pow((ad-2.62)/.30,2.));a*=1.-.20*wt;ro=mix(.80,q.z,.35)-.16*wt;N=normalize(n+toW(vec3((q.y-.5)*.7,(q.x-.5)*.7,0.)));
  float fw=fwidth(d)+.004,wear=.62+.38*smoothstep(.25,.62,n2*.6+n1*.4);float mid=(1.-smoothstep(.055,.055+fw,abs(ad-.115)));float side=1.-smoothstep(.075,.075+fw,abs(ad-(hw-.34)));
  a=mix(a,vec3(.62,.36,.035),mid*wear);a=mix(a,vec3(.58,.57,.53),side*wear);ro=mix(ro,.55,max(mid,side)*wear);
  /* studs in the middle: they throw the headlights back */vec2 st=vec2(fract(s/6.)*6.-3.,d);if(abs(st.x)<.075&&ad<.055){a=vec3(.75,.55,.12);em+=vec3(1.,.62,.10)*.05;ro=.3;}
  ao=mix(.55,1.,smoothstep(0.,.5,hw-ad));}
 else if(part==1){vec2 u=vec2(s,d+h)/2.2;a=texture(uA,vec3(u,0.)).rgb*2.3*(.8+.3*n2);/* kerb stones, every second one painted */float k=step(.5,fract(s/2.));if(abs(n.y)<.5)a=mix(a,mix(vec3(.55,.36,.02),vec3(.045),k),.80*smoothstep(.2,.5,n2+.2));a*=1.-.7*exp(-pow((fract(s)-.5)/.012,2.));ao=.62;ro=.85;}
 else if(part==2){vec2 u=vec2(s,h<4.2?h:h+ad*.6)/2.2;vec3 t=texture(uA,vec3(u,0.)).rgb,q=texture(uN,vec3(u,0.)).rgb-.5;a=t*2.75*vec3(1.,.985,.95);N=normalize(n+(toW(vec3(1.,0.,0.))*q.x+vec3(0.,1.,0.)*q.y*(1.-abs(n.y)))*.9);
  /* cast in lengths of six metres */float j=3.-abs(fract(s/6.)-.5)*6.,jw=max(.022,fwidth(s)*.7);float jk=.72*min(1.,.03/jw);a*=1.-jk*exp(-pow(j/jw,2.));a*=.93+.13*h21(vec2(floor(s/6.),7.));
  /* water has found its way: dark tracks with a white crust */float w=smoothstep(.70,.86,vns(vec2(s*.62,1.7)))*smoothstep(.30,.75,vns(vec2(s*3.1,h*.22+9.)));a=mix(a,a*vec3(.38,.37,.36),w*smoothstep(1.4,3.2,h+n2)*.85);a=mix(a,vec3(.52,.50,.45),w*w*smoothstep(.62,.80,vns(vec2(s*7.,h*.9)))*.7);
  /* soot under the crown */a*=mix(1.,.58,smoothstep(4.4,6.1,h)*(.65+.5*n1));
  /* below, the wall is painted: cream, a band of weaving, a dark foot full of dirt */float up=1.-smoothstep(2.10,2.13,h);if(up>0.){vec3 c=vec3(.60,.565,.455)*(.86+.22*n1);float b=smoothstep(1.34,1.35,h)*(1.-smoothstep(1.86,1.87,h));
   vec2 g=vec2(s/.52,(h-1.605)/.26);float e=abs(fract(g.x)-.5)*2.,m=abs(g.y);float k=1.-e-m;vec3 z=k>.62?vec3(.80,.78,.70):k>.30?vec3(.035,.032,.03):k>0.?vec3(.50,.045,.030):vec3(.74,.71,.62);z=m>.90?vec3(.50,.045,.030):z;c=mix(c,z*(.80+.3*n1),b*(1.-smoothstep(70.,130.,dist)*.6));
   c=mix(c,vec3(.075,.085,.095),1.-smoothstep(.46,.48,h));c*=mix(vec3(.42,.39,.35),vec3(1.),smoothstep(.1,1.15,h+n2*.5-.1));c*=1.-.5*w;c*=1.-jk*.8*exp(-pow(j/jw,2.));float chip=smoothstep(.74,.80,vns(vec2(s*2.7,h*3.1))*.6+n1*.4);a=mix(a,c,up*(1.-chip));ro=mix(.9,.46,up*(1.-chip));}
  ao=mix(.50,1.,smoothstep(.16,.9,h))*(1.-.35*smoothstep(.30,0.,abs(h-3.45)));}
 else{a=pow(vC.rgb,vec3(2.2));ro=.5;em=a*vC.a*vC.a*19.;ao=.75;}
 // the lamps on both walls, a row every 15 metres
 vec3 c=vec3(0.),L_=vec3(0.);float far=smoothstep(75.,150.,dist),up_=n.y;float car=part==0?carAO(vW):1.;
 if(far<1.){float k=floor((s-uAB.x-${FIRST}.)/${GAP}.);for(int i=-1;i<=2;i++){float sl=uAB.x+${FIRST}.+(k+float(i))*${GAP}.;if(sl<uAB.x||sl>uAB.y-3.)continue;for(int j=0;j<2;j++){vec3 l=vec3(sl-s,(j==0?-1.:1.)*(hw-.44)-d,4.80-h);float r2=dot(l,l);vec3 Lw=toW(l)*inversesqrt(r2);float down=smoothstep(-.35,.80,Lw.y);L_+=SOD*(down*${LAMP}./(r2+2.2))*lit(Lw,N,V,a,max(ro,.30),f0);}}}
 vec3 E=a/PI*SOD*(part==0?1.22:part==2?mix(mix(.85,1.9,smoothstep(1.4,3.,h)),.10,smoothstep(3.5,5.2,h)):1.);c=mix(L_,E,far)*mix(1.,car,.75);
 /* what the road and the painted walls throw back */c+=a*SOD*vec3(1.,.96,.92)*mix(.055,.085,smoothstep(.3,-1.,up_))*ao*car;
 // daylight at the two mouths
 float da=exp(-max(s-uAB.x,0.)/${SPILL}.),db=exp(-max(uAB.y-s,0.)/${SPILL}.);if(da>.003)c+=a*shI(normalize(toW(vec3(-1.,0.,0.))+vec3(0.,.35,0.)))*da*(.5+.5*dot(n,toW(vec3(-1.,0.,0.))))*ao*car*.95;if(db>.003)c+=a*shI(normalize(toW(vec3(1.,0.,0.))+vec3(0.,.35,0.)))*db*(.5+.5*dot(n,toW(vec3(1.,0.,0.))))*ao*car*.95;
 c+=beams(vW,N,V,a,max(ro,.25))+tails(vW,n,a);
 // fumes hang in it and carry the light
 float hz=1.-exp(-dist*.0021);c=mix(c+em,SOD*vec3(.062,.058,.055),hz);oC=vec4(min(c,vec3(60.)),1./vZ);}`
/** the light of the bore for everything that looks its light up by the metre of the road: cars, cabins, drivers */
function lightOf(n,sa,sb,hw,{h=4.1,k:K=1,sky=255}={}){const rows=Math.ceil(n/512),H=113*rows,W=512,sun=new Uint8Array(W*H*4),air=new Uint8Array(W*H*4),lamp=new Uint8Array(W*H*4)
 for(let r=0;r<rows;r++)for(let x=0;x<W;x++){const s=r*512+x
  const k=Math.floor((s-sa-FIRST)/GAP),in_=s>sa&&s<sb
  for(let y=0;y<113;y++){const d=(y-56)/4,i=((r*113+y)*W+x)*4;let e=0;if(in_&&Math.abs(d)<9)for(let q=-1;q<3;q++){const sl=sa+FIRST+(k+q)*GAP;if(sl<sa||sl>sb-3)continue;for(const g of[-1,1]){const a=sl-s,b=g*(hw-.44)-d,h=4.1,r2=a*a+b*b+h*h,c=h/Math.sqrt(r2);e+=sm(-.35,.8,c)*LAMP*K*c/(r2+2.2)}}
   e=e/8.1/2.2;lamp[i]=255*Math.sqrt(Math.min(1,e));lamp[i+1]=255*Math.sqrt(Math.min(1,e*.56));lamp[i+2]=255*Math.sqrt(Math.min(1,e*.215));lamp[i+3]=255;air[i]=air[i+1]=air[i+2]=in_?sky:255;air[i+3]=255;sun[i+3]=255}}
 const t=a=>{const q=new T.DataTexture(a,W,H,T.RGBAFormat);q.minFilter=q.magFilter=T.LinearFilter;q.needsUpdate=true;return q};return{uLMs:{value:t(sun)},uLMa:{value:t(air)},uLM2:{value:t(lamp)},uTk:{value:new T.Vector4(sa-14,sb+14,1/n,1/H)},uSH:{value:Array.from({length:9},()=>new T.Vector3())}}}
export class Bore{
 constructor(pk,sh,vt){const h=pk.h,I=this.I=h.thru;this.id=I.id;this.sa=I.sa;this.sb=I.sb;this.LA=I.LA;/* metres from the first and from the second mouth at which nothing of them is seen any more */this.deep=I.deep;this.a=ROAD[I.a];this.b=ROAD[I.b];this.d=new T.Vector3(...I.shift);this.o=new T.Vector3(...I.o)
  // the track in the map of either road
  const A=trackFromPack(pk),mv=a=>{const q=new A.x.constructor(A.n);q.set(a.arr);for(let i=0;i<q.length;i++)q[i]+=a.d;return q};this.tr={a:A,b:new Track(h.track,{...['z','th','k','e','hl','hr','ll','lr','tl','tr','gl','gr'].reduce((o,k)=>(o[k]=A[k],o),{}),x:mv({arr:A.x,d:this.d.x}),y:mv({arr:A.y,d:this.d.y}),z:mv({arr:A.z,d:this.d.z})})}
  const g=this.g=new T.Group();g.matrixAutoUpdate=false;const st=(I.sb-I.sa)/95,th=new Float32Array(96);for(let i=0;i<96;i++)th[i]=A.th_(I.sa+i*st)
  const U=this.U=Object.assign({},sh,{uA:{value:vt.arrA},uN:{value:vt.arrN},uTh:{value:th},uAB:{value:new T.Vector4(I.sa,I.sb,st,0)},uHW:{value:new T.Vector2(A.hl[I.sa],A.hl[I.sb])}});U.uHW.value=new T.Vector4(A.hl[I.sa],A.hl[I.sb],0,0)
  const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VS,fragmentShader:FS}),M=h.m,P=pk.get(M.p),S=pk.get(M.s),X=pk.get(M.i),at={position:new T.BufferAttribute(P,3),aN:new T.BufferAttribute(pk.get(M.n),4,true),aS:new T.BufferAttribute(S,4),aC:new T.BufferAttribute(pk.get(M.c),4,true)}
  // in lengths of 48 m, so that what lies behind the bend is not drawn
  const N=Math.ceil((I.sb-I.sa)/48),bins=Array.from({length:N},()=>[]);for(let i=0;i<X.length;i+=3){const s=(S[X[i]*4]+S[X[i+1]*4]+S[X[i+2]*4])/3;bins[cl((s-I.sa)/48|0,0,N-1)].push(X[i],X[i+1],X[i+2])}
  this.parts=bins.map((b,j)=>{const ge=new T.BufferGeometry();for(const k in at)ge.setAttribute(k,at[k]);ge.setIndex(new T.BufferAttribute(P.length/3<65536?Uint16Array.from(b):Uint32Array.from(b),1));const q=A.pos(I.sa+48*j+24,0,2.6);ge.boundingSphere=new T.Sphere(new T.Vector3(q.x-I.o[0],q.y-I.o[1],q.z-I.o[2]),29);const w=new T.Mesh(ge,m);w.matrixAutoUpdate=false;w.layers.enable(1);w.layers.enable(2);w.layers.enable(3);g.add(w);return w})
  this.mouths=[A.pos(I.sa,0,2,{}),A.pos(I.sb,0,2,{})];const w=(A.hl[I.sa]+A.hl[I.sb])/2;this.L=lightOf(A.n,I.sa,I.sb,w);/* behind the glass every lamp is a sweep of light over dash and sleeves */this.L2=lightOf(A.n,I.sa,I.sb,w,{h:2.3,k:.95,sky:0});this.L2.uSH=this.L.uSH;this.frame('a')}
 /** the first road goes on for a while in the empty numbers after its end: the traffic drives into the tunnel and comes out of it */
 extend(t,m=150){if(!t.P||t.ext||t.n<t.L+m+40)return;const A=this.tr.a,L=t.L;for(let i=1;i<=m+30;i++){for(const k of['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr'])t[k][L+i]=A[k][this.sa+i];for(const k of['tl','tr']){const q=t.types.indexOf('tunnel');t[k][L+i]=q<0?t[k][L]:q}t.g[L+i]=A.g[this.sa+i]}t.ext=m}
 /** f: whose map everything is in, 'a' the first road, 'b' the second */
 frame(f){this.f=f;const o=this.o,d=this.d;this.g.matrix.makeTranslation(o.x+(f==='b'?d.x:0),o.y+(f==='b'?d.y:0),o.z+(f==='b'?d.z:0));this.g.matrixWorldNeedsUpdate=true;this.g.updateMatrixWorld(true);return this}
 /** seen only by those who are near a mouth or inside */
 near(p,inside){/* from outside only the first lengths are there: further in the bore leaves the hill of this map (it belongs to the other one) and would hang in the air */const N=this.parts.length;this.parts.forEach((w,j)=>w.visible=inside||(this.f==='a'?j:N-1-j)<5);if(inside){this.g.visible=true;return}const o=this.f==='b'?this.d:{x:0,y:0,z:0},m=this.mouths[this.f==='a'?0:1];this.g.visible=Math.hypot(p.x-m.x-o.x,p.z-m.z-o.z)<620}
 /** the road through it, dressed so that everyone who asks finds a tunnel */
 track(K){const t=this.tr[this.f],k={...K,id:'thru',tun:[this.sa,this.sb],tuns:null,gates:null,surf:null,park:null,tight:null,gale:null,deck:null,title:null,open:false,land:null,vista:0,cliff:0,P:null};k.back=K;t.kit=k;t.finish=t.n;if(!t.line){t.line=new Line(t,{h:1,d:Array.from(t.x,()=>0)})}return t}
 /** what comes from all sides: by the mouths the sky outside, further in only what the lamps leave on the walls. out: the sky as the road outside has it */
 sky(out,s){const k=Math.exp(-Math.max(s-this.sa,0)/SPILL)*.8+Math.exp(-Math.max(this.sb-s,0)/SPILL)*.8,H=this.L.uSH.value;for(let i=0;i<9;i++)H[i].copy(out[i]).multiplyScalar(k);H[0].x+=.46;H[0].y+=.258;H[0].z+=.10;H[1].x-=.05;H[1].y-=.028;H[1].z-=.01}
 /** cars, cabins and drivers take the light of the bore, or give it back */
 light(on,roots,cabins){if(this.lit===on&&!roots)return;this.lit=on;const last=this.roots;this.roots=roots?[roots,cabins||[]]:last||[[],[]];for(const[i,L]of[this.L,this.L2].entries())for(const r of this.roots[i])if(r)r.traverse(m=>{const q=m.material;if(!q)return;for(const w of Array.isArray(q)?q:[q]){const u=w.uniforms;if(!u||!u.uLMs&&!u.uTk)continue;for(const k in L)if(u[k]){if(on){if(u[k]!==L[k]){(w.userData.out||(w.userData.out={}))[k]=u[k];u[k]=L[k]}}else if(w.userData.out&&w.userData.out[k])u[k]=w.userData.out[k]}}})}
 dispose(){this.g.traverse(m=>{if(m.geometry)m.geometry.dispose()});for(const L of[this.L,this.L2])for(const k of['uLMs','uLMa','uLM2'])L[k].value.dispose()}
}
