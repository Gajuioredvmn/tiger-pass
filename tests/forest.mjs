// 阿里山公路的檢查：小火車跟誰都在鐵橋碰頭、不撞月台不撞彼此；路邊停的車開不進去；遠處的小植物有省料的替身；霧裡霧外的光
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {TRACKS} from '../js/tracks.js'
import {RIVALS} from '../js/story.js'
import {Train,HOME,PASS} from '../js/train.js'
import {MAPS} from '../js/maps.js'

const here=n=>new URL('../'+n,import.meta.url),img=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(here(f))).toString('base64')))
const K=TRACKS.alishan,track=trackFromPack(await img(K.dir+'world.png')),line=new Line(track,JSON.parse(await readFile(here(K.dir+'line.json')))),pk=await img(K.dir+'train.png')
const sky={uSkyT:{},uSkyR:{},uSkyK:{},uShift:{}},make=()=>new Train(pk,{},{sg:{},arrA:null,arrN:null,sky})

// ---- the railway itself: nothing steeper than the old line, no kink, and room for a lorry where it crosses the road ----
{const t=make();for(const k of['A','B']){const l=t.L[k],P=l.P;for(let i=6;i<l.n-6;i++){const a=(i-5)*3,b=i*3,c=(i+5)*3,h1=Math.atan2(P[b+2]-P[a+2],P[b]-P[a]),h2=Math.atan2(P[c+2]-P[b+2],P[c]-P[b]);let d=h2-h1;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
   assert(Math.abs(d)/5<1/34,k+' bends too sharply at '+i+': radius '+(5/Math.abs(d)).toFixed(0));assert(Math.abs(P[c+1]-P[a+1])/10<.085,k+' too steep at '+i)}}
 const B=t.L.B;for(const i of[B.i1,B.i2]){const x=B.P[i*3],y=B.P[i*3+1],z=B.P[i*3+2],o=track.locateFull(x,z,{}),h=y-track.at(track.y,o.s);assert(Math.abs(o.d)<5,'crosses the road');assert(h>5.9&&h<8.5,'headroom '+h.toFixed(2))}}

// ---- drive down as six different people: overtake the first train beside the road, meet the second on the bridge ----
const p0=[0,0,0]
for(let L=0;L<RIVALS.length;L++){const t=make(),race=new Race(track,line,{car:'tsubame',rival:RIVALS[L].car,level:L,seed:11});race.go();const{r,p,ai}=race;r.reset(74,1.8,0);p.reset(20,3,0)
 // the film before the start: it stands at the platform, then pulls out
 t.step(.016,{st:'intro',t:-20,s:74,v:0});assert.equal(t.a.x,HOME);t.step(.016,{st:'intro',t:-10,s:74,v:0});assert(t.a.x>HOME+10);assert.equal(t.blow.length,1);t.blow.length=0
 let n=0,over=null,at=null,min=99;while(r.s<3000&&race.time<200){race.time+=DT;Object.assign(ai,{press:0,gain:1,ease:0,offT:0,side:0,block:0});r.step(DT,ai.step(DT,p));r.ev.length=0;if(++n%4)continue
  t.step(DT*4,{st:'race',t:race.time,s:r.s,v:r.spd});assert(Number.isFinite(t.a.x)&&Number.isFinite(t.b.x))
  if(!over&&r.s>t.L.A.S[Math.min(t.a.x|0,t.L.A.n-1)])over=r.s;if(at===null&&r.s>=PASS-26)at=t.b.x-t.L.B.i1
  // never over the driver's head from inside: the train keeps clear of the car everywhere but on the bridges, and there it is high above
  for(const q of[t.a,t.b])if(q.on)for(let k=0;k<44;k+=11){const x=q.x-k;if(x<0||x>q.L.n-1)continue;t.at(q.L,x,p0);const d=Math.hypot(p0[0]-r.x,p0[2]-r.z);if(d<4)min=Math.min(min,p0[1]-r.y)}}
 assert(over>150&&over<480,RIVALS[L].n+' overtakes the train at '+over);assert(at>0&&at<30,RIVALS[L].n+': nose of the train '+at.toFixed(0)+' m past the bridge');assert(min>5,'headroom over the car '+min)
 assert(t.blow.length===1);assert(t.horn()&&!t.horn());assert(t.b.x<t.L.B.sta[1]&&t.b.v<=10.5)
 for(let i=0;i<4000;i++)t.step(.05,{st:'race',t:200+i*.05,s:3500,v:20});assert(!t.b.on||t.b.x<=t.L.B.sta[1]);assert.equal(t.a.on,false)
 t.step(.016,{st:'title',t:0,s:74,v:0});assert(!t.b.on&&t.a.on&&t.a.x===HOME)}
// at a table on the title page: goes, comes back, never jumps in sight
{const t=make();let x=null,m=0;for(let i=0;i<20*400;i++){t.step(.05,{st:'title',t:0,s:74,v:0});if(x!==null&&(t.a.x<690||x<690))m=Math.max(m,Math.abs(t.a.x-x));x=t.a.x}assert(m<.6,'the title train jumps '+m)}

// ---- nobody drives into a parked row ----
for(const id in TRACKS){const k=TRACKS[id];if(!k.park)continue;const t=trackFromPack(await img(k.dir+'world.png')).fence(k.park);for(const[r,a,b]of k.park)for(let s=a+1;s<b-1;s+=3)assert(t.lim(s,!!r)-t.at(r?t.hr:t.hl,s)<=3.96,id+' '+s)}

// ---- far plants, bends on the map, hours, sounds ----
const v=(await img(K.dir+'veg.png')).h;for(const k in v.lod){const a=v.kinds[k].i[2],b=v.kinds[v.lod[k]].i[2];assert(b<a*.55,v.kinds[k].n+' has no cheaper copy');assert(v.kinds[v.lod[k]].cell===null)}
assert.equal(MAPS.alishan.h.length,3);assert(MAPS.alishan.p.length===220);assert.deepEqual(Object.keys(K.tod).sort(),[...K.hours].sort());for(const h of K.hours){assert(K.todn[h].length===2);await readFile(here(`data/sel/alishan_${h}.webp`))}await readFile(here('data/sel/alishan_t.webp'))
for(const h of K.hours){const q=K.tod[h];assert(q.lay[1]>q.lay[0]&&q.lay[2]>0&&q.layC.length===3)}
console.log('Forest road passed')
