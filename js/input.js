// Player input: touch (thumb steering + pedals), keyboard, gamepad, tilt. Produces st/thr/brk/hb plus edge-triggered actions.
const cl=(v,a,b)=>v<a?a:v>b?b:v;
// Low sensitivity softens small corrections but still reaches full lock.
function steeringAxis(raw,sens){
 const x=cl(raw,-1,1),end=cl((Math.abs(x)-.5)*2,0,1);
 return cl(x*(sens+Math.max(0,1-sens)*end*end*(3-2*end)),-1,1);
}
/** how far down a pedal is when the thumb has been drawn back by u (0..1): fine near the top, where a tyre is at its limit */
export const travel=u=>u<=0?1:Math.max(.10,1-.90*Math.pow(Math.min(1,u),1.15))
export class Input{
 constructor(root,onFoot=()=>false){this.root=root;this.st=0;this.thr=0;this.brk=0;this.hb=0;this.k={};this.act=[];this.kind='touch';this.touch={st:0,on:false,thr:0,brk:0,hb:0};this.gp=null;this.tilt={on:false,v:0,z:0};this.o={steer:'slide',autoThr:false,sens:1,rot:false,full:true};this.ks=0;this.bs=0;this.last=0;
  addEventListener('keydown',e=>{if(e.repeat){if(/Arrow|Space/.test(e.code))e.preventDefault();return;}this.kind='key';this.k[e.code]=1;if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&onFoot())return;const m={KeyE:'up',ShiftLeft:'up',ShiftRight:'up',KeyQ:'heel1',ControlLeft:'heel1',KeyC:'cam',KeyR:'reset',Escape:'pause',KeyP:'pause',KeyG:'vent',Enter:'ok',KeyV:'look',KeyM:'music',KeyF:'foot',ControlRight:'nos'};if(m[e.code])this.act.push(m[e.code]);if(/Arrow|Space/.test(e.code))e.preventDefault();});
  addEventListener('keyup',e=>{this.k[e.code]=0;if(e.code==='KeyQ'||e.code==='ControlLeft')this.act.push('heel0');});addEventListener('blur',()=>{this.k={};});
  // two thumbs on the glass must never be read as a pinch or a page swipe
  for(const n of['gesturestart','gesturechange','gestureend'])addEventListener(n,e=>e.preventDefault(),{passive:false});root.addEventListener('touchmove',e=>{if(e.cancelable&&!(e.target.closest&&e.target.closest('.scroll,.body,input')))e.preventDefault();},{passive:false});
  // no finger left on the glass, or the page went away: nothing may stay pressed, whatever the browser forgot to tell
  for(const n of['touchstart','touchend','touchcancel'])addEventListener(n,e=>{if(!e.touches||!e.touches.length&&n!=='touchstart')this.free();else this.check(e.touches);},{capture:true,passive:true});addEventListener('blur',()=>this.free());document.addEventListener('visibilitychange',()=>{if(document.hidden)this.free();});}
 free(){for(const f of this.pads||[])f();}
 /** every control that thinks it is held has to have a finger on the glass that started on it */
 check(T){for(const f of this.pads||[])if(f.el._id!=null&&f.el._tp){let on=0;for(const t of T)if(f.el.contains(t.target)){on=1;break;}if(!on)f();}}
 /** local coordinates even when the page is shown rotated in portrait */
 pt(e){const w=innerWidth;return this.o.rot?{x:e.clientY,y:w-e.clientX}:{x:e.clientX,y:e.clientY};}
 pad(el,fn,single=false){// every control tracks its own finger
  const h=e=>{e.preventDefault();e.stopPropagation();};el.addEventListener('pointerdown',e=>{h(e);if(single&&el._id!=null)return;this.kind=e.pointerType==='mouse'?this.kind:'touch';try{el.setPointerCapture(e.pointerId);}catch(_){}el._id=e.pointerId;el._tp=e.pointerType==='touch';fn('down',this.pt(e),el);});el.addEventListener('pointermove',e=>{if(el._id===e.pointerId){h(e);fn('move',this.pt(e),el);}});const up=e=>{if(el._id===e.pointerId){h(e);el._id=null;fn('up',this.pt(e),el);}};this.pads=this.pads||[];const off=()=>{if(el._id!=null){el._id=null;fn('up',{x:0,y:0},el);}};off.el=el;this.pads.push(off);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('contextmenu',h);}
 box(el){const r=el.getBoundingClientRect();return this.o.rot?{x:r.top,y:innerWidth-r.right,w:r.height,h:r.width}:{x:r.left,y:r.top,w:r.width,h:r.height};}
 bindWalking(el){
  this.walk={side:0,forward:0};
  this.pad(el,(t,p)=>{
   const b=this.box(el),r=Math.max(1,b.w*.34);
   const x=t==='up'?0:(p.x-b.x-b.w*.5)/r;
   const y=t==='up'?0:(p.y-b.y-b.h*.5)/r;
   const d=Math.hypot(x,y),s=d<.1?0:1/Math.max(1,d);
   this.walk.side=x*s;this.walk.forward=-y*s;
   el.classList?.toggle('running',d>=.84);
   el.firstElementChild.style.transform=`translate(${r*x*s}px,${r*y*s}px)`;
  },true);
 }
 /** on foot: the left thumb walks from wherever it lands, a finger on the right turns the head */
 bindStroll(l,r){this.walk=this.walk||{side:0,forward:0};this.turned={x:0,y:0};let o=null,q=null;const knob=l.firstElementChild;
  this.pad(l,(t,p)=>{
   if(t==='down'){
    const b=this.box(l);
    // The full throw is the visible radius in either phone orientation.
    // The touch area above and below the stick can be much taller.
    o={x:p.x,y:p.y,r:Math.max(1,this.box(knob).w*.5)};
    knob.style.left=(p.x-b.x)+'px';knob.style.top=(p.y-b.y)+'px';l.classList.add('on')
   }
   if(t==='up'||!o){
    o=null;this.walk.side=this.walk.forward=0;
    l.classList.remove('on','running');return
   }
   const x=(p.x-o.x)/o.r,y=(p.y-o.y)/o.r,d=Math.hypot(x,y),s=d<.12?0:1/Math.max(1,d);
   this.walk.side=x*s;this.walk.forward=-y*s;
   l.classList.toggle('running',d>=.84);
   knob.style.setProperty('--x',x*s*o.r*.58+'px');
   knob.style.setProperty('--y',y*s*o.r*.58+'px')
  },true);
  this.pad(r,(t,p)=>{if(t==='up'){q=null;return}if(t==='move'&&q){this.turned.x+=(p.x-q.x)*.0062;this.turned.y+=(p.y-q.y)*-.0042}q={x:p.x,y:p.y}},true)}
 looking(){const t=this.turned,k=[(t?.x||0)+(this.lookX||0)*.05,(t?.y||0)-(this.lookY||0)*.03];if(t)t.x=t.y=0;return k}
 walking(){
  const k=this.k,p=this.walk;
  const forward=+(!!(k.ArrowUp||k.KeyW))-+(!!(k.ArrowDown||k.KeyS));
  const right=+(!!(k.ArrowRight||k.KeyD))-+(!!(k.ArrowLeft||k.KeyA));
  // Only sprint in the outer band. A short drag still lets the
  // player walk slowly to the handle or frame a close-up.
  const ax=(p?.forward||0)+(this.walkY||0),az=(p?.side||0)+(this.walkX||0);
  const run=k.ShiftLeft||k.ShiftRight?1:cl((Math.hypot(ax,az)-.72)/.25,0,1);
  return [forward+ax,right+az,run];
 }
 bindSteer(el){const T=this.touch;let x0=0;this.pad(el,(t,p)=>{const R=this.steerR||52;
  // Arrow mode uses the two halves of the same touch area.
  if(this.o.steer==='btn'){const b=this.box(el);T.on=false;T.st=0;T.dir=t==='up'?0:(p.x-b.x)<b.w*.5?-1:1;el.classList.toggle('l',T.dir<0);el.classList.toggle('r',T.dir>0);return;}T.dir=0;
  if(t==='down'){T.on=true;x0=p.x;T.st=0;const b=el.getBoundingClientRect?this.box(el):{x:0,y:0};T.y0=p.y-b.y;T.bx=b.x;}
  else if(t==='move'){
   let d=p.x-x0;
   // Move the origin as soon as the *effective* axis saturates.
   // At high sensitivity full lock is reached before the pad edge.
   const limit=R/Math.max(1,this.o.sens||1);
   d=cl(d,-limit,limit);
   x0=p.x-d;
   T.st=d/R;
  }else{T.on=false;T.st=0;}T.x0=x0-(T.bx||0);
 },true);}
 /** one thumb works both pedals: whichever of the two lies under it is down, no need to lift. A tap is a dab, holding it floors it.
  *  Only the expert's pedals have travel: keep the thumb there and draw it down, the foot comes off as far as the thumb went; push it up and the foot goes
  *  down again, from wherever it is. In the expert's car a roll toward the gas and back drops the gear, heel and toe */
 bindPedals(bEl,tEl){const T=this.touch,E={brk:bEl,thr:tEl};
  const press=(k,p,first)=>{const el=E[k],b=this.box(el),R=Math.max(38,Math.min(b.h*.60,96)),dead=R*.10;if(first||el._y===undefined)el._y=p.y;let d=p.y-el._y;if(d<0){el._y=p.y;d=0}if(d>R+dead){el._y+=d-R-dead;d=R+dead}T[k]=this.o.full?1:travel((d-dead)/R);el.style.setProperty('--v',T[k].toFixed(2));el.classList.add('on');el.classList.toggle('soft',T[k]<.97);};
  const lift=k=>{T[k]=0;E[k].style.setProperty('--v',0);E[k].classList.remove('on','soft');E[k]._y=undefined;};const heel=(el,on)=>{if(!!el._h===on)return;el._h=on?1:0;this.act.push(on?'heel1':'heel0');bEl.classList.toggle('heel',on);};
  for(const k0 of['brk','thr']){const el=E[k0];this.pad(el,(t,p)=>{if(t==='down'){el._k=k0;el._x=p.x;press(k0,p,true);return;}if(t==='up'){heel(el,false);lift(el._k||k0);el._k=null;return;}
   const B=this.box(bEl),G=this.box(tEl);let k=el._k||k0;if(G.w>0&&B.w>0){const mid=(B.x+B.w+G.x)/2;if(k==='brk'&&p.x>mid+G.w*.10){heel(el,false);lift('brk');k='thr';E.thr._y=undefined;}else if(k==='thr'&&p.x<mid-B.w*.06){lift('thr');k='brk';el._x=p.x;E.brk._y=undefined;}}
   el._k=k;press(k,p);if(k==='brk'&&!this.o.full){const d=(p.x-el._x)/B.w;if(!el._h){if(p.x<el._x)el._x+=(p.x-el._x)*.25;if(d>.34){el._m=d;heel(el,true);}}else{el._m=Math.max(el._m,d);if(d<.15||d<el._m-.26){el._x=p.x;heel(el,false);}}}});}}
 bindHold(el,key){const T=this.touch;this.pad(el,t=>{T[key]=t==='up'?0:1;el.classList.toggle('on',t!=='up');});}
 /** press, hold, release: two actions */
 bindPress(el,a,b){this.pad(el,t=>{if(t==='down'){this.act.push(a);el.classList.add('on');}else if(t==='up'){this.act.push(b);el.classList.remove('on');}});}
 bindTap(el,name){this.pad(el,t=>{if(t==='down'){this.act.push(name);el.classList.add('on');setTimeout(()=>el.classList.remove('on'),110);}});}
 async askTilt(){try{if(window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission){const r=await DeviceOrientationEvent.requestPermission();if(r!=='granted')return false;}if(!this.tl){this.tl=e=>{if(e.beta==null)return;// roll of the phone held in landscape
      const a=(screen.orientation&&screen.orientation.angle)||window.orientation||0;let v;if(a===90||this.o.rot)v=e.beta;else if(a===-90||a===270)v=-e.beta;else v=e.gamma;this.tilt.raw=v;this.tilt.on=true;};addEventListener('deviceorientation',this.tl);}return true;}catch(e){return false;}}
 poll(dt,spd){const k=this.k,T=this.touch;const now=performance.now();let st=0,thr=0,brk=0,hb=0;
  // keyboard steering builds up over time, faster at low speed, and centres itself
  const kd=(k.ArrowRight||k.KeyD?1:0)-(k.ArrowLeft||k.KeyA?1:0);const rate=kd?(Math.sign(kd)!==Math.sign(this.ks)&&this.ks?12:4.2+3.0*Math.exp(-spd/18)):9;this.ks+=cl(kd-this.ks,-dt*rate,dt*rate);let kst=Math.sign(this.ks)*Math.pow(Math.abs(this.ks),1.15);
  if(k.ArrowUp||k.KeyW)thr=1;if(k.ArrowDown||k.KeyS)brk=1;if(k.Space)hb=1;st=kst;
  // gamepad
  this.walkX=this.walkY=0;
  let gs=[];if(!this.noPad&&navigator.getGamepads)try{gs=navigator.getGamepads();}catch(e){this.noPad=1;}let g=null;for(const q of gs)if(q&&q.connected&&q.axes.length>=2){g=q;break;}if(g){const dz=(v,d)=>Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d);const x=dz(g.axes[0],.10);this.walkX=x;this.walkY=-dz(g.axes[1],.10);this.lookX=g.axes.length>3?dz(g.axes[2],.14):0;this.lookY=g.axes.length>3?dz(g.axes[3],.14):0;const b=i=>g.buttons[i]?g.buttons[i].value||(g.buttons[i].pressed?1:0):0;const act=Math.abs(x)>.2||Math.abs(this.walkY)>.2||b(3)||b(7)>.2||b(6)>.2||b(0)||b(1);if(act)this.kind='pad';if(this.kind==='pad'){st+=Math.sign(x)*Math.pow(Math.abs(x),1.35);thr=Math.max(thr,b(7));brk=Math.max(brk,b(6));hb=Math.max(hb,b(0)>.5?1:0);const e=(i,n)=>{const v=b(i)>.5,o=this.pb&&this.pb[i];if(v&&!o)this.act.push(n);else if(!v&&o&&n==='heel1')this.act.push('heel0');return v;};const pb={};for(const[i,n]of[[5,'up'],[4,'heel1'],[2,'heel1'],[1,'nos'],[3,'cam'],[9,'pause'],[8,'reset'],[0,'ok']])pb[i]=e(i,n);this.pb=pb;}}
  // touch
  if(T.on||T.thr||T.brk||T.hb||this.kind==='touch'){const s=steeringAxis(T.st,this.o.sens);st+=Math.sign(s)*Math.pow(Math.min(1,Math.abs(s)),1.12);const bd=T.dir||0,br=bd?(bd*this.bs<0?14:5.2*this.o.sens):10;this.bs+=cl(bd-this.bs,-dt*br,dt*br);if(this.o.steer==='btn')st+=Math.sign(this.bs)*Math.pow(Math.abs(this.bs),1.2);thr=Math.max(thr,T.thr);brk=Math.max(brk,T.brk);hb=Math.max(hb,T.hb);}
  if(this.o.steer==='tilt'&&this.tilt.on&&!T.on&&this.kind==='touch'){const v=steeringAxis((this.tilt.raw-this.tilt.z)/24,this.o.sens);const q=Math.abs(v)<.05?0:v;st+=Math.sign(q)*Math.pow(Math.abs(q),1.4);}
  this.st=cl(st,-1,1);this.thr=thr;this.brk=brk;this.hb=hb;if(this.o.autoThr&&!brk)this.thr=hb?0:1;return this;}
 take(){const a=this.act;this.act=[];return a;}
}
