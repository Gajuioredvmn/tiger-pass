// 跨年夜畫面上的字和按鈕：越少越好。倒數、每一段的名字、四個按鈕，沒碰就自己退下去；點一下換鏡頭，手指滑動自己看
// What New Year's Eve puts on the glass. As little as possible: the clock before midnight, ten numbers, the name of each part, four buttons that go away by themselves.
import {FireSound} from './firesound.js'
import {LENGTH} from './fireshow.js'
import {PEOPLE} from './people.js'
import {POSES} from './posing.js'
const H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild},two=n=>String(n).padStart(2,'0')
/** a little man for every pose, drawn with one pen */
const HEAD='<circle cx="12" cy="5.2" r="3.1"/>',MAN={
 ya:HEAD+'<path d="M12 8.6V18l-2.6 10M12 18l2.6 10M12 10.4l-4.6 3.4 3 3.4M12 10.4l5.6 2.4.6-5.6M18.2 7.2 16.6 3.6M18.2 7.2l1.6-3.6"/>',
 selfie:HEAD+'<path d="M12 8.6V18l-2.6 10M12 18l2.6 10M12 10.4 5 9.2M12 10.4l5.2 2.6.6-5M17.8 8l-1.4-3.2M17.8 8l1.4-3.2"/><rect x="2" y="3.4" width="3.6" height="6.4" rx=".6"/>',
 cheer:HEAD+'<path d="M12 8.6V18L8.6 28M12 18l3.4 10M12 10.4 6.4 7.6 5 1.4M12 10.4l5.6-2.8L19 1.4"/>',
 point:HEAD+'<path d="M12 8.6V18l-2.6 10M12 18l2.6 10M12 10.4l-3 4 .4 4M12 10.4l8.6-7.6"/>',
 phone:HEAD+'<path d="M12 8.6V18l-2.6 10M12 18l2.6 10M12 10.4l-5 2.4.2-6M12 10.4l5 2.4-.2-6"/><rect class="s" x="6" y="1.6" width="12" height="5.6" rx=".8"/>',
 pocket:HEAD+'<path d="M12 8.6V18l-2.6 10M12 18l2.6 10M12 10.4l-4 4.2 2.4 3.6M12 10.4l4 4.2-2.4 3.6"/>',
 hip:HEAD+'<path d="M12 8.6V18L8.6 28M12 18l3.4 10M12 10.4l-6.2 3.2 5 3.6M12 10.4l6.2 3.2-5 3.6"/>',
 fold:HEAD+'<path d="M12 8.6V18L9 28M12 18l3 10M12 10.2l-4.6 2.6 8 1.6M12 10.2l4.6 2.6-8 1.6"/>',
 squat:'<circle cx="12.4" cy="9.2" r="3.1"/><path d="M12.4 12.6 9.6 22l7.4-4.4-1 10M9.6 22 5.6 18.4 7 27.6M12 14.4l4.6 3M11.6 14.6l-5.4 3.6"/>',
 rail:HEAD+'<path d="M12 8.6 10 18l-1.4 10M10 18l3 10M12 10.4l1.4 4.4h5M1 15.6h22M3.4 15.6V28M20.6 15.6V28"/>'}
/** what each part is, in a line */
const SUB={zero:'新年快樂',white:'一朵一朵來',sea:'貼著水面開',bees:'廟口的熱鬧搬到碼頭',bridge:'從吊車的鋼索上流下來',hundred:'一種顏色接一種顏色',hush:'等一下',crown:'整片天空都是金的'}
export class EveUI{
 /** o: g ui snd song buzz night stay() */
 constructor(o){Object.assign(this,o);this.fs=new FireSound(this.snd);this.on_=false;this.idle=0
  const e=this.e=H(`<section class="scr eve" id="eve"><div class="pad"></div><div class="fpad fl"><i></i></div><div class="fpad fr"></div><div class="clk"><small></small><b></b></div><div class="num" aria-live="polite"></div><div class="part"><b></b><span></span></div><div class="row"><button data-a="walk" class="wk">走一走</button><button data-a="back" class="bk">靠回車上</button><button data-a="pose">擺姿勢</button><button data-a="who" class="wh">換人看</button><button data-a="lens">換鏡頭</button><button data-a="again" class="ag">再看一次</button><button data-a="go" class="go">開車下山</button></div><div class="six">${PEOPLE.map((p,i)=>`<button data-i="${i}" style="--c:${p.c}" aria-label="${p.n}"><img alt="" src="tex/cast/${p.id}_i.webp"><span>${p.n}</span></button>`).join('')}</div><div class="poses">${POSES.map(p=>`<button data-p="${p.id}"><svg viewBox="0 0 24 30" aria-hidden="true">${MAN[p.id]}</svg><span>${p.n}</span></button>`).join('')}</div></section>`);this.ui.r.append(e);this.ui.s.eve=e
  const q=s=>e.querySelector(s);this.q={clk:q('.clk'),day:q('.clk small'),t:q('.clk b'),num:q('.num'),part:q('.part'),pn:q('.part b'),ps:q('.part span'),row:q('.row'),six:q('.six'),poses:q('.poses')};if(this.inp)this.inp.bindStroll(q('.fl'),q('.fr'));for(const n of['.fl','.fr'])q(n).addEventListener('pointerdown',()=>{this.wake();e.classList.remove('pick');if(n==='.fl')e.classList.remove('strike')})
  e.addEventListener('click',v=>{const b=v.target.closest('button');if(!b)return;this.wake();const D=b.dataset;if(D.i!==undefined){this.pick(false);this.night.eve(+D.i,this.E?this.E.T:null);return}
   if(D.p){const E=this.E;if(E){E.strike(D.p);this.tap()}return}
   if(D.a==='walk'){this.E&&this.E.walk();this.tap()}else if(D.a==='back'){this.E&&this.E.home_();e.classList.remove('strike');this.tap()}else if(D.a==='pose'){const on=!e.classList.contains('strike');this.pick(false);e.classList.toggle('strike',on);if(on&&this.E&&this.E.mode==='lean')this.E.walk();this.tap()}else if(D.a==='who')this.pick(!e.classList.contains('pick'));else if(D.a==='lens'){this.E&&this.E.turn();this.tap()}else if(D.a==='again')this.again();else if(D.a==='go')this.leave()})
  /* a tap is another lens; a finger that stays and moves turns his head */let F=null;const P=q('.pad'),pt=v=>{const r=this.night.rot&&this.night.rot();return r?[v.clientY,-v.clientX]:[v.clientX,v.clientY]}
  P.addEventListener('pointerdown',v=>{v.preventDefault();if(F)return;const[x,y]=pt(v);F={id:v.pointerId,x,y,x0:x,y0:y,t:performance.now(),far:0};try{P.setPointerCapture(v.pointerId)}catch(_){}})
  P.addEventListener('pointermove',v=>{if(!F||v.pointerId!==F.id)return;const[x,y]=pt(v),u=this.ui.u||1;F.far=Math.max(F.far,Math.hypot(x-F.x0,y-F.y0)/u);if(F.far>9&&this.E)this.E.look((x-F.x)/u*.0062,(y-F.y)/u*-.0042);F.x=x;F.y=y})
  const up=v=>{if(!F||v.pointerId!==F.id)return;const f=F;F=null;if(v.type==='pointerup'&&f.far<=9&&performance.now()-f.t<450){if(e.classList.contains('pick'))this.pick(false);else if(this.idle<3.6||e.classList.contains('end')){this.E&&this.E.turn();this.tap()}this.wake()}};for(const n of['pointerup','pointercancel','lostpointercapture'])P.addEventListener(n,up)}
 get E(){const f=this.g.foot;return f&&f.eve?f:null}
 tap(){this.snd.play('detent',{v:.12,r:1.3})}
 wake(){this.idle=0;this.e.classList.add('awake')}
 pick(on){this.e.classList.toggle('pick',!!on);if(on)this.e.classList.remove('strike');if(on){const id=this.E&&this.E.id;for(const b of this.q.six.children)b.classList.toggle('sel',PEOPLE[+b.dataset.i].car===id)}}
 knows(n){return n==='eve'||n==='mode'||n==='pose'||n==='fire'||n==='folk'||n==='count'||n==='zero'||n==='part'||n==='end'}
 say(b,s,ms=3600){const p=this.q.part;this.q.pn.textContent=b;this.q.ps.textContent=s;p.classList.remove('on');void p.offsetWidth;p.classList.add('on');clearTimeout(this.pt);this.pt=setTimeout(()=>p.classList.remove('on'),ms)}
 /** from the evening: name, where, what */
 on(name,p,x){const g=this.g,E=this.E;
  if(name==='eve'){this.on_=true;this.ended=false;this.e.classList.remove('end','pick','roam','strike');this.ui.show('eve');this.wake();this.song.stop(.6);this.snd.engine(0,0);this.stay(true);this.fs.stop();this.sync=0;clearTimeout(this.pt);this.q.part.classList.remove('on');this.q.num.classList.remove('on');this.playing=false;return}
  if(!this.on_)return;
  if(name==='mode'){this.e.classList.toggle('roam',x==='walk');if(x!=='walk')this.e.classList.remove('strike');this.wake();return}
  if(name==='pose'){for(const b of this.q.poses.children)b.classList.toggle('sel',b.dataset.p===x);return}
  if(name==='fire')this.fs.fire(x.what,x.shell,p,g.cam);
  else if(name==='folk')this.fs.folk(x.k,g.cam,p,x.v,x.late);
  else if(name==='count'){const n=this.q.num;n.textContent=x;n.classList.remove('on');void n.offsetWidth;n.classList.add('on');this.snd.blip(x>3?620:820,.12,.10,'triangle');if(x===10)this.fs.cheer(g.cam,.16,'cheer2')}
  else if(name==='zero'){this.q.num.classList.remove('on');this.buzz([40,60,90]);this.fs.horns(g.cam);this.fs.cheer(g.cam,.40,'cheer0',.2);this.fs.cheer(g.cam,.30,'cheer3',3)}
  else if(name==='part'){this.say(x.n,x.id==='zero'?`${E?E.show.year:''}　${SUB.zero}`:SUB[x.id]||'');if(x.id==='bridge'||x.id==='hush')this.fs.cheer(g.cam,.26,'cheer1',1)}
  else if(name==='end'){this.ended=true;this.fs.cheer(g.cam,.42,'cheer3',.5);this.fs.horns(g.cam,6,6);this.fs.cheer(g.cam,.30,'cheer0',4);setTimeout(()=>{if(this.on_&&this.ended){this.e.classList.add('end');this.wake()}},9000)}}
 again(){const E=this.E;if(!E)return;this.fs.stop();this.playing=false;this.ended=false;this.e.classList.remove('end');E.show.seek(-20);E.part=null;E.hold=null;E.free=0;this.tap()}
 /** back into the car, and down the mountain */
 leave(){this.close();this.g.offFoot(true)}
 close(){if(!this.on_)return;this.on_=false;this.fs.stop();this.stay(false);this.e.classList.remove('on','awake','pick','end','roam','strike')}
 frame(dt){if(!this.on_)return;const E=this.E;if(!E){if(!this.night.busy)this.close();return}
  const S=E.show,t=S.t,c=this.e.classList;this.idle+=dt;if(this.idle>4.2&&!c.contains('pick')&&!c.contains('end'))c.remove('awake');/* the strip of poses goes away for the picture as well, a tap brings it back */c.toggle('shy',this.idle>4.2);if(E.mode==='walk'&&!E.still&&!E.go&&this.posed){this.posed=false;for(const b of this.q.poses.children)b.classList.remove('sel')}if(E.still||E.go)this.posed=true;
  /* the radio comes on eight bars before midnight, and from then on it is the clock */if(!this.playing&&t>-20.4&&this.fs.song&&t<LENGTH){this.playing=true;this.fs.play(t)}
  this.fs.level(this.song.station==='off'?0:.62,dt);const m=this.playing?this.fs.time:null;if(m!==null&&t<LENGTH){const e=m-t;/* a stutter: the sky jumps after the music. The other way round it only waits a little */if(Math.abs(e)>4)this.playing=false;else E.lag=e>.25?e:Math.max(-dt*.3,Math.min(dt*.3,e*.04))}else E.lag=0
  /* the clock */const q=this.q,on=t<0;if(on!==this.ck){this.ck=on;q.clk.classList.toggle('on',on)}if(on){const s=Math.floor(t),k=86400+s,h=k/3600|0,x=`${two(h)}:${two((k%3600)/60|0)}:${two(k%60)}`;if(x!==this.cx){this.cx=x;q.t.textContent=x;q.day.textContent='12 月 31 日'}}}
}
