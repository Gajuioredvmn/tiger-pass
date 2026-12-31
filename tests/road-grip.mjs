// Take a moving car through the same left bend, from the touchscreen
// to the final cockpit pose. No override of rack, tyre or slip angle.
import assert from 'node:assert/strict'
import {trackFromPack} from '../js/track.js'
import {Line} from '../js/ai.js'
import {TRACKS} from '../js/tracks.js'
import {CARS} from '../js/cars.js'
import {decodeGrips} from '../js/cabin.js'
import {steeringAngle} from '../js/steering.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Vector3} from '../lib/three.module.min.js'
import {readFile} from 'node:fs/promises'
import {bends,suhuaFrames} from './suhua-grip.js'
import {gunzipSync} from 'node:zlib'
import {decodeHands} from '../js/hand-mesh.js'
const read=f=>readFile(new URL('../data/'+f,import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cabin.png')).toString('base64')))
const actual=gunzipSync(await read('driver-hands.bin'))
decodeHands(actual.buffer.slice(actual.byteOffset,actual.byteOffset+actual.length))
const grips=await read('grips77.bin')
decodeGrips(grips.buffer.slice(grips.byteOffset,grips.byteOffset+grips.length))

const kit=TRACKS.suhua
const sr=f=>readFile(new URL('../'+kit.dir+f,import.meta.url))
const t=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await sr('world.png')).toString('base64'))))
t.dress(kit,false)
const line=new Line(t,JSON.parse(await sr('line.json')))
globalThis.innerWidth=960
let runs=0
const shift=process.argv.includes('--shift')
const rates=process.argv.includes('--sweep')?[20,30,40,60,80,120]:[60]
for(const hz of rates){
 for(const id of Object.keys(CARS)){
  const pk=parsePack(await fetchBuf('data:image/png;base64,'+(await read('cab/'+id+'.png')).toString('base64')))
  for(const {rain,doubles,gain} of bends(id)){
   const name=id+(rain?' wet':' dry')+' '+gain+' at '+hz+' Hz'
   let c,automatic
   let contact=false,lowered=false,atCrown=0
   let support=null,lever=false,marks=null,crossed=false,under=false,planted=0
   let most=0,slip=0,glide=0,grabs=0,when=0,jump=0,angle=0,low=0,high=0,left=0,through=0
   const frames=suhuaFrames({t,line,pack,pk,id,rain,gain,hz,shift})
   for(const pose of frames){
    const {cab,i,dt,prev,prevAngle,smoke,options,p}=pose
    c=pose.c
    automatic=pose.automatic
    low=Math.min(low,pose.low)
    high=Math.max(high,pose.high)
    slip=Math.max(slip,Math.abs(low),Math.abs(high))
    assert.ok(Math.abs(options.steer-cab.st)<1e-6,'second rack delay')
    // A marker is measured from the actual hand shader inputs, in the
    // rotating rim's frame. At least one grip is fixed on the leather
    // through the pull and the handover. The exception is a free slide.
    const grip=cab.passHold
    // Measure the driver's posted Suhua bend during the real
    // crossover, including the moment the lower palm starts to roll.
    const top=grip?.left
    if(top?.over&&!top.lift&&top.phi>1.5&&top.phi<2.25&&cab.st< -2.66){
     const j=cab.p.slL.material.uniforms.pickupArm.value.elements
     const w=new Vector3().fromArray(j),e=new Vector3().fromArray(j,3),s=new Vector3().fromArray(j,6)
     const fore=e.clone().sub(w)
     const angle=fore.angleTo(e.clone().sub(s))*180/Math.PI
     const wrist=fore.angleTo(new Vector3().fromArray(cab.p.handL.matrix.elements,8))*180/Math.PI
     assert.ok(angle>88&&angle<121,name+' elbow '+angle+' at '+i)
     assert.ok(wrist<16,name+' wrist '+wrist+' at '+i)
     atCrown++
    }
    const now=[cab.p.handL,cab.p.handR].map((mesh,j)=>{
     const u=mesh.material.uniforms
     const {x,y,z}=u.wheelAt.value
     const h=grip?.hands[j]
     return {x,y,z,mark:Math.atan2(y,x)+cab.st,raised:u.releaseGrip.value>.00001||j===1&&cab.reach>0,roll:h?.feed>0}
    })
    if(automatic){
     if(cab.reach>.95)lever=true
     if(cab.press>.97)contact=true
     if(c.response.vent>.05)lowered=true
     if(!lever)assert.equal(cab.press,0,name+' reached for switch before shift')
     if(cab.reach>.07){
      assert.ok(cab.press<.01,name+' overlaps lever and switch')
      assert.ok(!now[0].raised,name+' left hand not gripping through shift')
     }
     if(cab.press>.1)assert.ok(!now[1].raised,name+' missing support through tap')
    }
    if((shift||automatic&&!lever)&&i>=127){
     // When the gear lever needs the right hand, compare the
     // supporting wrist to the last frame, even across a switch
     // from mountain to ordinary hold. The rim is stationary.
     lever||=cab.reach>.95
     if(support){
      const palm=now[0],travel=Math.hypot(palm.x-support.x,palm.y-support.y,palm.z-support.z)
      assert.ok(travel<.73*dt+.001,name+' steering hand jumped '+travel+' at '+i)
     }
     support=now[0]
    }
    if(grip){
     // Both hands change order. The incoming hand often lands at
     // 11 o'clock above the old grip at 9, short of the vertical.
     // Measure both palm centres instead of demanding a 12 o'clock reach.
     crossed||=grip.over<0&&grip.stage>0&&now[0].x>now[1].x+.042&&
      now[0].y>now[1].y+.032&&!now[0].raised&&!now[1].raised
     under||=crossed&&grip.stage>1&&grip.right.lift>.6
     if(marks){
      const errors=now.map((a,k)=>Math.abs(Math.sin((a.mark-marks[k].mark)/2))*2)
      if(!cab.column.pose.loose){
       assert.ok(Math.min(...errors)<1e-6,name+' both slipped at '+i+': '+errors)
       if(Math.abs(prevAngle-cab.st)>.02)planted++
      }
      now.forEach((a,k)=>{
       if(!a.roll&&!a.raised&&!marks[k].raised)
        assert.ok(errors[k]<1e-6,name+' closed hand drift '+k+' at '+i)
      })
     }
    }
    marks=grip?now:null
    if(smoke){
     assert.ok(cab.props.stick.visible)
     const lip=new Vector3(-.024,0,0).applyMatrix4(cab.props.stick.matrix)
     assert.ok(lip.distanceTo(cab.mouth.at)<.0001,name+' cigarette left the mouth at '+i)
    }

    if(cab.grab>.28&&prev<=.28)grabs++
    if(cab.st<-.1)left=Math.min(left,p.right)
    if(cab.st>.1)through=Math.max(through,cab.st)
    if(cab.grab>most){when=i;most=cab.grab}
    glide=Math.max(glide,cab.glide)
    if(i)jump=Math.max(jump,Math.abs(cab.st-prevAngle)/dt)
    angle=Math.max(angle,Math.abs(cab.st))
   }
   // Road shocks are carried by wrists and shoulders. A fixed rack
   // must keep its actual angle on both sides of a camera cut.
   assert.ok(c.s>3582&&jump<19.25&&Math.abs(steeringAngle(c))<.01,name+' did not settle')
   assert.ok(slip>.18&&glide>.87&&most>.8&&angle>2.70&&through>.26&&left<-.045,name+' missed the slide')
   assert.ok(when>61&&when<100,name+' unexpected catch')
   const rebound=doubles&&gain===.65
   if(rebound)assert.ok(low<-.16&&high>.16,name+' two distinct breakaways')
   assert.equal(grabs,rebound?2:1,name+' catch count')
   assert.ok(crossed&&under&&planted>hz*.15,name+' missed handover '+[crossed,under,planted])
   if(id==='okami'&&!rain)assert.ok(atCrown>0,name+' missed the top of the wheel')
   if(shift)assert.ok(lever,name+' missed gear lever')
   if(automatic)assert.ok(lever&&contact&&lowered&&c.gear===3,name+' incomplete shift and switch')
   runs++
  }
 }
}
console.log(runs+' dry and wet Suhua runs with continuous touch, car physics, loaded hands and driver pose'+(shift?' into a gear change':''))
