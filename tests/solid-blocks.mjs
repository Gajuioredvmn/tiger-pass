// 看起來像路的才走得進去：從馬路往每一條縫裡走，房子後面不能有走得進去的空地（假巷子）
// Blocks are solid. Somebody on foot sets out from every road and walks into every gap; behind the fronts he must find nothing but the places made for him: car parks, squares, the temple court, the market, the walking streets. Nor may he get out of the town into the empty land.
import {readFileSync} from 'node:fs'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Feet} from '../js/feet.js'
const ROOT=new URL('../',import.meta.url),pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+readFileSync(new URL(f,ROOT)).toString('base64')))
// open on purpose [x0,z0,x1,z1]
const PLACES={tp:{'night market':[1880,909,1923,1059],'side lane':[1777,1031,1895,1071],'temple court':[1785,1280,1861,1377],'walking streets':[2031,1484,2218,1579],'forecourt of the tall house':[1990,1590,2145,1720],'gate circle':[1982,1280,2119,1417],'river park':[640,30,1090,275],'works yards':[92,-60,540,60],'yard at the bend':[425,-172,515,-90],'hill by the west tunnel':[-75,-60,100,60],'hill by the east tunnel':[2440,1000,2620,1150],'where the high road comes down':[1030,200,1150,390],'where the high road goes up':[1630,1400,1735,1530]},nfa:{'the way in from the port':[-90,-90,430,260],'port':[500,255,840,350],'first basin, and under the bridge':[495,400,1010,545],'temple square':[345,650,490,765],'fish hall and the quays round it':[770,590,970,765],'quay on the south side':[480,690,770,720],'second quay, under the hill':[470,765,540,850],'second quay, the bend':[860,760,1060,1090],'cape':[1000,180,1310,1200],'beach and hill road':[560,1090,1030,1660]}}
const DEEP={tp:12,nfa:17}         // how far a house and its pavement reach back from the kerb
const LIMIT={tp:90,nfa:120}                  // m2: the largest car park between two houses
for(const id of Object.keys(PLACES)){
 const K=TRACKS[id],t=trackFromPack(await pack(K.dir+'world.png')),gp=await pack(K.dir+'ground.png');t.dress(K,false);lie(t,new Ground(gp));const g=new Feet(gp,t.land),b=g.body,W=g.bw,H=g.bh,c=g.bc
 const free=new Uint8Array(W*H);for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++)free[j*W+i]=b.at(i,j)?0:1
 const room=new Uint8Array(W*H);for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const o=j*W+i;room[o]=free[o]&&free[o-1]&&free[o+1]&&free[o-W]&&free[o+W]&&free[o-W-1]&&free[o-W+1]&&free[o+W-1]&&free[o+W+1]?1:0}
 const near=new Uint8Array(W*H),got=new Uint8Array(W*H),q=new Int32Array(W*H);let a=0,e=0
 for(const[A,B]of t.P||[[0,t.L]])for(let s=A+2;s<B-2;s+=1){const p=t.pos(s,0),hw=Math.max(t.hl[s|0],t.hr[s|0]),r=(hw+(hw<2.95?4.2:DEEP[id]))/c,i0=(p.x-g.x0)/c,j0=(p.z-g.z0)/c;if(!(i0>1&&j0>1&&i0<W-2&&j0<H-2))continue
  for(let j=Math.max(1,j0-r|0);j<=Math.min(H-2,j0+r);j++){const w=Math.sqrt(Math.max(0,r*r-(j-j0)*(j-j0)));near.fill(1,j*W+Math.max(1,i0-w|0),j*W+Math.min(W-2,i0+w|0)+1)}
  const o=(j0|0)*W+(i0|0);if(room[o]&&!got[o]){got[o]=1;q[e++]=o}}
 while(a<e){const o=q[a++];for(const d of[1,-1,W,-W]){const p=o+d;if(room[p]&&!got[p]){got[p]=1;q[e++]=p}}}
 const seen=new Uint8Array(W*H),L=[],st=[];for(let o=0;o<W*H;o++)if(got[o]&&!near[o]&&!seen[o]){st.push(o);seen[o]=1;let n=0,x=0,z=0;while(st.length){const v=st.pop();n++;x+=v%W;z+=v/W|0;for(const d of[1,-1,W,-W]){const p=v+d;if(got[p]&&!near[p]&&!seen[p]){seen[p]=1;st.push(p)}}}L.push([n*c*c,g.x0+x/n*c,g.z0+z/n*c])}
 const bad=L.filter(([m,x,z])=>m>LIMIT[id]&&!Object.values(PLACES[id]).some(([x0,z0,x1,z1])=>x>x0&&x<x1&&z>z0&&z<z1)).sort((p,q)=>q[0]-p[0])
 console.log('solid blocks',id,'one can walk on',Math.round(e*c*c),'m2; behind the fronts',Math.round(L.reduce((p,v)=>p+v[0],0)),'m2 in',L.length,'places; not made for him',bad.length,bad.slice(0,12).map(([m,x,z])=>`${Math.round(m)} m2 at ${Math.round(x)},${Math.round(z)}`).join('  '))
 if(bad.length)process.exitCode=1}
