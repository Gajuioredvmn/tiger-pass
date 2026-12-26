// 追緝：追上、撞停、逮人。規則都在這裡，不碰畫面，可以單獨測試（node tests/hunt.mjs）
import {push} from './penalty.js';import {wrap} from './sim.js';import {PLAY,SHOVE} from './plays.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** 三次衝刺：幾秒、每秒快多少（公尺／秒） */
export const DASH={n:3,t:2.1,a:8.2};
/** 沒寫在案子裡的就用這些。lead 一開始他在前面幾公尺　t1 幾秒內要追上　t2 追上之後幾秒內要撞停　near 幾公尺算追上
 *  run 還沒發現你的時候跑多快、pace 發現之後跑多快（乘在他的本事上）　tough 車有多耐撞（越大越硬）　wild 蛇行、擠人有多兇 0..1　junk 車體掉到這幾個點時從後車廂往路上丟東西 */
export const CASE={lead:165,t1:62,t2:75,near:38,run:.64,pace:1,tough:1,wild:.5,junk:[]};
/** 開車的本事（跟 ai.js 的 LEVELS 同一張表）。案子裡寫 lv 就能改 */
export const THUG={id:1,n:'小弟',c:.80,pw:.86,react:.12,look:.24,late:.2,nerve:1,guard:.6,slip:0,shift:.5,drift:.5,ang:.38,hook:0,wet:1,read:.6,dig:0,wait:9,span:1,slow:0,rest:0,tune:{}};
/** 一次撞擊傷多少：輕輕碰沒什麼，衝上去撞才算數 */
export const bite=v=>v<.9?0:cl(.018*v+.0046*v*v,0,.40);
export class Hunt{
 constructor(race,o){this.R=race;const c=this.o={...CASE,...o},h=Math.min(3,c.help||0);/* 追丟過幾次，就悄悄放寬一點 */c.run*=1-.05*h;c.t1+=5*h;c.t2+=8*h;c.tough*=1-.09*h;this.phase='chase';this.clock=c.t1;this.hp=1;this.n=DASH.n;this.d=0;this.junk=[];this.left=(c.junk||[]).slice();this.spots=(c.spots||[]).map(q=>({...q}));this.g=c.run;this.t=0;this.seenAt=0;this.touch=-9;this.mv={t:0,next:1.6,k:'',to:0,wait:0};race.r.hurt=[0,0,0,0];race.p.hurt=[0,0,0,0];this.stat={hits:0,big:0,wall:0,dodge:0,junk:0,dash:0,best:0,left:0};this.held=0;this.play=PLAY[c.kind]||{};this.play.init&&this.play.init(this);}
 emit(k,o){this.R.emit('hunt',{k,...o});}
 get on(){return this.phase==='chase'||this.phase==='fight';}
 /** 開著車從臨檢站衝出去，他已經在前面 */
 begin(){if(this.play.begin)return this.play.begin(this);const R=this.R,t=R.t,o=this.o,s=Math.max(t.start+6,o.from||0);R.phase='race';R.time=0;R.p.reset(s,1.6,11);R.r.reset(s+o.lead,-.3,Math.min(24,t.at(R.ai.V,s+o.lead)*.8));for(const c of R.cars){c.launch=0;c.ev.length=0;}R.ev.length=0;R.mistake=true;R.p.cruise=false;R.lead=1;R.ai.cool=99;}
 dash(){if(this.play.call)return this.play.call(this);if(!this.on||this.d>0||this.n<1||this.R.p.spd<4)return false;this.n--;this.d=DASH.t;this.stat.dash++;this.emit('dash',{n:this.n});return true;}
 /** 他怎麼逃：先跑，看到警示燈之後開始蛇行、關門、擠人；車越爛跑越慢 */
 think(dt){const R=this.R,D=R.ai,r=R.r,p=R.p,o=this.o,M=this.mv;R.strategy(dt);const gap=r.s-p.s,hurt=1-this.hp;D.mist=null;D.press=0;D.brakeRisk=0;
  if(this.phase==='stop'||this.phase==='held')return;
  let g;if(this.phase==='chase'){/* 他不等人：你開得好會提早追上，開得差就來不及。差太遠時只讓一點點 */g=o.run*(1-.16*sm(o.lead*1.05,o.lead*1.9,gap));}
  else g=o.pace*(1.0-.17*hurt)*(1-.36*sm(11,48,gap)+.05*sm(8,2,Math.abs(gap)))*(gap<-2&&gap>-30?1.22+.10*hurt:gap<=-30?1.30:1);
  this.g+=(g-this.g)*Math.min(1,dt*1.4);D.gain=this.phase==='fight'&&this.play.pace?this.play.pace(this,this.g,gap):this.g;D.ease=cl(.20*hurt+(gap>45?.12:0),0,.4);if(this.phase==='chase')return;
  // ---- 蛇行 ----
  M.t-=dt;M.next-=dt;const v=Math.max(8,r.spd),side=Math.abs(gap)<4.4,back=gap>=4.4&&gap<17,lim=q=>(q<0?R.t.at(R.t.hl,r.s+v*.5):R.t.at(R.t.hr,r.s+v*.5))-r.sp.W/2-.45,line=D.lat(r.s+v*.45);let kn=0;for(let q=0;q<v*1.1;q+=5)kn=Math.max(kn,Math.abs(R.t.at(R.t.k,r.s+q)));
  if(M.t<=0){M.k='';if(M.next<=0){if(side&&p.spd>9){/* 先晃一下，再靠過來：看得到，就躲得掉 */M.k='swipe';M.wait=.42;M.t=.42+.62;M.to=Math.sign(p.d-r.d)||1;this.emit('lean',{side:M.to});}
    else if(back&&kn<.020){M.k=this.d>0&&D.rnd()<.35+.4*o.wild?'dodge':'block';M.t=.85+.5*D.rnd();M.to=M.k==='block'?p.d:p.d>0?-lim(-1):lim(1);}
    if(M.k)M.next=M.t+(2.6-1.5*o.wild)*(.7+.8*D.rnd())+hurt*.8;}}
  if(M.k==='swipe'){M.wait-=dt;const a=M.wait>0?-M.to*.55:M.to*(Math.abs(p.d-r.d)+.5);D.side=0;D.block=0;D.offT=cl(r.d+a,-lim(-1),lim(1))-line;}
  else if(M.k){if(M.k==='block')M.to+=(p.d-M.to)*Math.min(1,dt*2.2);D.offT=cl(cl(M.to,-lim(-1),lim(1))-line,-4,4);D.block=0;}
  if(gap>0)D.block=0;
  if(gap<-3.2&&gap>-24){/* 你超過他了：他只想從空的那一邊鑽過去 */const L=lim(-1)+p.d,Rr=lim(1)-p.d,dir=L>Rr?-1:1;M.k='';M.t=0;M.next=Math.max(M.next,.8);D.side=0;D.offT=cl(p.d+dir*(r.sp.W+.55),-lim(-1),lim(1))-line;if(Math.abs(p.d-r.d)>r.sp.W+.1)D.block=0;}}
 /** 玩家的踏板。衝刺時從後面推一把；人已經停了就幫你把車停在他後面 */
 feet(dt,Q){const p=this.R.p;if(this.d>0){this.d-=dt;const u=1-this.d/DASH.t;push(p,DASH.a*sm(0,.10,u)*(1-sm(.70,1,u)),dt);Q.thr=1;if(Q.brk<.3)Q.brk=0;}
  if(this.on)return;const R=this.R,r=R.r,v=Math.max(p.spd,3),gone=this.phase==='lost',pk=!gone&&this.play.park?this.play.park(this):null;Q.thr=0;Q.hb=0;
  if(gone){this.vp=Math.max(0,(this.vp??v)-5*dt);}
  else{/* 停在他後面七公尺；已經超過他，就停在前面把他攔下來 */const want=pk?pk[0]:r.s+(this.ahead?8.2:-7.6),e=want-p.s,go=Math.max(0,pk?Math.sqrt(Math.max(0,e))*2.9:r.spd*Math.cos(wrap(r.psi-R.t.th_(r.s)))+cl(e*1.5,-9,7));this.vp=this.vp===undefined?v:this.vp+cl(go-this.vp,-15*dt,7*dt);if((pk||r.spd<.6)&&Math.abs(e)<.5)this.vp=0;}
  Q.brk=p.spd>this.vp?.8:0;{const k=(this.vp+.001)/Math.max(.25,p.spd),q=1+(cl(k,.2,1.6)-1)*Math.min(1,dt*10);p.vx*=q;p.vz*=q;if(p.spd<.3&&this.vp>1){p.vx+=Math.cos(p.psi)*dt*6;p.vz+=Math.sin(p.psi)*dt*6;}}
  p.asst.line=1;const cap=Math.min(p.sp.aM*9.81/v,v/4.6),s=p.s+v*.3,to=gone?0:pk?pk[1]:cl(r.d+(r.d>0?-1.2:1.2),-1.7,1.7);Q.st=cl((v*R.t.at(R.t.k,s)-wrap(p.psi-R.t.th_(s))*2.4-cl(p.d-to,-2,2)*.32)/cap,-.8,.8);if(p.spd<.9&&this.vp<.2)Q.hold=true;}
 /** 他的踏板：引擎爆了之後 */
 wreck(dt,J){const r=this.R.r,t=this.R.t,v=Math.max(r.spd,3);J.thr=0;J.hb=0;J.brk=this.at>=0&&this.t-this.at<.5?.1:.62;r.asst.line=1;const s=r.s+v*.35,to=this.sideTo*(t.at(this.sideTo<0?t.hl:t.hr,s)-r.sp.W/2-.55),cap=Math.min(r.sp.aM*9.81/v,v/4.6);J.st=cl((v*t.at(t.k,s)-wrap(r.psi-t.th_(s))*2.2-cl(r.d-to,-2.2,2.2)*.26)/cap,-.9,.9);if(r.spd<.9)J.hold=true;return J;}
 /** 失控打橫：車頭甩開、車身橫著滑，最後橫在路中間。位置照著路走，不會飛出去；輪胎、煙、懸吊還是由 sim.js 算 */
 slide(dt){if(this.play.tip)return this.over(dt);const r=this.R.r,t=this.R.t;let K=this.sl;if(!K){const he=wrap(r.psi-t.th_(r.s));K=this.sl={s:r.s,d:r.d,v:Math.max(7,Math.hypot(r.vx,r.vz)),a0:he,a:he,q:this.spinTo};K.v0=K.v;}
  K.v=Math.max(0,K.v-dt*(6.6+2.2*Math.abs(Math.sin(K.a))));K.s=Math.min(t.finish+6,K.s+K.v*dt);const L=t.at(t.hl,K.s)-2.55,R_=t.at(t.hr,K.s)-2.55,to=cl(K.d*.5,-Math.max(.1,L),Math.max(.1,R_));K.d+=(to-K.d)*Math.min(1,dt*1.3);const u=1-K.v/K.v0,a=K.a0+(K.q*1.92-K.a0)*(1-Math.pow(1-u,1.7)),o=t.pos(K.s,K.d,0,this._o||(this._o={}));const w=(a-K.a)/Math.max(dt,1e-4);K.a=a;r.x=o.x;r.z=o.z;r.psi=o.th+a;r.r=w;r.vx=Math.cos(o.th)*K.v;r.vz=Math.sin(o.th)*K.v;r.s=K.s;r.d=K.d;r.loc.s=K.s;r.loc.d=K.d;r.spd=K.v;}
 /** 貨車翻了：先抬起一邊輪子，砸下去，側面貼著地一路滑，火星和桶子到處飛 */
 over(dt){const r=this.R.r,t=this.R.t;let K=this.sl;if(!K){const he=wrap(r.psi-t.th_(r.s));K=this.sl={s:r.s,d:r.d,v:Math.max(9,Math.hypot(r.vx,r.vz)),a0:he,a:he,q:r.d>0?-1:1,t:0,w:0,down:0};K.v0=K.v;}
  K.t+=dt;/* 往路中間倒 */const f=K.q,g=Math.abs(this.lay);if(!K.down){K.w+=(3.2+13*Math.sin(Math.min(g,1.5)))*dt;const n=g+K.w*dt;if(n>=Math.PI/2){this.lay=f*Math.PI/2;K.down=1;K.w=-Math.min(1.5,K.w*.22);this.emit('fall',{v:K.v});}else this.lay=f*n;}else{const n=g+K.w*dt;K.w+=9*dt;if(n>=Math.PI/2){this.lay=f*Math.PI/2;K.w=K.w>.7?-K.w*.25:0;}else this.lay=f*n;}
  K.v=Math.max(0,K.v-dt*(K.down?7.4:2.2));K.s=Math.min(t.finish+6,K.s+K.v*dt);const L=t.at(t.hl,K.s)-2.1,R_=t.at(t.hr,K.s)-2.1,to=cl(K.d*.25,-Math.max(.1,L),Math.max(.1,R_));K.d+=(to-K.d)*Math.min(1,dt*1.1);const u=1-K.v/K.v0,a=K.a0+(K.q*.95-K.a0)*(1-Math.pow(1-u,1.6)),o=t.pos(K.s,K.d,0,this._o||(this._o={}));const w=(a-K.a)/Math.max(dt,1e-4);K.a=a;r.x=o.x;r.z=o.z;r.psi=o.th+a;r.r=w;r.vx=Math.cos(o.th)*K.v;r.vz=Math.sin(o.th)*K.v;r.s=K.s;r.d=K.d;r.loc.s=K.s;r.loc.d=K.d;r.spd=K.v;for(const q of r.w){q.skid=0;q.spin+=(26*Math.exp(-K.t*.55)-(q.om||0))*dt;}}
 /** h：這一瞬間兩台車碰到了（sim.js 的 collide） */
 step(dt,h){const R=this.R,p=R.p,r=R.r,o=this.o;this.t+=dt;if(this.on)this.clock-=dt;const gap=r.s-p.s;
  if(this.on&&h&&h.v>.5){const was=this.touch;this.touch=this.t;const fresh=this.t-was>.30,dmg=this.play.contact?this.play.contact(this,h,fresh)/o.tough:(fresh?1:.35)*bite(h.v)/o.tough*(this.d>0?1.15:1);if(dmg>0){if(fresh){this.stat.hits++;if(h.v>4.2)this.stat.big++;}this.stat.best=Math.max(this.stat.best,h.v);this.hurt(dmg,h);}if(this.phase==='chase'&&!this.play.rule)this.see();}
  if(this.play.step)this.play.step(this,dt,!!h);
  if(this.on&&!this.play.contact&&this.t-this.touch<1.3)for(const e of R.ev)if(e.t==='wall'&&e.w===1&&e.v>2&&!e.seen){e.seen=1;this.stat.wall++;this.hurt(cl(.03*e.v,.05,.2)/o.tough,{v:e.v,x:e.x,z:e.z,wall:1});}
  if(this.phase==='chase'&&!this.play.rule&&gap<o.near)this.see();
  /* 路邊的事：他先衝過去，東西飛起來，你從中間穿過去 */while(this.on&&this.spots.length&&p.s>this.spots[0].s-52){const q=this.spots.shift();this.emit('spot',{kind:q.k,s:q.s,side:q.side||1});}
  this.roll(dt);
  if(this.play.rule)this.play.rule(this,dt);else if(this.on){if(this.clock<=0){/* 只差一下的時候，再給八秒 */if(!this.last&&this.phase==='fight'&&this.hp<.22&&Math.abs(gap)<36){this.last=1;this.clock=8;this.emit('last',{});}else this.lose('time');}else if(r.s>R.t.finish-90)this.lose('road');}
  if(this.phase==='stop'){if(p.spd<.5&&(this.play.park||r.spd<.5))this.held+=dt;if(this.held>.35||this.t-this.at>9){this.phase='held';this.emit('held');}}}
 see(){this.phase='fight';this.clock=Math.max(this.clock*.5,0)+this.o.t2;this.seenAt=this.t;this.mv.next=1.4;this.emit('seen',{at:this.t});}
 /** 撞在哪裡，哪裡就凹：車尾、左邊、右邊、車頭 */
 crush(c,h,x){if(!Number.isFinite(h.x+h.z)||!c.hurt)return;const dx=h.x-c.x,dz=h.z-c.z,s=Math.sin(c.psi),k=Math.cos(c.psi),f=dx*k+dz*s,q=-dx*s+dz*k,i=f<-1.25?0:f>1.35?3:q<0?1:2;c.hurt[i]=Math.min(1,c.hurt[i]+x);}
 /** 快沒時間、快沒路的時候，他的車也快撐不住了 */
 late(){const r=this.R.r,left=(this.R.t.finish-90-r.s)/Math.max(12,r.spd);return 1+.6*sm(20,4,Math.min(this.clock,left));}
 hurt(x,h){x*=this.phase==='fight'?this.late():1;const was=this.hp;this.crush(this.R.r,h,x*1.9);if(!h.wall)this.crush(this.R.p,h,x*.28);this.hp=Math.max(0,this.hp-x);this.emit('ram',{v:h.v,x:h.x,z:h.z,d:was-this.hp,wall:h.wall?1:0,hp:this.hp});
  while(this.left.length&&this.hp<=this.left[0].at&&this.hp>0){const j=this.left.shift();this.toss(j);}
  if(this.hp<=0){this.hp=0;this.halt();const r=this.R.r;this.sideTo=r.d>0?1:-1;this.spinTo=r.d>this.R.p.d?1:-1;/* he goes round, not off */r.r+=(h.x!==undefined?Math.sign((h.x-r.x)*-Math.sin(r.psi)+(h.z-r.z)*Math.cos(r.psi))||1:1)*-1.5;this.emit('bust',{v:h.v,x:h.x,z:h.z});}}
 /** 他停下來了。接下來車子自己開，鏡頭看他 */
 halt(){this.phase='stop';this.at=this.t;this.held=0;this.vp=undefined;this.ahead=this.R.p.s>this.R.r.s+1.5;this.stat.left=this.clock;this.play.end&&this.play.end(this);this.R.phase='after';this.R.winner=0;this.R.fin=[this.R.time,0];this.d=0;}
 lose(why){this.phase='lost';this.at=this.t;this.vp=this.R.p.spd;this.d=0;this.R.phase='after';this.R.winner=1;this.emit('lost',{why});}
 /** 從旁邊推他一把，往 dir 那一邊 */
 shoveBy(u,dir){if(this.u>0&&dir!==this.ud){this.u=Math.max(0,this.u-u);return;}this.ud=dir;this.u=Math.min(SHOVE.max,this.u+u);}
 /** 車身晃了一下，車斗上的桶子掉下來 */
 spill(n,right){this.toss({k:'drum',n,at:0,side:right?-1:1});}
 // ---- 後車廂丟出來的東西：在路上滾，會越滾越慢，撞到會拖住你 ----
 toss(j){const r=this.R.r;for(let i=0;i<(j.n||3);i++){const q=(this.R.ai.rnd()-.5);this.junk.push({k:j.k||'drum',s:j.side?r.s-.4-i*.9:r.s-2.6-i*1.1,d:j.side?r.d+j.side*(1.15+.2*i):r.d+q*.8,vs:r.spd*(.80-.07*i),vd:j.side?j.side*(1.2+1.4*this.R.ai.rnd()):(i%2?1:-1)*(1.0+1.6*this.R.ai.rnd()),t:j.side?0:-.16*i,a:this.R.ai.rnd()*6,w:0,y:j.side?.95:.55,vy:j.side?.6+.8*this.R.ai.rnd():1.5,life:0,gone:0,was:1});}this.emit('toss',{n:j.n||3,kind:j.k||'drum'});}
 roll(dt){const t=this.R.t,p=this.R.p;for(const q of this.junk){if((q.t+=dt)<0){q.s=this.R.r.s-2.4;q.d+=(this.R.r.d-q.d)*Math.min(1,dt*9);continue;}q.life+=dt;q.vs=Math.max(0,q.vs-dt*(q.y>.02?.5:3.4));q.s+=q.vs*dt;q.d+=q.vd*dt;q.vd*=Math.exp(-dt*(q.vs<.5?2.5:.25));const L=t.at(t.hl,q.s)-.42,Rr=t.at(t.hr,q.s)-.42;if(q.d<-L){q.d=-L;q.vd=Math.abs(q.vd)*.6;}else if(q.d>Rr){q.d=Rr;q.vd=-Math.abs(q.vd)*.6;}q.vy-=9.8*dt;q.y+=q.vy*dt;if(q.y<0){q.y=0;q.vy=q.vy<-1.2?-q.vy*.38:0;}q.a+=q.vs/.29*dt;
   if(q.gone||!this.on)continue;const ds=q.s-p.s,dd=q.d-p.d,L2=p.sp.L/2+.2,W2=p.sp.W/2+.24;if(Math.abs(ds)<L2&&Math.abs(dd)<W2&&q.y<1){q.gone=1;const v=Math.max(0,p.spd-q.vs);q.vs=p.spd*1.12+2;q.vy=3+v*.10;q.vd=Math.sign(dd||1)*(2+v*.12);if(v>2){const k=1-cl(v*.011,.03,.22);p.vx*=k;p.vz*=k;p.r+=Math.sign(dd||1)*-.10;this.stat.junk++;this.emit('bump',{v,d:dd,what:q.k});if(this.play.junk)this.play.junk(this,q,v);}}
   else if(q.was>0&&ds<-L2&&q.vs<p.spd-4){q.was=-1;if(Math.abs(dd)<W2+1.0){this.stat.dodge++;this.emit('miss',{side:Math.sign(dd||1)});}}}
  if(this.junk.length&&this.junk[0].s<p.s-60)this.junk.shift();}
}
