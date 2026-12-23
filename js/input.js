// Player input: touch (thumb steering + pedals), keyboard, gamepad, tilt. Produces st/thr/brk/hb plus edge-triggered actions.
const cl=(v,a,b)=>v<a?a:v>b?b:v;
export class Input{
 constructor(root){this.root=root;this.st=0;this.thr=0;this.brk=0;this.hb=0;this.k={};this.act=[];this.kind='touch';this.touch={st:0,on:false,thr:0,brk:0,hb:0};this.gp=null;this.tilt={on:false,v:0,z:0};this.o={steer:'slide',autoThr:false,sens:1,rot:false,full:true};this.ks=0;this.bs=0;this.last=0;
  addEventListener('keydown',e=>{if(e.repeat){if(/Arrow|Space/.test(e.code))e.preventDefault();return;}this.kind='key';this.k[e.code]=1;const m={KeyE:'up',ShiftLeft:'up',ShiftRight:'up',KeyQ:'heel1',ControlLeft:'heel1',KeyC:'cam',KeyR:'reset',Escape:'pause',KeyP:'pause',Enter:'ok',KeyV:'look',KeyM:'music'};if(m[e.code])this.act.push(m[e.code]);if(/Arrow|Space/.test(e.code))e.preventDefault();});
  addEventListener('keyup',e=>{this.k[e.code]=0;if(e.code==='KeyQ'||e.code==='ControlLeft')this.act.push('heel0');});addEventListener('blur',()=>{this.k={};});}
 /** local coordinates even when the page is shown rotated in portrait */
 pt(e){const w=innerWidth;return this.o.rot?{x:e.clientY,y:w-e.clientX}:{x:e.clientX,y:e.clientY};}
 pad(el,fn){// every control tracks its own finger
  const h=e=>{e.preventDefault();e.stopPropagation();};el.addEventListener('pointerdown',e=>{h(e);this.kind=e.pointerType==='mouse'?this.kind:'touch';try{el.setPointerCapture(e.pointerId);}catch(_){}el._id=e.pointerId;fn('down',this.pt(e),el);});el.addEventListener('pointermove',e=>{if(el._id===e.pointerId){h(e);fn('move',this.pt(e),el);}});const up=e=>{if(el._id===e.pointerId){h(e);el._id=null;fn('up',this.pt(e),el);}};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('contextmenu',h);}
 box(el){const r=el.getBoundingClientRect();return this.o.rot?{x:r.top,y:innerWidth-r.right,w:r.height,h:r.width}:{x:r.left,y:r.top,w:r.width,h:r.height};}
 bindSteer(el,knob){const T=this.touch;let x0=0;this.pad(el,(t,p)=>{const R=this.steerR||60;
  // two big arrows instead of a wheel
  if(this.o.steer==='btn'){const b=this.box(el);T.on=false;T.st=0;T.dir=t==='up'?0:(p.x-b.x)<b.w*.5?-1:1;el.classList.toggle('l',T.dir<0);el.classList.toggle('r',T.dir>0);return;}T.dir=0;if(t==='down'){T.on=true;x0=p.x;const b=this.box(el);if(knob){knob.style.left=(p.x-b.x)+'px';knob.style.top=(p.y-b.y)+'px';knob.classList.add('on');}T.st=0;}else if(t==='move'){let d=p.x-x0;if(Math.abs(d)>R){x0=p.x-Math.sign(d)*R;d=Math.sign(d)*R;}T.st=d/R;}else{T.on=false;T.st=0;knob&&knob.classList.remove('on');}if(knob)knob.style.setProperty('--a',(T.st*68).toFixed(1)+'deg');});}
 bindPedal(el,key,o={}){const T=this.touch;const set=p=>{const b=this.box(el);const y=1-(p.y-b.y)/b.h;// touch it = floor it. Only the expert gets a pedal with travel: upper half all the way down, lower edge half throttle
   T[key]=this.o.full?1:cl(.5+y*1.0,.5,1);el.style.setProperty('--v',T[key].toFixed(2));};this.pad(el,(t,p)=>{if(t==='up'){T[key]=0;el.style.setProperty('--v',0);el.classList.remove('on');if(o.heel&&el._h){el._h=0;this.act.push('heel0');el.classList.remove('heel');}}else{set(p);el.classList.add('on');
   // heel and toe: roll the thumb off the brake toward the throttle, roll back to drop the gear
   if(o.heel){const w=this.box(el).w;if(t==='down')el._x=p.x;const d=(p.x-el._x)/w;if(!el._h){if(p.x<el._x)el._x+=(p.x-el._x)*.25;if(d>.34){el._h=1;el._m=d;this.act.push('heel1');el.classList.add('heel');}}else{el._m=Math.max(el._m,d);if(d<.15||d<el._m-.26){el._h=0;el._x=p.x;this.act.push('heel0');el.classList.remove('heel');}}}}});}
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
  let gs=[];if(!this.noPad&&navigator.getGamepads)try{gs=navigator.getGamepads();}catch(e){this.noPad=1;}let g=null;for(const q of gs)if(q&&q.connected&&q.axes.length>=2){g=q;break;}if(g){const dz=(v,d)=>Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d);const x=dz(g.axes[0],.10);const b=i=>g.buttons[i]?g.buttons[i].value||(g.buttons[i].pressed?1:0):0;const act=Math.abs(x)>.2||b(7)>.2||b(6)>.2||b(0)||b(1);if(act)this.kind='pad';if(this.kind==='pad'){st+=Math.sign(x)*Math.pow(Math.abs(x),1.35);thr=Math.max(thr,b(7));brk=Math.max(brk,b(6));hb=Math.max(hb,b(0)>.5?1:0);const e=(i,n)=>{const v=b(i)>.5,o=this.pb&&this.pb[i];if(v&&!o)this.act.push(n);else if(!v&&o&&n==='heel1')this.act.push('heel0');return v;};const pb={};for(const[i,n]of[[5,'up'],[4,'heel1'],[2,'heel1'],[1,'up'],[3,'cam'],[9,'pause'],[8,'reset'],[0,'ok']])pb[i]=e(i,n);this.pb=pb;}}
  // touch
  if(T.on||T.thr||T.brk||T.hb||this.kind==='touch'){const s=T.st*this.o.sens;st+=Math.sign(s)*Math.pow(Math.min(1,Math.abs(s)),1.18);const bd=T.dir||0,br=bd?(bd*this.bs<0?14:5.2*this.o.sens):10;this.bs+=cl(bd-this.bs,-dt*br,dt*br);if(this.o.steer==='btn')st+=Math.sign(this.bs)*Math.pow(Math.abs(this.bs),1.2);thr=Math.max(thr,T.thr);brk=Math.max(brk,T.brk);hb=Math.max(hb,T.hb);}
  if(this.o.steer==='tilt'&&this.tilt.on&&!T.on&&this.kind==='touch'){const v=cl((this.tilt.raw-this.tilt.z)/24*this.o.sens,-1,1);const q=Math.abs(v)<.05?0:v;st+=Math.sign(q)*Math.pow(Math.abs(q),1.4);}
  this.st=cl(st,-1,1);this.thr=thr;this.brk=brk;this.hb=hb;if(this.o.autoThr&&!brk)this.thr=hb?0:1;return this;}
 take(){const a=this.act;this.act=[];return a;}
}
