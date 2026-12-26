// 一個手很穩的人，開玩家自己的車：照著路上的一條線、照著每一公尺的速度走。關卡彎值幾秒，就是用他量出來的（gates.mjs）
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Line,Auto} from '../js/ai.js'
import {TRACKS} from '../js/tracks.js'
import {DT,MODES} from '../js/race.js'
import {buildSpec} from '../js/cars.js'
import {Car,wrap} from '../js/sim.js'
import {Trial} from '../js/gates.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,G=9.81,here=n=>new URL('../'+n,import.meta.url)
export const load=async(id,cold)=>{const K=TRACKS[id],t=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(here(K.dir+'world.png'))).toString('base64')))).dress(K,cold);return{K,t,L:new Line(t,JSON.parse(await readFile(here(K.dir+'line.json'))))}}
const spec=(id,rain)=>{const sp=buildSpec(id,{});if(rain)for(const k of['mu','muF','muR','aM'])if(Number.isFinite(sp[k]))sp[k]*=.86;return sp}
/** once through one bend. know: he has learnt the ground, else he drives it as if it were tarmac. c: how much of the grip he dares to use, m: how much of the line, t0: what the race clock says when he starts */
export function through({t,L},car,g,{know=true,c=1,m=1,t0=20,rain=false}={}){const sp=spec(car,rain),a=new Car(sp,t);Object.assign(a.asst,MODES.normal.asst);const own=know?L.dodge(a,1):L,pa=t.pa;if(!know)t.pa=null;const V=own.profile({...sp,brkA:1,aM:sp.aM*1.12},c,null,rain);t.pa=pa
 const lat=s=>t.at(own.d,s)*m,s0=Math.max(20,g.a-190);a.reset(s0,t.at(own.d,s0),Math.min(t.at(V,s0),46));a.psi=t.th_(s0);const T=new Trial([g]),I={st:0,thr:0,brk:0,hb:0},A=new Auto(.14);let time=t0,st=0,th=0,bk=0,hits=0
 while(a.s<g.b+20&&time<t0+50){const v=Math.max(a.spd,3),s=a.s,sL=s+v*.10,dp=(lat(sL+1.5)-lat(sL-1.5))/3,hv=a.spd>2?Math.atan2(a.vz,a.vx):a.psi,he=wrap(hv-t.th_(s)-Math.atan(dp)),w0=1.5+Math.min(1.2,16/v)
  const al=v*v*t.at(own.k,s+v*.16)-1.8*w0*v*Math.sin(he)-w0*w0*(a.d-lat(s))-(know?a.wind||0:0),rd=al/v,cap=Math.min(sp.aM*G/v,v/4.6);st+=cl(cl(rd/cap*.62+(rd-a.r)*.30,-1,1)-st,-DT*11,DT*11);I.st=st
  const dv=v-t.at(V,s+v*.10),wb=dv>.5?cl(dv*.35+.15,0,1):0,wt=dv>.2?0:cl((t.at(V,s+v*.30)-v)*.6+.5,0,1);bk+=cl(wb-bk,-DT*12,DT*9);th+=cl(wt-th,-DT*12,DT*8);I.brk=bk<.05?0:bk;I.thr=th
  const q=A.step(DT,a,I.thr,I.brk);if(q)a.shift(q,false);a.clock=time;a.rainTime=rain?time:null;a.step(DT,I);time+=DT;for(const e of a.ev)if(e.t==='wall'&&e.v>1.2){hits++;T.spoil(1)}a.ev.length=0;T.step(a,time)}
 const r=T.got[0];return{t:r?r.t:99,clean:!!r&&r.clean,hits}}
/** his best clean run */
export function best(R,car,g,rain=false){let B=99;const sea=(g.surf||[]).some(q=>q[2]==='wave')?[20,22.2,24.4]:[20];for(const m of[1,.8,.55]){for(let c=.74;c<1.36;c+=.06)for(const t0 of sea){const r=through(R,car,g,{c,m,t0,rain});if(r.clean&&r.t<B)B=r.t}if(B<99)break}return B}
