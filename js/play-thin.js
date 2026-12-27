// 第四章　薄切：載著失溫的人下山。煞車、方向一急，他就晃；晃得越兇，脈搏掉得越快，時間也一直在掉。
// 冰在哪裡，聽眾會打電話到電台講。後面有一台不開燈的黑車。最後前面是一台鏟雪車，只剩一條縫。只有規則，不碰畫面
import {Heavy,NOSE,TAIL,WIDE,AX} from './heavy.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** 想調難度，改這張表。
 *  last 什麼都不做，幾秒會撐不住　free 晃到這樣以下不算（公尺／秒平方）　k 超過的部分每秒扣多少　wall 撞牆一次扣多少　calm 開得穩的時候每秒回多少
 *  call 喊他一聲：幾秒內回多少　berm 路邊堆起來的雪有多寬、多深　wake 回不來的話，從檢查點再開始時的脈搏 */
export const THIN={last:285,free:4.4,k:.0056,wall:[.045,.014],calm:.0042,call:[2.2,.155],wake:.80};
/** 螢幕上的脈搏。失溫的人心跳很慢：1 是五十二下，0 是二十六下 */
export const pulse=h=>26+26*cl(h,0,1);
export const thin={mine:true,
 begin(H){const R=H.R,T=R.t,o=H.o,p=R.p,i=Math.min(o.at||0,(o.cp||[]).length-1),s=i>=0&&o.cp?o.cp[i]:o.from||T.start+30;R.phase='race';R.time=0;p.reset(s,1.7,i>0?17:12);R.r.reset(Math.max(8,s-260),1.7,0);for(const c of[p,R.r]){c.launch=0;c.ev.length=0;}R.ev.length=0;R.mistake=true;p.cruise=false;R.lead=1;H.clock=99;H.hid=true;H.dark=true;{/* 雪地胎，又是山上最會開的人：同一條路，他抓得住 */const S=R.r.sp;if(!S.snow){S.snow=1;for(const k of['mu','muF','muR','aM'])if(S[k])S[k]*=1.22;R.ai.V=R.ai.line.profile(S,1,null,true);}}H.cp=Math.max(0,i);H.goal=o.goal;H.hp=i>0?THIN.wake:1;
  H.q={ax:0,ay:0,S:0,calm:0,jolt:-9,call:0,notes:(o.notes||[]).filter(n=>n.s-(n.lead||150)>s),him:'',t:0,brk:0,brakes:0,side:0,glare:0,lift:0,swap:0};H.stat.jolts=0;H.stat.smooth=0;
  const P=R.extra[0];if(P){H.P=P.heavy||new Heavy(P);H.P.put(o.plow,o.plowD??0,0);H.P.gone=true;}
  H.still=(o.still||[]).map(([s1,d1,a,L,W])=>{const f=T.pos(s1,d1,0,{}),th=f.th+a;return{s:s1,d:d1,x:f.x,z:f.z,psi:th,L,W,hit:-9};});
  H.junk.length=0;for(const[k,s1,d1]of o.men||[])H.junk.push({k,s:s1,d:d1,vs:0,vd:0,t:0,a:0,w:0,y:0,vy:0,life:0,gone:0,was:1,still:1,i:H.junk.length});},
 /** 你的車（車上那個人）受了多少。how：晃 sway、撞牆 wall、撞車 car、撞雪堆 snow、撞雪人 man */
 harm(H,x,how,v,at){if(!H.on)return;x*=1-.12*Math.min(3,H.o.help||0);H.hp=Math.max(0,H.hp-x);if(how!=='drain'){H.emit('jolt',{how,v,d:x,x:at&&at.x,z:at&&at.z});if(at&&how!=='sway')H.crush(H.R.p,at,x*1.6);H.stat.jolts++;}if(H.hp<=0)H.lose('faint');},
 /** 喊他一聲。一場三次 */
 call(H){const q=H.q;if(!H.on||q.call>0||H.n<1)return false;H.n--;q.call=THIN.call[0];H.emit('call',{n:H.n});return true;},
 contact(H,h,fresh){if(fresh)thin.harm(H,cl(.02+.009*h.v,.02,.085),'car',h.v,h);return 0;},
 touch(H,c,h){const q=H.q;if(h.v<.5||H.t-(q.hitP||-9)<.7||!H.on)return;q.hitP=H.t;thin.harm(H,cl(.10+.018*h.v,.10,.24),'car',h.v,h);},
 junk(H,j,v){thin.harm(H,cl(.012+.0012*v,.015,.042),j.k==='man'?'man':'snow',v);},
 /** 每一步：晃、冷、撞、喊 */
 step(H,dt){const R=H.R,T=R.t,p=R.p,q=H.q,o=H.o;if(!H.on)return;q.t+=dt;
  const k=Math.min(1,dt/.45);q.ax+=(p.ax-q.ax)*k;q.ay+=(p.ay-q.ay)*k;const S=Math.hypot((p.ax-q.ax)*.8,p.ay-q.ay);q.S+=(S-q.S)*Math.min(1,dt*10);
  let d=dt/THIN.last;const over=Math.max(0,S-THIN.free);d+=over*THIN.k*dt;if(S<1.7&&p.spd>12.5){q.calm+=dt;if(q.calm>1.3){d-=THIN.calm*dt+dt/THIN.last;H.stat.smooth+=dt;}}else if(S>2.6)q.calm=0;
  if(q.call>0){q.call-=dt;d-=THIN.call[1]/THIN.call[0]*dt;}
  H.hp=Math.min(1,H.hp);if(d>0)thin.harm(H,d,'drain');else H.hp=Math.min(1,H.hp-d);if(!H.on)return;
  // 晃得很兇的那一下：畫面和聲音要知道
  if(q.S>7.2&&H.t-q.jolt>1.4){q.jolt=H.t;H.stat.jolts++;H.emit('jolt',{how:'sway',v:q.S,d:0});}
  for(const e of R.ev)if(e.t==='wall'&&!e.w&&e.v>.6&&!e.told){e.told=1;if(H.t-(q.wallT||-9)>.45){q.wallT=H.t;thin.harm(H,cl(THIN.wall[0]+THIN.wall[1]*e.v,.05,.22),'wall',e.v,{x:e.x,z:e.z});}}
  // 路上不會動的車（擋在路中間的遊客的車）：長方形對長方形
  for(const b of H.still){if(Math.abs(b.s-p.s)>9)continue;const c=Math.cos(b.psi),n=Math.sin(b.psi),dx=p.x-b.x,dz=p.z-b.z,lx=dx*c+dz*n,lz=-dx*n+dz*c,a=p.psi-b.psi,hx=Math.abs(Math.cos(a))*p.sp.L/2+Math.abs(Math.sin(a))*p.sp.W/2+b.L/2,hz=Math.abs(Math.sin(a))*p.sp.L/2+Math.abs(Math.cos(a))*p.sp.W/2+b.W/2,ox=hx-Math.abs(lx),oz=hz-Math.abs(lz);if(ox<=0||oz<=0)continue;
   /* 從重疊最少的那一邊推出來 */const ex=oz<ox?0:Math.sign(lx)||1,ez=oz<ox?Math.sign(lz)||1:0,pen=Math.min(ox,oz),wx=ex*c-ez*n,wz=ex*n+ez*c;p.x+=wx*pen;p.z+=wz*pen;const vn=p.vx*wx+p.vz*wz;if(vn<0){p.vx-=wx*vn*1.15;p.vz-=wz*vn*1.15;p.vx*=.94;p.vz*=.94;if(H.t-b.hit>.6){b.hit=H.t;thin.harm(H,cl(.07-.018*vn,.07,.24),'car',-vn,{x:p.x-wx*.9,z:p.z-wz*.9});}}}
  // 路邊堆起來的雪：軟的，會吃掉速度，也會晃
  for(const[a,b,w]of o.berm||[]){if(p.s<a||p.s>b)continue;for(const right of[true,false]){const e=right?1:-1,L=T.lim(p.s,right)-w*sm(a,a+16,p.s)*sm(b,b-16,p.s),pr=e*p.d+p.sp.W/2+Math.abs(Math.sin(p.beta||0))*p.sp.L*.4,over=pr-L;if(over>0){const th=T.th_(p.s),n=Math.min(1,over/.7);p.vx+=Math.sin(th)*e*n*26*dt;p.vz-=Math.cos(th)*e*n*26*dt;const kk=1-n*1.5*dt;p.vx*=kk;p.vz*=kk;q.snow=(q.snow||0)+dt;if(H.t-(q.snowT||-9)>.9&&p.spd>6){q.snowT=H.t;thin.harm(H,.028,'snow',p.spd*.2,{x:p.x-Math.sin(th)*e*.8,z:p.z+Math.cos(th)*e*.8});}}}}
  // 電台：聽眾打電話來報哪裡結冰
  while(q.notes.length&&p.s>q.notes[0].s-(q.notes[0].lead||150)){const n=q.notes.shift();H.emit('note',{n});}
  if(o.cp)while(H.cp+1<o.cp.length&&p.s>=o.cp[H.cp+1]){H.cp++;H.emit('cp',{i:H.cp});}},
 // ---------------- 黑車、鏟雪車 ----------------
 /** 叫一台有煞車有油門的車跑多快：D 的「油門開多大」要換算 */
 pace(D,r,v){const top=Math.max(6,D.vt(r.s+r.spd*.55,1));return cl((v/top)*(v/top)/D.lv.c,.02,1.35);},
 drive(H,dt){const R=H.R,T=R.t,p=R.p,r=R.r,D=R.ai,q=H.q,o=H.o,P=H.P,gap=r.s-p.s;
  if(P){if(P.gone){if(H.on&&p.s>o.plow-250&&!q.plowed){q.plowed=1;P.gone=false;P.put(o.plow,o.plowD??0,5.2);H.emit('plow',{});}}
   else{/* 走走停停，左右慢慢擺：兩邊的縫輪流變大變小 */q.pt=(q.pt||0)+dt;const v=H.phase==='chase'||H.phase==='fight'?5.4+.7*Math.sin(q.pt*.7):0,w=(o.plowW??.62)*Math.sin(q.pt*.82+.6);P.step(dt,v,(o.plowD??0)+w,{go:1.2,stop:1.6,side:.9,quick:1.4});thin.slit(H,p,P,q);if(p.s-2.2>P.nose+1&&!q.thru){q.thru=H.t;H.slot=null;H.emit('thru',{hp:H.hp});}if(p.s-P.nose>150)P.gone=true;}}
  if(H.hid){r.vx=r.vz=0;r.spd=0;r.ev.length=0;if(H.on&&o.him&&p.s>o.him&&!q.him){/* 沒開燈，從後面貼上來 */H.hid=false;q.him='stalk';q.ht=0;r.reset(Math.max(T.start,p.s-48),1.2,p.spd+7);r.ev.length=0;D.off=D.offT=0;D.t=0;H.emit('shadow',{});}return;}
  if(!q.him)return;q.ht+=dt;const line=D.lat(r.s+r.spd*.45),room=e=>T.lim(r.s+r.spd*.4,e>0)-r.sp.W/2-.45;let v=p.spd,off=null;D.block=0;D.side=0;D.mist=null;let kn=0;for(let i=0;i<75;i+=6)kn=Math.max(kn,Math.abs(T.at(T.k,r.s+i)));
  if(q.him==='stalk'){/* 跟在後面，不出聲。貼近了才打遠燈 */const want=q.glare?7.5:11;v=p.spd+cl((-gap-want)*.55,-6,gap<-45?17:10);off=p.d*.6+line*.4;if(gap>-16&&!q.glare){q.near=(q.near||0)+dt;if(q.near>1.6){q.glare=1;H.dark=false;H.emit('beam',{});q.bt=H.t;}}if(q.glare&&H.t-q.bt>5.5&&kn<.010&&gap>-13){q.him='pass';q.ht=0;q.side=T.lim(p.s,true)-p.d>T.lim(p.s,false)+p.d?1:-1;H.emit('swing',{side:q.side});}}
  else if(q.him==='pass'){v=p.spd+9;off=p.d+q.side*(r.sp.W+.75);if(kn>.016&&gap<-3){v=p.spd-2;off=null;q.him='stalk';q.bt=H.t-2.5;}else if(gap>-6.5&&gap<4&&Math.abs(r.d-p.d)<r.sp.W+.45){/* 你往他那邊靠：他收油讓開，不會撞上來 */v=gap<1?p.spd-6:p.spd+11;off=r.d+q.side*1.6;if(gap<-4.6){q.him='stalk';q.bt=H.t-3;}}if(gap>8.5){q.him='block';q.ht=0;q.brk=0;q.nb=2.0;H.emit('ahead',{});}}
  else if(q.him==='block'){/* 在你前面，慢慢把你壓下來。煞車燈一亮，你跟著急煞，車上的人就晃 */const want=11;v=p.spd+cl((want-gap)*.6,-5,7);q.nb-=dt;if(q.brk>0){q.brk-=dt;v=Math.min(v,p.spd-8);if(q.brk<=0)q.nb=3.4+2.4*D.rnd();}else if(q.nb<=0&&gap<17&&gap>5&&q.brakes<(o.brakes??4)&&kn<.022){q.brk=.75;q.brakes++;H.emit('brake',{n:q.brakes});}q.see=(q.see||0)+(p.d-(q.see||0))*Math.min(1,dt/.9);off=q.see*.75;if(gap<-1.5){q.him='tail';q.ht=0;H.emit('behind',{});}if(p.s>o.plow-330||q.ht>o.hold){v=p.spd+14;if(gap>60||p.s>o.plow-120){q.him='ditch';}}}
  else if(q.him==='tail'){/* 被你超回去了：又貼在後面 */v=p.spd+cl((-gap-6.5)*.6,-6,gap<-40?17:9);off=p.d*.7+line*.3;}
  if(q.him==='ditch'){/* 開到前面去等：在鏟雪車後面被堵住，讓你追上來 */v=Math.min(p.spd,P&&!P.gone?cl((P.tail-r.s-9)*.8,0,24):18);if(gap<-1.5){q.him='tail';q.ht=0;}}
  if(P&&!P.gone&&!q.lift&&(q.him==='tail'||q.him==='stalk')&&p.s>P.tail-26){/* 他可以頂你。他放掉油門了 */q.lift=H.t;H.emit('lift',{gap});}
  if(q.lift){v=cl(5-(H.t-q.lift)*.6,0,6);off=0;H.dark=false;}
  if(H.phase==='stop'||H.phase==='held'||H.phase==='lost')v=0;
  D.gain=thin.pace(D,r,Math.max(0,v));D.ease=0;D.offT=off===null?0:cl(cl(off,-room(-1),room(1))-line,-5,5);const J=D.step(dt,p);if(r.spd>v+1.2){J.thr=0;J.brk=Math.max(J.brk,cl((r.spd-v)*.10,.1,q.brk>0?.7:.5));}if(v<1&&r.spd<1.5)J.hold=true;r.step(dt,J);if(H.on&&gap<-20&&(q.him==='stalk'||q.him==='tail')&&r.spd<v-1&&r.spd>6){const k=1+Math.min(.16,(-gap-20)*.004)*dt;r.vx*=k;r.vz*=k;}
  /* 只從外面看得到的光：遠燈照進後照鏡 */q.glow=q.glare&&!q.lift&&gap<-2&&gap>-40?sm(-40,-8,gap):0;},
 /** 鏟雪車旁邊的縫：哪一邊比較寬、夠不夠過 */
 slit(H,p,P,q){const T=H.R.t,s=P.s-AX,W=p.sp.W;let b=null;const bw=(H.o.berm||[]).reduce((m,[a,e,w])=>s>a&&s<e?Math.max(m,w):m,0);for(const e of[1,-1]){const w=T.lim(s,e>0)-bw-(e*P.c.d+(H.o.blade??1.72))-W;if(!b||w>b.w)b={side:e,w};}const g1=P.tail-(p.s+2.15),G=H.slot||(H.slot={side:b.side,k:0,w:b.w});if(b.side!==G.side&&b.w>G.w+.25||G.k<.05)G.side=b.side;const w=T.lim(s,G.side>0)-bw-(G.side*P.c.d+(H.o.blade??1.72))-W;G.w=w;G.k+=((g1<70&&p.s<P.nose?1:0)-G.k)*.05;G.ok=w>.45;G.d=G.side*(T.lim(s,G.side>0)-bw-W/2-w*.5);},
 /** 到了 */
 rule(H){if(H.on&&H.R.p.s>=H.goal){H.halt();H.emit('bust',{arrive:1,s:H.R.p.s,v:H.R.p.spd,x:H.R.p.x,z:H.R.p.z});}},
 /** 停車的時候停在哪裡（hunt.js 的 feet）：路上第幾公尺、離中線多遠 */
 park:H=>[H.goal+(H.o.stop??34),H.o.stopD??1.9]};
