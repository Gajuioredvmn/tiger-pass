// 聽得到自己在哪裡：碼頭有水拍岸、船引擎、海鷗；市場在叫賣；廟口在誦經、放鞭炮；巷子裡有電視、麻將、炒菜、狗叫。車窗關著悶悶的，開快了就只剩風
// What can be heard of a place, each sound from its own spot. The nearest few run as loops, the rest happens now and then. Files are fetched once, when the car is first within reach of one.
import {fetchBuf,assetURL} from './pack.js'
import {project,point,place} from './space.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,D='data/air/',R=Math.random
/** loops: how loud, from how near it is at its full, how far it reaches, brightness; when: day, dusk, night, dawn */
export const LOOPS={lap:{v:2.2,r:6,far:62,hz:5200,h:[1,1,1.15,1.2]},boat:{v:1.5,r:7,far:85,hz:3000,h:[1,.8,.5,1.3]},wok:{v:2.6,r:3.6,far:34,hz:6500,h:[.8,1.2,1.1,.35]},market:{v:5.0,r:11,far:78,hz:5200,h:[1,.75,.35,1.3]},temple:{v:3.2,r:12,far:88,hz:3400,h:[.9,1,.75,1.1]},tiles:{v:3.2,r:5,far:36,hz:3200,h:[.5,1,1.2,0]},tv:{v:2.4,r:4.5,far:30,hz:2300,h:[.6,1.1,1,.5]}}
/** what happens once: which takes, how loud, how near it is at its full, how far it reaches, seconds between two (from, to), by the hour */
export const ONCE={gull:{k:['gull0','gull1','gull2'],v:1.65,r:22,far:190,t:[5,16],h:[1,1,0,1.2]},kite:{k:['kite0','kite1'],v:1.33,r:40,far:260,t:[11,28],h:[1,.6,0,.6]},dog:{k:['dog0','dog1','dog2'],v:1.65,r:9,far:85,t:[14,46],h:[.6,1,1.2,1]},cat:{k:['cat0','cat1'],v:1.02,r:5,far:36,t:[16,60],h:[.5,1,1.3,.6]},rooster:{k:['rooster'],v:1.65,r:16,far:150,t:[18,60],h:[.5,.1,0,2.4]},crackers:{k:['crackers'],v:2.35,r:26,far:260,t:[70,170],h:[.8,1.2,.4,.5]},babu:{k:['babu'],v:1.33,r:12,far:120,t:[24,60],h:[1.2,.8,0,0]},foghorn:{k:['foghorn'],v:2.74,r:70,far:900,t:[95,240],h:[.8,.8,.8,1.2]}}
const TALK={near:['s1','s2','s3','s4','s7','laugh0','laugh1'],cross:['r1','r2','r3','r4','r5','r6']}
const HOUR={day:0,dusk:1,night:2,dawn:3,eve:1}
export class Earshot{
 constructor(snd){this.s=snd;this.v=[];this.b={};this.L=null;this.tick=0;this.quiet=0;this.said=0}
 /** the places that sound, out of data/<road>/air.json; null: nothing here */
 open(L){if(this.src===L)return;this.src=L;this.stop();this.L=L?L.filter(e=>e[0]==='so').map(e=>({x:e[1],y:e[2],z:e[3],k:e[5],n:R()*30})):null;if(this.L){for(const e of this.L){const o=ONCE[e.k];if(o)e.n=o.t[0]*R()+(e.k==='foghorn'?20:3)}this.J??=fetch(assetURL(D+'air.json')).then(r=>r.json()).catch(()=>null).then(j=>this.j=j)}}
 async get(k){if(!this.s.ctx||this.b[k]!==undefined)return;this.b[k]=null;try{const raw=await fetchBuf(D+k+'.mp3'),c=this.s.ctx;this.b[k]=await new Promise((r,j)=>{const p=c.decodeAudioData(raw,r,j);p&&p.then&&p.then(r,j)})}catch(e){console.warn('earshot',k,e)}}
 end(v,t=.5){const c=this.s.ctx;v.g.gain.setTargetAtTime(0,c.currentTime,t/3);v.s.stop(c.currentTime+t*1.6);v.s.onended=()=>{v.g.disconnect();v.lp.disconnect();v.p&&v.p.disconnect()}}
 stop(){for(const v of this.v)this.end(v);this.v.length=0}
 /** a: the car one sits in or follows; o: {inside, pane 0..1 (window), mute, tod, wet, calm, tun} */
 frame(dt,cam,a,o){const s=this.s,c=s.ctx;if(!c||!s.sfx||!this.L||!cam.p||!cam.q||!this.j){if(this.v.length)this.stop();return}
  const now=c.currentTime,P=cam.p,h=HOUR[o.tod]??0,spd=a?a.spd||0:0,/* wind and tyres swallow the street */open=o.mute?0:1/(1+Math.pow(spd/15,2.2)),shut=o.inside?.30+.62*(o.pane||0):1,hush=(o.wet?.45:1)*(o.calm?.12:1)*(1-.9*(o.tun||0)),K=open*shut*hush,cut=o.inside?900+5200*(o.pane||0):9000
  if((this.tick-=dt)<=0){this.tick=.25;const N=[];for(const e of this.L){const q=LOOPS[e.k];if(!q)continue;const d=Math.hypot(e.x-P.x,e.y-P.y,e.z-P.z);if(d>q.far)continue;const l=q.v*q.h[h]/(1+Math.pow(d/q.r,1.7))*cl((q.far-d)/(q.far*.3),0,1)*(o.wet&&e.k==='market'?.5:1);if(l>.004)N.push({e,l,d})}
   N.sort((p,q)=>q.l-p.l);const seen={},W=[];for(const n of N){const m=seen[n.e.k]=(seen[n.e.k]||0)+1;if(m>(n.e.k==='wok'||n.e.k==='tv'?2:1)||W.length>=5)continue;W.push(n)}
   for(const n of W)this.get(n.e.k);this.W=W
   for(let i=this.v.length-1;i>=0;i--){const v=this.v[i];if(!W.some(n=>n.e===v.e)){this.end(v);this.v.splice(i,1)}}
   if(K>.02)for(const n of W)if(this.b[n.e.k]&&!this.v.some(v=>v.e===n.e)){const b=this.b[n.e.k],L=this.j[n.e.k],q=c.createBufferSource(),lp=c.createBiquadFilter(),p=point(c,s.sfx,[0,0,-1]),g=s.G(0,p||s.sfx);q.buffer=b;q.loop=true;q.loopStart=.3;q.loopEnd=.3+L;lp.type='lowpass';lp.frequency.value=3000;q.connect(lp);lp.connect(g);q.start(0,.3+R()*L*.95);this.v.push({s:q,lp,g,p,e:n.e})}}
  for(const v of this.v){const q=LOOPS[v.e.k],e=v.e,d=Math.hypot(e.x-P.x,e.y-P.y,e.z-P.z),l=q.v*q.h[h]/(1+Math.pow(d/q.r,1.7))*cl((q.far-d)/(q.far*.3),0,1);v.g.gain.setTargetAtTime(l*K,now,.14);v.lp.frequency.setTargetAtTime(Math.min(cut,q.hz*1.4/(1+d/(q.far*.45))),now,.15);place(v.p,project(cam,e.x,e.y,e.z),now,.06)}
  // now and then
  if(K>.02){let far=1e9;for(const e of this.L){const q=ONCE[e.k];if(!q||q.h[h]<=0)continue;const d=Math.hypot(e.x-P.x,e.y-P.y,e.z-P.z);if(d>q.far){continue}e.n-=dt*q.h[h];if(d<far)far=d;if(e.n>0)continue;e.n=q.t[0]+R()*(q.t[1]-q.t[0]);if(this.quiet>0&&e.k!=='foghorn')continue;this.quiet=1.3+R()*1.6;const sp=e.k==='gull'||e.k==='kite'?16:0;this.once(q.k[R()*q.k.length|0],{x:e.x+(R()-.5)*sp,y:e.y,z:e.z+(R()-.5)*sp},q.v*K/(1+Math.pow(d/q.r,1.4))*cl((q.far-d)/(q.far*.25),0,1),cam,{r:.94+R()*.12,cut:Math.min(cut,9000/(1+d/90))})}
   if(far<260)this.get('shots')}else this.get('shots')
  this.quiet-=dt;this.said-=dt}
 once(k,e,v,cam,{r=1,cut=9000}={}){const s=this.s,c=s.ctx,b=this.b.shots,w=this.j&&this.j.shots[k];if(!b||!w||v<.004)return false;const q=c.createBufferSource(),lp=c.createBiquadFilter(),p=point(c,s.sfx,project(cam,e.x,e.y,e.z)),g=s.G(v,p||s.sfx);q.buffer=b;q.playbackRate.value=r;lp.type='lowpass';lp.frequency.value=cut;q.connect(lp);lp.connect(g);q.start(c.currentTime+.01,w[0],w[1]);q.onended=()=>{g.disconnect();lp.disconnect();p&&p.disconnect()};return true}
 /** somebody had to jump, birds went up, people stand about and one drives by slowly. e: {t, x, y, z, v} */
 event(e,cam,o){if(!this.L||!this.j||!cam.p||o.mute)return;this.get('shots');const d=Math.hypot(e.x-cam.p.x,(e.y||0)-cam.p.y,e.z-cam.p.z),sh=o.inside?.34+.6*(o.pane||0):1,cut=o.inside?1100+5000*(o.pane||0):9000
  if(e.t==='wings')this.once('wings',e,.95*sh/(1+Math.pow(d/9,1.5)),cam,{r:.92+R()*.16,cut});
  else if(e.t==='jump'&&this.said<=0&&d<40&&this.once(TALK.cross[R()*TALK.cross.length|0],e,1.5*sh/(1+Math.pow(d/7,1.4)),cam,{r:.95+R()*.10,cut}))this.said=2.6+R()*2;
  else if(e.t==='chat'&&this.said<=0&&d<16&&this.once(TALK.near[R()*TALK.near.length|0],e,.95*sh/(1+Math.pow(d/3.5,1.5)),cam,{r:.95+R()*.10,cut}))this.said=6+R()*9}}
