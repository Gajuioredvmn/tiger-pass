// The lamps one drives past, and the lean of the body: nothing in either may ever jump.
import assert from 'node:assert/strict'
import {lampsIn,near,spokesOf} from '../js/passing.js'
import {Car} from '../js/sim.js'
import {CARS,buildSpec} from '../js/cars.js'
import {Track} from '../js/track.js'
import {MODES,DT} from '../js/race.js'
import {poseOf} from '../js/view.js'

// ---- a road of 1024 m with a lamp every 30 m on the right and a shop on the left, drawn as the light picture is drawn
const W=2048,H=113*2,px=new Uint8ClampedArray(W*H*4),want=[]
for(let s=15;s<1000;s+=30)want.push([s,6,[1,.8,.5]])
for(let s=33;s<1000;s+=90)want.push([s,-11.5,[.9,.2,.6]])
for(const [s,d,c] of want)for(let a=-40;a<=40;a++)for(let b=-28;b<=28;b++){const x=Math.round(s*4)+a,y=Math.round(56.5+d*4)+b,r=Math.floor(x/W);if(x<0||y<0||y>=113||r>1)continue;const o=((r*113+y)*W+x-r*W)*4,e=Math.exp(-(a*a+b*b)/260);for(let k=0;k<3;k++)px[o+k]=Math.max(px[o+k],255*Math.sqrt(c[k]*e))}
const L=lampsIn(px,W,H)
assert.equal(L.length,want.length,'lamps found')
for(const [s,d,c] of want){const q=L.find(l=>Math.abs(l.s-s)<1&&Math.abs(l.d-d)<.8);assert.ok(q,'lamp at '+s);assert.ok(q.c[0]/q.c[2]>c[0]/c[2]*.8&&q.c[0]/q.c[2]<c[0]/c[2]*1.25,'its colour');assert.equal(q.h,d<-9.5?3.2:7)}
for(let i=1;i<L.length;i++)assert.ok(L[i].s>=L[i-1].s)

// ---- driving past them, both ways, at 180 km/h: each one swells and fades, none is switched
for(const way of [1,-1]){
 let last=new Map(),most=0,jump=0
 for(let s=way>0?60:940;way>0?s<900:s>100;s+=way*50/60){
  const Q=near(L,s,1.7,way),now=new Map(Q.map(q=>[q.p,q.w*q.k]))
  assert.ok(Q.length<=3);for(const q of Q)assert.ok(q.k>=0&&q.k<=1&&Number.isFinite(q.w))
  const peak=Math.max(...[...now.values()],1e-9);most=Math.max(most,peak)
  if(last.size)for(const p of new Set([...now.keys(),...last.keys()]))jump=Math.max(jump,Math.abs((now.get(p)||0)-(last.get(p)||0)))
  last=now
 }
 assert.ok(most>.1&&jump<most*.42,['jump',way,jump,most].join(' '))
}
assert.deepEqual(near([],100,0),[])
const tube=near(L,400,0,1,[380,440]);assert.ok(tube.some(q=>q.tun&&q.h===4.4))

// ---- three spokes are three spokes
{const p=[],RR=.17;for(const a of [0,2.4,4.2])for(let r=.05;r<.13;r+=.002)for(const w of [-.01,.01])p.push((r*Math.cos(a)-w*Math.sin(a))/1e-4,(r*Math.sin(a)+w*Math.cos(a))/1e-4,0,0)
 const S=spokesOf(p,1e-4,RR);assert.equal(S.length,3);for(const a of [0,2.4,4.2])assert.ok(S.some(b=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<.12))}

// ---- the lean: under the brakes the nose goes down, in a bend the body rolls outwards, it swings once and is still; the tyres know nothing of it
const n=3000,arr={};for(const k of ['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr','tl','tr'])arr[k]=new Float32Array(n)
for(let i=0;i<n;i++){arr.x[i]=i;arr.hl[i]=arr.hr[i]=600}
const road=new Track({n,types:['open'],start:20,finish:n-10},arr),deg=180/Math.PI,out={}
for(const id of Object.keys(CARS)){
 const c=new Car(buildSpec(id,{}),road);Object.assign(c.asst,MODES.normal.asst);c.reset(200,0,28)
 let dive=0,squat=0,roll=0,back=0,step=0,old=null
 const run=(t,I,f)=>{for(let i=0;i<t/DT;i++){c.step(DT,{hb:0,steeringHeld:true,...I});const p=poseOf(c);assert.equal(p.pit,c.pit+c.swP);if(old)step=Math.max(step,Math.abs(c.swR-old[0]),Math.abs(c.swP-old[1]));old=[c.swR,c.swP];f&&f(p)}}
 run(.8,{st:0,thr:.2,brk:0});run(.9,{st:0,thr:0,brk:1},()=>dive=Math.min(dive,c.swP));run(1.2,{st:0,thr:1,brk:0},()=>squat=Math.max(squat,c.swP))
 run(1.4,{st:1,thr:.5,brk:0},()=>roll=Math.max(roll,c.swR));run(2.2,{st:0,thr:.2,brk:0},()=>back=Math.min(back,c.swR))
 out[id]=[dive,squat,roll,back].map(v=>+(v*deg).toFixed(2)).join('/')
 assert.ok(dive*deg<-.65&&dive*deg>-2.6,id+' dive '+out[id]);assert.ok(squat*deg>.25&&squat*deg<2,id+' squat '+out[id]);assert.ok(roll*deg>1.1&&roll*deg<3.5,id+' roll '+out[id])
 assert.ok(back<0&&Math.abs(back)<roll*.45,id+' swings back once '+out[id]);assert.ok(Math.abs(c.swR)*deg<.15&&step*deg<.13,id+' at rest again, no jump '+step*deg)
 c.reset(200,0,0);assert.equal(c.swP,0);assert.equal(c.swR,0)
}
console.log('lamps',L.length,'· lean dive/squat/roll/back°',JSON.stringify(out))
