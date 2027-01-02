// 開放的地方：每條路都通、路上沒有東西擋著、離得開馬路也回得來、會倒車、掉頭以後還是同一塊地
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {Ground,lie,hand,gapTo} from '../js/open.js'
import {Hide} from '../js/hide.js'
import {wrap} from '../js/sim.js'
import {RING} from '../js/people.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)},cl=(v,a,b)=>v<a?a:v>b?b:v
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
for(const id of RING.map(r=>r[0]).filter(k=>TRACKS[k].open)){
 const K=TRACKS[id],t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);const gp=await pack(K.dir+'ground.png'),g=new Ground(gp);lie(t,g)
 const line=t.line=new Line(t,JSON.parse(await readFile(new URL(K.dir+'line.json',ROOT))))
 // ---- the net
 /* 台北 is one road with squares and pavements beside it, 南方澳 a whole net of streets */const net=!!t.P,P_=t.P||[[0,t.L]];if(id==='nfa')ok(net&&t.P.length>5,'side streets');ok(t.L===P_[0][1],'the main road ends where it ends');const f=t.flip();lie(f,g);ok(f.L===t.L&&f.n===t.n,'turned round it is as long')
 for(let j=0;j<P_.length;j++){const[a,b]=P_[j];for(let s=a+3;s<b-3;s+=37){const m=t.mir(s);ok(m>=a&&m<=b,'mirrored inside its own piece');const p=t.pos(s,1.2),q=f.pos(m,-1.2);ok(Math.hypot(p.x-q.x,p.z-q.z)<.05&&Math.abs(p.y-q.y)<.05,`same place both ways ${j} ${s}`)}}
 ok(line.k.every(Number.isFinite),'line');ok((t.info.mouths||[]).every(([s,,,p])=>{const A=t.pos(t.far(s),0),B=t.pos(t.far(p),0);return Math.hypot(A.x-B.x,A.z-B.z)<16}),'streets meet')
 // ---- nothing stands in either lane, anywhere
 let worst=9,at='';for(const[a,b]of P_)for(let s=a+(a?2:100);s<b-(a?2:100);s+=1){if(t.deck[s|0]||!t.free(s,true)&&!t.free(s,false))continue;const wd=t.at(t.hr,s);for(const k of wd>12?[-1,-.62,.62,1]/* two rows of trees in the middle */:wd>9.2?[-1,-.45,.45,1]/* an island in the middle, two lanes on either hand */:[-1,0,1]){const d=wd>12?k*8.6:wd>9.2?k*5.75:k*Math.min(1.7,Math.max(.6,t.at(t.hr,s)-1.45)),p=t.pos(s,d),q=g.sd(p.x,p.z);if(q<worst){worst=q;at=`s ${s} d ${d.toFixed(1)}`}}}
 console.log(id,'pieces',P_.length,'mouths',(t.info.mouths||[]).length,'nearest thing to a lane',worst.toFixed(2),at);ok(worst>.55,'something stands in the road at '+at)
 // ---- a car
 const start=(s,d,v)=>{const R=new Race(t,line,{car:'tsubame',rival:'kitsune',rain:false,level:1,mode:'normal',seed:3});R.solo=true;R.phase='race';R.time=14;const p=R.p;p.tr=hand(t,p);p.reset(s,d,v);R.r.reset(26,-2,0);return R}
 const go=(R,P,v)=>{const p=R.p,I={st:0,thr:0,brk:0,hb:0};let i=0,n=0;while(i<P.length&&n<240*Math.max(60,P.length*1.1)){const[x,z]=P[i],D=Math.hypot(x-p.x,z-p.z);if(D<4.5){i++;continue}const a=wrap(Math.atan2(z-p.z,x-p.x)-(p.spd>1.5?Math.atan2(p.vz,p.vx):p.psi)),w=Math.min(v,5+D*.5*Math.max(.25,1-Math.abs(a)));I.st=cl(a*1.9,-1,1);I.thr=cl((w-p.spd)*.3+.1,0,1);I.brk=cl((p.spd-w-.8)*.18,0,.6);R.step(DT,I);R.ev.length=0;n++}return i>=P.length}
 // off the main road into the first side street, along it, and out at the other end
 if(net){const M=t.info.mouths.map(([s,sd,h,p])=>[t.far(s),sd,h,t.far(p)]),[s,sd,h,p]=M.find(m=>m[0]<t.L&&m[3]===t.P[1][0]),[a,b]=t.P[1],P=[];for(let q=a+3;q<b;q+=6){const o=t.pos(q,t.at(t.hr,q)>9.2?5.2/* the metro stands in the middle */:1.2);P.push([o.x,o.z])}
  const R=start(s-26,sd*1.2,8);if(sd<0){/* from the other lane: turn in at an easy angle */}ok(go(R,P,7),'a car gets through the side street');ok(R.p.s>t.L&&R.p.hop>0,'and knows which street it is in')}
 // away from the road, and stopping there
 {let from=null;for(const[a,b]of net?[...t.P.slice(1),/* where the blocks are solid: squares, forecourts, the land beside the ramps */[60,t.L-60]]:[[3380,3680]])for(let q=a+20;q<b-20&&!from;q+=4)for(const k of net&&t.at(t.hr,q)>7.2?[]:[1,-1]){let free=true;for(let u=2;u<(net?16:21);u+=1){const o=t.pos(q,0),h=t.th_(q)+k*Math.PI/2,x=o.x+Math.cos(h)*u,z=o.z+Math.sin(h)*u;if(g.sd(x,z)<1.7||g.kind(x,z)===5)free=false}if(free){/* and no other street runs there */const o=t.pos(q,0),h=t.th_(q)+k*Math.PI/2,x=o.x+Math.cos(h)*12,z=o.z+Math.sin(h)*12;for(const[c,e]of P_)for(let u=c;u<e&&free;u+=2)if(Math.abs(t.far(u)-t.far(q))>1&&!(u>q-30&&u<q+30)&&Math.hypot(t.at(t.x,u)-x,t.at(t.z,u)-z)<t.at(t.hr,u)+4)free=false}if(free){from=[q,k];break}}
  ok(from,'somewhere to leave the road');const[q,k]=from,o=t.pos(q,0),h=t.th_(q)+k*Math.PI/2,R=start(q-14,1,6);ok(go(R,[[o.x+Math.cos(h)*5,o.z+Math.sin(h)*5],[o.x+Math.cos(h)*(net?12:17),o.z+Math.sin(h)*(net?12:17)]],6),'off the road');ok(R.p.offR&&R.p.free,'it is off the road');ok(Math.abs(R.p.y-R.p.zcg-g.y(R.p.x,R.p.z))<.6,'wheels on the ground')
  // stand, then keep the brake: backwards
  const p=R.p;for(let i=0;i<240*2.2;i++){R.step(DT,{st:0,thr:0,brk:1,hb:0});R.ev.length=0}const x=p.x,z=p.z;ok(p.rev,'reverse is in');for(let i=0;i<240;i++){R.step(DT,{st:0,thr:0,brk:1,hb:0});R.ev.length=0}ok((p.x-x)*Math.cos(p.psi)+(p.z-z)*Math.sin(p.psi)<-1,'it goes backwards');for(let i=0;i<240*1.5;i++){R.step(DT,{st:0,thr:.7,brk:0,hb:0});R.ev.length=0}ok(!p.rev&&p.u>.5,'gas: forwards again')}
 // nobody touches the pedals: it stays where it is, also on the handbrake, and does not back away by itself
 for(const I of[{st:0,thr:0,brk:0,hb:0},{st:0,thr:0,brk:0,hb:1}]){const R=start(id==='tpe'?1400/* 1100 is the ramp there */:1100,1.8,6),p=R.p;for(let i=0;i<240*6;i++){R.step(DT,i<240*1.2?{st:0,thr:0,brk:.8,hb:0}:I);R.ev.length=0;if(i===240*3)R.at_=[p.x,p.z]}ok(!p.rev&&p.spd<.1&&Math.hypot(p.x-R.at_[0],p.z-R.at_[1])<.2,'left alone it stands still '+p.rev+' '+p.spd.toFixed(2))}
 // ---- what is hidden and what is not
 if(gp.h.V){const H=new Hide(gp);const[a,b]=net&&Math.abs(t.th_(t.P[1][0]+8)-t.th_(t.P[1][1]-8))<.2?t.P[1]:id==='kh'?[860,1100]:id==='tpe'?[1520,1700]:[3800,3980]/* a street that runs straight */,m=(a+b)/2,o=t.pos(m,0,1.6);H.at(o);ok(!H.box([o.x-2,o.y-2,o.z-2,o.x+2,o.y+2,o.z+2]),'near things are always there');ok(!H.box([o.x+60,o.y,o.z+60,o.x+80,o.y+200,o.z+80]),'a tower is seen over the roofs');let hid=0;for(let i=0;i<72;i++){const x=o.x+Math.cos(i/72*6.283)*130,z=o.z+Math.sin(i/72*6.283)*130;if(H.spot(x,g.y(x,z)+1.7,z,.5))hid++}console.log('hidden at 130 m',hid,'of 72');ok(hid>20,'houses hide what is behind them')
  const e=t.pos(a+8,0,1.6),q=t.pos(b-8,0,0);H.at(e);ok(!H.spot(q.x,q.y+1.6,q.z,.5),'one can see to the end of a straight street')}
}
console.log('open ok')
