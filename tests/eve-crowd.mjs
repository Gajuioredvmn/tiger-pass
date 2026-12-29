// Run from the project root with node tests/eve-crowd.mjs.
// The people at the lookout on New Year's Eve: the real list, the real figures, the real running order, seen from outside.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {TRACKS} from '../js/tracks.js'
import {guests} from '../js/guests.js'
import {buildFolk} from '../js/folk.js'
import {sharedUniforms} from '../js/env.js'
import {Show,LENGTH} from '../js/fireshow.js'
import {KINDS,SLOTS} from '../js/fireworks.js'
import {FireSound} from '../js/firesound.js'
import {EveCrowd,COME} from '../js/eve-crowd.js'
import {armsOf,ACT,SPOT} from '../js/party-pose.js'
import {checkNeighbours,checkContinuity} from './lookout-space.js'
// Optional deterministic pass through the full fireworks programme.
const probe=process.argv.includes('--clearance')
let previousPose
let seed=Number(process.argv[process.argv.indexOf('--clearance')+1])||943,sampled=0
if(probe)Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
const read=async f=>parsePack(await fetchBuf('data:image/png;base64,'+readFileSync(new URL('../'+f,import.meta.url)).toString('base64')))
import {fitTown} from '../js/town-fit.js'
const cp=fitTown(await read('data/crowd.png')),heard=JSON.parse(readFileSync(new URL('../data/air/crowd.json',import.meta.url)))
// ---- the arms of everybody who might stand there ----
const arm={};for(const a of cp.h.a){if(/^(dog|cat|ride|courier)/.test(a.n))continue;const o=armsOf(cp,a);for(const k of[0,3]){const[S,E,H]=o.J.slice(k,k+3),d=(p,q)=>Math.hypot(...p.map((v,j)=>v-q[j])),l=d(S,E)+d(E,H);assert.ok(d(S,E)>.17&&d(S,E)<.27&&l>.38&&l<.68,`${a.n}: arm of ${l.toFixed(2)} m`);assert.ok((k?1:-1)*S[0]>.12,a.n+': shoulders on their own side');arm[a.n]=Math.min(arm[a.n]||9,l)}
 /* a sleeve that slips when the arm goes up never leaves the arm behind: under its edge there is skin, from every side and at every distance */for(const[k,g]of[[0,3],[3,4]]){const[S,E]=o.J.slice(k,k+2),l=Math.hypot(...S.map((v,j)=>E[j]-v)),d=S.map((v,j)=>(E[j]-v)/l);for(const m of a.l){const P=cp.get(m.p),G=cp.get(m.g);let hem=0,skin=9,u=1;for(let i=0;i<P.length;i+=4)if(G[i]===g)u=Math.max(u,G[i+1]);for(let i=0;i<P.length;i+=4){if(G[i]!==g)continue;const c=[0,1,2].map(j=>P[i+j]*m.sc-S[j]),x=c[0]*d[0]+c[1]*d[1]+c[2]*d[2];if(P[i+3]===3)hem=Math.max(hem,x);else if(P[i+3]===0&&G[i+1]>.6*u&&Math.hypot(...c.map((v,j)=>v-d[j]*x))<.062)skin=Math.min(skin,x)}if(hem&&skin<8)assert.ok(hem*(1-o.F[2])>skin+.012,`${a.n}: the arm comes apart under the sleeve, ${hem.toFixed(2)} × ${(1-o.F[2]).toFixed(2)} and skin from ${skin.toFixed(2)}`)}}
 assert.ok(o.W.every(w=>w>=1&&w<14)&&o.F[2]>=0&&o.F[2]<=.42)}
// ---- the terrace ----
const K=TRACKS.suhua,w=await read(K.dir+'world.png'),a=w.h.track.a,A={};for(const k of['x','y','z','th'])A[k]=w.get(a[k])
const at=(k,s)=>{const i=s|0,f=s-i;return A[k][i]*(1-f)+A[k][i+1]*f},track={kit:K,L:9e3,th_:s=>at('th',s),pos(s,d,h=0,o={}){const th=at('th',s);o.x=at('x',s)-Math.sin(th)*d;o.z=at('z',s)+Math.cos(th)*d;o.y=at('y',s)+h;return o},locateFull(x,z,o={}){let b=1e18,q=0;for(let i=0;i<400;i++){const d=(A.x[i]-x)**2+(A.z[i]-z)**2;if(d<b){b=d;q=i}}for(let u=-1;u<=1;u+=.02){const s=Math.max(0,q+u),d=(at('x',s)-x)**2+(at('z',s)-z)**2;if(d<b){b=d;o.s=s}}o.s??=q;const th=at('th',o.s);o.d=-(x-at('x',o.s))*Math.sin(th)+(z-at('z',o.s))*Math.cos(th);return o}}
const sh=sharedUniforms(),M=K.cafe.filter(p=>p.s<400).map(p=>{const o=track.pos(p.s,p.d),th=track.th_(p.s)+(p.yaw||0)*Math.PI/180,C=Math.cos(th),S=Math.sin(th);return{M:new T.Matrix4().set(C,0,-S,o.x,0,1,0,o.y,S,0,C,o.z,0,0,0,1),set:p.m==='set',o,U:{uYard:{value:0}}}})
const cafe={L:M},list=guests(track,cafe,K,()=>0),folk=buildFolk(list,sh,{U:sh,mat:{fragmentShader:''}},cp);folk.hour('eve')
const fw={now:0,lights:[null,null,null],S:Array(SLOTS).fill(null),ears:[],kinds:KINDS,fire(c){const i=this.S.findIndex(e=>!e||this.now-e.t0>e.climb+e.life),s={...c,K:KINDS[c.kind],t0:this.now,climb:c.climb||0,life:c.life??KINDS[c.kind].life};s.told=false;if(i>=0)this.S[i]=s;return s},clear(){this.S.fill(null)}}
const view={folk,cafe,kit:K,track,ground_:()=>0,sh,scene:{add(){}},cam:{position:new T.Vector3(...Object.values(track.pos(110,11)))}},said=[],U=folk.U,task=U.uTask.value.image.data
const before=[folk.rows.pa.slice(),folk.rows.da.slice(),[...folk.cast]]
const C=new EveCrowd(view,fw,(k,p,v)=>{assert.ok(heard[k],k+' is not in crowd.mp3');assert.ok(Number.isFinite(p.x+p.y+p.z)&&v>0&&v<.9);said.push([+S.t.toFixed(2),k])}),S=new Show(fw,[0,0],{at:-20,year:2027})
assert.equal(C.L.filter(e=>e.home).length,COME.length,'everybody has a place in the list');assert.equal(C.L.filter(e=>!e.home&&e.name==='courier').length,0)
const dt=1/30,acts={},walked=new Map();let near=9,turn=0,most=0
while(S.t<LENGTH+40){sh.uTime.value+=dt;fw.now+=dt;S.step(dt);for(const s of fw.S)if(s&&!s.told&&fw.now-s.t0>=s.climb){s.told=true;for(const e of fw.ears)e('burst',s)}
 const was=C.L.map(e=>[e.x,e.z,e.yaw]);C.step(dt,S.t,{x:0,z:0});let moving=0
 C.L.forEach((e,i)=>{const d=Math.hypot(e.x-was[i][0],e.z-was[i][1]);assert.ok(d<.06||S.t<-19.9,'nobody jumps: '+e.name);if(d>.002&&S.t>-19.9){moving++;walked.set(e.i,(walked.get(e.i)||0)+d)}if(S.t>-19.9)turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(e.yaw-was[i][2]),Math.cos(e.yaw-was[i][2])))/dt)
  const j=e.i*4,code=task[j]-200;assert.ok(code>=0&&(code&15)<=9&&[0,1,2,3].every(k=>Number.isFinite(task[j+k])),'a number that is none');assert.ok(Math.abs(task[j+3])<1.6);if(S.t>0&&S.t<LENGTH)acts[code&15]=(acts[code&15]||0)+dt;if(e.free1)assert.ok((code&15)!==ACT.clap&&(code&15)!==ACT.film)
  assert.ok(e.free||e.sit||e.job===1||d===0)});most=Math.max(most,moving)
 if(moving)for(const e of C.L)for(const q of C.L)if(q.i<e.i)near=Math.min(near,Math.hypot(e.x-q.x,e.z-q.z))
 if(S.t>-4)assert.equal(moving,0,'they are there before it begins')
 if(Math.abs(S.t+3)<dt)assert.ok(C.L.filter(e=>e.act===ACT.pump).length>14,'they count together');if(Math.abs(S.t-2)<dt)assert.ok(C.L.filter(e=>e.act===ACT.cheer).length>20,'and cheer')
 if(probe){
  previousPose=checkContinuity(C,previousPose)
  if(sampled++%3===0)checkNeighbours(C)
 }
 assert.ok(C.tel.n<=16&&C.fire.n<=6)}
if(process.argv[2])console.log([...walked].map(([i,d])=>i+' '+C.L.find(e=>e.i===i).name+' '+d.toFixed(2)).join(', '),near,turn);
assert.ok(near>.42,'two of them in one place: '+near.toFixed(2));assert.ok(walked.size===COME.filter(c=>c[3]?.from).length&&[...walked.values()].every(d=>d>3&&d<9));assert.ok(turn<3.6)
for(const k of[ACT.cheer,ACT.clap,ACT.film,ACT.point,ACT.wow,ACT.rail,ACT.sparkle,ACT.rest])assert.ok(acts[k]>30,'never seen: '+Object.keys(ACT)[k])
// one hears them count, a word a second, and then all together
for(let n=10;n>0;n--){const q=said.find(s=>s[1]==='n'+n);assert.ok(q&&Math.abs(q[0]+n)<.05,'the word '+n)}assert.ok(said.some(s=>s[1]==='happy0'&&s[0]<.3&&s[0]>=0))
const words=said.filter(s=>/^a\d/.test(s[1])),cries=said.filter(s=>/^wow/.test(s[1]));assert.ok(words.length>8&&words.length<34&&cries.length>14&&cries.length<90,`${words.length} sentences, ${cries.length} cries`)
// whoever leans on the handrail reaches it
for(const e of C.L)if(e.rail){const S_=1.26*e.sc,r=Math.hypot(e.gap,S_-1.178)/e.sc;assert.ok(r<arm[e.name]+.015,`${e.name} at ${r.toFixed(3)} m (arm ${arm[e.name].toFixed(3)}) does not reach the handrail`);assert.ok(e.gap>.3)}
// and there is room beside them for one more (newyear.js: railing)
{const D=K.deck;let free=0,first=null;for(let s=D.s[1]-1.2;s>D.s[0]+1.2;s-=.55){const p=track.pos(s,D.rail-.43);if(C.L.every(e=>Math.hypot(e.x-p.x,e.z-p.z)>=.85)){free++;first??=s}}assert.ok(free>20&&first>98,`${free} places, the first at ${first}`)}
// afterwards the lookout is as it was
C.dispose();assert.deepEqual([...folk.rows.pa],[...before[0]]);assert.deepEqual([...folk.rows.da],[...before[1]]);assert.deepEqual([...folk.cast],before[2]);assert.ok(task.every(v=>v===0)&&!fw.ears.length)
// what is played: the right piece of the file, from the right side
{const on=[],G=()=>({gain:{value:0},connect(){},disconnect(){}}),snd={G,ctx:{state:'running',currentTime:5,createBufferSource:()=>({playbackRate:{},connect(){},start(...a){on.push(a)},stop(){}}),createBiquadFilter:()=>({frequency:{},connect(){}}),createStereoPanner:()=>({pan:{},connect(){},disconnect(){}})}},F=new FireSound(snd);F.bus={};F.near={j:heard,b:{},off:.02,live:new Set()}
 F.folk('n7',{p:{x:0,y:0,z:0},q:{x:0,y:0,z:-1}},{x:9,y:1,z:-4},.4);assert.ok(on.length===1&&Math.abs(on[0][1]-heard.n7[0]-.02)<1e-6&&on[0][0]>=5&&on[0][0]<5.05);for(let i=0;i<30;i++)F.folk('wow0',{},{x:9,y:1,z:-4},.4);assert.ok(on.length<=8,'never more than a few at a time')}
console.log(`${C.L.length} people, ${walked.size} of them walk in (never nearer than ${near.toFixed(2)} m), ${words.length} sentences and ${cries.length} cries; share of the evening: `+Object.entries(ACT).map(([n,k])=>`${n} ${(100*(acts[k]||0)/C.L.length/LENGTH).toFixed(0)}%`).join(', '));console.log('eve crowd passed')
