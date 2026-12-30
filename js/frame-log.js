// A short, local record of actual animation callbacks. This is separate
// from the 20 Hz pedal plot. One row per rendered frame, irrespective of
// physics substeps, recording speed or the display's nominal refresh rate.
const fields=['ms','input','tyre','front','wheel','left','right','leftOpen','rightOpen','glide','grab','lean','eyes','held','transfer','unwind','lever','lap','button','hook','view'];
const N=fields.length,capacity=12*240;
const deg=180/Math.PI;
function openness(u){
 if(!u)return NaN;
 // A hand crossing the wheel opens at the wrist before the finger curl settles.
 return Math.max(u.fingers?.value.x||0,u.releaseGrip?.value||0);
}
function angle(u){
 const p=u?.wheelAt?.value;
 // Discard an old contact if the prop hand, gear lever or door now
 // owns the wrist. Angles are in the fixed wheel plane (+Y is up).
 if(u?.hiddenHand?.value>.5||p?.w>.055||(p?.w>.004&&u?.releaseGrip?.value>.22))return NaN;
 return p?Math.atan2(p.y,p.x)*deg:NaN;
}
// The player's seat continues to pose the arms in chase view. During
// a kit swap there may be no matching seat. Don't log a stale pose or
// the other driver's cabin in its place.
export function recordTurn(log,g,ms,input){
 const car=g.race.p,seat=g.v.seats?.[0];
 const driver=!g.foot&&!g.board&&seat?.kit?.id&&seat.kit.id===car?.sp?.id?seat:null;
 const view=g.cam.inside?1:g.cam.mode==='hood'?3:2;
 log.frame(ms,input.st,car,driver,input.steeringHeld,view);
}
export class FrameLog{
 constructor(tag=null,detail=true){
  this.detail=detail;
  this.data=new Float32Array(N*capacity);
  this.tag=tag;
  this.reset();
 }
 reset(){
  this.count=0;this.elapsed=0;this.redraw=0;this.car=null;
  if(this.tag)this.tag.hidden=true;
 }
 // A frame interval belongs to this run only if both its endpoints
 // are in the same race. Do not count a loading screen or an app resume.
 frame(ms,input,car,cab,held=false,view=0){
  if(!car||this.car!==car){
   if(this.car||this.count)this.reset();
   this.car=car;
   return;
  }
  this.push(ms,input,car,cab,held,view);
 }
 push(ms,input,car,cab,held=false,view=0){
  if(!Number.isFinite(ms)||ms<=0)return;
  const l=cab?.p?.handL?.material?.uniforms,r=cab?.p?.handR?.material?.uniforms;
  const a=this.data,i=N*(this.count++%capacity),p=car.posture;
  a[i]=ms;
  a[i+1]=input;
  a[i+2]=car.steerA*deg;
  a[i+3]=car.wheelA*deg;
  a[i+4]=cab?cab.st*deg:NaN;
  // A right wrist may move to the shifter or the driver's lap. Its
  // pivot uniform can still contain the old, unattached contact.
  const lever=cab?.reach||0,lap=cab?.easing?.lap||0,button=cab?.press||0;
  a[i+5]=button>.075?NaN:angle(l);
  a[i+6]=lever>.075||lap>.075?NaN:angle(r);
  a[i+7]=openness(l);
  a[i+8]=openness(r);
  a[i+9]=cab?.glide??NaN;
  a[i+10]=cab?.grab??NaN;
  a[i+11]=p?.right*1000;a[i+12]=p?.eyeRight*1000;
  const pass=cab?.passHold;
  a[i+13]=+!!held;a[i+14]=+!!(pass?.stage||pass?.next?.reverse);
  a[i+15]=+!!pass?.relax;
  a[i+16]=lever;a[i+17]=lap;a[i+18]=button;
  // The sign names the hand, the magnitude the phase of the turn.
  a[i+19]=pass?.moving?.scoop?2*pass.moving.side:pass?.next?.reverse?pass.next.side:0;
  a[i+20]=cab?view:0;
  this.elapsed+=ms;
  if(this.tag&&this.elapsed-this.redraw>=500){
   const q=this.stats(2000);
   this.redraw=this.elapsed;
   this.tag.hidden=false;
   this.tag.textContent=Math.round(q.fps)+' fps'+(this.detail?' · P95 '+q.p95.toFixed(1)+' ms':'');
  }
 }
 window(ms=12000){
  let i=this.count,total=0;
  const lo=Math.max(i-capacity,0);
  while(i>lo&&total<ms-.01)total+=this.data[(--i%capacity)*N];
  return {first:i,total};
 }
 stats(ms){
  const {first,total}=this.window(ms),frames=this.count-first;
  const times=new Float32Array(frames);
  let slow=0;
  for(let i=first;i<this.count;i++){
   const t=this.data[(i%capacity)*N];
   times[i-first]=t;
   if(t>33.4)slow++;
  }
  times.sort();
  return {frames,ms:total,fps:total?1000*frames/total:0,over33ms:slow,
   p50:times[Math.ceil(frames*.50)-1]||0,p95:times[Math.ceil(frames*.95)-1]||0};
 }
 samples(ms){
  const out=[];
  for(let i=this.window(ms).first;i<this.count;i++){
   const row={},k=(i%capacity)*N;
   for(let j=0;j<N;j++)row[fields[j]]=this.data[k+j];
   out.push(row);
  }
  return out;
 }
}
// 0 is fully off for players. Developer links can still sample a run
// without a visible label, even if the player hides the counter.
export function frameLog(app,qs,mode=qs.get('fps')==='1'?2:0){
 if(mode!==1&&mode!==2)return qs.has('dev')?new FrameLog():null;
 const tag=document.createElement('span');
 tag.setAttribute('aria-hidden','true');
 tag.style.cssText='position:absolute;top:2%;left:20%;z-index:15;color:white;background:#0c101abf;border-radius:.28em;padding:.25em .5em;white-space:nowrap;font:600 clamp(9px,2.3vmin,15px) monospace;pointer-events:none';
 app.append(tag);
 return new FrameLog(tag,mode===2);
}
