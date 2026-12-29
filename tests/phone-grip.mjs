// The screen and hand must follow the wrist together. Check the actual
// indexed mesh and byte weights that are sent to the street shader.
import assert from 'node:assert/strict'
import {Vector3,Box3,Triangle} from '../lib/three.module.min.js'
import {packed} from './foot-scene.js'
import {streetHands} from '../js/street-hands.js'
import {armsOf} from '../js/party-pose.js'
import {actingStrip,beats} from '../js/street-scenes.js'

const {sin,cos,hypot,min,max}=Math
import {fitTown} from '../js/town-fit.js'
const pk=fitTown(await packed('data/crowd.png'))
const A=actingStrip()
const key=(i,n)=>((A.data[(A.width*(3*beats.photo.id+1)+i)*4+n]-128)/127)*(n===2?.64:1.25)
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const bend=([x,y,z],Y,Z,a)=>[x,Y+(y-Y)*cos(a)+(z-Z)*sin(a),Z+(z-Z)*cos(a)-(y-Y)*sin(a)]
const angle=.27
const behind=[0,1.216,.276]
const back=p=>bend(p,behind[1],behind[2],-angle).map((x,i)=>1000*(x-(i?behind[i]:.095)))
for(const name of ['tourist','auntie']){
 const a=pk.h.a.find(o=>o.n===name),b=armsOf(pk,a)
 const base=pk.get(a.l[0].p).length/4
 const l=streetHands(pk,a,b),{p,g,i,sc}=l
 const point=j=>[p[4*j]*sc,p[4*j+1]*sc,p[4*j+2]*sc]
 const mat=j=>p[4*j+3]
 const used=Array.from(new Set(i)).sort((a,b)=>a-b)
 const screen=used.filter(j=>j>=base&&[9,10].includes(mat(j)))
 assert.ok(screen.length>=24)
 const skin=used.filter(j=>j>=screen[0]&&mat(j)===0)
 const held=[...screen,...skin]
 const [sy,sz,ey,ez]=a.ja
 assert.ok(skin.length>240)
 let fit=Infinity,touch=0,face=Infinity,shirt=Infinity,angleMin=1
 for(const j of held){
  const k=4*j
  assert.deepEqual([g[k],g[k+1],g[k+2]],[4,31,31])
 }
 // Check the rounded case with its real edge radius, and test faces
 // against the two overlapping boxes inside its outline.
 const box=(u,v)=>new Box3(new Vector3(-u,-v,-5),new Vector3(u,v,5))
 const long=box(28,72),wide=box(36,64)
 function distance(pt){
  const [x,y,z]=back(pt)
  const u=Math.abs(x)-28,v=Math.abs(y)-64
  const flat=hypot(max(u,0),max(v,0))+min(0,max(u,v))-8
  return max(flat,Math.abs(z)-5)
 }
 for(let k=0;k<i.length;k+=3){
  const j=i[k]
  if(j<screen[0]||mat(j)!==0)continue
  const t=new Triangle(...[0,1,2].map(n=>new Vector3(...back(point(i[k+n])))))
  assert.ok(!long.intersectsTriangle(t)&&!wide.intersectsTriangle(t),name+' finger through phone')
  for(let n=0;n<3;n++){
   const u=point(i[k+n]),v=point(i[k+(n+1)%3])
   for(let m=0;m<5;m++){
    const d=distance(u.map((x,c)=>x+(v[c]-x)*m/5))
    fit=min(fit,d)
    if(d<2)touch++
   }
  }
 }
 assert.ok(fit>0&&fit<1&&touch>=70,name+' should curl around the case')
 // Sample the same strip, weights and wrist pivots as street-motion.
 // Use shoulder space, before the common torso tilt.
 for(let k=0;k<A.width;k++){
  const raise=key(k,2)/.55
  function posed(j){
   const [x,y,z]=point(j)
   const wrist=smooth(((y-ey)*.32+(z-ez)*.947-.13)/.087)
   const q=bend([x,y,z],1.137,.231,-.83*raise*wrist)
   const joint=bend(q,ey,ez,8.226*key(k,3)*g[4*j+2]/255)
   return bend(joint,sy,sz,6.36*raise*g[4*j+1]/255)
  }
  for(const j of held){
   const [x,y,z]=posed(j)
   face=min(face,hypot(x-a.head[0],y-a.head[1],z-a.head[2]))
   shirt=min(shirt,z)
  }
  for(let j=0;j<12;j++){
   const P=posed(screen[j]),Q=posed(screen[12+j])
   const size=hypot(...P.map((x,k)=>x-Q[k]))
   assert.ok(Math.abs(size-.010)<.0001,name+' bent phone')
   if(k>19&&k<30)angleMin=min(angleMin,Math.abs(P[2]-Q[2])/size)
  }
 }
 assert.ok(angleMin>.99,name+' lens not facing the other person')
 assert.ok(face>.255&&shirt>.17,name+' hand too close to face or coat')
 console.log(name,A.width,'keys, minimum finger clearance',fit.toFixed(2),'mm')
}
