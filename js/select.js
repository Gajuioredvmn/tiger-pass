// The three screens before a race work like a gearbox: 1 the road, 2 the car, 3 the rival, 4 go. R leads back to the title.
import {duels} from './places.js';import {picture} from './pack.js';import {ORDER,wxOf,setWx,wxName} from './climate.js';import {wxIcon} from './wxicon.js';import * as T from '../lib/three.module.min.js';
import {TRACKS} from './tracks.js';import {MAPS} from './maps.js';import {CARS,TUNE_DEF,buildSpec,stats,SAY} from './cars.js';import {benchSoon,bars} from './bench.js';
import {CAST} from './cast.js';import {RIVALS,TODN,MODEN} from './story.js';import {GATES,best,tally as done} from './gates.js';import {Book,seal,SIGN} from './roadbook.js';import {fmt} from './ui.js';import {Radio,shut} from './radio.js';
const H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild;};
const cl=(v,a,b)=>v<a?a:v>b?b:v,py0=h=>h*.285;
const PG=['road','car','rival'],LAB=['選路','選車','選對手','上路'];
const PLATE={tsubame:'TI-1620',kitsune:'IG-2005',okami:'ER-2634',shihu:'OH-1616',mikado:'OW-1300',rusa:'IR-2020'};
const INK={tsubame:['#5fb4ff','#0b3fd0'],kitsune:['#ffd36b','#e07a00'],okami:['#3a3d46','#08090c'],shihu:['#ffe0a0','#dc922c'],mikado:['#4654e6','#120e46'],rusa:['#dc9650','#5a2e13']};
// three ways to drive: what the car does for you
const HELP={easy:'自排・幫你轉',normal:'自排・自己轉',expert:'手排・全自己'};

/** the number plate of a road: a county road is a white square, a provincial road a blue shield */
export function shield([k,n]){
 const d=String(n).match(/^(\d+)(.*)$/),num=d[1],suf=d[2];
 if(k==='c')return`<svg viewBox="0 0 100 84" class="shd"><rect x="4" y="4" width="92" height="76" rx="11" fill="#fff" stroke="#15171d" stroke-width="5"/><text x="50" y="61" text-anchor="middle" font-family="Num" font-size="56" fill="#15171d">${num}</text></svg>`;
 const p=q=>`M${-40*q} ${-34*q}C${-20*q} ${-41*q} ${20*q} ${-41*q} ${40*q} ${-34*q}C${47*q} ${-30*q} ${46*q} ${-22*q} ${42*q} ${-15*q}L${9*q} ${36*q}C${4*q} ${43*q} ${-4*q} ${43*q} ${-9*q} ${36*q}L${-42*q} ${-15*q}C${-46*q} ${-22*q} ${-47*q} ${-30*q} ${-40*q} ${-34*q}Z`;
 return`<svg viewBox="-50 -42 100 84" class="shd"><path d="${p(1.04)}" fill="#fff"/><path d="${p(.93)}" fill="#1b4f9c"/><text x="0" y="${suf?4:9}" text-anchor="middle" font-family="Num" font-size="${num.length>1||suf?37:48}" fill="#fff">${num}${suf?`<tspan font-family="GB" font-size="22" dy="-2">${suf}</tspan>`:''}</text></svg>`;
}

/** the road as a strip in the air, turning slowly, with a car running down it */
class Ribbon{
 constructor(c){this.c=c;this.top=42;/* signs stay below the buttons for the hour */this.x=c.getContext('2d');this.a=.7;this.k=0;this.u=0;}
 /** G: the bends that have to be conquered: {s metres, q stamp} */
 set(id,ac,G=[]){
  const M=MAPS[id];this.id=id;this.ac=ac;this.k=0;this.u=0;this.M=M;if(!M)return;const[a_,b_]=M.s||[0,1];this.G=G.map(g=>({...g,i:Math.round(cl((g.s-a_)/(b_-a_),0,1)*(M.p.length-1))}));
  const P=M.p,n=P.length;let R=0,top=1;for(const q of P){R=Math.max(R,Math.hypot(q[0],q[1]));top=Math.max(top,q[2]);}
  this.P=P.map(q=>[q[0]/R,q[2]/top*.44-.22,q[1]/R]);
  // slower through the bends: a small clock for the running car
  const T_=[0];for(let i=1;i<n;i++){const a=P[Math.max(0,i-2)],b=P[i],c=P[Math.min(n-1,i+2)];const h1=Math.atan2(b[1]-a[1],b[0]-a[0]),h2=Math.atan2(c[1]-b[1],c[0]-b[0]);const t=Math.abs(Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1)));T_.push(T_[i-1]+1/(1-.72*Math.min(1,t/1.1)));}
  this.T=T_.map(t=>t/T_[n-1]);
 }
 draw(dt,w,h,dpr){
  const x=this.x,c=this.c;const W=Math.round(w*dpr),Hh=Math.round(h*dpr);if(c.width!==W||c.height!==Hh){c.width=W;c.height=Hh;}x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);if(!this.M)return;
  this.k=Math.min(1,this.k+dt*1.25);this.a+=dt*.16;if(this.k>.98)this.u=(this.u+dt/8.5)%1.08;
  const A=this.a,ca=Math.cos(A),sa=Math.sin(A),sp=Math.sin(.70),cp=Math.cos(.70),S=Math.min(w*.45,h*.55),cx=w*.5,cy=h*.485,n=this.P.length;
  const pr=(p,y=p[1])=>{const X=p[0]*ca-p[2]*sa,Z=p[0]*sa+p[2]*ca,d=Z*cp+y*sp,f=3.4/(3.4-d);return[cx+X*S*f,cy+(Z*sp-y*cp)*S*f,d,f];};
  const Q=this.P.map(p=>pr(p)),B=this.P.map(p=>pr(p,-.34));const m=Math.max(2,Math.floor(n*(1-Math.pow(1-this.k,2.2))));
  const o=[];for(let i=0;i<m-1;i++)o.push(i);o.sort((i,j)=>Q[i][2]+B[i][2]-Q[j][2]-B[j][2]);
  let ui=0;while(ui<n-2&&this.T[ui+1]<this.u)ui++;
  // the ground plan
  x.lineCap='round';x.lineJoin='round';x.strokeStyle='rgba(0,0,0,.42)';x.lineWidth=7;x.beginPath();for(let i=0;i<m;i++)x[i?'lineTo':'moveTo'](B[i][0],B[i][1]);x.stroke();
  for(const i of o){const a=Q[i],b=Q[i+1],c1=B[i],d1=B[i+1],f=a[3];
   x.globalAlpha=.20;x.fillStyle=this.ac;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.lineTo(d1[0],d1[1]);x.lineTo(c1[0],c1[1]);x.fill();
   if(i%5===0){x.globalAlpha=.55;x.strokeStyle=this.ac;x.lineWidth=.9;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(c1[0],c1[1]);x.stroke();}
   x.globalAlpha=1;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);
   x.lineCap='butt';x.strokeStyle='#fff';x.lineWidth=10*f;x.stroke();x.lineCap='round';x.strokeStyle='#17191f';x.lineWidth=7*f;x.stroke();
   if(i<=ui&&i>ui-16&&this.k>.98){x.globalAlpha=1-(ui-i)/16;x.strokeStyle=this.ac;x.lineWidth=5.2*f;x.stroke();x.globalAlpha=1;}
   else if(i%4<2){x.lineCap='butt';x.strokeStyle='#ffcf22';x.lineWidth=1.5*f;x.stroke();}}
  // the bends that have to be conquered stand up as signs, numbered from the top of the mountain; one that has been conquered carries its stamp
  const put=[],G=this.G||[];G.map((g,j)=>[g.i,j+1,g.q]).filter(q=>q[0]<m).sort((a,b)=>Q[a[0]][2]-Q[b[0]][2]).forEach(([i,j,st])=>{const q=Q[i],f=q[3],e=cl((m-i)/14,0,1),r=11*f*e*(1+.5*Math.sin(e*3.14));let y=Math.max(this.top,q[1]-22*f);for(let k=0;k<6&&y-12*f>this.top&&put.some(p=>Math.abs(p[0]-q[0])+Math.abs(p[1]-y)<25*f);k++)y-=12*f;put.push([q[0],y]);x.strokeStyle='#e9e6dd';x.lineWidth=2;x.beginPath();x.moveTo(q[0],q[1]);x.lineTo(q[0],y);x.stroke();x.save();x.translate(q[0],y-r*.4);
   if(st>1){x.rotate(-.1);x.fillStyle=st>2?'#ffc61a':'#dc2a1a';x.strokeStyle='#14161c';x.lineWidth=2.2;x.beginPath();x.roundRect?x.roundRect(-r,-r,r*2,r*2,2):x.rect(-r,-r,r*2,r*2);x.fill();x.stroke();}
   else{x.rotate(Math.PI/4);x.fillStyle='#ffc61a';x.strokeStyle='#15171d';x.lineWidth=2.4;x.beginPath();x.roundRect?x.roundRect(-r*.9,-r*.9,r*1.8,r*1.8,2.5):x.rect(-r*.9,-r*.9,r*1.8,r*1.8);x.fill();x.stroke();}
   x.restore();if(e>.6){x.fillStyle=st===2?'#fff':'#15171d';x.textAlign='center';x.textBaseline='middle';x.font=st>1?`${13.5*f}px Dela`:`${17*f}px Num`;x.fillText(st>1?SIGN[st]:j,q[0],y-r*.4+.8);}});
  // chequered flag at the bottom
  if(m>=n-1){const q=Q[n-1],f=q[3],w1=5*f;x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.moveTo(q[0],q[1]);x.lineTo(q[0],q[1]-30*f);x.stroke();for(let r=0;r<3;r++)for(let c2=0;c2<4;c2++){x.fillStyle=(r+c2)%2?'#fff':'#15171d';x.fillRect(q[0]+c2*w1,q[1]-30*f+r*w1,w1,w1);}}
  if(this.k>.98){const j=Math.min(n-1,ui+1),e=(this.u-this.T[ui])/Math.max(1e-6,this.T[j]-this.T[ui]),a=Q[ui],b=Q[j],px=a[0]+(b[0]-a[0])*cl(e,0,1),py=a[1]+(b[1]-a[1])*cl(e,0,1);x.fillStyle='#fff';x.strokeStyle=this.ac;x.lineWidth=3;x.beginPath();x.arc(px,py,5.6*a[3],0,6.3);x.fill();x.stroke();}
 }
}

/** the shift gate: the knob travels through the slots when a screen changes */
class Gate{
 constructor(el,pick){const P=this.P=[[30,17],[30,57],[70,17],[70,57],[110,57]];
  el.innerHTML=`<svg viewBox="0 0 140 74" aria-hidden="true"><defs><linearGradient id="gA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f3f4"/><stop offset=".5" stop-color="#9aa1a7"/><stop offset="1" stop-color="#5d656c"/></linearGradient><radialGradient id="gK" cx=".36" cy=".30" r=".9"><stop offset="0" stop-color="#ff9a7a"/><stop offset=".35" stop-color="#ee3d17"/><stop offset="1" stop-color="#6d1203"/></radialGradient></defs>
   <path d="M12 2H128L138 12V62L128 72H12L2 62V12Z" fill="url(#gA)" stroke="#15171d" stroke-width="3"/><g fill="#5a6168"><circle cx="11" cy="11" r="2.6"/><circle cx="129" cy="11" r="2.6"/><circle cx="11" cy="63" r="2.6"/><circle cx="129" cy="63" r="2.6"/></g>
   <path d="M30 17V57M70 17V57M110 17V57M30 37H110" fill="none" stroke="#0c0d11" stroke-width="11" stroke-linecap="round"/><g font-family="Num" font-size="15" fill="#15171d" text-anchor="middle"><text x="50" y="22">1</text><text x="50" y="64">2</text><text x="90" y="22">3</text><text x="90" y="64">4</text><text x="125" y="64">R</text></g>
   <g class="kn"><ellipse cx="2" cy="4" rx="13" ry="12" fill="#0006"/><circle r="12.5" fill="url(#gK)" stroke="#2a0702" stroke-width="1.5"/><ellipse cx="-4" cy="-5.5" rx="4" ry="2.6" fill="#fff9" transform="rotate(-32)"/></g></svg>`+['選路','選車','選對手','上路','回標題'].map((t,i)=>`<button aria-label="${t}" style="left:${[14,14,43,43,71][i]}%;top:${[0,50,0,50,50][i]}%"></button>`).join('');
  this.k=el.querySelector('.kn');this.at=0;this.put(P[0]);el.querySelectorAll('button').forEach((b,i)=>b.addEventListener('click',()=>pick(i)));}
 put(p){this.k.setAttribute('transform',`translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);}
 to(i){const A=this.P[this.at],B=this.P[i],W=A[0]===B[0]?[A,B]:[A,[A[0],37],[B[0],37],B];this.at=i;const L=[0];for(let j=1;j<W.length;j++)L.push(L[j-1]+Math.hypot(W[j][0]-W[j-1][0],W[j][1]-W[j-1][1]));const D=L[L.length-1]||1,t0=performance.now(),run=++this.r||(this.r=1);
  const f=t=>{if(run!==this.r)return;let e=cl((t-t0)/250,0,1);const s=(e<.5?2*e*e:1-2*(1-e)*(1-e))*D;let j=1;while(j<W.length-1&&L[j]<s)j++;const q=cl((s-L[j-1])/Math.max(1,L[j]-L[j-1]),0,1);this.put([W[j-1][0]+(W[j][0]-W[j-1][0])*q,W[j-1][1]+(W[j][1]-W[j-1][1])*q]);if(e<1)requestAnimationFrame(f);};requestAnimationFrame(f);}
}

const SUN={day:'<circle cx="20" cy="20" r="7.5"/><path d="M20 4v6M20 30v6M4 20h6M30 20h6M8.7 8.7l4.2 4.2M27.1 27.1l4.2 4.2M31.3 8.7l-4.2 4.2M12.9 27.1l-4.2 4.2"/>',eve:'<path d="M3 24h34M8 31h24M13 24a7.5 7.5 0 0 1 14 0"/><circle cx="30" cy="10" r="1.6"/><path d="M10 6v5M7.5 8.5h5"/>',dusk:'<path d="M10.5 26a9.5 9.5 0 0 1 19 0"/><path d="M3 26h34M8 33h24M20 6v6M6.5 12.5l4 4M33.5 12.5l-4 4"/>',night:'<path d="M27 25.5A12 12 0 0 1 15.6 9.4 12.4 12.4 0 1 0 31 24.6a12 12 0 0 1-4 .9z"/><path d="M28 8v6M25 11h6"/>',fog:'<path d="M11 17a7 7 0 0 1 13-4 6 6 0 0 1 8 5M4 22h24M32 22h4M8 28h28M4 34h8M16 34h18"/>',snow:'<path d="M20 4v32M6 12l28 16M34 12L6 28M20 10l-4-4M20 10l4-4M20 30l-4 4M20 30l4 4"/>'};
const EYE={cockpit:'<path d="M8 32c0-9 5-14 12-14s12 5 12 14"/><circle cx="20" cy="25" r="7"/><path d="M20 25v7M13.4 23h13.2"/>',chase:'<path d="M9 28v-8l4-8h14l4 8v8zM9 28v4M31 28v4M12 20h16"/>',far:'<path d="M14 25v-5l2.5-5h7l2.5 5v5zM14 25v3M26 25v3"/><path d="M5 12V6h6M29 6h6v6M35 28v6h-6M11 34H5v-6"/>',hood:'<path d="M4 30c4-7 9-10 16-10s12 3 16 10"/><path d="M12 22l3 8M28 22l-3 8M8 12h24"/>'};
const SEAT_='<path d="M13 5h8l3 17h-9zM15 22l-3 7h18v-5l-6-2M16 29v5M27 29v5M9 34h22"/>';
const TYRE='<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="20" cy="20" r="5.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4"><path d="M20 9v22M9 20h22M12.2 12.2l15.6 15.6M27.8 12.2L12.2 27.8"/></g></svg>';
/** a win is counted the way every shopkeeper here counts: 正 */
const tally=(n,ta)=>{if(!n)return`<em>還沒贏過${ta}</em>`;let s='';const L=['M6 6H34','M20 6V34','M20 19H33','M10 18V34','M3 34H37'];for(let g=0;g<Math.min(4,Math.ceil(n/5));g++)s+=`<svg viewBox="0 0 40 40">${L.slice(0,Math.min(5,n-g*5)).map((d,i)=>`<path d="${d}" style="--i:${g*5+i}"/>`).join('')}</svg>`;return s+(n>20?`<b>${n}</b>`:'');};

const PAL=RIVALS.length;// the last panel is not a rival but a friend

export class Select{
 constructor(root,g,ui,cb,opt){this.g=g;this.ui=ui;this.cb=cb;this.o=opt;this.p='road';this.on=false;
  const e=this.e=H(`<div class="scr" id="sel" data-p="road"><div class="bg"><i></i><i></i></div>
   <section class="pg road"><canvas class="rib"></canvas><div class="slab"><div class="nm"><span></span><h2></h2></div><p class="tag"></p><div class="nums"></div><p class="best"></p><button class="bends" aria-label="關卡彎路書"><span><b></b>關卡彎</span><div class="ms"></div></button></div><div class="hours" role="group" aria-label="時段"></div><div class="strip"></div></section>
   <section class="pg car"><div class="shade"></div><div class="cinfo"><b class="lat"></b><p class="cls"></p><div class="nums"></div><div class="bars"></div><p class="blurb"></p></div><button class="tune"><svg viewBox="0 0 40 40"><path d="M33 8a9 9 0 0 1-12 11L10 32a4 4 0 0 1-6-6l13-11A9 9 0 0 1 28 3l-5 6 2 6 6 1z"/></svg>改車</button><div class="cams" role="group" aria-label="視角"></div><div class="mode" role="group" aria-label="開法"></div><button class="peek"></button><p class="look">手指滑動，轉頭看</p><div class="shelf" role="group" aria-label="六台車"></div></section>
   <section class="pg rival"><div class="rays"></div><div class="face"><div class="p"><i></i><i></i></div><div class="me"></div><div class="nm"><b></b><small></small></div><u></u></div><div class="strips" role="group" aria-label="七位對手"></div><aside><p class="q"></p><div class="lv"></div><p class="who"></p><p class="how"></p><div class="ty"></div></aside><div class="sum"></div><button class="walk" aria-label="步行上車" title="步行上車 (B)"><svg viewBox="0 0 24 24"><circle cx="14" cy="4" r="2.5"/><path d="m7 11 2-3 4-1 3 5 3 1m-6-6-2 7-5 7m5-7 4 2 2 5"/></svg><span>步行上車</span></button></section>
   <header><button class="bk" aria-label="返回"></button><div class="gate"></div><div class="st"><b>1</b><span>選路</span></div></header><button class="chan"><i></i><span></span></button>
   <button class="go"><i></i><b>2</b><span>選車</span></button><div class="wipe"><i></i><i></i><i></i></div></div>`);
  root.append(e);ui.s.sel=e;const $=q=>e.querySelector(q);this.$=$;
  this.rb=new Ribbon($('.rib'));this.gate=new Gate($('.gate'),i=>this.shift(i));$('.bk').addEventListener('click',()=>this.shift(PG.indexOf(this.p)-1));$('.go').addEventListener('click',()=>this.shift(PG.indexOf(this.p)+1));
  $('.walk').addEventListener('click',()=>this.shift(3,true));
  this.radio=new Radio($('.rival'),{call:(h,c)=>cb.call(h,c),hang:()=>cb.hang(),share:()=>cb.share(),duel:()=>g.duel||null},opt);this.pal=false;$('.chan').addEventListener('click',()=>this.shift(2));
  $('.peek').addEventListener('click',()=>this.peek(!this.ins));
  this.book=new Book($('.road'),{S:()=>g.S,play:(k,o)=>opt.play(k,o),drill:i=>this.drill(i),duel:()=>g.duel});$('.bends').addEventListener('click',()=>this.book.open(this.pick));
  $('.tune').addEventListener('click',()=>{this.leave();this.cb.sfx('door');ui.from='duel';this.cb.garage();});
  // a sideways stroke: next road, or walk round the car
  let d=null;const X=v=>this.o.rot()?v.clientY:v.clientX,Y=v=>this.o.rot()?-v.clientX:v.clientY;
  e.addEventListener('pointerdown',v=>{if(v.target.closest('button'))return;d={x:X(v),l:X(v),y:Y(v)};});e.addEventListener('pointermove',v=>{if(!d)return;const x=X(v);if(this.p==='car'){g.held=1;if(this.ins){const L=g.gaze;if(L){L.ty-=(x-d.l)*.0042;L.tp+=(Y(v)-d.y)*.0032;}d.y=Y(v);}else g.spin=(g.spin||0)-(x-d.l)*.0085;}d.l=x;});
  const up=v=>{if(!d)return;const m=d.l-d.x;d=null;g.held=0;if(this.p==='road'&&!this.book.on&&Math.abs(m)>42)this.next(m<0?1:-1);};e.addEventListener('pointerup',up);e.addEventListener('pointercancel',up);
  addEventListener('keydown',v=>{if(!this.on||this.busy)return;const k=v.code;if(this.book.on){if(k==='Escape'||k==='Backspace')this.book.shut();else if(k==='ArrowDown'||k==='ArrowRight')this.book.pick((this.book.i+1)%GATES[this.pick].length);else if(k==='ArrowUp'||k==='ArrowLeft')this.book.pick((this.book.i+GATES[this.pick].length-1)%GATES[this.pick].length);else if(k==='Enter'||k==='Space')this.drill(this.book.i);else return;v.preventDefault();return;}if(k==='ArrowRight'||k==='KeyD')this.next(1);else if(k==='ArrowLeft'||k==='KeyA')this.next(-1);else if(k==='ArrowDown'||k==='KeyS')this.next(1,1);else if(k==='ArrowUp'||k==='KeyW')this.next(-1,1);else if(k==='KeyB'&&this.p==='rival'&&!this.pal)this.shift(3,true);else if(k==='Enter'||k==='Space')this.shift(PG.indexOf(this.p)+1);else if(k==='Escape'||k==='Backspace')this.shift(PG.indexOf(this.p)-1);else return;v.preventDefault();});
 }
 get S(){return this.g.S;}
 /** the 3D picture is hidden behind these two pages: nothing to draw */
 get cover(){return this.on&&this.p!=='car';}
 hours(k=this.pick){return TRACKS[k].hours||['day','dusk','night'];}
 hour(h,k=this.pick){const t=TRACKS[k];return t.todn&&t.todn[h]||TODN[h];}
 // ---- coming and going ----
 open(p='road'){this.on=true;if(this.g.duel)this.pal=true;this.busy=0;/* 台北只有自由開，對決從上次那條山路選起 */if(duels(TRACKS,!!this.g.duel).includes(this.S.track))this.last=this.S.track;this.pick=this.last||'beiyi';this.p=p;this.e.dataset.p=p;this.gate.at=PG.indexOf(p);this.gate.put(this.gate.P[this.gate.at]);this.ui.show('sel');this.fill();this.loop();}
 leave(){this.on=false;const g=this.g;g.sel=null;g.fadeK=1;const U=g.v.post.U;if(U.ttl)U.ttl.value.y=0;g.v.cars[1]&&(g.v.cars[1].g.visible=true);}
 /** gear 0..2 are the pages, 3 is the road, -1 or 4 (R) the way back */
 async shift(i,walk=false){if(this.busy)return;const at=PG.indexOf(this.p),D=this.g.duel;if(i===at)return;if(i<0||i===4){this.gate.to(4);this.o.gear(-1);this.busy=1;setTimeout(()=>{this.leave();this.cb.home();},210);return;}
  if(i===3&&this.pal){if(at===2){this.set_();return;}i=2;}/* against a friend one says "ready" on the last page, and the race starts when both have */
  if(i===0&&D&&!D.host){this.hint('路線由開頻道的人選');return;}
  this.busy=1;this.gate.to(i);this.o.gear(i>at?1:-1);
  if(at===0&&!await this.commit()){this.busy=0;this.gate.to(0);return;}
  if(i===3){this.wipe(1);setTimeout(()=>{this.leave();this.cb.start(walk);},260);return;}
  this.wipe(i>at?1:-1);setTimeout(()=>{this.p=PG[i];this.e.dataset.p=this.p;this.fill();this.busy=0;},190);}
 /** the road is fetched when you leave the first page */
 async commit(){const S=this.S;if(TRACKS[this.pick].soon){this.nope();return false;}if(this.pick!==S.track){const ok=await this.cb.road(this.pick);if(!ok)return false;}else if(this.g.v.todN!==S.tod||!!this.g.race.o.rain!==!!S.rain||(this.g.race.o.wx||{}).mode!==wxOf(S))this.cb.change('tod');this.cb.save();this.cb.laid&&this.cb.laid();return true;}
 /** take one bend out of the road and drive it until it sits */
 async drill(i){if(this.busy||this.g.duel)return;this.busy=1;const ok=await this.commit();this.busy=0;if(!ok)return;this.book.shut();this.wipe(1);setTimeout(()=>{this.leave();this.cb.drill(i);},240);}
 /** a word at the foot of the page */
 hint(t){let e=this.hn;if(!e){e=this.hn=H('<p class="hint"></p>');this.e.append(e);}e.textContent=t;e.classList.remove('on');void e.offsetWidth;e.classList.add('on');this.o.play('thud',{v:.2,r:1.4});}
 /** against a friend the last gear is: I am ready */
 set_(){const D=this.g.duel;if(!D||!D.both){this.hint(shut()?'雙人對戰要用 GitHub 版':D?'等朋友進來再出發':'先開頻道，或輸入朋友的頻道');return;}this.o.play('detent',{v:.55});this.cb.yes(!D.me.ready);this.air();}
 /** something changed on the line: redraw what shows it */
 air(){const D=this.g.duel,c=this.$('.chan');c.classList.toggle('on',!!D&&this.p!=='rival');if(D){c.classList.toggle('live',D.both);c.querySelector('span').textContent='頻道 '+(D.code||'----');}
  if(!this.on||this.p!=='rival')return;if(D&&!this.pal){this.setRival(PAL);return;}if(this.pal){this.radio.draw();this.goTxt();this.total();}}
 goTxt(){this.$('.walk').hidden=this.pal;const D=this.g.duel,e=this.e,go=this.$('.go');const r=!!(D&&D.both&&D.me.ready);this.$('.go span').textContent=!this.pal?'上路':r?'等朋友':'準備好了';e.classList.toggle('last',this.p==='rival');e.classList.toggle('idle',this.p==='rival'&&this.pal&&!(D&&D.both));e.classList.toggle('held',this.p==='rival'&&this.pal&&r);}
 nope(){const b=this.$('.strip .on');b&&(b.classList.remove('no'),void b.offsetWidth,b.classList.add('no'));this.o.play('thud',{v:.22,r:1.4});}
 wipe(d){const w=this.$('.wipe');w.classList.remove('r','l');void w.offsetWidth;w.classList.add(d>0?'r':'l');this.o.swish();}
 next(d,alt){const S=this.S,W=(a,v)=>a[(a.indexOf(v)+d+a.length)%a.length];if(this.p==='road'){if(alt)this.setHour(W(this.hours(),S.tod));else this.setRoad(W(duels(TRACKS,!!this.g.duel),this.pick));}else if(this.p==='car'){if(alt)this.setMode(W(['easy','normal','expert'],S.mode));else this.setCar(W(Object.keys(CARS),S.car),d);}else this.setRival(((this.pal?PAL:S.level)+d+PAL+1)%(PAL+1));}
 fill(){const i=PG.indexOf(this.p),e=this.e;this.$('.st b').textContent=i+1;this.$('.st span').textContent=LAB[i];this.$('.go b').textContent=i+2;this.$('.go span').textContent=LAB[i+1];e.classList.toggle('last',i===2);if(i)e.classList.remove('wip');this.ins=false;e.classList.remove('in');this.g.sel=this.p==='car'?'car':null;if(this.g.v.post.U.ttl&&this.p!=='car')this.g.v.post.U.ttl.value.y=0;if(i!==2&&this.g.duel&&this.g.duel.me.ready)this.cb.yes(false);this['f_'+this.p]();this.air();}
 loop(){if(this.lp)return;this.lp=1;let l=0,n=0;const f=t=>{if(!this.on){this.lp=0;return;}requestAnimationFrame(f);if(this.p!=='road'||document.hidden)return;if((n^=1)&&this.o.coarse)return;const dt=cl((t-l)/1000,0,.06);l=t;const c=this.$('.rib');const u=this.ui.u;this.rb.draw(dt,38*10*u,28*10*u,Math.min(2,devicePixelRatio||1));};requestAnimationFrame(f);}
 // ---- 1 the road ----
 f_road(){const S=this.S,s=this.$('.strip');s.innerHTML='';duels(TRACKS,!!this.g.duel).forEach(k=>{const t=TRACKS[k];const b=H(`<button data-k="${k}" class="${t.soon?'soon':''}" style="--ac:${t.ac}"><i style="background-image:url(data/sel/${k}_t.webp)"></i>${shield(t.sh)}<span>${t.n}</span>${t.soon?'<em>施工中</em>':''}</button>`);b.addEventListener('click',()=>this.setRoad(k));s.append(b);});this.bgk=null;this.setRoad(this.pick,1);}
 setRoad(k,first){if(!first&&k===this.pick)return;const S=this.S,t=TRACKS[k],e=this.e;this.pick=k;if(!first){this.o.swish();this.o.play('tok',{v:.2,r:.8});}
  if(!this.hours(k).includes(S.tod))S.tod='day';e.style.setProperty('--ac',t.ac);this.$('.strip').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));const on=this.$('.strip .on');
  this.$('.slab .nm span').innerHTML=shield(t.sh);this.$('.slab h2').textContent=t.n;this.$('.slab .tag').textContent=t.tag;
  e.classList.toggle('wip',!!t.soon);this.$('.slab .nums').innerHTML=t.soon?'':[[t.km.toFixed(1),'公里'],t.laps?[t.laps,'圈']:[t.drop,'公尺落差'],[t.turns,'個大彎']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');
  const bk=k==='tiger'?S.mode:k+'.'+S.mode,r=S.best[bk];this.$('.slab .best').innerHTML=t.soon?'前方施工，鋪好就開放':r?`最佳紀錄 <b>${fmt(r)}</b>`:'還沒有紀錄，第一趟由你來跑';
  {const G=GATES[k],[n,N]=done(S,k),b=this.$('.bends');b.querySelector('b').innerHTML=`${n}<small>／${N}</small>`;const m=b.querySelector('.ms');m.className='ms'+(N>6?' many':'');m.innerHTML=G.map((_,j)=>seal((best(S,k,j)||{}).q||0,j+1)).join('');}
  const sl=this.$('.slab');sl.classList.remove('in');void sl.offsetWidth;sl.classList.add('in');this.rb.set(k,t.ac,GATES[k].map((g,j)=>({s:(g.a+g.b)/2,q:(best(S,k,j)||{}).q||0})));this.f_hours();this.photo();}
 f_hours(){const S=this.S,h=this.$('.hours');h.innerHTML='';this.hours().forEach(k=>{const b=H(`<button class="${k===S.tod?'on':''}"><svg viewBox="0 0 40 40">${SUN[k]||SUN.day}</svg><span>${this.hour(k)[0]}</span></button>`);b.addEventListener('click',()=>this.setHour(k));h.append(b);});
  /* 天氣只有一個鈕，按一下換一種 */const wx=wxOf(S),rain=H(`<button class="wx ${wx} ${wx==='dry'?'':'on'}" aria-label="天氣：${wxName(wx,S.tod==='snow')}">${wxIcon(wx)}<span>${wxName(wx,S.tod==='snow')}</span></button>`);
  rain.addEventListener('click',()=>{setWx(S,ORDER[(ORDER.indexOf(wx)+1)%ORDER.length]);this.o.play('tok',{v:.17,r:.9});this.f_hours();this.photo();this.cb.save();});
  h.append(rain);
 }
 setHour(k){if(k===this.S.tod)return;this.S.tod=k;this.o.play('tok',{v:.17,r:1.15});this.f_hours();this.photo();}
 photo(){const u=`data/sel/${this.pick}_${TRACKS[this.pick].soon?'t':this.S.tod+(this.S.rain?'_r':'')}.webp`;if(u===this.bgk)return;this.bgk=u;const L=this.$('.bg').children,a=L[this.bi=this.bi?0:1],b=L[this.bi?0:1];let src=u;const im=new Image();const put=()=>{if(this.bgk!==u)return;a.style.backgroundImage=`url(${src})`;a.className='on';b.className='';};im.onload=put;im.onerror=put;picture(u).then(q=>{src=q;im.src=q},()=>{im.src=u});}
 // ---- 2 the car ----
 // the cars stand on a shelf like die-cast models; the one you take gets its number plate
 f_car(){const S=this.S,pl=this.$('.shelf');pl.innerHTML='';Object.values(CARS).forEach((c,i)=>{const n=c.name.split(' ')[0],b=H(`<button data-k="${c.id}" aria-label="${n}" style="--i:${i}"><i style="background-image:url(data/sel/car_${c.id}.webp)"></i><span>${n}<b>${PLATE[c.id]}</b></span></button>`);b.addEventListener('click',()=>this.setCar(c.id));pl.append(b);});
  const sg=this.$('.mode');sg.innerHTML='';['easy','normal','expert'].forEach(m=>{const b=H(`<button data-k="${m}"><b>${MODEN[m][0]}</b><small>${HELP[m]}</small></button>`);b.addEventListener('click',()=>this.setMode(m));sg.append(b);});
  const cm=this.$('.cams');cm.innerHTML='';[['cockpit','第一人稱'],['chase','車後'],['far','遠一點'],['hood','引擎蓋']].forEach(([k,n])=>{const b=H(`<button data-k="${k}"><svg viewBox="0 0 40 40">${EYE[k]}</svg><span>${n}</span></button>`);b.addEventListener('click',()=>{S.cam=k;this.o.play('tok',{v:.17,r:1.2});this.marks();this.cb.save();});cm.append(b);});
  this.g.spin=.9;this.pk();this.card();this.name(1);this.setMode(S.mode,1);this.marks();if(this.g.state!=='title')this.g.title();}
 marks(){const S=this.S;for(const[q,v]of[['.shelf',S.car],['.mode',S.mode],['.cams',S.cam]])this.$(q).querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===v));}
 setMode(m,quiet){const S=this.S;if(!quiet&&m===S.mode)return;if(!quiet){S.mode=m;S.asst=null;S.auto=null;this.o.play('detent',{v:.5});this.cb.save();}this.marks();}
 setCar(id,d=1){const S=this.S;if(id===S.car)return;S.car=id;this.o.play('door',{v:.24});this.g.spin=(d<0?-1:1)*1.5;this.g.dolly=2.2;if(this.ins)this.blink();this.cb.change('car');this.card();this.name();this.marks();}
 /** get in, or back out: the shelf stays, so one seat after the other can be tried */
 peek(v){const g=this.g;this.ins=v;this.e.classList.toggle('in',v);this.o.play('door',{v:.26,r:v?1:1.08});if(v)g.gaze=null;this.blink();g.sel=v?'in':'car';this.pk();this.name(1);}
 pk(){const b=this.$('.peek');b.innerHTML=`<svg viewBox="0 0 40 40">${this.ins?EYE.chase:SEAT_}</svg><span>${this.ins?'看外面':'看車內'}</span>`;}
 /** the eyes are shut while the next cabin is carried in */
 blink(){const g=this.g,run=this.bk=(this.bk||0)+1;g.fadeK=0;const see=()=>{if(run!==this.bk)return;const f=this.ins&&g.v.fit();if(f){f.then(()=>setTimeout(see,0));return;}g.v.cut=true;g.post.fade=0;g.fadeK=1;};setTimeout(see,60);}
 card(){const S=this.S,c=CARS[S.car],t={...TUNE_DEF,...(S.tune[S.car]||{})},s=stats(buildSpec(S.car,t));this.$('.cinfo .lat').textContent=c.name.split(' ').slice(1).join(' ');this.$('.cinfo .cls').textContent=c.cls;this.$('.cinfo .blurb').textContent=SAY[S.car];
  this.$('.cinfo .nums').innerHTML=[[s.ps,'匹'],[s.kg,'公斤'],[s.pw.toFixed(1),'公斤／匹']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');
  // read off the test bench, tuned as it stands
  this.off&&this.off();this.off=benchSoon(S.car,t,o=>{const F=bars(o);this.$('.bars').innerHTML=['加速','過彎','煞車','甩尾'].map((n,i)=>`<div><span>${n}</span>${Array.from({length:10},(_,k)=>`<i class="${k<Math.round(F[i])?(k>7?'r':k>5?'y':'g'):''}" style="--i:${k+i*2}"></i>`).join('')}</div>`).join('');});}
 /** the car's name stands behind the car, as on the cover of a magazine */
 name(quiet){const S=this.S,g=this.g,U=g.v.post.U;if(!U.ttl)return;if(this.ins){U.ttl.value.y=0;return;}const n=CARS[S.car].name.split(' ')[0],w=2048,h=Math.round(cl(w*this.e.clientHeight/Math.max(1,this.e.clientWidth),700,1700));if(!this.nc||this.nc.height!==h){this.nt&&this.nt.dispose();this.nc=document.createElement('canvas');this.nc.width=w;this.nc.height=h;this.nt=new T.CanvasTexture(this.nc);this.nt.generateMipmaps=false;this.nt.minFilter=T.LinearFilter;}
  const x=this.nc.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);const[a,b]=INK[S.car];
  // between the heading and the tiles on the right, however much the notch takes
  const em=this.e.clientWidth,hd=this.$('header'),st=this.$('.st'),md=this.$('.mode'),L=(hd.offsetLeft+st.offsetLeft+st.offsetWidth)/em*w+70,Rr=(md.offsetLeft||em*.83)/em*w-34,fs=Math.min(486,(Rr-L-60)/2.02),cx=(L+Rr)/2/w,k0=fs/486;
  const top_=h*.285-(486-fs)*.28;x.font=`400 ${fs}px Dela,GB`;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.transform(1,0,-.14,1,w*cx,top_);
  x.lineWidth=60*k0;x.strokeStyle='#0b0c10';x.strokeText(n,0,0);x.lineWidth=34*k0;x.strokeStyle='#fffdf4';x.strokeText(n,0,0);
  const c2=document.createElement('canvas');c2.width=w;c2.height=h;const y=c2.getContext('2d');y.font=x.font;y.textAlign='center';y.textBaseline='middle';y.setTransform(1,0,-.14,1,w*cx,top_);y.fillStyle='#000';y.fillText(n,0,0);y.globalCompositeOperation='source-in';y.setTransform(1,0,0,1,0,0);const G=y.createLinearGradient(0,top_-fs*.5,0,top_+fs*.5);G.addColorStop(0,a);G.addColorStop(1,b);y.fillStyle=G;y.fillRect(0,0,w,h);y.globalCompositeOperation='source-atop';y.setTransform(k0,0,0,k0,w*cx-w*.569*k0,top_-h*.285*k0);let r=7;const R=()=>(r=r*16807%2147483647)/2147483647;
  if(S.car==='kitsune')for(let i=0;i<105;i++){const px=w*.3+R()*w*.6,py=h*.285+(R()-.5)*560,q=13+R()*27;y.fillStyle='#cf7a12';y.beginPath();y.ellipse(px,py,q*.8,q*.62,R()*3,0,6.3);y.fill();y.strokeStyle='#6b3206';y.lineWidth=q*.26;for(let k=0;k<4;k++){const s=k*1.57+R()*.6;y.beginPath();y.ellipse(px,py,q,q*.8,0,s,s+1.05);y.stroke();}}
  else if(S.car==='okami'){const o=h*.285,q=(a,b)=>[w*a,o+b*948];y.fillStyle='#fffdf4';y.beginPath();y.moveTo(...q(.335,-.245));y.quadraticCurveTo(...q(.50,.175),...q(.59,.155));y.quadraticCurveTo(...q(.70,.165),...q(.85,-.245));y.lineTo(...q(.89,-.245));y.quadraticCurveTo(...q(.72,.30),...q(.59,.285));y.quadraticCurveTo(...q(.47,.315),...q(.29,-.245));y.fill();}
  else if(S.car==='shihu')for(let i=0;i<13;i++)for(let j=0;j<7;j++){const px=w*(.31+i*.039+(j%2)*.0195)+(R()-.5)*34,py=h*.285-255+j*84+(R()-.5)*34,q=15+R()*17;y.fillStyle='#35200f';y.beginPath();y.ellipse(px,py,q*.72,q*1.08,(R()-.5)*1.2,0,6.3);y.fill();if(R()<.5){y.beginPath();y.arc(px+q*1.7,py+(R()-.5)*30,4+R()*5,0,6.3);y.fill();}}
  else if(S.car==='mikado'){y.lineJoin='round';for(let i=-1;i<12;i++){const px=w*(.31+i*.046),a=47;for(let j=-1;j<8;j++){const py=h*.285-290+j*92+(i%2)*46;y.strokeStyle='#8f9cff';y.lineWidth=11;y.beginPath();y.moveTo(px-a+4,py+20);y.quadraticCurveTo(px-a*.4,py+4,px,py-10);y.quadraticCurveTo(px+a*.4,py+4,px+a-4,py+20);y.stroke();}y.strokeStyle='#0b0833';y.lineWidth=5;y.beginPath();y.moveTo(px+a,py0(h)-300);y.lineTo(px+a,py0(h)+300);y.stroke();}}
  else if(S.car==='rusa'){y.lineCap='round';y.strokeStyle='#f3c78c';const o=h*.285;for(const cx of[.435,.675])for(const s of[-1,1]){const L=(q,W)=>{y.lineWidth=W;y.beginPath();y.moveTo(w*cx+s*q[0],o+q[1]);y.bezierCurveTo(w*cx+s*q[2],o+q[3],w*cx+s*q[4],o+q[5],w*cx+s*q[6],o+q[7]);y.stroke();};L([20,250,60,120,235,90,190,-215],30);L([62,140,120,70,70,-10,72,-105],21);L([176,20,226,-20,250,-60,262,-140],20);}}
  else for(let i=0;i<10;i++){y.save();y.translate(w*(.30+i*.072),h*.285+355);y.rotate(-.34);y.fillStyle='#0a1c5c';y.beginPath();y.ellipse(0,-161,20,180,0,0,6.3);y.fill();y.fillStyle='#fffdf4';y.beginPath();y.ellipse(0,-299,18,34,0,0,6.3);y.fill();y.restore();}
  x.setTransform(1,0,0,1,0,0);y.setTransform(1,0,0,1,0,0);x.drawImage(c2,0,0);this.nt.needsUpdate=true;U.tN.value=this.nt;U.ttl.value.set(6.1,1,0,0);g.nameT=quiet?.5:0;}
 // ---- 3 the rival ----
 f_rival(){const s=this.$('.strips'),S=this.S,F=[...RIVALS.map(r=>r.car),'friend'];s.innerHTML='';
  F.forEach((c,i)=>{const r=RIVALS[i],b=H(`<button data-k="${i}"${r?'':' class="fr"'}><i style="background-position:${i/(F.length-1)*100}% 0"></i>${r?`<b>${i+1}</b>`:''}<span>${r?r.n.slice(-2):'朋友'}</span>${r&&S.wins[i]?'<em>勝</em>':''}</button>`);b.addEventListener('click',()=>this.setRival(i));s.append(b);});
  /* the other faces come in while you read the first one */setTimeout(()=>F.forEach(c=>{new Image().src=`data/sel/face_${c}.webp`;if(c!=='friend'){new Image().src=`data/sel/ink_${c}.webp`;new Image().src=`tex/cast/${RIVALS.find(r=>r.car===c).id}.webp`;}}),350);
  this.setRival(this.pal?PAL:S.level,1);}
 /** the big panel: a new face is torn across the old one, and the car rolls into the picture */
 face(i,first){const F=this.$('.face'),R=RIVALS[i],c=R?R.car:'friend',[a,b]=F.querySelectorAll('.p i'),u=F.querySelector('u'),url=`url(data/sel/face_${c}.webp)`;F.classList.toggle('rev',this.fi!=null&&i<this.fi);if(!first&&this.fi!==i)a.style.backgroundImage=b.style.backgroundImage;this.fi=i;b.style.backgroundImage=url;if(first)a.style.backgroundImage=url;
  F.querySelector('.nm b').innerHTML=R?`<em>${R.job}</em>${R.n}`:'跟朋友';const me=F.querySelector('.me');me.style.backgroundImage=R?`url(tex/cast/${R.id}.webp)`:'none';me.style.setProperty('--w',R?(CAST[R.id].w/CAST[R.id].h).toFixed(3):1);/* four of them were drawn up to the edge of the paper: there the slanted border cuts the sleeve */me.classList.toggle('cut',!!R&&CAST[R.id].f>0);F.querySelector('.nm small').textContent=R?CARS[c].name.split(' ')[0]+'　'+CARS[c].cls.split('・')[0]:'兩支手機　連線對戰';u.style.backgroundImage=R?`url(data/sel/ink_${c}.webp)`:'none';F.classList.remove('in');void F.offsetWidth;F.classList.add('in');}
 setRival(i,first){const S=this.S,was=this.pal,D=this.g.duel,A=this.$('.strips').children;
  if(i!==PAL&&D){this.hint('先離開頻道，才能換對手');return;}
  this.pal=i===PAL;this.e.classList.toggle('pal',this.pal);const go=!first&&(this.pal?!was:was||i!==S.level);if(!first&&!go&&!this.pal)return;
  if(go){this.o.play('thud',{v:.24,r:1.2});this.o.swish();}for(let k=0;k<A.length;k++)A[k].classList.toggle('on',k===i);if(first||go)this.face(i,first);
  if(this.pal){this.radio.draw();this.goTxt();this.total();return;}
  const R=RIVALS[i],ta=R.ta||'他',a=this.$('aside'),q=k=>a.querySelector(k);S.level=i;S.rival=R.car;if(go)this.cb.save();
  a.classList.remove('in');void a.offsetWidth;a.classList.add('in');q('.q').textContent=R.start;q('.who').textContent=R.who;q('.how').textContent=R.how;q('.lv').innerHTML='<span>難纏</span>'+RIVALS.map((_,k)=>`<i class="${k<=i?'on':''}" style="--n:${k}">${TYRE}</i>`).join('');q('.ty').innerHTML=`<span>你贏過${ta}</span>`+tally(S.wins[i],ta);
  this.goTxt();this.total();}
 total(){const S=this.S;
  const t=TRACKS[S.track];this.$('.sum').innerHTML=`${shield(t.sh)}<div><b>${t.n}</b>${this.hour(S.tod,S.track)[0]}${wxOf(S)==='dry'?'':'・'+wxName(wxOf(S),S.tod==='snow')}・${CARS[S.car].name.split(' ')[0]}・${MODEN[S.mode][0]}</div>`;}
}
