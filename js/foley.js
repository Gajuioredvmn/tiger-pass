import {BETEL,handoff} from './routine.js';
import {exchangeAtLips} from './smoke.js';
// First-person sounds are keyed off contact in the rendered pose. Don't
// replay all the crossed markers after a seek or a change of driver.
export function driverCues(prev,cab,car,clock,gesture,emit){
 const t=gesture||0,f=car.flick||0;
 const phase=cab.phase,reach=cab.reach,rest=cab.lean;
 const contact=car.sp.id==='okami'&&!car.relight&&exchangeAtLips(handoff('okami',car.activity,car.actTime));
 const current={car,window:cab.U?.uWindow?.value||0,contact,pull:car.lipDraw||0,cloud:car.exhaleTime||0,reset:car.resetId,clock,t,f,phase,reach,rest,
  activity:car.activity,act:car.actTime||0,shock:car.posture?.shock||0,grab:cab.grab||0,wheel:cab.st,adjust:cab.gripAdjust||0,exit:car.roadExit||0,relief:car.posture?.release||0,slide:0};
 if(!prev||prev.car!==car||prev.reset!==car.resetId||clock<=prev.clock||
    clock-prev.clock>.15){
  // Landing in the middle of an overtake must not restart the breath
  // as the newly initialised shoulder spring settles into its pose.
  if(car.passAge>.48)current.breath=clock;
  return current;
 }
 const id=car.sp.id,road=car.roadGesture||0;
 const cue=(sound,pan=0,gain=1)=>emit({t:'driver',sound,pan,gain});
 const speed=(current.window-prev.window)/(clock-prev.clock);
 const dir=Math.abs(speed)>.1?Math.sign(speed):0;
 current.motor=dir;
 if(dir&&dir!==prev.motor&&prev.motor!==undefined)cue('window',-.77,.78);
 // The soft stop in the upper channel is separate from the motor.
 // Track real travel so a short crack and a full opening end on time.
 current.closing=dir<0||!dir&&prev.closing&&prev.window>.002;
 if(current.closing&&current.window<=.002&&prev.window>.002)cue('seal',-.77,.84);
 const cross=at=>prev.t<at&&t>=at&&t-prev.t<.4;
 if(!contact&&!prev.contact&&prev.relief<.31&&current.relief>=.31&&!t&&!f&&(car.brk||0)<.08&&
    clock-(prev.breath??-9)>2.7){
  cue('exhale',0,.58);
  current.breath=clock;
 }else current.breath=t||f?clock:prev.breath;
 if(current.shock>.61&&prev.shock<=.61&&clock-(prev.breath??-9)>2.7&&!t){
  cue('gasp',0,.84);current.breath=clock;
 }
 if(current.grab>.31&&prev.grab<=.31)cue('catch',-.18*(cab.guide||0),.81);
 if(car.activity&&prev.activity===car.activity&&!car.actExit){
  const hit=x=>prev.act<x&&current.act>=x;
  if(car.activity==='drink'){
   if(hit(.46))cue('lift',-.56,.76);
   if(hit(1.22))cue('sip',-.08);
   if(hit(2.17))cue('set',-.55,.74);
  }
  if(car.activity==='meal'&&hit(.56))cue('lift',.27,.51);
  if(car.activity==='beat'&&(car.posture?.pressure||0)<.34&&!car.response?.hold&&Math.floor(current.act*2.1+.14)!==Math.floor(prev.act*2.1+.14))cue('catch',.28,.38);
  if(car.activity==='cuff'&&hit(.22))cue('cloth',.27);
 }
 if(id==='okami'){
  if(contact&&!prev.contact)cue('inhale',-.09,.75);
  if(current.pull>0&&!prev.pull)cue('inhale',-.11,.8);
  if(current.cloud>0&&(!prev.cloud||current.cloud<prev.cloud))cue('exhale',-.13);
  if(road>0){
   if(cross(1.12))cue('inhale',-.09);
  }else if(!f){
   if(cross(1.52))cue('inhale',-.09,.75);
  }
  if(prev.f<1.88&&f>=1.88&&f-prev.f<.16&&rest>.75)cue('ash',-.72);
 }
 if(id==='rusa'&&prev.t<=0&&t<=0){
  if(prev.t>-.41&&t<=-.41)cue('lift',.45);
  if(prev.t>-BETEL.juice&&t<=-BETEL.juice&&!car.roadExit)cue('spit',.19);
  if(prev.t> -BETEL.land&&t<=-BETEL.land)cue('drop',.12);
  if(prev.t> -1.78&&t<=-1.78)cue('set',.45);
  if(prev.exit<.56&&car.roadExit>=.56&&t<-.42&&t> -1.77)cue('set',.45,.78);
 }
 const crossed=Math.floor(Math.abs(prev.phase)+.5)!==Math.floor(Math.abs(phase)+.5);
 const shifting=prev.reach<.16&&reach>=.16;
 const moving=shifting||prev.rest<.1&&rest>=.1||prev.rest>.85&&rest<=.85||
  cross(.27)||prev.t>-.08&&t<=-.08||id==='okami'&&(cross(1.28)||cross(3.08)||cross(3.81));
 current.rustle=prev.rustle??-1;
 if((moving||crossed)&&clock-current.rustle>.21){
  cue('cloth',shifting||t<0?.36:-.29,crossed?.74:1);
  current.rustle=clock;
 }
 const turn=Math.abs(cab.st-prev.wheel);
 current.slide=turn>.004?prev.slide+turn:0;
 current.rub=prev.rub??-1;
 const seat=prev.adjust>.22&&current.adjust<=.22||prev.reach>.05&&reach<=.05||
   prev.rest>.05&&rest<=.05;
 if((seat||crossed||current.slide>.78)&&clock-current.rub>.19){
  cue('leather',cab.st<prev.wheel?-.22:.22,seat?.74:1);
  current.rub=clock;
  current.slide=0;
 }
 return current;
}

// Short filtered noise bursts and damped plastic resonances. Cached
// mono buffers use the same SFX bus and pan law as the steering clicks.
export function driverSample(ctx,kind){
 const seconds={window:.49,seal:.164,chew:.241,spit:.34,catch:.113,gasp:.62,sip:.44,leather:.19,cloth:.31,ash:.087,lift:.155,set:.22,drop:.16,inhale:1.37,exhale:2.32}[kind];
 const rate=24000,b=ctx.createBuffer(1,Math.ceil(rate*seconds),rate);
 const data=b.getChannelData(0);
 let seed=37141,high=0,low=0,air=0;
 for(let j=0;j<data.length;j++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  const noise=seed/2147483648-1,t=j/rate,u=t/seconds;
  high+=.67*(noise-high);low+=.18*(noise-low);air+=.04*(noise-air);
  const rasp=high-low,soft=low-air;
  const env=Math.sin(Math.PI*u);
  let sample;
  if(kind==='seal'){
   const pad=Math.sin(830*t)*Math.exp(-48*t);
   const felt=(soft+.45*rasp)*Math.exp(-83*t);
   sample=.52*pad+.42*felt+.29*Math.sin(1470*t)*Math.exp(-64*t);
  }else if(kind==='window'){
   // Door relay, then a damped regulator under load.
   const rot=t*1090-12*Math.exp(-t*26)-14*Math.exp((t-seconds)*27);
   sample=(.21*Math.sin(rot)+.12*Math.sin(2*rot)+.25*soft+.18*air)*
    Math.min(1,t*17,(seconds-t)*11)+(.69*rasp+.43*Math.sin(3520*t))*Math.exp(-85*t);
  }else if(kind==='chew'){
   // Dry fibre snap, a softer second compression and a wet release.
   const crunch=Math.exp(-28*t)+.63*Math.exp(-68*Math.abs(t-.047))+.39*Math.exp(-69*Math.abs(t-.086));
   sample=(1.12*rasp+1.48*soft)*crunch+.42*soft*env+
    .14*Math.sin(t*(2240-4100*t))*Math.exp(-Math.abs(t-.147)*47);
  }else if(kind==='spit'||kind==='sip'){
   const pour=kind==='spit';
   const pulse=Math.sin(t*(1030+(pour?-755:1270)*t)+.8*Math.sin(138*t));
   sample=(.71*soft+.28*rasp+.1*pulse)*env*(1+.4*Math.sin(t*112))+
     (pour?.64*rasp*Math.exp(-t*35):0);
  }else if(kind==='gasp'){
   sample=(.91*soft+.39*rasp)*Math.sin(u*2*Math.PI)*Math.sqrt(env);
  }else if(kind==='catch'){
   sample=(.91*soft+.31*rasp+.45*Math.sin(t*(966-2240*t)))*Math.exp(-t*39);
  }else if(kind==='leather'){
   const grain=.61+.23*Math.sin(142*t+520*t*t)+.13*Math.sin(t*471);
   sample=env*grain*(soft*1.37+.19*rasp)+.26*air*env;
  }else if(kind==='cloth'){
   sample=(soft+.38*rasp)*env*(.53+.27*Math.cos(t*42)+.08*Math.sin(t*179));
  }else if(kind==='inhale'||kind==='exhale'){
   const breathingIn=kind==='inhale';
   const shape=breathingIn?env*(.42+.76*u):Math.min(1,t*6)*Math.exp(-t*1.35)*(1-u*u);
   sample=(soft*1.12+air*.68+rasp*(breathingIn?.44:.13))*shape*(.87+.11*Math.sin(17*t));
  }else if(kind==='ash'){
   sample=(.9*rasp+.43*Math.sin(9300*t))*Math.exp(-t*123)+
    .4*soft*Math.exp(-Math.abs(t-.027)*176);
  }else if(kind==='drop'){
   sample=(.7*soft+.47*Math.sin(t*(2980+12500*t)))*Math.exp(-t*35);
  }else{
   const down=kind==='set',q=down?1:1.25;
   const r=t-.054;
   sample=(.48*rasp+.53*Math.sin(q*4345*t)+.3*Math.sin(q*7380*t))*Math.exp(-t*44)
    +soft*env*.44+(down&&r>0?.54*Math.sin(1270*r)*Math.exp(-r*33):0);
  }
  data[j]=Math.max(-1,Math.min(1,sample))*Math.min(1,j/12,(data.length-1-j)/80);
 }
 return b;
}
