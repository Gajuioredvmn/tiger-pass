// Production shell samples, not the bounding box of the mat.
import assert from 'node:assert/strict'
import {ids,packed} from './foot-scene.js'
import {cutMat,fitMat} from '../js/dash-mat.js'
import {Group,Mesh} from '../lib/three.module.min.js'

function triangles(P,I,sc,filter){
 const v=i=>Array.from(P.slice(4*i,4*i+3),x=>x*sc*1000)
 const result=[]
 for(let j=0;j<I.length;j+=3){
  const k=I[j]
  if(!filter(k))continue
  const [a,b,c]=[k,I[j+1],I[j+2]].map(v)
  const area=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
  if(Math.abs(area)<.00001)continue
  result.push({a,b,c,area})
 }
 return result
}
function height(mesh,x,z){
 let h=-Infinity
 for(const {a,b,c,area} of mesh){
  const s=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/area
  const t=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/area
  if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001)h=Math.max(h,a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]))
 }
 return h
}

const cab={p:{shell:new Mesh()},g:new Group()}
for(const id of ids){
 const tea=id==='okami'
 if(!tea&&id!=='shihu'){
  assert(!cutMat(id))
  continue
 }
 const pk=await packed('data/cab/'+id+'.png'),d=pk.h.parts.shell
 fitMat(cab,{id,h:pk.h})
 assert.equal(cab.g.children.length,1)
 const g=cab.p.dashMat.geometry,p=g.attributes.position.array,n=g.attributes.aN.array
 assert(g.index.count<7200)
 const base=triangles(pk.get(d.p),pk.get(d.i),d.sc,i=>i<(tea?2226:2700))
 const felt=triangles(p,g.index.array,d.sc,i=>n[4*i+3]!==17)
 const surface=triangles(p,g.index.array,d.sc,()=>true)
 let low=Infinity,high=-Infinity,area=0
 for(const {a,b,c,area:s} of felt){
  assert(s<0)
  area-=s*.5
  for(const [x,y,z] of [a,a.map((v,i)=>(v+b[i]+c[i])/3)]){
   const dy=y-height(base,x,z)
   if(dy<low)low=dy
   if(dy>high)high=dy
  }
 }
 assert(area>304000&&area<352000,id+' surface mm² '+area)
 assert(low>1&&high<9,id+' pile '+low+'..'+high)
 // Probe each grille from the centre out to the trim ring.
 const clear=(x,z)=>assert(!Number.isFinite(height(surface,x,z)),id+' blocked '+[x,z])
 for(const [x,z,r] of [[-435,tea?-840:-830,tea?57:53],[965,tea?-840:-830,tea?57:53],
  [pk.h.sty.fig[0]*1000,pk.h.sty.fig[2]*1000,19]]){
  for(let i=0;i<64;i++)for(const f of [0,.7,1])
   clear(x+r*f*Math.cos(i*Math.PI/32),z+r*f*Math.sin(i*Math.PI/32))
 }
 for(let x=-398;x<=919;x+=9)clear(x,-979)
 for(let x=-270;x<=(tea?510:477);x+=6)for(let z=-820;z<=-645;z+=9)clear(x,z)
 console.log(id,Math.round(area/100)+' cm²',low.toFixed(2)+'–'+high.toFixed(2)+' mm above original dash, all openings clear')
}
fitMat(cab,{id:'tsubame',h:{parts:{}}})
assert.equal(cab.g.children.length,0)
