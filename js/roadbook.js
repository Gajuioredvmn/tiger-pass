// 路書：每條路的關卡彎。選路頁上的印章、翻開來的筆記本、開車時左邊那塊小牌子，都在這裡。彎的資料和秒數在 gates.js。
import {TRACKS} from './tracks.js';import {MAPS} from './maps.js';import {GATES,best,tally} from './gates.js';import {SURFACE} from './surface.js';
const H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild;};
const cl=(v,a,b)=>v<a?a:v>b?b:v;
/** 沒過、過關、攻克、神過彎：蓋在紙上的字 */
export const WORD=['','過關','攻克','神過彎'],SIGN=['','過','攻','神'];
/** one stamp. q: 0 nothing yet (its number), 1 got through, 2 conquered, 3 as fast as the best man on the mountain */
export function seal(q,n){const c=SIGN[q||0],t=(col,s,y)=>`<text x="0" y="${y}" text-anchor="middle" font-family="Dela,GB" font-size="${s}" fill="${col}">${c}</text>`;
 if(!q)return`<svg class="sl q0" viewBox="-20 -20 40 40"><circle r="16.5" fill="#14161c" stroke="#ffffff70" stroke-width="2.4"/><text x="0" y="7.2" text-anchor="middle" font-family="Num" font-size="21" fill="#ffffffd0">${n}</text></svg>`;
 if(q===1)return`<svg class="sl q1" viewBox="-20 -20 40 40"><circle r="16.5" fill="#14161c" stroke="#fff" stroke-width="2.8"/>${t('#fff',19,7)}</svg>`;
 // a carved seal is never quite square
 const p='M-15.5 -16.4C-6 -17.4 7 -16.6 15.8 -17C17.3 -8 16.4 5 16.9 15.6C8 17.2 -6 16.2 -16.4 16.9C-17.2 6 -16.2 -7 -15.5 -16.4Z';
 if(q===2)return`<svg class="sl q2" viewBox="-20 -20 40 40"><g transform="rotate(-6)"><path d="${p}" fill="#dc2a1a"/><path d="${p}" fill="none" stroke="#fff" stroke-width="1.5" transform="scale(.84)"/>${t('#fff',21,7.6)}</g></svg>`;
 return`<svg class="sl q3" viewBox="-20 -20 40 40"><path d="${Array.from({length:32},(_,i)=>{const a=i/32*6.2832,r=i%2?15.6:19.8;return(i?'L':'M')+(Math.cos(a)*r).toFixed(1)+' '+(Math.sin(a)*r).toFixed(1);}).join('')}Z" fill="#ffc61a"/><circle r="13.6" fill="#14161c"/><circle r="13.6" fill="none" stroke="#fff3c4" stroke-width="1"/>${t('#ffd54a',18,6.6)}</svg>`;}

/** 每種路面在路書上畫什麼顏色 */
const INK={ring:'#b9b3a3',red:'#b8402c',gravel:'#a3927a',steel:'#7f8d99',ford:'#4f9dbe',slab:'#a9a79e',worn:'#4d5560',rail:'#7d5636',moss:'#67862f',heave:'#8b8171',mud:'#8d7a58',dust:'#d8d3c6',hail:'#edf2f7',seep:'#74aec9',ice:'#a9cfe0',bars:'#ffffff',leaves:'#c8702a',sand:'#dcba74',oil:'#4a3a63',bleed:'#0e0f12',wave:'#4597ba',fruit:'#f07a1c'};
const WIDE=8.2;// the road is drawn wider than it is, so that one can see which half of it is bad
/** a bend as a driver draws it in his notes: you come in from below */
export function sketch(cv,id,i,o={}){const M=MAPS[id],g=GATES[id][i],raw=M&&M.g&&M.g[i];if(!raw)return;const w=cv.clientWidth||o.w||200,h=cv.clientHeight||o.h||120,k0=Math.min(2.5,devicePixelRatio||1);cv.width=Math.round(w*k0);cv.height=Math.round(h*k0);const x=cv.getContext('2d');x.setTransform(k0,0,0,k0,0,0);x.clearRect(0,0,w,h);
 const n=raw.length/2,s0=g.a-12,P=[];for(let j=0;j<n;j++)P.push([raw[j*2]/10,raw[j*2+1]/10]);
 // turn it so that the way in points up the page
 const th=Math.atan2(P[3][1]-P[0][1],P[3][0]-P[0][0]),a=-Math.PI/2-th,c=Math.cos(a),q=Math.sin(a),Q=P.map(([u,v])=>[u*c-v*q,u*q+v*c]);
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of Q){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
 const m=WIDE+5,S=Math.min(w/(x1-x0+2*m),h/(y1-y0+2*m),o.max||3.4),ox=w/2-(x0+x1)/2*S,oy=h/2-(y0+y1)/2*S;
 /** the point d metres right of the middle at s */
 const at=(s,d)=>{const f=cl((s-s0)/4,0,n-1.001),j=f|0,e=f-j,b=Math.max(0,j-1),t=Math.min(n-1,j+2),p=[Q[j][0]+(Q[j+1][0]-Q[j][0])*e,Q[j][1]+(Q[j+1][1]-Q[j][1])*e],dx=Q[t][0]-Q[b][0],dy=Q[t][1]-Q[b][1],l=Math.hypot(dx,dy)||1;return[ox+(p[0]-dy/l*d)*S,oy+(p[1]+dx/l*d)*S];};
 const E=g.b+12,band=(a,b,lo,hi)=>{x.beginPath();const L=Math.max(2,Math.ceil((b-a)/2.5));for(let j=0;j<=L;j++){const s=a+(b-a)*j/L,p=at(s,typeof hi==='function'?hi(s):hi);x[j?'lineTo':'moveTo'](p[0],p[1]);}for(let j=L;j>=0;j--){const s=a+(b-a)*j/L,p=at(s,typeof lo==='function'?lo(s):lo);x.lineTo(p[0],p[1]);}x.closePath();},f=WIDE/5.6;
 x.lineJoin='round';x.fillStyle='#17191f';band(s0,E,-WIDE-1.6,WIDE+1.6);x.fill();x.fillStyle='#4a4d55';band(s0,E,-WIDE,WIDE);x.fill();
 const smooth=(P,s)=>{let v=P[0][1];for(let j=1;j<P.length;j++){const u=cl((s-P[j-1][0])/(P[j][0]-P[j-1][0]),0,1);v+=(P[j][1]-P[j-1][1])*u*u*(3-2*u);}return v;};
 for(const[a,b,kind,lo,hi]of g.surf){const A=Math.max(a,s0),B=Math.min(b,E);if(A>=B)continue;x.fillStyle=INK[kind]||'#999';const L=lo&&typeof lo==='object'?lo:null;x.save();
  if(L){const T=L.on||L.off,l=s=>cl((smooth(T,s)-L.w)*f,-WIDE,WIDE),r=s=>cl((smooth(T,s)+L.w)*f,-WIDE,WIDE);if(L.on){band(A,B,l,r);x.fill();}else{band(A,B,-WIDE,l);x.fill();band(A,B,r,WIDE);x.fill();}}
  else{band(A,B,lo===undefined?-WIDE:Math.max(-WIDE,lo*f),hi===undefined?WIDE:Math.min(WIDE,hi*f));x.fill();
   if(kind==='bars'||kind==='rail'||kind==='slab'||kind==='heave'){x.clip();x.strokeStyle=kind==='bars'?'#4a4d55':kind==='slab'?'#5d6066':'#3a2c20';x.lineWidth=kind==='bars'?1.5:1.1;const st=kind==='slab'?5:kind==='rail'?1.6:kind==='heave'?9:4;x.beginPath();for(let s=A;s<B;s+=st){const u=at(s+(kind==='heave'?2:0),-WIDE),v=at(s-(kind==='heave'?2:0),WIDE);x.moveTo(...u);x.lineTo(...v);}x.stroke();}
   if(kind==='hail'||kind==='gravel'||kind==='fruit'||kind==='leaves'){x.clip();x.fillStyle=kind==='hail'?'#9fb0c0':kind==='gravel'?'#6d5f4c':kind==='fruit'?'#8d3a06':'#8a3d10';for(let j=0;j<(B-A)*1.5;j++){const r=(Math.sin(j*91.7+i*7)*4e3%1+1)%1,t=(Math.sin(j*37.1+i*3)*4e3%1+1)%1,p=at(A+(B-A)*r,(t*2-1)*WIDE);x.fillRect(p[0],p[1],1.6,1.6);}}}
  x.restore();}
 // the middle line, where one is left
 x.strokeStyle='#ffcf3a';x.lineWidth=1.5;x.setLineDash([7,6]);x.beginPath();for(let s=s0;s<=E;s+=3){const p=at(s,0);x[s===s0?'moveTo':'lineTo'](p[0],p[1]);}x.globalAlpha=.8;x.stroke();x.setLineDash([]);x.globalAlpha=1;
 for(const[r,a,b,l]of g.tight||[]){for(let s=a;s<b;s+=5){x.fillStyle=((s-a)/5|0)%2?'#fff':'#ee3d17';const d=(r?1:-1)*Math.max(.8,l*f);band(s,Math.min(b,s+5),d-1.2,d+1.2);x.fill();}}
 if(g.gale){x.strokeStyle='#5b93b5';x.lineWidth=2.6;x.lineCap='round';for(let s=g.gale[0]+8;s<g.gale[1];s+=22){const d=-g.gale[2]*(WIDE+9),p=at(s,d),e=at(s,-g.gale[2]*(WIDE-3)),v=Math.atan2(e[1]-p[1],e[0]-p[0]);x.beginPath();x.moveTo(...p);x.lineTo(...e);x.lineTo(e[0]-7*Math.cos(v-.5),e[1]-7*Math.sin(v-.5));x.moveTo(...e);x.lineTo(e[0]-7*Math.cos(v+.5),e[1]-7*Math.sin(v+.5));x.stroke();}}
 // which way: one arrow in, one out
 const arrow=(s,col)=>{const p=at(s,0),b=at(s-7,0),v=Math.atan2(p[1]-b[1],p[0]-b[0]),r=6.2;x.fillStyle=col;x.strokeStyle='#17191f';x.lineWidth=1.6;x.beginPath();x.moveTo(p[0]+r*1.25*Math.cos(v),p[1]+r*1.25*Math.sin(v));x.lineTo(p[0]+r*Math.cos(v+2.35),p[1]+r*Math.sin(v+2.35));x.lineTo(p[0]+r*Math.cos(v-2.35),p[1]+r*Math.sin(v-2.35));x.closePath();x.fill();x.stroke();};
 arrow(s0+8,'#fff');arrow(E-3,'#fff');}

const sec=t=>t?t.toFixed(2):'--';
/** the notebook, opened over the page where you choose the road. cb: {S, play(sound), drill(i), shut(), duel()} */
export class Book{
 constructor(root,cb){this.cb=cb;const e=this.e=H(`<div class="book" aria-hidden="true"><div class="pages"><section class="lf"><h3><span></span><small>關卡彎路書</small></h3><div class="ls"></div><p class="lg"><i>${seal(1)}過關</i><i>${seal(2)}攻克</i><i>${seal(3)}跟陳茂源一樣快</i></p></section><i class="rings"></i><section class="rt"><canvas></canvas><div class="tt"><b></b><h4></h4><em></em></div><p class="how"></p><p class="kn"></p><div class="ts"></div><button class="solo">單練這個彎</button></section></div><button class="cx" aria-label="合上路書"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>`);root.append(e);this.$=q=>e.querySelector(q);this.on=false;
  this.$('.cx').addEventListener('click',()=>this.shut());e.addEventListener('click',v=>{if(v.target===e)this.shut();});this.$('.solo').addEventListener('click',()=>{cb.play('detent',{v:.55});cb.drill(this.i);});}
 open(id,i){const S=this.cb.S(),G=GATES[id],t=TRACKS[id];this.id=id;this.on=true;const[n,N]=tally(S,id);this.$('h3 span').textContent=t.n;this.$('h3 small').textContent=`關卡彎路書　攻克 ${n}／${N}`;this.e.style.setProperty('--ac',t.ac);
  if(i===undefined){i=G.findIndex((_,j)=>((best(S,id,j)||{}).q||0)<2);if(i<0)i=0;}
  const L=this.$('.ls');L.innerHTML='';L.classList.toggle('two',G.length>5);G.forEach((g,j)=>{const r=best(S,id,j),b=H(`<button><canvas></canvas><span><b>${j+1}</b>${g.n}</span>${r&&r.q?seal(r.q,j+1):''}</button>`);b.addEventListener('click',()=>{this.cb.play('tok',{v:.18,r:1.1});this.pick(j);});L.append(b);});
  this.e.classList.add('on');this.e.setAttribute('aria-hidden','false');this.cb.play('paper',{v:.4});requestAnimationFrame(()=>{L.querySelectorAll('canvas').forEach((c,j)=>sketch(c,id,j,{max:.62}));this.pick(cl(i,0,G.length-1));});}
 pick(i){this.i=i;const id=this.id,S=this.cb.S(),g=GATES[id][i],r=best(S,id,i),w=S.rain?1:0;this.$('.ls').querySelectorAll('button').forEach((b,j)=>b.classList.toggle('on',j===i));sketch(this.$('.rt canvas'),id,i);
  this.$('.tt b').textContent=i+1;this.$('.tt h4').textContent=g.n;this.$('.tt em').innerHTML=r&&r.q?seal(r.q,i+1):'';this.$('.how').textContent=g.how;
  const K=[...new Set(g.surf.map(q=>q[2]))];this.$('.kn').innerHTML=K.map(k=>`<span><i style="--c:${INK[k]}"></i>${SURFACE[k].n}</span>`).join('')+(g.tight?'<span><i style="--c:repeating-linear-gradient(90deg,#ee3d17 0 .5em,#fff .5em 1em)"></i>路變窄</span>':'')+(g.gale?'<span><i style="--c:#5b93b5"></i>側風</span>':'');
  this.$('.ts').innerHTML=[[r?sec(r.t[w]):'--','你最快'],[sec(g.t[w]),'攻克'],[sec(g.top[w]),'神過彎']].map(([a,b],j)=>`<div class="t${j}"><b>${a}</b>${b}</div>`).join('');const d=this.$('.solo');d.disabled=!!this.cb.duel();d.textContent=d.disabled?'先離開頻道':'單練這個彎';}
 shut(){if(!this.on)return;this.on=false;this.e.classList.remove('on');this.e.setAttribute('aria-hidden','true');this.cb.play('paper',{v:.3,r:1.15});this.cb.shut&&this.cb.shut();}}

/** the small plate at the left edge while you drive: which bend is coming, how long you are in it, what it was worth. It never comes near the road */
export class Plate{
 constructor(el){this.e=el;el.innerHTML='<i class="nm"></i><div><b></b><small></small></div><u></u><s><i></i></s><em></em>';this.$=q=>el.querySelector(q);this.no=this.$('.nm');this.n=this.$('b');this.t=this.$('small');this.c=this.$('u');this.br=this.$('s i');this.q=this.$('em');this.clear();}
 clear(){this.st='';this.hold=0;this.i=-1;this.e.className='bend';}
 set(st){if(this.st===st)return;this.st=st;this.e.className='bend'+(st?' on '+st:'');}
 head(g,i,t){if(this.i!==i){this.i=i;this.no.textContent=(g.i??i)+1;this.n.textContent=g.n;}this.t.textContent=t;}
 /** T: the player's clock for the bends, p his car, time of the race, rain */
 step(dt,T,p,time,rain){const g=T.L[T.i];if(this.hold>0){this.hold-=dt;if(this.hold<=0||g&&T.in&&this.hold<1.5||g&&!T.in&&p.s>g.a-45&&this.hold<1.7)this.hold=0;else return;this.set('');this.i=-1;}
  if(T.in){const n=time-T.in.t,k=n/g.t[rain?1:0];if(this.st!=='run'){this.head(g,T.i,'攻克 '+g.t[rain?1:0].toFixed(2)+' 秒');this.set('run');}const s=n.toFixed(1);if(s!==this.ls){this.ls=s;this.c.textContent=s;this.br.style.transform=`scaleX(${cl(k,0,1).toFixed(3)})`;this.e.classList.toggle('late',k>1);this.e.classList.toggle('spoilt',!!T.in.bad);}return;}
  if(g&&p.s>g.a-Math.max(95,p.spd*5)&&p.s<g.b){if(this.st!=='near'){this.head(g,T.i,g.tip.split('：').pop());this.c.textContent='';this.br.style.transform='scaleX(0)';this.set('near');}return;}
  this.set('');}
 /** he is out of it. e: the event, up: a better mark than ever before */
 done(e,up){this.head(e.g,e.i,e.clean?up&&e.q>1?'第一次'+WORD[e.q]+'！':'乾淨過去了':'沒過乾淨，再來');this.c.textContent=e.sec.toFixed(2);this.q.innerHTML=e.q?seal(e.q,e.i+1):'';this.d=null;this.set('');void this.e.offsetWidth;this.set('out q'+e.q);this.hold=2.7;this.li=e.i;}
 /** both have been through it: d seconds quicker than the other one (or slower, below nought) */
 versus(e){if(this.li!==e.i||!(this.hold>0))return false;const a=Math.abs(e.d).toFixed(2);this.t.textContent=e.d>0?`這一彎快他 ${a} 秒`:`這一彎慢他 ${a} 秒`;this.hold=Math.max(this.hold,1.9);return true;}}
