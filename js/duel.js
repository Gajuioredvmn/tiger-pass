// A battle between two phones: who is on the channel, what they drive, when it starts, and what each has to tell the other on the way down.
// The line itself is net.js, the friend's car ghost.js. Pure logic apart from the line, which can be handed in for tests.
import {Link} from './net.js';import {Ghost,pack,unpack} from './ghost.js';import {CARS,TUNE,TUNE_DEF,PAINTS,WHEELS} from './cars.js';import {TRACKS} from './tracks.js';import {VER} from './story.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,num=(v,a,b,d=0)=>Number.isFinite(v)?cl(v,a,b):d,int=(v,a,b,d=0)=>Math.round(num(v,a,b,d));
export const HZ=30,GONE=5;// reports a second; seconds without a word before the computer takes his wheel
// what happens to his car that has to be heard and seen on this side too
const TELL={shift:['dir','q','manual','heel','from','to','rpm'],engage:['dir','q'],bov:['k'],lift:['rpm'],limit:[],wall:['v','x','z','right','ty'],gutin:['v'],kick:['hb','k','sw'],out:['g'],hold:['from','to','rpm']};
/** nothing that comes over the line is taken as it stands */
function person(o){if(!o||!CARS[o.car])return null;const L=o.look||{},t={};for(const k in TUNE)t[k]=int(o.tune&&o.tune[k],0,TUNE[k].o.length-1,TUNE_DEF[k]);
 const look={paint:int(L.paint,0,PAINTS.length-1),livery:int(L.livery,0,3),wheel:int(L.wheel,0,WHEELS.length-1),rim:int(L.rim,0,3)};return{car:o.car,look,tune:t,mode:['easy','normal','expert'].includes(o.mode)?o.mode:'normal',road:TRACKS[o.road]?o.road:'',ready:!!o.ready,at:String(o.at||'').slice(0,12)};}

export class Duel{
 /** o: host, code, me {car,look,tune,mode,road}, room {road,tod,rain}; h: hooks for whoever shows it */
 constructor(o,h={}){this.on=true;this.host=!!o.host;this.h=h;this.me={...o.me,ready:false,at:'pick'};this.him=null;this.room=this.host?{...o.room}:null;this.wins=[0,0];this.n=0;this.stage='call';this.live=false;this.lostAt=0;this.goAt=0;this.race=null;this.ghost=null;this.code='';this.why='';this.steps=[];
  this.fin=0;this.his=0;this.far=null;this.hisLine=0;this.ev_=[];this.bp=[];this.felt=-9;this.sent=-9;this.acc=0;this.seq=0;
  this.link=new(o.Link||Link)({host:this.host,code:o.code,ver:o.ver||VER},{ready:c=>{this.code=c;this.why='';this.tell('ready');},up:()=>this.up(),down:()=>this.down(),msg:m=>this.msg(m),wave:v=>this.wave(v),fail:(w,x)=>{this.why=w;this.his_ver=x;this.tell('fail');},step:t=>{this.steps.push(t);if(this.steps.length>14)this.steps.shift();this.tell('step');}});
  if(!this.host)this.code=o.code;}
 tell(k,...a){this.h.change&&this.h.change(k,...a);}
 say(o){return this.link.say(o);}
 now(){return this.link.now();}
 get rtt(){return this.link.rtt||0;}
 /** both on the line and the friend has shown himself */
 get both(){return this.live&&!!this.him;}
 up(){this.live=true;this.lostAt=0;this.why='';if(this.stage==='call')this.stage='room';if(this.host)this.say({k:'room',...this.room});this.sendMe();this.tell('up');}
 down(){this.live=false;this.lostAt=this.now();if(this.him)this.him.ready=false;if(this.stage==='room'||this.stage==='done')this.me.ready=false;this.tell('down');}
 sendMe(){this.say({k:'me',...this.me});}
 /** my choice changed: car, colours, tuning, what I am doing */
 set(o){Object.assign(this.me,o);if(this.live)this.sendMe();}
 setRoom(o){if(!this.host)return;this.room={...this.room,...o};if(this.live)this.say({k:'room',...this.room});}
 ready(v=true){this.me.ready=v;this.sendMe();this.check();}
 /** the host starts it as soon as both have said so and stand on the same road */
 check(){if(!this.host||!this.live||!this.him||!this.me.ready||!this.him.ready||this.him.road!==this.room.road||!['room','done'].includes(this.stage))return;this.say({k:'go',n:this.n+1});this.begin(this.n+1);}
 begin(n){this.n=n;this.me.ready=false;if(this.him)this.him.ready=false;this.fin=this.his=0;this.far=null;this.goAt=0;this.hisLine=0;this.late=0;this.ev_=[];this.bp=[];this.felt=this.sent=-9;this.v0=null;this.stage='film';this.tell('start');}
 msg(o){switch(o.k){
  case'me':{const p=person(o);if(!p)return;const was=this.him;this.him=p;if(this.stage==='call')this.stage='room';this.tell(was&&was.car===p.car&&JSON.stringify([was.look,was.tune])===JSON.stringify([p.look,p.tune])?'mood':'him');this.check();break;}
  case'room':if(!this.host&&TRACKS[o.road]&&!TRACKS[o.road].soon){const tod=(TRACKS[o.road].hours||['day','dusk','night']).includes(o.tod)?o.tod:'day';this.room={road:o.road,tod,rain:!!o.rain,wx:['auto','dry','rain','gale'].includes(o.wx)?o.wx:o.rain?'rain':'dry'};this.tell('room');}break;
  case'go':if(!this.host&&this.him&&Number.isInteger(o.n)&&o.n>0)this.begin(o.n);break;
  case'line':if(o.n===this.n){this.hisLine=o.n;this.line();}break;
  case'count':if(!this.host&&o.n===this.n&&Number.isFinite(o.at)&&Math.abs(o.at-this.now())<20)this.goAt=o.at;break;
  case'e':if(o.n===this.n&&o.e&&TELL[o.e.t]&&Number.isFinite(o.T)&&this.ev_.length<80){const e={t:o.e.t};for(const k of TELL[e.t]){const v=o.e[k];if(typeof v==='number'?Number.isFinite(v):typeof v==='boolean'||k==='ty'&&typeof v==='string')e[k]=v;}this.ev_.push([o.T,e]);}break;
  case'bump':if(o.n===this.n&&Array.isArray(o.d)&&o.d.length===3&&o.d.every(Number.isFinite)&&this.bp.length<8)this.bp.push({T:num(o.T,-9,999),d:[cl(o.d[0],-14,14),cl(o.d[1],-14,14),cl(o.d[2],-2,2)],v:num(o.v,0,25),x:num(o.x,-1e5,1e5),z:num(o.z,-1e5,1e5),who:o.who===0?1:o.who===1?0:-1});break;
  case'fin':if(o.n===this.n&&o.t>0&&o.t<999)this.his=o.t;break;
  case'late':if(o.n===this.n&&o.t>0&&o.t<999){this.late=o.t;this.tell('late');}break;
  case'far':if(!this.host&&o.n===this.n&&(o.w===0||o.w===1))this.far=1-o.w;break;
  case'bye':this.him=null;this.left=true;this.tell('bye');break;}}
 // ---- on the start line ----
 atLine(){this.stage='line';this.say({k:'line',n:this.n});this.line();}
 line(){if(this.host&&this.stage==='line'&&this.hisLine===this.n&&!this.goAt){this.goAt=this.now()+3.4+Math.max(.1,this.rtt);this.say({k:'count',n:this.n,at:this.goAt});}}
 /** race time on the common clock: below nought before the start */
 T(){return this.goAt?this.now()-this.goAt:this.now()-1e5;}
 /** the count: 0 to 1 is three, 1 to 2 two, 2 to 3 one, from 3 on it is go; below nought: not yet */
 count(){return this.goAt?this.T()+3:-1;}
 // ---- while it runs: everything the race asks for ----
 bind(race){this.race=race;this.ghost=new Ghost(race.r);}
 heard(){return this.ghost&&this.ghost.last?this.ghost.last.T:-99;}
 wave(v){const s=unpack(v);if(!s||!this.ghost||s.race!==(this.n&255))return;this.ghost.take(s);if(s.fin&&!this.his)this.his=s.fin;}
 /** how far to run this frame so that both phones stay on the same second. A phone that was asleep does not race through what it missed */
 pace(dt,time,rest){if(!this.goAt)return dt;const want=this.T()-time-rest;if(want>.6||want<-.6){this.race.time+=want-dt;return dt;}return want>.2?Math.min(want,.13):cl(dt+(want-dt)*.12,0,.1);}
 /** my car, thirty times a second */
 send(dt,race){this.acc+=dt;if(this.acc<1/HZ-.002)return;this.acc=Math.min(this.acc-1/HZ,.01);const c=race.p,T=race.time;let a=0;if(this.v0&&T>this.v0[0]+.001&&T-this.v0[0]<.5&&this.v0[2]===c.resetId)a=cl((c.spd-this.v0[1])/(T-this.v0[0]),-30,20);this.v0=[T,c.spd,c.resetId];this.link.wave(pack(c,T,a,{race:this.n&255,seq:this.seq=this.seq+1&65535,fin:race.fin[0]||0,score:race.pen[0].score}));}
 /** something happened to my car that he should hear */
 event(e,T){const k=TELL[e.t];if(!k||e.w)return;if(e.t==='limit'){if(T-this.lm<.3)return;this.lm=T;}const o={t:e.t};for(const q of k)if(e[q]!==undefined)o[q]=typeof e[q]==='number'?+e[q].toFixed(3):e[q];this.say({k:'e',n:this.n,T:+T.toFixed(3),e:o});}
 due(T){while(this.ev_.length&&this.ev_[0][0]<=T+.02)this.race.r.ev.push(this.ev_.shift()[1]);}
 /** the cars touched on this phone */
 touch(T,h,who,d){if(h.v>.3)this.felt=T;if(h.v>.8&&T-this.sent>.25){this.sent=T;this.say({k:'bump',n:this.n,T,d,v:h.v,x:h.x,z:h.z,who});}}
 /** a knock he felt and we did not */
 bump(T){const b=this.bp.shift();if(!b||Math.abs(this.felt-b.T)<.35||T-b.T>1.2)return null;this.felt=T;return b;}
 mine(t){this.fin=t;this.say({k:'fin',n:this.n,t});}
 tooFar(w){this.say({k:'far',n:this.n,w});}
 second(t){this.say({k:'late',n:this.n,t});}
 done(w){this.stage='done';this.wins[w]++;}
 /** once a frame, or four times a second in the menus: has he been away too long? */
 watch(){if(this.live||!this.lostAt||!['film','line','race'].includes(this.stage))return false;return this.now()-this.lostAt>GONE;}
 close(){this.on=false;this.say({k:'bye'});this.link.close();}
}
