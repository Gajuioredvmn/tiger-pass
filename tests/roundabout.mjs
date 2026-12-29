// 北門圓環：車子全部同一個方向繞；反方向來的車走另外半圈出去，沒有人逆向，也沒有人撞在一起卡住
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Traffic} from '../js/traffic.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const K=TRACKS.tp,t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,T=new Traffic(t,{n:14,rnd,land:t.land,mix:K.mix,areas:K.areas}),N=T.net,G=N.ring
ok(G&&G.from&&G.to,'the ring is there');ok(N.oneway(0,3520)&&N.oneway(G.j,G.from.p+20)&&!N.oneway(0,3300)&&!N.oneway(0,3650),'one way round, both ways elsewhere')
/* he stands on the pavement and watches */const c=t.pos(3520,24),me={x:c.x,y:c.y+.5,z:c.z,psi:0,vx:0,vz:0,spd:0,zcg:.5,sp:{L:4,W:1.7,m:1000,id:'x'},s0:3520,dir:1}
const kinds=['sedan','hatch','van','taxi','bus','scoot'],round=new Set,wrong=new Set,seen=new Set;let stuck=0
const put=(kind,s,dir)=>{const o=t.pos(s,0);if(!T.L.some(b=>Math.hypot(b.x-o.x,b.z-o.z)<16))T.add(kind,0,s,dir)}
for(let i=0;i<240*20;i++){if(i%90===0)put(kinds[(i/90|0)%6],3655,-1);if(i%110===0)put(kinds[(i/110|0)%6],3375,1);T.step(1/20,me,me)
 for(const b of T.L){seen.add(b.id);if(b.mode!=='road'||!b.seg||b.turn)continue;const g=b.seg;if(g.j===G.j&&g.dir>0)round.add(b.id);if(N.oneway(g.j,g.s)&&g.dir<0)wrong.add(b.id);if(b.wait>16)stuck++}}
ok(!wrong.size,'nobody drives against the stream: '+wrong.size);ok(round.size>=18,'who comes from the old town takes the other half: '+round.size);ok(stuck<240,'nobody is stuck for long: '+stuck)
console.log(`${seen.size} cars, ${round.size} by the other half, ${wrong.size} the wrong way, waiting ${stuck}`)
