// 劇情：後面是活的 3D 場景，前面站漫畫人物。直排對白、狀聲詞、說明框、插圖，點一下往下。劇本在 scenes.js
// 一格一格來，不會四格一起塞滿；畫面沒有東西在動的時候就不重畫，不耗電
import {balloon,speak,note,sound,INK,PAPER,RED,hash} from './lettering.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,eo=t=>1-Math.pow(1-cl(t,0,1),3),back=t=>{t=cl(t,0,1)-1;return 1+2.4*t*t*t+1.4*t*t;};
import {CAST} from './cast.js';import {PICS} from './pics.js';
export {CAST};
const moods=w=>`tex/cast/${w}_m.webp`,body=w=>`tex/cast/${w}.webp`;
export class Scene{
 constructor(root,o){this.o=o;this.cv=document.createElement('canvas');root.append(this.cv);this.x=this.cv.getContext('2d');this.im=new Map();this.i=-1;this.L=null;this.act={};this.t=0;this.on=false;this.b=null;}
 /** 圖先抓好才開演。劇本裡出現的每一張臉、每一張插圖 */
 load(S){const U=new Set(),A=(w,m)=>{if(!CAST[w])return;U.add(body(w));if(CAST[w].p[m])U.add(moods(w));};for(const s of S){for(const a of s.in||[])A(a[0],a[1]);if(s.say&&s.say[0]!=='?')A(s.say[0],s.m||'talk');if(s.cut)A(s.cut[0],s.cut[1]);if(s.pic)U.add(`tex/cast/p${PICS[s.pic][0]}.webp`);}return Promise.all([...U].map(u=>this.get(u)));}
 get(u){let p=this.im.get(u);if(!p){p=new Promise(r=>{const i=new Image();i.decoding='async';i.onload=()=>{i.ok=1;(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(()=>r(i));};i.onerror=()=>{this.im.delete(u);r(null);};i.src=u;p&&0;});p.then(i=>{if(i)p.img=i;});this.im.set(u,p);}return p;}
 pic(u){const p=this.im.get(u);return p&&p.img||null;}
 /** 一個人的一種表情：身體一張，加上臉上那一塊。dim：沒在說話，壓暗（iPhone 的瀏覽器沒有 ctx.filter，自己疊一層黑）。疊好的留幾張，不用每格重疊 */
 face(w,m,dim,h){const M=this.fc||(this.fc=new Map()),C=CAST[w],b=this.pic(body(w)),q=C.p[m],p=q&&this.pic(moods(w));if(!b)return null;h=Math.min(b.height,Math.round(h));const id=w+(p?m:'')+(dim?'-':'')+h;let k=M.get(id);if(k){M.delete(id);M.set(id,k);return k;}k=M.size>=7?M.values().next().value:document.createElement('canvas');if(M.size>=7)M.delete(M.keys().next().value);const z=h/C.h,W=Math.round(C.w*z);k.width=W;k.height=h;const c=k.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(b,0,0,W,h);if(p)c.drawImage(p,q[4],q[5],q[2],q[3],q[0]*z,q[1]*z,q[2]*z,q[3]*z);if(dim){c.globalCompositeOperation='source-atop';c.fillStyle='rgba(14,16,26,.52)';c.fillRect(0,0,W,h);}M.set(id,k);return k;}
 /** S：劇本；done：演完或跳過之後 */
 play(S,done){this.L=S;this.i=-1;this.act={};this.b=null;this.on=true;this.done=done;this.sf=[];this.cap=null;this.cutp=null;this.pc=null;this.fresh();this.next();}
 fresh(){const W=this.o.W(),H=this.o.H(),d=Math.min(2,window.devicePixelRatio||1);if(this.cv.width!==Math.round(W*d)||this.cv.height!==Math.round(H*d)){this.cv.width=Math.round(W*d);this.cv.height=Math.round(H*d);}this.W=this.cv.width;this.H=this.cv.height;this.e=this.H/100;this.dirty=1;}
 stop(){this.on=false;this.L=null;this.x.clearRect(0,0,this.W,this.H);}
 skip(){if(!this.on)return;for(let i=this.i+1;i<this.L.length;i++){const s=this.L[i];if(s.do&&s.keep)s.do();}this.end();}
 end(){const d=this.done;this.stop();this.done=null;d&&d();}
 tap(){if(!this.on)return;const s=this.L[this.i];if(s&&s.wait&&this.t<s.wait)return;if(this.t<.18)return;this.next();}
 next(){this.i++;const s=this.L[this.i];if(!s){this.end();return;}this.t=0;this.dirty=1;const A=this.act,snd=this.o.sfx||(()=>{});
  if(s.clear||s.cut||s.pic||s.wide){if(s.clear||s.cut||s.wide)for(const k in A)delete A[k];}
  this.b=null;this.cap=s.cap?{t:s.cap,at:s.at||'TL'}:null;this.cutp=s.cut?{w:s.cut[0],m:s.cut[1],dark:s.dark}:null;this.pc=s.pic||null;this.sf=s.sfx?(Array.isArray(s.sfx[0])?s.sfx:[s.sfx]):[];
  for(const q of s.out||[])if(A[q])A[q].bye=1e-3;
  for(const a of s.in||[]){const[w,m,side]=a,was=A[w];A[w]={w,m,side:side||(was&&was.side)||(CAST[w].f>0?'L':'R'),t:was?1:0,bye:0,pop:0};}
  if(s.say){const w=s.say[0];if(w!=='?'&&!s.radio){if(!A[w]&&!s.cut&&!s.pic&&!s.off)A[w]={w,m:s.m||'talk',side:CAST[w].f>0?'L':'R',t:0,bye:0,pop:0};if(A[w]){if(s.m&&A[w].m!==s.m){A[w].m=s.m;A[w].pop=1;}}}this.b={w,t:s.say[1],k:s.think?'think':'say',radio:s.radio};}
  if(s.cam)this.o.cam&&this.o.cam(s.cam);if(s.snd)for(const k of[].concat(s.snd))snd(k);if(s.do)s.do();snd(s.cut?'cut':s.pic?'pic':s.say?(s.radio?'radio':/！/.test(s.say[1])?'loud':'say'):s.sfx?'word':'cap');}
 /** 每格：有東西在動才重畫 */
 frame(dt){if(!this.on)return;this.t+=dt;const s=this.L[this.i];if(s&&s.auto&&this.t>s.auto){this.next();return;}let live=this.t<.62||this.dirty;for(const k in this.act){const a=this.act[k];if(a.t<1){a.t=Math.min(1,a.t+dt*3.4);live=1;}if(a.pop>0){a.pop=Math.max(0,a.pop-dt*4.5);live=1;}if(a.bye>0){a.bye+=dt*4;live=1;if(a.bye>=1)delete this.act[k];}}if(s&&s.shake&&this.t<s.shake)live=1;/* 右下角的小三角一秒閃一下 */const bl=Math.floor(this.t*1.6)%2;if(bl!==this.bl){this.bl=bl;live=1;}if(live)this.paint(s);this.dirty=0;}
 // ---- 畫 ----
 paint(s){const c=this.x,W=this.W,H=this.H,e=this.e;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);if(!s)return;const sh=s.shake&&this.t<s.shake?(1-this.t/s.shake)*e*2.2:0;c.save();if(sh)c.translate((Math.random()-.5)*sh*2,(Math.random()-.5)*sh*2);
  // 上下壓暗，字才讀得到
  if(!s.wide&&!s.cut){const g=c.createLinearGradient(0,H*.52,0,H);g.addColorStop(0,'rgba(8,9,14,0)');g.addColorStop(1,'rgba(8,9,14,.62)');c.fillStyle=g;c.fillRect(0,0,W,H);}
  const A=Object.values(this.act),mouth={};const lone=A.filter(a=>!a.bye).length===1;
  // 沒在說話的人退後一步
  A.sort((p,q)=>(this.b&&p.w===this.b.w?1:0)-(this.b&&q.w===this.b.w?1:0));
  for(const a of A){const f=CAST[a.w];if(!f||!this.pic(body(a.w)))continue;const L=a.side==='L',C=a.side==='C',flip=!C&&(L?f.f<0:f.f>0),talk=!this.b||this.b.w===a.w,k=eo(a.t),h=H*(talk?.99:.935)*f.k*(1+.03*Math.sin(Math.PI*a.pop)),im=this.face(a.w,a.m,!talk,H*.99*f.k),w=h*f.w/f.h,out=(1-k)*(L?-1:1)*W*.36+(a.bye?eo(a.bye)*(L?-1:1)*W*.5:0);
   /* 身體畫到哪一邊被切掉，那一邊就貼著螢幕邊；兩邊都完整的往裡站一點 */const full=f.w/f.h>.82,x0=C?(W-w)/2:L?(full&&!flip?0:-W*.012)-(lone?0:W*.012):W-w+(full&&!flip?0:W*.012)+(lone?0:W*.012),x=x0+out,y=H-h+H*(talk?0:.012)+h*.004;c.save();if(flip){c.translate(2*x+w,0);c.scale(-1,1);}c.drawImage(im,x,y,w,h);c.restore();const mx=flip?1-f.m[0]:f.m[0];mouth[a.w]=[x+w*mx,y+h*f.m[1]];}
  if(this.cutp)this.band(this.cutp,mouth);if(this.pc)this.plate(this.pc);
  for(let i=0;i<this.sf.length;i++){const[t,x,y,z,r,tone]=this.sf[i],u=cl((this.t-i*.09)/.16,0,1);if(u<=0)continue;const S=sound(c,t,e*(z||22),{lean:r||-.08,tone:tone||'w',seed:3+i+this.i});S.draw(W*x,H*y,mix(1.7,1,eo(u)));}
  if(this.cap){const N=note(c,this.cap.t,e,{n:10,size:4.3,dark:s.dark}),u=eo(this.t/.25),T=this.cap.at[0]==='T',l=this.cap.at[1]==='L';c.save();c.globalAlpha=u;N.draw(l?e*6+N.w/2:W-e*(T?24:6)-N.w/2,T?e*7+N.h/2:H-e*7-N.h/2);c.restore();}
  if(this.b){const b=this.b,u=back(this.t/.22),m=mouth[b.w],B=balloon(c,b.t,e,b.radio?'radio':b.k,1.22);let x,y;
   if(b.radio){/* 無線電：方方的框，邊邊是鋸齒 */x=W*.5;y=e*15+B.ry;}
   else if(m){const L=m[0]<W/2;x=L?Math.max(m[0]+W*.115+B.rx,W*.40):Math.min(m[0]-W*.115-B.rx,W*.60);x=cl(x,B.rx+e*3,W-B.rx-e*3);y=cl(m[1]-e*7,B.ry+e*5,H-B.ry-e*9);}else{x=W*(s.pos?s.pos[0]:.5);y=H*(s.pos?s.pos[1]:.40);}
   c.save();c.translate(x,y);c.scale(u,u);c.translate(-x,-y);if(b.radio)this.crackle(c,B,x,y,e);else speak(c,B,x,y,m?[m[0]+(x>m[0]?W*.02:-W*.02),m[1]]:null,e,this.i+1);c.restore();}
  if(!(s.wait&&this.t<s.wait)&&!s.auto&&this.t>.5&&this.bl){c.fillStyle=PAPER;c.strokeStyle=INK;c.lineWidth=e*1.1;c.lineJoin='round';const x=W*.5,y=H-e*6;c.beginPath();c.moveTo(x-e*2.4,y-e*1.6);c.lineTo(x+e*2.4,y-e*1.6);c.lineTo(x,y+e*2);c.closePath();c.stroke();c.fill();}
  c.restore();}
 /** 無線電的對白框：直角、毛邊 */
 crackle(c,B,x,y,e){const P=[],w=B.rx*1.02,h=B.ry*1.0,n=[14,9];const put=(a,b)=>P.push([a,b]);for(let i=0;i<n[0];i++)put(x-w+2*w*i/n[0],y-h+(i%2?e*1.1:0));for(let i=0;i<n[1];i++)put(x+w-(i%2?e*1.1:0),y-h+2*h*i/n[1]);for(let i=0;i<n[0];i++)put(x+w-2*w*i/n[0],y+h-(i%2?e*1.1:0));for(let i=0;i<n[1];i++)put(x-w+(i%2?e*1.1:0),y+h-2*h*i/n[1]);c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.lineJoin='miter';c.fillStyle=PAPER;c.fill();c.strokeStyle=INK;c.lineWidth=e*.7;c.stroke();B.T.draw(x,y);}
 /** 一條斜斜的大特寫，速度線從臉往外衝 */
 band(q,mouth){const c=this.x,W=this.W,H=this.H,e=this.e,u=eo(this.t/.20),f=CAST[q.w],im=this.face(q.w,q.m,0,1e4);const P=[[-e*3,H*.17+(1-u)*H*.3],[W+e*3,H*.06+(1-u)*H*.36],[W+e*3,H*.86-(1-u)*H*.36],[-e*3,H*.95-(1-u)*H*.3]];const tr=()=>{c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();};c.save();c.fillStyle='rgba(6,7,11,.55)';c.fillRect(0,0,W,H);tr();c.save();c.clip();c.fillStyle=q.dark?INK:PAPER;c.fillRect(0,0,W,H);const L=f.f>0,cx=L?W*.33:W*.67,cy=H*.50;c.fillStyle=q.dark?PAPER:INK;const R=W*1.1;for(let i=0;i<150;i++){const a=i/150*6.2832+hash(i,3)*.03,r=(.20+.16*hash(i,5))*W,w=.0022+.0075*hash(i,7);c.beginPath();c.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.7);c.lineTo(cx+Math.cos(a-w)*R,cy+Math.sin(a-w)*R);c.lineTo(cx+Math.cos(a+w)*R,cy+Math.sin(a+w)*R);c.fill();}
  if(im){const h=H*1.78,w=h*f.w/f.h,x=cx-w*f.m[0]+(1-u)*(L?-1:1)*W*.2,y=cy-h*(f.m[1]-.055);c.drawImage(im,x,y,w,h);mouth[q.w]=[cx,cy+h*.055];}c.restore();tr();c.lineWidth=e*1.5;c.strokeStyle=INK;c.lineJoin='miter';c.stroke();c.restore();}
 /** 插圖：一張斜放的格子 */
 plate(n){const c=this.x,W=this.W,H=this.H,e=this.e,q=PICS[n],im=this.pic(`tex/cast/p${q[0]}.webp`),u=back(this.t/.24);if(!im)return;const h=H*.86,w=h*q[3]/q[4];c.save();c.fillStyle='rgba(6,7,11,.5)';c.fillRect(0,0,W,H);c.translate(W*.5,H*.5);c.rotate(-.022);c.scale(.6+.4*u,.6+.4*u);c.fillStyle=INK;c.fillRect(-w/2-e*1.1,-h/2-e*1.1,w+e*2.2,h+e*2.2);c.drawImage(im,q[1],q[2],q[3],q[4],-w/2,-h/2,w,h);c.restore();}
}
