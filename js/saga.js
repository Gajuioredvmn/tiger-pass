// 故事模式：一張會塌的撞球桌、一章一桿。桌子（table.js）、劇情（scene.js）、追緝（hunt.js）在這裡接起來
import {Table,BALLS,NAME} from './table.js';import {Scene} from './scene.js';import {SCENES,LIST} from './scenes.js';import {CASES} from './cases.js';
import {wrap} from './sim.js';import {Things} from './things.js';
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
 /** 一章照 flow 一段一段走：[場面的名字, 在哪裡演]。'table' 是桌子旁邊；set 裡有名字的是路上搭的場面；chase 是出去追；沒寫在哪裡就是留在原地 */
 async start(i){const L=LIST[i],K=CASES.find(c=>c.id===L.id),P=SCENES[L.id];if(!K||!P)return;this.k=i;this.K=K;this.P=P;const S=this.S;this.was??={tod:S.tod,rain:S.rain};this.tb.lit=-1;const F=P.flow||[['open','table'],['chase'],['bust'],['paper'],['back','table']];this.F=F.filter(f=>f[0]==='chase'||P[f[0]]);this.set(i);const say=this.F.filter(f=>f[0]!=='chase').map(f=>P[f[0]]);await this.wait(Promise.all([this.sc.load(say[0]),P.set?this.stage_():0,this.g.v.body(K.car)]),'把桌燈關掉');for(const q of say.slice(1))this.sc.load(q);await this.next(0);}
 /** 一下子就好的事不蓋畫面，拖久了才說一聲在等什麼 */
 async wait(p,t){const l=this.ui.l;let ok=0;const c=setTimeout(()=>{if(!ok){this.ui.prog(.6,t);l.classList.add('on');}},260);try{return await p;}finally{ok=1;clearTimeout(c);l.classList.remove('on');}}
 async stage_(){if(!this.th)this.th=new Things(this.g.v);await this.th.load();}
 async next(n){const f=this.F[n];this.n=n;this.mv=null;if(!f)return this.won();const go=()=>this.next(n+1);if(f[0]==='chase'){this.K.after=go;return this.run();}
  if(f[1]==='table')await this.table_();else if(f[1])await this.place(this.P.set[f[1]]);else{this.g.bcam=null;}this.scene(this.P[f[0]],go);}
 scene(L,done){this.ui.show('scene');this.sc.play(L.map(s=>({...s,do:s.do&&(()=>this.act(s.do))})),done);}
 /** 回到桌子旁邊 */
 async table_(){if(this.tab)return void this.tb.view('low',0,true);const t=await this.table(),g=this.g;this.th&&this.th.clear();this.snd.engine(0,0);this.snd.engine(1,0);g.hv&&g.hv.clear();g.hu=null;g.go('saga');t.enter();this.tab=true;this.set(this.k);t.view(this.n?'all':'low',0,true);}
 /** 出去追：換路、換時間，把桌子和路邊的東西收起來 */
 async run(){const K=this.K,S=this.S;if(this.tab){this.tb.leave();this.tab=false;}this.th&&this.th.clear();S.tod=K.tod;S.rain=!!K.rain;if(S.track!==K.road){if(!await this.road(K.road))return this.close();}this.g.bcam=null;this.play(K);}
 /** 在路上搭一個場面，人物站在前面說話。P: road tod rain car look me:[s,d,轉多少] him:[s,d,轉多少]（沒有就藏起來） things:[[名字,s,d,轉多少,抬高],…] */
 async place(P){const g=this.g,S=this.S,v=g.v;if(this.tab){this.tb.leave();this.tab=false;}S.tod=P.tod;S.rain=!!P.rain;if(S.track!==P.road)if(!await this.road(P.road))return this.close();
  await this.wait(Promise.all([v.body(P.car),this.stage_()]),'換場');g.hu={id:'set',set:1,lit:P.lit||[0,0],car:P.car,look:P.look||{},hunt:{junk:[]}};g.setup(P.tod);await this.wait(v.fit&&v.fit(),'換場');this.snd.engine(0,0);this.snd.engine(1,0);
  if(g.hv){g.hv.clear();}const R=g.race;R.phase='set';this.stand(R.p,...P.me);if(P.him)this.stand(R.r,...P.him);this.hid=!P.him;this.th.clear();this.it={};for(const[n,s,d,a,h]of P.things||[])this.it[n]=this.th.put(n,g.t,s,d,a||0,h||0);  g.go('bust');g.busted=1;g.fT=2;g.bT=2;g.bcam=null;g.fadeK=1;v.cut=true;this.cams=P.cam||{};}
 /** 一台車擺在路上：四個輪子都踩在地上 */
 stand(c,s,d,a=0,v=0){const T=this.g.t,o=T.pos(s,d,0,{}),th=T.th_(s)+a,cs=Math.cos(th),sn=Math.sin(th),W=c.sp.wb/2,H=(c.sp.tr||1.4)/2,at=(x,z)=>{const e=Math.cos(a)*x-Math.sin(a)*z,f=Math.sin(a)*x+Math.cos(a)*z;return T.pos(s+e,d+f,0,{}).y;},y=[at(W,-H),at(W,H),at(-W,-H),at(-W,H)],m=(y[0]+y[1]+y[2]+y[3])/4;
  c.x=o.x;c.z=o.z;c.y=m+c.zcg;c.psi=c.vh=th;c.pit=Math.atan2((y[0]+y[1]-y[2]-y[3])/2,W*2);c.rol=-Math.atan2((y[1]+y[3]-y[0]-y[2])/2,H*2);c.s=s;c.d=d;c.loc.s=s;c.loc.d=d;c.spd=v;c.vx=cs*v;c.vz=sn*v;c.vy=0;c.r=0;c.steerA=0;c.w.forEach((w,i)=>{w.yr=y[i];w.om=v/c.sp.Rw;w.skid=0;});}
 won(){const st=this.st,i=this.k;const fresh=st.ch===i;if(fresh)st.ch=i+1;const S=this.S;if(this.was){S.tod=this.was.tod;S.rain=this.was.rain;this.was=null;}this.save();this.at=Math.min(st.ch,LIST.length-1);this.set(st.ch);this.tb.view('all',0);this.pick(this.at,true);this.ui.show('saga');}
 /** 不追了：回桌邊 */
 async quit(){const S=this.S;if(this.was){S.tod=this.was.tod;S.rain=this.was.rain;this.was=null;}this.th&&this.th.clear();await this.open();}
 // ---- 劇本裡叫得到的東西 ----
 act(k){const g=this.g,t=this.tb;if(k==='roll'){t.drop(0,-.66,.36,()=>this.sound('tok'));}
  else if(k==='blast'){g.hv.blast(g.src[1]);const c=g.cam.p,a=g.src[1];this.siren.blast(Math.hypot(c.x-a.x,c.z-a.z));g.post.flash=1.5;this.buzz([90,40,160]);g.v.cars[1].u.uPaint.value.set(.012,.011,.010,0);g.v.cars[1].u.uHurt.value.set(1,1,1,1);g.src[1].hurt=[1,1,1,1];}
  else if(k==='papers'){const T=g.t,r=g.src[1];g.hv.litter(T,this.where());this.siren_off&&this.siren_off();}
  else if(k==='fall'){t.fall(this.k,()=>{t.chalk(this.k+1,this.cut(this.k+1),'');});}
  else if(k==='quench'){/* 滅火器：一團白，火就沒了 */const c=g.src[1],y=c.y-c.zcg;g.race.hunt.out=1;this.g.v.sh.uFir.value.w=0;for(let i=0;i<34;i++)g.v.fx.puff(c.x+(Math.random()-.5)*3,y+.3+Math.random(),c.z+(Math.random()-.5)*3,(Math.random()-.5)*4,.8+1.4*Math.random(),(Math.random()-.5)*4,.5,5+3*Math.random(),1.4+1.2*Math.random(),y,[.92,.93,.94],1.55);}
  else if(k==='pass'){/* 貨車從旁邊衝過去，把紙板掀飛 */this.hid=false;g.hu.lit=[0,1];g.v.setCar(1,'truck',g.cfg('truck',{},{paint:9,livery:0,wheel:0,rim:0}));g.v.cars[1].geo.bed&&(g.race.hunt.cargo=8);g.hv&&(g.hv.hue=.1);this.mv={c:g.src[1],s:this.P.pass[0],d:this.P.pass[1],v:this.P.pass[2],hit:this.P.pass[3]};this.siren&&this.sound('lorry');}}
 /** 報紙散在哪一段路上：離剛才撞停的地方兩百公尺 */
 where(){const T=this.g.t,r=this.g.src[1];return this.ps=r.s-200>T.start+30?r.s-200:Math.min(T.finish-40,r.s+200);}
 cam(k){const g=this.g,t=this.tb,T=g.t,Q=!this.tab&&this.cams&&this.cams[k];if(Q){const P=q=>q==='him'?{x:g.src[1].x,y:g.src[1].y+.3,z:g.src[1].z}:q==='me'?{x:g.src[0].x,y:g.src[0].y+.2,z:g.src[0].z}:T.pos(q[0],q[1],q[2],{});g.bcam=u=>{const m=Q.go||[0,0,0],p=T.pos(Q.p[0]+m[0]*u,Q.p[1]+m[1]*u,Q.p[2]+m[2]*u,{});return{p,s:Q.p[0],q:P(Q.q),fov:Q.fov||40,roll:Q.roll||0,dof:Q.dof||[.0008,9]};};g.fT=Math.max(g.fT,1.95);g.bT=g.fT;g.v.cut=true;return;}if(this.tab){if(k==='roll')t.view('hole');else if(k==='one')t.view('ball',1);else if(/^ball\d/.test(k))t.view('ball',+k[4]);else t.view(k,0,k==='low'&&this.sc.i<1);return;}
  const a=g.src[0],b=g.src[1],th=s=>T.th_(s),P=(s,d,h)=>T.pos(s,d,h,{});
  if(k==='two')g.bcam=null;
  else if(k==='leak')g.bcam=u=>{const c=Math.cos(b.psi),s=Math.sin(b.psi),q=g.bside||1;return{p:{x:b.x+c*3.4-s*q*1.0,y:b.y+.10,z:b.z+s*3.4+c*q*1.0},q:{x:b.x+c*1.0,y:b.y+.22,z:b.z+s*1.0},fov:34-2*sm(0,3,u),roll:.05,dof:[.004,2.6]};};
  else if(k==='blast'||k==='after'){/* 四個可以站的地方，挑一個看得最清楚的：燒的是他的車，你的車不能擋在前面 */const R=k==='blast'?15:13.5;let B=null;for(const f of[-1,1])for(const e of[-1,1]){const s0=b.s+f*R;if(s0<T.start+4||s0>T.finish-4)continue;const d=e*Math.max(.4,Math.min(T.lim(s0,e>0)-.7,2.5)),p=P(s0,d,1.2),an=q=>Math.atan2(q.z-p.z,q.x-p.x),D=q=>Math.hypot(q.x-p.x,q.z-p.z),x=Math.abs(wrap(an(a)-an(b))),near=D(a)<D(b),c=near?x-.34:.10+Math.min(x,.35)*.6,v=c-(Math.abs(p.y-1.2-b.y)>1.4?.2:0);if(!B||v>B.v)B={v,f,s0,d};}
   const{f,s0,d}=B||{f:-1,s0:b.s-R,d:0};g.bcam=u=>{const s=s0+f*(k==='blast'?1.2*u:.25*u),p=P(s,d,k==='blast'?1.35:1.1);return{p,s,q:{x:b.x+(a.x-b.x)*(k==='after'?.18:0),y:b.y+(k==='blast'?1.5:.7),z:b.z+(a.z-b.z)*(k==='after'?.18:0)},fov:k==='blast'?52:40,roll:0,dof:[.0006,14]};};}
  else if(k==='papers'){const s=this.where();g.bcam=u=>{const p=P(s,-1.2+.12*Math.sin(u*.2),.62+.05*Math.sin(u*.3)),q=P(s+15,.2,.35);return{p,q,s,fov:46,roll:0,dof:[.0022,8]};};}
  g.fT=Math.max(g.fT,1.95);g.bT=g.fT;g.busted=0;}
 sound(k){const s=this.snd,Z=this.siren;if(!s.ok)return;const q={say:()=>s.play('tick',{v:.10,r:1.2}),loud:()=>{s.play('wood',{v:.16,r:1.3});},cap:()=>s.play('tick',{v:.08,r:.8}),word:()=>s.play('thud',{v:.22,r:1}),radio:()=>{},cut:()=>{s.whoosh&&s.whoosh(.10,.26);s.play('thud',{v:.30,r:.8});},pic:()=>s.play('wood',{v:.25,r:.9}),squelch:()=>Z.squelch(),setball:()=>{s.play('tok',{v:.30,r:1.25});for(let i=0;i<9;i++)s.play('stone',{v:.03+.004*i,r:.55+.03*i,d:.5+.28*i});},tok:()=>s.play('tok',{v:.16,r:1.1}),keys:()=>{for(let i=0;i<5;i++)s.play('clink',{v:.10,r:1.7+.8*Math.random(),d:.05*i});},cuff:()=>{s.play('metal',{v:.22,r:1.9});s.play('clink',{v:.25,r:1.2,d:.05});s.play('tok',{v:.4,r:1.6,d:.09});},fuse:()=>s.hiss(1.1,.10),page:()=>s.hiss(.22,.05),rumble:()=>{s.play('thud',{v:.7,r:.4});for(let i=0;i<7;i++)s.play('stone',{v:.25,r:.4+.3*Math.random(),d:.1+.16*i});},quench:()=>{s.hiss(1.5,.22);s.hiss(.5,.18);},horn:()=>Z.horn(1.6),lorry:()=>{for(let i=0;i<9;i++)s.play('metal',{v:.05+.05*i*(i<6?1:.4),r:.5+.35*Math.random(),d:.12*i});s.whoosh&&s.whoosh(.5,.9);s.play('thud',{v:.6,r:.45,d:.75});}}[k];q&&q();}
 frame(dt){const g=this.g,M=this.mv;if(this.sc.on)this.sc.frame(dt);
  if(g.hu&&g.hu.set){if(M){M.s+=M.v*dt;this.stand(M.c,Math.min(M.s,g.t.finish-10),M.d,0,M.v);M.c.w.forEach(w=>{w.spin+=M.v/M.c.sp.Rw*dt;});if(M.hit&&!M.done&&M.s>M.hit-2){M.done=1;this.fly=0;const h=g.src[1];for(let i=0;i<14;i++)g.v.fx.puff(h.x+(Math.random()-.5)*4,h.y-h.zcg+.3,h.z+(Math.random()-.5)*4,h.vx*.3,1+Math.random(),h.vz*.3,.4,4.5,1.6,h.y-h.zcg,[.55,.50,.42],1.4);}}
   const q=this.it&&this.it.sign;if(q&&this.fly!==undefined&&this.fly<1.5){const t=this.fly=Math.min(1.5,this.fly+dt),k=t/1.5,o=g.t.pos(q.s+9*(1-Math.pow(1-k,2)),q.d+1.6*k,0,{});q.g.position.set(o.x,o.y+Math.max(.05,2.6*k*(1-k)*2.2)+.02,o.z);q.g.rotation.set(5.2*k*1.21,-q.th-7*k,4.4*k*1.07);if(k>=1)q.g.rotation.set(Math.PI/2+.02,-q.th-7,0);q.g.updateMatrixWorld(true);q.u.uObj.value.copy(q.g.matrixWorld).invert();q.S.forEach(m=>m.visible=false);}}
  if(this.th)this.th.frame(g.v.cam);}
 fresh(){if(this.sc.on)this.sc.fresh();}
}
