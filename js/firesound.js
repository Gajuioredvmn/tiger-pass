// 煙火的聲音：先看到光，過兩秒多才聽到。每一發照它離觀景台多遠算幾秒後到、多大聲、從哪邊來；零點漁船一起鳴笛，鎮上的人在喊；車上的收音機跟節目單同一個拍子
// Everything one hears on New Year's Eve at the lookout. Light first: a sound arrives when it has flown the distance (343 m a second), with the high notes left on the way.
import {fetchBuf} from './pack.js'
import {spot} from './fireshow.js'
import {project} from './space.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,R=Math.random,pick=(k,n)=>k+(R()*n|0)
/** the radio's tune begins eight bars before midnight */
export const LEAD=20
const DIR='data/air/'
export class FireSound{
 constructor(snd){this.s=snd;this.b=null;this.live=new Set();this.m=null}
 /** once, before the evening begins; a failure only means that it stays quiet */
 load(){return this.p||(this.p=(async()=>{const c=this.s.ctx;if(!c)throw new Error('no sound yet');const D=raw=>new Promise((r,j)=>{const p=c.decodeAudioData(raw,r,j);p&&p.then&&p.then(r,j)}),[j,a,m,cj,ca]=await Promise.all([fetch(DIR+'fire.json').then(r=>r.json()),fetchBuf(DIR+'fire.mp3').then(D),fetchBuf(DIR+'newyear.mp3').then(D),fetch(DIR+'crowd.json').then(r=>r.json()).catch(()=>null),fetchBuf(DIR+'crowd.mp3').then(D).catch(()=>null)]);/* an mp3 begins with a little silence of its own: it is measured, not guessed */const skip=(a,m)=>{const x=a.getChannelData(0);let k=0;while(k<a.sampleRate*.3&&Math.abs(x[k])<.12)k++;return Math.max(0,k/a.sampleRate-m)};this.off=skip(a,j.big0[2]);if(cj&&ca)this.near={j:cj,b:ca,off:skip(ca,cj.n10[2]),live:new Set()};this.j=j;this.b=a;this.song=m;this.build()})().catch(e=>{this.p=null;console.warn('fireworks: no sound',e)}))}
 build(){if(this.bus)return;const s=this.s,c=s.ctx,G=s.G;/* roof=glass of the car one sits in: it lets the thunder through and keeps the crackle out */const roof=this.roof=c.createBiquadFilter();roof.type='lowpass';roof.frequency.value=2e4;roof.connect(s.master);this.bus=G(1,roof);/* a small speaker in a door, and a window that is open */const hp=c.createBiquadFilter(),mid=c.createBiquadFilter(),lp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=150;mid.type='peaking';mid.frequency.value=1150;mid.Q.value=.8;mid.gain.value=2.5;lp.type='lowpass';lp.frequency.value=6400;this.radio=G(0,hp);hp.connect(mid);mid.connect(lp);lp.connect(s.master)}
 /** inside: he sits in the car; open: how far its window is down */
 room(inside,open=0){if(!this.roof)return;const t=this.s.ctx.currentTime,k=inside?1-.85*cl(open,0,1):0;this.roof.frequency.setTargetAtTime(2e4*Math.pow(.085,k),t,.09);this.bus.gain.setTargetAtTime(1-.38*k,t,.09)}
 /** one sample from somewhere: at {x,y,z}, v loud at 700 m, r speed, late: seconds more; loop: seconds, for what lasts */
 say(k,cam,at,v,{r=1,late=0,loop=0,dull=1}={}){const c=this.s.ctx,w=this.j&&this.j[k];if(!w||!this.bus||c.state!=='running'||this.live.size>56)return;const P=cam.p||{x:0,y:0,z:0},d=Math.hypot(at.x-P.x,at.y-P.y,at.z-P.z),t=c.currentTime+d/343+late,q=c.createBufferSource(),f=c.createBiquadFilter(),g=this.s.G(0),[side,,back]=project(cam,at.x,at.y,at.z),l=Math.hypot(side,back)||1;q.buffer=this.b;q.playbackRate.value=r;f.type='lowpass';f.frequency.value=cl(5.2e6/Math.max(120,d)*dull,900,16000);const a=v*Math.pow(700/Math.max(90,d),.85);let n=g;if(c.createStereoPanner){n=c.createStereoPanner();n.pan.value=cl(side/l*.62,-.7,.7);g.connect(n)}q.connect(f);f.connect(g);n.connect(this.bus);
  if(loop){q.loop=true;q.loopStart=w[0]+this.off;q.loopEnd=w[0]+w[1]+this.off;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+1.4);g.gain.setValueAtTime(a,t+Math.max(1.5,loop-2.4));g.gain.linearRampToValueAtTime(0,t+loop);q.start(t,w[0]+this.off+R()*w[1]*.5);q.stop(t+loop+.1)}else{g.gain.value=a;q.start(t,w[0]+this.off,w[1])}
  this.live.add(q);q.onended=()=>{this.live.delete(q);n.disconnect()}}
 /** what the sky does (fireworks.js: tell) */
 fire(what,s,at,cam){const k=s.kind,big=s.r>=200;
  if(what==='lift'){this.say(pick('lift',3),cam,at,(s.small?.10:.30)*(.8+.4*R()),{r:.9+.25*R()});if(!s.small&&s.climb>1.6&&(k==='mum'||k==='willow'||k==='palm'||k==='glitter')&&R()<.34)this.say(pick('whis',3),cam,{x:at.x,y:at.y+150,z:at.z},.05,{r:1.55/Math.max(1,s.climb-.15),late:.1});return}
  if(what==='burst'){if(k==='salute')this.say(pick('bang',2),cam,at,1.0,{r:.95+.1*R()});else if(s.small)this.say(pick('pop',4),cam,at,.30,{r:.8+.3*R()});else this.say(pick(big?'big':'mid',4),cam,at,(big?1.0:.62)*(s.big?1.5:1)*(.85+.3*R()),{r:(s.big?.78:big?.92:1)*(.93+.14*R())});return}
  if(what==='crackle'){k==='cross'?this.say(pick('split',2),cam,at,.55,{r:.9+.2*R(),dull:1.8}):this.say(pick('crack',3),cam,at,k==='glitter'?.42:.50,{r:.9+.2*R(),dull:2});return}
  if(what==='dome'){this.say(pick('mid',4),cam,at,.66,{r:.82+.12*R()});this.say(pick('mine',3),cam,at,.4,{r:.9});return}
  if(what==='row'){const n=s.sweep?9:4,A=s.from,B=s.at,w=Math.abs(s.sweep||0);for(let i=0;i<n;i++){const f=s.sweep<0?1-(i+.5)/n:(i+.5)/n;this.say(pick('mine',3),cam,{x:A[0]+(B[0]-A[0])*f,y:8,z:A[2]+(B[2]-A[2])*f},s.sweep?.34:.44,{r:.9+.25*R(),late:w*(i+.5)/n+.03*R()})}return}
  if(what==='fall'){const o={x:(s.from[0]+s.at[0])/2,y:s.at[1],z:(s.from[2]+s.at[2])/2};this.say('fall',cam,o,s.r>100?.10:.17,{loop:s.life,dull:1.6,r:.9+.2*R()});return}
  if(what==='bees'){const o={x:(s.from[0]+s.at[0])/2,y:50,z:(s.from[2]+s.at[2])/2};this.say('bees',cam,o,.30,{loop:s.life+1.2,dull:1.7,r:.92+.16*R()})}}
 /** every boat in the harbour has a horn */
 horns(cam,n=7,over=5){const B=[[330,300],[420,330],[300,372],[470,430],[372,250],[430,470],[290,250],[395,400]];for(let i=0;i<n;i++){const[x,z]=spot(...B[i%B.length]);this.say('horn'+i%5,cam,{x,y:6,z},.20+.10*R(),{r:.97+.06*R(),late:.25+over*Math.pow(i/n,1.2)+.5*R(),dull:1.2})}}
 /** the people at the railing (eve-crowd.js), a few steps away. at: which of them; v: how loud beside him */
 folk(k,cam,at,v,late=0){const N=this.near,c=this.s.ctx,w=N&&N.j[k];if(!w||!this.bus||c.state!=='running'||N.live.size>7)return;const P=cam.p||{x:0,y:0,z:0},d=Math.hypot(at.x-P.x,at.y-P.y,at.z-P.z),t=c.currentTime+d/343+late,q=c.createBufferSource(),f=c.createBiquadFilter(),g=this.s.G(0),[side,,back]=project(cam,at.x,at.y,at.z),l=Math.hypot(side,back)||1;q.buffer=N.b;q.playbackRate.value=.985+.03*R();f.type='lowpass';f.frequency.value=cl(15000/(1+d/22),1800,12000);g.gain.value=v*1.5/(1+d/8);let n=g;if(c.createStereoPanner){n=c.createStereoPanner();n.pan.value=cl(side/l*.6,-.65,.65);g.connect(n)}q.connect(f);f.connect(g);n.connect(this.bus);q.start(t,w[0]+N.off,w[1]);N.live.add(q);this.live.add(q);q.onended=()=>{N.live.delete(q);this.live.delete(q);n.disconnect()}}
 cheer(cam,v=.3,k='cheer'+(R()*4|0),late=0){const[x,z]=spot(405,392);this.say(k,cam,{x,y:6,z},v,{r:.96+.08*R(),late,dull:1.1})}
 // ---- the radio ------------------------------------------------------------------------------------------------------------------------------------
 /** play from this moment of the evening */
 play(t){this.hush();const c=this.s.ctx;if(!this.song||!c||t>this.song.duration-LEAD-1)return;const q=this.m={q:c.createBufferSource(),g:this.s.G(0,this.radio)};q.q.buffer=this.song;q.q.connect(q.g);const now=c.currentTime+.03,at=t+LEAD;if(at<0){q.g.gain.setValueAtTime(1,now);q.q.start(now-at,0)}else{q.g.gain.setValueAtTime(0,now);q.g.gain.linearRampToValueAtTime(1,now+.5);q.q.start(now,at)}q.t0=now-t}
 /** the moment of the evening the radio is at, or null */
 get time(){const c=this.s.ctx;return this.m&&c&&c.state==='running'?c.currentTime-this.m.t0:null}
 level(v,dt){if(this.radio)this.radio.gain.setTargetAtTime(v*(this.s.vol.music??.55),this.s.ctx.currentTime,.12)}
 hush(){if(this.m){const c=this.s.ctx,m=this.m;this.m=null;try{m.g.gain.cancelScheduledValues(c.currentTime);m.g.gain.setTargetAtTime(0,c.currentTime,.08);m.q.stop(c.currentTime+.5)}catch(e){}}}
 /** nothing of what is still under way arrives */
 clear(){for(const q of[...this.live])try{q.stop()}catch(e){}this.live.clear()}
 stop(){this.hush();this.clear()}
}
