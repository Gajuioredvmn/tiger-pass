// The test bench: the real car, with the real parts on it, driven over made-up roads by a hand that never varies. Whatever the game says about a car
// (the bars on the selection page, the figures in the garage) is read off here, so it cannot say anything the car does not do. Pure logic.
import {Track} from './track.js';import {Car,wrap} from './sim.js';import {CARS,TUNE_DEF,buildSpec,curve,AR} from './cars.js';import {Auto} from './ai.js';import {MODES,DT} from './race.js';import {hand} from './drive.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** flat and wide, with a curvature of its own (k as a function of the metre) */
const road=(n,kf=()=>0)=>{const a={};for(const q of['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr','tl','tr'])a[q]=new Float32Array(n);let x=0,z=0,h=0;for(let i=0;i<n;i++){const k=kf(i);a.x[i]=x;a.z[i]=z;a.th[i]=h;a.k[i]=k;x+=Math.cos(h+k/2);z+=Math.sin(h+k/2);h+=k;a.hl[i]=a.hr[i]=60;a.ll[i]=a.lr[i]=20;}return new Track({n,types:['open'],start:20,finish:n-10},a);};
let R_=null;const roads=()=>R_||(R_={straight:road(1100),b45:road(260,i=>i<120?0:sm(120,138,i)/45),b32:road(420,i=>i<120?0:sm(120,138,i)/32),b40:road(420,i=>i<120?0:sm(120,138,i)/40),ess:road(420,i=>i<120?0:i<175?sm(120,132,i)*(1-sm(163,175,i))/28:i<232?-sm(175,187,i)*(1-sm(220,232,i))/28:0)});
const side=c=>wrap(c.psi-Math.atan2(c.vz,c.vx));
/** the whole programme, stage by stage. pull: seconds to 200 on the speedometer · brake: metres from 143 to 60 · turn: degrees the nose has come round a quarter
 *  of a second after the wheel went over · angle: how far sideways · open: seconds sideways with the throttle open · loss: speed a slide costs with it shut (m/s) · keep: how long a slide
 *  lives with it shut and the wheel held
 *  · lift: how far the tail goes when the throttle shuts in a bend · swing: seconds until the nose has come 25 degrees round to the other side · grip: side force it holds at 100 km/h (g)
 *  · exit: seconds from 55 to 120 on the speedometer, foot down out of a slow bend · top: how fast it is after nine hundred metres flat out */
export function* programme(id,tune={},mode='expert'){const t=roads(),o={},sp=buildSpec(id,tune);
 const start=(tr,v,s)=>{const c=new Car(buildSpec(id,tune),tr);Object.assign(c.asst,MODES[mode].asst);c.reset(s,0,v);return c;};
 const go=(c,h,T,each)=>{const A=new Auto(.14),I={st:0,thr:0,brk:0,hb:0};for(let q=0;q<T;q+=DT){h(I,q);const g=A.step(DT,c,I.thr,I.brk);if(g)c.shift(g,false);c.step(DT,I);c.ev.length=0;if(each&&each(c,q)===false)return q;}return T;};
 let c=start(t.straight,0,30);o.pull=go(c,I=>{I.thr=1;},14,c=>c.spd*3.6*AR.show<200&&c.s<1080);yield;
 c=start(t.straight,11,30);c.boost=0;o.exit=go(c,(I,q)=>{I.thr=q>.2?1:0;},9,c=>c.spd*3.6*AR.show<120)-.2;yield;
 c=start(t.straight,36,100);go(c,I=>{I.thr=1;},40,c=>c.s<1000);o.top=c.spd*3.6*AR.show;yield;
 c=start(t.straight,33,30);go(c,I=>{I.thr=.3;},.4);{const s0=c.s;go(c,I=>{I.thr=0;I.brk=1;},9,c=>c.spd>14);o.brake=c.s-s0;}yield;
 c=start(t.b45,25,112);{let p0;go(c,(I,q)=>{I.thr=.4;I.st=q>.35?1:0;},.6,(c,q)=>{if(p0===undefined&&q>=.35)p0=c.psi;});o.turn=(c.psi-p0)*57.3;}yield;
 const slide=thr=>{const c=start(t.b32,24,112);let mx=0,T=0,v1=0,v2=0;go(c,(I,q)=>{I.st=q<.3?0:q<1.5?.8:q<2.4?.35:0;I.brk=q>.3&&q<.62?1:0;I.thr=q<.3?.4:q>.75?thr:0;},3.4,(c,q)=>{const b=Math.abs(side(c));mx=Math.max(mx,b);if(b>.17)T+=DT;if(q<.65)v1=c.spd;v2=c.spd;});return[mx*57.3,T,v2-v1];};
 {const a=slide(1);yield;const b=slide(0);o.angle=a[0];o.open=a[1];o.loss=-b[2];}yield;
 c=start(t.b32,24,112);{let T=0;go(c,(I,q)=>{I.st=q<.3?0:q<1.1?.8:.5;I.brk=q>.3&&q<.62?1:0;I.thr=q<.3?.4:0;},7,(c,q)=>{if(Math.abs(side(c))>.17)T=q-.3;else if(q>1.2)return false;});o.keep=T;}yield;
 c=start(t.b40,23,112);{let m=0;go(c,(I,q)=>{I.st=q<.3?0:.55;I.thr=q<1.3?.8:0;},2.6,(c,q)=>{if(q>1.35)m=Math.max(m,Math.abs(side(c)));});o.lift=m*57.3;}yield;
 c=start(t.ess,22,112);o.swing=2;let p1;go(c,(I,q)=>{I.st=q<.3?0:q<1.75?.8:-.9;I.brk=q>.3&&q<.6?1:0;I.thr=q>.8&&q<1.65?.6:q>1.75?.5:0;},4,(c,q)=>{if(q>1.75){if(p1===undefined)p1=c.psi;if(p1-c.psi>.436){o.swing=q-1.75;return false;}}});
 o.grip=(sp.aM+1.14*sp.cl/sp.m*625*sp.mu/9.81)*hand(sp).grip;return o;}
/** Results of programme(id, {}, 'expert'), rounded to three decimals.
 * The workshop compares fitted parts with this cached stock measurement.
 * Run tests/feel.mjs and tests/parts.mjs whenever the vehicle physics changes. */
export const STOCK={
 tsubame:{pull:8.358,exit:2.388,top:258.035,brake:36.356,turn:8.512,angle:33.311,open:2.229,loss:3.696,keep:5.654,lift:3.152,swing:0.2,grip:1.852},
 kitsune:{pull:5.979,exit:1.767,top:332.224,brake:38.984,turn:8.164,angle:53.278,open:3,loss:3.502,keep:6.062,lift:6.567,swing:0.192,grip:1.823},
 okami:{pull:6.017,exit:1.783,top:329.821,brake:41.05,turn:6.649,angle:27.274,open:1.971,loss:2.935,keep:4.758,lift:5.359,swing:0.296,grip:1.796},
 shihu:{pull:8.471,exit:2.292,top:295.285,brake:36.632,turn:10.212,angle:31.196,open:1.817,loss:3.521,keep:6.7,lift:24.535,swing:0.208,grip:1.909},
 mikado:{pull:6.179,exit:1.829,top:329.764,brake:37.063,turn:9.18,angle:34.803,open:2.258,loss:3.37,keep:5.783,lift:5.227,swing:0.167,grip:1.868},
 rusa:{pull:6.233,exit:1.808,top:319.49,brake:38.404,turn:7.626,angle:32.306,open:2.196,loss:2.473,keep:6.7,lift:5.086,swing:0.229,grip:1.815}};
const done=new Map(),key=(id,t,m)=>id+m+Object.keys(TUNE_DEF).map(k=>(t||{})[k]??TUNE_DEF[k]).join('');
for(const id in STOCK)done.set(key(id,{},'expert'),STOCK[id]);
/** all at once */
export function bench(id,tune,mode='expert'){const k=key(id,tune,mode);let o=done.get(k);if(!o){const g=programme(id,tune,mode);let r;do r=g.next();while(!r.done);done.set(k,o=r.value);}return o;}
/** a stage at a time between two pictures, so that nothing stutters; f(result) is called at once when it is known already. Returns a way to call it off */
export function benchSoon(id,tune,f,mode='expert'){const k=key(id,tune,mode);if(done.has(k)){f(done.get(k));return()=>{};}let off=false;const g=programme(id,tune,mode),step=()=>{if(off)return;const r=g.next();if(r.done){done.set(k,r.value);f(r.value);}else setTimeout(step,0);};setTimeout(step,0);return()=>{off=true;};}
/** four bars, 1 to 10: pull, corners, brakes, slides */
export const bars=o=>[8.9-(o.pull-5.9)*1.88,5.4+(o.turn*Math.pow(o.grip/1.86,1.5)-6.7)*1.2,9-(o.brake-36.36)*.79,3+(o.angle-27)*.25+(o.open-1.1)*1.2].map(v=>cl(v,1,10));
/** the power bench: [rpm, horsepower, newton metres] at the engine, as the workshop would print it */
export function dyno(id,tune){const e=buildSpec(id,tune).eng,o=[];for(let r=1500;r<=e.lim;r+=100){const b=e.turbo?sm(e.spool*.40,e.spool*.95,r):0,q=curve(e,r)*(1+(e.turbo||0)*b)/AR.push;o.push([r,q*r*2*Math.PI/60/735.5,q]);}return{red:e.red,lim:e.lim,p:o};}
