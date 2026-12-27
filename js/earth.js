// What the ground sounds like: rings of concrete that sing under the tyres, old paving stones, bars that shake the car, crushed stone, steel plates, leaves, water; the fall you hear before you see it, and the wave that comes up over the wall.
// No file is loaded. The loops are worked out one by one while you are still choosing (audio.js calls frame and blow).
import {patchAt,swept,tideAt,SEA} from './surface.js';import {flood} from './climate.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},R=22050,W=6.28318530718,rnd=Math.random;
/** 想調音量，改這裡：最大音量、速度多少開始有聲音、速度多少到最大（公尺／秒） */
export const GROUND={hum:[.40,3,17],cob:[.62,2,15],bar:[.72,2,14],grit:[.72,1.5,20],leaf:[.60,2,18],tread:[.30,2,13],wade:[.70,2,15],fall:.62,river:.030};
/** 每種路面發出哪幾種聲音：[哪一條, 多大聲（倍）, 轉速 1 時是幾公尺／秒, 最慢, 最快]。第三個寫 0：快慢只稍微跟著車速 */
const VOICE={1:[['hum',1,19,.3,2.3]],3:[['grit',1,0,.72,.5]],4:[['tread',1,11,.35,2.6]],5:[['wade',1,0,.72,.55]],6:[['cob',1,20,.35,1.7]],7:[['cob',.7,26,.35,1.7]],8:[['wade',.13,0,.5,.3]],9:[['grit',.20,0,.55,.4],['cob',.30,34,.3,1]],10:[['wade',.80,0,.46,.35],['grit',.12,0,.5,.3]],11:[['grit',.24,0,1.15,.6]],12:[['grit',.95,0,1.35,.7]],13:[['wade',.55,0,.9,.5]],14:[['grit',.10,0,1.9,.5]],15:[['bar',1,21.6,.3,1.9]],16:[['leaf',1,0,.75,.55]],17:[['grit',.46,0,1.55,.6]],18:[['wade',.10,0,.45,.2]],20:[['wade',.75,0,.85,.5]],21:[['wade',.50,0,.75,.4]],22:[['cob',.26,20,.35,1.7]]};
/** a street under water sounds like the ford */const STOOD={k:5,q:{}};
export class Earth{
 constructor(s){this.s=s;this.V={};this.job=0;}
 /** one loop: samples, whether it goes through the cabin like the tyres do, and how bright it is */
 loop(x,bus,cut){const c=this.s.ctx,b=c.createBuffer(1,x.length,R);b.copyToChannel(x,0);const n=c.createBufferSource();n.buffer=b;n.loop=true;const f=c.createBiquadFilter(),g=this.s.G(0),p=c.createStereoPanner?c.createStereoPanner():null;f.type='lowpass';f.frequency.value=cut;n.connect(f);f.connect(g);if(p){g.connect(p);p.connect(bus);}else g.connect(bus);n.start(0,rnd()*x.length/R);return{n,f,g,p};}
 /** one piece of the work per frame, so that nothing stutters; true when all is ready */
 make(){
  const s=this.s,L=this.T||(this.T={}),norm=(x,k)=>{let m=0;for(const v of x)m=Math.max(m,Math.abs(v));for(let i=0;i<x.length;i++)x[i]*=k/m;return x;},seam=(x,n)=>{const o=x.slice(0,x.length-n);for(let i=0;i<n;i++){const w=i/n;o[i]=x[i]*w+x[o.length+i]*(1-w);}return o;};
  const N=R,n2=R*2.4|0,c=s.ctx,shot=(k,d,f)=>{const n=R*d|0,b=c.createBuffer(1,n,R),x=b.getChannelData(0);f(x,n);norm(x,.8);s.buf[k]=b;};
  switch(this.job++){
  case 0:{
  // rings: one row every nineteen centimetres, a hundred rows a second at nineteen metres a second. Each row is a soft blow; no two alike, or it would be a buzzer
  const P=R/100,hum=new Float32Array(N);for(let k=0;k<100;k++){const v=.72+.5*rnd(),j=(rnd()-.5)*9;for(let i=0;i<P*3;i++){const u=i/R,q=(Math.round(k*P+j)+i+N)%N;hum[q]+=v*Math.min(1,i/5)*(Math.sin(W*96*u)*Math.exp(-u/.012)*.6+Math.sin(W*235*u+1)*Math.exp(-u/.009)+.75*Math.sin(W*520*u+.4)*Math.exp(-u/.006)+.42*Math.sin(W*1080*u)*Math.exp(-u/.0035)+.30*(rnd()*2-1)*Math.exp(-u/.0022));}}
  L.hum=this.loop(norm(hum,.5),s.f1,4200);break;}
  case 1:{
  // crushed stone: thousands of small dry knocks over a low grinding
  const g0=new Float32Array(n2+3000);let l=0,l2=0;for(let i=0;i<g0.length;i++){const w=rnd()*2-1;l+=(w-l)*.12;l2+=(l-l2)*.012;g0[i]=(l-l2)*.55;}
  for(let k=0;k<2600;k++){const i0=rnd()*g0.length|0,v=.10+.9*rnd()**5,d=R*(.0012+.0050*rnd()*rnd()),f=W*(700+3600*rnd()*rnd()),ph=rnd()*6;for(let i=0;i<d*5&&i0+i<g0.length;i++)g0[i0+i]+=v*Math.exp(-i/d)*(.55*(rnd()*2-1)+.62*Math.sin(f*i/R+ph));}
  L.grit=this.loop(norm(seam(g0,3000),.7),s.f1,9000);break;}
  case 2:{
  // tread plate: a finer, harder song
  const t0=new Float32Array(N),Q=R/190;for(let k=0;k<190;k++){const v=.7+.55*rnd();for(let i=0;i<Q*4;i++){const u=i/R;t0[(Math.round(k*Q)+i)%N]+=v*(Math.sin(W*190*u)*Math.exp(-u/.007)*.5+Math.sin(W*640*u)*Math.exp(-u/.006)+.8*Math.sin(W*1430*u+1)*Math.exp(-u/.004)+.4*(rnd()*2-1)*Math.exp(-u/.0012));}}
  L.tread=this.loop(norm(t0,.5),s.f1,5200);break;}
  case 3:{
  // tyres that push through running water
  const w0=new Float32Array(n2+3000);let l=0,l2=0;for(let i=0;i<w0.length;i++){const x=rnd()*2-1;l+=(x-l)*.42;l2+=(l-l2)*.045;w0[i]=(l-l2)*(.75+.35*Math.sin(i/R*W*2.3)*Math.sin(i/R*W*3.7+1));}
  for(let k=0;k<230;k++){const i0=rnd()*w0.length|0,f0=420+1500*rnd(),d=R*(.006+.016*rnd()),v=.10+.30*rnd();let ph=0;for(let i=0;i<d*4&&i0+i<w0.length;i++){ph+=W*(f0*(1+.7*i/d*.25))/R;w0[i0+i]+=v*Math.exp(-i/d)*Math.min(1,i/20)*Math.sin(ph);}}
  L.wade=this.loop(norm(seam(w0,3000),.6),s.f1,8000);break;}
  case 4:{
  // the fall: a low thunder with a bright skin of spray, never still
  const n3=R*4.2|0,a0=new Float32Array(n3+6000);let b1=0,b2=0,b3=0;for(let i=0;i<a0.length;i++){const x=rnd()*2-1;b1+=(x-b1)*.55;b2+=(x-b2)*.085;b3+=(x-b3)*.012;const t=i/R;a0[i]=(x-b1)*.22*(1+.3*Math.sin(t*W*.9))+(b2-b3)*1.25*(1+.18*Math.sin(t*W*.47+2))+b3*2.3;}
  L.fall=this.loop(norm(seam(a0,6000),.55),s.master,9000);break;}
  case 5:{
  // old paving stones: thirty-two joints a second at twenty metres a second, every one a dull knock that shakes the trim
  const P=R/32,k0=new Float32Array(N);for(let k=0;k<32;k++){const v=.65+.6*rnd(),j=(rnd()-.5)*160,f=.85+.3*rnd();for(let i=0;i<P*3;i++){const u=i/R;k0[(Math.round(k*P+j)+i+N)%N]+=v*Math.min(1,i/14)*(Math.sin(W*104*f*u)*Math.exp(-u/.026)*.85+Math.sin(W*232*f*u+1)*Math.exp(-u/.016)*.8+.5*Math.sin(W*560*f*u)*Math.exp(-u/.008)+.26*(rnd()*2-1)*Math.exp(-u/.006));}}
  L.cob=this.loop(norm(k0,.6),s.f1,3000);break;}
  case 6:{
  // the bars that wake up the drifters: eight knocks and a breath, eight knocks and a breath
  const G=R/6,b0=new Float32Array(N);for(let g=0;g<6;g++)for(let q=0;q<8;q++){const v=.85+.25*rnd();for(let i=0;i<R*.05;i++){const u=i/R;b0[(Math.round(g*G+q*G/12)+i)%N]+=v*Math.min(1,i/6)*(Math.sin(W*88*u)*Math.exp(-u/.018)+.8*Math.sin(W*190*u+.6)*Math.exp(-u/.012)+.55*Math.sin(W*430*u)*Math.exp(-u/.007)+.3*(rnd()*2-1)*Math.exp(-u/.003));}}
  L.bar=this.loop(norm(b0,.65),s.f1,3600);break;}
  case 7:{
  // dry leaves: thousands of light, bright scratches, never two alike
  const l0=new Float32Array(n2+3000);let l=0;for(let i=0;i<l0.length;i++){const x=rnd()*2-1;l+=(x-l)*.55;l0[i]=(x-l)*.10*(1+.5*Math.sin(i/R*W*1.7));}for(let k=0;k<1500;k++){const i0=rnd()*l0.length|0,d=R*(.0016+.010*rnd()*rnd()),v=.10+.55*rnd()**3;let q=0;for(let i=0;i<d*4&&i0+i<l0.length;i++){const x=rnd()*2-1;q+=(x-q)*.62;l0[i0+i]+=v*Math.exp(-i/d)*Math.min(1,i/12)*(x-q)*(.6+.4*Math.sin(i*.045+k));}}
  L.leaf=this.loop(norm(seam(l0,3000),.6),s.f1,9500);break;}
  case 8:{
  // blows: a plate that rings under an axle, and water thrown against the floor of the car
  shot('plate',.62,(x,n)=>{const M=[[61,.9,.055],[118,.8,.070],[196,.75,.16],[431,.60,.20],[752,.42,.17],[1214,.30,.12],[1873,.20,.075],[2690,.12,.045]].map(m=>[...m,rnd()*6]);for(let i=0;i<n;i++){const u=i/R;let v=0;for(const[f,a,d,p]of M)v+=a*Math.sin(W*f*u+p)*Math.exp(-u/d);x[i]=(v+.7*(rnd()*2-1)*Math.exp(-u/.004))*Math.min(1,i/8);}});
  shot('splash',1.15,(x,n)=>{let a=0,b=0;for(let i=0;i<n;i++){const u=i/R,w=rnd()*2-1;a+=(w-a)*(.16+.5*Math.exp(-u/.10));b+=(a-b)*.030;x[i]=(a-b)*(1-Math.exp(-u/.006))*(Math.exp(-u/.13)+.42*Math.exp(-u/.42))+.9*Math.sin(W*64*u)*Math.exp(-u/.05);}for(let k=0;k<60;k++){const i0=(.10+.85*rnd())*n|0,f=700+2100*rnd(),d=R*(.003+.007*rnd()),v=.05+.10*rnd();for(let i=0;i<d*4&&i0+i<n;i++)x[i0+i]+=v*Math.exp(-i/d)*Math.sin(W*f*(1+.25*i/d)*i/R);}});
  break;}
  case 9:
  // a wave: the cliff booms, the column hisses up past the wall, then it all comes down on the road
  shot('wave',3.1,(x,n)=>{const at=SEA.land;let a=0,b=0,p=0;for(let i=0;i<n;i++){const u=i/R,w=rnd()*2-1,up=Math.exp(-(((u-.52)/.34)**2)),dn=u<at-.10?0:Math.min(1,(u-at+.10)/.10)*Math.exp(-(u-at)/.55);a+=(w-a)*(.20+.30*up);b+=(a-b)*.022;p+=W*(58-20*Math.min(1,u*2))/R;x[i]=1.25*Math.sin(p)*Math.min(1,u/.02)*Math.exp(-u/.30)+(a-b)*(.85*up+1.25*dn)+(b*2.6)*(Math.exp(-u/.5)*.9+dn*.7);}
   for(let k=0;k<420;k++){const u=at+1.35*rnd()**1.6,i0=u*R|0,f=900+3000*rnd(),d=R*(.0015+.004*rnd()),v=(.05+.20*rnd()**2)*Math.exp(-(u-at)/.8);for(let i=0;i<d*4&&i0+i<n;i++)x[i0+i]+=v*Math.exp(-i/d)*Math.sin(W*f*i/R);}});break;
  default:this.L=L;for(const[n,m]of this.late||[])this.s.play(n,m);this.late=null;}
  return this.L;}
 /** what lies under the four tyres: how much of each voice, and how fast it runs */
 under(a,v,slip){const V=this.V;for(const k in V){V[k].g=0;V[k].r=0;}const t=a.tr;if(!t||!t.pa)return V;
  for(let i=0;i<4;i++){const s=a.s+(i<2?1.25:-1.25),d=(a.d||0)+(i&1?.76:-.76),p=patchAt(t,s,d)||(a.sky&&flood(t,s,a.sky.q.g)>.25?STOOD:null);if(!p)continue;if(p.q.rut>1.5&&swept(p,s,d))continue;const w=.25*(p.k===20?tideAt(a.clock||0):1);for(const[n,g,m,lo,hi]of VOICE[p.k]||[]){const q=V[n]||(V[n]={g:0,r:0}),e=w*g*(1+(n==='grit'||n==='leaf'?.75:.3)*slip);q.g+=e;q.r+=e*(m?cl(v/m,lo,hi):lo+hi*cl(v/26,0,1.3));}}
  return V;}
 /** a: the car you follow. o.ear: how near the falling water is (gorge.js, gatefx.js); o.go: racing or watching the film */
 frame(a,o,set){if(!this.L){this.make();return;}const L=this.L,v=a.spd||0,ins=o.inside,on=o.go&&!o.mute?1:0,G=GROUND,slip=Math.min(1,Math.abs(a.beta||0)*2.4)*sm(5,12,v),own=o.own?1:cl(1.6/(1+o.dist/7),0,.9),V=this.under(a,v,slip);
  for(const n of['hum','cob','bar','grit','leaf','tread','wade']){const q=V[n],[g,v0,v1]=G[n];set(L[n].g.gain,q?on*own*Math.min(1.8,q.g)*g*sm(v0,v1,v)*(ins?1.35:1):0,.05);if(q&&q.g>0)set(L[n].n.playbackRate,q.r/q.g,.05);}
  for(const e of o.said||[])e.k==='wave'?this.wave(e.near*(ins?.75:1),e.size,e.pan):this.stones(e.near*(ins?.6:1),e.pan);
  const e=o.ear;set(L.fall.g.gain,on&&e?(G.fall*e.fall+G.river*e.river)*(ins?.42:1):0,.25);if(e){set(L.fall.f.frequency,(ins?.4:1)*cl(1300+8200*e.fall,900,9000),.3);if(L.fall.p)set(L.fall.p.pan,cl(o.pan||0,-.8,.8),.15);}}
 /** the wave has struck the rocks. near 0..1, late: how long ago */
 wave(near,size,pan){if(this.L&&near>.02)this.s.play('wave',{v:1.5*near*size,pan});}
 /** a handful of stones comes down the slope */
 stones(near,pan){if(near>.03)for(let i=0;i<4;i++)this.s.play('stone',{v:near*(.10+.16*rnd()),r:.75+.7*rnd(),d:i*.11+.16*rnd(),pan});}
 /** something the wheels ran over */
 blow(e,k,own){const P=(n,o)=>this.s.play(n,o),v=e.v||0;
  if(e.t==='plate'){if(e.k===4){const q=k*cl(v/17,.25,1.15)*.60;P('plate',{v:q,r:.94+.14*rnd(),bus:this.s.f1});P('plate',{v:q*.8,r:1.02+.12*rnd(),d:cl(2.5/Math.max(v,4),.03,.3),bus:this.s.f1});}
   else if(e.k===7){const q=k*cl(v/18,.3,1.15);P('thud',{v:q*.55,r:1.05+.2*rnd()});P('plate',{v:q*.34,r:1.75+.3*rnd(),bus:this.s.f1});P('clink',{v:q*.10,r:.7+.1*rnd()});}
   else P('thud',{v:k*.13*cl(v/20,.2,1),r:1.35,bus:this.s.f1});return;}
  if(e.t==='surf'){P('splash',{v:k*1.6*v,r:.72});P('splash',{v:k*1.2*v,r:1.05,d:.07});P('thud',{v:k*.7*v,r:.6});return;}
  const q=cl(v/20,.2,1);switch(e.k){
   case 5:P('splash',{v:k*1.15*cl(v/16,.3,1.2),r:.92+.12*rnd()});return;
   case 13:P('splash',{v:k*.55*cl(v/16,.3,1.2),r:1.2+.12*rnd()});return;
   case 10:P('splash',{v:k*.70*cl(v/16,.3,1.1),r:.62});P('thud',{v:k*.30*q,r:.7});return;
   case 21:P('splash',{v:k*.45*q,r:1.5});P('thud',{v:k*.22*q,r:1.2});return;
   case 3:case 17:case 12:P('thud',{v:k*(e.k===3?.34:.22)*q,r:.9});P('stone',{v:k*(e.k===3?.30:.18)*q,r:e.k===3?.8:1.4});return;
   case 6:case 7:P('thud',{v:k*.32*q,r:.95});P('stone',{v:k*.12*q,r:.6});return;
   case 9:P('thud',{v:k*.40*q,r:.72});return;}
  if(e.k===4||e.from===4){P('plate',{v:k*.7*cl(v/17,.25,1.1),r:.82,bus:this.s.f1});P('thud',{v:k*.3,r:.85});}}
}
