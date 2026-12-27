// The weather that changes by itself, and the typhoon (js/climate.js).
import assert from 'node:assert/strict'
import {Climate,wxOf,setWx,gustAt,EYE,ORDER,Surge,coast,openness,sideWind,flood,pools,SURGE} from '../js/climate.js'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {RING} from '../js/people.js'
// the switch and the older one agree
for(const w of ORDER){const S={};setWx(S,w);assert.equal(wxOf(S),w)}
assert.equal(wxOf({wx:'auto',rain:true}),'rain','whoever sets only the old switch is obeyed');assert.equal(wxOf({rain:false}),'dry');assert.equal(wxOf({wx:'gale',rain:false}),'dry')
let rainy=0,dry=0
for(let seed=1;seed<=24;seed++){const C=new Climate('auto',seed*7919);let last=null,rain=0,wet=0,fine=0,mx=0
 for(let t=0;t<1200;t+=.25){const q={...C.at(t)};for(const k of['k','r','w','g'])assert(q[k]>=0&&q[k]<=1.0001,k+' '+q[k]);
  if(last){for(const[k,v]of[['k',.055],['r',.06],['w',.05]])assert(Math.abs(q[k]-last[k])<v,`${k} jumps at ${t}: ${last[k]} ${q[k]}`)}
  if(q.r>.25)assert(q.k>.55,'it does not rain out of a blue sky');rain+=q.r>.2;wet+=q.w>.2;fine+=q.k<.1;mx=Math.max(mx,q.r);last=q}
 assert(mx>.85,'somewhere it pours');assert(wet>rain,'the road stays wet for a while');rainy+=rain/4800;dry+=fine/4800
 const s=C.soon(seed),a=C.at(s).k*2+C.at(s).r;let ch=0;for(let t=s;t<s+75;t+=1){const q=C.at(t);ch=Math.max(ch,Math.abs(q.k*2+q.r-a))}assert(ch>.35,`a race sees the weather change (${seed}: ${ch})`)
 // the end meets the beginning
 const e={...C.at(1199.9)},b=C.at(1200.1);assert(Math.abs(e.k-b.k)<.12&&Math.abs(e.w-b.w)<.12)}
rainy/=24;dry/=24;assert(rainy>.2&&rainy<.6&&dry>.15,`rain ${rainy} fine ${dry}`)
{const C=new Climate('gale');let a=0,n=0;for(let t=0;t<EYE.from;t+=.1){const f=gustAt(t,C.at(t).g);assert(f>=0&&f<1.2);a+=f;n++}assert(a/n>.28&&a/n<.7,'mean wind '+a/n)
 const m=C.at(EYE.from+EYE.last/2);assert(m.g<.12&&m.r<.05,'quiet in the eye');const t1=C.at(EYE.from-5).turn,t2=C.at(EYE.from+EYE.last+5).turn;assert.equal(t1,-t2,'then it blows from the other side')}
{const C=new Climate('rain').at(33);assert.deepEqual([C.k,C.r,C.w,C.g],[1,1,1,0]);const D=new Climate('dry').at(33);assert.deepEqual([D.k,D.r,D.w,D.g],[0,0,0,0])}
let seas=0
for(const[id]of RING){const K=TRACKS[id],t=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../'+K.dir+'world.png',import.meta.url))).toString('base64'))));t.dress(K,false)
 const f=t.flip(),o=openness(t),p=openness(f),q=new Climate('gale').at(20);let m=0
 for(let s=30;s<t.L-30;s+=37){assert(o[s|0]>=0&&o[s|0]<=1.13);assert(Math.abs(o[s|0]-p[(t.L-s)|0])<.13,id+' '+s);const a=sideWind(t,s,31,q),b=sideWind(f,t.L-s,31,q);assert(Math.abs(a+b)<.25,`${id} ${s}: the wind does not care which way one drives ${a} ${b}`);m=Math.max(m,Math.abs(a));assert(Math.abs(flood(t,s,1)-flood(f,t.L-s,1))<1e-6)}
 assert(m<4.3,'strongest push '+m);assert.equal(pools(t).length,4)
 for(const z of coast(t)){seas++;assert(z.b>z.a&&z.b<t.L+1);
  // drive along it: waves come, and at least one big one
  let R=77;const rnd=()=>{R=(R*16807)%2147483647;return R/2147483647},G=new Surge(t,rnd),c={s:z.a-120,d:z.sd*1.8,spd:24,vx:0,vz:0,ev:[]},ev=[];let push=0
  for(let T=0;c.s<z.b;T+=1/60){c.s+=24/60;G.step(1/60,T,[c],.9,ev);push+=Math.hypot(c.vx,c.vz)>0?1:0;assert(c.gk>.5&&c.gk<=1)}
  if(!z.calm){assert(G.L.length>5,id+' waves');if(z.b-z.a>450)assert(ev.some(e=>e.t==='rogue'),id+': the big one');for(const e of ev)if(e.t==='rogue')assert(e.in>=3)}else assert(!push)}
}
assert(seas>=2,'two roads run beside the sea')
console.log('climate ok',JSON.stringify({rainy:+rainy.toFixed(2),dry:+dry.toFixed(2),seas}))
