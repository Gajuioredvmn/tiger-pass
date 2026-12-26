// 每一章不一樣的追法。hunt.js 是底，這裡只寫「這一章哪裡不同」。只有規則，不碰畫面
import {Heavy,NOSE,TAIL,WIDE,AX} from './heavy.js';import {thin} from './play-thin.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** 被擠開的那台車：往旁邊滑 u 公尺／秒，慢慢停；滑到山壁或護欄就撞上去 */
export const SHOVE={base:1.25,k:.72,max:4.6,fade:1.20,lean:3.1,min:.95,again:.70};
/** 撞牆一次傷多少。u：撞上去有多快 */
export const slamBite=u=>cl(.060+.034*u,.09,.235);
export const PLAY={
 /** 第二章　顆星：車尾焊了鐵架，撞不壞。並排、把他往山壁擠，撞一次牆掉一兩個桶子，最後翻車 */
 cushion:{
  init(H){H.cargo=8;H.u=0;H.ud=1;H.slamT=-9;H.sway=0;H.swayV=0;H.lay=0;H.stat.slam=0;H.told=0;},
  /** 並排的時候他不加速也不煞車，兩台車才擠得起來 */
  pace(H,g,gap){const p=H.R.p,r=H.R.r;return Math.abs(gap)<5&&p.spd>8?g*cl(p.spd/Math.max(r.spd,5),.90,1.10):g;},
  /** 碰到了。撞車尾：鏗一聲，自己痛。撞側面：把他推出去 */
  contact(H,h,fresh){const R=H.R,p=R.p,r=R.r,th=R.t.th_(r.s),side=h.nx===undefined?0:-h.nx*Math.sin(th)+h.nz*Math.cos(th);
   if(Math.abs(side)>.60||Math.abs(p.s-r.s)<2.7&&h.nx===undefined){const dir=Math.sign(side||(r.d-p.d))||1;H.shoveBy((fresh?SHOVE.base+SHOVE.k*h.v:.10*h.v)*(H.d>0?1.35:1),dir);return fresh?.008+.10*cl(h.v*.02,0,.12):0;}
   if(fresh&&r.s>p.s){H.stat.clang=(H.stat.clang||0)+1;H.crush(p,h,cl(h.v*.05,.02,.25));H.emit('clang',{v:h.v,x:h.x,z:h.z,n:H.stat.clang});}return fresh?.01:0;},
  /** 每一步：推力、撞牆、車身搖晃 */
  step(H,dt,touching){const R=H.R,r=R.r,p=R.p,T=R.t;
   // 貼著他一直壓，也推得動
   if(H.on&&touching&&Math.abs(p.s-r.s)<3.4){const dir=Math.sign(r.d-p.d)||1;H.shoveBy(SHOVE.lean*dt,dir);}
   if(H.u>0){const right=H.ud>0,th=T.th_(r.s),q=H.u*dt*H.ud;r.x-=Math.sin(th)*q;r.z+=Math.cos(th)*q;H.u-=H.u*SHOVE.fade*dt;if(H.u<.12)H.u=0;
    const room=T.lim(r.s,right)-(r.d*H.ud+r.sp.W/2+Math.abs(Math.sin(r.psi-th))*r.sp.L*.42);
    if(room<.06&&H.u>SHOVE.min&&H.t-H.slamT>SHOVE.again){PLAY.cushion.slam(H,H.u+.22*Math.max(0,Math.abs(r.spd*Math.sin(r.psi-th))),right);}}
   // 他想擠你卻撲空，自己去撞牆
   const M=H.mv;if(H.on&&M.k==='swipe'&&M.wait<=0&&M.t<.10&&!M.done&&H.t-H.touch>.7){M.done=1;const right=M.to>0,room=T.lim(r.s,right)-(r.d*M.to+r.sp.W/2);if(room<.8&&Math.abs(r.s-p.s)>4){H.emit('own',{});PLAY.cushion.slam(H,2.6,right);}}if(M.k!=='swipe')M.done=0;
   // 車高、貨又重：一碰就晃
   H.swayV+=(-H.sway*62-H.swayV*3.4)*dt+(cl(r.ay||0,-9,9)*.010)*dt*60*.05;H.sway=cl(H.sway+H.swayV*dt,-.26,.26);},
  slam(H,u,right){const R=H.R,r=R.r,T=R.t,s=r.s,d=(right?1:-1)*T.lim(s,right),o=T.pos(s,d,0,{});H.slamT=H.t;H.stat.slam++;H.stat.wall++;const v=Math.min(6.5,u);H.u=.7;H.ud=right?-1:1;H.swayV+=(right?1:-1)*(.9+.42*v);const k=1-cl(.018*v,.03,.10);r.vx*=k;r.vz*=k;H.emit('slam',{v,x:o.x,z:o.z,y:o.y,right,ty:T.typeAt(s,right),n:H.stat.slam});
   if(H.on){const n=Math.min(H.cargo,v>3.1?2:1);if(n){H.cargo-=n;H.spill(n,right);}H.hurt(slamBite(v)/H.o.tough,{v:Math.max(2.5,v),x:o.x,z:o.z,wall:1});}},
  /** 剩下的桶子全部滾下來，車子側翻，躺著滑出去 */
  end(H){const n=H.cargo;H.cargo=0;if(n)H.toss({k:'drum',n,at:0});},
  tip:1,
 },
 /** 第三章　貼庫：兩台砂石車一前一後夾你，前面那台一直擋，後面那台一直頂。彎裡面他轉不過來，內側會空出來，從那裡鑽過去；
  *  鑽過去以後他煞車燒掉，跟在你後面往下衝，到了左彎直接衝出護欄。H.hp 是你自己的車 */
 rail:{mine:true,
  begin(H){const R=H.R,T=R.t,o=H.o,p=R.p,s=o.from||T.start+30;R.phase='race';R.time=0;p.reset(s,1.7,12);const A=H.A=R.r.heavy||new Heavy(R.r),B=H.B=R.extra[0].heavy||new Heavy(R.extra[0]);A.put(s+o.lead,1.6,12);B.put(Math.max(8,s-120),1.6,0);B.gone=true;for(const c of[p,R.r,R.extra[0]]){c.launch=0;c.ev.length=0;}
   R.ev.length=0;R.mistake=true;p.cruise=false;R.lead=1;H.clock=99;H.q={see:1.7,seeB:1.7,rush:6.5,hit:-9,brake:7,dumps:0,dumpAt:9,pin:0,out:0,corner:null,push:0,told:0,near:9,line:1.6,wide:0,turn:0,tries:0};H.gate=null;H.edge=o.edge;H.stat.pass=0;},
  /** 離路斷掉的地方還有幾公尺 */
  left(H){return Math.max(0,H.edge-H.R.p.s);},
  /** 你的車受傷。x 多少、v 多重、k 怎麼傷的 */
  harm(H,x,h,k){if(!H.on)return;x*=(1-.10*Math.min(3,H.o.help||0));/* 已經鑽過去了：只剩他在後面怪叫，不會輸在最後這一段 */if(H.q.out)x=Math.min(x,Math.max(0,H.hp-.07));H.hp=Math.max(0,H.hp-x);if(h&&Number.isFinite(h.x+h.z))H.crush(H.R.p,h,x*1.5);H.emit('harm',{how:k,d:x,hp:H.hp,v:h?h.v:0,x:h?h.x:undefined,z:h?h.z:undefined});if(H.hp<=0)H.lose('wreck');},
  /** 碰到前面那台（hunt.js 的 step 會叫） */
  contact(H,h,fresh){const A=H.A,p=H.R.p,q=H.q;if(!fresh)return 0;const behind=p.s<A.tail+1.2;if(q.out)PLAY.rail.harm(H,cl(.05+.012*h.v,.05,.13),h,'ram');else if(behind)PLAY.rail.harm(H,cl(.006*h.v+.0016*h.v*h.v,0,.16),h,'tail');else PLAY.rail.harm(H,.020,h,'side');return 0;},
  /** 碰到後面那台 */
  touch(H,c,h){const q=H.q;if(h.v<.6||H.t-q.hit<.8||!H.on)return;q.hit=H.t;PLAY.rail.harm(H,cl(.050+.010*h.v,.05,.15),h,'ram');},
  /** 兩台砂石車這一步怎麼開 */
  drive(H,dt){const R=H.R,T=R.t,p=R.p,A=H.A,B=H.B,q=H.q,o=H.o,rnd=R.ai.rnd.bind(R.ai);
   if(H.phase==='stop'||H.phase==='held'){A.step(dt,0,A.d);if(!B.gone)B.step(dt,0,B.d);return;}
   const kAt=s=>T.at(T.k,s);let km=0;for(let i=0;i<34;i+=5)km=Math.max(km,Math.abs(kAt(A.s+i)));const pn=p.s+2.15,pt=p.s-2.2,g1=A.tail-pn,g2=pt-B.nose,k8=kAt(A.s+9),k2=kAt(A.s+1),lost=H.phase==='lost';
   // ================ 還沒翻臉 ================
   if(H.phase==='chase'){A.step(dt,Math.min(15+cl((70-g1)*.16,0,8),Math.sqrt(8/Math.max(.004,km))),1.7,{side:1.2,go:4});if(g1<24||H.t>19){H.phase='fight';H.seenAt=H.t;B.gone=false;B.put(Math.max(8,p.s-58),1.4,Math.max(14,p.spd+5));q.rush=6.5;q.brake=8.5;H.emit('trap',{at:H.t});}return;}
   // ================ 後面那台 ================
   if(!B.gone){let v,d=q.seeB+=(p.d-q.seeB)*Math.min(1,dt/.7);const opt={go:7.5,stop:8.5,side:2.2};
    if(q.out||lost){/* 前面那台被你超過去，他就不追了 */v=q.out&&H.t-q.out>1.2?0:B.v;opt.stop=3.2;if(pt-B.nose>130)B.gone=true;}
    else{q.rush-=dt;const straight=Math.abs(kAt(p.s))<.010&&km<.016;
     if(q.push>0){/* 衝的速度是照前面那台算的：你往前貼上去，或是閃到旁邊，他就撲空 */q.push-=dt;v=g2<-1.5?p.spd-3:q.pv;opt.go=11;if(H.t-q.hit<.25)q.push=0;if(q.push<=0){q.rush=(4.4+3.4*rnd())*(1+.22*(o.help||0));if(H.t-q.hit>1.6)H.emit('dodge',{});}}
     else if(q.horn>0){/* 先按喇叭：聽到就往前躲 */q.horn-=dt;v=p.spd+cl((g2-5.5)*.9,-6,5);if(q.horn<=0){q.push=1.45;q.pv=A.v+6.4;}}
     else{v=p.spd+cl((g2-(H.t-q.hit<2.6?12:7.5))*.9,-6.5,6.5);if(q.rush<=0&&straight&&g2<9.5&&g2>3&&!q.dump&&!(q.brk>0)&&g1<16){q.horn=.85;H.emit('horn',{});}}
     v=cl(v,0,42);}
    const lim=B.room(B.s,d>0);B.step(dt,v,cl(d,-Math.max(.3,lim),Math.max(.3,lim)),opt);}
   // ================ 前面那台：你還在他後面 ================
   if(!q.out){/* 一開始守得很緊，過幾個彎就顧不來了 */const G=q.guard=Math.max(cl(2-.5*(q.bend||0)-.25*(o.help||0),0,1),cl((15-3*(o.help||0)-(H.t-H.seenAt))*.5,0,1));q.see+=(p.d-q.see)*Math.min(1,dt/(.42-.14*G+.07*(o.help||0)));let v=Math.min(24.5,Math.sqrt(8.6/Math.max(.0045,km))),d=q.see,side=2.4+.9*G,stop=7;if(g1>18)v*=1-.32*sm(18,40,g1);if(lost)v*=.8;const by=g1<.4;/* 你的車頭已經過了他的車尾 */
    // 踩煞車嚇你
    q.brake-=dt;if(q.brk>0){q.brk-=dt;v=Math.min(v,A.v-9);stop=7.5;if(q.brk<=0)q.brake=6+4.5*rnd();}else if(q.brake<=0&&g1>4&&g1<13&&km<.012&&!q.dump&&!q.horn&&!(q.push>0)&&!by){q.brk=.80;H.emit('brake',{});}
    // 倒石頭：車斗舉起來，車子沒辦法亂擺，旁邊就空了
    q.dumpAt-=dt;if(q.dump){q.dump+=dt;const u=q.dump;A.tilt=.66*sm(0,1.5,u)*(1-sm(3.4,5.2,u));A.gate=u>.75&&u<4.3?.30:0;if(u>.95&&u<2.7){q.pour=(q.pour||0)+dt*8.5;while(q.pour>1){q.pour-=1;PLAY.rail.rock(H,rnd);}A.load=Math.max(.12,A.load-dt*.26);}d=q.dumpD;side=.9;v=Math.min(v,20);if(u>5.3){q.dump=0;A.tilt=A.gate=0;q.dumpAt=17+6*rnd();}}
    else if(q.dumpAt<=0&&q.dumps<2&&g1>3&&g1<20&&!by&&PLAY.rail.flat(T,A.s,120)){q.dump=1e-3;q.dumps++;q.dumpD=A.d>0?A.room(A.s,true)-.2:-(A.room(A.s,false)-.2);H.emit('dump',{side:q.dumpD>0?-1:1});}
    // 彎：車身太長，要先往外擺才轉得進去
    if(!q.dump){const kb=Math.abs(k8)>.0085?k8:Math.abs(k2)>.0068?k2:0;if(kb){if(q.wide!==Math.sign(kb)&&H.t-(q.bendT||-9)>2)q.bend=(q.bend||0)+1;q.bendT=H.t;q.wide=Math.sign(kb);q.wideT=.45;}else if((q.wideT=(q.wideT||0)-dt)<=0)q.wide=0;if(q.wide){d=-q.wide*(A.room(A.s,q.wide<0)-.10)*(1-G)+cl(q.see,-3.4,3.4)*G;side=by?1.4:2.6+.6*G;}}
    // 你已經在他旁邊：往你那邊壓
    if(by){const e=Math.sign(p.d-A.c.d)||1,L=T.lim(A.s,e>0);d=e*(L-WIDE-p.sp.W-.42);if(e*d<e*A.d-.1&&false)d=A.d;side=q.dump?.4:(q.wide?.60+.3*(q.wide===e?0:1):1.30)+1.3*G;if(!q.side){q.side=e;q.tries++;}
     /* 貼庫：被壓在護欄上 */const pr=e*p.d+p.sp.W/2,wall=L-pr,gapA=e*(p.d-A.c.d)-p.sp.W/2-WIDE;if(wall<.28&&gapA<.34){q.pin+=dt;if(!q.pinned){q.pinned=1;H.emit('pin',{side:e});}if((q.pinT=(q.pinT||0)-dt)<=0){q.pinT=.22;PLAY.rail.harm(H,.030,{v:3,x:p.x-Math.sin(p.psi)*e*.8,z:p.z+Math.cos(p.psi)*e*.8},'pin');}}else if(wall>.7||gapA>.8)q.pinned=0;}
    else{q.side=0;q.pinned=0;}
    const m=A.room(A.s,d>0);A.step(dt,v,cl(d,-Math.max(.2,m),Math.max(.2,m)),{side,stop,go:4.5,quick:q.wide?2.8:3.8});
    // 哪一邊空出來、夠不夠一台車過
    PLAY.rail.look(H,p,A,q);
    if(pt>A.nose+.7){/* 鑽過去了 */q.out=H.t;q.brk=0;q.dump=0;H.stat.pass=1;H.gate=null;H.emit('past',{hp:H.hp});q.corner=PLAY.rail.bend(T,p.s+(o.flee||400),o.last||T.finish-160);}return;}
   // ================ 他在你後面，煞車燒掉了 ================
   {const u=H.t-q.out,C=q.corner,ga=pt-A.nose,near=C.s-A.s;q.see+=(p.d-q.see)*Math.min(1,dt/.55);if(q.dump===0&&A.tilt>0)A.tilt=Math.max(0,A.tilt-dt*.5);
    q.surge=(q.surge||0)+dt;let v=Math.max(19,p.spd+cl((ga-(q.surge%3.2<1.3?-1:5))*1.1,-3,11));if(near<110)v=Math.min(v,Math.max(21,p.spd+cl((ga-13)*.7,-9,4)));/* 快到彎了，留一點距離給鏡頭 */if(near<45)v=Math.min(v,24);if(lost)v=0;v=Math.min(v,50);
    if(!q.fade&&u>2.2){q.fade=1;H.emit('fade',{});}if(q.fade&&!q.scream&&near<46){q.scream=1;H.emit('scream',{});}
    let d=q.see*.8;if(near<40)d+=(1.2-d)*sm(40,8,near);if(!A.off&&near<=0){A.leave(o.stay||5.2);H.emit('straight',{});}
    A.step(dt,v,d,{go:u<.7?3:near<110?4:17,stop:near<110?11:6,side:2.6});if(A.off&&A.off.hit&&H.on){H.halt();const w=A.off.w;H.emit('bust',{v:A.off.v0,x:w[0],y:w[1],z:w[2],s:A.off.s,wall:1});H.emit('crack',{x:w[0],y:w[1],z:w[2],s:A.off.s,v:A.off.v0});}}},
  /** 前面這一段夠不夠直 */
  flat(T,s,n){for(let i=0;i<n;i+=8)if(Math.abs(T.at(T.k,s+i))>.0075||T.typeAt(s+i,true)==='tunnel')return false;return true;},
  /** 下一個右邊是海的左彎：從哪裡開始轉不過去 */
  bend(T,from,to){let best=null;for(let s=from;s<to;s+=2){const k=T.at(T.k,s);if(k<-.0095){let m=s,e=s;while(e<s+70){if(T.at(T.k,e)<T.at(T.k,m))m=e;e+=2;}const ty=T.typeAt(m,true);if((ty==='pipe'||ty==='rail')&&T.typeAt(m+12,true)!=='tunnel'&&T.typeAt(m-24,true)!=='tunnel'){let a=m;while(a>s-60&&T.at(T.k,a)<-.0045)a-=1;return{s:a+4,m,k:T.at(T.k,m)};}s=e+20;}}return best||{s:Math.min(to,from+80),m:Math.min(to,from+90),k:-.01};},
  /** 一顆石頭從車斗滾出來 */
  rock(H,rnd){const A=H.A,c=A.c;H.junk.push({k:'rock',s:A.tail-.4-rnd()*.6,d:c.d+(rnd()-.5)*2.0,vs:A.v*(.30+.34*rnd()),vd:(rnd()-.5)*3.4,t:0,a:rnd()*6,w:0,y:1.0+.5*rnd(),vy:-.6-1.2*rnd(),z:.55+.75*rnd(),life:0,gone:0,was:1});},
  junk(H,q,v){PLAY.rail.harm(H,cl(.012+.0022*v,.015,.05),null,'rock');},
  /** 空檔在哪一邊。side 右 1 左 -1，k 多空 0..1 */
  look(H,p,A,q){const T=H.R.t,s=A.s-AX-2;let b=null;for(const e of[1,-1]){const w=T.lim(s,e>0)-(e*A.c.d+WIDE)-p.sp.W,k=sm(.75,2.0,w);if(k>.05&&(!b||k>b.k))b={side:e,k,w};}const g1=A.tail-(p.s+2.15),want=b&&(q.wide&&b.side===q.wide&&q.guard<.6||q.dump)?b.k:0;const G=H.gate||(H.gate={side:0,k:0});const go=want*(1-sm(26,40,g1));if(go>.05&&G.side!==b.side){if(G.k<.08)G.side=b.side;else{G.k=Math.max(0,G.k-.02);return;}}G.k+=(go-G.k)*.06;G.d=b?b.side*(T.lim(s,b.side>0)-.4-p.sp.W/2-b.w*.35):0;if(G.k>.55&&!q.shown){q.shown=1;H.emit('open',{side:G.side});}if(G.k<.15)q.shown=0;},
  /** 輸在哪裡：車子散了，或是被推到路斷掉的地方 */
  rule(H){if(H.on&&!H.q.out&&PLAY.rail.left(H)<=0)H.lose('edge');},
 },
 /** 第四章　薄切：play-thin.js */
 thin,
};
