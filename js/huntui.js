// 追緝時的畫面：倒數、他還剩幾片鈑金、還有多遠、三次衝刺、無線電
const H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild;},cl=(v,a,b)=>v<a?a:v>b?b:v,N=10;
const SPLIT=[[0,0,31,0,24,100,0,100],[31,0,66,0,72,100,24,100],[66,0,100,0,100,100,72,100]];
export class HuntUI{
 constructor(ui,g,o){this.ui=ui;this.g=g;this.o=o;const hud=ui.s.hud;
  this.e=H(`<div class="hu"><div class="ck"><b></b><i></i></div><div class="bd">${Array.from({length:N},(_,i)=>`<s style="--i:${i}">${SPLIT.map(p=>`<u style="clip-path:polygon(${p.map((v,j)=>v+'%'+(j%2?',':' ')).join('').slice(0,-1)})"></u>`).join('')}</s>`).join('')}<span>他的鈑金</span></div><div class="mk"><b></b><i>公尺</i></div></div>`);hud.insertBefore(this.e,hud.querySelector('.say'));
  this.w=H(`<div class="wire" aria-live="polite"><img alt="" width="96" height="96"><p><b></b><span></span></p></div>`);hud.insertBefore(this.w,hud.querySelector('.say'));
  this.n=H(`<div class="rb" id="nos" role="button" aria-label="衝刺"><em></em><em></em><em></em><span>衝</span></div>`);hud.querySelector('#touch').append(this.n);
  this.mr=H('<div class="mir"><b>叭——！</b></div>');hud.insertBefore(this.mr,hud.querySelector('.say'));this.gt=H('<div class="gt"><u></u><u></u><u></u><b>鑽</b></div>');hud.insertBefore(this.gt,hud.querySelector('.say'));
  const q=s=>this.e.querySelector(s);this.ck=q('.ck');this.cb=q('.ck b');this.ci=q('.ck i');this.mk=q('.mk');this.mb=q('.mk b');this.pl=[...this.e.querySelectorAll('.bd s')];this.pp=[...this.n.querySelectorAll('em')];this.last={};this.qu=[];this.wt=0;}
 /** 開始追：把上一次的痕跡都擦掉 */
 start(K){this.last={};this.e.querySelector('.bd span').textContent=K&&K.bar||'他的鈑金';this.pl.forEach(p=>p.className='');this.pp.forEach(p=>p.className='');this.qu.length=0;this.wt=0;this.w.classList.remove('on');this.ck.className='ck';this.beep=99;this.ui.s.hud.classList.add('hunt');this.ui.s.hud.classList.toggle('rail',!!(K&&K.hunt&&K.hunt.kind==='rail'));this.mr.classList.remove('on','horn');this.gt.classList.remove('on');this.e.classList.remove('out');this.g.v.mirR=null;this.ui.sayAt=1;}
 stop(){this.ui.s.hud.classList.remove('hunt','rail');this.g.v.mirR=null;this.ui.sayAt=0;this.ui.clearL=null;this.w.classList.remove('on');this.qu.length=0;}
 /** 一格小小的漫畫，從左邊滑進來，一秒就走，不擋路 */
 flash(n){const f=this.fl||(this.fl=H('<div class="cutin"><img alt=""></div>'));if(!f.isConnected)this.ui.s.hud.insertBefore(f,this.w);const im=f.firstChild,u='tex/cast/'+n+'.webp';if(im.getAttribute('src')!==u)im.src=u;f.classList.remove('go');void f.offsetWidth;f.classList.add('go');this.wt=1.0;}
 set(k,v){if(this.last[k]===v)return false;this.last[k]=v;return true;}
 /** 無線電裡有人說話。who：臉、名字 */
 radio(who,t,ms){this.qu.push([who,t,ms||1300+t.length*105]);}
 frame(dt,R){const K=R.hunt;if(!K)return;const rail=K.play.mine,c=rail?99:Math.max(0,K.clock),low=rail?K.on&&K.phase==='fight'&&!K.q.out&&K.play.left(K)<320:c<10&&K.on;if(rail)this.rail(dt,R,K);
  if(!rail&&this.set('c',c<10?(c*10|0):c|0)){this.cb.textContent=c<10?c|0:Math.ceil(c);this.ci.textContent=c<10?'.'+((c*10|0)%10):'';}
  if(this.set('l',low))this.ck.classList.toggle('low',low);if(!rail&&low&&Math.ceil(c)<this.beep){this.beep=Math.ceil(c);this.o.tick&&this.o.tick(this.beep);}if(c>12)this.beep=99;
  const n=K.hp<=0?0:Math.max(1,Math.ceil(K.hp*N-.02));if(this.set('n',n))this.pl.forEach((p,i)=>{if(i>=n&&!p.className){p.className='off';}});
  if(this.set('f',K.phase==='chase'))this.e.classList.toggle('far',K.phase==='chase');
  // 他在哪裡
  const g=this.g,v=g.v,cv=v.cars[1],gap=R.r.s-R.p.s;let on=false;if(cv&&cv.g.visible&&K.on&&gap>13&&!(rail&&K.phase!=='chase')){const p=v.sv.set(0,R.r.sp.H+.62,0,1).applyMatrix4(cv.body.matrixWorld).applyMatrix4(v.cam.matrixWorldInverse).applyMatrix4(v.cam.projectionMatrix);if(p.w>0){let x=.5+.5*p.x/p.w,y=.5-.5*p.y/p.w;if(x>-.6&&x<1.6){on=true;x=cl(x,.06,.94);y=cl(y,.27,.80);if(this.wt>0&&this.wr&&y*this.ui.H>this.wy-6)x=Math.max(x,(this.wr+34)/this.ui.W);this.mk.style.transform=`translate(${(x*this.ui.W).toFixed(1)}px,${(y*this.ui.H).toFixed(1)}px) translate(-50%,-100%)`;}}const m=Math.round(gap/5)*5;if(this.set('m',m))this.mb.textContent=m;}
  if(this.set('k',on))this.mk.classList.toggle('on',on);
  // 衝刺：用掉的那一格熄掉，正在用的那一格往回燒
  if(this.set('d',K.n))this.pp.forEach((p,i)=>p.classList.toggle('used',i>=K.n));const u=K.d>0?1-K.d/2.1:0;if(this.set('u',(u*40)|0)){this.n.classList.toggle('go',K.d>0);this.n.style.setProperty('--u',u.toFixed(2));}
  const can=K.phase==='fight'&&K.n>0&&K.d<=0&&(rail?!K.q.out&&K.gate&&K.gate.k>.5&&gap<22:gap>5&&gap<26);if(this.set('h',can))this.n.classList.toggle('hot',can);
  this.wt-=dt;if(this.wt<=0){if(this.wt<=-.22&&this.qu.length){const[w,t,ms]=this.qu.shift();const im=this.w.querySelector('img');if(im.getAttribute('src')!==w.img)im.src=w.img;this.w.querySelector('b').textContent=w.n;this.w.querySelector('span').textContent=t;this.w.classList.add('on');this.wr=this.w.offsetLeft+this.w.offsetWidth;this.wy=this.w.offsetTop;this.ui.clearL={x:this.wr,y0:this.wy-4,y1:this.wy+this.w.offsetHeight+44};this.wt=ms/1000;this.o.squelch&&this.o.squelch(t.length);}else if(this.w.classList.contains('on')){this.w.classList.remove('on');this.ui.clearL=null;}}}
 /** 被兩台砂石車夾住：上面一片後照鏡，左邊是離斷掉的路還有幾公尺，空檔旁邊有箭頭 */
 rail(dt,R,K){const q=K.q,fight=K.phase==='fight',g=this.g,v=g.v;if(this.set('o',!!(q&&q.out)))this.e.classList.toggle('out',!!q.out);
  const m=Math.ceil(K.play.left(K)/10)*10;if(this.set('c',m)){this.cb.textContent=m;this.ci.textContent='公尺';}
  const on=fight&&g.cam.mode!=='cockpit';if(this.set('mr',on)){this.mr.classList.toggle('on',on);if(!on)v.mirR=null;}
  if(on){const e=this.mr,W=this.ui.W,H=this.ui.H,b=e.clientLeft;v.mirR=[(W-e.clientWidth)/2/W,(e.offsetTop+b)/H,e.clientWidth/W,e.clientHeight/H];}
  if(this.set('hn',!!(q.horn>0||q.push>0&&K.t-q.hit>.3)))this.mr.classList.toggle('horn',!!this.last.hn);
  // 空檔：箭頭立在他車尾旁邊
  const G=K.gate;let show=false;if(fight&&!q.out&&G&&G.k>.45){const T=R.t,s=K.A.tail+1.2,p=T.pos(s,G.d,1.15,{}),z=v.sv.set(p.x,p.y,p.z,1).applyMatrix4(v.cam.matrixWorldInverse).applyMatrix4(v.cam.projectionMatrix);if(z.w>1.2){const x=.5+.5*z.x/z.w,y=.5-.5*z.y/z.w;if(x>-.1&&x<1.1){show=true;const k=Math.max(.72,Math.min(1.5,11/z.w));this.gt.style.transform=`translate(${(cl(x,.10,.80)*this.ui.W).toFixed(1)}px,${(cl(y,.24,.74)*this.ui.H).toFixed(1)}px) translate(-50%,-50%) scale(${k.toFixed(2)})`;if(this.set('gs',G.side))this.gt.classList.toggle('L',G.side<0);}}}
  if(this.set('g',show))this.gt.classList.toggle('on',show);}
 ev(e){if(e.k==='dash'){this.n.classList.add('on');setTimeout(()=>this.n.classList.remove('on'),140);}else if(e.k==='seen'){this.ck.classList.remove('up');void this.ck.offsetWidth;this.ck.classList.add('up');}}
}
