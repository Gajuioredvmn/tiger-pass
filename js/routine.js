// Simulation-clock gestures. Replay stores the action and its local
// time, including the interrupted part, so a camera cut cannot restart it.
export const activities=['','drink','pop','meal','beat','cuff'];
const order={
 tsubame:['drink','cuff'],kitsune:['pop','drink','cuff'],
 shihu:['meal','drink','cuff'],mikado:['beat','drink','cuff'],
 rusa:['drink','cuff'],okami:['drink','cuff']
};
const duration={drink:2.65,pop:7.2,meal:2.6,beat:2.1,cuff:1.1};
export function routine(c,t,h){
 const id=c.sp.id,list=order[id];
 if(!list)return;
 let s=c.routine;
 if(!s||s.reset!==c.resetId||t<s.last){
  s=c.routine={reset:c.resetId,due:id==='rusa'?15:id==='okami'?3:5,quiet:0,i:0};
  c.activity='';c.actTime=c.actExit=0;
 }
 s.last=t;
 if(c.roadGesture||c.flick||t<s.due)return;
 const active=c.activity,kind=active||list[s.i%list.length];
 const held=active==='pop'&&c.actTime>=1.1&&c.actTime<=5.65;
 const urgent=c.scr||c.hs||c.shT>0||c.brk>.22||Math.abs(c.beta)>.115||
  Math.abs(c.steerA)>.151||Math.abs(c.r||0)>.52;
 const steady=!urgent&&c.spd>7&&Math.abs(c.steerA)<.078&&c.brk<.10&&Math.abs(c.r||0)<.27;
 if(!active){
  if(c.handRoutine?.ashDue&&t>=c.handRoutine.ashDue-1&&t<c.handRoutine.due-3)return;
  s.quiet=steady?s.quiet+h:0;
  if(s.quiet<.31)return;
  const tr=c.tr;
  if(tr?.k)for(let d=0;d<c.spd*1.21;d+=4)
   if(Math.abs(tr.at(tr.k,c.s+d))>Math.max(.009,6/(c.spd*c.spd))){s.quiet=.20;return;}
  c.activity=kind;
 }
 // Leave a lollipop between the lips through the corner, both hands free.
 if(held&&c.actTime>=5.6&&!steady)return;
 if((urgent&&!held)||c.actExit){
  c.actExit=Math.min(1,c.actExit+h/.31);
  if(c.actExit<1)return;
  if(kind==='pop'&&c.actTime>5.6&&c.actTime<6.16){
   c.actTime=5.6;c.actExit=0;return;
  }
 }else{
  c.actTime+=h;
  if(c.actTime<duration[kind])return;
 }
 const done=c.actTime>=(kind==='pop'?6.16:kind==='beat'||kind==='cuff'?.5:1.39);
 if(done)s.i++;
 s.due=t+(done?(kind==='cuff'?17:12):2.6);
 s.quiet=0;c.activity='';c.actTime=c.actExit=0;
}
