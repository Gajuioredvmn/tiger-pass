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
import {PICS} from '../js/pics.js'
const here=n=>new URL('../'+n,import.meta.url)
const roads=new Map()
const lay=async id=>{if(!roads.has(id)){const k=TRACKS[id],track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(here(k.dir+'world.png'))).toString('base64')))).dress(k);roads.set(id,[track,new Line(track,JSON.parse(await readFile(here(k.dir+'line.json'))))])}return roads.get(id)}
/** what the player does about him, for each kind of case: where to be on the road, when to dash */
const HAND={
 ram(me,{p,r,H,gap,track}){if(H.phase==='fight'&&gap>-2&&gap<34){const s=p.s+p.spd*.35;me.offT=Math.max(-3,Math.min(3,(r.d-me.lat(s))*(gap<20?.92:.5)));me.gain=1.05}return gap>7&&gap<24},
 /* beside him, on the side away from the nearer wall, then lean on him */
 cushion(me,{p,r,H,gap,track}){if(H.phase==='fight'&&gap>-6&&gap<40){const L=track.lim(r.s+8,false)+r.d,R=track.lim(r.s+8,true)-r.d;if(!me.side_||gap>9)me.side_=R<L?-1:1;const s=p.s+p.spd*.35,near=Math.abs(gap)<3.2,want=near?r.d+me.side_*.6:r.d+me.side_*(r.sp.W/2+p.sp.W/2+.45);me.offT=Math.max(-4.5,Math.min(4.5,want-me.lat(s)));me.gain=1.06}return gap>5&&gap<20},
 /* between two lorries: stay close to the one in front, answer the horn, and when a gap opens go through it with a dash. skill<.5 never tries */
 rail(me,{p,H,track,skill,dt}){const A=H.A,q=H.q;me.vw=99;if(H.phase!=='fight'||q.out){me.go=0;return false}const g1=A.tail-(p.s+2.15),G=H.gate,cl=(v,a,b)=>v<a?a:v>b?b:v,near=6+22*(.86-Math.max(.6,skill)),hear=skill>.7;let d=A.d*.9;me.vw=A.v+cl((g1-near)*.8,-6,6);if(hear&&(q.horn>0||q.push>0))me.vw=A.v+cl((g1-1.8)*1.8,-6,8);if(hear&&q.dump)d=-Math.sign(q.dumpD)*2.6;if(A.brk&&g1<9)me.vw=A.v-2
  me.op=G&&G.k>.55?(me.op||0)+dt:0;if(skill>.5&&!me.go&&me.op>.25+4*(.86-skill)&&g1<16){me.go=1;me.sd=G.side}if(me.go){d=me.sd*(track.lim(p.s+8,me.sd>0)-1.15);me.vw=99;if(g1>.5&&(!G||G.k<.2||G.side!==me.sd))me.go=0}
  me.offT=cl(d-me.lat(p.s+p.spd*.5),-6,6);return me.go&&g1<7&&Math.abs(p.d-d)<2.2}}
/** somebody at the wheel. skill: how much of the grip he dares to use */
function play([track,line],K,skill,seed,help=0,car='tsubame'){
 const o={...K.hunt,car:K.car,help},race=new Race(track,line,{car,tune:{},rival:K.car,rtune:K.tune||{},hunt:o,seed,mode:'normal',rain:!!K.rain}),H=race.hunt,p=race.p,r=race.r
 const me=new Driver(p,line,{...LEVELS[2],c:skill,pw:.80+.2*skill,drift:0,guard:0,slip:0,hook:0,read:.6,look:.22,react:.12,shift:.5},seed+5);p.asst.lim=0
 for(let i=0;i<60;i++)race.step(DT,{st:0,thr:0,brk:0,hb:0});H.begin();const ev=[],I={st:0,thr:0,brk:0,hb:0};let wait=0,was=1
 while(race.time<260&&H.phase!=='held'&&!(H.phase==='lost'&&H.t-H.at>2)){
  const gap=r.s-p.s;me.offT=0;me.block=0
  me.gain=1;const near=HAND[o.kind||'ram'](me,{p,r,H,gap,track,skill,dt:DT}),rail=o.kind==='rail'
  if(gap<-5&&!rail)me.block=.5
  const k=Math.abs(track.at(track.k,p.s+p.spd*.8));wait-=DT
  if(H.phase==='fight'&&H.n&&H.d<=0&&wait<=0&&near&&(rail||k<.012&&Math.abs(p.beta)<.2)){assert(H.dash());assert(!H.dash(),'no second dash while the first one pushes');wait=5}
  const J=me.step(DT,r);I.st=J.st;I.thr=J.thr;I.brk=J.brk;I.hb=0;if(rail&&me.vw<90){I.thr=Math.max(0,Math.min(1,(me.vw-p.spd)*.5+.15));I.brk=Math.max(0,Math.min(1,(p.spd-me.vw-1)*.25))}race.step(DT,I)
  for(const e of race.ev)if(e.t==='hunt')ev.push(e.k);race.ev.length=0
  assert(Number.isFinite(p.x+p.z+r.x+r.z+H.clock+H.hp),'numbers');assert(H.hp<=was+1e-9,'his car does not heal');was=H.hp
  for(const c of[p,r])assert(c.heavy&&c.heavy.off||Math.abs(c.d)<track.lim(c.s,c.d>0)+1.2,'on the road, '+c.d.toFixed(1)+' at '+c.s.toFixed(0))
 }
 assert(H.stat.dash<=DASH.n);return{ok:H.phase==='held',t:race.time,H,race,ev,gap:r.s-p.s}}
assert.equal(bite(.5),0);assert(bite(6)>bite(3)&&bite(40)<=.4,'one hit never ends it')
for(const K of CASES){if(!K.hunt||!HAND[K.hunt.kind||'ram'])continue;/* a chapter nobody can play yet */const L=await lay(K.road),name=K.n+K.t
 const good=[3,7,21].map(q=>play(L,K,.86,q)),won=good.filter(a=>a.ok);assert(won.length>=2,name+': a good driver gets him, '+good.map(a=>a.H.phase+' '+a.H.hp.toFixed(2)))
 const rail=K.hunt.kind==='rail';for(const a of won){assert(rail?a.H.A.off&&a.H.A.off.hit&&a.H.hp>0&&a.gap<-4&&a.gap>-90:Math.abs(a.gap)>5&&Math.abs(a.gap)<13.5,name+': they stand '+a.gap.toFixed(1)+' m apart');assert(a.H.t-a.H.at<9.2);for(const k of rail?['trap','harm','open','past','fade','scream','bust','crack','held']:['seen',K.hunt.kind==='cushion'?'slam':'ram','bust','held'])assert(a.ev.includes(k),k);assert(a.t>35&&a.t<170,name+' lasts '+a.t.toFixed(0)+' s')}
 const poor=play(L,K,rail?.45:.60,7);assert(!poor.ok,name+(rail?': who never goes for the gap ends where the road ends':': half a driver does not get him the first time'))
 const help=[7,14,28].map(q=>play(L,K,.74,q,3)).filter(a=>a.ok).length;assert(help>=2,name+': after three failures he gets a chance, '+help)
 console.log(name.padEnd(8),TRACKS[K.road].n,won.map(a=>`${a.H.seenAt.toFixed(0)}+${(a.t-a.H.seenAt).toFixed(0)}s 撞${a.H.stat.hits} 距${a.gap.toFixed(1)}`).join('  '))}
// ---- the script: every face, every picture, every road
const has=async f=>{try{await access(here(f));return true}catch{return false}},need=new Set()
const face=(w,m,at)=>{if(w==='?')return;const c=CAST[w];assert(c,at+': who is '+w);assert(m==='set'||c.p[m]||(w==='fen'&&m==='smile'),`${at}: ${w} has no face for ${m}`);need.add(`tex/cast/${w}.webp`);if(c.p[m]){assert.equal(c.p[m].length,6);need.add(`tex/cast/${w}_m.webp`)}}
for(const[id,P]of Object.entries(SCENES)){assert(LIST.some(l=>l.id===id),id);for(const f of P.flow||[])assert(f[0]==='chase'||P[f[0]],id+': '+f[0]+' is in the flow and nowhere else');for(const part in P)if(!['flow','set','pass','away'].includes(part))P[part].forEach((s,i)=>{const at=`${id}.${part}[${i}]`;for(const a of s.in||[])face(a[0],a[1],at);if(s.say){if(!s.radio)face(s.say[0],s.m||'set',at);assert(s.say[1].length<=34,at+': too much for one balloon')}if(s.cut)face(s.cut[0],s.cut[1],at);if(s.pic){assert(PICS[s.pic],at+': no picture '+s.pic);need.add(`tex/cast/p${PICS[s.pic][0]}.webp`)}})}
// ---- every stage by the road: the things exist, nothing stands outside the road, every camera that is called for is there
const TABLE=['low','all','hole','one','roll','two','leak','blast','after','papers','hang','drop','gap'],STUFF={};for(const f of['things','snowthings'])Object.assign(STUFF,parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(here(`data/${f}.png`))).toString('base64'))).h.things)
for(const[id,P]of Object.entries(SCENES)){if(LIST.some(l=>l.id===id&&l.soon))continue;let cams={};for(const f of P.flow||[]){if(f[1]&&f[1]!=='table'){const S=P.set[f[1]],[t]=await lay(S.road);cams=S.cam;for(const[n,s,d]of S.things||[]){assert(STUFF[n],id+': no '+n);assert(Math.abs(d)<t.lim(s,d>0)+(t.typeAt(s,d>0)==='plaza'?4.2:1.6),id+': '+n+' stands off the road')}for(const c of[S.me,S.him])if(c)assert(Math.abs(c[1])<t.lim(c[0],c[1]>0)+.4,id+': a car off the road')}else if(f[1]==='table')cams={};if(f[0]!=='chase')for(const s of P[f[0]])if(s.cam)assert(cams[s.cam]||TABLE.includes(s.cam)||/^ball[1-6]$/.test(s.cam),id+'.'+f[0]+': no camera '+s.cam)}}
for(const l of LIST){assert(TRACKS[l.road],l.road);if(!l.soon)assert(SCENES[l.id]&&CASES.some(c=>c.id===l.id),l.id+' is open but not written')}
for(const w of Object.values(WHO))need.add(w.img);for(const f of need)assert(await has(f),'missing '+f)
console.log('劇本',Object.keys(SCENES).length,'章，用到',need.size,'張圖')
