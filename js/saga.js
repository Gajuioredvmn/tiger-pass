// 故事模式：一張會塌的撞球桌、一章一桿。桌子（table.js）、劇情（scene.js）、追緝（hunt.js）在這裡接起來
import {Table,BALLS,NAME} from './table.js';import {Scene} from './scene.js';import {SCENES,LIST} from './scenes.js';import {CASES} from './cases.js';
import {wrap} from './sim.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild;},sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
export class Saga{
 /** o: g ui S save snd siren sfx play(Case) home buzz road(id) */
 constructor(o){Object.assign(this,o);const ui=o.ui;this.tb=null;this.at=0;this.on=false;
  const e=this.e=H(`<div class="scr" id="saga"><header><small></small><h2></h2><p></p><q></q></header><div class="rk" role="tablist"></div><button class="go"><b>開球</b></button><button class="bk">離開</button></div>`);ui.r.append(e);ui.s.saga=e;e.querySelector('.go').addEventListener('click',()=>{this.sfx('tick');this.start(this.at);});e.querySelector('.bk').addEventListener('click',()=>{this.sfx('tick');this.close();});
  const R=e.querySelector('.rk');LIST.forEach((c,i)=>{const b=H(`<button role="tab"><i>${i+1}</i><span>${c.t}</span></button>`);b.addEventListener('click',()=>{this.sfx('tick');this.pick(i);});R.append(b);});this.rk=[...R.children];
  const q=this.q=H('<div class="scr" id="scene"><div class="lf"></div><button class="sk">跳過</button></div>');ui.r.append(q);ui.s.scene=q;this.sc=new Scene(q.querySelector('.lf'),{W:()=>ui.W,H:()=>ui.H,sfx:k=>this.sound(k),cam:k=>this.cam(k)});
  q.querySelector('.lf').addEventListener('pointerup',()=>this.sc.tap());q.querySelector('.sk').addEventListener('click',ev=>{ev.stopPropagation();this.sfx('tick');this.sc.skip();});
  addEventListener('keydown',ev=>{if(this.sc.on&&(ev.code==='Enter'||ev.code==='Space')&&!ev.repeat){ev.preventDefault();this.sc.tap();}});}
 get st(){const S=this.S;return S.saga||(S.saga={ch:0,best:{}});}
 /** 桌子第一次要用才做 */
 async table(){if(!this.tb){this.tb=new Table(this.g.v);this.tb.say=(k,a)=>{const s=this.snd;if(k==='click'){s.play('tok',{v:.26,r:1.75+.3*Math.random()});}else if(k==='crack'){s.play('wood',{v:.8,r:.55});s.play('crash',{v:.35,r:.5,d:.03});for(let i=0;i<5;i++)s.play('wood',{v:.2+.2*Math.random(),r:.6+.6*Math.random(),d:.08+.5*Math.random()});this.buzz([50,30,90]);}};}await this.tb.load();return this.tb;}
 cut(ch){return LIST.slice(0,ch).filter(c=>c.road!=='tiger').map(c=>c.road);}
 async open(){const g=this.g;this.on=true;this.hold=1;g.hu=null;const t=await this.table();if(g.hv)g.hv.clear();g.go('saga');t.enter();this.tab=true;this.at=Math.min(this.st.ch,LIST.length-1);this.set(this.st.ch);t.view('all',0,true);this.pick(this.at,true);this.ui.show('saga');}
 set(ch){const t=this.tb;t.lay(ch,true);t.chalk(ch,this.cut(ch),(LIST[Math.min(ch,LIST.length-1)]||{}).road);}
 pick(i,quiet){const ch=this.st.ch,c=LIST[i];if(i>ch&&!quiet){this.rk[i].classList.remove('no');void this.rk[i].offsetWidth;this.rk[i].classList.add('no');return;}this.at=i;const e=this.e;e.querySelector('small').textContent=c.n;e.querySelector('h2').textContent=c.t;e.querySelector('p').textContent=NAME[c.road]+(c.when?'　'+c.when:'');e.querySelector('q').textContent=c.line;const go=e.querySelector('.go');go.disabled=!!c.soon;go.querySelector('b').textContent=c.soon?'還沒排好':i<ch?'再打一次':i?'下一桿':'開球';this.rk.forEach((b,k)=>{b.classList.toggle('on',k===i);b.classList.toggle('done',k<ch);b.classList.toggle('lock',k>ch);});this.tb.lit=c.who?c.who[0]:-1;this.tb.chalk(ch,this.cut(ch),c.road);}
 close(){this.on=false;this.sc.on&&this.sc.stop();if(this.tab){this.tb.leave();this.tab=false;}this.home();}
 // ---- 一桿從頭到尾 ----
 async start(i){const L=LIST[i],K=CASES.find(c=>c.id===L.id),P=SCENES[L.id];if(!K||!P)return;this.k=i;this.K=K;const S=this.S;this.was??={tod:S.tod,rain:S.rain};this.tb.lit=-1;this.set(i);await this.sc.load([...P.open]);this.tb.view('low',0,true);this.scene(P.open,()=>this.run());this.sc.load([...P.bust,...P.paper||[],...P.back||[]]);}
 scene(L,done){this.ui.show('scene');this.sc.play(L.map(s=>({...s,do:s.do&&(()=>this.act(s.do))})),done);}
 /** 出去追：換路、換時間、把桌子收起來 */
 async run(){const K=this.K,S=this.S;if(this.tab){this.tb.leave();this.tab=false;}S.tod=K.tod;S.rain=!!K.rain;if(S.track!==K.road){if(!await this.road(K.road))return this.close();}K.after=()=>this.caught();this.g.bcam=null;this.play(K);}
 caught(){const P=SCENES[this.K.id],g=this.g;g.bcam=null;this.scene(P.bust,()=>P.paper?this.scene(P.paper,()=>this.home2()):this.home2());}
 async home2(){const P=SCENES[this.K.id],t=await this.table(),g=this.g;this.snd.engine(0,0);this.snd.engine(1,0);g.hv&&g.hv.clear();g.hu=null;g.go('saga');t.enter();this.tab=true;this.set(this.k);t.view('all',0,true);this.scene(P.back,()=>this.won());}
 won(){const st=this.st,i=this.k;const fresh=st.ch===i;if(fresh)st.ch=i+1;const S=this.S;if(this.was){S.tod=this.was.tod;S.rain=this.was.rain;this.was=null;}this.save();this.at=Math.min(st.ch,LIST.length-1);this.set(st.ch);this.tb.view('all',0);this.pick(this.at,true);this.ui.show('saga');}
 /** 不追了：回桌邊 */
 async quit(){const S=this.S;if(this.was){S.tod=this.was.tod;S.rain=this.was.rain;this.was=null;}await this.open();}
 // ---- 劇本裡叫得到的東西 ----
 act(k){const g=this.g,t=this.tb;if(k==='roll'){t.drop(0,-.66,.36,()=>this.sound('tok'));}
  else if(k==='blast'){g.hv.blast(g.src[1]);const c=g.cam.p,a=g.src[1];this.siren.blast(Math.hypot(c.x-a.x,c.z-a.z));g.post.flash=1.5;this.buzz([90,40,160]);g.v.cars[1].u.uPaint.value.set(.012,.011,.010,0);g.v.cars[1].u.uHurt.value.set(1,1,1,1);g.src[1].hurt=[1,1,1,1];}
  else if(k==='papers'){const T=g.t,r=g.src[1];g.hv.litter(T,this.where());this.siren_off&&this.siren_off();}
  else if(k==='fall'){t.fall(this.k,()=>{t.chalk(this.k+1,this.cut(this.k+1),'');});}}
 /** 報紙散在哪一段路上：離剛才撞停的地方兩百公尺 */
 where(){const T=this.g.t,r=this.g.src[1];return this.ps=r.s-200>T.start+30?r.s-200:Math.min(T.finish-40,r.s+200);}
 cam(k){const g=this.g,t=this.tb,T=g.t;if(this.tab){if(k==='roll')t.view('hole');else if(k==='one')t.view('ball',1);else t.view(k,0,k==='low'&&this.sc.i<1);return;}
  const a=g.src[0],b=g.src[1],th=s=>T.th_(s),P=(s,d,h)=>T.pos(s,d,h,{});
  if(k==='two')g.bcam=null;
  else if(k==='leak')g.bcam=u=>{const c=Math.cos(b.psi),s=Math.sin(b.psi),q=g.bside||1;return{p:{x:b.x+c*3.4-s*q*1.0,y:b.y+.10,z:b.z+s*3.4+c*q*1.0},q:{x:b.x+c*1.0,y:b.y+.22,z:b.z+s*1.0},fov:34-2*sm(0,3,u),roll:.05,dof:[.004,2.6]};};
  else if(k==='blast'||k==='after'){/* 四個可以站的地方，挑一個看得最清楚的：燒的是他的車，你的車不能擋在前面 */const R=k==='blast'?15:13.5;let B=null;for(const f of[-1,1])for(const e of[-1,1]){const s0=b.s+f*R;if(s0<T.start+4||s0>T.finish-4)continue;const d=e*Math.max(.4,Math.min(T.lim(s0,e>0)-.7,2.5)),p=P(s0,d,1.2),an=q=>Math.atan2(q.z-p.z,q.x-p.x),D=q=>Math.hypot(q.x-p.x,q.z-p.z),x=Math.abs(wrap(an(a)-an(b))),near=D(a)<D(b),c=near?x-.34:.10+Math.min(x,.35)*.6,v=c-(Math.abs(p.y-1.2-b.y)>1.4?.2:0);if(!B||v>B.v)B={v,f,s0,d};}
   const{f,s0,d}=B||{f:-1,s0:b.s-R,d:0};g.bcam=u=>{const s=s0+f*(k==='blast'?1.2*u:.25*u),p=P(s,d,k==='blast'?1.35:1.1);return{p,s,q:{x:b.x+(a.x-b.x)*(k==='after'?.18:0),y:b.y+(k==='blast'?1.5:.7),z:b.z+(a.z-b.z)*(k==='after'?.18:0)},fov:k==='blast'?52:40,roll:0,dof:[.0006,14]};};}
  else if(k==='papers'){const s=this.where();g.bcam=u=>{const p=P(s,-1.2+.12*Math.sin(u*.2),.62+.05*Math.sin(u*.3)),q=P(s+15,.2,.35);return{p,q,s,fov:46,roll:0,dof:[.0022,8]};};}
  g.fT=Math.max(g.fT,1.95);g.bT=g.fT;g.busted=0;}
 sound(k){const s=this.snd,Z=this.siren;if(!s.ok)return;const q={say:()=>s.play('tick',{v:.10,r:1.2}),loud:()=>{s.play('wood',{v:.16,r:1.3});},cap:()=>s.play('tick',{v:.08,r:.8}),word:()=>s.play('thud',{v:.22,r:1}),radio:()=>{},cut:()=>{s.whoosh&&s.whoosh(.10,.26);s.play('thud',{v:.30,r:.8});},pic:()=>s.play('wood',{v:.25,r:.9}),squelch:()=>Z.squelch(),setball:()=>{s.play('tok',{v:.30,r:1.25});for(let i=0;i<9;i++)s.play('stone',{v:.03+.004*i,r:.55+.03*i,d:.5+.28*i});},tok:()=>s.play('tok',{v:.16,r:1.1}),keys:()=>{for(let i=0;i<5;i++)s.play('clink',{v:.10,r:1.7+.8*Math.random(),d:.05*i});},cuff:()=>{s.play('metal',{v:.22,r:1.9});s.play('clink',{v:.25,r:1.2,d:.05});s.play('tok',{v:.4,r:1.6,d:.09});},fuse:()=>s.hiss(1.1,.10),page:()=>s.hiss(.22,.05),rumble:()=>{s.play('thud',{v:.7,r:.4});for(let i=0;i<7;i++)s.play('stone',{v:.25,r:.4+.3*Math.random(),d:.1+.16*i});}}[k];q&&q();}
 frame(dt){if(this.sc.on)this.sc.frame(dt);}
 fresh(){if(this.sc.on)this.sc.fresh();}
}
