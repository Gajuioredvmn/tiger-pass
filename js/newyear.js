// 跨年夜：車停在觀景台，主角斜靠在自己的車上，看南方澳放煙火。誰來看、開誰的車，都是他自己的靠法、自己的飲料；鏡頭跟著節目換，手指一滑就換成自己看
// New Year's Eve at the lookout. The person (lean.js), what he holds, where the lens is at which bar of the show (fireshow.js), and what the finger does with it.
import * as T from '../lib/three.module.min.js'
import {OnFoot} from './onfoot.js'
import {pose,held,WAY,CAN,CUP,BAG,PHONE} from './lean.js'
import {POSES,wayOf,take,between,REACH} from './posing.js'
import {Seat} from './seat.js'
import {railSpot,terraceRoute} from './terrace.js'
import {Fest} from './fest.js'
import {BAR,spot,SITES} from './fireshow.js'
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
 /* a telephone, and on its screen what it sees */phone:()=>{const P=[],N=[],C=[],I=[],w=PHONE.w/2,h=PHONE.h/2,d=PHONE.d/2,quad=(a,n,c)=>{const o=P.length/3;for(const p of a){P.push(...p);N.push(...n);C.push(...c)}I.push(o,o+1,o+2,o,o+2,o+3)},B=[.035,.037,.045,0],e=.003;for(const s of[-1,1]){quad([[-w+e,-h+e,s*d],[w-e,-h+e,s*d],[w-e,h-e,s*d],[-w+e,h-e,s*d]],[0,0,s],B);quad([[s*w,-h+e,-d+.001],[s*w,h-e,-d+.001],[s*w,h-e,d-.001],[s*w,-h+e,d-.001]],[s,0,0],[.30,.31,.34,0]);quad([[-w+e,s*h,-d+.001],[w-e,s*h,-d+.001],[w-e,s*h,d-.001],[-w+e,s*h,d-.001]],[0,s,0],[.30,.31,.34,0]);for(const q of[-1,1]){quad([[q*w,s*(h-e),-d+.001],[q*(w-e),s*h,-d+.001],[q*(w-e),s*h,d-.001],[q*w,s*(h-e),d-.001]],[q*.7,s*.7,0],[.30,.31,.34,0]);quad([[q*(w-e),s*(h-e),d],[q*w,s*(h-e),d-.001],[q*w,0,d-.001],[q*(w-e),0,d]],[q*.6,0,.8],B);quad([[q*(w-e),s*(h-e),-d],[q*w,s*(h-e),-d+.001],[q*w,0,-d+.001],[q*(w-e),0,-d]],[q*.6,0,-.8],B)}}
  /* the glass */const z=d+.0004,W=w-.0045,H=h-.006;quad([[-W,-H,z],[W,-H,z],[W,H,z],[-W,H,z]],[0,0,1],[.030,.045,.100,1]);for(const[x,y,r,c]of[[.004,.022,.026,[1.5,.85,.34]],[-.013,.047,.014,[.45,.85,1.6]],[.016,-.006,.011,[1.5,.38,.55]]])for(let i=0;i<13;i++){const a=i/13*2*PI,u=[Math.cos(a),Math.sin(a)],v=[-u[1]*.0011,u[0]*.0011];quad([[x+u[0]*r*.28-v[0],y+u[1]*r*.28-v[1],z+.0002],[x+u[0]*r*.28+v[0],y+u[1]*r*.28+v[1],z+.0002],[x+u[0]*r+v[0]*.3,y+u[1]*r+v[1]*.3,z+.0002],[x+u[0]*r-v[0]*.3,y+u[1]*r-v[1]*.3,z+.0002]],[0,0,1],[...c,1])}quad([[-W,-H,z+.0001],[W,-H,z+.0001],[W,-H+.020,z+.0001],[-W,-H+.020,z+.0001]],[0,0,1],[.012,.014,.022,1]);quad([[-.0045,-H+.0055,z+.0003],[.0045,-H+.0055,z+.0003],[.0045,-H+.0145,z+.0003],[-.0045,-H+.0145,z+.0003]],[0,0,1],[1.3,.10,.08,1]);
  /* the lenses at the back */for(const y of[h-.016,h-.034])quad([[w-.026,y-.0065,-d-.0012],[w-.013,y-.0065,-d-.0012],[w-.013,y+.0065,-d-.0012],[w-.026,y+.0065,-d-.0012]],[0,0,-1],[.10,.12,.17,0]);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('tint',new T.Float32BufferAttribute(C,4));g.setIndex(I);return g},
 ball:()=>turned([[0,0,SWEET]],3,[[0,0,0,.0145,SWEET]]),
 smoke:()=>{const l=.040;return turned([[0,-l,[.60,.30,.12]],[.0042,-l,[.60,.30,.12]],[.0042,-l+.022,[.60,.30,.12]],[.0042,-l+.022,[.82,.80,.76]],[.0042,l-.004,[.82,.80,.76]],[.0040,l-.004,[.9,.22,.03,1]],[.0030,l,[1,.30,.04,1]],[0,l+.001,[1,.36,.06,1]]],10)}
}
const TINT=`in vec3 position,normal;in vec4 tint;out vec3 n;out vec4 c;void main(){n=mat3(modelMatrix)*normal;c=tint;place((modelMatrix*vec4(position,1.)).xyz);}`
const PAINT=`in vec3 n;in vec4 c;uniform float uGlow;void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(n);if(dot(N,V)<0.)N=-N;vec3 a=c.rgb,col=a*(1.-.67*uNight)*(1.-.62*uEve)*(.72+.20*N.y)*(1.-.35*smoothstep(.7,1.,1.-dot(N,V)));
 if(uFwK>0.)for(int i=0;i<3;i++){vec3 L=uFwP[i].xyz-vW;float d2=dot(L,L),nl=dot(N,L)*inversesqrt(d2);vec3 k=fwT(uFwC[i].rgb)*(3.3e5/(d2+2.2e5));vec3 h=normalize(L*inversesqrt(d2)+V);col+=k*(a*(smoothstep(-.05,.6,nl)*.55+.05)+.35*pow(max(dot(N,h),0.),40.)+.06*pow(1.-max(dot(N,V),0.),4.));}
 col=mix(col,c.rgb*uGlow,c.a);oC=vec4(fogC(col,vW),-1./vZ);}`
// steam and smoke: a thin card that waves
const WISP=VCOM+`in vec2 position;uniform vec3 uAt;uniform vec4 uWsp;out vec2 q;void main(){float u=position.y;q=vec2(position.x,u);vec3 F=normalize(vec3(cameraPosition.x-uAt.x,0.,cameraPosition.z-uAt.z)),X=vec3(F.z,0.,-F.x);float w=uWsp.x*(.25+1.5*u),t=uWsp.z;vec3 p=uAt+vec3(0.,uWsp.y*u,0.)+X*(position.x*w+uWsp.y*.10*u*sin(u*7.-t*1.7)+uWsp.y*.05*u*sin(u*17.-t*2.9))+vec3(uWsp.w,0.,uWsp.w*.4)*u*u;place(p);}`
const WISPF=FCOM+`in vec2 q;uniform vec4 uWsp;uniform float uAmt;void main(){float n=vns(vec2(q.x*1.6+3.,q.y*3.4-uWsp.z*.9))*.6+vns(vec2(q.x*3.1,q.y*8.-uWsp.z*1.7))*.4;float a=uAmt*smoothstep(1.,.15,abs(q.x))*smoothstep(0.,.10,q.y)*pow(max(1.-q.y,0.),1.3)*smoothstep(.30,.72,n);if(a<.004)discard;vec3 l=vec3(.035,.037,.045);if(uFwK>0.)for(int i=0;i<3;i++){float d2=dot(uFwP[i].xyz-vW,uFwP[i].xyz-vW);l+=uFwC[i].rgb*.30*(2.6e5/(d2+2.2e5));}oC=vec4(l*a,a);}`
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
 bridge:(t,h)=>({p:[h.x+.3,h.y+.1,h.z+.6],spot:[520,350],y:34,fov:22-.06*t}),
 /* the others at the railing (eve-crowd.js). road: metres along the road, from its middle, above the boards. From behind them, over their hands; then their faces, from outside the railing */
 deck:t=>({road:[83.4-.05*t,17.0+.06*t,1.86],spot:[452,346],y:330,fov:60}),
 people:t=>({road:[91.9-.10*t,24.5,1.62],to_:[88.95-.07*t,21.8,1.30],fov:40}),
 couple:t=>({road:[97.3-.05*t,24.3,1.66],to_:[94.9-.02*t,21.7,1.28],fov:40})
}
/** 陳茂源 stands on the other side of the car */
const ACROSS={over:(t,h)=>({p:[1.75+.04*t,1.92,-2.5+.03*t],az:96,el:6,fov:54}),front:(t,h)=>({p:[3.5-.05*t,1.42,-3.0+.02*t],to:[h.x+.45,1.06,h.z+.25],fov:33}),low:(t,h)=>({p:[h.x-2.5+.03*t,.85,h.z-2.0],to:[h.x+.35,1.32,h.z+.3],fov:42}),face:(t,h)=>({p:[h.x+.95-.02*t,h.y+.06,h.z+2.15-.03*t],to:[h.x-.02,h.y-.09,h.z],fov:26}),bust:(t,h)=>({p:[h.x-1.15+.03*t,h.y+.12,h.z+2.45],to:[h.x+.05,h.y-.16,h.z],fov:31})}
/** 沈映雪 sits on the ground: beside her, not through the car */
const SEATED={shoulder:(t,h)=>({p:[h.x-1.62+.02*t,1.02,h.z+.18],az:63,el:9,fov:52}),beside:(t,h)=>({p:[h.x+1.65-.03*t,.92,h.z+.12],az:115,el:9,fov:52}),giant:(t,h)=>({p:[h.x-1.75+.02*t,.66,h.z+.10],az:73,el:17,fov:74}),front:(t,h)=>({p:[3.35-.05*t,.92,4.05-.03*t],to:[h.x+.35,.66,h.z-.05],fov:33}),harbour:(t,h)=>({...LENS.harbour(t,h),p:[h.x+.3,1.6,h.z+.8]}),quay:(t,h)=>({...LENS.quay(t,h),p:[h.x+.3,1.6,h.z+.8]}),bridge:(t,h)=>({...LENS.bridge(t,h),p:[h.x+.3,1.6,h.z+.8]}),sky:(t,h)=>({p:[h.x,1.5,h.z+.6],az:85,el:14,fov:44})}
/** how close, one tap after another */
const ZOOM=[1,.62,1.75]
/** from which bar on which lens. The sky first: he, his car and the light on them come in between */
export const CUTS=[[-9,'over'],[-3.2,'face'],[-1.2,'deck'],[1.9,'people'],[3.3,'over'],[6,'face'],[8,'high'],[11,'shoulder'],[12.6,'couple'],[15.4,'over'],[18.6,'eyes'],[21.6,'high'],[24,'bust'],[26,'beside'],[28.5,'sky'],[30,'harbour'],[33,'over'],[36,'harbour'],[38.4,'low'],[40,'wide'],[44,'shoulder'],[46.6,'front'],[48.5,'sky'],[50,'quay'],[53.5,'over'],[56.5,'sky'],[60,'eyes'],[63,'low'],[64.5,'deck'],[67,'high'],[68.5,'bridge'],[73,'harbour'],[78,'over'],[81,'face'],[83.5,'harbour'],[86.4,'giant'],[90.6,'people'],[92,'over'],[96,'front'],[98,'shoulder'],[102,'high'],[106,'face'],[108,'wide'],[112,'bust'],[116,'over'],[118,'deck'],[122,'over'],[126,'face'],[128,'beside'],[132,'high'],[136,'low'],[138.2,'wide'],[145.4,'giant'],[151.5,'face'],[153.4,'high'],[155,'people'],[158.4,'over']]
/* pic: how much more he smiles into a lens */const MOOD={tsubame:{smile:.18,brow:.10,wow:.8,pic:.18},shihu:{smile:.85,brow:.30,wow:1.1,pic:.35},kitsune:{smile:.28,brow:.05,wow:.7,pic:.32},mikado:{smile:.35,brow:.08,wow:.6,pic:.50},rusa:{smile:.15,brow:.02,wow:.5,pic:.10},okami:{smile:.30,brow:.10,wow:.6,pic:.38}}
export class Evening extends OnFoot{
 /** o: car, traffic, folk as in onfoot.js; fest: the show (fest.js), or at: seconds after midnight to begin one of his own with; year; seated: he gets out of his car now, otherwise he leans on it; bay: the car stands where he can lean on it */
 constructor(view,actor,event,o){const id=view.cars[0].id,W=WAY[id];super(view,actor,event,o.seated?o:{...o,stand:[W.x,W.z,-PI/2+W.turn]});this.id=id;this.home=this.eve=true;this.bay=o.bay??!o.seated;/* an evening to look at the sky: the car is dark */this.dark=true;this.fresh=true;this.head_=V();this.gaze=[-PI/2,.18];this.vel=[0,0];this.goal_=[-PI/2,.18];this.joy=0;this.lift=0;this.sip=5+4*Math.random();this.raise=-1;this.free=0;this.hold=null;this.t0=0;this.lens=null
  this.fwd=V();this.things={};this.lit=0
  const sh=view.sh,mk=n=>{const m=new T.Mesh(THING[n](),new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...sh,uGlow:{value:1}},vertexShader:VCOM+TINT,fragmentShader:FCOM+PAINT,side:T.DoubleSide}));m.matrixAutoUpdate=false;m.frustumCulled=false;this.group.add(m);this.things[n]=m;return m}
  for(const m of[W.L,W.R])if(THING[m])mk(m);if(W.R==='pick')mk('ball');mk('phone').visible=false;this.mode=o.seated?'walk':'lean';this.still=null;this.go=null;this.from=null;this.bl=1;this.eye_=V();this.near_=0
  // Three also computes a bounding sphere for transparent sorting.
  // Supply a finite third coordinate even though WISP only uses xy.
  if(this.things.cup||this.things.smoke){const g=new T.BufferGeometry(),P=[],I=[];for(let i=0;i<=9;i++)P.push(-1,i/9,0,1,i/9,0);for(let i=0;i<9;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);const w=this.wisp=new T.Mesh(g,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...sh,uAt:{value:V()},uWsp:{value:new T.Vector4(.02,.24,0,0)},uAmt:{value:.5}},vertexShader:WISP,fragmentShader:WISPF,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}));w.frustumCulled=false;w.matrixAutoUpdate=false;w.renderOrder=66;view.scene.add(w)}
  this.frame();if(!o.fest){const e=this.world(W.x,W.z,{});this.own=new Fest(view,[e.x,e.z],event,{at:o.at??-20,year:o.year||yearOf()})}this.fest=o.fest||this.own;this.fw=this.fest.fw}
 get T(){return this.fest.t}
 get show(){return this.fest.show}
 /** the others at the railing: foot-traffic.js and terrace.js walk round them */
 get crowd(){return this.fest?.crowd||null}
 /** another lens, until the next cut of the show */
 turn(){if(this.mode==='walk'){this.zoom_=((this.zoom_||0)+1)%ZOOM.length;return'walk'}const L=['over','eyes','face','wide','shoulder','front','high','bust','sky','harbour','deck','people'],i=L.indexOf(this.lens);this.hold=L[(i+1)%L.length];this.free=0;this.holdT=12;return this.hold}
 /** a finger on the picture: he looks round for himself */
 look(dx,dy){if(this.mode==='walk')return super.look(dx,dy);if(this.free<=0&&this.cam_){const c=this.cam_,x=c.q.x-c.p.x,z=c.q.z-c.p.z,y=c.q.y-c.p.y;this.cy=Math.atan2(z,x);this.cp=cl(Math.atan2(y,Math.hypot(x,z)),-.6,.4);if(this.lens!=='eyes'){/* from in front one looks at him: come round behind him first */if(Math.cos(this.cy-this.out)<.1)this.cy=this.out}}this.free=7;super.look(dx,dy)}
 /** the stick: he gets up from his car and goes where he likes; a pose ends when he walks */
 move(f,s,...r){if(this.enter)return super.move(f,s,...r);if(this.mode==='lean'){if(Math.hypot(f,s)>.32)this.walk();return}if(this.seat)return;if(Math.hypot(f,s)>.12){this.board_=0;this.go=null;if(this.still)this.rise_();super.move(f,s,...r)}else if(!this.go&&!this.still)super.move(0,0)}
 /** 「上車」：靠著車的先站起來，擺姿勢的先收起來，然後走到車門、開門、坐進去 */
 use(run=false){if(this.enter||this.auto)return;if(this.mode==='lean')this.walk();else if(this.seat?.down)return;this.go=null;if(this.still)this.rise_();this.board_=run?2:1}
 /** away from the car, on his own feet. What he held stands on the bonnet meanwhile */
 walk(){if(this.mode!=='lean')return;if(!this.R)this.pose();const h=this.hull,W=WAY[this.id],s=W.z<0?-1:1,yaw=-PI/2+W.turn;let to=null;/* beside the car, where there is room to stand */for(const[x,z]of[[W.x,h.w+.34],[W.x+.3,h.w+.40],[W.x-.4,h.w+.40],[W.x,h.w+.75],[h.x1+1.2,1.6]])if(this.stood([x,s*z,yaw])){to={x,z:s*z};break}if(!to)return;this.rest_();this.seat=new Seat(this.figure,this.id,{down:false,x:W.x,z:W.z,yaw,to,spot:this.spot_,floor:this.fl,look:this.gaze,t:this.age});this.pos.set(W.x,0,W.z);this.yaw=yaw;this.settle_();this.track(0);this.mode='walk';this.free=0;this.hold=null;this.still=this.go=this.from=null;this.bl=1;this.cy=this.entrance(to);this.cp=-.084;this.quiet=0;this.ey=null;this.cd=2.9;this.view.cut=true;this.lens='walk';this.event('mode',null,'walk')}
 // A forward push after standing should lead onto the boards. Looking
 // straight out to sea here faces the low wall beyond the parking bay.
 entrance(to){
  const t=this.view.track,D=t.kit?.deck
  if(!D)return this.out
  const a=this.world(to.x,to.z,{}),b=t.pos(D.s[1]-1,D.d+1.85,0,{})
  return Math.atan2(b.z-a.z,b.x-a.x)
 }
 // Near the open deck, the body collision field includes low stools,
 // a waist-high rail and thin posts. They are not walls at eye level.
 get onTerrace(){
  const D=this.view.track.kit?.deck
  if(!D||this.mode!=='walk')return false
  const o=this.land.at(this.body.x,this.body.z)
  return o.s>D.s[0]-3&&o.s<D.s[1]+11&&o.d>D.kerb[0]-6.5
 }
 /** the feet under him, without a memory of an earlier walk */
 settle_(){
  this.people.terrace=null;this.velocity.set(0,0,0);this.input.set(0,0,0);this.swing=this.landing=null
  this.stride=this.run=this.jog=this.phase=this.armDrive=this.armSpeed=this.dash=this.build=this.kick=0
  this.twistRate=this.anticipation=this.glance=this.pitch=this.beat=this.beatRate=0
  this.resetStance()
 }
 /** back to the car: he walks there, and leans on it again */
 home_(){if(!this.bay||this.enter||this.mode!=='walk'||this.seat&&this.seat.down)return;if(this.still)this.rise_();const W=WAY[this.id],s=W.z<0?-1:1;this.go={x:W.x,z:s*(this.hull.w+.42),yaw:-PI/2+W.turn,then:'lean',t:0}}
 lean_(){const W=WAY[this.id];this.mode='lean';this.seat=this.go=this.still=this.from=null;this.bl=1;this.pos.set(W.x,0,W.z);this.yaw=-PI/2+W.turn;this.settle_();this.track(0);/* the lens stays with him for a while, then the show has it again */this.free=Math.max(this.free,2.6);this.hold='over';this.holdT=5;this.lens=null;this.things.phone.visible=false;this.event('mode',null,'lean')}
 /** he has arrived: now he turns round and sits down, or whatever he does */
 sink_(){this.rest_();this.from=null;this.bl=1;this.go=null;this.input.set(0,0,0);this.seat=new Seat(this.figure,this.id,{down:true,x:this.pos.x,z:this.pos.z,yaw:this.yaw,spot:this.spot_,floor:this.fl||(this.fl=(x,z)=>this.floor(x,z)),look:this.gaze,t:this.age});this.settle_()}
 /** one of posing.js. Again: he turns round to the lens, or back to the sky */
 strike(id){const P=POSES.find(p=>p.id===id);if(!P||this.enter||this.auto)return;this.board_=0;if(this.mode==='lean')this.walk();if(this.mode!=='walk')return;const again=this.still&&this.still.P===P&&P.id!=='rail',lens=again?!this.still.lens:!!P.lens;let g;
  if(P.id==='rail')g=this.railing();else{const o=this.out+P.az*(this.side_||1);g={x:this.pos.x,z:this.pos.z,cy:o,yaw:wrap(this.psi-(lens?o+PI:this.out))};/* the lens stands on the other side of his car: a few steps away from it, or it hides his legs */const h=this.hull,z=h.w+(P.id==='squat'?1.75:1.15);if(!this.still&&g.z>0&&g.z<z-.25&&g.x>h.x0-.6&&g.x<h.x1+.6){g.z=z;g.walk=1}}
  if(!g)return;this.go={...g,P,lens,t:0,then:'pose'};if(this.still)this.rise_();this.event('pose',null,id)}
 /** the nearest place at the railing: where he stands, which way he looks, how high its top is */
 railing(){
  const g=railSpot(this,REACH(this.id))
  if(!g)return null
  const cy=this.view.track.th_(g.s)+PI/2
  return {...g,yaw:wrap(this.psi-cy),cy:cy+.66*(this.side_||1)}
 }
 // A smooth tangent to the bay leads up to the opening. Taper out
 // only the component into the wall. Keep deliberate stops at the edge.
 approach(input){
  const D=this.view.track.kit?.deck
  if(!D||this.go||input.z<=0)return super.approach(input)
  const {x,z}=this.body,o=this.land.at(x,z)
  if(o.s<D.s[1]-.6||o.s>D.s[1]+14||o.d<11.9)return super.approach(input)
  const k=sm(12.03,13.27,o.d)*sm(D.s[1]-.53,D.s[1]+.16,o.s)
  const target=input.clone(),v=input.length()
  target.z*=1-k
  const guide=sm(.29,.71,Math.abs(input.x)/v)
  target.x=mix(target.x,Math.sign(target.x)*Math.sqrt(Math.max(0,v*v-target.z*target.z)),guide)
  return super.approach(target)
 }
 /** round the car, not through it */
 route(T){const p=this.pos,h=this.hull,w=h.w+.30,x0=h.x0-.30,x1=h.x1+.30,hit=(a,b)=>{for(let k=0;k<=24;k++){const u=k/24,x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u;if(x>x0&&x<x1&&Math.abs(z)<w)return true}return false},D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);if(!hit(p,T))return T;const C=[[x0-.2,-w-.12],[x1+.2,-w-.12],[x0-.2,w+.12],[x1+.2,w+.12]].map(c=>({x:c[0],z:c[1]}));let best=T,m=1e9;for(const c of C){if(D(p,c)<.18||hit(p,c))continue;let l=1e8;if(!hit(c,T))l=D(c,T);else for(const e of C)if(e!==c&&!hit(c,e)&&!hit(e,T))l=Math.min(l,D(c,e)+D(e,T));l+=D(p,c);if(l<m){m=l;best=c}}return best}
 /** towards this.go: there first, then the right way round, then the pose */
 lead(dt){
  const G=this.go,p=this.pos,home=G.then==='lean',rail=G.P?.id==='rail'
  const far=Math.hypot(G.x-p.x,G.z-p.z),turn=Math.abs(wrap(G.yaw-this.yaw))
  this.jog=this.burst=this.sprint=0
  if((home||rail||G.walk)&&far>(home?.306:.125)&&!G.arrived){
   if(G.via===undefined)G.via=terraceRoute(this,G)
   while(G.via?.length&&Math.hypot(G.via[0].x-p.x,G.via[0].z-p.z)<.33)G.via.shift()
   const q=G.via?G.via[0]||G:this.route(G)
   const x=q.x-p.x,z=q.z-p.z,l=Math.hypot(x,z)||1
   const v=q===G?cl(l*1.32,.22,1):cl(l*1.35,.61,1)
   this.input.set(x/l*v,0,z/l*v)
   this.jog=.72*sm(.54,2.05,l)*sm(1.32,3.24,far)
   // A long trip is fine. A blocked trip must never play the
   // sit-down or rail pose at the wrong end of the lookout.
   if(G.next!==q||l<G.dist-.042){
    G.next=q;G.dist=l;G.stuck=0
   }else if((G.stuck+=dt)>1.38){
    if(!G.retried){G.retried=true;G.via=G.next=undefined}
    else{this.go=null;this.input.set(0,0,0)}
   }
   return
  }
  if(home)return this.sink_()
  G.arrived=true
  if(turn>.34&&(G.turn=(G.turn||0)+dt)<1.9){
   this.input.set(Math.cos(G.yaw)*.20,0,-Math.sin(G.yaw)*.20)
   return
  }
  this.input.set(0,0,0)
  if(this.velocity.length()>.09&&(G.stop=(G.stop||0)+dt)<.5)return
  const at=rail?G.at:p
  this.from=take(this.figure,p.x,p.z,this.yaw)
  this.bl=0;this.dur=.46+.1*turn+(G.P.id==='squat'?.18:0)+(rail?.5*Math.min(.6,far):0)
  this.yaw=G.yaw;this.settle_();this.track(0)
  const K=wayOf(this.id,G.P.id,{x:at.x,z:at.z,yaw:G.yaw,reach:G.reach,
    rail:rail?this.floor(at.x,at.z)+G.top:0})
  this.still={P:G.P,lens:G.lens,K,cy0:this.cy,cy1:G.cy,k:0}
  this.go=null
 }
 /** out of a pose, onto his feet */
 rise_(){const S=this.still;if(!S)return;this.from=take(this.figure,this.pos.x,this.pos.z,this.yaw);this.bl=0;this.dur=S.P.id==='squat'?.5:.34;this.still=null}
 /** the can and the bag stand on the bonnet, within reach of his left hand, as long as he is away */
 rest_(){if(this.spot_)return;/* she sits on the ground: it stands beside her there */if(WAY[this.id].sit==='ground'){const W=WAY[this.id],x=W.x-.36,z=W.z+.17;this.spot_={p:V(x,this.floor(x,z),z),n:V(0,1,0)};return}const p=V(),M=new T.Matrix4(),a=V(),b=V(),c=V(),tris=[],B=[.85,1.50,.25,.80];this.car.g.updateMatrixWorld(true);const inv=this.space.clone().invert();this.car.g.traverse(o=>{const g=o.geometry;if(!o.isMesh||!o.visible||!g||!g.index||!g.attributes.position)return;M.multiplyMatrices(inv,o.matrixWorld);const P=g.attributes.position,I=g.index.array;for(let i=0;i<I.length;i+=3){a.fromBufferAttribute(P,I[i]).applyMatrix4(M);b.fromBufferAttribute(P,I[i+1]).applyMatrix4(M);c.fromBufferAttribute(P,I[i+2]).applyMatrix4(M);if(Math.max(a.x,b.x,c.x)<B[0]||Math.min(a.x,b.x,c.x)>B[1]||Math.max(a.z,b.z,c.z)<B[2]||Math.min(a.z,b.z,c.z)>B[3]||Math.max(a.y,b.y,c.y)>1.4)continue;tris.push([a.clone(),b.clone(),c.clone()])}});
  const top=(x,z)=>{let m=-1;for(const[a,b,c]of tris){const d=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(d)<1e-9)continue;const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/d,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/d,w=1-u-v;if(u<0||v<0||w<0)continue;m=Math.max(m,u*a.y+v*b.y+w*c.y)}return m},[x,z]={tsubame:[1.29,.52],shihu:[1.27,.58]}[this.id]||[1.2,.5],e=.03,A=V(x+e,top(x+e,z),z),A_=V(x-e,top(x-e,z),z),C=V(x,top(x,z+e),z+e),C_=V(x,top(x,z-e),z-e);p.set(x,Math.max(top(x,z),(A.y+A_.y)/2,(C.y+C_.y)/2),z);const n=C.sub(C_).cross(A.sub(A_)).normalize();if(n.y<0)n.negate();this.spot_={p,n}}
 /** which way the show is: from the bay straight over the railing, from anywhere else towards the harbour */
 get out(){if(!this.bay){const p=this.world(this.pos.x,this.pos.z,{});return Math.atan2(SITES[3][1]-p.z,SITES[3][0]-p.x)}const a=this.world(0,0,{}),b=this.world(.09,1,{});return Math.atan2(b.z-a.z,b.x-a.x)}
 advance(dt){
  if(this.mode==='walk'&&!this.still&&!this.seat)return super.advance(dt)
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
 step(dt){const Q=this.seat;if(Q){Q.t+=dt;if(Q.done){this.pos.set(Q.x,0,Q.z);this.yaw=Q.yaw;if(Q.down)this.lean_();else{this.from=take(this.figure,Q.x,Q.z,Q.yaw);this.bl=0;this.dur=.3;this.settle_();this.seat=null}}}
  if(this.board_&&this.mode==='walk'&&!this.seat&&!this.still&&this.bl>=1){const run=this.board_>1;this.board_=0;this.settle_();super.use(run)}
  if(this.mode==='walk'&&!this.seat){if(this.go)this.lead(dt)}
  if(this.mode==='walk'&&!this.still&&!this.seat)super.step(dt);else{this.advance(dt);this.track(0)}if(this.bl<1)this.bl=Math.min(1,this.bl+dt/(this.dur||.4));if(this.still)this.still.k=Math.min(1,this.still.k+dt/1.1)
  if(this.own)this.own.step(dt,this.pos&&this.world(this.pos.x,this.pos.z,{}))
  if(this.free>0)this.free-=dt;if(this.hold&&(this.holdT-=dt)<0)this.hold=null
  this.act(dt)}
 /** his eyes, his face, his hands */
 act(dt){const F=this.fw,H=this.head_,L=F.lights[0]||F.lights[1],t=this.T,A=this.fest.aim(H,this.aim_||(this.aim_={}));let g=[-PI/2+.05,.15];
  if(H.lengthSq()>0&&(A.k||!this.bay)){const l=this.local(A.x,A.z,{}),h=this.local(H.x,H.z,{}),x=l.x-h.x,z=l.z-h.z;g=[-Math.atan2(z,x),cl(Math.atan2(A.y-H.y,Math.hypot(x,z)),-.10,.55)]}
  /* he looks into the lens: his eyes go with it */if(this.still&&this.still.lens&&this.eye_.lengthSq()){const l=this.local(this.eye_.x,this.eye_.z,{}),h=this.local(H.x,H.z,{}),x=l.x-h.x,z=l.z-h.z;g=[-Math.atan2(z,x),cl(Math.atan2(this.eye_.y-H.y,Math.hypot(x,z)),-.45,.45)]}
  g=[this.gaze[0]+wrap(g[0]-this.gaze[0]),g[1]];this.goal_=g;for(const i of[0,1]){const w=3.4,a=(g[i]-this.gaze[i])*w*w-2*w*this.vel[i];this.vel[i]+=a*dt;this.gaze[i]+=this.vel[i]*dt}
  if(this.mode==='lean'&&WAY[this.id].lively){this.aim=(this.aim||0)-dt;const big=L&&F.now-L.t0-L.climb<.5&&F.now-L.t0-L.climb>0&&L.r>=185&&L.at[1]>120,was=this.aimed;if(big&&this.aim<-9&&this.raise<0){this.aim=2.3;this.aimK={...WAY[this.id],R:'point'}}const now=this.aim>0;if(now!==!!was){this.aimed=now;const W=WAY[this.id];if(this.R){this.from=take(this.figure,W.x,W.z,this.yaw);this.bl=0;this.dur=.42}}if(now){this.sip=Math.max(this.sip,1.5)}}else if(this.aim>0)this.aim=0
  this.lit+=(cl((F.sum||0)/3.2,0,1.4)-this.lit)*Math.min(1,dt*(F.sum/3.2>this.lit?9:1.6));this.joy+=((t>0?.35:0)+.65*Math.min(1,this.lit)-this.joy)*Math.min(1,dt*1.3)
  /* a sip, a bite, a pull at the cigarette, when he feels like it */if(this.mode==='walk'){this.lift=0;this.raise=-1}else if(WAY[this.id].R!=='fold'&&this.id!=='mikado'){if(this.raise<0){this.sip-=dt;if(this.sip<0&&!(t>-5&&t<9)){this.raise=0;this.sip=(this.id==='shihu'?6:11)+9*Math.random()}}else{this.raise+=dt;const D=this.id==='shihu'?[.75,.35,.75]:[.95,1.35,1.05];this.lift=sm(0,D[0],this.raise)*(1-sm(D[0]+D[1],D[0]+D[1]+D[2],this.raise));if(this.raise>D[0]+D[1]+D[2]){this.raise=-1;this.lift=0}}}}
 pose(){const f=this.figure,id=this.id,M=MOOD[id],a=this.age,S=this.still,W=WAY[id],floor=this.fl||(this.fl=(x,z)=>this.floor(x,z)),k=this.lift
  if(this.mode==='walk'&&!S&&!this.seat){super.pose();this.R=null}
  else{const K=S?S.K:this.aim>0?this.aimK:W,[y,p]=this.gaze,u=p+.06,R=this.R=pose(f,id,{t:a,look:this.gaze,up:k,floor,way:K,at:S&&S.lens?V(Math.cos(-(this.out-this.psi)),0,0).set(Math.cos(this.yaw)*.55,.95,-Math.sin(this.yaw)*.55):V(Math.cos(u)*Math.cos(y),Math.sin(u)+.14,-Math.sin(y)*Math.cos(u))})
   const b=a%5.3,blink=Math.max(sm(.0,.07,b)*(1-sm(.10,.2,b)),sm(.0,.06,b-2.9)*(1-sm(.09,.18,b-2.9))),wow=this.joy*M.wow,pic=S&&S.lens?1:0;/* 陸承遠 cannot stop talking */const say=!S&&id==='mikado'?Math.max(0,Math.sin(a*1.7)*Math.sin(a*.53+1)*.5+.45)*(.5+.5*Math.sin(a*11.3)*Math.sin(a*6.1+1)):0
   f.features({blink:cl(blink-.35*wow*(1-blink),-.25,1),brow:M.brow+.55*wow+.10*pic,gaze:cl((this.goal_[0]-this.gaze[0])*-1.6,-.6,.6),jaw:k>.8?.22:.05+.20*Math.max(0,wow-.45)+.30*say+(S&&S.P.id==='cheer'?.30*M.wow:0),smile:cl(M.smile+.45*wow+pic*M.pic,0,1.25),down:0,attention:.3*wow},0)}
  if(this.seat){const Q=this.seat,E=Q.end,q=Q.set(Q.down?take(f,E.x,E.z,E.yaw):null);this.pos.set(q.x,0,q.z);this.yaw=q.yaw;this.R.hold=held(f,W)}
  else if(this.bl<1&&this.from){const p=this.mode==='walk'?this.pos:W;between(f,this.from,take(f,p.x,p.z,this.yaw),this.bl);if(this.R)Object.assign(this.R.hold,held(f,this.aim>0?this.aimK:W))}else this.from=null
  /* the shade under his shoes */if(this.R||this.from)for(const s of[0,1]){const n=s?13:7,g=this.ground[s],r=f.actor.joints[n][0],m=f.m[n],p=r.clone().applyMatrix4(m),e=m.elements,w=Math.atan2(-e[2],e[0]),y=floor(p.x,p.z),h=p.y-r.y-y;g.visible=h<.12;g.rotation.y=w;g.position.set(p.x+.064*Math.cos(w),y+.020,p.z-.064*Math.sin(w));g.material.uniforms.opacity.value=cl(.62-3.5*h,0,.62)}
  this.show_()}
 /** what he holds, and what stands on the bonnet while he is away */
 show_(){const T_=this.things,f=this.figure,put=(m,at,axis,along)=>{const Y=axis.clone().normalize(),X=along.clone().addScaledVector(Y,-Y.dot(along)).normalize(),Z=X.clone().cross(Y);m.visible=true;m.matrix.makeBasis(X,Y,Z).setPosition(at);m.matrixWorldNeedsUpdate=true},away=this.mode==='walk'&&!(this.seat&&this.seat.holds)
  for(const n of['can','cup','bag','smoke']){const m=T_[n];if(!m)continue;if(away){if(n==='smoke'||!this.spot_||this.enter){m.visible=false;continue}const q=this.spot_,h=(n==='can'?CAN:n==='cup'?CUP:BAG).h/2;put(m,q.p.clone().addScaledVector(q.n,h+.0005),q.n,V(1,0,0))}else{const h=this.R.hold[n];if(h)put(m,h.at,h.axis,h.along)}}
  if(T_.ball){const m=T_.ball,k=this.lift,j=f.m[16],[r,t]=f.actor.joints[16],al=t.clone().sub(r),e=r.clone().addScaledVector(al.normalize(),.172*(f.actor.joints[16][1].distanceTo(r)/.096)).applyMatrix4(j);m.visible=!away&&!(this.aim>0)&&this.bl>=1&&k>.12&&!(this.raise>1.0);m.matrix.makeTranslation(e.x,e.y,e.z)}
  if(T_.smoke)T_.smoke.material.uniforms.uGlow.value=1.2+3.5*sm(.8,1,this.lift)
  {/* the telephone comes out of the pocket on the way up and goes back on the way down */const m=T_.phone,h=this.R&&this.R.hold.phone;if(h&&away)this.tel=h.clone();const on=away&&this.tel&&(h?this.bl>.42||this.had:this.bl<.40&&this.had);m.visible=!!on;if(!on&&this.bl>=1)this.had=false;if(h&&this.bl>=1)this.had=true;if(on){m.matrix.multiplyMatrices(f.m[10],this.tel);m.matrixWorldNeedsUpdate=true}}}
 draw(cam,dt=.016){const out=this.mode==='walk';if(out||this.free>0){super.draw(cam,dt)}else{this.frame();this.pose();this.wind.hair(this,dt);this.group.matrix.copy(this.space);this.group.updateMatrixWorld(true)}
  const f=this.figure;this.head_.copy(f.actor.centre).applyMatrix4(f.m[4]);const h=this.head_.clone();this.head_.applyMatrix4(this.group.matrix)
  if(this.wisp){const w=this.wisp,U=w.material.uniforms,cup=this.things.cup,c=out?null:this.R.hold.cup||this.R.hold.smoke,W=this.view.sh.uWind.value;w.visible=!!(c||cup&&this.spot_);if(w.visible){if(c)U.uAt.value.copy(c.at).addScaledVector(c.axis,cup?CUP.h/2:.042);else U.uAt.value.copy(this.spot_.p).addScaledVector(this.spot_.n,CUP.h);U.uAt.value.applyMatrix4(this.group.matrix);U.uWsp.value.set(cup?.020:.010,cup?.20:.34,this.age%600,.10*W.x*(.3+W.z));U.uAmt.value=(cup?.34:.55)*(1-.6*this.lift)}}
  const look=this.view.sh.uTerrace.value
  look.w=0
  if(out){
   this.lens='walk';this.shot(cam,dt);this.cam_=cam
   if(this.onTerrace){
    const {x,y,z}=this.head_
    look.set(x,y-.54,z,1)
   }
   return
  }
  if(this.free>0){this.lens='free';this.cam_=cam;return}
  /* which lens: the one he asked for, or the one of this bar */const b=this.T/BAR;let n=this.hold;if(!n){n='over';for(const[k,l]of CUTS)if(b>=k)n=l;if(b>160){const L=['over','face','high','shoulder'];n=L[Math.floor((b-160)/5)%4]}}
  if(n!==this.lens){this.lens=n;this.t0=this.age;this.cut=true}const K=WAY[this.id],t=14*(1-Math.exp((this.t0-this.age)/14)),s=((K.z<0?ACROSS:K.sit==='ground'?SEATED:LENS)[n]||LENS[n])(t,h),y0=this.at_.y,at=(x,y,z)=>{const w=this.world(x,z,{});return V(w.x,y0+y,w.z)},deck=r=>{const k=this.view.track,w=k.pos(r[0],r[1],0,{}),b=k.pos(r[0],19,0,{});return V(w.x,this.view.ground_(b.x,b.z)+r[2],w.z)},p=s.road?deck(s.road):at(...s.p);if(!s.road)p.y=Math.max(p.y,this.high(p.x,p.z)+.35);let q
  if(s.to_)q=deck(s.to_);else if(s.to)q=at(...s.to);else if(s.spot){const[x,z]=spot(...s.spot);q=V(x,s.y,z)}else{const az=s.eye?-this.gaze[0]:s.az*RAD,el=s.eye?this.gaze[1]*.8+.03:s.el*RAD,c=Math.cos(el)*12;q=at(s.p[0]+Math.cos(az)*c,s.p[1]+Math.sin(el)*12,s.p[2]+Math.sin(az)*c);q.y+=p.y-(y0+s.p[1])}
  /* held by a hand, not by a stand */const a=this.age,l=p.distanceTo(q)*.0011;q.x+=l*(Math.sin(a*.83)+.6*Math.sin(a*1.71+1));q.y+=l*(Math.sin(a*.97+2)+.5*Math.sin(a*2.13));q.z+=l*Math.sin(a*.71+4)
  cam.p=p;cam.q=q;cam.fov=s.fov;cam.roll=.004*Math.sin(a*.6);cam.dof=s.to||s.to_?[.0016,p.distanceTo(q)]:[0,30];this.cam_=cam;if(this.cut){this.cut=false;this.view.cut=true}}
 /** the lens for a pose: it glides to the side where he and the sky are both in the picture, from there the finger takes it round him */
 shot(cam,dt){const S=this.still;if(S)this.S_=S;const L=this.S_;this.sw=cl((this.sw||0)+(S?dt/.85:-dt/.55),0,1);if(S&&S.k<1&&!S.own){if(this.quiet<.05&&S.k>.02)S.own=true;else{const u=sm(0,1,S.k);this.cy=wrap(S.cy0+wrap(S.cy1-S.cy0)*u);this.cp+=(S.P.up-this.cp)*Math.min(1,dt*3.4)}}
  this.zm=(this.zm??1)+((ZOOM[this.zoom_||0])-(this.zm??1))*Math.min(1,dt*5);this.eye_.copy(cam.p);if(!this.sw||!L)return
  const u=sm(0,1,this.sw),c=Math.cos(this.cy),s=Math.sin(this.cy),k=Math.cos(this.cp),D=L.P.d*this.zm,H=this.head_,w=this.world(this.pos.x,this.pos.z,{}),g=this.high(w.x,w.z),tall=H.y-g,side=.17*D*(L.P.az<0?-1:1),C=V(H.x-s*side,mix(H.y-.12,g+tall*.62,sm(1.2,3.2,D))+.045*D,H.z+c*side);let d=D
  if(!this.onTerrace)for(let i=2;i<=14;i++){const x=C.x-c*k*D*i/14,z=C.z-s*k*D*i/14;if(this.land.blind?this.land.blind(x,z):this.land.sd(x,z)<.15){d=Math.max(.7,D*i/14-.18);break}}
  const p=V(C.x-c*k*d,Math.max(C.y-Math.sin(this.cp)*d,g+.28),C.z-s*k*d);p.y=Math.max(p.y,this.high(p.x,p.z)+.28);/* his car between him and the lens: over it */{const l=this.local(p.x,p.z,{}),h=this.hull,m=this.local(C.x,C.z,{});let in_=0;for(let i=0;i<=12;i++){const x=l.x+(m.x-l.x)*i/12,z=l.z+(m.z-l.z)*i/12;if(x>h.x0-.2&&x<h.x1+.2&&Math.abs(z)<h.w+.2)in_=Math.max(in_,1)}this.ov=(this.ov||0)+(in_-(this.ov||0))*Math.min(1,dt*4);p.y=mix(p.y,Math.max(p.y,this.at_.y+1.80),this.ov)}
  const q=V(p.x+c*k*3,p.y+Math.sin(this.cp)*3-(p.y-Math.max(C.y-Math.sin(this.cp)*d,g+.28))*Math.min(1,2.2/d)*this.ov,p.z+s*k*3);cam.p.lerp(p,u);cam.q.lerp(q,u);cam.fov=mix(cam.fov,50,u);cam.dof=[.0011*u,d];this.eye_.copy(cam.p)}
 dispose(back){this.view.sh.uTerrace.value.w=0;for(const n in this.things){const m=this.things[n];m.geometry.dispose();m.material.dispose()}if(this.wisp){this.wisp.removeFromParent();this.wisp.geometry.dispose();this.wisp.material.dispose()}super.dispose(back);this.own?.stop()}
}
