// 開過隧道的時候誰在什麼時候換：車子走哪條路、外面鋪哪條路、畫面用誰的座標
// Who changes over when, while a car goes through one of the tunnels of through.js. Three things change, each where nobody can see it: the track the car runs on (where both lie on top of each other), the world outside (deep inside, beyond the bend) and the map everything is measured in (in the same moment).
import {daylight} from './daylight.js'
import {TRACKS} from './tracks.js'
import {LINK} from './through.js'
export class Passage{
 constructor(g){this.g=g;this.on=false;this.have=null;this.busy=0;this.hold=false;this.said=0}
 get bore(){return this.g.v.bore}
 /** which end of the road that lies there runs into a tunnel: 0, 1 or undefined */
 end(){const B=this.bore,K=this.g.v.track&&this.g.v.track.kit;if(!B||!K)return;return K.id===B.a?1:K.id===B.b?0:undefined}
 reset(){const g=this.g;this.on=false;this.hold=false;g.base=null;const B=this.bore;if(B){B.light(false);B.in=false}if(g.v.world&&!g.v.laying)g.v.outside(true);this.dark=false;this.have=null}
 /** metres of the light atlas for a place in the tunnel */
 metre(s){const B=this.bore;return this.dark?s:s<(B.sa+B.sb)/2?s-B.sa+B.LA:s-B.sb}
 /** the same place in the numbers of the road that lies outside: at the latest its end */
 there(s){const B=this.bore;return this.have==='a'?Math.min(B.LA-1,s-B.sa+B.LA):Math.max(1,s-B.sb)}
 step(dt){const g=this.g,B=this.bore,v=g.v,p=g.race.p;if(!B)return;const up=!!g.t.up
  if(!this.on){const e=this.end();if(e===undefined||p.s>g.t.L+1)return;const s=up?g.t.L-p.s:p.s,L=g.t.L,go=up?-1:1;this.have=e?'a':'b'
   if(e===1?s>L-36&&go>0:s<8&&go<0){B.frame(this.have);g.rebase(B.track(v.track.kit),e?q=>q-B.LA+B.sa:q=>q+B.sb);this.on=true;this.said=0;this.lamp();g.emit('joint',null)}return}
  const s=up?g.t.L-p.s:p.s,a=s-B.sa,b=B.sb-s;B.in=a>-6&&b>-6;this.lamp(a,b)
  // out again
  if(!this.busy&&this.have==='a'&&a<-44||!this.busy&&this.have==='b'&&b<-13){const A=this.have==='a';g.rebase(v.track,A?q=>q-B.sa+B.LA:q=>q-B.sb);this.on=false;B.light(false);this.dark=B.in=false;g.emit('joint',v.track.kit.id);return}
  const want=up?'a':'b',d=up?a:b;const[DA,DB]=B.deep,deep=a>DA&&b>DB;if(this.busy){/* the nearer the light, the more of each moment goes to the road that is being laid */const k=Math.max(0,Math.min(1,(d-(up?DA:DB))/230));v.pause=4+10*k;v.slice=14-10*k}else v.outside(!deep)
  if(deep&&this.have!==want&&!this.busy&&!(performance.now()<this.next))this.turn(want).catch(e=>{console.warn('tunnel',e);this.busy=0;this.next=performance.now()+2500})
  // the other side is not there yet: the car must not come out into nothing
  const wait=(this.busy||this.have!==(b<DB?'b':a<DA?'a':this.have))&&(a<DA-5||b<DB-5)&&Math.min(a,b)>-2;if(wait!==this.hold){this.hold=wait;g.emit('wait',wait,this.to||want)}
  if(!wait&&!this.busy&&this.have===want&&d<62&&!this.said){this.said=1;g.emit('out',v.track.kit.id)}}
 lamp(a=-9,b=1e3){const B=this.bore,v=this.g.v,dark=a>2.4&&b>2.4;if(dark)B.sky(v.sh.uSH.value,a+B.sa);this.n_=(this.n_||0)+1;/* a cabin that has only just been furnished gets it too */if(dark!==this.dark||this.n_%40===0){this.dark=dark;B.light(dark,v.cars.map(c=>c&&c.g),(v.seats||[]).map(c=>c&&c.g))}}
 async turn(want){const g=this.g,v=g.v,B=this.bore,id=want==='a'?B.a:B.b,K=TRACKS[id];this.busy=1;this.to=want;g.tf=null;g.lookout(false)
  const show=await v.thread(id);await g.track(id)
  // from here to the end nothing waits: one frame shows the old map, the next one the new
  if(B.f!==want){const s=want==='b'?1:-1;g.carry({x:B.d.x*s,y:B.d.y*s,z:B.d.z*s});B.frame(want);g.rebase(B.track(K),q=>q)}
  else g.rebase(B.track(K),q=>q)
  g.endFest?.();show();this.have=want;this.busy=0;const S=g.S;S.track=id;if(!K.tod[S.tod])S.tod='day';{const e=v.tl.expo;v.tod(S.tod,g.now?g.now.k:0,g.ro?.sunTime!=null?daylight(K,g.ro.sunTime):null);/* the eye takes its time with the other light */g.eyeK=e/v.tl.expo}g.emit('joint',id);g.streets();if(this.hold){this.hold=false;g.emit('wait',false,want)}}
 /** somebody wants to leave while the next road is being laid: that comes first */
 async settled(){while(this.busy)await new Promise(r=>setTimeout(r,60))}}
export const joined=(id,end)=>!!(LINK[id]&&LINK[id][end])
