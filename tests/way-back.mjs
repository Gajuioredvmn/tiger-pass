// 下車後走進騎樓、巷子、攤子之間，按「回車上」一定走得回去
// From wherever one can stand within some twenty metres of the parked car he finds his way back to the door: out of arcades, from behind stalls, round rows of scooters.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Feet} from '../js/feet.js'
import {parkingOf} from './parking.js'
import {OnFoot} from '../js/onfoot.js'
import {CarView,carMaterials} from '../js/carview.js'
import {decodeActor} from '../js/driver-model.js'
import {sharedUniforms} from '../js/env.js'
const ROOT=new URL('../',import.meta.url),read=f=>readFileSync(new URL(f,ROOT)),pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+read(f).toString('base64')))
const id='tsubame',raw=gunzipSync(read('data/drivers/'+id+'.bin')),actor=decodeActor(id,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),sh=sharedUniforms(),cv=new CarView(id,await pack('data/cars/'+id+'.png'),carMaterials(sh,{sg:{value:null}}),0)
const seeded=sd=>()=>{sd=(sd*16807)%2147483647;return sd/2147483647},DT=1/45
const all=process.argv.includes('--full'),sum={};let slow=0
for(const[k,L]of[['tp',[[3658,6.15],[3990,-5.6],[4210,5.4],[5700,1.2],[6010,-1.1],[6220,1.2],[6480,-1.2],[6990,1.1]]],['nfa',[[800,1.7],[430,4.2]]]]){
 const K=TRACKS[k],t=trackFromPack(await pack(K.dir+'world.png')),gp=await pack(K.dir+'ground.png');t.dress(K,false);lie(t,new Ground(gp));t.land.feet=new Feet(gp,t.land)
 parkingOf(await pack(K.dir+'folk.png')).reserve(t.land.feet)
 const view={scene:new T.Scene(),cars:[cv],sh,track:t}
 for(const[s0,d]of L){const s=t.far&&s0>5587?s0:s0,w=t.pos(s,d),psi=t.th_(s),r=seeded(s0*13+7);let n=0,home=0,far=0,worst=0
  const p={x:w.x,z:w.z,y:t.land.y(w.x,w.z)+.5,psi,vx:0,vz:0,spd:0,zcg:.5,r:0,Iz:1800,sp:{L:4.2,W:1.72,m:1100,id},dent(){}}
  cv.pose({x:p.x,y:p.y,z:p.z,psi,th:psi,s,d,hcg:.5,gx:0,gy:1,gz:0,pit:0,rol:0,w:[0,1,2,3].map(()=>({sp:0,st:0,z:0,rot:0,y:0})),st:0,steerIn:0},0);cv.g.updateMatrixWorld(true)
  for(let q=0;q<400&&n<(all?40:9);q++){const a=r()*6.283,l=3+r()*15,x=Math.cos(a)*l,z=Math.sin(a)*l;const f=new OnFoot(view,actor,()=>{},{car:p,traffic:()=>null,folk:null});if(!f.stood([x,z,r()*6.28])||t.land.feet.sd(f.body.x,f.body.z)<.32){f.dispose();continue}
   f.move(0,0,0);f.use();const t0=performance.now();f.step(DT);slow=Math.max(slow,performance.now()-t0);const way=f.way;if(!way||!way.on||way.D[way.cell(f.body.x,f.body.z)]>=1e9){f.dispose();continue}      // a yard with a wall round it
   n++;far=Math.max(far,l);let i=0;for(;i<60/DT&&!f.enter;i++)f.step(DT);worst=Math.max(worst,i*DT);if(f.enter)home++;else console.log('stuck',k,s0,'from',x.toFixed(2),z.toFixed(2),'at',f.pos.x.toFixed(2),f.pos.z.toFixed(2));f.dispose()}
  sum[k+s0]=[home+'/'+n,far.toFixed(0)+' m',worst.toFixed(1)+' s'];if(home<n)process.exitCode=1}
}
console.log('way back',JSON.stringify(sum),'looking for the way',slow.toFixed(0),'ms at most')
