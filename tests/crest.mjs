// Run the six bodies over the Kaohsiung crests, not a synthetic ramp.
// Test the mesh, rendered axles and body rotation as well as the centre of
// mass. --sweep adds lowered cars, wide wheels and a held accelerator.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Group,Vector3} from '../lib/three.module.min.js'
import {Car} from '../js/sim.js'
import {buildSpec} from '../js/cars.js'
import {GEO,placeHub} from '../js/carview.js'
import {poseOf} from '../js/view.js'
import {Race,DT,MODES} from '../js/race.js'
import {Line} from '../js/ai.js'
import {Ground,lie,hand} from '../js/open.js'
import {TRACKS} from '../js/tracks.js'
import {trackFromPack} from '../js/track.js'
import {packed,ids} from './foot-scene.js'

const k=TRACKS.kh,base=trackFromPack(await packed(k.dir+'world.png'))
base.dress(k,false)
const land=new Ground(await packed(k.dir+'ground.png'))
lie(base,land)
base.line=new Line(base,JSON.parse(await readFile(new URL('../'+k.dir+'line.json',import.meta.url))))
const reverse=base.flip()
lie(reverse,land)
reverse.line=new Line(reverse,{h:1,d:Array.from(base.turn(base.line.d,-1))})
const sweep=process.argv.includes('--sweep'),dense=process.argv.includes('--dense')
const shift=process.argv.includes('--shift')
const plan=[['hill',base],['reverse',reverse]]
if(sweep)plan.push(['low',base,true],['low reverse',reverse,true],['full',base,false,true])

// Bins hold the lowest point in a 25 cm patch of the actual car body.
async function sole(id){
 const pk=await packed('data/cars/'+id+'.png'),bins=new Map()
 for(const mesh of pk.h.cars[id].body){
  const data=pk.get(mesh.p)
  for(let j=0;j<data.length;j+=4){
   const x=data[j]*mesh.sc,y=data[j+1]*mesh.sc,z=data[j+2]*mesh.sc
   if(y>.33)continue
   const key=Math.floor(x*4)*40+Math.floor(z*4)
   if(!bins.has(key)||bins.get(key).y>y)bins.set(key,new Vector3(x,y,z))
  }
 }
 return Array.from(bins.values())
}

const body=new Group(),v=new Vector3(),o={},pt={}
let aprons=0,runs=0,ticks=0,samples=0,worst=0,skin=Infinity,tyre=Infinity,tilt=0,side=0
function run(id,pts,[label,t,tuned,pedal]){
 const geo=GEO[id],rev=t===reverse
 const race=new Race(t,t.line,{car:id,rival:id==='kitsune'?'tsubame':'kitsune',
  rain:false,level:1,mode:'normal',seed:3,tune:tuned?{susp:2,weight:2,kit:2}:undefined})
 race.solo=true;race.phase='race'
 const car=race.p
 car.tr=hand(t,car)
 const end=rev?t.mir(1500):pedal?2566:2525
 let cosine,sine,X,Z
 const ground=(x,z)=>{
  const wx=X+x*cosine-z*sine,wz=Z+x*sine+z*cosine
  t.locate(wx,wz,car.s,o)
  const y=t.pos(o.s,o.d,0,pt).y
  if(t.deck[o.s|0]||car.low)return y
  const edge=Math.abs(o.d)-t.at(o.d<0?t.hl:t.hr,o.s)
  if(edge<=0||!t.free(o.s,o.d>0))return y
  const u=Math.min(1,edge/.9)
  if(edge>=.9)aprons++
  return y+(land.y(wx,wz)-y)*u*u*(3-2*u)
 }
 for(const speed of sweep?[160,200,228,265]:[160,200,228]){
  const target=speed/4.32,tag=label+' '+id+' '+speed
  race.r.reset(26,-2,0);race.time=14
  car.reset(rev?t.mir(2525):1500,1.7,target)
  assert.equal(car.flight,0,tag+' previous jump')
  let max=0,leaps=0,last=0
  for(let i=0;i<39/DT&&car.s<end;i++){
   const s=car.s,d=Math.min(1.8,t.hr[s|0]*.58),j=Math.max(8,car.spd*.36)
   const p=t.pos(s+j,d)
   const a=Math.atan2(p.z-car.z,p.x-car.x)-Math.atan2(car.vz,car.vx)
   const h=Math.atan2(Math.sin(a),Math.cos(a))
   const st=Math.min(1,Math.max(-1,Math.sign(h)*Math.pow(Math.abs(h)*12,.83)))
   race.step(DT,{st,thr:pedal?1:car.spd<target?.66:.04,
    brk:pedal?0:car.spd>target+2?.4:0,hb:0,cl:0,steeringHeld:true})
   ticks++
   for(const e of race.ev)if(e.t==='leap'&&!e.w){
    // An unloaded suspension or a single tyre meeting a seam cannot
    // score a jump. Landing is the end of one continuous flight.
    assert(e.air>.30&&Math.abs(e.air-last)<1e-5&&car.flightPeak>.08,tag+' spurious jump')
    assert(e.air<1.6&&e.len<80,tag+' excessive flight '+[e.air,e.len])
    leaps++
   }
   last=car.flight
   race.ev.length=0
   X=car.x;Z=car.z;cosine=Math.cos(car.psi);sine=Math.sin(car.psi)
   let y=car.y-car.zcg,gap=y-ground(0,0)
   const grade=Math.atan((ground(1.28,0)-ground(-1.28,0))/2.56)
   const bank=Math.atan((ground(0,.77)-ground(0,-.77))/1.54)
   const a1=Math.abs(car.pit-grade),a2=Math.abs(car.rol-bank)
   if(!(gap>-.045&&a1<.148&&a2<.15&&Math.abs(car.rol)<.25&&Math.abs(car.pit)<.285&&
        Math.abs(car.pv)<1.18&&Math.abs(car.rv)<1.58))
    assert.fail(tag+' rotation/sink '+[s,gap,a1,a2,car.pv,car.rv])
   max=Math.max(max,gap);tilt=Math.max(tilt,a1);side=Math.max(side,a2)
   if(!dense&&i%4)continue
   // Also evaluate fractional rendering on a display that is out
   // of phase with the physics clock. Measure beneath that visible
   // transform, not the transform left over at the last tyre step.
   const pose=poseOf(car,shift?DT*.9999:0)
   if(shift){
    X=pose.x;Z=pose.z;cosine=Math.cos(pose.psi);sine=Math.sin(pose.psi)
    y=pose.y-pose.hcg
   }
   samples++
   body.position.y=pose.drop
   body.rotation.set(-pose.rol,0,pose.pit,'YZX')
   for(let j=0;j<4;j++){
    placeHub(v,body,geo,j,pose.w[j].y,tuned?.044:0)
    const clear=y+v.y-geo.R-ground(v.x,v.z)
    // A forecourt can continue past the painted edge. A closed
    // shoulder on the opposite side can instead have a gutter.
    const edge=Math.abs(o.d)-t.at(o.d<0?t.hl:t.hr,o.s)
    if(edge>0&&(car.w[j].sf.gut||!t.free(o.s,o.d>0)&&car.offR))continue
    tyre=Math.min(tyre,clear)
    if(!(clear>-.00001))assert.fail(tag+' tyre '+[s,j,clear,o.d,car.offR])
   }
   if(pedal&&s>=2525&&car.spd<4)break
   if(gap>.35)continue
   for(const p of pts){
    v.copy(p).applyQuaternion(body.quaternion).add(body.position)
    const clear=y+v.y-ground(v.x,v.z)
    skin=Math.min(skin,clear)
    if(!(clear>0))assert.fail(tag+' chassis '+[s,clear,v.x,v.z])
   }
  }
  assert(car.s>=end||pedal&&car.s>=2525&&car.spd<4,tag+' stuck at '+car.s)
  const cap=pedal?1.2:speed>=265?.95:speed>=228?.84:.72
  assert(max<cap,tag+' height over the road '+max)
  if(label==='hill'&&id==='tsubame'&&speed===200){
   assert(max<.52&&leaps<3,'first Kaohsiung run '+[max,leaps])
  }
  runs++;worst=Math.max(worst,max)
 }
}

// When a car sideswipes the left wall while still climbing, its
// horizontal speed drops well before the summit. The vertical component
// along that same hill must not carry it up after this deceleration.
function scrape(t){
 const car=new Car(buildSpec('tsubame'),t)
 car.asst={...MODES.normal.asst}
 car.tr=hand(t,car)
 car.reset(2000,-2.6,229/4.32)
 const input={st:-1,thr:1,brk:0,hb:0,steeringHeld:true}
 let hit=false,rise=0,peak=0,longest=0
 for(let i=0;i<4/DT;i++){
  car.step(DT,input)
  if(car.scr||car.wallT>0)hit=true
  const pose=poseOf(car,shift?DT*.9999:0)
  const {s,d}=t.locate(pose.x,pose.z,pose.s,o)
  const gap=pose.y-pose.hcg-t.pos(s,d,0,pt).y
  if(hit)rise=Math.max(rise,gap)
  peak=Math.max(peak,Math.abs(pose.rol))
  longest=Math.max(longest,car.flight)
  assert(gap>-.045,'left shoulder sink '+gap)
 }
 assert(hit&&car.s>2120,'did not reach the crest against the wall')
 assert(rise<.26&&peak<.16&&longest<.42,'left shoulder launch '+[rise,peak,longest])
 assert(!car.ev.some(e=>e.t==='leap'),'glancing impact scored a jump')
 console.log('Uphill wall contact: peak rise '+rise.toFixed(3)+' m, roll '+(peak*180/Math.PI).toFixed(1)+' degrees')
}
scrape(base)

for(const id of ids){
 const pts=await sole(id)
 assert(pts.length>60,id+' undersurface')
 for(const q of plan)run(id,pts,q)
}
if(sweep)assert(aprons>0,'no sampling on the shoulder')
console.log(aprons,'points beyond the painted shoulder')
console.log('Chai Shan:',runs,'runs,',ticks,'physics steps,',samples,'body samples, peak heave',
 worst.toFixed(3),'m, tyre/body clearances',(Math.abs(tyre)<.000005?0:tyre).toFixed(4),skin.toFixed(4),
 'm, pitch/roll vs road',...[tilt,side].map(x=>(x*180/Math.PI).toFixed(1)))
