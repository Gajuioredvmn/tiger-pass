// Player input: touch (thumb steering + pedals), keyboard, gamepad, tilt. Produces st/thr/brk/hb plus edge-triggered actions.
const cl=(v,a,b)=>v<a?a:v>b?b:v;
// Low sensitivity softens small corrections but still reaches full lock.
function steeringAxis(raw,sens){
 const x=cl(raw,-1,1),end=cl((Math.abs(x)-.5)*2,0,1);
 return cl(x*(sens+Math.max(0,1-sens)*end*end*(3-2*end)),-1,1);
}
// Thumb travel and the notches on the glass use one response curve.
// This is inverted only when the sensitivity or layout changes.
function slideAxis(raw,sens){
 const x=steeringAxis(raw,sens);
 return Math.sign(x)*Math.pow(Math.abs(x),1.12);
}
export function thumbOffset(axis,sens){
 if(!axis)return 0;
 const amount=Math.min(1,Math.abs(axis));
 let low=0,high=1/Math.max(1,sens);
 for(let i=0;i<17;i++){
  const x=(low+high)*.5;
  if(slideAxis(x,sens)<amount)low=x;else high=x;
 }
 return Math.sign(axis)*high;
}
/** how far down a pedal is when the thumb has been drawn back by u (0..1): fine near the top, where a tyre is at its limit */
export const travel=u=>u<=0?1:Math.max(.10,1-.90*Math.pow(Math.min(1,u),1.15))
// Android commonly reports 0.5, 1 or no pressure for the entire
// contact. A measured rise can make a press quicker, never take power
// away. Do not infer force from finger size, which also varies by angle.
function push(foot,e){
 const v=e?.pressure
 if(!Number.isFinite(v)||v<=0||v>1||e.pointerType==='mouse')return
 if(!foot.samples){foot.base=foot.prev=v;foot.samples=1;return}
 if(Math.abs(v-foot.prev)<.018)return
 foot.prev=v
 foot.samples++
 foot.base=Math.min(foot.base,v)
 if(foot.samples>=3)foot.boost=Math.max(foot.boost,band(.115,.34,v-foot.base))
}
function demand(f){
 // A deliberately lighter position is held indefinitely. Once the
 // thumb rolls back up the pedal it stays down without another tap.
 if(!f.adapt||f.manual||f.key==='brk')return f.level
 return Math.max(f.start+(1-f.start)*band(0,f.rise,f.age),f.boost)
}
// A thumb can travel past the painted ring. Leave flat spots wide
// enough to hold each pace, with a continuous ramp on both edges.
function band(start,end,d){
 const t=cl((d-start)/(end-start),0,1)
 return t*t*(3-2*t)
}
function walkingStick(el,p,x,y,origin){
 const d=Math.hypot(x,y)
 const s=d<.1?0:1/Math.max(1,d)
 let reach=d
 if(d>1&&origin){
  // The default left thumb position can be closer to the bezel
  // than two radii. Fit the outer bands into the remaining throw,
  // keeping the first three bands and the bearing untouched.
  const {left,right,above,below}=origin
  const edge=Math.min(x?(x<0?-left:right)/x:Infinity,y?(y<0?-above:below)/y:Infinity)*d
  const limit=cl(edge-.16,1.39,2.12)
  reach=1+(d-1)*1.12/(limit-1)
 }
 p.side=x*s;p.forward=-y*s;p.reach=reach
 const n=d<.12?0:d<.695?1:d<.932?2:reach<1.43?3:reach<1.94?4:5
 if(el._pace!==n){
  el._pace=n
  el.classList?.toggle('moving',n>0)
  el.classList?.toggle('running',n>=2)
  el.classList?.toggle('fast',n>=3)
  el.classList?.toggle('burst',n>=4)
  el.classList?.toggle('sprint',n===5)
 }
 return s
}
export class Input{
 constructor(root,onFoot=()=>false){this.root=root;this.st=0;this.thr=0;this.brk=0;this.hb=0;this.k={};this.act=[];this.kind='touch';this.touch={st:0,on:false,thr:0,brk:0,hb:0};this.gp=null;this.tilt={on:false,v:0,z:0};this.o={steer:'slide',drive:'flow',autoThr:false,sens:1,rot:false,full:true};this.ks=0;this.bs=0;this.last=0;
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
  const h=e=>{e.preventDefault();e.stopPropagation();};el.addEventListener('pointerdown',e=>{h(e);if(single&&el._id!=null)return;this.kind=e.pointerType==='mouse'?this.kind:'touch';try{el.setPointerCapture(e.pointerId);}catch(_){}el._id=e.pointerId;el._tp=e.pointerType==='touch';fn('down',this.pt(e),el,e);});el.addEventListener('pointermove',e=>{if(el._id===e.pointerId){h(e);fn('move',this.pt(e),el,e);}});const up=e=>{if(el._id===e.pointerId){h(e);el._id=null;fn('up',this.pt(e),el);}};this.pads=this.pads||[];const off=()=>{if(el._id!=null){el._id=null;fn('up',{x:0,y:0},el);}};off.el=el;this.pads.push(off);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('contextmenu',h);}
 box(el){const r=el.getBoundingClientRect();return this.o.rot?{x:r.top,y:innerWidth-r.right,w:r.height,h:r.width}:{x:r.left,y:r.top,w:r.width,h:r.height};}
 stickEdges(x,y,r){
  const w=this.o.rot?innerHeight:innerWidth,h=this.o.rot?innerWidth:innerHeight
  return {left:x/r,right:(w-x)/r,above:y/r,below:(h-y)/r}
 }
 bindWalking(el){
  this.walk={side:0,forward:0};
  let edges
  this.pad(el,(t,p)=>{
   const b=this.box(el),r=Math.max(1,b.w*.34);
   if(t==='down')edges=this.stickEdges(b.x+b.w*.5,b.y+b.h*.5,r)
   const x=t==='up'?0:(p.x-b.x-b.w*.5)/r;
   const y=t==='up'?0:(p.y-b.y-b.h*.5)/r;
   const s=walkingStick(el,this.walk,x,y,edges);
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
    o.edges=this.stickEdges(p.x,p.y,o.r)
    knob.style.left=(p.x-b.x)+'px';knob.style.top=(p.y-b.y)+'px';l.classList.add('on')
   }
   if(t==='up'||!o){
    o=null;walkingStick(l,this.walk,0,0)
    l.classList.remove('on');return
   }
   const x=(p.x-o.x)/o.r,y=(p.y-o.y)/o.r
   const s=walkingStick(l,this.walk,x,y,o.edges)
   knob.style.setProperty('--x',x*s*o.r*.58+'px');
   knob.style.setProperty('--y',y*s*o.r*.58+'px')
  },true);
  this.pad(r,(t,p)=>{if(t==='up'){q=null;return}if(t==='move'&&q){this.turned.x+=(p.x-q.x)*.0062;this.turned.y+=(p.y-q.y)*-.0042}q={x:p.x,y:p.y}},true)}
 looking(dt=1/60){
  // Touch reports a displacement. A held right stick is a rate.
  const t=this.turned
  const k=[(t?.x||0)+(this.lookX||0)*3*dt,(t?.y||0)-(this.lookY||0)*1.8*dt]
  if(t)t.x=t.y=0
  return k
 }
 walking(){
  const k=this.k,p=this.walk;
  const forward=+(!!(k.ArrowUp||k.KeyW))-+(!!(k.ArrowDown||k.KeyS));
  const right=+(!!(k.ArrowRight||k.KeyD))-+(!!(k.ArrowLeft||k.KeyA));
  const ax=(p?.forward||0)+(this.walkY||0),az=(p?.side||0)+(this.walkX||0)
  if(forward||right){
   if(k.Space)return k.ShiftLeft||k.ShiftRight?[forward,right,1,1,1]:[forward,right,1,1]
   if(k.ShiftLeft||k.ShiftRight)return [forward,right,1]
   if(k.KeyZ){const j=.90/Math.hypot(forward,right);return [j*forward,j*right,.72]}
   return [forward,right,0]
  }
  // Keep the bearing even on the diagonals of a square gamepad.
  // Full stick is the familiar fast run. Hold RT for the burst, then click the stick to sprint.
  const d=Math.hypot(ax,az)
  if(d<=.6)return [ax,az,0]
  const jog=band(.615,.766,d),fast=band(.87,1,d)
  const scale=(Math.min(d,.615)+.285*jog+.1*fast)/d
  const burst=fast*Math.max(band(1.25,1.61,p?.reach||0),this.trigger||0)
  const v=[ax*scale,az*scale,.72*jog+.28*fast]
  if(burst){
   v.push(burst)
   const sprint=burst*Math.max(band(1.76,2.12,p?.reach||0),this.fullRun||0)
   if(sprint)v.push(sprint)
  }
  return v
 }
 steerLayout(rot,radius){
  const T=this.touch;
  if(T.on){
   if(this.o.rot!==rot)T.rebase=true;
   T.steerX+=T.st*((this.steerR||52)-radius);
   T.x0=T.steerX-(T.bx||0);
  }
  this.o.rot=rot;
  this.steerR=radius;
 }
 bindSteer(el){const T=this.touch;this.pad(el,(t,p)=>{const R=this.steerR||52;
  // Arrow mode uses the two halves of the same touch area.
  if(this.o.steer==='btn'){const b=this.box(el);T.on=false;T.st=0;T.dir=t==='up'?0:(p.x-b.x)<b.w*.5?-1:1;el.classList.toggle('l',T.dir<0);el.classList.toggle('r',T.dir>0);return;}T.dir=0;
  if(t==='down'){T.on=true;T.st=0;T.steerX=p.x;T.rebase=false;const b=el.getBoundingClientRect?this.box(el):{x:0,y:0};T.y0=p.y-b.y;T.bx=b.x;}
  else if(t==='move'){
   if(T.rebase){
    // Keep the turn under a captured pointer across a 90° rotation,
    // without reading travel from the other axis. Never make the
    // player release a live pointer and start the turn over.
    const b=this.box(el);
    T.bx=b.x;T.y0=p.y-b.y;T.steerX=p.x-T.st*R;T.rebase=false;
   }
   let d=p.x-T.steerX;
   // Move the origin as soon as the *effective* axis saturates.
   // At high sensitivity full lock is reached before the pad edge.
   const limit=R/Math.max(1,this.o.sens||1);
   d=cl(d,-limit,limit);
   T.steerX=p.x-d;
   T.st=d/R;
  }else{T.on=false;T.st=0;}T.x0=T.steerX-(T.bx||0);
 },true);}
 // Keep a separate contact per pointer. One thumb can roll across the
 // gap. Two thumbs never cancel or take over one another's pedal.
 bindPedals(bEl,tEl){
  const T=this.touch,E={brk:bEl,thr:tEl},feet=[]
  const heel=(f,on)=>{
   if(f.heel===on)return
   f.heel=on;this.act.push(on?'heel1':'heel0');bEl.classList.toggle('heel',on)
  }
  const update=f=>{
   const v=demand(f),k=f.key,el=E[k]
   if(T[k]===v)return
   T[k]=v
   el.style.setProperty('--v',v.toFixed(2))
   el.classList.add('on');el.classList.toggle('soft',v<.97)
  }
  const lift=f=>{
   const k=f.key
   if(!k)return
   heel(f,false)
   T[k]=0;E[k].style.setProperty('--v',0);E[k].classList.remove('on','soft')
   f.key=null
  }
  const down=(f,key,p,e)=>{
   const fast=band(1,27,this.speed||0)
   Object.assign(f,{key,x:p.x,y:p.y,rot:this.o.rot,samples:0,boost:0,
    level:1,travel:0,manual:false,age:0,stamp:e?.timeStamp,start:.25+.23*fast,rise:.22-.09*fast,
    adapt:this.o.street&&this.o.full&&this.o.drive==='flow'&&(e?.pointerType==='touch'||e?.pointerType==='pen')})
   push(f,e);update(f)
  }
  this.stepPedals=dt=>{
   for(const f of feet)if(f.key==='thr'&&f.adapt&&!f.manual&&f.age<f.rise){
    // At low refresh rates the press may be newer than the last frame.
    // Some WebViews use epoch time instead of the performance clock.
    const elapsed=(performance.now()-f.stamp)*.001
    f.age+=elapsed>=0?Math.min(elapsed,dt):dt
    f.stamp=undefined
    update(f)
   }
  }
  for(const home of ['brk','thr']){
   const f={key:null,heel:false}
   feet.push(f)
   this.pad(E[home],(t,p,el,e)=>{
    if(t==='up'){lift(f);return}
    if(t==='down'){
     if(!feet.some(q=>q.key===home))down(f,home,p,e)
     return
    }
    if(!f.key)return
    const B=this.box(bEl),G=this.box(tEl)
    const k=f.key,brake=k==='brk',b=brake?B:G
    if(f.rot!==this.o.rot){
     // Keep partial travel if the phone's axes change mid-press.
     f.x=p.x;f.y=p.y-(f.travel||0);f.rot=this.o.rot;return
    }
    if(G.w>0&&B.w>0){
     const mid=(B.x+B.w+G.x)*.5,next=brake?'thr':'brk'
     const crossed=brake?p.x>mid+G.w*.10:p.x<mid-B.w*.06
     if(crossed){
      if(feet.some(q=>q.key===next))return
      lift(f);down(f,next,p,e);return
     }
    }
    if(f.adapt||!this.o.full){
     const range=cl(b.h*.60,38,96),dead=range*(f.adapt?.16:.10)
     let d=p.y-f.y
     if(d< -dead)f.manual=true
     if(d<0&&(f.manual||!f.adapt)){f.y=p.y;d=0}
     // Rolling back during the first fraction of a press must not
     // send full power. Enter manual travel at the CURRENT position.
     if(!f.manual&&d>dead){
      const start=(1-demand(f))/.9
      f.y-=range*Math.pow(start,1/1.15)
      d=p.y-f.y
      f.manual=true
     }
     if(d>range+dead){f.y+=d-range-dead;d=range+dead}
     f.travel=d
     f.level=travel((d-dead)/range)
     if(!f.manual)push(f,e)
     update(f)
    }
    if(brake&&!this.o.full&&B.w){
     const d=(p.x-f.x)/B.w
     if(!f.heel){
      if(p.x<f.x)f.x+=(p.x-f.x)*.25
      if(d>.34){f.far=d;heel(f,true)}
     }else{
      f.far=Math.max(f.far,d)
      if(d<.15||d<f.far-.26){f.x=p.x;heel(f,false)}
     }
    }
   },true)
  }
 }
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
  this.fullRun=this.trigger=this.walkX=this.walkY=this.lookX=this.lookY=0;
  let gs=[];if(!this.noPad&&navigator.getGamepads)try{gs=navigator.getGamepads();}catch(e){this.noPad=1;}let g=null;for(const q of gs)if(q&&q.connected&&q.axes.length>=2){g=q;break;}if(g){const dz=(v,d)=>Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d);const x=dz(g.axes[0],.10);this.walkX=x;this.walkY=-dz(g.axes[1],.10);this.lookX=g.axes.length>3?dz(g.axes[2],.14):0;this.lookY=g.axes.length>3?dz(g.axes[3],.14):0;const b=i=>g.buttons[i]?g.buttons[i].value||(g.buttons[i].pressed?1:0):0;const act=Math.abs(x)>.2||Math.abs(this.walkY)>.2||b(3)||b(7)>.2||b(6)>.2||b(0)||b(1);if(act)this.kind='pad';if(this.kind==='pad'){this.trigger=band(.16,.94,b(7));this.fullRun=b(10);st+=Math.sign(x)*Math.pow(Math.abs(x),1.35);thr=Math.max(thr,b(7));brk=Math.max(brk,b(6));hb=Math.max(hb,b(0)>.5?1:0);const e=(i,n)=>{const v=b(i)>.5,o=this.pb&&this.pb[i];if(v&&!o)this.act.push(n);else if(!v&&o&&n==='heel1')this.act.push('heel0');return v;};const pb={};for(const[i,n]of[[5,'up'],[4,'heel1'],[2,'heel1'],[1,'nos'],[3,'cam'],[9,'pause'],[8,'reset'],[0,'ok']])pb[i]=e(i,n);this.pb=pb;}}
  // touch
  this.speed=spd;this.stepPedals?.(dt)
  if(T.on||T.thr||T.brk||T.hb||this.kind==='touch'){st+=slideAxis(T.st,this.o.sens);const bd=T.dir||0,br=bd?(bd*this.bs<0?14:5.2*this.o.sens):10;this.bs+=cl(bd-this.bs,-dt*br,dt*br);if(this.o.steer==='btn')st+=Math.sign(this.bs)*Math.pow(Math.abs(this.bs),1.2);thr=Math.max(thr,T.thr);brk=Math.max(brk,T.brk);hb=Math.max(hb,T.hb);}
  if(this.o.steer==='tilt'&&this.tilt.on&&!T.on&&this.kind==='touch'){const v=steeringAxis((this.tilt.raw-this.tilt.z)/24,this.o.sens);const q=Math.abs(v)<.05?0:v;st+=Math.sign(q)*Math.pow(Math.abs(q),1.4);}
  // A touch held at centre remains a command. Arrow controls can
  // also cross zero while the new direction is already held. Preserve
  // the separate release signal for self-steer during an actual slide.
  this.steeringHeld=!!(T.on||T.dir||kd||
   this.kind==='pad'&&this.walkX||
   this.kind==='touch'&&this.o.steer==='tilt'&&this.tilt.on&&st);
  this.st=cl(st,-1,1);this.thr=thr;this.brk=brk;this.hb=hb;if(this.o.autoThr&&!brk)this.thr=hb?0:1;return this;}
 take(){const a=this.act;this.act=[];return a;}
}
