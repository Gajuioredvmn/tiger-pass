// 路上別人的聲音：喇叭（機車細細的、小車兩個音、大車氣喇叭）、從旁邊開過去的車、撞到的聲音、垃圾車放的〈給愛麗絲〉。都算出來的，不用再下載
// What the other people on the road sound like. Everything is worked out here, nothing to download: horns, engines going by, a crash some way off, and the garbage truck with its tune (Beethoven, 1810).
import {project,point,place} from './space.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,R=22050,TAU=Math.PI*2
export class StreetSound{
 constructor(snd){this.s=snd;this.v=[];this.near=[]}
 /** loops: small car, scooter, lorry */
 loops(){if(this.b)return this.b;const c=this.s.ctx,buf=a=>{const b=c.createBuffer(1,a.length,R);b.copyToChannel(a,0);return b},noise=(n,k1,k2)=>{const a=new Float32Array(n+4000);let l=0,m=0;for(let i=0;i<a.length;i++){const x=Math.random()*2-1;l+=(x-l)*k1;m+=(l-m)*k2;a[i]=l-m}const o=new Float32Array(n);for(let i=0;i<n;i++){const w=i<4000?i/4000:1;o[i]=a[i]*w+(i<4000?a[n+i]*(1-w):0)}return o}
  const beat=(hz,n,fn)=>{const P=Math.round(R/hz),N=P*n,o=new Float32Array(N);for(let k=0;k<n;k++){const v=.8+.4*Math.random();for(let i=0;i<P*3;i++)o[(k*P+i)%N]+=v*fn(i/R)}return o}
  const car=noise(R*2,.34,.02);{const e=beat(62,124,u=>Math.sin(u*TAU*96)*Math.exp(-u/.012)*.5+Math.sin(u*TAU*210)*Math.exp(-u/.006)*.3);for(let i=0;i<car.length;i++)car[i]=car[i]*1.1+e[i%e.length]*.34}
  const moto=beat(46,92,u=>Math.sin(u*TAU*150)*Math.exp(-u/.007)+.7*Math.sin(u*TAU*410)*Math.exp(-u/.004)+.5*(Math.random()*2-1)*Math.exp(-u/.003));{const n=noise(moto.length,.6,.1);for(let i=0;i<moto.length;i++)moto[i]=moto[i]*.62+n[i]*.18}
  const big=beat(38,76,u=>Math.sin(u*TAU*58)*Math.exp(-u/.020)+.7*Math.sin(u*TAU*128)*Math.exp(-u/.012)+.5*Math.sin(u*TAU*300)*Math.exp(-u/.007)+.4*(Math.random()*2-1)*Math.exp(-u/.006));{const n=noise(big.length,.30,.02);for(let i=0;i<big.length;i++)big[i]=big[i]*.55+n[i]*.7}
  return this.b={car:buf(car),moto:buf(moto),big:buf(big)}}
 /** the garbage truck's tune, as out of a tin loudspeaker */
 song(){if(this.tune)return this.tune;const c=this.s.ctx,q=.165,E=[76,75,76,75,76,71,74,72,[69,45,52],57,0,60,64,69,[71,40,52],56,0,64,68,71,[72,45,52],57,0,64,76,75,76,75,76,71,74,72,[69,45,52],57,0,60,64,69,[71,40,52],56,0,64,72,71,[69,45,52],57,0,0,0,0],n=Math.round(E.length*q*R),a=new Float32Array(n);
  E.forEach((e,i)=>{const L=Array.isArray(e)?e:[e];for(const m of L){if(!m)continue;const f=440*2**((m-69)/12),at=Math.round(i*q*R),v=m<60?.22:.40;for(let k=0;k<R*.75;k++){const t=k/R,x=Math.sin(TAU*f*t)+.42*Math.sin(TAU*f*2*t)*Math.exp(-t*5)+.30*Math.sin(TAU*f*3.01*t)*Math.exp(-t*8);a[(at+k)%n]+=v*x*Math.exp(-t*4.2)*Math.min(1,t*300)}}});for(let i=0;i<n;i++)a[i]=Math.tanh(a[i]*1.5)*.7;const b=c.createBuffer(1,n,R);b.copyToChannel(a,0);return this.tune=b}
 voice(buf,cut){const c=this.s.ctx,s=c.createBufferSource(),lp=c.createBiquadFilter(),p=point(c,this.s.sfx,[0,0,-1]),g=this.s.G(0,p||this.s.sfx);s.buffer=buf;s.loop=true;lp.type='lowpass';lp.frequency.value=cut;s.connect(lp);lp.connect(g);s.start(0,Math.random()*buf.duration);return{s,lp,g,p}}
 end(v,t=.15){const c=this.s.ctx;v.g.gain.setTargetAtTime(0,c.currentTime,t/3);v.s.stop(c.currentTime+t*2);v.s.onended=()=>{v.g.disconnect();v.p&&v.p.disconnect()}}
 stop(){for(const v of this.v)this.end(v);this.v.length=0;if(this.m){this.end(this.m,.4);this.m=null}}
 /** once every frame: the three nearest are heard */
 frame(L,cam,inside,mute){const s=this.s,c=s.ctx;if(!c||!s.sfx)return;if(mute||!L||!L.length||!cam.p||!cam.q){if(this.v.length||this.m)this.stop();return}const now=c.currentTime,B=this.loops(),N=this.near;N.length=0;let tr=null,td=1e9;const vc=this.vc||(this.vc={x:0,z:0});
  for(const b of L){const d=Math.hypot(b.x-cam.p.x,b.z-cam.p.z);b.ear=d;if(d<62)N.push(b);if(b.kind==='garbage'&&d<190&&d<td){td=d;tr=b}}N.sort((a,b)=>a.ear-b.ear);if(N.length>3)N.length=3
  for(let i=this.v.length-1;i>=0;i--)if(!N.includes(this.v[i].b)){this.end(this.v[i]);this.v.splice(i,1)}
  for(const b of N){let v=this.v.find(q=>q.b===b);if(!v){const k=b.K.two?'moto':b.K.m>5000?'big':'car';v=this.voice(B[k],4200);v.b=b;v.k=k;this.v.push(v)}const d=Math.hypot(b.ear,1.5),sp=Math.hypot(b.vx||0,b.vz||0),y=b.y+.5;/* closing speed bends the note */const w=((cam.p.x-b.x)*((b.vx||0)-(cam.vx||0))+(cam.p.z-b.z)*((b.vz||0)-(cam.vz||0)))/Math.max(d,2);
   const vol=(v.k==='moto'?.26:v.k==='big'?.42:.22)*(.30+.70*cl(sp/10,0,1.2))*(inside?.42:1)/(1+Math.pow(d/7,1.6));v.g.gain.setTargetAtTime(vol,now,.09);v.lp.frequency.setTargetAtTime(cl((inside?1500:5200)*18/(d+12),350,inside?1600:5200),now,.1);v.s.playbackRate.setTargetAtTime(cl((v.k==='car'?.75+.05*sp:v.k==='moto'?.72+.085*sp:.70+.06*sp)*(1+cl(w/340,-.12,.12)),.5,2.1),now,.08);place(v.p,project(cam,b.x,y,b.z),now,.04)}
  if(tr&&tr.hurt<.7){if(!this.m){this.m=this.voice(this.song(),2600);this.m.lp.type='bandpass';this.m.lp.frequency.value=1500;this.m.lp.Q.value=.55}const d=Math.hypot(tr.ear,2);this.m.g.gain.setTargetAtTime(.62*(inside?.34:1)/(1+Math.pow(d/20,1.55))*cl((185-d)/40,0,1),now,.12);place(this.m.p,project(cam,tr.x,tr.y+3,tr.z),now,.05)}else if(this.m){this.end(this.m,.6);this.m=null}}
 /** horn, crash */
 event(e,cam,inside){const s=this.s,c=s.ctx;if(!c||!s.sfx||!cam.p||!cam.q)return;const d=Math.hypot(e.x-cam.p.x,(e.y||0)-cam.p.y,e.z-cam.p.z);if(d>170)return;const at=project(cam,e.x,e.y??cam.p.y,e.z),far=1/(1+Math.pow(d/16,1.35));
  if(e.t==='crash'){if(e.me)return;/* one's own is felt and heard elsewhere */const v=cl(e.v/7,.08,1)*far*(inside?.6:1);if(v<.02)return;s.play('thud',{v:.9*v,r:e.m>5000?.65:.9,at});s.play('metal',{v:.6*v,r:1,at});if(e.v>4)s.play('crash',{v:.7*v,r:1,at});return}
  if(e.t==='door'){const v=far*(inside?.45:1)*(e.v??1);if(v<.03)return;if(e.k==='open'){s.play('detent',{v:.30*v,r:.9,at});s.play('gate',{v:.16*v,r:1.15,at,d:.05})}else if(e.k==='shut')s.play('door',{v:.62*v,r:1.04,at});else s.play('detent',{v:.22*v,r:1.25,at});return}
  if(e.t!=='horn')return;const t=c.currentTime+.01+Math.random()*.03,k=e.kind,two=k==='moto'||k==='scoot',big=k==='bus'||k==='dumper'||k==='garbage',F=two?[[590,1],[1184,.25]]:big?[[233,1],[294,.9],[352,.5]]:k==='taxi'?[[415,1],[523,.9]]:[[392+Math.random()*30,1],[494+Math.random()*36,.85]],v=(two?.15:big?.30:.20)*(inside?.5:1)*far;if(v<.004)return
  const lp=c.createBiquadFilter(),g=s.G(0),p=point(c,s.sfx,at);lp.type='lowpass';lp.frequency.value=cl((two?5200:3600)*34/(d+26),700,5200)*(inside?.5:1);lp.connect(g);g.connect(p||s.sfx);if(s.val&&d>12)g.connect(s.val);const L=(e.k??.5)>.85?[[0,big?.9:.62]]:[[0,.13],[.21,.36]],end=L[L.length-1][1]+.12
  for(const[f,q]of F){const o=c.createOscillator(),h=s.G(q*.55,lp);o.type=two?'square':'sawtooth';o.frequency.setValueAtTime(f*(big?.94:1),t);if(big)o.frequency.exponentialRampToValueAtTime(f,t+.08);o.connect(h);o.start(t);o.stop(t+end)}
  for(const[a,b]of L){g.gain.setValueAtTime(.0001,t+a);g.gain.linearRampToValueAtTime(v,t+a+.012);g.gain.setValueAtTime(v,t+b);g.gain.linearRampToValueAtTime(.0001,t+b+.05)}
  setTimeout(()=>{g.disconnect();p&&p.disconnect()},(end+.5)*1000)}
}
