// Turns a recorded race into a comic: finds what was worth telling, decides how many pages it gets, which picture goes where and who says what.
// Nothing here draws. The same race always gives the same book; no lens, no sound word and no line is used twice in one book.
import {SHOTS,lens,room,order} from './shots.js';import {GATES} from './gates.js';import {TRACKS} from './tracks.js';import {RIVALS} from './story.js';import {STRIDE as F} from './replay.js';import {ME,FOLK,HIS} from './lines.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v;
/** the recording, readable at any second of the race (0 = the lights) */
export class Tape{
 constructor(rec,race){this.R=rec;this.t0=rec.start||0;this.n=rec.n;this.race=race;this.T=race.fin[race.winner??0]||Math.max(1,(rec.end||rec.n/60)-this.t0);this.last=Math.max(this.T+.2,rec.n/60-this.t0-.1);
  this.ev=rec.ev.map(e=>({...e,at:e.f/60-this.t0})).filter(e=>e.at>=-4);}
 at(w,t){const i=cl(Math.round((t+this.t0)*60),0,this.n-1),A=this.R.a[w],o=i*F;return{x:A[o],z:A[o+2],s:A[o+7],d:A[o+8],spd:A[o+9],beta:A[o+10],rpm:A[o+11],gear:A[o+12],thr:A[o+13],brk:A[o+14],ay:A[o+19],scr:A[o+16]};}
 gap(t){return this.at(0,t).s-this.at(1,t).s;}
 /** when car w first came past metre s */
 when(w,s){let a=0,b=this.last;if(this.at(w,b).s<s)return null;for(let i=0;i<18;i++){const m=(a+b)/2;if(this.at(w,m).s<s)a=m;else b=m;}return b;}
 /** second of the widest slide between a and b, and how wide */
 peak(w,a,b){let t=a,v=0;for(let q=a;q<=b;q+=.05){const c=this.at(w,q),k=Math.abs(c.beta)*(c.spd>8?1:0);if(k>v){v=k;t=q;}}return[t,v];}
}
// ---- what happened ----------------------------------------------------------------------------------------------------------------
export function beats(tp,race){const B=[],add=(kind,t,w,o)=>B.push({kind,t,w,...o}),E=tp.ev,T=tp.T,G=race.t.kit?.gates||[];
 G.forEach((g,i)=>{const a=tp.when(0,g.a),b=tp.when(0,g.b),c=tp.when(1,g.a),d=tp.when(1,g.b);if(a==null||b==null||b-a<1.2||b>T+1)return;const r=race.trial?.[0]?.got?.[i],q=r?r.q||0:0,diff=c!=null&&d!=null?(d-c)-(b-a):null;
  add('gate',(a+b)/2,4.6+(diff!=null?Math.min(3,Math.abs(diff)*4):0)+[2.6,0,1.6,3][q],{i,g,q,a,b,diff,hit:!!(r&&!r.clean)});});
 let last=null;for(const e of E.filter(e=>(e.t==='pass'||e.t==='passed')&&e.at>1)){if(last&&e.at-last.end<5){last.end=e.at;last.n++;last.by=e.t==='pass'?0:1;last.t=e.at;last.w=Math.min(11,last.w+.5);}else add('pass',e.at,8+(e.at>T*.7?1.5:0),last={}),last=B[B.length-1],Object.assign(last,{by:e.t==='pass'?0:1,end:e.at,n:1});}
 // slides: every stretch with the tail well out
 for(const w of[0,1]){let a=null,v=0,at=0,area=0,sg=0,pe=-9,ps=0;for(let t=1.5;t<T-1;t+=.05){const c=tp.at(w,t),k=c.spd>9?Math.abs(c.beta):0;if(k>.24){if(a==null){a=t;v=0;area=0;sg=Math.sign(c.beta);if(!w&&t-pe<1&&sg===-ps)add('flick',t,5.2,{a:pe-1,b:t+1});}area+=k*.05*c.spd;if(k>v){v=k;at=t;}}else if(a!=null){if(t-a>.7)add('slide',at,(w?2.6:3.4)+Math.min(3,area/9),{f:w,a,b:t,far:Math.round(tp.at(w,t).s-tp.at(w,a).s),deg:Math.round(v*57.3)});pe=t;ps=sg;a=null;}}}
 for(const w of[0,1]){const L=E.filter(e=>e.t==='wall'&&(e.w||0)===w&&e.v>1.6&&e.at>1&&e.at<T-1).sort((a,b)=>b.v-a.v).slice(0,2);for(const e of L)add('wall',e.at,(w?3.2:4)+Math.min(4,e.v*.55),{f:w,v:e.v});}
 for(const e of E.filter(e=>e.t==='crack'&&e.at>2&&e.at<T-2).slice(0,3))add('crack',e.at,4.2,{});
 {const e=E.find(e=>e.t==='gutin'&&!(e.w||0)&&e.at>2&&e.at<T-2);if(e)add('gutter',e.at,3.7,{side:tp.at(0,e.at)});}
 {const e=E.filter(e=>e.t==='shift'&&!(e.w||0)&&e.dir>0&&e.at>3&&e.at<T-3).sort((a,b)=>(b.q===2?1:0)-(a.q===2?1:0)||b.rpm-a.rpm)[0];if(e)add('shift',e.at,e.manual&&e.q===2?4:2.6,{e});}
 {const foot=t=>{let m=0;for(let q=t-.7;q<=t+.3;q+=.1)m=Math.max(m,tp.at(0,q).brk);return m;},L=E.filter(e=>e.t==='shift'&&!(e.w||0)&&e.dir<0&&e.at>3&&e.at<T-4).map(e=>[e,foot(e.at)]).filter(([e,b])=>e.heel||b>.2),v=([e,b])=>(e.heel?3:0)+(e.q===2?2:0)+(e.manual?1:0)+b*1.5+Math.min(1,(e.from||2)*.2),e=(L.sort((a,b)=>v(b)-v(a))[0]||[])[0];if(e)add('heel',e.at,e.heel?(e.q===2?7.4:5.6):4.6,{e});}
 // nose to tail for a while
 {let a=null;const end=t=>{if(a!=null&&t-a>2.2){let m=99,at=a;for(let q=a;q<t;q+=.1){const g=Math.abs(tp.gap(q));if(g<m&&g>3.6){m=g;at=q;}}add('chase',at,3.6+Math.min(2,(t-a)*.25),{a,b:t,f:tp.gap(at)<0?0:1,gap:m-(tp.L||4.2)});}a=null;};for(let t=2;t<T-2;t+=.1){const g=Math.abs(tp.gap(t));if(g<11&&g>2.5){if(a==null)a=t;}else end(t);}end(T-2);}
 {let v=0,at=0;for(let t=3;t<T-3;t+=.1){const c=tp.at(0,t);if(c.spd>v){v=c.spd;at=t;}}add('fast',at,3,{v});}
 {let g=0,at=0;for(let t=12;t<T-4;t+=.25){const q=tp.gap(t);if(Math.abs(q)>Math.abs(g)){g=q;at=t;}}if(Math.abs(g)>55)add('alone',at,3.4+Math.min(1.6,Math.abs(g)/90),{g});}
 {const K=race.t.kit?.views||[];K.forEach(([s,...q],i)=>{const t=tp.when(0,s);if(t!=null&&t>3&&t<T-3)add('scene',t,4.4-i*.7,{view:q});});}
 return B.sort((a,b)=>a.t-b.t);}
/** the ones that make it into the book: the strongest, not too close together, never more than two or three of a kind, and always one page to breathe */
export function choose(B,T,n=7,rnd=()=>.5,no=0){const G=B.filter(b=>b.kind==='gate').length,max={gate:G>6?4:3,pass:3,slide:2,wall:2,chase:2,crack:1,flick:1,gutter:1,heel:1,shift:1,fast:1,scene:1,alone:1},K={},P=[],ok=b=>b.t>2.6&&b.t<T-3.2&&!P.some(p=>Math.abs(p.t-b.t)<(b.kind==='scene'||p.kind==='scene'?2.2:3.6)),take=b=>{K[b.kind]=(K[b.kind]||0)+1;P.push(b);};
 const V=B.filter(b=>b.kind==='scene'&&ok(b)),first=V[no%(V.length||1)];if(first)take(first);
 /* hands and feet at work belong into the book when the driver did it himself, and into every other one anyway */const H=B.find(b=>b.kind==='heel'&&ok(b));if(H&&(H.e.heel||no%2===0))take(H);
 for(const[b]of B.map(b=>[b,b.w+rnd()*1.6]).sort((a,b)=>b[1]-a[1])){if(P.length>=n)break;if((K[b.kind]||0)>=(max[b.kind]||1)||!ok(b))continue;take(b);}
 return P.sort((a,b)=>a.t-b.t);}
// ---- the pages ----------------------------------------------------------------------------------------------------------------------
// A page is cut like paper: v or h, where, how far the cut leans, then what lies left (above) and right (below) of it. Numbers are the order of reading,
// from the right to the left and downwards, as in every comic at the corner shop
export const LAY={one:0,
 two:['v',.47,.17,1,0],rows:['h',.42,-.08,0,1],
 r3:['v',.62,-.11,2,['h',.44,.07,0,1]],l3:['h',.42,.06,['v',.46,-.11,1,0],2],t3:['h',.59,-.06,0,['v',.55,.12,2,1]],c3:['v',.32,.17,2,['v',.50,.17,1,0]],s3:['v',.38,.12,['h',.52,-.07,1,2],0],
 a4:['v',.58,-.10,['h',.37,.06,2,3],['h',.57,-.05,0,1]],b4:['h',.42,-.05,['v',.40,.11,1,0],['v',.65,-.11,3,2]],d4:['h',.47,.05,['v',.62,-.12,1,0],['v',.37,.11,3,2]],e4:['v',.60,.12,['h',.62,-.06,2,3],['h',.40,.06,0,1]],
 f4:['h',.57,.05,0,['v',.34,-.12,3,['v',.50,.12,2,1]]],g4:['v',.50,.15,['v',.50,.15,3,2],['v',.50,.15,1,0]],
 a5:['h',.43,-.05,['v',.33,.11,2,['v',.52,-.09,1,0]],['v',.62,.13,4,3]],b5:['v',.63,-.10,['h',.35,.05,['v',.5,.1,3,2],4],['h',.52,-.05,0,1]],c5:['h',.56,.05,['v',.64,-.12,1,0],['v',.34,.11,4,['v',.50,-.10,3,2]]]};
const cutPoly=(P,nx,ny,d)=>{const o=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],u=a[0]*nx+a[1]*ny-d,v=b[0]*nx+b[1]*ny-d;if(u<=0)o.push(a);if(u<0&&v>0||u>0&&v<0){const k=u/(u-v);o.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);}}return o;};
/** cut a page of the shape A (width over height, height 1) into its panels; g: width of the white between them; j: seven small numbers so that no two pages are cut quite alike */
export function cut(name,A,g=.022,j=[0,0,0,0,0,0,0]){const out=[];let n=0;const go=(t,P)=>{if(typeof t==='number'){out[t]=P;return;}const[d,at,lean,a,b]=t,xs=P.map(p=>p[0]),ys=P.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),q=at+(j[n%7]||0),l=lean*(1+(j[(n+3)%7]||0)*6);n++;let nx,ny,e;
  if(d==='v'){const x=x0+(x1-x0)*q,m=(y0+y1)/2;nx=1;ny=l;const k=Math.hypot(nx,ny);nx/=k;ny/=k;e=x*nx+m*ny;}else{const y=y0+(y1-y0)*q,m=(x0+x1)/2;nx=l;ny=1;const k=Math.hypot(nx,ny);nx/=k;ny/=k;e=m*nx+y*ny;}
  go(a,cutPoly(P,nx,ny,e-g/2));go(b,cutPoly(P,-nx,-ny,-(e+g/2)));};go(LAY[name],[[0,0],[A,0],[A,1],[0,1]]);return out;}
// ---- what is said ---------------------------------------------------------------------------------------------------------------------
const SFX={idle:['嗡—','隆隆隆','噗噗噗'],launch:['轟—！','吼—！','轟隆—！'],slide:['嘎吱—','吱—','唰—','滋—','吱嘎—'],brake:['嘰—！','嘰嘰—'],pass:['咻—！','颼—','唰—！'],wall:['砰！','鏘—！','碰！','哐！'],gear:['喀！','喀鏘！','喀嚓！'],near:['嗚—','隆隆—','嗡嗡—'],water:['嘩啦—！','唰啦—'],stone:['喀啦喀啦','沙沙—'],leaf:['沙沙沙'],wind:['呼—！'],heart:['撲通','撲通、撲通'],rev:['嗚嗡—！','嗡嗡嗡—！'],gut:['叩隆！','喀隆！'],fly:['咻咻—','咻——'],away:['嗡……','嗚……'],rail:['喀隆、喀隆']};
const WET={ford:'water',wave:'water',seep:'water',gravel:'stone',hail:'stone',sand:'stone',leaves:'leaf',fruit:'leaf',gale:'wind',rail:'rail',steel:'rail'};
export const surfaceOf=g=>g.gale?'gale':(g.surf||[]).map(q=>q[2]).filter(k=>ME[k]).sort((a,b)=>(a==='ring')-(b==='ring'))[0]||'none';
// ---- how each kind of moment is told. s: lenses to try, in this order; f: whose; at: second of the race; big: the panel the page is built round ----------------
// Every kind has several ways of being told. A book takes the next one along each time, and the next book begins one further, so that two races never read the same.
const P_=(s,at,o={})=>({s:Array.isArray(s)?s:[s],at,...o}),A_=(art,at,o={})=>({art,at,...o});
const big=(s,at,o={})=>P_(s,at,{big:1,len:6,...o}),C_=(shot,b,dt,o={})=>({art:'close',shot,at:b.t+dt,from_:b.e.from,to_:b.e.to,...o}),folks=say=>say&&{art:'folks',say};
/* which cuts have their largest picture where */const LAST3=['r3','l3','c3'],FIRST3=['t3','s3'],LAST4=['a4','b4'],THIRD4=['e4','d4'],FIRST4=['f4','a4'],SLATS=['g4','b4'],LAST5=['b5','a5'],SECOND5=['c5','a5'],HALVES=['rows','two'];
const TELL={
 start:[
  c=>({lay:LAST4,p:[c.eye(1,'calm',-2.2,{say:c.him('start')}),P_('rev',-1,{sfx:'idle',say:c.me('start')}),P_(['wheelR','skim','pipe'],.62,{sfx:'launch'}),big(['tele','duo','pair','chase'],2.5,{cap:c.launch})]}),
  c=>({lay:LAST3,p:[P_(['plate','lamp','tail'],-1.9,{f:1,say:c.him('start')}),P_(['lever','rev'],-.7,{sfx:'gear',say:c.me('start')}),big(['above','chase','pair'],1.5,{len:7,sfx:'launch',cap:c.launch})]}),
  c=>({lay:FIRST4,p:[big(['duo','pair','tele'],-2.3,{len:5,sfx:'idle',say:c.him('start')}),P_('lever',-1.2,{sfx:'gear'}),P_('rev',-.5,{say:c.me('start')}),P_(['wheelR','skim','pipe'],.55,{sfx:'launch',cap:c.launch})]}),
  c=>({lay:LAST5,p:[P_(['badge','man','lamp'],-2.4,{say:c.me('start')}),P_(['lamp','plate','tail'],-1.7,{f:1}),c.eye(1,'calm',-1,{say:c.him('start')}),P_(['rev','hands'],-.3,{sfx:'idle'}),big(['doors','skim','wheelR','duo'],1.1,{sfx:'launch',cap:c.launch})]}),
  c=>({lay:SLATS,p:[P_(['man','plate','lamp'],-2.3,{f:1,say:c.him('start')}),c.eye(0,'calm',-1.5),P_('rev',-.8,{sfx:'idle',say:c.me('start')}),P_(['wheelR','pipe','tail'],.6,{len:5,sfx:'launch',cap:c.launch})]}),
  c=>({lay:FIRST3,p:[big(['duo','pair','tele'],-1.6,{len:5,sfx:'idle',say:c.him('start')}),c.eye(0,'calm',-.5,{say:c.me('start')}),P_(['pipe','wheelR','tail'],.6,{sfx:'launch',cap:c.launch})]})],
 gate:[
  (c,b,g=c.bend(b))=>({lay:LAST5,p:[g.bed(),P_('hands',g.t-.75,{say:g.say()}),P_(['wheelF','skim','low'],g.t-.25,{sfx:g.wet}),big(['stand','hero','rear','roof'],g.t+.25,{sfx:'slide'}),g.res()].sort((x,y)=>(x.big||0)-(y.big||0))}),
  (c,b,g=c.bend(b))=>({lay:['l3','r3'],p:[g.bed(),P_(['ledge','top','heli'],g.t-.35,{say:g.say()}),big(['hero','low','stand','side'],g.t+.2,{len:7,sfx:g.wet})],tail:folks(g.talk())}),
  (c,b,g=c.bend(b))=>({lay:THIRD4,p:[g.bed(),P_(['window','lamp','away'],b.a+.3,{say:g.say()}),big(['heli','crane','side','leave'],g.t+.1,{sfx:g.wet}),g.res()]}),
  (c,b,g=c.bend(b))=>({lay:LAST4,p:[g.bed(),P_(['roof','away','gone'],g.t-.6,{f:1}),P_(['wheelR','pipe','tail'],g.t,{sfx:g.wet}),big(['low','flank','hero','fence'],g.t+.35,{say:g.say()})]}),
  (c,b,g=c.bend(b))=>({lay:SECOND5,p:[g.bed(),big(['dutch','side','hero','stand'],g.t-.1,{say:g.say()}),P_(['wheelF','lamp','skim'],g.t+.2,{sfx:g.wet}),P_(['gone','tail','leave'],g.t+.6),g.res()]}),
  (c,b,g=c.bend(b))=>({lay:FIRST3,p:[g.bed({big:1,len:5}),P_(['hands','man','wheelF'],g.t-.3,{say:g.say()}),P_(['flank','leave','side','roof'],g.t+.4,{len:5,sfx:g.wet})]})],
 pass:[
  (c,b,t=b.t-.18,me=b.by===0)=>({lay:LAST5,p:[P_(['hunt','bonnet','tele','nose'],t-1.9,{say:me?c.me('chase'):c.him('press'),f:me?0:1}),c.eye(me?0:1,me?'locked':'calm',t-1.2),P_(['above','pair'],t-.35,{sfx:'pass'}),P_(['doors','duo','pair'],t+.02,{sfx:'near'}),me?big(['deck','crane','front','hero'],t+1,{cap:c.cap.passed}):big(['tail','away','rear','bonnet'],t+1,{f:1,say:c.him('pass')})]}),
  (c,b,t=b.t-.18,me=b.by===0)=>({lay:LAST3,p:[me?P_(['nose','bonnet','tele'],t-1.5,{say:c.me('pass')}):P_(['glass','door','deck'],t-1.5,{say:c.me('lead')}),P_(['pair','above','doors'],t-.1,{sfx:'pass'}),big(['duo','doors','stand','pair'],t+.35,{len:7,sfx:'near',cap:me?c.cap.passed:c.cap.lost})],tail:folks(c.folk('pass'))}),
  (c,b,t=b.t-.18,me=b.by===0)=>({lay:LAST4,p:[P_(['beside','man','lamp'],t-.1,{say:me?c.me('pass'):null}),P_(['above','roof','chase'],t+.25,{sfx:'pass'}),c.eye(1,me?'scare':'calm',t+.8,{say:c.him(me?'passed':'pass')}),me?big(['ahead','front','deck'],t+1.3):big(['away','tail'],t+1.3,{f:1,sfx:'away'})]}),
  (c,b,t=b.t-.18,me=b.by===0)=>({lay:FIRST3,p:[big(['drop','duo','pair','above'],t-.25,{len:7,sfx:'pass',say:me?c.me('pass'):null}),me?c.eye(1,'scare',t+.5,{say:c.him('passed')}):c.eye(0,'scare',t+.5),me?P_(['front','deck','hero'],t+1.1,{len:5,cap:c.cap.passed}):P_(['tail','away','bonnet'],t+1.1,{f:1,len:5,say:c.him('pass')})]}),
  (c,b,t=b.t-.18,me=b.by===0)=>({lay:SLATS,p:[me?P_(['nose','bonnet'],t-1.3,{sfx:'near'}):P_(['door','glass','lamp'],t-1.3,{say:c.me('lead')}),c.eye(me?0:1,me?'hunt':'calm',t-.6,{say:me?c.me('pass'):c.him('pass')}),P_(['doors','beside','pair'],t+.02,{sfx:'pass'}),me?P_(['plate','lamp','front'],t+.9,{len:5,cap:c.cap.passed}):P_(['tail','rear'],t+.9,{f:1,len:5,cap:c.cap.lost})]})],
 slide:[
  (c,b,t=b.t)=>({lay:LAST3,p:[P_(['hands','man','lamp'],t-.5,{say:c.me('slide'),f:0}),P_(['wheelR','wheelF','pipe'],t-.15,{sfx:'slide'}),big(['low','hero','dutch','stand'],t+.2,{len:7,cap:b.deg>20?`甩尾角度 ${b.deg} 度`:null})]}),
  (c,b,t=b.t)=>({splash:1,p:[big(['stand','sky','low','flank'],t+.1,{len:8,sfx:'slide',foc:.7})],tail:folks(c.folk('slide'))}),
  (c,b,t=b.t)=>({lay:LAST3,p:[P_(['top','roof'],t-.4),P_(['tail','pipe','lamp'],t-.05,{sfx:'slide'}),big(['flank','side','rear','heli'],t+.35,{cap:b.far>25?`橫著滑了 ${b.far} 公尺`:null,say:b.far>25?null:c.me('slide')})]}),
  (c,b,t=b.t)=>({lay:THIRD4,p:[P_(['window','man','hands'],t-.7,{say:c.me('slide'),f:0}),P_(['wheelF','skim','lamp'],t-.3,{sfx:'slide'}),big(['dutch','side','hero','stand'],t+.05,{cap:b.deg>20?`${b.deg} 度`:null}),P_(['badge','leave','tail'],t+.7)]}),
  (c,b,t=b.t)=>({lay:HALVES,p:[P_(['fence','low','wheelR'],t-.2,{len:5,sfx:'slide'}),big(['gone','rear','hood','leave'],t+.5,{len:5,say:c.me('slide'),cap:b.far>25?`${b.far} 公尺，都是橫的`:null})]})],
 flick:[
  (c,b)=>({lay:LAST4,p:[P_('hands',b.a+.7,{say:c.me('slide')}),P_(['hero','low'],b.a+.95,{sfx:'slide'}),P_(['top','heli'],b.t-.15),big(['rear','side','hero','stand'],b.t+.45,{sfx:'fly',cap:'左、右，沒有停'})]}),
  (c,b)=>({lay:LAST3,p:[P_(['stand','side','roof'],b.a+.75,{sfx:'slide'}),P_(['wheelF','lamp'],b.t-.1,{say:c.me('slide')}),big(['hood','heli','top'],b.t+.35,{len:7,cap:'車頭先騙過彎'})]}),
  (c,b)=>({lay:SLATS,p:[P_(['mirror','lamp','man'],b.a+.6),P_(['top','heli'],b.a+.95,{sfx:'fly'}),P_(['hands','rev'],b.t-.1,{say:c.me('slide')}),P_(['wing','wheelR','rear'],b.t+.4,{len:5,sfx:'slide',cap:'甩過去，再甩回來'})]})],
 wall:[
  (c,b)=>{const say=c.folk('wall');return say&&{lay:LAST4,p:[P_(b.f?['roof','away']:['hands','rev','man'],b.t-.55,{f:b.f&&1,say:b.f?null:c.me('wall')}),P_(['fence','side','stand','roof','rear'],b.t+.06,{f:b.f,sfx:'wall',flash:1,foc:.8}),A_('folks',b.t+.6,{say}),b.f?big(['hero','lamp','ahead'],b.t+1.4):big(['away','tail','bonnet','chase'],b.t+1.5,{f:1,say:c.him('slip')})]};},
  (c,b)=>({lay:LAST3,p:[P_(b.f?['hunt','bonnet','chase']:['window','rev','hands'],b.t-.5,{say:b.f?null:c.me('wall')}),c.eye(b.f?1:0,'scare',b.t-.05,{say:b.f?c.him('crack'):null}),big(['side','fence','stand','rear','roof'],b.t+.06,{f:b.f,sfx:'wall',flash:1,foc:.8,cap:b.f?'他擦到了':null})]}),
  (c,b)=>({splash:1,p:[big(['skim','hero','stand','rear','side'],b.t+.05,{f:b.f,len:7,sfx:'wall',flash:1,foc:.9,say:b.f?c.him('crack'):c.me('wall')})]})],
 chase:[
  (c,b)=>({lay:FIRST3,p:[big(['tele','duo','pair'],b.t-1.2,{sfx:'near'}),b.f?P_(['glass','door','deck'],b.t-.3,{say:c.me('lead')}):P_(['bonnet','nose'],b.t-.3,{say:c.me('chase')}),b.f?P_(['nose','deck','lamp'],b.t+.5,{f:1}):c.eye(1,'calm',b.t+.5,{say:c.him('press')})],tail:folks(c.folk('chase'))}),
  (c,b)=>({lay:LAST4,p:[P_(['lamp','man'],b.t-1.2,{f:b.f?1:0,sfx:'near'}),P_(['tail','pipe'],b.t-.7,{f:b.f?0:1}),b.f?c.eye(0,'calm',b.t-.2,{say:c.me('lead')}):c.eye(0,'hunt',b.t-.2,{say:c.me('chase')}),big(['hunt','chase','drop','pair'],b.t+.5,{cap:`差 ${b.gap.toFixed(1)} 公尺`})]}),
  (c,b)=>({lay:HALVES,p:[b.f?P_(['door','glass','deck'],b.t-.6,{len:5,say:c.me('lead')}):P_(['bonnet','nose','hands'],b.t-.6,{len:5,say:c.me('chase')}),big(['drop','nose','duo','chase'],b.t+.2,{len:7,sfx:'near',foc:.35,cap:`差 ${b.gap.toFixed(1)} 公尺`})]})],
 crack:[
  (c,b)=>({lay:LAST3,p:[c.eye(1,'scare',b.t,{say:c.him('crack')}),P_(['roof','rear','wheelF'],b.t+.5,{f:1,sfx:'brake'}),big(['ledge','side','stand','low'],b.t+1,{f:1})]}),
  (c,b)=>({lay:FIRST3,p:[big(['away','bonnet','chase','roof'],b.t-.1,{f:1,sfx:'brake',say:c.him('crack')}),c.eye(0,'locked',b.t+.4,{say:c.me('pass')}),P_(['flank','wheelR','tail'],b.t+.9,{f:1,len:5})]})],
 gutter:[
  (c,b)=>({lay:LAST3,p:[P_(['top','roof'],b.t-.35),P_(['man','hands'],b.t-.1),big(['ditch','wheelF','low'],b.t+.12,{sfx:'gut',cap:'內輪放進水溝，車子轉得更急'})]}),
  (c,b)=>({lay:HALVES,p:[P_(['ditch','wheelF'],b.t+.06,{len:5,sfx:'gut'}),big(['ledge','side','heli','rear'],b.t+.55,{cap:'水溝勾著輪子，甩不出去'})]})],
 shift:[
  (c,b)=>({lay:['c3','l3'],p:[P_(['rev','wheelR','man','lamp'],b.t-.12,{sfx:'rev',say:c.me('shift')}),P_('lever',b.t+.12,{sfx:'gear'}),big(['pipe','rear','ahead'],b.t+.35,{len:5,sfx:'launch'})]}),
  (c,b)=>({lay:HALVES,p:[P_('lever',b.t+.06,{len:4,sfx:'gear',say:c.me('shift')}),big(['wing','rear','hero','side'],b.t+.5,{sfx:'launch'})]}),
  (c,b)=>({lay:LAST3,p:[P_(['man','hands'],b.t-.3,{say:c.me('shift')}),P_('rev',b.t-.02,{sfx:'rev'}),big(['ahead','side','skim','leave'],b.t+.5,{sfx:'gear'})]})],
 heel:[
  (c,b)=>({lay:LAST5,p:[C_('brake',b,-.5,{sfx:'brake'}),C_('clutch',b,-.35),C_('out',b,-.2,{sfx:'gear'}),C_('toe',b,-.05,{say:c.me('heel')}),big(['wheelF','skim','low','hero'],b.t+.4,{sfx:'rev',cap:`${b.e.from} 檔進 ${b.e.to} 檔`})]}),
  (c,b)=>({lay:SLATS,p:[C_('toe',b,-.4,{sfx:'brake',say:c.me('heel')}),C_('slam',b,-.1,{sfx:'gear'}),P_(['rev','window'],b.t+.1),P_(['pipe','tail','wheelR'],b.t+.5,{len:5,sfx:'rev',cap:'補油，跟上'})]}),
  (c,b)=>({lay:LAST4,p:[c.eye(0,'locked',b.t-.6,{say:c.me('heel')}),C_('toe',b,-.2,{sfx:'rev'}),C_('slam',b,0,{sfx:'gear'}),big(['dutch','hero','low','side'],b.t+.6,{len:7,cap:'腳還踩著煞車，引擎已經叫起來了'})]})],
 fast:[
  (c,b)=>({lay:HALVES,p:[P_(['front','lamp','man'],b.t-.5),big(['skim','side','rear','chase'],b.t+.1,{sfx:'fly',foc:.5,cap:c.speed(b)})]}),
  (c,b)=>({splash:1,p:[big(['ahead','front','skim','side'],b.t,{len:7,sfx:'fly',foc:.6,cap:c.speed(b)})]}),
  (c,b)=>({lay:LAST3,p:[P_(['mirror','wheelF','lamp'],b.t-.6),P_(['rev','legs','hands'],b.t-.2,{sfx:'rev',cap:c.speed(b)}),big(['wing','leave','rear','ahead'],b.t+.4,{sfx:'fly'})]})],
 alone:[
  (c,b)=>({lay:LAST3,p:[b.g>0?P_(['glass','man','tail'],b.t-.7):P_(['legs','hands','man'],b.t-.7),A_('map',b.t),big(['heli','away','roof','side'],b.t+.6,{cap:b.g>0?'後面沒有燈了':'只聽得到他的聲音'})]}),
  (c,b)=>({lay:HALVES,p:[A_('map',b.t),big(['gone','leave','heli','away'],b.t+.6,{len:7,cap:b.g>0?'整條路，只剩自己的燈':'他的燈，在下一個彎後面'})]}),
  (c,b)=>({lay:FIRST3,p:[big(['crane','heli','leave','away'],b.t-.6,{cap:b.g>0?'領先的人，看不到對手':'前面只有煙'}),b.g>0?P_(['rev','man','glass'],b.t):c.eye(0,'locked',b.t,{say:c.me('chase')}),A_('map',b.t+.3)]})],
 scene:[(c,b)=>({splash:1,p:[P_('view',b.t,{view:b.view,big:1,len:8,wide:1,cap:c.scene()})]})],
 finish:[
  (c,b,w=c.won?0:1)=>({lay:LAST4,p:[P_(['rev','legs','hands'],b.t-2.6,{say:c.me('last')}),P_(c.near?['tele','duo','pair','bonnet']:['ahead','away','roof'],b.t-1.5),P_(['lamp','wheelF','side'],b.t-.6,{f:w,sfx:'fly'}),big(['goal','stand','hero'],b.t+.05,{f:w,len:7,foc:.6,cap:c.time})]}),
  (c,b,w=c.won?0:1)=>({lay:LAST3,p:[P_(c.near?['hunt','chase','deck','above']:['wing','heli','roof'],b.t-2.2,{say:c.me('last')}),P_(['wheelR','pipe','tail'],b.t-.8,{f:w,sfx:'rev'}),big(['goal','hero','low'],b.t+.05,{f:w,len:7,cap:c.time})]}),
  (c,b,w=c.won?0:1)=>({lay:THIRD4,p:[P_(['lever','rev','hands'],b.t-2.2,{sfx:'gear',say:c.me('last')}),P_(['plate','pipe','tail'],b.t-1,{f:w,sfx:'rev'}),big(['goal','stand','side'],b.t+.05,{f:w,foc:.5,cap:c.time}),c.eye(c.won?1:0,'scare',b.t+.6)]}),
  (c,b,w=c.won?0:1)=>({lay:LAST3,p:[P_(['hands','man'],b.t-2,{say:c.me('last')}),P_(c.near?['above','pair','duo']:['side','away'],b.t-.9,{sfx:'fly'}),big(['goal','low','stand'],b.t+.06,{f:w,len:7,foc:.7,cap:c.time})]})],
};
/** the whole book. o: {race, rec, S (choices), no (which episode), show (what the speedometer adds), friend} -> {title, no, pages} ; lenses are only proposed here, see pick() */
export function write(o){const tp=new Tape(o.rec,o.race),race=o.race,K=race.t.kit||TRACKS.tiger,won=race.winner===0,R=o.friend?null:RIVALS[race.o.level]||null,X=R&&HIS[R.car]||{},used=new Set(),N={},drawn=new Set();let guests=0,sd=(o.no*7919+(race.fin[0]*1000|0)+17)%233280;const rnd=()=>(sd=(sd*9301+49297)%233280)/233280;
 const key=x=>typeof x==='string'?x:JSON.stringify(x),pull=L=>{const q=(L||[]).filter(x=>!used.has(key(x)));if(!q.length)return null;const x=q[rnd()*q.length|0];used.add(key(x));return x;},his=k=>[].concat(R[k]||[],X[k]||[]);
 const c={tp,won,rnd,me:k=>{const x=pull(ME[k]);return x?[['me',x]]:null;},him:k=>{if(!R)return null;const x=pull(his(k));return x?[['him',x]]:null;},
  /* the two by the road turn up twice at most */folk:k=>{if(guests>1)return null;const x=pull(FOLK[k])||pull(FOLK.watch);if(x)guests++;return x;},
  /* drawn eyes: no drawing comes twice. mine 0 calm, 3 locked in, 4 startled, 5 with his lamps in it; his 1 calm, 2 startled */eye:(f,mood,at,q={})=>{const L=f?mood==='scare'?[2,1]:[1]:{calm:[0,3],locked:[3,0],hunt:[5,3,0],scare:[4]}[mood],r=L.find(x=>!drawn.has(x));if(r==null)return P_(f?['lamp','tail','roof','away']:['man','lamp','hands','rev'],at,{f,...q});drawn.add(r);return A_('eyes',at,{f,row:r,...q});},
  scene:()=>pull(K.lines)||pull([K.tag]),launch:['起跑慢了半拍','同時起跑','起跑漂亮'][race.launchQ??1],cap:{passed:pull(['換你在前面','你在前面了']),lost:'換他在前面'},speed:b=>`時速 ${Math.round(b.v*3.6*(o.show||1))}`,
  /* what every page about a bend needs: the empty road with its name, what you think, how it went */bend:b=>{const k=surfaceOf(b.g),d=b.diff;return{t:tp.peak(0,b.a,b.b)[0],wet:WET[k]||'slide',say:()=>c.me(k)||c.me('none'),talk:()=>b.q>=2?c.folk('good'):b.q?null:c.folk('bad'),bed:(q={})=>P_('bed',b.a-.4,{g:b.g,title:{gate:b.i+1,name:b.g.n},...q}),
   res:()=>b.q===0&&R?c.eye(1,'calm',b.b,{say:c.him('slip')}):d!=null&&Math.abs(d)>.12?A_('digits',b.b,{num:Math.abs(d),good:d>0,cap:d>0?'比對手快':'比對手慢'}):c.eye(0,'locked',b.b)};}};
 const sum=k=>[...k].reduce((a,x)=>a+x.charCodeAt(0),0),tell=(k,b)=>{const V=TELL[k],n=V.length,i=o.no+sum(k)+(N[k]=(N[k]??-1)+1);for(let q=0;q<n;q++){const r=V[(i+q)%n](c,b);if(r)return r;}return V[n-1](c,b);};
 const a=race.fin[0],b=race.fin[1],dt=a&&b?Math.abs(a-b):0;c.time=race.gapWin?(won?'甩開了':'看不到他的尾燈'):dt?`差 ${dt.toFixed(2)} 秒`:'衝線';c.near=Math.abs(tp.gap(tp.T-1.4))<24;
 const all=beats(tp,race),B=choose(all,tp.T,o.n||7,rnd,o.no),pages=[{kind:'cover',splash:1,p:[cover(tp,all,o.no,won)]},{kind:'start',...tell('start')}];
 for(const q of B)pages.push({kind:q.kind,beat:q,...tell(q.kind,q)});
 pages.push({kind:'finish',...tell('finish',{t:tp.T})},{kind:'end',splash:1,p:[A_('end',Math.min(tp.T+3.4,tp.last),{len:8,lens:['end','endB','endC'][o.no%3]})]});
 // sound words: none comes twice
 for(const P of pages)for(const p of[...P.p,...(P.tail?[P.tail]:[])]){if(p.sfx)p.sfx=pull(SFX[p.sfx])||pull(SFX.slide)||null;if(p.at!=null)p.at=Math.min(p.at,tp.last);}
 let lay='';for(const P of pages){const L=P.lay||['one'],M=L.filter(x=>x!==lay);P.name=P.splash?'one':M.length?M[rnd()*M.length|0]:L[0];lay=P.name;P.j=Array.from({length:7},()=>(rnd()-.5)*.07);}
 return{no:o.no,won,title:title(o,tp,B,dt,rnd),pages,tape:tp,beats:B,rival:R,line:R?pull(his(won?'lose':'win')):won?'這條路，今天是你的。':'下一趟追回來。',next:won?'換誰來？':'討回來'};}
/** the cover: the two of them at the lights, or the picture the race will be remembered by */
function cover(tp,B,no,won){const at0=-1.6,start=['cover','coverB','coverC'][no%3],w=won?0:1,S=B.filter(b=>b.kind==='slide'&&b.f===w&&b.deg>17&&b.t>3&&b.t<tp.T-2).sort((a,b)=>b.w-a.w)[0],P=B.filter(b=>b.kind==='pass'&&b.by===w).pop();
 if(no%2===0&&P&&(no%4===0||!S))return A_('cover',P.t+.15,{len:6,f:w,lens:['coverP','coverS',start]});if(no%2===0&&S)return A_('cover',S.t+.1,{len:6,f:w,lens:['coverS','coverR',start]});return A_('cover',at0,{len:6,lens:[start]});}
/** what this episode is called: after the thing that decided it. Several names fit, chance picks one */
export function title(o,tp,B,dt,rnd){const race=o.race,won=race.winner===0,st=race.stat||{},K=race.t.kit||{},L=[],add=(w,...t)=>{for(const x of t)L.push([x,w]);},of=k=>B.filter(b=>b.kind===k);
 const late=of('pass').pop(),G=of('gate').sort((a,b)=>b.w-a.w),far=Math.max(0,...of('slide').filter(b=>!b.f).map(b=>b.far));
 if(late&&late.t>tp.T*.8)add(6,...won?['最後一刻','最後一個彎']:['被抽走的那一線','終點前']);else if(late)add(2.4,...won?['抽頭','借過','看我的尾燈']:['尾燈','換他在前面']);else add(1.6,...won?['後照鏡裡的燈','一路在前','沒有回頭路']:['追不到的尾燈','差一個彎','明天再來']);
 if((st.walls||0)>7)add(5,'護欄很貴','板金師傅的早晨');if(dt&&dt<.5)add(6,won?`${dt.toFixed(2)} 秒`:`就差 ${dt.toFixed(2)} 秒`,'半個車身');if(race.gapWin)add(5,...won?['看不到車燈了']:['山路上只剩一個人']);
 for(const g of G.slice(0,3))add(g.q===0?3:g.q>=2?2.6:1.2,g.g.n);if(far>70)add(2.2,'橫著回家','車尾先走');if(o.race.o.rain)add(2,'雨刷的節奏','下雨的'+(K.n||'山路'));if(o.S&&o.S.tod==='night')add(1.2,'半夜兩點','只剩車燈');if(o.S&&o.S.tod==='dusk')add(1,'逆光');
 /* not what one of the last books was called */const F=L.filter(x=>!(o.old||[]).includes(x[0])),Z=F.length?F:L;let q=rnd()*Z.reduce((a,x)=>a+x[1],0);for(const[t,w]of Z)if((q-=w)<=0)return t;return Z[0][0];}
// ---- finding the picture for a panel ----------------------------------------------------------------------------------------------------
const need={drop:24,hunt:15,duo:13,tele:30,pair:17,above:17,deck:22,bonnet:34,doors:4.6,chase:34,nose:7.5,glass:60,door:60,beside:4.2};
/** does this lens make sense at this second? null: no; otherwise the sides it could stand on, the better one first */
export function fits(id,tp,T,t,f,car){const S=SHOTS[id];if(!S)return null;const a=tp.at(f,t),b=tp.at(1-f,t),g=Math.abs(a.s-b.s);if(S.seat){if(f)return null;if((id==='glass'||id==='door')&&!(a.s>b.s&&g<need[id]))return null;if(id==='beside'&&(g>need.beside||b.d<a.d))return null;return[1];}
 if(S.two&&g>need[id])return null;if(id==='nose'&&g<3.8)return null;if(id==='ahead'||id==='tele'){let k=0;for(let s=a.s;s<a.s+62;s+=6)k=Math.max(k,Math.abs(T.at(T.k,s)));if(k>1/75)return null;}if(id==='gone'){let k=0;for(let s=a.s-36;s<a.s;s+=6)k=Math.max(k,Math.abs(T.at(T.k,s)));if(k>1/60||a.s<50)return null;}if((id==='ahead'||id==='tele'||S.still)&&(a.s>T.L-70||a.s<12))return null;
 if(S.rail){const y=T.typeAt(a.s+5,true),z=T.typeAt(a.s+5,false),q=[];if(y==='rail'||y==='pipe')q.push(1);if(z==='rail'||z==='pipe')q.push(-1);return q.length?q:null;}
 // in a slide the lens stands where the nose points to, so that the front wheels are seen turned the other way
 const p=a.beta<-.08?1:a.beta>.08?-1:a.d>0?-1:1;return[p,-p];}
/** first lens of the panel that has not been used, stands free and (look) really shows the car. cars(t): both of them as they stood then.
 *  Works in small steps, one trial picture at a time, so that it can go on while something else is shown */
const MORE=['stand','flank','roof','crane','side','rear','dutch','hero','away','hood','top','ledge','badge','heli','low','front','skim','wing','leave','sky','ahead','gone','mirror','lamp','plate','tail','wheelF','wheelR','pipe','drop','chase','hunt','bonnet','deck','pair','above','window','man','legs','hands','rev','lever'];
export function*search(p,ctx){const{tape:tp,T,used,cars,look,say}=ctx;const no=(id,k,why)=>say&&say(p,id,k,why);
 // first what was asked for, then anything new, then something that has been used for the other car; a picture nobody has seen always comes first
 for(const pass of[0,1,2])for(const f of pass===2?[p.f||0,1-(p.f||0)]:[p.f||0])for(const id of pass?MORE:p.s){if(!SHOTS[id])continue;const key=id+(SHOTS[id].many?'@'+Math.round(p.at):f);if(used.has(key)||pass<2&&!SHOTS[id].many&&used.has('!'+id)){no(id,0,'used');continue;}const K=fits(id,tp,T,p.at,f);if(!K){no(id,0,'unfit');continue;}
  for(const k of K){if(!SHOTS[id].seat){const C=cars(p.at),s0=C[f].s,r=lens(id,{c:C[f],o:C[1-f],T,k,u:.6,s0,g:p.g,view:p.view});if(!SHOTS[id].sure&&!SHOTS[id].empty&&!room(T,r.p,s0).ok){no(id,k,'room');continue;}yield 1;if(look){const why=look(id,k,f,s0);if(why!==true){no(id,k,why);continue;}}used.add(key);used.add('!'+id);return{id,k,f,s0};}
   used.add(key);used.add('!'+id);return{id,k,f,s0:tp.at(f,p.at).s};}}
 return null;}
