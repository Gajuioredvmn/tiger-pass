import {point,place,localSound,project,direction} from './space.js';
import {Score,cues} from './score.js'
import {driverSample} from './foley.js';
// Sound direction: loads the engine bank, drives the synth, places both cars around the camera, tunnel and valley acoustics, music
import {fetchBuf,parsePack} from './pack.js';import {Earth} from './earth.js';import {patchAt} from './surface.js';import {KICK,WATER} from './kick.js';import {CARS,voiceOf} from './cars.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** rubber only cries on something hard: how much of it is left on what lies under these two wheels */
function squeal(a,p,q){const t=a.tr;if(!t||!t.pa)return 1;let h=0;for(const w of[p,q]){const o=patchAt(t,w.s||a.s,w.d??a.d),k=o?o.k:0;h+=KICK[k]?.cover?.12:WATER[k]?.45:1;}return h/2;}
// Tyres rolling over a sealed gap. Reuse a short band-limited noise
// bed with a slow attack. No impact or gearbox samples, no sharp click.
export function tyreSeam(rate){
 const buf=new Float32Array(Math.ceil(.118*rate))
 const pole=hz=>1-Math.exp(-Math.PI*2*hz/rate)
 const low=pole(66),high=pole(265),mid=pole(440)
 let a=0,b=0,c=0,seed=751
 for(let i=0;i<buf.length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  const x=seed/2147483648-1,t=i/rate
  a+=mid*(x-a);b+=high*(a-b);c+=low*(b-c)
  const env=sm(0,.012,t)*(1-sm(.012,.118,t))*Math.exp(-19*t)
  buf[i]=cl(4.4*(b-c)*env,-1,1)
 }
 return buf
}
export class Sound{
 constructor(){this.ok=false;this.vol={master:.9,car:1,sfx:1,music:.55};this.buf={};this.wet=0;this.muffle=0;this.t=0;this.scr=0;this.on=[0,0];this.eng=new Map();}
 /** crashes, clicks and scrapes for everybody, and the engines of the cars about to race; any other engine is fetched when its car is chosen */
 async load(ids=[]){
  // The first tap and the three sound packs can arrive in any order.
  // Never discard a decoded pack because a different engine is offline.
  this.samples??=fetchBuf('data/snd.png').then(bytes=>{
   this.pk=parsePack(bytes);
   this.decodeEffects();
  }).catch(e=>{this.samples=null;console.warn('sound effects',e);});
  await Promise.all([this.samples,...[...new Set(ids)].map(id=>Promise.resolve(this.motor(id)).catch(e=>console.warn('engine',id,e)))]);
 }
 decodeEffects(){
  const c=this.ctx;
  if(!c||!this.pk||this.effectsReady)return;
  for(const k in this.pk.h.one){
   const [a,g]=this.pk.h.one[k],d=this.decode(a,g);
   const b=c.createBuffer(1,d.length,this.pk.h.fs);
   b.copyToChannel(d,0);
   this.buf[k]=b;
  }
  const pad=tyreSeam(this.pk.h.fs)
  this.buf.tyreSeam=c.createBuffer(1,pad.length,this.pk.h.fs)
  this.buf.tyreSeam.copyToChannel(pad,0)
  this.effectsReady=true;
 }
 motor(id){id=voiceOf(id);if(!CARS[id])return null;let p=this.eng.get(id);if(!p){p=fetchBuf(`data/snd/${id}.png`).then(b=>{const k=parsePack(b);this.eng.set(id,k);return k;}).catch(e=>{this.eng.delete(id);throw e;});this.eng.set(id,p);}return p;}
 /** what is still on its way, or null */
 pend(){const p=(this.want||[]).map(id=>id&&this.eng.get(id)).filter(p=>p&&p.then);return p.length?Promise.all(p).catch(()=>{}):null;}
 decode(a,sc,pk=this.pk){const s=pk.get(a),n=s.length,o=new Float32Array(n);if(!this.lut){this.lut=new Float32Array(256);for(let i=-128;i<128;i++)this.lut[i+128]=Math.sign(i)*Math.pow(Math.abs(i)/127,1/.6);}for(let i=0;i<n;i++)o[i]=this.lut[s[i]+128]*sc;return o;}
 /** must be called from a tap or key press */
 async start(){if(this.ctx){this.ctx.state!=='running'&&this.ctx.resume();return;}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch(e){}
  const c=this.ctx=new AC({latencyHint:'interactive'});c.resume();const G=(v,d)=>{const g=c.createGain();g.gain.value=v;d&&g.connect(d);return g;};this.G=G;const cp=c.createDynamicsCompressor();cp.threshold.value=-13;cp.ratio.value=3.2;cp.attack.value=.004;cp.release.value=.16;cp.knee.value=10;this.master=G(this.vol.master,cp);const lim=c.createDynamicsCompressor();lim.threshold.value=-2;lim.ratio.value=20;lim.attack.value=.001;lim.release.value=.06;cp.connect(lim);/* both compressors add gain of their own: take it back, and round off what still sticks out instead of clipping it */const post=G(.62),sh=c.createWaveShaper(),K=1024,cv0=new Float32Array(K*2+1);for(let i=-K;i<=K;i++){const x=i/K*2,a=Math.abs(x);cv0[i+K]=Math.sign(x)*(a<.6?a:.6+.38*Math.tanh((a-.6)/.38));}sh.curve=cv0;sh.oversample='2x';const pre=G(.5);lim.connect(post);post.connect(pre);pre.connect(sh);sh.connect(c.destination);this.out=sh;
  this.car=G(this.vol.car,this.master);this.sfx=G(this.vol.sfx,this.master);
  // Start the headphone impulse-response loader before the first short cue.
  this.front=point(c,this.sfx,[0,0,-1])||this.sfx;
  this.mf=c.createBiquadFilter();this.mf.type='lowpass';this.mf.frequency.value=20000;this.mf.Q.value=.8;this.mf.connect(this.master);// Keep the saved slider independent of the in-car radio trim.
  this.mus=G(this.vol.music,this.mf);
  this.radio=G(0,this.mus);
  const lp=(f,d)=>{const b=c.createBiquadFilter();b.type='lowpass';b.frequency.value=f;b.Q.value=.6;b.connect(d);return b;};this.f0=lp(18000,this.car);this.f1=lp(18000,this.car);this.f2=lp(18000,this.car);
  const cv=c.createConvolver();cv.normalize=false;cv.buffer=this.ir(1.5,.62,1);this.tun=G(0,cv);cv.connect(this.car);const cv2=c.createConvolver();cv2.normalize=false;cv2.buffer=this.ir(1.5,.33,0);this.val=G(0,cv2);cv2.connect(this.car);for(const f of[this.f0,this.f1,this.f2]){f.connect(this.tun);f.connect(this.val);}this.sfx.connect(this.tun);
  // Independent early reflections, before the long valley reverb.
  this.echo=[-1,1].map(side=>{
   const pan=c.createStereoPanner();pan.pan.value=side*.74;pan.connect(this.car);
   const gain=G(0,pan),filter=lp(2500,gain),delay=c.createDelay(.4);
   delay.delayTime.value=.075;delay.connect(filter);
   this.f0.connect(delay);this.f1.connect(delay);
   return {side,gain,filter,delay};
  });
  for(const name of ['press','lift','gate','detent','charm']){
   fetch('data/'+name+'.wav').then(r=>r.arrayBuffer()).then(b=>c.decodeAudioData(b))
    .then(b=>this.buf[name]=b).catch(()=>console.warn('Missing foley',name));
  }
  this.decodeEffects();
  try{const u=new URL('./synth-worklet.js',import.meta.url);u.search=new URL(import.meta.url).search;try{await c.audioWorklet.addModule(u);}catch(e){const s=await(await fetch(u)).text();await c.audioWorklet.addModule(URL.createObjectURL(new Blob([s],{type:'text/javascript'})));}
   const n=this.n=new AudioWorkletNode(c,'touge-synth',{numberOfInputs:0,numberOfOutputs:3,outputChannelCount:[2,2,2]});n.connect(this.f0,0);n.connect(this.f1,1);n.connect(this.f2,2);this.ready();}catch(e){console.warn('audio worklet',e);try{await this.plain();}catch(e2){console.warn('audio',e2);}}}
 ready(){this.ok=true;if(this.want)this.want.forEach((w,i)=>w&&this.bank(i,w));}
 // the mountain without cars: birds by day, crickets by night, a little of both at dusk
 async air(){if(this.am)return;this.am={};const c=this.ctx;try{const L=await(await fetch('data/amb.json')).json();for(const k in L){this.aL=L;if(k!=='night'&&k!=='day')continue;const raw=await fetchBuf(`data/amb_${k}.mp3`);const b=await new Promise((r,j)=>{const p=c.decodeAudioData(raw,r,j);p&&p.then&&p.then(r,j);});const s=c.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.3;s.loopEnd=.3+L[k];this.ambient(k,s);}}catch(e){console.warn('air',e);}}
 // where the browser refuses a worklet, the same synth runs in an ordinary script node
 async plain(){const c=this.ctx,g=globalThis;g.sampleRate=c.sampleRate;g.AudioWorkletProcessor=class{constructor(){this.port={postMessage(){}};}};let K=null;g.registerProcessor=(n,k)=>{K=k;};await import('./synth-worklet.js');const syn=new K(),n=c.createScriptProcessor(2048,1,6),B=128;const o=[0,1,2].map(()=>[new Float32Array(B),new Float32Array(B)]);n.onaudioprocess=e=>{const L=e.outputBuffer.length;for(let k=0;k<L;k+=B){for(const q of o){q[0].fill(0);q[1].fill(0);}syn.process([],o);for(let i=0;i<6;i++)e.outputBuffer.getChannelData(i).set(o[i>>1][i&1],k);}};const sp=c.createChannelSplitter(6);n.connect(sp);[this.f0,this.f1,this.f2].forEach((f,i)=>{const m=c.createChannelMerger(2);sp.connect(m,i*2,0);sp.connect(m,i*2+1,1);m.connect(f);});this.pl=n;this.n={port:{postMessage:m=>syn.port.onmessage({data:m})}};this.ready();}
 // synthetic impulse responses: concrete tube / open valley with a far slap
 ir(len,g,tube){const c=this.ctx,n=Math.floor(len*c.sampleRate),b=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let l=0,l2=0;for(let i=0;i<n;i++){const t=i/c.sampleRate;const e=tube?Math.exp(-t*4.4)*(1-Math.exp(-t*160)):Math.exp(-t*4.6)*(.10+.9*Math.exp(-((t-.21-ch*.05)**2)/.0016)+.6*Math.exp(-((t-.47+ch*.07)**2)/.004));const k=tube?.42*Math.exp(-t*1.4)+.05:.16;const x=Math.random()*2-1;l+=(x-l)*k;l2+=(l-l2)*.02;d[i]=(l-l2)*e*g*(tube?.34:.55);}if(tube)for(let k=1;k<26;k++){const i=Math.floor((.0052*k*(.72+.56*Math.random())+.002+ch*.0007)*c.sampleRate);d[i]+=(Math.random()<.5?-1:1)*.30*Math.exp(-k*.11)*g;}}return b;}
 bank(i,id){(this.want=this.want||[])[i]=id;const P=this.motor(id);if(!P)return;if(P.then){P.then(()=>{if(this.want[i]===id)this.bank(i,id);}).catch(e=>console.warn('engine',id,e));return;}if(!this.ok)return;id=voiceOf(id);const E=P.h.eng[id],e=CARS[id].eng;const L=(q,c)=>{const d=this.decode(q[0],q[1],P);return{d,n:d.length,c};};const b=E.map(r=>({r:r.r,e1:L(r.e1,r.c),e0:L(r.e0,r.c),i1:L(r.i1,r.c),i0:L(r.i0,r.c)}));const g=P.h.ign&&P.h.ign[id];this.n.port.postMessage({t:'bank',i,b,turbo:e.turbo>0,cyl:e.type==='t6'?6:4,red:8000,ign:g?{d:this.decode(g.d[0],g.d[1],P),tx:g.tx,ph:g.ph}:null});this.n.port.postMessage({t:'run',i,v:this.on[i]});(this.voices??=[])[i]=id;}
 /** 0 = the key is out, 1 = running */
 engine(i,v){if(this.on[i]===v)return;this.on[i]=v;this.send({t:'run',i,v});}
 /** turn the key: the starter works against the compression, the engine catches, flares and settles. Returns the moment it catches (s) */
 ignite(i,id){this.on[i]=1;this.send({t:'start',i});id=voiceOf(id);const P=this.eng.get(id),g=P&&P.h&&P.h.ign&&P.h.ign[id];return g?g.ca:.73;}
 send(m){this.ok&&this.n.port.postMessage(m);}
 play(k,{v=1,r=1,pan=0,d=0,bus,at,voice}={}){const c=this.ctx,b=this.buf[k];if(!c||!b)return null;const s=c.createBufferSource();s.buffer=b;s.playbackRate.value=r;const g=this.G(v);
  const node=at&&point(c,bus||this.sfx,at);
  if(voice){voice.gain=g.gain;voice.node=node;}
  if(node){s.connect(g);g.connect(node);s.onended=()=>{g.disconnect();node.disconnect();};}
  else if(!pan&&!bus&&this.front){s.connect(g);g.connect(this.front);}
  else if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=cl(pan,-1,1);s.connect(g);g.connect(p);p.connect(bus||this.sfx);}else{s.connect(g);g.connect(bus||this.sfx);}s.start(c.currentTime+d);return s;}
 // little synthesized interface sounds
 blip(f=880,d=.09,v=.2,type='triangle',f2){const c=this.ctx;if(!c)return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;if(f2)o.frequency.exponentialRampToValueAtTime(f2,c.currentTime+d);g.gain.setValueAtTime(v,c.currentTime);g.gain.exponentialRampToValueAtTime(.0008,c.currentTime+d);o.connect(g);g.connect(this.front||this.sfx);o.start();o.stop(c.currentTime+d+.02);}
 /** buttons sound like the relay of an indicator: short, dry, quiet */
 tick(k=1){this.play('tok',{v:.17,r:k});}
 /** the air wrench: a short burst of blows on a socket, and the breath of the motor behind it */
 wrench(){const c=this.ctx;if(!c)return;const n=11;for(let i=0;i<n;i++){const u=i/n,j=.004*Math.random();this.play('metal',{v:(.062+.045*Math.sin(u*3.1))*(1-.3*u),r:2.35+.35*Math.random(),d:.05+i*.040+j});if(i%2===0)this.play('tok',{v:.075,r:1.7,d:.05+i*.040+j});}this.hiss(.62,.036);this.play('clink',{v:.10,r:.92,d:.58});}
 /** the roller shutter: slat after slat over the drum, the chain, the stop at the top */
 roll(d=.95,dn=false){const c=this.ctx;if(!c)return;const n=Math.round(d*25);for(let i=0;i<n;i++){const u=i/n,t=d*(dn?Math.pow(u,.8):1-Math.pow(1-u,1.25))+.006*Math.random(),v=(.024+.020*Math.random())*(dn?.6+.6*u:1.15-.5*u);this.play('metal',{v,r:1.55+.45*Math.random()+(dn?.2*u:-.2*u),d:t});if(i%3===0)this.play('tok',{v:v*2,r:.8+.3*Math.random(),d:t+.012});}this.play('bong',{v:dn?.10:.05,r:dn?.8:1.1,d:d+.02});if(dn)this.play('thud',{v:.16,r:.7,d:d+.02});}
 /** one line of a needle printer */
 printer(){for(let i=0;i<7;i++)this.play('tick',{v:.030+.012*Math.random(),r:2.0+.25*Math.random(),d:i*.0125});}
 /** air pushed aside */
 whoosh(v=.16,d=.55,side=1){const c=this.ctx;if(!c)return;const n=Math.floor(d*c.sampleRate),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;const s=c.createBufferSource(),f=c.createBiquadFilter(),p=point(c,this.sfx,[1.5*side,0,-2],false),g=this.G(0,p||this.sfx),t=c.currentTime;
  if(p?.positionZ)p.positionZ.linearRampToValueAtTime(2,t+d);
  else if(p?.pan)p.pan.linearRampToValueAtTime(-.6*side,t+d);
  s.buffer=b;f.type='bandpass';f.Q.value=.8;f.frequency.setValueAtTime(260,t);f.frequency.exponentialRampToValueAtTime(1500,t+d*.42);f.frequency.exponentialRampToValueAtTime(300,t+d);g.gain.setValueAtTime(.0005,t);g.gain.exponentialRampToValueAtTime(v,t+d*.40);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(f);f.connect(g);s.start();}
 hiss(d=.32,v=.05){const c=this.ctx;if(!c)return;const n=Math.floor(d*c.sampleRate),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){const x=Math.random()*2-1;l+=(x-l)*.35;a[i]=(x-l)*Math.min(1,i/(.02*n))*Math.pow(1-i/n,1.6);}const s=c.createBufferSource();s.buffer=b;const g=this.G(v,this.front||this.sfx);s.connect(g);s.start();}
 // Two wide, world-fixed directions per recording, away from the
 // engine image. Preserve the separation in stereo ambience beds.
 ambient(k,src){
  const c=this.ctx,g=this.G(0);
  const pair=src.buffer.numberOfChannels>1;
  const split=pair?c.createChannelSplitter(2):null;
  if(pair)g.connect(split);
  const nodes=[];
  for(const side of [-1,1]){
   const speaker=point(c,this.master,[side,.35,-.45],false);
   const trim=this.G(pair?.84:.58,speaker||this.master);
   (split||g).connect(trim,pair&&side>0?1:0);
   nodes.push(speaker);
  }
  (this.beds??=[]).push({nodes,k});
  src.connect(g);src.start(0,.3);this.am[k]=g;
 }
 /** the air of one road, fetched when its road is first driven */
 async bed(k){if(!this.am||!this.aL||!this.aL[k]||this.am[k]!==undefined)return;this.am[k]=null;const c=this.ctx;try{const raw=await fetchBuf(`data/amb_${k}.mp3`);const b=await new Promise((r,j)=>{const p=c.decodeAudioData(raw,r,j);p&&p.then&&p.then(r,j);});const s=c.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.3;s.loopEnd=.3+this.aL[k];this.ambient(k,s);}catch(e){console.warn('air',e);}}
 /** every frame: cs = car-like states, cam = {p,q}, view = chase|hood|cockpit|cine */
 frame(cs,cam,view,dt,o={}){if(!this.ok)return;const c=this.ctx,now=c.currentTime;const cvx=o.cvx||0,cvz=o.cvz||0;const inside=view==='cockpit',hood=view==='hood',focus=o.focus||0;const P=[];
  this.seat=inside?focus:-1;
  // Fade up only once the selected engine has been delivered. Lower the
  // radio outside the car, and leave headroom for tyres and gear changes.
  if(this.radio){
   const ready=this.on[focus]&&this.voices?.[focus]&&this.voices[focus]===this.want[focus];
   const speed=cs[focus]?.spd||0;
   const trim=ready&&!o.mute?(inside?.16:.065)*(1-.30*sm(9,37,speed)):0;
   this.radio.gain.setTargetAtTime(trim,now,.13);
  }
  if(this.beds)for(const {nodes,k} of this.beds){
   const {x,y,z}=cam.p;
   const height=k==='day'?6:k==='night'?-1:0;
   const aim=k==='sea'?1:k==='wind'?-1:k==='town'?.2:.56;
   for(let i=0;i<2;i++)place(nodes[i],project(cam,x+aim*10,y+height,z+(i?12:-12)),now,.08);
  }
  for(let i=0;i<2;i++){const a=cs[i];if(!a||!this.on[i]){P.push({vol:0,pane:0});continue;}const dx=a.x-cam.p.x,dy=a.y-cam.p.y,dz=a.z-cam.p.z;const D=Math.max(.8,Math.hypot(dx,dy,dz));const own=i===focus&&(inside||hood||view==='chase'||view==='far');const source=(x,z,y)=>localSound(cam,a,x,z,y,inside&&own);
   const intake=source(1.25,.22,-.27),pipe=source(-1.98,-.31,-.49);
   const pan=direction(intake),tail=direction(pipe);
   const rear=Math.max(0,intake[2]/Math.max(.1,Math.hypot(...intake)));const vr=((a.vx-cvx)*dx+(a.vz-cvz)*dz)/D;// Cap camera-cut spikes and smooth the pitch through a close pass.
   const pitch=own?1:343/(343+cl(vr,-102,120));
   this.dopplers??=[1,1];
   const dop=this.dopplers[i]=own?1:this.dopplers[i]+(pitch-this.dopplers[i])*.54;
   // behind the car you hear the exhaust, ahead of it the intake
   const cs_=Math.cos(a.psi),sn=Math.sin(a.psi);const fr=cl(-(dx*cs_+dz*sn)/D*.5+.5,0,1);const mx=own?(inside?.72:hood?.62:.16):.05+.6*fr;let vol=own?(inside?.94:hood?.78:.92):cl(1.25/(1+D/6.5),0,.95);if(!own&&i!==focus&&view!=='cine')vol*=.92;if(o.near)vol=Math.max(vol,o.near[i]);const air=own||o.near&&o.near[i]?1:cl(1.05-D/170,.10,1);
   const gear=direction(source(.31,.34,-.42));
   const pane=inside&&own&&!o.mute?cl(a.glassOpen??a.response?.vent??0,0,1):0;
   const windPan=direction(source(2,cl((a.beta||0)*2,-1,1),.15));
   // The opening is just aft of the listener's left ear. Its sound
   // stays on the physical door as the camera looks over a shoulder.
   const panePan=pane?direction(source(-.06,-.59,.13-.2*pane)):0;
   const w=a.w;const sf=Math.max(w[0].skid,w[1].skid),sr=Math.max(w[2].skid,w[3].skid);const onr=1-Math.max(w[0].sf.rough,w[2].sf.rough)*.85,hf=onr*squeal(a,w[0],w[1]),hr=onr*squeal(a,w[2],w[3]);let sv=0;for(let k=0;k<4;k++){const q=w[k];sv=Math.max(sv,Math.abs((q.om||0)*.3-(q.vl||0))*.5+Math.abs(Math.sin(a.beta||0))*a.spd);}
   // Normal loads shift the contact sound, independently from engine pan.
   const left=w[0].Fz+w[2].Fz,right=w[1].Fz+w[3].Fz;
   const bias=cl((right-left)/Math.max(1,left+right),-.65,.65)||0;
   const tyre=source((sf-sr)*.82,.15+bias*1.35,-.66);
   const tyrePan=direction(tyre);
   const slip=Math.abs(a.beta||0);
   const warning=.115*sm(5,13,Math.abs(a.ay||0))*sm(7,18,a.spd);
   const howl=sm(.07,.56,slip)*sm(6,19,a.spd);
   const lo=o.dead?0:cl((a.load??(a.thr*1.1))*1.05,0,1)*(a.shT>0?.25:1);P.push({rpm:a.rpm,lo,vol:vol*(o.mute?0:1),pan,tail,gear,windPan,pane,panePan,rear,mx,boost:a.boost||0,thr:a.thr,spd:a.spd,wr:(a.fwd||a.spd)/a.sp.Rw,tyrePan,skf:Math.max(sf,warning)*hf,skr:Math.max(sr*(.84+.23*howl),howl*.87)*hr*(1+.6*Math.exp(-(a.kT??9)*6)),sv:Math.min(16,sv),dop,air,whine:(inside?1:.35)*(1+(a.sp.tune?.weight||0)*.6),hook:a.hook||0,road:Math.max(w[0].sf.rough,w[2].sf.rough),wind:o.mute?0:o.hall!=null?.22:(inside?.82:1)*(1+.32*cl((a.spd-22)/36,0,1)),pipe:a.sp.tune?.pipe||0});}
  this.n.port.postMessage({t:'p',c:P,ear:focus,by:o.by&&!o.mute?{n:o.by.n.map(v=>v*(inside?.84:1)),p:o.by.p}:null});
  const a=cs[focus]||cs[0];const set=(p,v,k=.06)=>p.setTargetAtTime(v,now,k);set(this.f0.frequency,inside?(focus?2800:5800):hood?9000:17000);
  set(this.f1.frequency,inside?(focus?5800:2800):16000);set(this.f2.frequency,inside?3800:14000);
  const T=cam.p;const cs0=o.camS??a.s;const tk=o.tun,tin=o.hall!=null?o.hall:tk?sm(tk[0]+2,tk[0]+26,cs0)*(1-sm(tk[1]-22,tk[1]+6,cs0)):0;const cut=o.cliff??.35;set(this.tun.gain,tin*(inside?.23:.36),tin>.5?.105:.24);set(this.val.gain,(1-tin)*(.10+.22*cut)*(inside?.25:1),.2);
  if(this.echo&&a.tr?.typeAt)for(const e of this.echo){
   const right=e.side>0,type=a.tr.typeAt(cs0,right);
   const building=type==='house'||type==='plaza',rock=type==='bank';
   const rail=type==='rail'||type==='pipe'||type==='bridge';
   const range=cl(a.tr.lim(cs0,right)-e.side*a.d,1,18);
   const setback=building?5:rock?10:rail?28:17;
   set(e.delay.delayTime,2*(range+setback)/343,.24);
   set(e.filter.frequency,building?5400:rock?3600:rail?2850:1300,.12);
   set(e.gain.gain,(1-tin)*(inside?.46:1)*(building?.145:rock?.12:rail?.062:.038)/(1+.066*range),.095);
  }
  if(this.am){const l=(o.air||0)*(inside?.62:1),q=o.tod==='eve'?'dusk':o.tod,dry=o.wet?.16:1;/* birds and crickets sit out the rain */if(this.am.day)set(this.am.day.gain,l*dry*(q==='day'?1:q==='dusk'?.4:0)*(o.place==='town'?.3:1),.5);if(this.am.night)set(this.am.night.gain,l*dry*(q==='night'?1:q==='dusk'?.55:0)*(o.place==='wind'?.25:o.place==='town'?.10:1),.5);const wood=o.place==='wood',bd=wood?'wind':o.place,hu=(1-.65*(o.hush||0))*dry;if(wood){/* birds in the forest; the cloud swallows them */if(this.am.day)set(this.am.day.gain,l*1.2*hu*(q==='day'||q==='fog'?1:q==='dusk'?1.15:0),.5);}if(bd)this.bed(bd);for(const k of['sea','wind','town']){const g=this.am[k];if(g)set(g.gain,bd!==k?0:k==='town'?(l*1.5+(o.mute?0:.030)*(inside?.34:1))*(q==='night'?1.15:1)*(1-.92*tin)*(o.wet?.7:1):wood?(l*.55+(o.mute?0:.010)*(inside?.3:1)):k==='sea'?(l*1.15+(o.mute?0:.045)*(inside?.35:1))*cl(1.28-cam.p.y/185,.42,1.2)*(1-.75*tin):l*1.25+(o.mute?0:.018)*(inside?.3:1),.5);}}
  /* 颱風：風聲跟著陣風一起鼓起來；山洞裡聽不到 */const blow=o.mute?0:o.gale||0;if(this.am&&(blow>.02||this.howl)){this.howl=1;this.bed('wind');const g=this.am.wind;if(g){if(blow>.02)set(g.gain,(.03+.62*blow*blow)*(inside?.50:1)*(1-.8*tin)+(o.place==='wind'?.05:0),.16);else{set(g.gain,o.place==='wind'||o.place==='wood'?(o.air||0)*.6:0,.6);this.howl=0;}}}
  const vx=cam.q.x-cam.p.x,vz=cam.q.z-cam.p.z,vl=Math.hypot(vx,vz)||1,rx=-vz/vl,rz=vx/vl;// what lies to the right of the lens
  let told=o.bends?o.bends.say(cam.p,{rx,rz}):null;if(o.storm){/* the waves of the typhoon */for(const e of o.storm.say()){const dx=e.x-cam.p.x,dz=e.z-cam.p.z,d=Math.hypot(dx,dz);e.near=1/(1+(d/e.r)**2);e.pan=d>4?cl((dx*rx+dz*rz)/d,-1,1)*.7:0;(told||(told=[])).push(e);}}// waves and stones since the last frame
  if(o.sk||this.earth||o.storm){const E=o.ear;(this.earth??=new Earth(this)).frame(a,{go:!!o.sk&&!!o.ride,mute:!!o.mute,inside,own:inside||hood||view==='chase'||view==='far',dist:Math.hypot(a.x-T.x,a.y-T.y,a.z-T.z),ear:o.sk?E:null,said:o.mute?null:told,pan:E&&E.x!=null?((E.x-T.x)*rx+(E.z-T.z)*rz)/Math.max(9,Math.hypot(E.x-T.x,E.z-T.z)):0},set);}
  if(o.train||this.rl)this.rail(o.train,cam,inside,!!o.mute||!o.train,o.horn,set);
  // barrier grinding
  const scraping=a;
  const s=scraping.scr||0;this.scr-=dt;if(s>.15&&this.scr<=0){this.scr=.12+Math.random()*.1;this.play(['scrape1','scrape3','scrape6'][(Math.random()*3)|0],{v:.35*s,r:.8+.5*Math.random()+scraping.spd*.006,at:localSound(cam,scraping,.1,scraping.scrP?.right?.94:-.94,-.49,inside)});}}
 /** the forest train: wheels over the joints of old rails, its diesel, its horn. Nothing is loaded, it is worked out the first time one comes near */
 rail(tr,cam,inside,mute,horn,set){const c=this.ctx,E=tr&&tr.ear,M=tr&&tr.mill,R=22050;
  if(!this.rl){if(!E&&!M)return;const N=Math.round(R*3.5175),a=new Float32Array(N),hit=(t,v)=>{const i0=Math.round(t*R);for(let i=0;i<R*.22;i++){const u=i/R,n=Math.random()*2-1,x=Math.sin(u*6.283*74)*Math.exp(-u/.050)+.7*Math.sin(u*6.283*151+.6)*Math.exp(-u/.030)+.44*Math.sin(u*6.283*690)*Math.exp(-u/.020)+.36*Math.sin(u*6.283*1130)*Math.exp(-u/.016)+.20*Math.sin(u*6.283*2370)*Math.exp(-u/.010)+.8*n*Math.exp(-u/.005);/* the last three are what a phone can play */a[(i0+i)%N]+=x*v*(u<.0015?u/.0015:1);}};
   // three coaches long at eight metres a second: two axles to a bogie, two bogies to a coach
   for(let k=0;k<3;k++)for(const[m,v]of[[0,1],[1.15,.82],[5.6,.92],[6.75,.76]])hit((k*9.38+m)/8+.004*Math.random(),v*(.8+.3*Math.random()));let l=0,l2=0;const f=new Float32Array(N+4000);for(let i=0;i<f.length;i++){const x=Math.random()*2-1;l+=(x-l)*.24;l2+=(l-l2)*.030;f[i]=(l-l2)*(1+.35*Math.sin(i/R*6.283*1.7));}for(let i=0;i<N;i++){const w=i<4000?i/4000:1;a[i]=a[i]*.42+(f[i]*w+(i<4000?f[N+i]*(1-w):0))*.62;}
   // a six-cylinder idling: 44 beats a second, no two alike
   const P=Math.round(R/44),n=P*44,d=new Float32Array(n);for(let k=0;k<44;k++){const v=.75+.35*Math.random()+(k%6===2?.25:0);for(let i=0;i<P*4;i++){const u=i/R;d[(k*P+i)%n]+=v*(Math.sin(u*6.283*62)*Math.exp(-u/.018)+.7*Math.sin(u*6.283*133)*Math.exp(-u/.010)+.45*Math.sin(u*6.283*305)*Math.exp(-u/.007)+.34*(Math.random()*2-1)*Math.exp(-u/.006));}}
   const mk=(x,k)=>{const b=c.createBuffer(1,x.length,R);b.copyToChannel(x,0);const s=c.createBufferSource();s.buffer=b;s.loop=true;const lp=c.createBiquadFilter(),p=point(c,this.sfx,[0,0,-1]),g=this.G(0,p||this.sfx);lp.type='lowpass';lp.frequency.value=4000;s.connect(lp);lp.connect(g);s.start(0,Math.random()*k);return{s,lp,g,p};};this.rl={w:mk(a,3),d:mk(d,.9)};}
  const at=(q,x,vol,near,cut)=>{const D=x?x.d:999;set(q.g.gain,!x||mute||D>240?0:vol*(inside?.45:1)/(1+Math.pow(D/near,1.7)),.12);if(!x)return;set(q.lp.frequency,(inside?.35:1)*cl(cut*28/(D+12),260,cut),.15);place(q.p,project(cam,x.x,x.y??cam.p.y,x.z),c.currentTime,.05);};
  at(this.rl.w,E,2.5,13,5200);if(E)set(this.rl.w.s.playbackRate,cl(E.v/8,.25,1.45),.3);at(this.rl.d,M,1.15,11,2400);if(M)set(this.rl.d.s.playbackRate,1+.42*cl(M.v/6,0,1),.6);
  if(this.horn){
   const {node,until,origin}=this.horn;
   if(c.currentTime>=until||mute){node.disconnect();this.horn=null;}
   else{
    const x=M||origin;
    place(node,project(cam,x.x,x.y??origin.y,x.z),c.currentTime,.04);
   }
  }
  if(horn&&!mute){// two trumpets a third apart, and the valley answers
   const t=c.currentTime+.02,D=Math.hypot(horn.x-cam.p.x,horn.y-cam.p.y,horn.z-cam.p.z),v=1.0*(inside?.55:1)/(1+D/55),lp=c.createBiquadFilter(),g=this.G(0),p=point(c,this.sfx,project(cam,horn.x,horn.y,horn.z));lp.type='lowpass';lp.frequency.value=cl(2600*60/(D+40),500,2300);lp.Q.value=.7;lp.connect(g);
   if(p){g.connect(p);this.horn={node:p,origin:horn,until:t+1.95};}
   else g.connect(this.sfx);
   (p||g).connect(this.val);
   for(const[f,q]of[[311,1],[392,.8],[313.5,.5],[389,.4]]){const o=c.createOscillator(),k=this.G(q*.5,lp);o.type='sawtooth';o.frequency.setValueAtTime(f*.93,t);o.frequency.exponentialRampToValueAtTime(f,t+.09);o.connect(k);o.start(t);o.stop(t+1.95);}
   for(const[a0,a1]of[[0,1.05],[1.28,1.72]]){g.gain.setValueAtTime(.0001,t+a0);g.gain.linearRampToValueAtTime(v,t+a0+.06);g.gain.setValueAtTime(v,t+a1);g.gain.linearRampToValueAtTime(.0001,t+a1+.12);}}}
 // Optional rain stems, decoded only on the first wet run.
 // Short attacks in the glass recording, layered with a soft wash of spray.
 // Trigger once per physical burst, independent of the render frame rate.
 glassStrike(hit){
  const key=hit?.sheet?'lastSheet':'lastHit';
  if(!hit||hit===this[key]||hit.age>.10)return;
  const c=this.ctx,now=c.currentTime,glass=this.rainMix[0].buf;
  if(!glass)return;
  this[key]=hit;
  const peaks=[.537,2.932,5.055,4.168,5.251,2.350,6.070];
  const i=this.hitIndex??0;
  this.hitIndex=(i+1)%peaks.length;
  const pan=point(c,this.car,[(hit.pan||0)*.62,-.02,-.72]);
  const burst=(buf,offset,rate,level,tail)=>{
   if(!buf)return;
   const src=c.createBufferSource(),amp=this.G(0,pan||this.car);
   src.buffer=buf;src.playbackRate.value=rate;src.connect(amp);
   amp.gain.linearRampToValueAtTime(level*hit.power,now+.009);
   amp.gain.exponentialRampToValueAtTime(.0001,now+tail);
   src.start(now,offset);src.stop(now+tail);
  };
  if(hit.sheet){
   burst(this.rainMix[2].buf,.64,.74,3.1,.79);
   burst(glass,2.91,.81,2.4,.48);
  }
  burst(glass,peaks[i]-.016,1.08+.09*(i%4),1.35,.19);
  burst(this.rainMix[2].buf,.39+i*.56,.92+.26*hit.power,2.1,.36);
 }
 rainSound(game,active){
  const U=game.v.post.U,weather=U.weather.value;
  const wet=active?weather.x*(U.fell?.value.z?.10:1):0,inside=U.inside.value>.5;/* snow falls without a sound */
  const pavement=active?(U.roadWet?.value??wet):0;
  if(!wet&&!pavement&&!this.rainMix&&!U.motor?.value.w)return;
  const c=this.ctx,now=c.currentTime;
  if(!this.rainMix){
   this.rainMix=['glass','roof','spray','blade','body','motor','thunder'].map((name,i)=>{
    const p=point(c,this.car,[0,0,-1],i===3||i===5);
    const layer={p,gain:this.G(0,p||this.car)};
    fetch('data/rain'+i+'.mp3').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer();})
     .then(raw=>c.decodeAudioData(raw)).then(buf=>{layer.buf=buf;})
     .catch(e=>console.warn('Rain '+name,e));
    return layer;
   });
  }
  const speed=cl(weather.z/38,0,1);
  const id=game.state==='replay'?game.rf||0:0;
  const car=game.v.cars[id],listener=game.src?.[id];
  const position=(x,y,z)=>listener&&game.cam?.q?
    localSound(game.cam,listener,-z,x,y,inside):[x,y,z];
  const pool=car?.water||0;
  const rolling=pavement*Math.sqrt(speed)*(car?.contact??1);
  // A fast attack and slower release distinguish puddles from continuous hiss.
  if(inside&&active&&game.glass?.impact)this.glassStrike(game.glass.impact);
  if(inside&&active&&game.splash?.hit)this.glassStrike(game.splash.hit);
  if(rolling&&this.rainMix[2].buf){
   for(const side of [-1,1]){
    const water=side<0?car.leftWater:car.rightWater;
    const key=side<0?'leftSplash':'rightSplash';
    if(!(water>.54)||now<(this[key]||0))continue;
    this[key]=now+.36;
    const src=c.createBufferSource(),pan=point(c,this.car,position(side*.84,-.63,.34));
    const gain=this.G(0,pan||this.car);
    src.buffer=this.rainMix[2].buf;src.playbackRate.value=.84+.47*speed;
    src.connect(gain);gain.gain.linearRampToValueAtTime(rolling*water*1.95,now+.016);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.42);
    src.start(now,.84+side*.35);src.stop(now+.43);
   }
  }
  const hit=rolling*pool;
  const decay=Math.exp(-Math.max(0,now-(this.sprayTime??now))/.13);
  this.splash=rolling?Math.max(hit,(this.splash||0)*decay):0;
  this.sprayTime=now;
  const motor=U.motor?.value;
  const cycle=motor?.x??weather.y*.79,rate=motor?.y??.79;
  const moving=inside&&active&&rate>0&&(wet||motor);
  const wall=U.plume?.value||0;
  if(inside&&pavement&&wall>.035)this.glassStrike(game.glass?.beads.hit);
  // Rubber rush follows travel speed. Motor load peaks at reversal.
  const travel=Math.abs(Math.sin(cycle*Math.PI*2));
  // One linkage knock per actual change of direction, including parking.
  const stroke=Math.floor(cycle*2);
  if(inside&&active&&this.lastStroke!=null&&stroke===this.lastStroke+1){
   const top=stroke%2;
   if(wet<.24&&motor&&motor.w<.42){
    const osc=c.createOscillator?.();
    if(osc){
     const g=this.G(.0001,this.rainMix[3].p||this.car);osc.connect(g);
     osc.frequency.setValueAtTime(top?540:395,now);
     osc.frequency.exponentialRampToValueAtTime(242,now+.075);
     g.gain.linearRampToValueAtTime(.021,now+.008);
     g.gain.exponentialRampToValueAtTime(.0001,now+.084);
     osc.start();osc.stop(now+.09);
    }
   }
   this.play('detent',{v:top?.29:.37,r:top?1.53:1.27,at:position(top?-.51:.77,-.15,-.64),pan:top?-.21:.12,bus:this.car});
  }
  this.lastStroke=moving?stroke:null;
  // A roof high above the walker mutes the direct spray. Let the
  // softer patter overhead take its place as the player comes inside.
  // The listener can be just under the lip while the walker is on the
  // street. Weigh both positions once, without damping the same bus twice.
  const awning=inside?0:Math.max(U.underRoof||0,.72*(game.v.shelter||0))
  const levels=[wet*(inside?.88+.22*wall+.16*speed:.16-.137*awning),wet*(inside?.43:.24+.071*awning),
    (rolling+1.25*this.splash)*(inside?.96:1.27),moving?1.18+2.75*travel:0,
    wet*(inside?.60:.08-.071*awning),moving?.77+.39*(1-travel):0];
  this.rainMix.forEach((layer,i)=>{
   const sweep=i===3||i===5;
   if(layer.p){
    const strokeX=.13-.64*Math.cos(2*Math.PI*cycle);
    const pos=[[.14,.04,-.77],[.05,.76,.22],[.09,-.84,.62],[strokeX,-.15,-.64],
      [-.44,-.12,.2],[.22,-.39,-.81],[Math.sin((U.thunder||0)*9)*8,4,-5]][i];
    const p=game.cam?.p;
    const thunder=i===6&&p&&game.cam.q?project(game.cam,p.x+pos[0],p.y+4,p.z-5):pos;
    place(layer.p,i===6?thunder:position(...pos),now,.04);
   }
   if(i===6){
    const id=U.thunder??-1;
    if(!active||id<0)layer.strike=null;
    else if(layer.buf&&layer.strike!==id){
     layer.strike=id;
     const src=c.createBufferSource();
     src.buffer=layer.buf;src.connect(layer.gain);
     layer.gain.gain.value=inside?.34:.58;
     src.start(now);
    }
    return;
   }
   const level=levels[i];
   if(!layer.buf)return;
   if(!level&&!layer.src)return;
   layer.gain.gain.setTargetAtTime(level,now,sweep?.025:i===2?.028:.18);
   if(!level){
    if(layer.src){layer.src.stop(now+.32);layer.src=null;}
    return;
   }
   if(sweep&&layer.src&&layer.cycle===Math.floor(cycle))return;
   if(!sweep&&layer.src){
    if(i<2)layer.src.playbackRate.setTargetAtTime(.75+.48*wet,now,.22);
    if(i===2)layer.src.playbackRate.setTargetAtTime(.66+.61*speed+.34*this.splash,now,.055);
    return;
   }
   if(layer.src)layer.src.stop();
   const src=layer.src=c.createBufferSource();
   src.buffer=layer.buf;src.loop=!sweep;src.connect(layer.gain);
   layer.cycle=Math.floor(cycle);
   if(i<2)src.playbackRate.value=.75+.48*wet;
   if(i===2)src.playbackRate.value=.66+.61*speed+.34*this.splash;
   if(sweep)src.playbackRate.value=layer.buf.duration*rate;
   src.start(now,sweep?(cycle-layer.cycle)*layer.buf.duration:0);
  });
 }
 // Switch thresholds keep a held touch or a noisy axis from rattling.
 controls(game,input,dt){
  const replay=game.state==='replay',active=replay||game.state==='race'||game.state==='grid';
  if(this.ok&&this.ctx&&game.v.post)this.rainSound(game,active);
  if(!this.ok||!active){this.pedals=null;this.swing=null;return;}
  const inside=replay?game.rin:game.cam.inside??game.cam.mode==='cockpit';
  const c=game.src[replay?game.rf||0:0];
  const source=replay?c:input;
  const at=(x,y,z)=>game.cam?.q?localSound(game.cam,c,-z,x,y,inside):[x,y,z];
  const levels=[source.thr,source.brk,+(c.shT>0||!!c.hs)];
  const pedals=this.pedals??=[false,false,false];
  levels.forEach((value,i)=>{
   const down=value>(pedals[i]?.09:.35);
   if(down===pedals[i])return;
   pedals[i]=down;
   this.play(down?'press':'lift',{r:[1.22,.86,1][i],v:(inside?1:.55)*[.28,.45,.36][i]*(down?1:.58),at:at([.128,-.04,-.20][i],-.59,-.51),pan:[.14,0,-.17][i]});
  });
  if(!inside){this.swing=null;return;}
  const q=game.v.cabin.pen,s=this.swing??={rad:0,wait:0,armed:false};
  const rad=Math.hypot(q.x,q.z),speed=Math.hypot(q.vx,q.vz);
  s.wait-=dt;
  if(rad<.09)s.armed=true;
  if(s.armed&&rad>.09&&s.rad<=.09&&speed>.65&&s.wait<=0)
   this.play('lift',{v:.043,r:1.38,at:at(.34,.07,-.62)});
  if(s.armed&&rad>.22&&speed>.48&&s.wait<=0){
   this.play('charm',{v:cl(speed*.085,.055,.29),r:1.1+.12*q.x,at:at(.34+.19*q.x,.07,-.62),pan:.24+.13*q.x});
   s.armed=false;s.wait=.26;
  }
  s.rad=rad;
 }
 event(e,cs,cam,view){if(!this.ok||e.mute)return;const i=e.w||0;const own=i===(view==='cockpit'?this.seat??0:0)&&view!=='cine';const a=cs[i];let k=1,pan=0;const pp=a&&a.sp&&a.sp.tune?a.sp.tune.pipe||0:0;/* the straight pipe spits on every lift */if(a&&!own){const D=Math.hypot(a.x-cam.p.x,a.z-cam.p.z);k=cl(1.2/(1+D/6),0,1);}
  const ear=(x,y,z)=>cam?.q&&a?localSound(cam,a,-z,x,y,own&&view==='cockpit'):[x,y,z];
  const impact=e.t==='hit'||e.t==='wall';
  const side=e.right!=null?(e.right?.93:-.93):
   e.t==='grip'?-.25*e.side:(e.pan??e.side??(e.t==='gutin'?a?.hookSide:0)??0)*.86;
  const at=impact&&cam?.q&&Number.isFinite(e.x+e.z)?project(cam,e.x,(a?.y||0)-.22,e.z):
    e.t==='shift'||e.t==='detent'||e.t==='hold'?ear(.32,-.4,-.26):ear(side,-.49,-.22);
  const emit=(key,opts)=>this.play(key,{at,...opts});
  if(e.t==='driver'){
   const key='driver-'+e.sound;
   this.buf[key]??=driverSample(this.ctx,e.sound);
   const volume={window:.29,seal:.23,chew:.51,gasp:.31,sip:.34,spit:.49,catch:.28,set:.35,lift:.28,ash:.32,leather:.24,cloth:.18,drop:.27,inhale:.16,exhale:.21};
   const air=e.sound==='inhale'||e.sound==='exhale';
   if(air)this.breathSource?.stop();
   const head=air||e.sound==='gasp'||e.sound==='sip';
   const pos=e.sound==='seal'?ear(-.55,.19,-.035):e.sound==='window'?ear(-.55,-.23,-.21):head?[e.pan*.4,-.07,-.13]:e.sound==='ash'?ear(-.68,-.15,-.27):
    e.sound==='spit'||e.sound==='drop'?ear(.105,-.1,-.245):
    e.sound==='lift'||e.sound==='set'?ear(e.pan,e.pan<0?-.31:-.44,e.pan<0?-.57:-.23):ear(e.pan,-.23,-.36);
   const source=this.play(key,{at:pos,v:e.gain*volume[e.sound],pan:e.pan,r:air?1:.96+.08*Math.random()});
   if(air)this.breathSource=source;
   return;
  }
  if(e.t==='plate'||e.t==='onto'||e.t==='surf'){if(this.earth&&this.earth.L)this.earth.blow(e,k*(own?1:.8),own);return;}
  if(e.t==='lighter'){
   this.play('tok',{v:.23,r:2.06,pan:.12,at:[.08,-.06,-.19]});
   this.play('clink',{v:.095,r:2.2,d:.032,pan:.12,at:[.08,-.06,-.19]});
   return;
  }
  if(e.t==='chew'){
   this.buf['driver-chew']??=driverSample(this.ctx,'chew');
   this.play('driver-chew',{at:[e.cycle%2?.026:-.027,-.065,-.083],
    v:e.meal?.31:.53,r:[.93,1.04,.98,1.09,.91][e.cycle%5]});
   return;
  }
  if(e.t==='gravel'){
   const level=k*cl(e.k,0,1)*sm(6,26,e.v);
   for(let j=0;j<3;j++)emit(j?'clink':'stone',{v:level*(j?.066:.15),r:1.28+Math.random()*.84,pan:e.pan,d:j*.029+Math.random()*.012});
   return;
  }
  if(e.t==='grip'){
   emit('thud',{r:.73,v:k*e.force*.51,pan:own?-.25*e.side:pan,bus:this.car});
   return;
  }
  if(e.t==='surface'){
   const strength=k*cl(e.v/32,.25,1),side=own?e.pan:0;
   const tap=(name,level,rate,delay=0)=>emit(name,{v:level*strength,r:rate,pan:side,d:delay,bus:this.car});
   if(e.part==='joint')tap('tyreSeam',.088,.84+.23*sm(4,47,e.v));
   else if(e.part==='grate'){for(let j=0;j<3;j++)tap('clink',.22-j*.035,1.1+j*.17,.017*j);}
   else {tap('bong',.24,1.42);tap('thud',.31,1.3,.009);}
   return;
  }
  if(e.t==='detent'){emit('detent',{v:.85*k,r:e.dir>0?.94:1.05,pan:.18});return;}
  if(e.t==='shift'){emit('gate',{v:.46*k,r:e.dir>0?1:.92,pan:.16});this.send({t:'clack',i,a:(e.heel?.62:.42)*k,k:e.dir>0?1:.86});if(e.heel){emit('thud',{v:.24*k,r:1.7});if(e.q===2)emit('clink',{v:.10*k,r:1.5});}if(e.dir>0&&e.rpm>5000)this.send({t:'pop',i,n:(e.q===2?1:2)+(pp>1?1:0),a:(e.q===2?.55:.42)*k*(1+.25*pp),w:.02});}
  else if(e.t==='hold'){emit('thud',{v:.20*k,r:2.1});this.send({t:'clack',i,a:.36*k,k:.95});}
  else if(e.t==='engage')this.send({t:'clack',i,a:.5*k,k:.7});
  else if(e.t==='bov')this.send({t:'bov',i,a:.75*k*cl(e.k,0,1),fl:e.k<.75?1:0});
  else if(e.t==='limit'){if(Math.random()<.5)this.send({t:'pop',i,n:1,a:.35*k});}
  else if(e.t==='lift'){
   const heat=sm(.65,.96,e.rpm/(e.red||8000));
   this.send({t:'pop',i,n:1+Math.round(heat*3)+pp*2,a:(.27+.29*heat)*k*(1+.28*pp),w:.08+.05*heat});
  }
  else if(e.t==='wall'){const v=cl(e.v/7,.12,1.2)*k;const st=e.ty==='rail'||e.ty==='pipe'||e.ty==='bridge';if(st){emit('bong',{v:.75*v,r:.62+.2*Math.random()});emit('metal',{v:.8*v,r:.8});}else{emit('stone',{v:1*v,r:.7});emit('thud',{v:.9*v,r:.8});}if(e.v>2.5)emit('crash',{v:.9*v,r:.85+.2*Math.random()});}
  else if(e.t==='hit'){const v=cl(e.v/5,.15,1.1);emit('thud',{v:.8*v*k});emit('metal',{v:.6*v*k,r:1.1});if(e.v>2)emit('crash',{v:.7*v*k});}
  else if(e.t==='leap'){const v=cl(.35+.6*e.k,.3,1)*k;emit('thud',{v:.95*v,r:.62});emit('bong',{v:.34*v,r:.5});if(e.k>.45)emit('metal',{v:.42*v,r:.7});emit('stone',{v:.30*v,r:.55});}
  else if(e.t==='gutin'){emit('thud',{v:.6*k,r:.75});emit('stone',{v:.35*k,r:.6});}
  else if(e.t==='cut'){// foley for the comic cuts: [sample, level, rate] layers, C = gearbox clack from the synth
   const q={brake:[['thud',.30,.95],['scrape1',.11,1.8]],stomp:[['thud',.50,1.28],['wood',.12,1.5]],click:[['C',.55,.95],['clink',.13,.95],['thud',.16,2.1]],gear:[['C',.85,.80],['thud',.62,1.0],['clink',.13,1.25],['wood',.16,.9]],boom:[['thud',.34,.72]],roar:[['thud',.40,.62]],squeal:[],whoosh:[['W',.16,1]],drop:[['stone',.40,.7]],eyes:[['wood',.22,1.1]]}[e.k]||[];emit('wood',{v:.09,r:2.7});for(const[n,v,r]of q)n==='C'?this.send({t:'clack',i:this.seat>=0?this.seat:i,a:v,k:r}):n==='W'?this.whoosh(v):emit(n,{v,r,at:ear(e.k==='brake'?-.12:.24,-.38,-.38)});}
  else if(e.t==='deny')this.blip(150,.09,.18,'triangle');}
 /** while the page is open the song sinks under water and leaves the beat; it bursts open again on the throttle */
 focus(on){on=!!on;if(!this.mf||on===this.fo)return;this.fo=on;const f=this.mf.frequency,t=this.ctx.currentTime;f.cancelScheduledValues(t);f.setValueAtTime(Math.max(200,f.value),t);f.exponentialRampToValueAtTime(on?620:20000,t+(on?.30:.07));}
 level(k,v){this.vol[k]=v;const g={master:this.master,car:this.car,sfx:this.sfx,music:this.mus}[k];if(g)g.gain.setTargetAtTime(v,this.ctx.currentTime,.05);}
 pause(p){if(!this.ctx)return;p?this.ctx.suspend():this.ctx.resume();}
}
// ---- music ---------------------------------------------------------------------------------------------------------
export const STATIONS=[{id:'auto',n:'隨情境',by:'一山二虎'},{id:'apex',n:'切線 160',by:'本作原創'},{id:'koguchi',n:'虎口 156',by:'本作原創'},{id:'raceway',n:'Pure Raceway',by:'CC0'},{id:'photons',n:'Speedier Than Photons',by:'CC0'},{id:'off',n:'只聽引擎',by:'MUSIC OFF'}];
export class Song{
 constructor(snd){
  this.s=snd;this.on=false;this.cur=null;this.station='auto';this.rev=0
  this.score=new Score(snd)
 }
 async load(id){
  if(this.station!==id){
   this.stop()
   this.fixed=null
   this.station=id
  }
  if(id==='off'||id==='auto')return
  if(this.fixed)return this.fixed.raw
  // One owner per selection. An old request completing after A → B → A
  // must not evict the new A, or let a detached buffer decode twice.
  const entry=this.fixed={}
  const file=id==='koguchi'?'data/song.mp3':'music/'+id+'.mp3'
  entry.raw=fetchBuf(file).then(async raw=>{
   if(id==='koguchi'&&!this.m)this.m=await(await fetch('data/song.json')).json()
   return raw
  }).catch(e=>{
   if(this.fixed===entry)this.fixed=null
   throw e
  })
  return entry.raw
 }
 async prep(id=this.station){
  if(id==='off'||id==='auto'||id!==this.station||!this.s.ctx)return
  if(this.fixed?.ready)return this.fixed.ready
  const data=this.load(id),entry=this.fixed
  entry.ready=data.then(async raw=>{
   if(this.fixed!==entry)return
   entry.raw=null
   const b=await new Promise((r,j)=>{this.s.ctx.decodeAudioData(raw,r,j)?.then(r,j)})
   if(this.fixed!==entry)return
   if(id==='koguchi'){
    const d=b.getChannelData(0);let k=0,v=0
    for(let i=0;i<b.sampleRate*.24;i++){
     const a=Math.abs(d[i])
     if(a>v){v=a;k=i}
    }
    this.off=k/b.sampleRate-this.m.sync
   }
   entry.buffer=b
  }).catch(e=>{
   if(this.fixed===entry)this.fixed=null
   throw e
  })
  return entry.ready
 }
 // A scene change can carry an adaptive track across the cut.
 leave(){if(this.station!=='auto')this.stop()}
 title(){
  if(this.station!=='auto')return ''
  const key=this.score.cur?.key
  return key?cues[key].title:''
 }
 sec(n){return this.m.sec.find(s=>s[0]===n);}
 // default running order; the race can jump ahead in it
 static ORDER=['riff','verse','bridge','sabi','riff','verse','bridge','sabi','riff2','verse','bridge','sabi2','sabi2'];
 async play(o={}){
  if(this.station==='auto'||this.station==='off'||!this.s.ctx)return
  const id=this.station,rev=++this.rev;
  await this.prep(id);
  if(id!==this.station||this.rev!==rev||!this.fixed?.buffer)return;
  this.stop(.05);this.on=true;this.i=0;const c=this.s.ctx;if(this.station!=='koguchi'){const b=this.fixed.buffer;const s=c.createBufferSource();s.buffer=b;s.loop=true;
    const g=this.s.G(0,this.s.radio),now=c.currentTime;
    s.connect(g);
    if(this.station==='apex'){
      // 64 bars, 160 BPM. Land on bar five at GO. Replay opens at the second half.
      const offset=o.lead?6-o.lead:o.from==='sabi'?48:0;
      s.loopEnd=Math.min(96,b.duration);
      g.gain.setTargetAtTime(o.lead?.52:1,now,.08);
      if(o.lead)g.gain.setTargetAtTime(1,now+o.lead-.04,.032);
      s.start(now,offset);
      this.cur={s,g,st:now-offset};
    }else{
      g.gain.setTargetAtTime(1,now,.2);s.start();this.cur={s,g};
    }return;}this.next=c.currentTime+.06;this.push(o.from||'intro',o.lead);}
 push(n,lead){const c=this.s.ctx,S=this.sec(n),b=this.fixed.buffer;const sk=lead?Math.max(0,S[1]*this.m.bar-lead):0;if(sk)this.next-=sk;const s=c.createBufferSource();s.buffer=b;const g=this.s.G(1,this.s.radio);s.connect(g);const st=this.next;s.start(st+sk,S[2]+this.off+sk,S[3]-sk);this.prevS=this.cur;this.cur={s,g,n,st,bars:S[1]};this.next=st+S[1]*this.m.bar;}
 /** jump to a section at the next bar line */
 jump(n,bars=1){if(n==='end'&&this.station==='apex'){this.stop(1.6);return;}if(!this.on||this.station!=='koguchi'||!this.cur)return;const c=this.s.ctx,B=this.m.bar;const k=Math.ceil((c.currentTime+.10-this.cur.st)/(B*bars))*bars;const t=this.cur.st+k*B;const g=this.cur.g.gain;g.setValueAtTime(1,t);g.linearRampToValueAtTime(0,t+.035);this.next=t;if(n==='end'){const s2=this.cur.n;this.push(s2==='sabi2'||s2==='riff2'?'end':'end0');this.on=false;return;}this.push(n);const o=Song.ORDER.indexOf(n);this.i=o>=0?o+1:this.i;}
 tick(g){if(this.station==='auto')return this.score.tick(g);if(!this.on||this.station!=='koguchi'||!this.cur)return;const c=this.s.ctx;if(c.currentTime>this.next-.28){const O=Song.ORDER;const n=O[this.i%O.length];this.i++;this.push(n);}}
 stop(f=.4){this.score.stop(f);this.rev++;this.on=false;const c=this.s.ctx;for(const k of[this.cur,this.prevS])if(k){try{k.g.gain.cancelScheduledValues(c.currentTime);k.g.gain.setTargetAtTime(0,c.currentTime,f/3);k.s.stop(c.currentTime+f+.05);}catch(e){}}this.cur=this.prevS=null;}
}
