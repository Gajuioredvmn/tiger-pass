// 下車以後走得到的地方：從馬路走進廟埕、走到神明桌前的台階、每個攤子前面、騎樓裡；牆走不進去，路口沒有高低差
// Where one can walk to from the road, with the shoulders he has.
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Feet} from '../js/feet.js'
import {parkingOf} from './parking.js'
const ok=(c,m)=>{if(!c)throw Error(m)},pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../'+f,import.meta.url))).toString('base64')))
const town=async id=>{const K=TRACKS[id],t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);const gp=await pack(K.dir+'ground.png');lie(t,new Ground(gp));ok(gp.h.B,id+' has been measured for walking');const f=new Feet(gp,t.land)
 parkingOf(await pack(K.dir+'folk.png')).reserve(f)
 return {t,f}
}
/** every place within r of (x,z) that a body reaches from there, on a grid of 25 cm, never higher than a stair at a time */
const reach=(f,x,z,r)=>{const n=Math.ceil(r/.25),S=new Set(['0,0']),Q=[[0,0]];while(Q.length){const[i,j]=Q.pop(),y=f.y(x+i*.25,z+j*.25);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const p=i+a,q=j+b,k=p+','+q;if(S.has(k)||Math.abs(p)>n||Math.abs(q)>n)continue;const X=x+p*.25,Z=z+q*.25;if(f.sd(X,Z)<.27||Math.abs(f.y(X,Z)-y)>.34)continue;S.add(k);Q.push([p,q])}}return{has:(X,Z,e=1.2)=>{const i=Math.round((X-x)/.25),j=Math.round((Z-z)/.25),m=Math.ceil(e/.25);for(let a=-m;a<=m;a++)for(let b=-m;b<=m;b++)if(S.has((i+a)+','+(j+b)))return true;return false},n:S.size}}
{const{t,f}=await town('nfa'),m=t.pos(921,0),R=reach(f,m.x,m.z,62)
 ok(R.has(452,712)&&R.has(444,722),'into the temple square');ok(R.has(447.5,716.5,2.5),'as far as the steps')
 // every arcade of the street before it: one step off the pavement and he stands between the pillars
 let n=0,all=0;for(let s=740;s<876;s+=4)for(const d of[-1,1]){const hw=d<0?t.at(t.hl,s):t.at(t.hr,s),q=t.pos(s,d*(hw+4.6)),r=t.pos(s,d*(hw-1)),W=reach(f,r.x,r.z,9);all++;if(W.has(q.x+0,q.z+0,1.3))n++}
 console.log('nfa square',R.n,'arcades',n+'/'+all);ok(n>all*.72,'under the arcades '+n+'/'+all)
 // the streets run into each other without a step
 let worst=0;for(const[s,sd,h,p]of t.info.mouths){const S=t.far(s),P=t.far(p),e=t.pos(P,0,0,{}),a=t.pos(S,sd*(sd>0?t.at(t.hr,S):t.at(t.hl,S)),0,{});let y=null;for(let u=-.2;u<=1.2;u+=.02){const v=f.y(a.x+(e.x-a.x)*u,a.z+(e.z-a.z)*u);if(y!==null)worst=Math.max(worst,Math.abs(v-y));y=v}ok(Math.abs(e.y-a.y)<.12,'the side street comes up to the road at '+s+': '+(e.y-a.y).toFixed(2))}
 console.log('steepest place of a junction',worst.toFixed(3),'m in',(.02*8).toFixed(2));ok(worst<.09,'no step in a junction '+worst)}
{const{t,f}=await town('tp');const m=t.pos(1000,0);ok(reach(f,m.x,m.z,20).n>600,'and in Taipei one gets off the road too')}
console.log('feet ok')
