// 追緝用的聲音：警笛（喔咿喔咿）、無線電開關、撞爛鐵皮、衝刺、爆炸。全部當場算出來，不用下載
const cl=(v,a,b)=>v<a?a:v>b?b:v,rnd=Math.random;
export class Siren{
 constructor(snd){this.s=snd;this.on=0;}
 get c(){return this.s.ctx;}
 noise(d,f){const c=this.c,n=Math.max(1,Math.floor(d*c.sampleRate)),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=f(i/c.sampleRate,rnd()*2-1);const s=c.createBufferSource();s.buffer=b;return s;}
 filt(type,f,q,to){const b=this.c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b;}
 /** 車頂喇叭：兩個音快速上下掃，再經過小喇叭（中間凸、上下都薄）。放到山谷裡會有回聲 */
 build(){const c=this.c,s=this.s;if(this.g||!c)return;const g=this.g=s.G(0,s.car);if(s.val)g.connect(s.val);const lp=this.lp=this.filt('lowpass',5200,.5,g),horn=this.filt('peaking',1750,1.1,lp);horn.gain.value=9;const hp=this.filt('highpass',520,.6,horn),sh=c.createWaveShaper(),K=256,cv=new Float32Array(K*2+1);for(let i=-K;i<=K;i++)cv[i+K]=Math.tanh(i/K*2.6)*.8;sh.curve=cv;sh.connect(hp);
  const o=this.o=c.createOscillator(),o2=this.o2=c.createOscillator(),m=s.G(.55,sh),m2=s.G(.30,sh);o.type='sawtooth';o2.type='square';o.connect(m);o2.connect(m2);o2.detune.value=7;const L=this.L=c.createOscillator(),d=this.d=s.G(300);L.type='triangle';L.frequency.value=2.9;L.connect(d);d.connect(o.frequency);d.connect(o2.frequency);o.frequency.value=o2.frequency.value=960;o.start();o2.start();L.start();}
 /** 每一格：開不開、坐在車裡還是車外、離鏡頭多遠 */
 frame(on,inside,dist=6,mute){if(!(dist>=0))dist=60;const c=this.c;if(!c||!this.s.ok)return;if(on&&!this.g)this.build();if(!this.g)return;const now=c.currentTime,v=on&&!mute?(inside?.052:.070)*cl(1.5/(1+dist/9),.12,1):0;this.g.gain.setTargetAtTime(v,now,on?.05:.10);this.lp.frequency.setTargetAtTime(inside?1900:cl(6200-dist*46,1500,6200),now,.08);
  // 每隔一陣子換一種叫法：急促的「喔咿喔咿」，或慢慢拉長
  this.tm=(this.tm||0)-1/60;if(on&&this.tm<=0){this.slow=!this.slow;this.tm=this.slow?3.4:6.5;this.L.frequency.setTargetAtTime(this.slow?.42:2.9,now,.05);this.d.gain.setTargetAtTime(this.slow?340:300,now,.1);}}
 /** 按下無線電：短短一聲沙，尾巴一個喀 */
 squelch(n=8){const c=this.c;if(!c||!this.s.ok)return;const t=c.currentTime,out=this.s.front||this.s.sfx;const a=this.noise(.12,(u,x)=>x*Math.min(1,u*200)*Math.exp(-u*22)),f=this.filt('bandpass',2300,.9,this.s.G(.055,out));a.connect(f);a.start(t);this.s.play('tok',{v:.10,r:2.1});}
 /** 撞上去：v 越大越破。鐵皮、玻璃、掉下來的零件 */
 ram(v){const s=this.s;if(!s.ok)return;const k=cl(v/9,.12,1);s.play('thud',{v:.55+.6*k,r:.62+.1*rnd()});s.play('metal',{v:.35+.65*k,r:.72+.2*rnd()});if(v>2.6){s.play('crash',{v:.35+.6*k,r:.72+.16*rnd()});s.play('bong',{v:.30*k,r:.5+.1*rnd(),d:.02});}if(v>4)for(let i=0;i<5;i++)s.play('clink',{v:.07+.12*rnd()*k,r:.8+1.2*rnd(),d:.10+.5*rnd()});
  const c=this.c,t=c.currentTime,g=s.G(0,s.sfx),o=c.createOscillator();o.type='sine';o.frequency.setValueAtTime(96,t);o.frequency.exponentialRampToValueAtTime(38,t+.22);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.50*k,t+.006);g.gain.exponentialRampToValueAtTime(.0006,t+.30);o.connect(g);o.start(t);o.stop(t+.32);}
 /** 撞在鐵架上：又硬又亮，餘音拖很久 */
 clang(v){const s=this.s;if(!s.ok)return;const k=cl(v/7,.25,1);s.play('bong',{v:.55*k,r:1.5+.1*rnd()});s.play('metal',{v:.6*k,r:1.25+.1*rnd()});s.play('clink',{v:.3*k,r:.62,d:.01});s.play('thud',{v:.5*k,r:.9});const c=this.c,t=c.currentTime;for(const[f,a,d]of[[612,.10,1.1],[1371,.05,.8],[2290,.028,.5]]){const o=c.createOscillator(),g=s.G(0,s.sfx);o.type='sine';o.frequency.value=f*(1+.01*rnd());g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(a*k,t+.003);g.gain.exponentialRampToValueAtTime(.0004,t+d);o.connect(g);o.start(t);o.stop(t+d+.05);}}
 /** 整片鐵皮貼著路面刮過去 */
 scrape(d=1.6){const s=this.s,c=this.c;if(!s.ok)return;const t=c.currentTime,g=s.G(0,s.sfx),b=this.filt('bandpass',1500,.7,g),a=this.noise(d,(u,x)=>x*(.5+.5*Math.sin(u*170+3*Math.sin(u*23)))*(.7+.3*Math.sin(u*47)));b.frequency.setValueAtTime(2300,t);b.frequency.exponentialRampToValueAtTime(620,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.34,t+.03);g.gain.linearRampToValueAtTime(.18,t+d*.6);g.gain.exponentialRampToValueAtTime(.0006,t+d);a.connect(b);a.start(t);for(let i=0;i<8;i++)s.play(i%2?'metal':'clink',{v:.10+.18*rnd(),r:.5+.8*rnd(),d:.1+d*rnd()});}
 /** 貨車的喇叭：兩個音疊在一起，經過的時候往下掉 */
 horn(d=1.5){const s=this.s,c=this.c;if(!s.ok)return;const t=c.currentTime,g=s.G(0,s.sfx),lp=this.filt('lowpass',2600,.6,g);if(s.val)g.connect(s.val);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.05,t+.04);g.gain.linearRampToValueAtTime(.16,t+d*.55);g.gain.exponentialRampToValueAtTime(.0008,t+d);for(const f of[349,440]){const o=c.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(f*1.06,t);o.frequency.setValueAtTime(f*1.06,t+d*.46);o.frequency.linearRampToValueAtTime(f*.93,t+d*.64);o.connect(lp);o.start(t);o.stop(t+d+.05);}}
 /** 衝刺：吸氣，然後整台車被推出去 */
 dash(){const s=this.s,c=this.c;if(!s.ok)return;const t=c.currentTime,g=s.G(0,s.sfx),lp=this.filt('lowpass',400,.8,g),a=this.noise(2.1,(u,x)=>x);lp.frequency.setValueAtTime(300,t);lp.frequency.exponentialRampToValueAtTime(3400,t+.35);lp.frequency.exponentialRampToValueAtTime(900,t+2);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.16,t+.10);g.gain.setValueAtTime(.16,t+1.2);g.gain.exponentialRampToValueAtTime(.0008,t+2.05);a.connect(lp);a.start(t);const o=c.createOscillator(),h=s.G(0,s.sfx);o.type='triangle';o.frequency.setValueAtTime(420,t);o.frequency.exponentialRampToValueAtTime(1500,t+.5);o.frequency.setValueAtTime(1500,t+1.4);o.frequency.exponentialRampToValueAtTime(600,t+2);h.gain.setValueAtTime(.0001,t);h.gain.linearRampToValueAtTime(.035,t+.3);h.gain.exponentialRampToValueAtTime(.0006,t+2);o.connect(h);o.start(t);o.stop(t+2.05);s.play('thud',{v:.5,r:.8});}
 /** 爆炸：先一記悶的，再滾過整個山谷 */
 blast(dist=12){const s=this.s,c=this.c;if(!s.ok)return;const t=c.currentTime+Math.min(.12,dist/343),out=s.G(1,s.sfx);if(s.val)out.connect(s.val);const g=s.G(0,out),lp=this.filt('lowpass',2600,.5,g),a=this.noise(3.2,(u,x)=>x*(1+.6*Math.sin(u*31)*Math.exp(-u*1.5)));lp.frequency.setValueAtTime(5200,t);lp.frequency.exponentialRampToValueAtTime(170,t+1.5);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(1.0,t+.006);g.gain.exponentialRampToValueAtTime(.24,t+.28);g.gain.exponentialRampToValueAtTime(.0008,t+3.1);a.connect(lp);a.start(t);
  const o=c.createOscillator(),h=s.G(0,out);o.type='sine';o.frequency.setValueAtTime(82,t);o.frequency.exponentialRampToValueAtTime(24,t+1.1);h.gain.setValueAtTime(.0001,t);h.gain.linearRampToValueAtTime(.95,t+.01);h.gain.exponentialRampToValueAtTime(.0008,t+1.5);o.connect(h);o.start(t);o.stop(t+1.6);s.play('crash',{v:1,r:.5});for(let i=0;i<12;i++)s.play(['clink','metal','stone'][i%3],{v:.10+.22*rnd(),r:.6+1.1*rnd(),d:.35+1.7*rnd()});}
 /** 鐵桶在路上滾 */
 roll(v){const s=this.s;if(!s.ok)return;s.play('bong',{v:.20*cl(v/20,.2,1),r:1.15+.5*rnd()});s.play('metal',{v:.12,r:.9+.4*rnd(),d:.03});}
 /** 最後十秒 */
 beat(n){this.s.blip(n>3?620:880,.07,n>3?.07:.11,'square');}
 off(){if(this.g)this.g.gain.setTargetAtTime(0,this.c.currentTime,.08);}
}
