// 扣分腳本的檢查：分數藏著、只影響距離、不碰犯錯者自己的車
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line,Driver,LEVELS} from '../js/ai.js'
import {Penalty,RULES,PULL,blame} from '../js/penalty.js'
import {RIVALS} from '../js/story.js'

const file=n=>readFile(new URL('../'+n,import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await file('data/world.png')).toString('base64'))))
const line=new Line(track,JSON.parse(await file('data/line.json')))

assert.equal(PULL.level.length,LEVELS.length);assert.equal(PULL.far.length,LEVELS.length)
// 1. the account is never on the screen: no file that draws the interface may read it
for(const n of (await readdir(new URL('../js/',import.meta.url))).filter(n=>!['penalty.js','race.js','net.js','duel.js'].includes(n))){
 let s=await file('js/'+n)+'';if(n==='hunt.js')s=s.replace("import {push} from './penalty.js'",'')/* the chase borrows the push along the road, nothing else */;assert(!/(?:race|R|src)\.pen\b|\.pen\[|penalty\.js|\.edge\b.*\.score\b/.test(s),n+' reads the hidden score')
}
// 2. every mistake has a name and costs something
for(const k in RULES){assert(RULES[k].name);const p=new Penalty();p.take(k,RULES[k].base??1);assert(p.score<100,k)}

// 3. one knock is charged once, a harder one only for the difference
{const p=new Penalty();p.t=10;p.knock('wall',2);const a=p.score;p.t+=.25;p.knock('wall',2);assert.equal(p.score,a);p.t+=.25;p.knock('wall',9);assert(p.score<a&&p.score>=100-RULES.wall.max);p.t+=5;p.knock('wall',2);assert(p.score<100-RULES.wall.max+4)}
// 4. it comes back by itself, all of it, and so does the other car's pace; it never falls through the floor
{const p=new Penalty(),c={scr:0,psi:track.th_(300),s:300,thr:1};for(let i=0;i<30;i++)p.take('wall',16);assert.equal(p.score,PULL.floor);for(let i=0;i<20*240;i++)p.step(DT,c,track);assert(p.edge>.8&&p.edge<=1);for(let i=0;i<70*240;i++)p.step(DT,c,track);assert.equal(p.score,100);assert(p.edge<.02)}
// 5. a spin is one mistake, not one for every frame it lasts
{const p=new Penalty(),c={scr:0,psi:track.th_(300)+2.2,s:300,thr:1};for(let i=0;i<240;i++)p.step(DT,c,track);assert.equal(p.score,100-RULES.spin.base)}
// 6. whose fault a contact is: from behind, the one behind; side by side, the one who comes across
{const R=new Race(track,line,{car:'tsubame',rival:'kitsune',level:2,seed:3}),{p,r}=R;const at=(c,s,d,v,side=0)=>{c.reset(s,d,v);const h=track.th_(s);c.vx-=Math.sin(h)*side;c.vz+=Math.cos(h)*side}
 at(p,300,0,30);at(r,304,.2,24);assert.equal(blame(p,r,track),0);at(p,304,0,24);at(r,300,.2,30);assert.equal(blame(p,r,track),1)
 at(p,300,-.9,30,1.5);at(r,300.5,.9,30,0);assert.equal(blame(p,r,track),0);at(p,300,-.9,30,0);at(r,300.5,.9,30,-1.5);assert.equal(blame(p,r,track),1);at(p,300,-.9,30,.1);at(r,300.5,.9,30,-.1);assert.equal(blame(p,r,track),-1)}

// 7. the driver's own car is left alone: the same inputs give the same run to the last bit, whatever is on the account
{const run=bad=>{const R=new Race(track,line,{car:'kitsune',rival:'okami',level:5,seed:5});R.go();R.r.reset(900,0,20);const I={st:0,thr:1,brk:0,hb:0},o=[];for(let i=0;i<9*240;i++){I.st=Math.sin(i*.006)*.3;I.brk=i%700>640?1:0;if(bad&&i%300===100)R.pen[0].take('ram',12);R.step(DT,I);R.ev.length=0;if(i%60===0)o.push(R.p.x,R.p.z,R.p.vx,R.p.vz,R.p.rpm,R.p.psi)}return o}
 assert.deepEqual(run(true),run(false))}

// 8. each further mistake opens the gap further, against every rival
const gapAfter=(level,n)=>{const id=RIVALS[level].car,R=new Race(track,line,{car:id,rival:id,level,seed:11});R.go();const B=new Driver(R.p,line,{...LEVELS[level],drift:0,shift:0},5);let sum=0,k=0,left=n;while(R.phase==='race'&&R.time<75){R.step(DT,{...B.step(DT,R.r)});R.ev.length=0;if(left&&R.time>20+(n-left)*6){left--;R.pen[0].take('wall',8)}if(R.time>50){sum+=R.gapT;k++}}return sum/k}
for(const level of RIVALS.keys()){const g=[0,1,3,6].map(n=>gapAfter(level,n));console.log(RIVALS[level].n,g.map(v=>v.toFixed(2)+' s').join('  '));for(let i=1;i<g.length;i++)assert(g[i]<g[i-1]-.02,RIVALS[level].n+' '+g)}
// 9. the borrowed grip goes back when the race is over
{const R=new Race(track,line,{car:'tsubame',rival:'okami',level:5,seed:2}),a=R.r.sp.aM;R.go();const I={st:0,thr:.4,brk:0,hb:0};R.pen[0].take('reset');for(let i=0;i<480;i++)R.step(DT,I);assert(R.r.sp.aM>a);R.phase='after';R.winner=1;R.step(DT,I);assert.equal(R.r.sp.aM,a)}
console.log('Hidden penalty script passed')
