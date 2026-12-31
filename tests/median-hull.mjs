// Scan the actual body outline against Kaohsiung's median, including
// between the contact points and while the car is still on the bridge.
import assert from 'node:assert/strict'
import {packed,ids} from './foot-scene.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {Ground,lie,hand} from '../js/open.js'
import {buildSpec,bodyBounds} from '../js/cars.js'
import {Car} from '../js/sim.js'
import {poseOf} from '../js/view.js'
import {DT,MODES} from '../js/race.js'

const sweep=process.argv.includes('--sweep')
const kit=TRACKS.kh,t=trackFromPack(await packed(kit.dir+'world.png'))
t.dress(kit,false)
const land=new Ground(await packed(kit.dir+'ground.png'))
lie(t,land)
const reverse=t.flip()
lie(reverse,land)
const sections=[
 [100,157,441.5],[495,549,710.5],[749.5,776,814.5],[845.5,945,1120],
 [1148,1168,1193.5],[1226,1248,1272],[3497,3506,3515],[3549.5,3600,3632],
 [3666.5,3690,3722.5],[3965.5,4017,4047],[4077,4186,4422]
]
// Centimetre-scale independent samples along both flanks and bumpers.
// No correspondence with the half-metre cells used by the solver.
function outline([f,r,w,m]){
 const poly=[]
 for(const sign of [-1,1]){
  for(let j=0;j<=24;j++)poly.push([-r+(r+f)*j/24,w*sign])
  for(let j=-10;j<10;j++)poly.push([sign>0?f:-r,w*j/10])
  for(let j=0;j<6;j++)poly.push([.25+j*.1,m*sign])
 }
 return poly
}
let render=0,shortened=0,clear=0,paint=Infinity
let scans=0,runs=0,hits=0,least=Infinity
for(const id of ids)for(const T of [t,reverse]){
 const spec=buildSpec(id),poly=outline(bodyBounds[id])
 const p=new Car(spec,T)
 p.asst={...MODES.normal.asst}
 p.tr=hand(T,p)
 function run(at,kph,d,angle){
  const end=angle===undefined,s=T===t?at:T.mir(at)
  p.reset(end?s-7:s,d,kph/4.32)
  assert(Math.abs(p.d-d)<.18)
  p.ev.length=0
  if(!end){
   p.psi-=angle*Math.PI/180
   p.vx=Math.cos(p.psi)*kph/4.32
   p.vz=Math.sin(p.psi)*kph/4.32
   p.fwd=p.spd=kph/4.32
  }
  const input={st:!end&&angle<10?-1:0,thr:end?.7:1,brk:0,hb:0,steeringHeld:true}
  let hit=false,steps=0
  for(let j=0;j<(end?380:440);j++){
   p.step(DT,input)
   if(end){
    if(p.s<s-5.64)continue
    if(p.s>s+13||Math.abs(p.d)>8||p.spd<.5)break
   }else{
    if(Math.abs(p.s-s)>55||p.d>9)break
    const centre=t.pos(T===t?p.s:T.mir(p.s),0)
    if(land.sd(centre.x,centre.z)>-.2)break
    assert(p.d>0,'crossed a solid median')
   }
   const c=Math.cos(p.psi),n=Math.sin(p.psi)
   for(const [x,z] of poly){
    const gap=land.sd(p.x+x*c-z*n,p.z+x*n+z*c)
    if(!(gap>0))assert.fail([id,T===t?'forward':'reverse',at,kph,d,angle,j,x,z,gap].join(' '))
    least=Math.min(least,gap)
   }
   // A mobile frame can land anywhere between two 240 Hz tyre steps.
   // Probe *before* the first impact as well as after each wall push.
   if(land.sd(p.x,p.z)<3&&(!j||j%4===1||!hit||p.scr)){
    const ex=DT*.99999
    const q=poseOf(p,ex)
    assert(q.ex>=0&&q.ex<=ex)
    if(q.ex<ex)shortened++
    else clear++
    assert.equal(q.x,p.x+p.vx*q.ex)
    assert.equal(q.z,p.z+p.vz*q.ex)
    assert.equal(q.psi,p.psi+p.r*q.ex)
    const a=Math.cos(q.psi),b=Math.sin(q.psi)
    for(const [x,z] of poly){
     const gap=land.sd(q.x+x*a-z*b,q.z+x*b+z*a)
     if(!(gap>0))assert.fail('render '+[id,at,kph,d,angle,j,x,z,gap].join(' '))
     paint=Math.min(paint,gap)
    }
    render++
   }
   if(p.scr)hit=true
   steps++
  }
  assert(steps>0)
  if(end&&Math.abs(d)<.75)assert(hit,'missed the median nose at '+at)
  scans+=steps;runs++;if(hit)hits++
 }
 for(const [lo,mid,hi] of sweep?sections:[sections[0],sections[4],sections[7]]){
  for(const kph of sweep?[30,110,225]:[30,225])
   for(const d of sweep?[-1.55,-.5,0,.42,1.19,1.75,2.26]:[-.5,.42])
    run(T===t?lo:hi,kph,d)
  for(const kph of sweep?[30,135,220]:[30])
   for(const angle of sweep?[0,17,73,90]:[90])
    run(mid,kph,angle<21?3.05:5.77,angle)
 }
}
assert(hits>runs*.85)
console.log(runs,'approaches,',hits,'contacts,',scans,'body scans, closest gap',least.toFixed(4),'m')
assert(shortened>0&&clear>shortened)
console.log(render,'frames,',shortened,'limited predictions, closest displayed gap',paint.toFixed(4),'m')
