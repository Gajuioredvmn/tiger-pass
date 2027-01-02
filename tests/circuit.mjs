// 環狀賽道：接起來沒有縫、每一圈都一樣、護欄擺在車子撞得到的那條線上、每個對手跑得完、圈數和最快一圈算得對
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {CIRCUITS,duels} from '../js/places.js'
import {GATES} from '../js/gates.js'
import {MAPS} from '../js/maps.js'
import {Ground,lie} from '../js/open.js'
import {Race,DT} from '../js/race.js'
import {Line,LEVELS} from '../js/ai.js'
import {circuit,LEAD} from '../js/loop.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)},near=(a,b,e,m)=>ok(Math.abs(a-b)<e,m+': '+a+' '+b)
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
ok(duels(TRACKS).length===Object.keys(TRACKS).length+Object.keys(CIRCUITS).length&&!duels(TRACKS,true).some(k=>CIRCUITS[k]),'listed after the mountain roads')
for(const id in CIRCUITS){
 const K=TRACKS[id],o=JSON.parse(await readFile(new URL(K.loop,ROOT))),t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
 const T=circuit(t,o,K),L=T.loop,m=L.len;ok(MAPS[id]&&MAPS[id].g.length===GATES[id].length,'its drawing');ok(T.finish-T.start===m*L.n&&L.n===K.laps,'laps');near(K.km*1000,m*L.n,60,'as long as it says')
 for(let s=2;s<T.n-3;s++){const a={...T.pos(s,0)},b={...T.pos(s+1,0)},d=Math.hypot(a.x-b.x,a.z-b.z);ok(d>.9&&d<1.1,'no seam at '+s+' '+d);ok(Math.abs(T.th[s+1]-T.th[s])<.12,'no kink at '+s);ok(Math.abs(a.y-b.y)<.15&&(s>T.n-5||Math.abs(a.y-2*b.y+T.pos(s+2,0).y)<.03),'no step at '+s);ok(T.lim(s,true)+T.lim(s,false)>(id==='shade'?7.2:id==='avenue'?7.5:8)/* under the metro half the street is a little narrower */,'wide enough for two at '+s)}
 for(let s=LEAD;s<LEAD+m;s+=7){const a=T.pos(s,1),b=T.pos(s+m,1);near(a.x,b.x,.01,'the next lap runs where the last one did');near(a.z,b.z,.01,'z');const q=T.home(s,1.2,{}),w=T.pos(s,1.2),h=t.pos(q.s,q.d);ok(Math.hypot(w.x-h.x,w.z-h.z)<.3,'the same place in the town at '+s)}
 // nothing solid of the town inside the walls
 let worst=9;for(let s=LEAD;s<LEAD+m;s++)for(const r of[1,-1])for(let d=0;d<T.lim(s,r>0)-.12;d+=.5){const w=T.pos(s,r*d);worst=Math.min(worst,t.land.sd(w.x,w.z))}ok(worst>-.02,'something of the town stands on the course '+worst)
 // the barriers stand just outside
 {const p=await pack(K.dir+'ring.png'),F=p.get(p.h.f),out=[];p.h.k.forEach((k,j)=>{const[a,n]=p.h.r[j];for(let i=a;i<a+n;i++){const x=F[i*8],z=F[i*8+2];let b=1e9,bs=0;for(let s=LEAD;s<LEAD+m;s++){const e=Math.hypot(T.x[s]-x,T.z[s]-z);if(e<b){b=e;bs=s}}if(k.n==='arch')continue;const l=T.locate(x,z,bs,{}),g=Math.abs(l.d)-T.lim(l.s,l.d>0);if(/^b/.test(k.n)){if(g<.12||g>.80)out.push([k.n,l.s|0,g.toFixed(2)])}else if(g<.05)out.push([k.n,l.s|0,g.toFixed(2)])}});ok(!out.length,'pieces in the way or far from the wall: '+JSON.stringify(out.slice(0,6)))}
 const line=new Line(T,T.line_),said=[]
 LEVELS.forEach((lv,i)=>{const R=new Race(T,line,{car:'tsubame',rival:['tsubame','shihu','kitsune','mikado','rusa','okami'][i],rain:false,mode:'normal',level:i,seed:5,rubber:0});R.phase='race';let laps=[],walls=0;for(let k=0;k<240*200&&!R.fin[1];k++){/* the other one is nowhere near */R.p.reset(20,-2,0);R.p.x=0;R.away=0;R.step(DT,{st:0,thr:0,brk:1,hb:0});for(const e of R.ev){if(e.t==='lap'&&e.w)laps.push(e);if(e.t==='wall'&&e.w)walls++}R.ev.length=0}
  ok(R.fin[1]&&laps.length===L.n,i+' gets round '+laps.length);ok(walls<=8,i+' hits the wall '+walls);near(laps.reduce((a,e)=>a+e.time,0),R.fin[1],.1,'laps add up');ok(laps[L.n-1].left===0&&laps[0].left===L.n-1,'laps left');near(R.laps.c[1].best,Math.min(...laps.map(e=>e.time)),1e-6,'best lap');said.push(R.fin[1].toFixed(1))})
 ok(+said[5]<+said[0]-9&&+said[4]<+said[1]-3,'the better the driver, the faster '+said)
 for(const g of GATES[id])ok(g.tip.startsWith(g.n)&&g.tip.length<=26&&g.how.length<=60&&g.top[0]<g.t[0]&&g.top[1]<g.t[1],g.n)
 console.log(`${K.n} ${m} m x ${L.n}: ${said.join(' ')} s, pace ${K.pace}`)}
