// 跨年夜：車停在觀景台，主角斜靠在自己的車上，看南方澳放煙火。誰來看、開誰的車，都是他自己的靠法、自己的飲料；鏡頭跟著節目換，手指一滑就換成自己看
// New Year's Eve at the lookout. The person (lean.js), what he holds, where the lens is at which bar of the show (fireshow.js), and what the finger does with it.
import * as T from '../lib/three.module.min.js'
import {OnFoot} from './onfoot.js'
import {pose,WAY,CAN,CUP,BAG} from './lean.js'
import {Show,PARTS,BAR,LENGTH,spot} from './fireshow.js'
import {VCOM,FCOM} from './glsl.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a},V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),RAD=PI/180
/** where the car stands (metres along 舊蘇花 from the lookout, metres to the side) */
export const PLACE={s:110.5,d:11.3}
/** which New Year: from February on it is the next one */
export const yearOf=(d=new Date())=>d.getMonth()>0?d.getFullYear()+1:d.getFullYear()
/** the days around it, when the title page offers it */
export const season=(d=new Date())=>{const m=d.getMonth(),n=d.getDate();return m===11&&n>=20||m===0&&n<=10}
/** seconds until the real midnight of New Year's Eve, or null when that is far away */
export const untilMidnight=(d=new Date())=>{if(d.getMonth()!==11||d.getDate()!==31)return null;const s=(new Date(d.getFullYear()+1,0,1)-d)/1000;return s<900?s:null}
// ---- what they hold --------------------------------------------------------------------------------------------------------------------------
/** a turned thing: rows of [radius, height, colour], and what sticks out of it */
function turned(rows,n=18,more=[]){const P=[],N=[],C=[],I=[];rows.forEach(([r,y,c],j)=>{const a=rows[Math.max(0,j-1)],b=rows[Math.min(rows.length-1,j+1)],dr=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dr,dy)||1;for(let i=0;i<=n;i++){const t=i/n*2*PI,k=typeof r==='function'?r(t):r;P.push(Math.cos(t)*k,y,Math.sin(t)*k);N.push(Math.cos(t)*dy/l,-dr/l,Math.sin(t)*dy/l);C.push(...c.slice(0,3),c[3]||0)}});const w=n+1;for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=j*w+i;I.push(a,a+w,a+1,a+1,a+w,a+w+1)}
 for(const [x,y,z,r,c] of more){const o=P.length/3,m=6;for(let j=0;j<=m;j++)for(let i=0;i<=m*2;i++){const u=j/m*PI,v=i/m*PI,nx=Math.sin(u)*Math.cos(v),ny=Math.cos(u),nz=Math.sin(u)*Math.sin(v);P.push(x+nx*r,y+ny*r,z+nz*r);N.push(nx,ny,nz);C.push(...c,0)}const q=m*2+1;for(let j=0;j<m;j++)for(let i=0;i<m*2;i++){const a=o+j*q+i;I.push(a,a+1,a+q,a+1,a+q+1,a+q)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('tint',new T.Float32BufferAttribute(C,4));g.setIndex(I);return g}
const BREW=[.10,.030,.014],CREAM=[.80,.66,.46],TIN=[.52,.53,.55],GOLD=[.62,.36,.08],PAPER=[.78,.74,.66],WRAP=[.30,.15,.07],RED=[.62,.05,.03],SWEET=[.86,.36,.06],TARO=[.36,.16,.52]
const THING={
 /* canned coffee, still warm */
 can:()=>{const r=CAN.r,h=CAN.h/2;return turned([[0,-h,TIN],[r*.82,-h,TIN],[r*.98,-h+.004,TIN],[r,-h+.009,BREW],[r,-.022,BREW],[r,-.022,GOLD],[r,-.019,GOLD],[r,-.019,CREAM],[r,.020,CREAM],[r,.020,GOLD],[r,.023,GOLD],[r,.023,BREW],[r,h-.010,BREW],[r*.93,h-.004,TIN],[r*.95,h,TIN],[r*.86,h,TIN],[r*.84,h-.003,TIN],[0,h-.003,TIN]],20)},
 cup:()=>{const r=CUP.r,h=CUP.h/2;return turned([[0,-h,PAPER],[r*.80,-h,PAPER],[r*.86,-.020,PAPER],[r*.93,-.020,WRAP],[r*1.00,.020,WRAP],[r*.95,.020,PAPER],[r*1.0,h-.010,PAPER],[r*1.06,h-.010,[.70,.70,.70]],[r*1.05,h-.003,[.70,.70,.70]],[r*.80,h,[.70,.70,.70]],[r*.76,h-.004,[.62,.62,.62]],[0,h-.004,[.62,.62,.62]]],20)},
 /* sweet potato balls in a striped paper bag */
 bag:()=>{const r=BAG.r,h=BAG.h/2,q=(k,w)=>t=>r*k*(1+w*Math.cos(4*t)+.05*Math.sin(7*t+k*9)),S=(a,b,c)=>[a,b,c],rows=[[0,-h,PAPER],[q(.72,.05),-h,PAPER]];for(let i=0;i<=6;i++){const y=-h+.006+i*.0165,k=.76+.05*i;rows.push(S(q(k,.05),y,i%2?RED:PAPER),S(q(k+.02,.05),y+.0085,i%2?RED:PAPER))}rows.push([t=>r*(1.12+.06*Math.cos(9*t)),h+.004,PAPER],[t=>r*(1.02+.06*Math.cos(9*t)),h-.012,PAPER],[0,h-.018,[.30,.18,.09]]);const L=[];for(let i=0;i<8;i++){const a=i*2.4,k=i<5?.62:.2;L.push([Math.cos(a)*r*k,h-.004+(i>4?.012:0),Math.sin(a)*r*k,.0155,i%3===1?TARO:SWEET])}return turned(rows,24,L)},
 ball:()=>turned([[0,0,SWEET]],3,[[0,0,0,.0145,SWEET]]),
 smoke:()=>{const l=.040;return turned([[0,-l,[.60,.30,.12]],[.0042,-l,[.60,.30,.12]],[.0042,-l+.022,[.60,.30,.12]],[.0042,-l+.022,[.82,.80,.76]],[.0042,l-.004,[.82,.80,.76]],[.0040,l-.004,[.9,.22,.03,1]],[.0030,l,[1,.30,.04,1]],[0,l+.001,[1,.36,.06,1]]],10)}
}
const TINT=`in vec3 position,normal;in vec4 tint;out vec3 n;out vec4 c;void main(){n=mat3(modelMatrix)*normal;c=tint;place((modelMatrix*vec4(position,1.)).xyz);}`
const PAINT=`in vec3 n;in vec4 c;uniform float uGlow;void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(n);if(dot(N,V)<0.)N=-N;vec3 a=c.rgb,col=a*(1.-.67*uNight)*(1.-.62*uEve)*(.72+.20*N.y)*(1.-.35*smoothstep(.7,1.,1.-dot(N,V)));
 if(uFwK>0.)for(int i=0;i<3;i++){vec3 L=uFwP[i].xyz-vW;float d2=dot(L,L),nl=dot(N,L)*inversesqrt(d2);vec3 k=fwT(uFwC[i].rgb)*(3.3e5/(d2+2.2e5));vec3 h=normalize(L*inversesqrt(d2)+V);col+=k*(a*(smoothstep(-.05,.6,nl)*.55+.05)+.35*pow(max(dot(N,h),0.),40.)+.06*pow(1.-max(dot(N,V),0.),4.));}
 col=mix(col,c.rgb*uGlow,c.a);oC=vec4(fogC(col,vW),-1./vZ);}`
// steam and smoke: a thin card that waves
const WISP=VCOM+`in vec2 position;uniform vec3 uAt;uniform vec4 uWsp;out vec2 q;void main(){float u=position.y;q=vec2(position.x,u);vec3 F=normalize(vec3(cameraPosition.x-uAt.x,0.,cameraPosition.z-uAt.z)),X=vec3(F.z,0.,-F.x);float w=uWsp.x*(.25+1.5*u),t=uWsp.z;vec3 p=uAt+vec3(0.,uWsp.y*u,0.)+X*(position.x*w+uWsp.y*.10*u*sin(u*7.-t*1.7)+uWsp.y*.05*u*sin(u*17.-t*2.9))+vec3(uWsp.w,0.,uWsp.w*.4)*u*u;place(p);}`
const WISPF=FCOM+`in vec2 q;uniform vec4 uWsp;uniform float uAmt;void main(){float n=vns(vec2(q.x*1.6+3.,q.y*3.4-uWsp.z*.9))*.6+vns(vec2(q.x*3.1,q.y*8.-uWsp.z*1.7))*.4;float a=uAmt*smoothstep(1.,.15,abs(q.x))*smoothstep(0.,.10,q.y)*pow(1.-q.y,1.3)*smoothstep(.30,.72,n);if(a<.004)discard;vec3 l=vec3(.035,.037,.045);if(uFwK>0.)for(int i=0;i<3;i++){float d2=dot(uFwP[i].xyz-vW,uFwP[i].xyz-vW);l+=uFwC[i].rgb*.30*(2.6e5/(d2+2.2e5));}oC=vec4(l*a,a);}`
// ---- the lens --------------------------------------------------------------------------------------------------------------------------------
/** from: x, y, z in the frame of the car (z towards the sea); az, el: which way it looks (90: straight out to sea), or to: a point; t: seconds since the cut. h: the head of whoever leans there */
const LENS={
 over:(t,h)=>({p:[-.55+.04*t,1.85,-1.5+.03*t],az:74,el:5,fov:54}),
 wide:(t,h)=>({p:[3.2-.05*t,2.7,-6.2+.06*t],az:92,el:4,fov:54}),
 high:(t,h)=>({p:[5.8-.04*t,3.0+.02*t,-5.4+.05*t],az:97,el:8,fov:58}),
 shoulder:(t,h)=>({p:[h.x+.75-.012*t,h.y+.12,h.z-1.7+.02*t],az:95,el:9,fov:50}),
 beside:(t,h)=>({p:[h.x+1.30-.03*t,h.y-.10,h.z-1.50],az:106,el:9,fov:50}),
 face:(t,h)=>({p:[h.x+1.05-.02*t,h.y-.02,h.z+2.05-.035*t],to:[h.x-.02,h.y-.055,h.z],fov:24}),
 bust:(t,h)=>({p:[h.x-1.25+.03*t,h.y-.10,h.z+2.35],to:[h.x+.05,h.y-.20,h.z],fov:31}),
 front:(t,h)=>({p:[4.75-.05*t,1.02,3.75-.03*t],to:[mix(.9,h.x,.5),.93,.62],fov:33}),
 low:(t,h)=>({p:[h.x+1.9-.03*t,.52,h.z+2.9],to:[h.x-.35,1.02,h.z-.1],fov:40}),
 eyes:(t,h)=>({p:[h.x,h.y+.02,h.z+.16],eye:true,fov:56}),
 sky:(t,h)=>({p:[h.x,h.y+.05,h.z+.3],az:85,el:14,fov:44}),
 /* for what fills the whole sky: low behind him, so that he and all of it are in the picture */
 giant:(t,h)=>({p:[h.x-.62+.02*t,h.y-.10,h.z-2.25+.03*t],az:89,el:17,fov:74}),
 harbour:(t,h)=>({p:[h.x+.3,h.y+.1,h.z+.6],spot:[452,346],y:32,fov:25-.10*t}),
 quay:(t,h)=>({p:[h.x+.3,h.y+.1,h.z+.6],spot:[376,340],y:40,fov:21-.08*t}),
 bridge:(t,h)=>({p:[h.x+.3,h.y+.1,h.z+.6],spot:[520,350],y:34,fov:22-.06*t})
}
/** from which bar on which lens. The sky first: he, his car and the light on them come in between */
export const CUTS=[[-9,'over'],[-3.2,'face'],[-1.2,'wide'],[2.5,'over'],[6,'face'],[8,'high'],[11,'shoulder'],[13,'wide'],[15.4,'over'],[18.6,'eyes'],[21.6,'high'],[24,'bust'],[26,'beside'],[28.5,'sky'],[30,'harbour'],[33,'over'],[36,'harbour'],[38.4,'low'],[40,'wide'],[44,'shoulder'],[46.6,'front'],[48.5,'sky'],[50,'quay'],[53.5,'over'],[56.5,'sky'],[60,'eyes'],[63,'low'],[64.5,'wide'],[67,'high'],[68.5,'bridge'],[73,'harbour'],[78,'over'],[81,'face'],[83.5,'harbour'],[86.4,'giant'],[91,'wide'],[92,'over'],[96,'front'],[98,'shoulder'],[102,'high'],[106,'face'],[108,'wide'],[112,'bust'],[116,'over'],[118,'wide'],[122,'over'],[126,'face'],[128,'beside'],[132,'high'],[136,'low'],[138.2,'wide'],[145.4,'giant'],[151.5,'face'],[154.5,'high'],[157,'over']]
const MOOD={tsubame:{smile:.18,brow:.10,wow:.8},shihu:{smile:.85,brow:.30,wow:1.1},kitsune:{smile:.28,brow:.05,wow:.7},mikado:{smile:.35,brow:.08,wow:.6},rusa:{smile:.15,brow:.02,wow:.5},okami:{smile:.30,brow:.10,wow:.6}}
export class Evening extends OnFoot{
 /** o: car, traffic, folk as in onfoot.js; at: seconds after midnight to begin with; year */
 constructor(view,actor,event,o){const id=view.cars[0].id,W=WAY[id];super(view,actor,event,{...o,stand:[W.x,W.z,-PI/2+W.turn]});this.id=id;this.home=this.eve=true;/* an evening to look at the sky: the car is dark */this.dark=true;this.fw=view.blaze(true);this.fresh=true;this.head_=V();this.gaze=[-PI/2,.18];this.vel=[0,0];this.goal_=[-PI/2,.18];this.joy=0;this.lift=0;this.next=5+4*Math.random();this.raise=-1;this.free=0;this.hold=null;this.t0=0;this.lens=null
  this.fwd=V();this.things={};this.lit=0
  const sh=view.sh,mk=n=>{const m=new T.Mesh(THING[n](),new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...sh,uGlow:{value:1}},vertexShader:VCOM+TINT,fragmentShader:FCOM+PAINT,side:T.DoubleSide}));m.matrixAutoUpdate=false;m.frustumCulled=false;this.group.add(m);this.things[n]=m;return m}
  for(const m of[W.L,W.R])if(THING[m])mk(m);if(W.R==='pick')mk('ball')
  if(this.things.cup||this.things.smoke){const g=new T.BufferGeometry(),P=[],I=[];for(let i=0;i<=9;i++)P.push(-1,i/9,1,i/9);for(let i=0;i<9;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}g.setAttribute('position',new T.Float32BufferAttribute(P,2));g.setIndex(I);const w=this.wisp=new T.Mesh(g,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...sh,uAt:{value:V()},uWsp:{value:new T.Vector4(.02,.24,0,0)},uAmt:{value:.5}},vertexShader:WISP,fragmentShader:WISPF,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}));w.frustumCulled=false;w.matrixAutoUpdate=false;w.renderOrder=66;view.scene.add(w)}
  this.frame();const e=this.world(W.x,W.z,{});this.show=new Show(this.fw,[e.x,e.z],{at:o.at??-20,year:o.year||yearOf()});this.fw.ears.push((what,s,at)=>this.event('fire',V(...at),{what,shell:s}))}
 get T(){return this.show.t}
 /** another lens, until the next cut of the show */
 turn(){const L=['over','eyes','face','wide','shoulder','front','high','bust','sky','harbour'],i=L.indexOf(this.lens);this.hold=L[(i+1)%L.length];this.free=0;this.holdT=12;return this.hold}
 /** a finger on the picture: he looks round for himself */
 look(dx,dy){if(this.free<=0&&this.cam_){const c=this.cam_,x=c.q.x-c.p.x,z=c.q.z-c.p.z,y=c.q.y-c.p.y;this.cy=Math.atan2(z,x);this.cp=cl(Math.atan2(y,Math.hypot(x,z)),-.6,.4);if(this.lens!=='eyes'){/* from in front one looks at him: come round behind him first */if(Math.cos(this.cy-this.out)<.1)this.cy=this.out}}this.free=7;super.look(dx,dy)}
 move(){}
 get out(){const a=this.world(0,0,{}),b=this.world(.09,1,{});return Math.atan2(b.z-a.z,b.x-a.x)}
 advance(dt){
  this.frame();this.up=1
  // Even in the fixed close-ups the breeze at the overlook is live.
  // Integrate only the hair springs here. Keep the lean, the show and
  // its countdown on their own clocks.
  const start=this.age,n=Math.max(1,Math.ceil(dt*120-.000001))
  for(let i=1;i<=n;i++){
   this.age=start+dt*(i/n)
   this.wind.advance(this,dt/n)
  }
 }
 step(dt){this.advance(dt);this.track(0);const S=this.show,t0=S.t;/* lag: how far the radio is ahead (eve-ui.js) */S.step(Math.max(0,dt+(this.lag||0)));this.lag=0;const t=S.t;for(let n=10;n>0;n--)if(t0<-n&&t>=-n)this.event('count',null,n);if(t0<0&&t>=0)this.event('zero');const p=S.part;if(p!==this.part){this.part=p;if(p)this.event('part',null,p)}if(t0<LENGTH&&t>=LENGTH)this.event('end')
  if(this.free>0)this.free-=dt;if(this.hold&&(this.holdT-=dt)<0)this.hold=null
  this.act(dt)}
 /** his eyes, his face, his hands */
 act(dt){const F=this.fw,H=this.head_,L=F.lights[0]||F.lights[1],t=this.T;let g=[-PI/2+.05,.15];
  const s=L&&(F.now-L.t0-L.climb<(L.life*.8))?L:F.S.find(s=>s&&F.now-s.t0-s.climb<0&&s.climb>1);
  if(s&&H.lengthSq()>0){const k=cl((F.now-s.t0)/Math.max(.1,s.climb),0,1),e=s.K.low?[(s.from[0]+s.at[0])/2,s.at[1]+40,(s.from[2]+s.at[2])/2]:[s.from[0]+(s.at[0]-s.from[0])*k,s.from[1]+(s.at[1]-s.from[1])*(1-Math.pow(1-k,1.75)),s.from[2]+(s.at[2]-s.from[2])*k],l=this.local(e[0],e[2],{}),h=this.local(H.x,H.z,{}),x=l.x-h.x,z=l.z-h.z;g=[-Math.atan2(z,x),cl(Math.atan2(e[1]-H.y,Math.hypot(x,z)),-.10,.55)]}
  this.goal_=g;for(const i of[0,1]){const w=3.4,a=(g[i]-this.gaze[i])*w*w-2*w*this.vel[i];this.vel[i]+=a*dt;this.gaze[i]+=this.vel[i]*dt}
  this.lit+=(cl((F.sum||0)/3.2,0,1.4)-this.lit)*Math.min(1,dt*(F.sum/3.2>this.lit?9:1.6));this.joy+=((t>0?.35:0)+.65*Math.min(1,this.lit)-this.joy)*Math.min(1,dt*1.3)
  /* a sip, a bite, a pull at the cigarette, when he feels like it */if(WAY[this.id].R!=='fold'&&this.id!=='mikado'){if(this.raise<0){this.next-=dt;if(this.next<0&&!(t>-5&&t<9)){this.raise=0;this.next=(this.id==='shihu'?6:11)+9*Math.random()}}else{this.raise+=dt;const D=this.id==='shihu'?[.75,.35,.75]:[.95,1.35,1.05];this.lift=sm(0,D[0],this.raise)*(1-sm(D[0]+D[1],D[0]+D[1]+D[2],this.raise));if(this.raise>D[0]+D[1]+D[2]){this.raise=-1;this.lift=0}}}}
 pose(){const f=this.figure,id=this.id,M=MOOD[id],a=this.age,W=WAY[id],floor=this.fl||(this.fl=(x,z)=>this.floor(x,z)),R=pose(f,id,{t:a,look:this.gaze,up:this.lift,floor});this.R=R
  const b=a%5.3,blink=Math.max(sm(.0,.07,b)*(1-sm(.10,.2,b)),sm(.0,.06,b-2.9)*(1-sm(.09,.18,b-2.9))),wow=this.joy*M.wow,k=this.lift;f.features({blink:cl(blink-.35*wow*(1-blink),-.25,1),brow:M.brow+.55*wow,gaze:cl((this.goal_[0]-this.gaze[0])*-1.6,-.6,.6),jaw:k>.8?.22:.05+.20*Math.max(0,wow-.45),smile:M.smile+.45*wow,down:0,attention:.3*wow},0)
  for(const o of R.feet){const p=this.ground[+(o.s>0)];p.visible=true;p.rotation.y=o.yaw;p.position.set(o.p.x+.064*Math.cos(o.yaw),o.y+.020,o.p.z-.064*Math.sin(o.yaw));p.material.uniforms.opacity.value=.62}
  const X=V(),Y=V(),Z=V();for(const n in R.hold){const h=R.hold[n],m=this.things[n];if(!m)continue;Y.copy(h.axis).normalize();X.copy(h.along).addScaledVector(Y,-Y.dot(h.along)).normalize();Z.crossVectors(X,Y);m.matrix.makeBasis(X,Y,Z).setPosition(h.at);m.matrixWorldNeedsUpdate=true}
  if(this.things.ball){const m=this.things.ball,j=f.m[16],[r,t]=f.actor.joints[16],al=t.clone().sub(r),e=r.clone().addScaledVector(al.normalize(),.172*(f.actor.joints[16][1].distanceTo(r)/.096)).applyMatrix4(j);m.visible=k>.12&&!(this.raise>1.0);m.matrix.makeTranslation(e.x,e.y,e.z)}
  if(this.things.smoke)this.things.smoke.material.uniforms.uGlow.value=1.2+3.5*sm(.8,1,k)}
 draw(cam,dt=.016){if(this.free>0){super.draw(cam,dt)}else{this.frame();this.pose();this.wind.hair(this,dt);this.group.matrix.copy(this.space);this.group.updateMatrixWorld(true)}
  const f=this.figure;this.head_.copy(f.actor.centre).applyMatrix4(f.m[4]);const h=this.head_.clone();this.head_.applyMatrix4(this.group.matrix)
  if(this.wisp){const U=this.wisp.material.uniforms,c=this.R.hold.cup||this.R.hold.smoke,W=this.view.sh.uWind.value;U.uAt.value.copy(c.at).addScaledVector(c.axis,this.things.cup?CUP.h/2:.042).applyMatrix4(this.group.matrix);U.uWsp.value.set(this.things.cup?.020:.010,this.things.cup?.20:.34,this.age%600,.10*W.x*(.3+W.z));U.uAmt.value=(this.things.cup?.34:.55)*(1-.6*this.lift)}
  if(this.free>0){this.lens='free';this.cam_=cam;return}
  /* which lens: the one he asked for, or the one of this bar */const b=this.T/BAR;let n=this.hold;if(!n){n='over';for(const[k,l]of CUTS)if(b>=k)n=l;if(b>157){const L=['over','face','high','shoulder'];n=L[Math.floor((b-157)/5)%4]}}
  if(n!==this.lens){this.lens=n;this.t0=this.age;this.cut=true}const t=14*(1-Math.exp((this.t0-this.age)/14)),s=LENS[n](t,h),y0=this.at_.y,at=(x,y,z)=>{const w=this.world(x,z,{});return V(w.x,y0+y,w.z)},p=at(...s.p);p.y=Math.max(p.y,this.high(p.x,p.z)+.35);let q
  if(s.to)q=at(...s.to);else if(s.spot){const[x,z]=spot(...s.spot);q=V(x,s.y,z)}else{const az=s.eye?-this.gaze[0]:s.az*RAD,el=s.eye?this.gaze[1]*.8+.03:s.el*RAD,c=Math.cos(el)*12;q=at(s.p[0]+Math.cos(az)*c,s.p[1]+Math.sin(el)*12,s.p[2]+Math.sin(az)*c);q.y+=p.y-(y0+s.p[1])}
  /* held by a hand, not by a stand */const a=this.age,l=p.distanceTo(q)*.0011;q.x+=l*(Math.sin(a*.83)+.6*Math.sin(a*1.71+1));q.y+=l*(Math.sin(a*.97+2)+.5*Math.sin(a*2.13));q.z+=l*Math.sin(a*.71+4)
  cam.p=p;cam.q=q;cam.fov=s.fov;cam.roll=.004*Math.sin(a*.6);cam.dof=s.to?[.0016,p.distanceTo(q)]:[0,30];this.cam_=cam;if(this.cut){this.cut=false;this.view.cut=true}}
 dispose(){for(const n in this.things){const m=this.things[n];m.geometry.dispose();m.material.dispose()}if(this.wisp){this.wisp.removeFromParent();this.wisp.geometry.dispose();this.wisp.material.dispose()}const v=this.view;super.dispose();v.blaze(false)}
}
