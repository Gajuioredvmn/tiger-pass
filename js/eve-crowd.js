// 跨年夜觀景台上的人：倒數前往欄杆聚，一起數，零點跳起來歡呼；放的時候有人拍、有人指、有人鼓掌，大朵的炸開整排一起叫；坐著的和咖啡車老闆也抬頭看
// The people at the lookout on New Year's Eve. Before midnight they gather at the railing, they count, they jump; afterwards some film it, some point, some clap, and a big one makes the whole row shout. Who sits and who works looks up as well. What an act looks like is in party-pose.js.
import * as T from '../lib/three.module.min.js'
import {propFrame,holdingCamera,readyAfter,ROW} from './spectator.js'
import {ACT,HELD} from './party-pose.js'
import {stepSize} from './street-motion.js'
import {LENGTH} from './fireshow.js'
import {VCOM,FCOM} from './glsl.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},PI=Math.PI,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a}
/** who comes: metres along the road, from its middle; who; p: he has a telephone, k: a sparkler; from: the way he comes, t: when he is there */
export const COME=[
 [99.09,21.93,'child',{k:1}],[99.91,21.80,'lady'],[100.80,21.80,'uncle',{p:1}],
 [94.39,21.80,'boy',{from:[[95.6,17.0],[95.2,20.2]],t:-9}],[95.26,21.80,'girl',{p:1,from:[[96.2,17.1],[95.8,20.2]],t:-8.6}],
 [88.60,21.93,'child',{from:[[87.9,16.9],[87.95,20.4]],t:-12.4}],[89.39,21.80,'auntie',{p:1,from:[[88.4,16.6],[88.0,18.2],[88.2,20.2]],t:-10.6}],[90.28,21.80,'tourist',{p:1}],
 [85.83,21.80,'uncle'],[86.75,21.80,'lady',{p:1}],[87.66,21.80,'grandpa'],
 [81.25,21.80,'boy',{k:1,from:[[81.0,17.0]],t:-7}],[82.13,21.80,'girl',{from:[[81.6,16.8]],t:-6.6}],[83.01,21.80,'porter',{from:[[82.3,17.1]],t:-6}],
 [78.98,21.80,'uncle'],[79.88,21.80,'auntie',{p:1}],
 [72.77,21.80,'lady',{from:[[72.3,17.0]],t:-10}],[73.66,21.80,'boy',{p:1,from:[[72.9,16.9]],t:-9.6}],
 [67.21,21.80,'tourist',{p:1}],[68.10,21.80,'girl'],
 [59.20,21.80,'uncle'],[60.09,21.80,'lady',{p:1}],
 [98.75,20.86,'tourist',{p:1}],[92.05,20.90,'boy',{from:[[92.4,17.1]],t:-5}],[80.35,20.84,'girl',{p:1,k:0,from:[[79.8,17.0]],t:-5.5}],[77.49,21.10,'granny'],[78.4,21.12,'grandpa']]
const RAIL=22.2
function roomForArms(people){
 for(const p of people){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  let left=0,right=0
  for(const q of people){
   const x=q.x-p.x,z=q.z-p.z
   if(p===q||x*x+z*z>1.28||Math.abs(p.y-q.y)>.38)continue
   const side=x*c-z*s,depth=x*s+z*c
   const squeeze=sm(1.09,.69,Math.abs(side))*sm(.70,.20,Math.abs(depth))
   if(side<0)right=Math.max(right,squeeze)
   else left=Math.max(left,squeeze)
  }
  p.closeR=right;p.closeL=left
 }
}
/** nobody is cross tonight (faces of crowd_faces.webp) */
const GLAD={uncle:[1,12,9],granny:[21,19],fishman:[9,1],fishwife:[13,15],girl:[6,5,7],boy:[1,0],lady:[7,6,5],tourist:[10,1],clerk:[10],child:[22],fisher:[21,16],auntie:[13,15],grandpa:[21,16],porter:[1,9],sitlady:[7,6],situncle:[12,9],sitgranny:[21,19],sitgirl:[6,7],sitclerk:[10],sitman:[1]}
/** who might say that, how long it takes, what he does with his hands meanwhile (data/air/crowd.mp3) */
const LINES={a1:[['girl','lady','auntie'],1.6,ACT.wow],a2:[['uncle','boy','porter','tourist'],1.5,ACT.point],a3:[['lady','auntie','girl'],2,ACT.point],a4:[['boy','tourist','uncle'],1.1],a5:[['child'],1.6,ACT.point],a6:[['uncle','boy','porter'],1.3,ACT.wave],a7:[['auntie','granny','lady'],2.1,ACT.clap],a8:[['boy','tourist','uncle'],1.6,ACT.wow],a9:[['lady','girl','auntie'],1.2],a10:[['uncle','porter','boy'],1.8,ACT.point]}
export class EveCrowd{
 /** say: what one hears of them (firesound.js: folk): which sound, who, how loud */
 constructor(view,fw,say=()=>{}){this.say=say;this.hush=0;this.line=0;this.said=-1;const F=this.F=view.folk,C=this.C=F.C,t=view.track;this.view=view;this.fw=fw;/* nobody sits under a parasol to look at the sky */if(view.cafe?.fold)view.cafe.fold.value=1;this.U=F.U;this.L=[];this.busy=0;const R=F.rows,G=view.kit.guests,cast=F.cast,out=s=>{const h=t.th_(s),q=G.rail?G.rail[0]:1;return Math.atan2(-Math.sin(h)*q,Math.cos(h)*q)};let n=0;this.set_=new Set();this.atRail=new Set()
  this.was=[];const keep=i=>this.was.push([i,R.pa.slice(i*8,i*8+8),R.da.slice(i*16,i*16+16),cast[i],R.off[i]])
  const at=(s,d)=>{const p=t.pos(s,d,0,{});return{x:p.x,z:p.z,y:view.ground_(p.x,p.z)}};/* the van throws its light a little way over the boards */const van=view.cafe&&view.cafe.L.find(e=>!e.set&&Math.hypot(e.o.x-at(90,20).x,e.o.z-at(90,20).z)<40);this.light=e=>{const q=e.i*16,d=van?Math.hypot(e.x-van.o.x,e.z-van.o.z):99,k=125/(1+(d/2.7)**2);R.da[q+12]=k;R.da[q+13]=k*.78;R.da[q+14]=k*.52;R.da[q+15]=255}
  const glad=(a,i)=>GLAD[a]?GLAD[a][i%GLAD[a].length]:-1,add=(i,o)=>{const e={i,act:ACT.rest,until:0,cool:0,K:0,ph:0,v:0,seed:((Math.sin((i+3)*78.233)*43758.5453)%1+1)%1,...o};this.L.push(e);this.set_.add(i);return e}
  for(let i=0;i<F.n0;i++){const j=i*8,y=R.pa[j+1];
   if(y<-800){const w=COME[n++];if(!w)continue;const[s,d,name,o={}]=w,kid=name==='child',p=at(s,d);keep(i);cast[i]=C.by[name];R.off[i]=0;const e=add(i,{name,kid,home:p,x:p.x,y:p.y,z:p.z,face:out(s)+(Math.sin(i*5.1)*.10),yaw:0,sc:(kid?.72:.97)+.04*Math.sin(i*2.7),phone:!!o.p,spark:!!o.k,rail:!kid&&d>21.5,gap:RAIL-d,free:1,path:o.from?[...o.from.map(q=>at(...q)),p]:null,t:o.t});e.yaw=e.face;C.set(i,cast[i],i*3+11,3,glad(name,i));R.da[i*16+5]=Math.round(e.seed*255);e.seed=R.da[i*16+5]/255}
   else{if(R.off[i])continue;let a=C.A[cast[i]].n;const sit=/^sit/.test(a),job=R.da[i*16+3]>>3;const o=t.locateFull(R.pa[j],R.pa[j+2],{});if(o.s>400)continue;keep(i);const e=add(i,{name:a,sit,job,x:R.pa[j],y,z:R.pa[j+2],yaw:R.pa[j+3],face:R.pa[j+3],sc:R.pa[j+7],seed:(i*.6180)%1});
    if(a==='courier'){/* both hands in his pockets: somebody else stands there tonight */a=e.name=i%2?'uncle':'boy';cast[i]=C.by[a]}
    if(sit||job===1)C.set(i,cast[i],i,0,glad(a,i));
    if(!sit&&job!==1){/* on his own feet: he turns round to the sea if he looks the other way */e.free=1;e.gap=RAIL-Math.abs(o.d);e.kid=a==='child';e.rail=!e.kid&&e.gap<.62&&e.gap>.3;e.phone=i%3===0;const f=out(o.s);if(Math.cos(e.yaw-f)<.92)e.turn=-13+6*e.seed;e.face=f+.12*Math.sin(i*3.3);C.set(i,cast[i],i,3,glad(a,i));R.da[i*16+5]=Math.round(e.seed*255);e.seed=R.da[i*16+5]/255}}}
  if(F.life===undefined&&F.street&&F.street.life)F.street.life.party=this.set_;C.ready();
  this.ear=(what,s)=>{if(what==='burst')this.big(s)};fw.ears.push(this.ear);this.props(view.sh);this.T=null}
 /** telephones and sparklers */
 props(sh){const N=16,g=this.g=new T.Group(),mk=(geo,n,vs,fs,o)=>{const q=new T.InstancedBufferGeometry();q.index=geo.index;for(const k of['position','normal'])q.setAttribute(k,geo.attributes[k]);const ib=new T.InstancedInterleavedBuffer(new Float32Array(n*8),8);ib.setUsage(T.DynamicDrawUsage);q.setAttribute('aA',new T.InterleavedBufferAttribute(ib,4,0));q.setAttribute('aB',new T.InterleavedBufferAttribute(ib,4,4));q.instanceCount=0;const m=new T.Mesh(q,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...sh},vertexShader:VCOM+vs,fragmentShader:FCOM+fs,...o}));m.frustumCulled=false;m.matrixAutoUpdate=false;g.add(m);return{m,q,ib,n:0}}
  this.tel=mk(new T.BoxGeometry(.152,.078,.0085),N,`in vec3 position,normal;in vec4 aA,aB;out vec3 vO,vN;
   mat2 rotatePair(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
   vec3 grip(vec3 v){
    v.yz=rotatePair(aB.x)*v.yz;
    v.xz=rotatePair(aB.y)*v.xz;
    v.yz=rotatePair(aB.z)*v.yz;
    v.xz=rotatePair(aA.w)*v.xz;
    return v;
   }
   void main(){vO=position;vN=grip(normal);place(aA.xyz+grip(position)*aB.w);}`,
   `in vec3 vO,vN;
   void main(){
    // A horizontal case is held at both ends. Keep the lenses
    // between the hands and the display on the thumb side.
    vec2 p=vO.xy*1000.;
    float aa=clamp(max(fwidth(p.x),fwidth(p.y)),.4,3.);
    vec2 corner=abs(p)-vec2(69.,32.);
    float edge=length(max(corner,0.))+min(max(corner.x,corner.y),0.);
    if(edge>7.)discard;
    vec3 c=vec3(.012,.018,.027)+.048*shI(normalize(vN));
    c+=.044*smoothstep(4.-aa,6.+aa,edge);
    if(vO.z>.004){
     vec2 a=p-vec2(-4.,13.);
     float plate=length(vec2(max(abs(a.x)-11.,0.),a.y));
     c=mix(c,vec3(.006,.009,.016),1.-smoothstep(9.-aa,9.+aa,plate));
     vec2 l=vec2(abs(a.x)-9.,a.y);
     float r=length(l);
     c+=vec3(.29,.32,.34)*(1.-smoothstep(.6,1.5+aa,abs(r-5.8)));
     c+=vec3(.17,.29,.38)*(1.-smoothstep(.65,1.35+aa,length(l-vec2(-1.4,1.4))));
     c+=vec3(.51,.42,.27)*(1.-smoothstep(1.,2.+aa,length(a-vec2(25.,0.))));
    }else if(vO.z<-.004&&edge<2.5){
     vec2 q=vO.xy/vec2(.0715,.0345);
     vec3 k=vec3(.016,.022,.050)*(1.2+q.y);
     if(uFwK>0.)for(int i=0;i<3;i++){
      vec2 o=vec2(.45*float(i-1),.30-.22*float(i));
      k+=uFwC[i].rgb/(1.+max(max(uFwC[i].r,uFwC[i].g),uFwC[i].b))*exp(-dot(q-o,q-o)*5.)*1.5;
     }
     k+=vec3(.9,.62,.30)*(1.-smoothstep(-.72,-.62,q.y))*step(.5,h21(floor(q*vec2(22.,9.))))*.6;
     c=k*1.35+.02;
    }
    oC=vec4(c,-1./vZ);
   }`,{side:T.DoubleSide})
  /* the wire of a sparkler */this.wire=mk(new T.BoxGeometry(.0035,.20,.0035),6,`in vec3 position,normal;in vec4 aA,aB;out vec3 vN;void main(){float c=cos(aA.w),s=sin(aA.w),u=cos(aB.x),v=sin(aB.x);vec3 p=position;p.yz=vec2(p.y*u-p.z*v,p.z*u+p.y*v);vN=normal;place(aA.xyz+vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s));}`,`in vec3 vN;void main(){vec3 c=vec3(.05)+.10*shI(normalize(vN));oC=vec4(c,-1./vZ);}`,{})
  this.fire=mk(new T.PlaneGeometry(1,1),6,`in vec3 position,normal;in vec4 aA,aB;out vec2 vQ;flat out float vS;void main(){vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vQ=position.xy*2.;vS=aA.w;place(aA.xyz+(X*position.x+Y*position.y)*aB.x);}`,
   `in vec2 vQ;flat in float vS;void main(){float r=length(vQ),a=atan(vQ.y,vQ.x),f=floor(uTime*24.+vS*9.),s=0.;for(int i=0;i<3;i++){float n=9.+4.*float(i),k=floor(a/6.2831853*n+h21(vec2(f,float(i)))*n),h=h21(vec2(k,f+float(i)*7.)),d=abs(fract(a/6.2831853*n+h21(vec2(f,float(i)))*n)-.5)*r*6.28/n;s+=smoothstep(.030,.0,d)*step(r,.25+.75*h)*(1.-r)*(.4+h);}vec3 c=vec3(1.,.66,.30)*s*2.6+vec3(1.,.86,.62)*exp(-r*r*90.)*7.+vec3(1.,.55,.22)*exp(-r*r*7.)*.32*(1.-r);oC=vec4(c*smoothstep(1.,.8,r),0.);}`,{transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});this.fire.m.renderOrder=64
  this.view.scene.add(g)}
 /** a new act for one of them */
 do(e,act,sec){
  const free=HELD[e.name]
  if(free&&!free[1]&&(act===ACT.clap||act===ACT.film))act=ACT.wave
  // A shell, a remark and the countdown can all arrive within the
  // same reach. Finish that reach and keep only the latest reaction.
  if(act!==e.act&&this.now<e.ready){
   e.queued={act,sec}
   return
  }
  e.queued=null
  e.until=this.now+sec
  if(e.act===act)return
  const a=this.U.uTask.value.image.data,j=e.i*4
  a[j]=200+act+16*e.act
  a[j+1]=this.now
  e.ready=this.now+readyAfter(e.act,act)
  e.was=e.act;e.act=act;e.t0=this.now
 }
 calm(e,sec=4+7*Math.random()){this.do(e,e.spark&&this.T>3&&this.T<150?ACT.sparkle:e.rail?ACT.rail:ACT.rest,sec)}
 /** a shell has opened: how big it is, and who cannot keep quiet */
 big(s){if(this.T===null||this.T<0)return;const w=cl((s.r-120)/130,0,1)*(s.K&&s.K.low?.5:1),P=this.C.party;if(w>.25){P.uParty.value.y=Math.max(w,P.uParty.value.y*Math.exp(-(this.now-P.uParty.value.z)*1.1));P.uParty.value.z=this.now}
  if(w<.2||this.quiet)return;let n=0;for(const e of this.L){if(e.act===ACT.film||e.path||this.now<e.cool||e.job===1&&w<.7||Math.random()>.16+.34*w+(e.kid?.25:0))continue;n++;e.cool=this.now+4.5+7*Math.random();const r=Math.random();e.next=[this.now+.12+.55*Math.random(),r<.34?ACT.wow:r<.60?ACT.cheer:r<.84?ACT.clap:ACT.point,1.4+1.5*Math.random()]}
  /* and one hears it */if(this.now>this.hush&&n>3&&w>.35){this.hush=this.now+3.6+4*Math.random();const c=this.some();this.say(w>.8?(Math.random()<.5?'wow1':'wow3'):Math.random()<.5?'wow0':'wow2',c,.20+.16*w,.12+.12*Math.random());if(w>.7&&Math.random()<.45)this.say(Math.random()<.5?'clap0':'clap2',this.some(),.20,1.5+.5*Math.random())}}
 /** one of them, as the place a sound of many comes from */
 some(){const L=this.L.filter(e=>e.rail);return this.where_(L[Math.random()*L.length|0]||this.L[0])}
 where_(e){return{x:e.x,y:e.y+1.45,z:e.z}}
 /** what one hears by the clock: the counting, the first moment, the end; and in between now and then a sentence */
 voice(t){const s=Math.floor(t),n=this.now;if(s!==this.said){const w=this.said;this.said=s;if(s>=-10&&s<0){this.say('n'+-s,this.near_(0),.40+.02*(10+s),0);if(s>=-5)this.say('n'+-s,this.near_(1),.22,.03)}if(s===0&&w===-1){this.say('happy0',this.near_(0),.62,.12);this.say('happy1',this.near_(1),.40,.34);this.say('wow3',this.near_(0),.36,1.7);this.say('clap1',this.near_(0),.26,2.9);this.hush=n+6;this.line=n+17}if(s===LENGTH-4||s===LENGTH+1){this.say('wow1',this.near_(0),.42);this.say('clap1',this.near_(0),.34,.5);this.say('clap0',this.near_(1),.26,1.3);this.hush=n+5}if(s===LENGTH+7)this.line=n}
  if(n<this.line||t<4||this.quiet||n<this.hush-3)return;this.line=n+13+17*Math.random();const over=t>LENGTH+4,K=(over?['a6','a7','a9']:['a1','a2','a3','a4','a5','a8','a9','a10']).filter(k=>k!==this.last),k=K[Math.random()*K.length|0],c=LINES[k],L=this.L.filter(e=>!e.path&&c[0].includes(e.name));if(!L.length)return;const e=L[Math.random()*L.length|0];this.last=k;e.talk=n+c[1];if(c[2]!==undefined&&e.act!==ACT.film)this.do(e,c[2],c[1]+.8);this.say(k,this.where_(e),.42,.1)}
 /** whoever stands nearest to the lens, or somebody further on */
 near_(k){const c=this.view.cam.position,L=this.L.filter(e=>e.rail&&!e.path).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z));return this.where_(L[Math.min(L.length-1,k?9:2)]||this.L[0])}
 step(dt,t,eye){const U=this.U,now=this.now=U.uTime.value,P=this.C.party,R=this.F.rows,first=this.T===null,F=this.fw;/* once more from the beginning */if(!first&&t<this.T-1)for(const e of this.L){e.until=0;e.next=null;e.look=null}this.T=t;P.uParty.value.x=t;P.uParty.value.w=1;this.quiet=t>112*2.5&&t<119*2.5
  /* what there is to look at: the flower that has just opened, or the one on its way up */{const s=[...F.lights,...F.S].reduce((m,s)=>{if(!s)return m;const a=F.now-s.t0-s.climb,v=a<0?(s.climb>1?.35:0):a<s.life*.7?1+s.r/300-a*.6:0;return v>m[1]?[s,v]:m},[null,0])[0];if(s!==this.seen){this.seen=s;for(const e of this.L)if(Math.random()<.86){e.then=s;e.when=now+.06+.5*e.seed+.15*Math.random()}}}
  let move=false;for(const e of this.L){
   if(first){const j=e.i*4,a=U.uTask.value.image.data;a[j]=200;a[j+1]=now-9;e.gy=0;e.gp=.02;e.vy=e.vp=0;if(e.path){const D=e.path.reduce((s,p,k,L)=>k?s+Math.hypot(p.x-L[k-1].x,p.z-L[k-1].z):0,0);e.long=D;e.speed=1.12+.2*e.seed;e.go=e.t-D/e.speed;if(t>e.t){e.path=null}}if(e.free&&!e.path){if(e.turn!==undefined&&t>e.turn+2){e.yaw=e.face;e.turn=undefined}this.put(e);move=true}}
   if(e.path){this.walk(e,dt,t);move=true;continue}
   // Once an onlooker has reached the rail there is nowhere further
   // to step. Keep the drawn feet, telephone and occupied place together.
   if(e.free&&e.gap<1.5)this.atRail.add(e.i)
   if(e.turn!==undefined&&t>e.turn){const d=wrap(e.face-e.yaw);if(Math.abs(d)<.02){e.turn=undefined;e.K=0;e.yaw=e.face}else{e.yaw+=Math.sign(d)*Math.min(Math.abs(d),dt*2.1);e.K=.45*sm(0,.4,Math.abs(d));e.ph+=dt*7}this.put(e);move=true}
   this.think(e,t)}
  this.eyes(dt);this.voice(t)
  // A neighbour on one side changes that arm only. Recompute when the
  // group forms or moves, not for each spectator on every draw call.
  if(first||move)roomForArms(this.L)
  U.uTask.value.needsUpdate=true;if(move){U.uPos.value.needsUpdate=true;U.uDat.value.needsUpdate=true;if((this.busy+=dt)>.4||first){this.busy=0;this.F.again()}}
  this.hands()}
 /** where in the sky a shell is at this moment */
 where(s){const F=this.fw,k=cl((F.now-s.t0)/Math.max(.1,s.climb),0,1),lo=s.K&&s.K.low;return lo?[(s.from[0]+s.at[0])/2,s.at[1]+45,(s.from[2]+s.at[2])/2]:[s.from[0]+(s.at[0]-s.from[0])*k,s.from[1]+(s.at[1]-s.from[1])*(1-Math.pow(1-k,1.75)),s.from[2]+(s.at[2]-s.from[2])*k]}
 /** everybody's eyes: they follow the shell, find the next one a little later, and now and then the face of whoever stands beside them */
 eyes(dt){const now=this.now,a=this.U.uTask.value.image.data,at=new Map(),h=Math.min(dt,.05);for(const e of this.L){if(e.when&&now>e.when){e.look=e.then;e.when=0}let y=0,p=.02;if(e.path&&e.k!==undefined){p=-.04}else if(e.aside&&now<e.aside[1]){y=e.aside[0];p=.0}else if(e.look){let w=at.get(e.look);if(!w)at.set(e.look,w=this.where(e.look));const x=w[0]-e.x,z=w[2]-e.z,l=Math.hypot(x,z);y=cl(wrap(Math.atan2(x,z)-e.yaw),-1.35,1.35);p=cl(Math.atan2(w[1]-e.y-1.45*e.sc,l),-.1,.62)}else{y=.35*Math.sin(now*.21+e.seed*40)*(e.sit?.6:1);p=.03+.03*Math.sin(now*.17+e.seed*20)}
   const w=5+3*e.seed;e.vy+=(w*w*(y-e.gy)-2*w*e.vy)*h;e.gy+=e.vy*h;e.vp+=(w*w*(p-e.gp)-2*w*e.vp)*h;e.gp+=e.vp*h;const j=e.i*4;a[j+2]=(now<(e.talk||0)?1000:0)+Math.round((cl(e.gp,-.19,.7)+.2)*1000)+cl(e.gap||0,0,.99);a[j+3]=e.gy}}
 think(e,t){const n=this.now;if(e.next&&n>e.next[0]){this.do(e,e.next[1],e.next[2]);e.next=null;return}
  if(e.queued&&n>=e.ready){this.do(e,e.queued.act,e.queued.sec);return}
  if(t<-10.4){if(e.act===ACT.rest&&e.rail||n>e.until)this.calm(e,9);return}
  if(t<0){/* the last ten seconds */if(e.phone){if(t>-8.5+5*e.seed)this.do(e,ACT.film,14+9*e.seed);return}if(e.job!==1&&t>-10+3.2*e.seed*(e.rail?1.6:1)&&(e.seed*7.3)%1<.82)this.do(e,ACT.pump,3);return}
  if(t<5.5+4*e.seed){if(e.act!==ACT.film&&e.act!==ACT.cheer)this.do(e,(e.seed*11.7)%1<.86||e.kid?ACT.cheer:ACT.clap,5.5+4*e.seed-t);return}
  if(t>LENGTH-16&&t<LENGTH+7){if(e.act!==ACT.film&&n>e.until)this.do(e,(e.seed*5.1+t*.1)%1<.6?ACT.cheer:ACT.clap,2.5+2*Math.random());return}
  if(n<e.until)return;if(e.act!==ACT.rest&&e.act!==ACT.rail&&e.act!==ACT.sparkle||this.quiet||t>LENGTH){this.calm(e);return}
  const r=Math.random();if(e.phone&&r<.42)this.do(e,ACT.film,7+9*Math.random());else if(r<.52&&!e.sit)this.do(e,ACT.point,1.8+1.6*Math.random());else if(r<.60)this.do(e,ACT.clap,2.2+Math.random());else{this.calm(e);if(!e.job&&r>.86){/* did you see that */const o=this.L.reduce((m,q)=>{if(q===e||q.path)return m;const d=Math.hypot(q.x-e.x,q.z-e.z);return d<m[1]?[q,d]:m},[null,1.5])[0];if(o){e.aside=[cl(wrap(Math.atan2(o.x-e.x,o.z-e.z)-e.yaw),-1.3,1.3),n+1.3+1.2*e.seed]}}}}
 /** along his way, slower at the end, and round to the sea */
 walk(e,dt,t){if(t<e.go){const[a,b]=e.path;e.x=a.x;e.y=a.y;e.z=a.z;e.yaw=Math.atan2(b.x-a.x,b.z-a.z);this.put(e);return}
  const L=e.path,left=()=>{let s=0,x=e.x,z=e.z;for(let k=e.k||1;k<L.length;k++){s+=Math.hypot(L[k].x-x,L[k].z-z);x=L[k].x;z=L[k].z}return s};if(e.k===undefined){e.k=1;e.x=L[0].x;e.z=L[0].z}const rest=left(),v=e.v+=(Math.min(e.speed,.25+rest*1.5)-e.v)*Math.min(1,dt*5);let d=v*dt;while(d>0&&e.k<L.length){const p=L[e.k],x=p.x-e.x,z=p.z-e.z,l=Math.hypot(x,z);if(l<=d){e.x=p.x;e.z=p.z;d-=l;e.k++}else{e.x+=x/l*d;e.z+=z/l*d;d=0}}
  const p=L[Math.min(e.k,L.length-1)],near=sm(.75,.12,rest),to=rest>.02?Math.atan2(p.x-e.x,p.z-e.z):e.face,w=wrap(e.face-to)*near+to;e.yaw=wrap(e.yaw+cl(wrap(w-e.yaw),-dt*3.4,dt*3.4));e.y=this.view.ground_(e.x,e.z);e.len=stepSize(e.name,e.sc,Math.max(.6,v));e.ph+=PI*v*dt/e.len;e.K+=(sm(.04,.5,rest)-e.K)*Math.min(1,dt*6);
  if(rest<.02&&Math.abs(wrap(e.face-e.yaw))<.03){e.path=null;e.K=0;e.x=e.home.x;e.z=e.home.z;e.yaw=e.face;this.calm(e,3)}this.put(e)}
 put(e){const R=this.F.rows,j=e.i*8;R.pa[j]=R.base[j]=e.x;R.pa[j+1]=R.base[j+1]=e.y;R.pa[j+2]=R.base[j+2]=e.z;R.pa[j+3]=R.base[j+3]=e.yaw;R.pa[j+4]=R.base[j+4]=0;R.pa[j+5]=e.K>.002?2*Math.round((e.len||.3)*1000)+Math.min(.999,e.K):0;R.pa[j+6]=e.K>.002?e.ph%(2*PI):0;R.pa[j+7]=R.base[j+7]=e.sc;this.light(e)}
 /** Attach the phone and the wire to the actual animated grip. */
 hands(){
  const now=this.now,P=this.tel,Q=this.fire,w=this.handPoint??=new Float32Array(4)
  const pose=this.C.perform(this.L,now)
  P.n=Q.n=0
  for(let j=0;j<this.L.length;j++){
   const e=this.L[j],dt=now-e.t0
   const film=holdingCamera(e,dt)
   const sp=e.act===ACT.sparkle?sm(.21,.42,dt):0
   if(!(film>0||sp>0)||e.path)continue
   const pivot=this.C.A[this.C.by[e.name]].ja[0]-.36
   if(film>0&&P.n<16){
    propFrame(pose,j,e,pivot,true,w)
    const k=j*ROW
    P.ib.array.set([...w,Math.atan2(pose[k+21],pose[k+22]),pose[k+48],pose[k+49],e.sc],P.n++*8)
   }
   if(sp>0&&Q.n<6){
    propFrame(pose,j,e,pivot,false,w)
    const [x,y,z,yaw]=w,s=Math.sin(yaw),c=Math.cos(yaw)
    Q.ib.array.set([x+.1*s,y+.17,z+.1*c,e.seed,.34*sp,0,0,0],Q.n*8)
    this.wire.ib.array.set([x+.05*s,y+.085,z+.05*c,yaw,.53,0,0,0],Q.n++*8)
   }
  }
  this.wire.n=Q.n;for(const o of[P,Q,this.wire]){o.q.instanceCount=o.n;o.m.visible=o.n>0;if(o.n)o.ib.needsUpdate=true}}
 dispose(){this.C.perform([],0);if(this.view.cafe?.fold)this.view.cafe.fold.value=0;const F=this.F,R=F.rows,a=this.U.uTask.value.image.data;this.C.party.uParty.value.set(0,0,0,0);for(const[i,p,d,c,o]of this.was){R.pa.set(p,i*8);R.base.set(p,i*8);R.da.set(d,i*16);F.cast[i]=c;R.off[i]=p[1]<-800?2:o;a.fill(0,i*4,i*4+4);this.C.set(i,c,i,0)}this.C.ready();if(F.street&&F.street.life)F.street.life.party=null;this.U.uTask.value.needsUpdate=this.U.uPos.value.needsUpdate=this.U.uDat.value.needsUpdate=true;F.again();const k=this.fw.ears.indexOf(this.ear);if(k>=0)this.fw.ears.splice(k,1);this.g.removeFromParent();for(const o of[this.tel,this.fire,this.wire]){o.q.dispose();o.m.material.dispose()}}
}
