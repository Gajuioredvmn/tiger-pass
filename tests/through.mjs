// The tunnels that join two roads (js/through.js, js/passage.js): the track in them lies on both roads to the centimetre, a car changes from one to the other without a jolt, and nobody ever drives out into nothing
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {parsePack,fetchBuf} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Bore,LINK,linksOf} from '../js/through.js'
import {Passage,joined} from '../js/passage.js'
import {next} from '../js/people.js'
import {Traffic} from '../js/traffic.js'
const ROOT=new URL('../',import.meta.url),pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
for(const[id,ends]of Object.entries(LINK))for(const[end,name]of Object.entries(ends)){
 const N=next(id,+end);assert.ok(N&&Object.values(LINK[N.n]).includes(name),`${id} and ${N&&N.n} share ${name}`);assert.ok(joined(id,+end)&&linksOf(id).includes(`data/thru/${name}.png`))}
for(const name of new Set(Object.values(LINK).flatMap(Object.values))){
 const B=new Bore(await pack(`data/thru/${name}.png`),{},{arrA:null,arrN:null}),A=trackFromPack(await pack(TRACKS[B.a].dir+'world.png')).dress(TRACKS[B.a]),R=trackFromPack(await pack(TRACKS[B.b].dir+'world.png')).dress(TRACKS[B.b])
 assert.equal(A.L,B.LA);let far=0,turn=0
 const same=(t,s,q,r)=>{for(const d of[-1.7,0,1.7]){const a=t.pos(s,d,0,{}),b=q.pos(r,d,0,{});far=Math.max(far,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z));turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(a.th-b.th),Math.cos(a.th-b.th))))}}
 for(let s=B.sa-100;s<B.sa-1;s+=.7)same(B.tr.a,s,A,s-B.sa+B.LA);for(let s=B.sb+1;s<B.sb+55;s+=.7)same(B.tr.b,s,R,s-B.sb)
 assert.ok(far<.02&&turn<.004,`${name}: ${far.toFixed(3)} m, ${turn.toFixed(4)} rad off`)
 let k=0,g=0;for(let s=1;s<B.tr.a.n-3;s++){k=Math.max(k,Math.abs(B.tr.a.k[s+1]-B.tr.a.k[s]));g=Math.max(g,Math.abs(B.tr.a.g[s+1]-B.tr.a.g[s]))}assert.ok(k<.004&&g<.02,`${name}: no kink ${k} ${g}`)
 // no way out of sight while either mouth can be seen: a straight line from the deep place to the mouth meets the wall
 for(const[m,o,D]of[[B.sa,1,B.deep[0]],[B.sb,-1,B.deep[1]]])for(const e of[-5,-2,2,5])for(const f of[-6,0,6]){const t=B.tr.a,P=t.pos(m+o*D,e,1.4,{}),Q=t.pos(m,f,1.4,{});let out=-9;for(let u=.01;u<1;u+=.01){const q=t.locateFull(P.x+(Q.x-P.x)*u,P.z+(Q.z-P.z)*u,{});out=Math.max(out,Math.abs(q.d)-t.lim(q.s,q.d>0))}assert.ok(out>-.02,`${name}: the mouth can be seen from ${D} m inside (${out.toFixed(2)})`)}
 // the change-over, driven both ways and with a change of mind, on a stand-in for the game
 for(const plan of['ab','ba','aa','bb']){
  const log=[],from=plan[0]==='a'?A:R,v={track:from,bore:B,cars:[],seats:[],sh:{uSH:{value:Array.from({length:9},()=>({x:0,y:0,z:0}))}},tl:{expo:1},outside(){},tod(){},thread:async id=>{await new Promise(r=>setTimeout(r,30));return()=>{v.track=id===B.a?A:R}}}
  const p={s:0,d:1.7,x:0,y:0,z:0},game={v,S:{track:from.kit.id,tod:'day'},race:{p},t:from,now:null,emit:(k,x)=>log.push([k,x]),lookout(){},streets(){},async track(){},carry(d){p.x+=d.x;p.y+=d.y;p.z+=d.z},
   rebase(to,f){const up=!!this.t.up,raw=up?this.t.L-p.s:p.s,s=f(raw);this.t=up?to.flip():to;p.s=up?to.L-s:s;p.d=p.d}}
  B.frame(plan[0]);const P=game.pass=new Passage(game);let up=plan[0]==='b';if(up)game.t=from.flip();p.s=game.t.L-60;if(!up)p.s=from.L-60;const at=()=>game.t.pos(p.s,p.d,0,{});Object.assign(p,(({x,y,z})=>({x,y,z}))(at()))
  let worst=0,turned=false,n=0
  for(;n<4000;n++){const q=at();worst=Math.max(worst,Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z));p.s+=.8;Object.assign(p,(({x,y,z})=>({x,y,z}))(at()));P.step(1/30)
   if(plan[0]===plan[1]&&!turned&&P.on&&P.have!==plan[0]&&!P.busy){turned=true;/* he turns round */const o=game.t.fwd||game.t;p.s=game.t.L-p.s;p.d=-p.d;game.t=game.t.up?o:o.flip()}
   if(P.on){const s=game.t.up?game.t.L-p.s:p.s,a=s-B.sa,b=B.sb-s;if(a<B.deep[0]-8&&a>-2)assert.ok(P.have==='a'||P.hold,`${plan}: ${a.toFixed(0)} m from the first mouth, and the other road lies outside`);if(b<B.deep[1]-8&&b>-2)assert.ok(P.have==='b'||P.hold,`${plan}: ${b.toFixed(0)} m from the second mouth`)}
   if(P.hold){await P.settled()}else await new Promise(r=>setTimeout(r,n%10?0:1));if(!P.on&&log.length>1)break}
  assert.ok(n<4000&&v.track===(plan[1]==='a'?A:R),`${plan}: he comes out on ${v.track.kit.id}`);assert.ok(worst<.03,`${plan}: a jolt of ${worst.toFixed(3)} m`);assert.equal(game.t.kit.id,v.track.kit.id);assert.equal(game.S.track,v.track.kit.id)}
 // the traffic of the first road drives in and comes out
 B.frame('a');B.extend(A);if(A.ext){const T=new Traffic(A,{n:0});const b=T.add('sedan',0,A.L-40,1,12);let deep=0,low=0;const p={x:0,y:0,z:0,psi:0,vx:0,vz:0,spd:0,sp:{L:4,W:1.7,m:1100}};for(let i=0;i<60*14&&!b.gone;i++){const o=A.pos(b.seg.s,0,0,{});p.x=o.x;p.z=o.z;p.y=o.y;p.s0=A.L-30;T.step(1/60,p,p);deep=Math.max(deep,b.seg.s-A.L);low=Math.max(low,Math.abs(b.y-A.pos(b.seg.s,b.d||0,0,{}).y))}assert.ok(deep>90,'he drives '+deep.toFixed(0)+' m into the tunnel');assert.ok(low<.35,'on its road, not under it '+low.toFixed(2))}
 console.log(name,(B.sb-B.sa)+' m',far.toFixed(4))}
console.log('through ok')
