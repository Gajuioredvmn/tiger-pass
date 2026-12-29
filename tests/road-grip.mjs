// Take a moving car through the same left bend, from the touchscreen
// to the final cockpit pose. No override of rack, tyre or slip angle.
import assert from 'node:assert/strict'
import {Input} from '../js/input.js'
import {trackFromPack} from '../js/track.js'
import {Line} from '../js/ai.js'
import {TRACKS} from '../js/tracks.js'
import {CARS} from '../js/cars.js'
import {Race,DT} from '../js/race.js'
import {Cabin,decodeGrips} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'
import {steeringAngle} from '../js/steering.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {PerspectiveCamera,Vector3} from '../lib/three.module.min.js'
import {readFile} from 'node:fs/promises'
const read=f=>readFile(new URL('../data/'+f,import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cabin.png')).toString('base64')))
const grips=await read('grips77.bin')
decodeGrips(grips.buffer.slice(grips.byteOffset,grips.byteOffset+grips.length))

const kit=TRACKS.suhua
const sr=f=>readFile(new URL('../'+kit.dir+f,import.meta.url))
const t=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await sr('world.png')).toString('base64'))))
t.dress(kit,false)
const line=new Line(t,JSON.parse(await sr('line.json')))
globalThis.innerWidth=960
const dt=1/60
let runs=0
for(const id of Object.keys(CARS)){
 const pk=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cab/'+id+'.png')).toString('base64')))
 for(const rain of [false,true]){
  // Enter the bend at 27 m/s. Time the release for each chassis.
  // 65% countersteer on the wet front-drive car produces a second
  // breakaway. Check both the clean catch and a genuine correction.
  const doubles=id==='shihu'&&rain
  for(const gain of id==='shihu'?(doubles?[.52,.65]:[.52]):[.65]){
   const advance=id==='kitsune'?15:id==='rusa'||id==='mikado'?9:0
   const R=new Race(t,line,{car:id,rival:id==='tsubame'?'okami':'tsubame',rain,mode:'normal',level:0,auto:true})
   R.solo=true;R.phase='race';R.time=14
   const c=R.p
   c.reset(3511,1.35,27)
   const area=Object.assign(new EventTarget(),{getBoundingClientRect:()=>({left:0,width:420,top:0,height:320}),classList:{toggle(){}}})
   const input=Object.assign(Object.create(Input.prototype),{touch:{st:0,thr:0,brk:0,hb:0},o:{steer:'slide',sens:1},steerR:60,k:{},ks:0,bs:0,noPad:true,kind:'touch',tilt:{on:false,z:0}})
   input.bindSteer(area)
   function send(type,x){area.dispatchEvent(Object.assign(new Event(type),{pointerType:'touch',pointerId:1,clientX:x,clientY:205}))}
   send('pointerdown',180)
   const cab=new Cabin({},pack,{}),eye=new PerspectiveCamera(48,2.22,.12,9000)
   cab.dress({pk,h:pk.h,id,face:{id}})
   const name=id+(rain?' wet':' dry')+' '+gain
   let most=0,slip=0,glide=0,grabs=0,when=0,jump=0,angle=0,low=0,high=0,left=0,through=0
   for(let i=0;i<160;i++){
    const n=i+advance
    const x=i<12?0:i<17?(i-12)/5:n<62?1:n<68?1-(n-62)*.31:n<76?-gain:n<84?-gain*(1-(n-76)/8):0
    send('pointermove',180-60*x)
    input.touch.thr=i<20?.61:n>72?.54:.14
    input.touch.hb=+(i>=19&&i<48)
    const I=input.poll(dt,c.spd)
    for(let j=0;j<4;j++){
     R.step(DT,I);R.ev.length=0
     assert.ok(!c.scr&&!c.wallT&&!c.rev,name+' hit or reversed')
     slip=Math.max(slip,Math.abs(c.beta));low=Math.min(low,c.beta);high=Math.max(high,c.beta)
    }
    const prev=cab.grab||0,prevAngle=cab.st||0
    const ts=R.time
    const p=seatMotion(c,ts,dt)
    eye.position.set(p.eyeRight,p.breath,-p.eyeForward);eye.rotation.set(-.12,0,p.roll*.2);eye.updateMatrixWorld()
    const smoke=id==='okami'
    const options={car:c,habit:id,eye,posture:p,dt,driveTime:ts,steer:steeringAngle(c),resetHands:!i,a:0,b:0,reach:0,ax:0,ay:0,roam:true,road:smoke?2.3:0,gesture:smoke?2.3:null}
    cab.pose(options)
    assert.ok(Math.abs(options.steer+(p.roadKick||0)-cab.st)<1e-6,'second rack delay')
    if(smoke){
     assert.ok(cab.props.stick.visible)
     const lip=new Vector3(-.024,0,0).applyMatrix4(cab.props.stick.matrix)
     assert.ok(lip.distanceTo(cab.mouth.at)<.0001,'cigarette left the mouth')
    }

    if(cab.grab>.28&&prev<=.28)grabs++
    if(cab.st<-.1)left=Math.min(left,p.right)
    if(cab.st>.1)through=Math.max(through,cab.st)
    if(cab.grab>most){when=i;most=cab.grab}
    glide=Math.max(glide,cab.glide)
    if(i)jump=Math.max(jump,Math.abs(cab.st-prevAngle)/dt)
    angle=Math.max(angle,Math.abs(cab.st))
   }
   // The column follows the rack plus the local road impulse. A wheel
   // hitting the shoulder can still kick even with the rack centred.
   assert.ok(c.s>3582&&jump<19.25&&Math.abs(steeringAngle(c))<.01,name+' did not settle')
   assert.ok(slip>.18&&glide>.87&&most>.8&&angle>2.70&&through>.26&&left<-.045,name+' missed the slide')
   assert.ok(when>61&&when<100,name+' unexpected catch')
   const rebound=doubles&&gain===.65
   if(rebound)assert.ok(low<-.16&&high>.16,name+' two distinct breakaways')
   assert.equal(grabs,rebound?2:1,name+' catch count')
   runs++
  }
 }
}
console.log(runs+' dry and wet Suhua runs with continuous touch, car physics, loaded hands and driver pose')
