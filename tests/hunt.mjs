// 追緝：電腦開車把每一件案子追一遍。開得好追得到、開得差追不到、追丟幾次會放寬；撞停之後兩台車停得好看；劇本裡用到的臉和圖都在
import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line,LEVELS,Driver} from '../js/ai.js'
import {TRACKS} from '../js/tracks.js'
import {bite,DASH} from '../js/hunt.js'
import {CASES,WHO} from '../js/cases.js'
import {SCENES,LIST} from '../js/scenes.js'
import {CAST} from '../js/cast.js'
const here=n=>new URL('../'+n,import.meta.url)
const roads=new Map()
const lay=async id=>{if(!roads.has(id)){const k=TRACKS[id],track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(here(k.dir+'world.png'))).toString('base64')))).dress(k);roads.set(id,[track,new Line(track,JSON.parse(await readFile(here(k.dir+'line.json'))))])}return roads.get(id)}
/** somebody at the wheel. skill: how much of the grip he dares to use */
function play([track,line],K,skill,seed,help=0,car='tsubame'){
 const o={...K.hunt,car:K.car,help},race=new Race(track,line,{car,tune:{},rival:K.car,rtune:K.tune||{},hunt:o,seed,mode:'normal',rain:!!K.rain}),H=race.hunt,p=race.p,r=race.r
 const me=new Driver(p,line,{...LEVELS[2],c:skill,pw:.80+.2*skill,drift:0,guard:0,slip:0,hook:0,read:.6,look:.22,react:.12,shift:.5},seed+5);p.asst.lim=0
 for(let i=0;i<60;i++)race.step(DT,{st:0,thr:0,brk:0,hb:0});H.begin();const ev=[],I={st:0,thr:0,brk:0,hb:0};let wait=0,was=1
 while(race.time<260&&H.phase!=='held'&&!(H.phase==='lost'&&H.t-H.at>2)){
  const gap=r.s-p.s;me.offT=0;me.block=0
  if(H.phase==='fight'&&gap>-2&&gap<34){const s=p.s+p.spd*.35;me.offT=Math.max(-3,Math.min(3,(r.d-me.lat(s))*(gap<20?.92:.5)));me.gain=1.05}else me.gain=1
  if(gap<-5)me.block=.5
  const k=Math.abs(track.at(track.k,p.s+p.spd*.8));wait-=DT
  if(H.phase==='fight'&&H.n&&H.d<=0&&wait<=0&&gap>7&&gap<24&&k<.012&&Math.abs(p.beta)<.2){assert(H.dash());assert(!H.dash(),'no second dash while the first one pushes');wait=5}
  const J=me.step(DT,r);I.st=J.st;I.thr=J.thr;I.brk=J.brk;I.hb=0;race.step(DT,I)
  for(const e of race.ev)if(e.t==='hunt')ev.push(e.k);race.ev.length=0
  assert(Number.isFinite(p.x+p.z+r.x+r.z+H.clock+H.hp),'numbers');assert(H.hp<=was+1e-9,'his car does not heal');was=H.hp
  for(const c of[p,r])assert(Math.abs(c.d)<track.lim(c.s,c.d>0)+1.2,'on the road, '+c.d.toFixed(1)+' at '+c.s.toFixed(0))
 }
 assert(H.stat.dash<=DASH.n);return{ok:H.phase==='held',t:race.time,H,race,ev,gap:r.s-p.s}}
assert.equal(bite(.5),0);assert(bite(6)>bite(3)&&bite(40)<=.4,'one hit never ends it')
for(const K of CASES){if(!K.hunt)continue;const L=await lay(K.road),name=K.n+K.t
 const good=[3,7,21].map(q=>play(L,K,.86,q)),won=good.filter(a=>a.ok);assert(won.length>=2,name+': a good driver gets him, '+good.map(a=>a.H.phase+' '+a.H.hp.toFixed(2)))
 for(const a of won){assert(Math.abs(a.gap)>5&&Math.abs(a.gap)<13.5,name+': they stand '+a.gap.toFixed(1)+' m apart');assert(a.H.t-a.H.at<9.2);for(const k of['seen','ram','bust','held'])assert(a.ev.includes(k),k);assert(a.t>35&&a.t<170,name+' lasts '+a.t.toFixed(0)+' s')}
 const poor=play(L,K,.60,7);assert(!poor.ok,name+': half a driver does not get him the first time')
 const help=[7,14,28].map(q=>play(L,K,.74,q,3)).filter(a=>a.ok).length;assert(help>=2,name+': after three failures he gets a chance, '+help)
 console.log(name.padEnd(8),TRACKS[K.road].n,won.map(a=>`${a.H.seenAt.toFixed(0)}+${(a.t-a.H.seenAt).toFixed(0)}s 撞${a.H.stat.hits} 距${a.gap.toFixed(1)}`).join('  '))}
// ---- the script: every face, every picture, every road
const has=async f=>{try{await access(here(f));return true}catch{return false}},need=new Set()
const face=(w,m,at)=>{if(w==='?')return;const c=CAST[w];assert(c,at+': who is '+w);assert(m==='set'||c.p[m]||(w==='fen'&&m==='smile'),`${at}: ${w} has no face for ${m}`);need.add(`tex/cast/${w}.webp`);if(c.p[m]){assert.equal(c.p[m].length,6);need.add(`tex/cast/${w}_m.webp`)}}
for(const[id,P]of Object.entries(SCENES)){assert(LIST.some(l=>l.id===id),id);for(const part in P)P[part].forEach((s,i)=>{const at=`${id}.${part}[${i}]`;for(const a of s.in||[])face(a[0],a[1],at);if(s.say){if(!s.radio)face(s.say[0],s.m||'set',at);assert(s.say[1].length<=34,at+': too much for one balloon')}if(s.cut)face(s.cut[0],s.cut[1],at);if(s.pic)need.add(`tex/cast/${s.pic}.webp`)})}
for(const l of LIST){assert(TRACKS[l.road],l.road);if(!l.soon)assert(SCENES[l.id]&&CASES.some(c=>c.id===l.id),l.id+' is open but not written')}
for(const w of Object.values(WHO))need.add(w.img);for(const f of need)assert(await has(f),'missing '+f)
console.log('劇本',Object.keys(SCENES).length,'章，用到',need.size,'張圖')
