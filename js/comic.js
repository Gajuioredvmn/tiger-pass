// 漫畫: the race that was just driven, drawn as a book. storyboard.js decides what is told, shots.js where the lens stands, inkpass.js draws, lettering.js writes.
// This file turns the pages: each picture lives for a moment, dries, and the next one begins on the beat of the music.
import * as T from '../lib/three.module.min.js';
import {InkPass,STYLE} from './inkpass.js';import {write,search,cut} from './storyboard.js';import {SHOTS,CLOSE,gateOf,lens,corners,room} from './shots.js';import * as W from './lettering.js';import {Player} from './replay.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},pop=t=>t>=1?1:1+.42*Math.pow(1-t,3)*Math.cos(t*5);
/* the second colour of a cover, by the hour */const TINT={day:[.42,.76,.90,1],dusk:[.98,.58,.20,1],night:[.23,.30,.62,1]};
/* what a picture of hands and feet sounds like */const KNOCK={brake:'brake',clutch:'stomp',out:'click',toe:'stomp',slam:'gear',gas:'roar'};
/* the stage is lit like a studio, whatever the hour */const STAGE={key:.55,tone:[2.7,.05,.17,.80],cut:[0,1,2.4,1]};
const MAXW=2560,H=s=>{const e=document.createElement('div');e.innerHTML=s;return e;};
/** where a point of the world falls in a picture taken with this lens, 0..1 from the top left; null behind it */
export function project(r,asp,P){let fx=r.q.x-r.p.x,fy=r.q.y-r.p.y,fz=r.q.z-r.p.z;const l=Math.hypot(fx,fy,fz)||1;fx/=l;fy/=l;fz/=l;const U=r.up||{x:0,y:1,z:0};let rx=fy*U.z-fz*U.y,ry=fz*U.x-fx*U.z,rz=fx*U.y-fy*U.x;const m=Math.hypot(rx,ry,rz)||1;rx/=m;ry/=m;rz/=m;let ux=ry*fz-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy-ry*fx;
 const a=r.roll||0,c=Math.cos(a),s=Math.sin(a),Rx=rx*c+ux*s,Ry=ry*c+uy*s,Rz=rz*c+uz*s,Ux=ux*c-rx*s,Uy=uy*c-ry*s,Uz=uz*c-rz*s,dx=P.x-r.p.x,dy=P.y-r.p.y,dz=P.z-r.p.z,z=dx*fx+dy*fy+dz*fz;if(z<.05)return null;const k=1/Math.tan(r.fov*Math.PI/360)/z;return[.5+(dx*Rx+dy*Ry+dz*Rz)*k/asp*.5,.5-(dx*Ux+dy*Uy+dz*Uz)*k*.5,z];}
/** the part of a picture a car takes up: [x0,y0,x1,y1] */
export function area(r,asp,c){let a=1e9,b=1e9,d=-1e9,e=-1e9,n=0;for(const P of corners(c)){const q=project(r,asp,P);if(!q)continue;n++;a=Math.min(a,q[0]);b=Math.min(b,q[1]);d=Math.max(d,q[0]);e=Math.max(e,q[1]);}return n<5?null:[a,b,d,e];}
/** a lens was thought out for a picture 1.9 times as wide as high; in a narrower one it steps back a little */
const fit=(f,asp)=>asp>=1.9?f:cl(2*Math.atan(Math.tan(f*Math.PI/360)*Math.min(1.75,Math.pow(1.9/asp,.72)))*180/Math.PI,4,92);
export class Comic{
 constructor(g,host,cb={}){this.g=g;this.host=host;this.cb=cb;this.n=0;this.off=0;this.dt=0;this.auto=true;
  /* three sheets over the picture: blue pencil, what is written for good, what is just being written */for(const k of['s','a','b']){this[k]=document.createElement('canvas');host.append(this[k]);}this.cs=this.s.getContext('2d');this.ca=this.a.getContext('2d');this.cb2=this.b.getContext('2d');}
 // ---- opening and closing the book ----
 /** what only the comic needs */
 async fetch(){if(this.mine)return;const v=this.g.v,u='tex/eyes_me.webp';try{await v.fetchAll([u]);const t=await v.io().tx(u,0,1);v.r.initTexture(t);this.mine=t;}catch(e){console.warn('eyes',e);}}
 open(o){const g=this.g,v=g.v;this.o=o;this.book=write({race:g.race,rec:g.rec,S:g.S,no:o.no||1,show:o.show||1,friend:o.friend,n:o.n,old:o.old});this.pages=this.book.pages;this.tape=this.book.tape;this.used=new Set();this.T=g.t;this.ink=this.ink||new InkPass(v.r);
  g.book=this;g.dr=null;g.ts=g.bt=1;g.rf=0;g.rin=false;this.pl=g.pl=new Player(g.rec,g.race.cars);g.src=this.pl.c;g.go('replay');v.panels.clear();v.fx.clear();this.size();this.pages.forEach((P,i)=>{P.i=i;P.list=[...P.p];});this.lay();this.style=STYLE[v.wet&&v.todN!=='night'?'day':v.todN]||STYLE.day;this.go(0);return this.book;}
 close(){const g=this.g,v=g.v;if(g.book!==this)return;g.book=null;g.rin=false;v.quiet=0;v.fx.clear();this.ink.drop();if(this.small){this.small.dispose();this.tiny.dispose();this.small=null;}if(this.st){this.st.dispose();this.st=null;}v.pw=v.ph=0;v.resize(v.cw,v.ch,v.dpr);v.cut=true;this.cur=null;for(const c of[this.cs,this.ca,this.cb2])c.clearRect(0,0,this.w,this.h);}
 /** a page is as sharp as the screen, whatever the race was drawn at */
 size(){const v=this.g.v,k=Math.min(1,MAXW/(v.cw*v.dpr)),w=Math.round(v.cw*v.dpr*k),h=Math.round(v.ch*v.dpr*k);if(this.w===w&&this.h===h&&this.ink.page)return false;this.w=w;this.h=h;this.e=h/100;v.r.setSize(w,h,false);this.ink.size(v.post.rt.width,v.post.rt.height,w,h);for(const c of[this.s,this.a,this.b]){c.width=w;c.height=h;}return true;}
 /** the screen was turned: draw the page again */
 fresh(){if(!this.pages)return;const v=this.g.v;v.pw=v.ph=0;v.resize(v.cw,v.ch,v.dpr);this.w=0;this.size();this.lay();this.go(this.n,true);}
 // ---- pages ----
 /** cut every page, and note what each picture still needs */
 lay(){const w=this.w,h=this.h,x0=w*.013,y0=h*.024,aw=w-2*x0,ah=h*.884;for(const P of this.pages){P.polys=P.splash?[[[0,0],[w,0],[w,h],[0,h]]]:cut(P.name,aw/ah,.024,P.j).map(q=>q.map(([x,y])=>[x0+x*ah,y0+y*ah]));P.list.forEach((p,i)=>{p.poly=P.polys[Math.min(i,P.polys.length-1)];p.b=W.box(p.poly);p.asp=p.b.w/p.b.h;p.f=p.f||0;p.len=p.len||3;p.dur=p.len*.375;p.t=0;if(p.art==='folks')p.s=p.s||['fence','stand','ahead','leave'];if(p.art==='cover'||p.art==='end'){p.s=[].concat(p.lens||p.art);if(p.art==='end')p.f=this.g.race.winner||0;}});}this.queue=this.pages.slice(1).flatMap(P=>P.list);this.job=null;}
 go(n,still){const P=this.pages[n];if(!P)return;this.n=n;this.P=P;const w=this.w,h=this.h;
  this.ink.clear();for(const c of[this.cs,this.ca,this.cb2])c.clearRect(0,0,w,h);this.i=-1;this.cur=null;this.hold=0;this.words=[];this.sketch();this.cb.page&&this.cb.page(n,this.pages.length,P);if(still){for(let i=0;i<P.list.length;i++){this.begin(i);if(this.cur){this.cur.t=this.cur.dur-.001;this.shoot(1/60);}this.dry();}this.hold=1.2;}else this.begin(0);}
 /** the page in blue pencil, from picture i on */
 sketch(i=0){const P=this.P,c=this.cs;c.clearRect(0,0,this.w,this.h);if(!P.splash)P.list.forEach((p,j)=>j>=i&&W.pencil(c,p.poly,this.e,P.i*7+j+1));}
 turn(d){const n=this.n+d;if(n<0||n>=this.pages.length)return false;this.slide=d;this.slT=0;/* the old page is still on the glass: it is pushed aside while the new one is empty */this.cb.turn&&this.cb.turn(d);this.go(n);return true;}
 /** a tap: the picture that lives dries at once and the next one begins; on a finished page, the next page */
 tap(){if(this.slide)return;if(this.cur){this.cur.t=Math.max(this.cur.t,this.cur.dur-.02);this.hurry=1;}else if(!this.turn(1))this.cb.end&&this.cb.end();}
 beat(){return this.g.clock&&this.g.clock()?this.g.clock().h*2:.375;}
 // ---- which lens for which picture ----
 /** the search for one picture, a trial at a time */
 *seek(p){const cars=t=>{this.pl.seek(this.tape.t0+t);for(const c of this.pl.c)c.vh=c.spd>1?Math.atan2(c.vz,c.vx):c.psi;return this.pl.c;};const r=yield*search(p,{tape:this.tape,T:this.T,used:this.used,cars,say:this.o.say,look:(id,k,f,s0)=>{cars(p.at);return this.look(p,id,k,f,s0);}});if(r){Object.assign(p,r);if(p.art==='cover'&&SHOTS[r.id].sure)p.at=-1.6;}else{/* nothing left to show: words on black */p.s=null;p.art='black';}p.found=1;}
 find(p){const q=this.job&&this.job.p===p?this.job.it:this.seek(p);if(this.job&&this.job.p===p)this.job=null;while(!q.next().done);}
 /** while the cover stands, the others are looked for, a few trials a frame */
 plan(ms){const t0=performance.now(),keep=this.pl.t,cur=this.cur,poly=this.poly,g=this.g,rf=g.rf,rin=g.rin,asp=g.v.cam.aspect;let any=false;while(performance.now()-t0<ms){if(!this.job){const p=this.queue&&this.queue.shift();if(!p)break;if(p.found||!p.s)continue;this.job={p,it:this.seek(p)};}this.poly=this.job.p.poly;any=true;if(this.job.it.next().done)this.job=null;}
  if(any){this.poly=poly;this.cur=cur;g.rf=rf;g.rin=rin;g.v.cam.aspect=asp;this.pl.seek(keep);g.v.cut=true;}}
 // ---- one picture ----
 begin(i){const g=this.g,v=g.v,P=this.P,p=P.list[i];this.i=i;if(!p){this.cur=null;return;}this.poly=p.poly;p.t=0;p.dur=p.len*this.beat();p.rate=p.art==='end'||p.art==='cover'&&!(p.at>0)?1:p.big||p.art==='cover'?.45:.6;p.seed=P.i*7+i+1;this.hurry=0;
  if(p.s&&!p.id)this.find(p);if(p.art==='cover'&&!(p.at>0))p.rate=1;
  this.cur=p;g.rf=p.f;g.rin=!!(p.id&&SHOTS[p.id].seat);v.cam.aspect=p.asp;this.items=null;
  if(p.id){const a=Math.max(-3.4,p.at-p.dur*p.rate);p.from=a;this.warm(a);}
  this.sketch(i+1);
  this.compose(p);this.dirty=1;g.emit('ev',{t:'cut',k:p.art==='close'?KNOCK[p.shot]:p.id==='lever'?'gear':p.big?'boom':p.id?(p.sfx?'whoosh':'click'):'eyes',w:0});}
 /** run up to second t unseen, so that smoke hangs where it should and the way the world runs is known */
 warm(t,pre=1.25){const g=this.g,v=g.v,h=g.hooks,dt=1/30;g.hooks={};v.quiet=1;v.fx.clear();this.pl.seek(Math.max(0,this.tape.t0+t-pre));const ev=[];const n=Math.round(pre/dt);for(let i=0;i<n;i++){ev.length=0;this.pl.step(i===n-1?1/60:dt,ev);for(const e of ev)g.onEvent(e);this.dt=dt;g.draw(dt);}v.quiet=0;g.hooks=h;v.cut=true;}
 /** a small trial picture: is the car in it, and not behind a tree? true, or what is wrong with it */
 look(p,id,k,f,s0){const S=SHOTS[id];if(S.seat||S.empty||S.sure)return true;const g=this.g,v=g.v,asp=p.asp,C=this.pl.c,E={c:C[f],o:C[1-f],T:this.T,k,u:.7,s0,g:p.g,view:p.view},r=lens(id,E);r.fov=fit(r.fov,asp);
  const who=S.two?[C[f],C[1-f]]:[C[f]],A=who.map(c=>area(r,asp,c));if(A.some(a=>!a))return'behind';
  const q=A.map(a=>{const w=Math.max(0,Math.min(1,a[2])-Math.max(0,a[0]))*Math.max(0,Math.min(1,a[3])-Math.max(0,a[1]));return[w/((a[2]-a[0])*(a[3]-a[1])),w];});
  if(!S.macro&&q[0][0]<(S.two?.45:.72))return'cut off '+q[0][0].toFixed(2);if(S.two&&q[1][0]<.45)return'other cut off '+q[1][0].toFixed(2);if(S.macro&&q[0][1]<.16)return'small';if(!S.wide&&!S.two&&!S.macro&&q[0][1]<.035)return'tiny '+q[0][1].toFixed(3);
  const keep=p.id,kk=p.k,ks=p.s0,cur=this.cur,t=p.t;p.id=id;p.k=k;p.s0=s0;g.rf=f;g.rin=false;const pf=p.f;p.f=f;this.cur=p;p.t=p.dur*.7;v.cam.aspect=asp;const M=this.probe();p.t=t;p.id=keep;p.k=kk;p.s0=ks;p.f=pf;this.cur=cur;if(!M)return true;
  // how much of the box a car should fill is car
  const s=A.map(a=>{const x0=cl(a[0],0,1)*M.w|0,x1=Math.ceil(cl(a[2],0,1)*M.w),y0=cl(a[1],0,1)*M.h|0,y1=Math.ceil(cl(a[3],0,1)*M.h);let n=0,m=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){m++;if(M.d[((M.h-1-y)*M.w+x)*4]>90)n++;}return m?n/m:0;});
  const lo=S.wide?.22:S.macro?.40:.36;return s[0]<=lo?'hidden '+s[0].toFixed(2):S.two&&s[1]<=.24?'other hidden '+s[1].toFixed(2):true;}
 probe(){const g=this.g,v=g.v,post=v.post;if(!this.small){this.small=new T.WebGLRenderTarget(168,92,{type:T.HalfFloatType,depthBuffer:true});this.tiny=new T.WebGLRenderTarget(84,46,{depthBuffer:false});this.buf=new Uint8Array(84*46*4);this.sieve=this.ink.sieve();}const rt=post.rt,h=g.hooks;post.rt=this.small;this.probing=1;g.hooks={};try{this.dt=1e-3;g.draw(1e-3);}finally{post.rt=rt;this.probing=0;g.hooks=h;}this.ink.sift(this.small,this.tiny);v.r.readRenderTargetPixels(this.tiny,0,0,84,46,this.buf);return{w:84,h:46,d:this.buf};}
 /** where the lens stands now; called by the game while it draws */
 film(cam){const p=this.cur,C=this.pl.c,E={c:C[p.f],o:C[1-p.f],T:this.T,k:p.k,u:cl(p.t/p.dur,0,1),s0:p.s0,g:p.g,view:p.view},r=lens(p.id,E);cam.p=r.p;cam.q=r.q;cam.fov=fit(r.fov,p.asp);cam.roll=r.roll||0;cam.dof=[0,10];this.up=r.up||null;p.r={...r,fov:cam.fov};}
 aim(cam,cv,c){const a=SHOTS[this.cur.id].aim;cam.head(c,cv,a[0],a[1],fit(a[2],this.cur.asp),[0,10]);cam.roll=0;this.up=null;}
 hide(L){if(this.cur&&SHOTS[this.cur.id].empty)return L.map(q=>({...q,vis:false}));return L;}
 /** the cars are heard while their picture lives, and only then */
 loud(){const p=this.cur;return!!(p&&p.id&&!this.slide&&p.t<p.dur-.10&&!(SHOTS[p.id].calm>.4)&&!SHOTS[p.id].empty);}
 /** is there a scene to be drawn this frame, or only paper? */
 live(){return!!(this.cur&&this.cur.id);}
 /** the scene has just been drawn into rt: draw it again in ink */
 drawn(v){if(this.probing)return;const p=this.cur,ink=this.ink,post=v.post;ink.read(post.rt,post.U.expo.value);const night=v.todN==='night';const calm=SHOTS[p.id].calm||0,S0=this.style,style=calm>.9&&(v.wet||v.todN==='fog')?{...S0,tone:[S0.tone[0]*2.1,S0.tone[1]+.05,S0.tone[2],S0.tone[3]]}:S0;ink.draw(this.poly,{U:post.U,style,wet:v.wet?v.P?.snow?2:1:0,streak:3.3*(1/60)/Math.max(this.dt,1/900)*(1-(SHOTS[p.id].calm||0)),foc:p.foc?[p.fc?.[0]??.5,p.fc?.[1]??.5,p.foc*sm(0,.2,p.t),.42]:null,seed:p.seed,time:p.t,live:1,calm:SHOTS[p.id].calm||0,tint:p.art==='cover'?TINT[v.todN]||TINT.day:null,flash:Math.max(0,(p.flash?1:.75)*Math.exp(-p.t*(p.flash?9:22))-.02),z:p.id&&SHOTS[p.id].flat?16:SHOTS[p.id].wide?26:8,night});}
 // ---- time ----
 step(dt){const g=this.g;g.time+=dt;this.dt=0;if(this.n===0&&this.queue&&(this.queue.length||this.job))this.plan(7);if(this.slide){this.slT+=dt/.24;this.dirty=1;if(this.slT>=1)this.slide=0;}
  const p=this.cur;if(p&&!this.slide){p.t+=dt;if(p.id){const left=p.at-(this.pl.t-this.tape.t0),d=Math.min(dt*p.rate,Math.max(0,left));this.dt=Math.max(d,1e-4);if(d>0){const ev=[];this.pl.step(d,ev);for(const e of ev)g.onEvent(e);}}
   // the next one comes on the beat
   const c=g.clock&&g.clock(),wait=c&&!this.hurry?c.t%(c.h*2):0;if(p.t>=p.dur&&(this.hurry||wait<dt*1.3||wait>this.beat()-dt||p.t>p.dur+.4))this.ending=1;}
  else if(!p&&!this.slide&&this.auto){this.hold-=dt;if(this.hold<=0){if(!this.turn(1)){this.auto=false;this.cb.end&&this.cb.end();}}}}
 /** after the frame: a picture that is done dries, the next begins */
 after(){if(!this.ending)return;this.ending=0;this.dry();const P=this.P;if(this.i+1<P.list.length)this.begin(this.i+1);else{const told=this.cur&&this.cur.art==='tail';this.cur=null;if(P.tail&&!told){this.tail(P.tail);return;}this.hold=this.hurry?1.6:P.splash?1.5:1.25;}}
 /** what was written on the wet sheet goes onto the page */
 dry(){this.letter(9);this.ca.drawImage(this.b,0,0);this.cb2.clearRect(0,0,this.w,this.h);if(this.cur)this.cur.done=1;}
 /** draw and dry one picture without waiting */
 shoot(d){const p=this.cur;if(p.id){this.pl.seek(this.tape.t0+p.at-d);this.dt=d;this.pl.step(d,[]);this.g.draw(d);}else this.still(0);}
 /** hands and feet, on their own stage: the same pen draws them */
 stage(p){const v=this.g.v,M=v.panels&&v.panels.M,S=CLOSE[p.shot];if(!M||!S)return;const u=cl(p.t/p.dur,0,1),h=Math.min(640,Math.round(p.b.h)),w=Math.min(1280,Math.round(h*p.asp));if(!this.st||this.st.width!==w||this.st.height!==h){this.st&&this.st.dispose();this.st=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,samples:4});}
  Object.assign(M.D,S.D(u,p.gate||(p.gate=gateOf(p.from_||4,p.to_||3))));const c=S.c(u);M.shoot(S.set,{...c,fov:fit(c.fov,p.asp)},{rt:this.st,asp:p.asp});this.ink.read(this.st,1.15,1);this.ink.draw(this.poly,{U:v.post.U,style:STAGE,streak:0,foc:[.5,.5,.55*sm(0,.2,p.t),.50],seed:p.seed,time:p.t,live:1,flash:.75*Math.exp(-p.t*22)-.02});this.dirty=1;}
 /** no scene this frame: paper, eyes, and the page itself */
 still(){const p=this.cur;if(p&&p.art==='close')this.stage(p);if(p&&p.art==='eyes'){const v=this.g.v,pn=v.panels,mine=p.row>2&&this.mine,his=(p.row===1||p.row===2)&&pn.eyeR,k=sm(0,1,cl(p.t/p.dur,0,1)),asp=p.asp,one=asp<1.5;let r;if(his){const y=p.row===2?.5:0;r=[0,y,1,.5,2.75];}else{const q=mine?p.row-3:p.row>2?0:p.row||0;r=[0,q/3,1,1/3,2.75];}
   // a wide panel shows both eyes, a tall one comes close to one of them
   const W0=r[2],H0=r[3],a0=r[4];let w=1,h=a0/asp;if(h>1){w=1/h;h=1;}else{/* wider than the drawing */}const zoom=mix(.97,.86,k);w*=zoom;h*=zoom;const big=mine&&p.row===5,cx=one&&!big?.31:.5,cy=big?.54:.56;/* with words beside it, one eye stands clear of the balloon */const x0=cl(p.talk&&!big?(p.talk>0?.30-.32*w:.70-.68*w):cx-w/2,0,1-w),y0=cl(cy-h/2,0,1-h);this.ink.pic(this.poly,mine||(his?pn.eyeR:pn.eyeT),[r[0]+x0*W0,r[1]+y0*H0,w*W0,h*H0],{flash:.75*Math.exp(-p.t*22),seed:p.seed});this.dirty=1;}
  this.show();}
 show(){this.letter();if(this.dirty||this.live()){this.ink.blit(this.slide?this.slide*(1-sm(0,1,this.slT))*-1:0);const x=this.slide?this.slide*(1-sm(0,1,this.slT))*-100:0;this.s.style.transform=this.a.style.transform=this.b.style.transform=x?`translateX(${-x}%)`:'';this.dirty=0;}this.after();}
 // ---- writing ----
 /** decide where everything that is written on this picture goes. Nothing may cover the car */
 compose(p){const e=this.e,b=p.b,c=this.cb2,P=this.poly,keep=this.words.slice(),I=[],put=(at,w,h,x,y,f,weight=2)=>{const q=[x-w/2,y-h/2,w,h,weight+.6];keep.push(q);this.words.push(q);I.push({at,f});},at_=(w,h,pr,pad)=>W.spot(P,w,h,keep,pr,pad,[e*1.2,e*1.2,this.w-e*1.2,this.h*(this.P.splash?.97:.925)]);let car=null,his=null;if(this.P.tail&&this.i===this.P.list.length-1){/* where the two by the road will stand */const h=Math.min(e*40,b.h*.72);keep.push([this.P.i%2===0?b.x+b.w-h*1.77:b.x,b.y+b.h-h*.9,h*1.77,h*.9,.9]);}
  if(p.id&&!SHOTS[p.id].seat&&!SHOTS[p.id].empty){const C=(()=>{this.pl.seek(this.tape.t0+p.at);for(const q of this.pl.c)q.vh=q.spd>1?Math.atan2(q.vz,q.vx):q.psi;return this.pl.c;})(),r=lens(p.id,{c:C[p.f],o:C[1-p.f],T:this.T,k:p.k,u:1,s0:p.s0,g:p.g,view:p.view});r.fov=fit(r.fov,p.asp);const A=[0,1].map(i=>area(r,p.asp,C[i]));for(const i of[p.f,1-p.f]){const a=A[i];if(!a||a[2]<0||a[0]>1||a[3]<0||a[1]>1)continue;const q=[b.x+cl(a[0],0,1)*b.w,b.y+cl(a[1],0,1)*b.h,(cl(a[2],0,1)-cl(a[0],0,1))*b.w,(cl(a[3],0,1)-cl(a[1],0,1))*b.h];keep.push([...q,i===p.f?1.2:.8]);if(i===1)his=[q[0]+q[2]/2,q[1]+q[3]*.3];if(i===p.f){car=q;p.fc=[(q[0]+q[2]/2-b.x)/b.w,(q[1]+q[3]/2-b.y)/b.h];}}
   this.pl.seek(this.tape.t0+(p.from??p.at));}
  if(p.id&&SHOTS[p.id].seat||p.art==='close')keep.push([b.x+b.w*.22,b.y+b.h*.2,b.w*.56,b.h*.62,1.1]);const eyes=p.art==='eyes';p.talk=eyes&&p.say&&p.asp<2.45?(p.seed%2?1:-1):0;if(eyes)keep.push(p.talk?[b.x+b.w*(p.talk>0?.05:.43),b.y+b.h*.26,b.w*.52,b.h*.50,1.8]:[b.x+b.w*.14,b.y+b.h*.30,b.w*.72,b.h*.42,1.1]);if(p.art==='digits'){I.push({at:0,f:()=>{W.digits(c,P,p.num,p.cap,e,p.good);}});}
  if(p.art==='map'){const a=this.tape.at(0,p.at).s,q=this.tape.at(1,p.at).s;I.push({at:0,f:()=>W.plan(c,P,this.T,a,q,e)});for(const[x,y]of W.plan(null,P,this.T,a,q,e))keep.push([x-e*3.6,y-e*3.6,e*7.2,e*7.2,2.4]);const d=Math.abs(a-q);p.cap=p.cap||`相差${Math.round(d)}公尺`;}
  if(p.art==='black')I.push({at:0,f:()=>{c.save();W.trace(c,P);c.fillStyle=W.INK;c.fill();c.restore();}});
  const small=Math.min(1,b.w/(e*62),b.h/(e*42)),dark=this.g.v.todN==='night';
  // the number and the name of a bend
  if(p.title){const s=Math.min(e*13,b.w/(p.title.name.length+2.2)),q=W.headline(c,p.title.name,s,{align:'left',lean:-.05,col:W.PAPER}),r=s*.74,w=q.w+r*3.4,x=b.x+b.w*.5-w/2+r*1.4,y=b.y+b.h-s*1.15;keep.push([x-r,y-s,w,s*2,2]);I.push({at:.06,f:k=>{c.save();c.globalAlpha=cl(k*3,0,1);W.board(c,x,y,r*mix(1.5,1,cl(k,0,1)),p.title.gate);q.draw(x+r*1.9,y);c.restore();}});}
  if(p.cap&&p.art!=='digits'){const n=W.note(c,p.cap,e,{n:p.wide?12:8,dark:dark&&!p.big,size:p.big?4.3:3.7*Math.max(.86,small)}),[x,y]=at_(n.w,n.h,[1,0],e*1.2);put(.10,n.w,n.h,x,y,k=>{c.save();c.globalAlpha=cl(k*4,0,1);n.draw(x,y);c.restore();});}
  if(p.say&&p.art!=='folks')p.say.forEach(([who,t],i)=>{const kind=who==='me'?'think':'say',B=W.balloon(c,t,e,kind,Math.max(.80,small)),pr=eyes?[p.seed%2?.95:.05,p.talk?.12:1]:[.95,.05],[x,y]=at_(B.w,B.h,pr,eyes&&!p.talk?-B.w*.22:e*.4),to=who==='him'?his||[b.cx+(x>b.cx?-1:1)*b.w*.02,eyes?b.y+b.h*1.1:b.y-e*10]:car?[car[0]+car[2]/2,car[1]+car[3]*.35]:[b.cx,b.y+b.h*1.2];put(.22+i*.5,B.w,B.h,x,y,k=>{c.save();c.translate(x,y);const z=mix(.6,1,cl(1-Math.pow(1-k,3),0,1));c.scale(z,z);c.translate(-x,-y);c.globalAlpha=cl(k*5,0,1);W.speak(c,B,x,y,to,e,p.seed+i);c.restore();});});
  if(p.sfx){const L=p.sfx.length,tall0=b.h>b.w*1.05||p.seed%3===0,tone=p.flash||p.big&&p.seed%4===0?'r':dark||p.big?'w':'k',near=keep.map(q=>[q[0],q[1],q[2],q[3],q[4]>2?q[4]*1.7:q[4]*.95]);let best=null;
   // as large as it can be without lying over what is said: standing or lying, then smaller
   for(const k of[1,.8,.64])for(const tall of[tall0,!tall0]){const sz=Math.min(e*(p.big?25:19),tall?b.h*.80/(L*.92):b.w*.70/(L*.90),tall?b.w*.40:b.h*.46)*k,s=W.sound(c,p.sfx,sz,{down:tall,lean:(p.seed%2?-1:1)*(.10+.08*W.hash(p.seed)),tone,seed:p.seed}),q=W.spot(P,s.w*1.1,s.h*1.12,near,[p.seed%2?.9:.1,.8],0,[e*2,e*2,this.w-e*2,this.h*.93]),v=q[2]+(1-k)*2.2+(tall!==tall0?.35:0);if(!best||v<best.v)best={v,s,q};}
   const{s,q:[x,y]}=best;put(.05,s.w*.8,s.h*.8,x,y,k=>s.draw(x,y,pop(k)),1.1);}
  if(p.art==='folks')this.people(p.say,P,I,.12,p.seed%2===1);if(p.art==='cover')this.cover(I);if(p.art==='end')this.last(I);
  this.items=I;p.write=(I.length?Math.max(...I.map(q=>q.at)):0)+.5;}
 /** write what has to stand there by now. all: everything, finished */
 letter(all){const p=this.cur,c=this.cb2;if(!p||!this.items||!all&&p.t>p.write&&!this.force)return;const t=all||p.t;c.clearRect(0,0,this.w,this.h);if(!this.P.splash)W.rule(c,this.poly,this.e*.62);for(const q of this.items){const k=(t-q.at)/.26;if(k<=0)continue;c.save();if(!q.free){W.trace(c,this.poly);/* words may break out of their frame, black sheets may not */}q.f(cl(k,0,1));c.restore();}}
 people(say,P,I,at,flip){const b=W.box(P),e=this.e,c=this.cb2,h=Math.min(e*40,b.h*.72);{const over=x0=>this.words.reduce((a,q)=>a+Math.max(0,Math.min(x0+h*1.7,q[0]+q[2])-Math.max(x0,q[0]))*Math.max(0,Math.min(b.y+b.h,q[1]+q[3])-Math.max(b.y+b.h-h,q[1])),0),L=over(b.x),R=over(b.x+b.w-h*1.7);if(Math.abs(L-R)>h*h*.02)flip=R<L;}const x=flip?b.x+b.w-h*.92:b.x+h*.92,y=b.y+b.h+h*.02,m=W.mouths(x,y,h,flip),keep=[[x-h*.9,y-h,h*1.7,h,2.4],...this.words];I.push({at,f:k=>{c.save();W.trace(c,P);c.clip();W.folks(c,x,y+(1-cl(1-Math.pow(1-k,3),0,1))*h*.5,h,{flip});c.restore();}});
  (say||[]).forEach(([who,t],i)=>{const B=W.balloon(c,t,e,'say',Math.max(.80,Math.min(1,b.w/(e*62)))),[px,py]=W.spot(P,B.w,B.h,keep,flip?[i?.2:.62,.05+.25*i]:[i?.8:.38,.05+.25*i],e*.6,[e,e,this.w-e,this.h*.93]);{const q=[px-B.w/2,py-B.h/2,B.w,B.h,2.6];keep.push(q);this.words.push(q);}I.push({at:at+.28+i*.75,f:k=>{c.save();c.globalAlpha=cl(k*5,0,1);W.speak(c,B,px,py,m[who],e,i+3);c.restore();}});});}
 /** the two by the road come in when the page is done */
 tail(q){const P=this.P,b=this.poly,I=[];this.people(q.say,b,I,0,P.i%2===0);this.cur={t:0,dur:2.9,len:6,b:W.box(b),asp:1,seed:P.i,art:'tail',write:1.9};this.items=I;this.i=P.list.length;}
 cover(I){const B=this.book,e=this.e,w=this.w,h=this.h,c=this.cb2,s=Math.min(e*30,w*.86/Math.max(2.6,B.title.length)),q=W.headline(c,B.title,s,{lean:-.045,col:W.PAPER}),no=W.headline(c,`第${B.no}話`,e*9,{lean:-.045,align:'left',col:'#ffcf3a'}),x=w*.5,y=h*.78,swing=(k,d)=>(1-cl(1-Math.pow(1-k,4),0,1))*d;
  I.push({at:.05,f:k=>W.floor(c,w,h,h*.62,cl(1-Math.pow(1-k,3),0,1))});I.push({at:.22,f:k=>{c.save();c.translate(swing(k,-w*.6),0);no.draw(Math.max(e*4,x-q.w/2-e*1),y-s*.5-e*6.4);c.restore();}});I.push({at:.32,f:k=>{c.save();c.translate(swing(k,w),0);q.draw(x,y);c.restore();}});
  const n=W.note(c,`${(this.T.kit||{}).n||''}\n${this.o.when||''}`,e,{n:9,dark:true,size:4.2});I.push({at:.55,f:k=>{c.save();c.globalAlpha=cl(k*4,0,1);n.draw(w-n.w/2-e*4,n.h/2+e*4);c.restore();}});I.push({at:.45,f:k=>{c.save();c.globalAlpha=cl(k*3,0,1);W.headline(c,'一山二虎',e*8.4,{align:'left',lean:-.045,col:W.RED}).draw(e*4.5,e*9);c.restore();}});}
 last(I){const B=this.book,e=this.e,w=this.w,h=this.h,c=this.cb2,s=e*30,q=W.headline(c,B.won?'勝':'敗',s,{lean:-.10,col:B.won?W.RED:W.PAPER});I.push({at:.1,f:k=>{c.save();c.translate(w*.17,h*.30);c.scale(pop(k),pop(k));q.draw(0,0);c.restore();}});
  if(B.line){const L=W.balloon(c,B.line,e,'say',1.1),x=w*.86,y=h*.30;I.push({at:.7,f:k=>{c.save();c.globalAlpha=cl(k*4,0,1);W.speak(c,L,x,y,[x-e*16,y+e*30],e,5);c.restore();}});}
  const n=W.note(c,`第${B.no}話　完\n下一話　${B.next}`,e,{n:14,dark:true,size:3.7});I.push({at:1.3,f:k=>{c.save();c.globalAlpha=cl(k*4,0,1);n.draw(e*4+n.w/2,h*.62);c.restore();}});}
 /** the page as one picture, to keep or to send. Must be called right after a frame */
 async print(){this.ink.blit(0);const c=document.createElement('canvas');c.width=this.w;c.height=this.h;const x=c.getContext('2d');x.drawImage(this.g.v.r.domElement,0,0,this.w,this.h);x.drawImage(this.s,0,0);x.drawImage(this.a,0,0);x.drawImage(this.b,0,0);const e=this.e;x.font=`800 ${e*2.6}px Got`;x.textAlign='right';x.textBaseline='alphabetic';const t=`一山二虎　第${this.book.no}話　${this.n+1}/${this.pages.length}`;x.lineWidth=e*.9;x.lineJoin='round';x.strokeStyle=W.PAPER;x.strokeText(t,this.w-e*2.4,this.h-e*2.6);x.fillStyle=W.INK;x.fillText(t,this.w-e*2.4,this.h-e*2.6);return c;}
}
