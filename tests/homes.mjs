// 六個人住在六個不同的縣市；車停得下、門開得了、人站的地方不在牆裡也不在別人的車裡，兩個方向都一樣
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {CARS} from '../js/cars.js'
import {PEOPLE,RING} from '../js/people.js'
import {Ground,lie} from '../js/open.js'
import {placeOf} from '../js/onfoot.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
ok(new Set(PEOPLE.map(p=>p.home.c)).size===6&&new Set(PEOPLE.map(p=>p.home.k)).size===6,'six people, six counties, six roads')
const out=[]
for(const p of PEOPLE){const H=p.home,K=TRACKS[H.k];ok(K&&RING.some(r=>r[0]===H.k),p.n+' lives by a road of the ring');ok(CARS[p.car],p.n+' has a car');const t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);if(K.open)lie(t,new Ground(await pack(K.dir+'ground.png')));const g=placeOf(t);if(g.look){const pk=await pack(K.dir+'props.png'),w=t.pos(H.s,H.d);g.look({children:pk.h.m.map(o=>({userData:o,geometry:{attributes:{position:{array:pk.get(o.p)}},index:{array:pk.get(o.i)}}}))},w.x,w.z)}
 for(const up of[0,1]){if(up&&K.open===undefined&&false)continue;const d=up?-(H.u??-H.d):H.d,s=H.s,o=t.pos(s,d),psi=t.th_(s)+(up?Math.PI:0),c=Math.cos(psi),q=Math.sin(psi),at=(x,z)=>g.sd(o.x+c*x-q*z,o.z+q*x+c*z);ok(s>40&&s<t.L-75,p.n+' is not at the very end of the road');let low=9;for(let x=-2.2;x<=2.2;x+=.55)for(const z of[-.86,0,.86])low=Math.min(low,at(x,z));ok(low>.02,`${p.n}的車停在東西裡面 ${H.k} ${s} ${d.toFixed(1)} ${up?'反方向':''} ${low.toFixed(2)}`);const stand=at(-2.35,-1.75),door=Math.min(at(-.35,-1.7),at(.5,-1.8));ok(stand>.25&&door>.2,`${p.n}站的地方有東西 ${stand.toFixed(2)} 門 ${door.toFixed(2)} ${up?'反方向':''}`);out.push(p.n+(up?'↑':'')+' '+low.toFixed(2)+'/'+stand.toFixed(2))}}
console.log('homes',out.join('  '))
