// Exercise the smoker from the same lens as a player on a wide phone.
// --sweep also checks low refresh rates, full lock, relighting and parking.
// --mobile varies frame spacing during low-speed turns in the city.
import {cruisePull,linkedPull} from './steering-clearance.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {decodeHands} from '../js/hand-mesh.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {buildSpec} from '../js/cars.js'
import {DT,MODES} from '../js/race.js'
import {seatMotion} from '../js/posture.js'
import {rack,reach,steeringAngle} from '../js/steering.js'
import {Vector3,Vector2,Matrix4,PerspectiveCamera} from '../lib/three.module.min.js'
import {Game,roadHands} from '../js/game.js'
import {emptyGrip} from '../js/smoke.js'
import {driversStep} from '../js/driver-response.js'
import {TRACKS} from '../js/tracks.js'
import {streetView} from './foot-scene.js'
import {locateCabin} from '../js/view.js'
import {Cams,cabinLens} from '../js/cam.js'
import {bend,seen} from '../js/eyelens.js'

const data=name=>readFileSync(new URL('../data/'+name,import.meta.url))
const buf=z=>z.buffer.slice(z.byteOffset,z.byteOffset+z.length)
const read=async name=>parsePack(await fetchBuf('data:image/png;base64,'+data(name+'.png').toString('base64')))
decodeHands(buf(gunzipSync(data('driver-hands.bin'))))
decodeGrips(buf(data('grips77.bin')))
const cab=new Cabin({},await read('cabin'),{})
const eye=new PerspectiveCamera(48,2.22,.12,9000)
const step=x=>{const u=Math.min(1,Math.max(0,x));return u*u*(3-2*u)}
const id='okami',pk=await read('cab/'+id)
cab.dress({pk,h:pk.h,id,face:{id}})
const {cv}=await streetView(id)
const V=(...a)=>new Vector3(...a)
const M=locateCabin(new Matrix4(),cv,cab.h,V(1,0,0),V(0,1,0),V(0,0,1))
cab.U.uCab.value.copy(M)
const carBase={w:Array.from({length:4},()=>({sf:{rough:0}})),s:0,d:0,x:0,y:0,z:0,psi:0,
  pit:0,rol:0,vx:0,vz:0,brk:0,ax:0,ay:0,rw:0,r:0,beta:0,steerA:0}
const rounds=[
 ['linkedL','suhua',3301,13,null,-1],['linkedR','suhua',3301,13,null,1],
 ['city','kh',403,14],['pass','suhua',3511,16],
 ['park','kh',680,0],['go','kh',450,13],['bend','suhua',3750,14],
 ['idle','kh',680,0],['parking','kh',403,4],['race','suhua',3511,22]
]
const sweep=process.argv.includes('--sweep')
const mobile=process.argv.includes('--mobile')
// Display intervals in 120 Hz units. A short stall followed by a
// single refresh can fall right on the catch when leaving the sill.
// Walk every offset of the display cadence, without dropping physics.
const intervals=[1,1,1,1,1,2,1,1,1,1,3,1,1,1,1,1,5,1,1,1,1,1,1]
const maneuvers={
 counter:t=>step((t-.2)/.1)-2*step((t-.85)/.12)+step((t-1.45)/.14),
 ease:t=>step((t-.2)/.12)-step((t-1.32)/.17),
 brief:t=>.95*step((t-.14)/.27)*(1-step((t-.45)/.15))
}
// Whole-lock and interrupted turns with the filter at the lips.
// Keep sign, input and actual wheel angle separate so an easier
// animation cannot hide a different steering response.
for(const m of Object.keys(maneuvers))for(const sign of [1,-1]){
 rounds.push([m+(sign>0?'R':'L'),'suhua',3511,13,m,sign])
}
const peaks={},count={},rad=180/Math.PI
function record(key,value,tag){
 assert(Number.isFinite(value),key+' '+tag)
 if(!peaks[key]||value>peaks[key][0])peaks[key]=[value,tag]
}
let samples=0
// Vary where each render samples the hand-off. At 80 Hz the right hand
// can finish closing just as the support palm clears the low rim.
const cadences=mobile?intervals.keys():sweep?[20,24,30,40,45,60,80,90,120]:[60]
for(const hz of cadences){
 const seenPose=new Set()
 for(const [name,track,s,spd,m,sign] of rounds){
  if(mobile&&name!=='parking')continue
  const linked=name.startsWith('linked')
  if(!mobile&&!sweep&&!m&&!linked&&!['go','bend','park'].includes(name))continue
  const car={tr:{kit:TRACKS[track]},s,spd,fwd:spd,sp:buildSpec(id,{}),asst:MODES.normal.asst,steerA:0,wheelA:0,wheelV:0,beta:0,kd:0,aS:16,ax:0,ay:0,gear:2,rpm:3000,brk:0,thr:.38,r:0,calm:track==='kh'?1:0,resetId:4}
  Object.assign(car,carBase,{s,vx:spd})
  const view=new Cams({at:()=>0,th_:()=>0,kit:TRACKS[track]})
  view.mode='cockpit';view.reset()
  if(linked||['go','park','bend','idle'].includes(name))emptyGrip(car)
  const g={race:{time:0},state:'race',v:{cabin:cab,cam:eye},cam:{mode:'cockpit'},lev:[{}],ro:{},S:{tod:'day'},handDt:mobile?1/120:1/hz,emit(){}}
  let tick=0
  const last=[]
  const secs=mobile?24:linked?33:m?2:name==='park'||name==='go'||name==='idle'?42:26
  for(let i=0,units=0;mobile?units<120*secs:i<hz*secs;i++){
   const span=mobile?intervals[(i+hz)%intervals.length]:0
   units+=span
   const dt=mobile?span/120:1/hz
   const t=mobile?units/120:i/hz,now=14+t
   g.handDt=dt
   const moving=t>(name==='park'?5.4:0)&&name!=='idle'
   let st=0
   if(linked){
     // Turn through the catch and then reverse again, at several points
     // during lighting and drawing. The supporting elbow must never rise
     // across the steering column as the lower palm rolls back under.
     st=sign*linkedPull(t)
     car.ax=Math.sin(t*1.72)
     car.beta=st*.04
   }else if(moving){
     if(name==='park')car.spd=car.fwd=Math.min(16,7*(t-5.4))
     const phase=name==='go'?t-6.7:name==='bend'?t-2.25:t-2.2
     if(name!=='park')st=cruisePull(phase)
   }
   if(m)st=sign*maneuvers[m](t)
   car.thr=linked?.24:moving?.31:0
   car.brk=moving?0:1
   car.ay=m?0:st*Math.min(car.spd*.75,linked?9.6:9.1)
   car.r=car.ay/Math.max(car.spd,5)
   if(!(car.spd>0))car.thr=0
   // A variable sample at t follows exactly t / DT ticks. The fixed
   // rate fixtures keep their original sample at t=0.
   const tickCount=mobile?units*2:Math.round((t+(m?dt:0))*240)+(m?0:1)
   while(tick<tickCount){
     car.steerA=st*reach(car)
     rack(car,DT,st,true)
     if(!m){
      roadHands(car,14+tick*DT,DT)
      driversStep([car],[],14+tick*DT,DT,false)
     }
     tick++
   }
   g.race.time=now
   const L=Game.prototype.shiftLever.call(g,0,car,dt)
   const posture=seatMotion(car,m?t:now,dt,L.h)
   car.vx=car.spd
   view.drive(car,cv,dt,{lean:cab.lean})
   const lens=bend({},cabinLens(view.fov,eye.aspect))
   eye.fov=lens.fov;eye.updateProjectionMatrix()
   eye.position.copy(view.p);eye.lookAt(view.q.x,view.q.y,view.q.z)
   if(view.roll)eye.rotateZ(view.roll)
   eye.updateMatrixWorld()
   const toWorld=v=>v.clone().applyMatrix4(M)
   const project=(v)=>{const x=toWorld(v).project(eye),s=seen(lens,x.x,x.y,{})
     return new Vector2((s.x+1)*474,(1-s.y)*214)}

   const o=m?{car,habit:id,eye,posture,driveTime:t,steer:steeringAngle(car),
     road:2.28,gesture:2.28,ax:0,ay:0,a:0,b:0,reach:0}:Game.prototype.cabI.call(g,car,0)
   cab.pose({...o,dt,roam:true,resetHands:!i})
   if(m||mobile)assert.equal(cab.st,steeringAngle(car))
   if(mobile&&cab.lean>.8)seenPose.add('sill')
   if(car.activity)seenPose.add(car.activity)
   if(car.relight?.time)seenPose.add(car.relight.rolling?'road light':'parked light')
   if(car.flick)seenPose.add('ash')
   if(car.roadGesture)seenPose.add('draw')
   if(cab.passHold?.moving?.fromGrip)seenPose.add('unwind')
   for(const [k,side] of ['L','R'].entries()){
    const hand=cab.p['hand'+side],u=hand.material.uniforms
    const j=cab.p['sl'+side].material.uniforms.pickupArm.value.elements
    const w=V().fromArray(j),e=V().fromArray(j,3),p=V().fromArray(j,6)
    const axis=V().setFromMatrixColumn(hand.matrix,2),tag=[hz,name,i,side].join('/')
    const forearm=e.clone().sub(w)
    assert(Math.abs(forearm.length()-.28)<1e-5&&Math.abs(e.distanceTo(p)-.32)<1e-5,tag+' arm length')
    const prev=last[k]
    last[k]=u.hiddenHand.value?null:{w,e,axis}
    if(u.hiddenHand.value)continue
    const W=project(w)
    if(W.x<0||W.x>948||W.y<0||W.y>428)continue
    const flex=forearm.angleTo(axis)*rad
    record('wrist',flex,tag)
    if(u.wheelAt.value.w<.005&&u.releaseGrip.value<.05)record('closed',flex,tag)
    // Over the sill the door hides the hand.
    if(side==='L'&&cab.lean>.74)continue
    // Check the silhouette in addition to 3D joint rotation: a raised
    // elbow in the line of sight can turn a small deviation into a hook.
    const line=project(e.clone().lerp(w,.68)).sub(W)
    const palm=W.clone().sub(project(V().setFromMatrixPosition(hand.matrix)))
    const back=W.clone().sub(project(w.clone().addScaledVector(axis,-.075)))
    // A hand seen end-on, shorter on the glass than it is broad, has no such outline.
    if(Math.min(line.length(),back.length())>18)record('projected',line.angleTo(back)*rad,tag)
    if(Math.min(line.length(),palm.length())>18)record('outline',line.angleTo(palm)*rad,tag)
    if(prev){
     record('reach',prev.w.distanceTo(w)/dt,tag)
     record('elbow',prev.e.distanceTo(e)/dt,tag)
     record('spin',prev.axis.angleTo(axis)*rad/dt,tag)
    }
    samples++
   }
  }
 }
 count[hz]=[...seenPose]
 if(mobile){
  for(const kind of ['sill','draw'])assert(seenPose.has(kind),hz+' missed '+kind)
  continue
 }
 for(const kind of ['road light','parked light','offer','retrieve','unwind','draw'])assert(seenPose.has(kind),hz+' missed '+kind)
}
console.log(samples,'visible wrist samples at',Object.keys(count).join('/'),mobile?'cadence offsets':'Hz',peaks)
for(const [key,limit] of Object.entries({wrist:40,closed:24,projected:33,outline:66,reach:5.6,elbow:7.1,spin:1420})){
 const [value,at]=peaks[key]
 assert(value<=limit,key+' '+value+' at '+at)
}
