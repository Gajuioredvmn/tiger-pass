// The picture must stand still: no empty frame when its size changes, no size that goes up and down, small copies of
// every picture for what is far away, and nothing left out that could be seen.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Fit} from '../js/fit.js'

const drive=(cost,secs)=>{const f=new Fit();let t=0,slow=0,n=0;const log=[];while(t<secs*1000){const ms=Math.max(16.7,cost(f.scale,t/1000));t+=ms;n++;if(ms>18.9)slow++
 const was=f.scale;f.frame(ms,false);assert.equal(f.scale,was,'the size may only change just before a picture is drawn');if(f.take())log.push([t/1000,f.scale])}return{f,log,slow:slow/n}}
{// a town that is now heavier, now lighter
 const q=drive((s,t)=>(6+15*s)*(1+.35*Math.sin(t/9)),600)
 assert(q.log.length<34,`the size changed ${q.log.length} times in ten minutes`)
 assert(q.log.filter(([t])=>t>300).length<8,'it never settles')
 assert(q.slow<.2,'too slow too often')}
{const q=drive(s=>3+9*s,120);assert.equal(q.log.length,0,'a quick phone keeps every point')}
{const q=drive(()=>33.4,200);assert(q.f.scale>.95,'a phone that holds itself at thirty must not lose its sharp picture')}
{const q=drive(s=>24+3*s,120);assert(q.f.scale>=.54,'fewer points do not help a slow processor')}
{const q=drive(s=>8+25*s,60);console.log('weak phone',q.log.map(([t,s])=>t.toFixed(0)+'s '+s.toFixed(2)).join(', '),'slow',(q.slow*100).toFixed(0)+'%');assert(q.log.at(-1)[0]<15&&q.f.ft<19.2,'a weak phone gets there within seconds')}

const view=fs.readFileSync('js/view.js','utf8')
assert(/generateMipmaps=!!mip/.test(view),'three.js wants true, not 1: otherwise nothing far away has a small copy')
const frame=view.slice(view.indexOf('\n frame(cs,dt,o={}){'))
assert(frame.indexOf('this.sized.take()')>0&&frame.indexOf('this.sized.take()')<frame.indexOf('rig.reflect('),'the size changes before anything is drawn')
for(const m of view.matchAll(/\.setSize\(/g))assert(view.slice(0,m.index).lastIndexOf(' resize(')>view.slice(0,m.index).lastIndexOf('\n adapt('),'only resize() touches the canvas')

// the order of the triangles in the towns (tools2/bysize.py): the header and what it says about the thin ones
const STEP=[1.28,.64,.32,.16,.08,.04,.02]
for(const road of['tp','nfa']){
 const pk=parsePack(await fetchBuf('data:image/png;base64,'+fs.readFileSync(`data/${road}/props.png`).toString('base64')))
 let n=0,all=0,cut=0
 for(const o of pk.h.m){
  const ix=pk.get(o.i),p=pk.get(o.p);assert.equal(o.lv.length,7);assert.equal(o.bx.length,6)
  for(let j=0;j<7;j++){assert(o.lv[j]%3===0&&o.lv[j]<=ix.length&&(!j||o.lv[j]>=o.lv[j-1]))}
  all+=ix.length;cut+=ix.length-o.lv[3]
  if(n++%9)continue
  // nothing that is left out may be large: a triangle's own height is never more than the thing is thick
  for(let i=o.lv[3];i<ix.length;i+=3){const a=[0,1,2].map(k=>{const v=ix[i+k]*4;return[p[v]*o.sc,p[v+1]*o.sc,p[v+2]*o.sc]}),u=a[1].map((q,k)=>q-a[0][k]),w=a[2].map((q,k)=>q-a[0][k]),e=a[2].map((q,k)=>q-a[1][k]),c=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]),L=Math.max(Math.hypot(...u),Math.hypot(...w),Math.hypot(...e));assert(c/(L+1e-9)<.4,`${road}: something ${(c/L).toFixed(2)} m thick counts as thin`)}
  for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++){const q=p[i+k]*o.sc+o.o[k];assert(q>=o.bx[k]-.02&&q<=o.bx[k+3]+.02,'the box does not hold everything')}
 }
 console.log(road,pk.h.m.length,'pieces;',Math.round(cut/all*100)+'% of the triangles belong to things thinner than 16 cm')
}
// the driver seen from behind: far fewer triangles, all of them over points that exist
const {lighter,FROM_BEHIND}=await import('../js/lighter.js'),T=await import('../lib/three.module.min.js')
const ball=new T.SphereGeometry(1,160,120),small=lighter(ball,FROM_BEHIND[1])
assert(small.index.count<ball.index.count*.15&&small.index.count>600);assert.equal(small.attributes.position,ball.attributes.position);assert.equal(lighter(ball,FROM_BEHIND[1]),small)
for(const i of small.index.array)assert(i<ball.attributes.position.count)
console.log('steady picture: ok')
