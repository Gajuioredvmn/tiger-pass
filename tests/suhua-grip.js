// Take a moving car through the same left bend, from the touchscreen
// to the final cockpit pose. No override of rack, tyre or slip angle.
import {Game,roadHands} from '../js/game.js'
import {driversStep} from '../js/driver-response.js'
import {Input} from '../js/input.js'
import {Race,DT} from '../js/race.js'
import {Cabin} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'
import {steeringAngle} from '../js/steering.js'
import {PerspectiveCamera} from '../lib/three.module.min.js'

// Rates are integer divisors of the 240 Hz physics tick. The left
// turn, handbrake release and countersteer always use the same ticks.
export function* bends(id){
 for(const rain of [false,true]){
  // Enter the bend at 27 m/s. Time the release for each chassis.
  // 75% countersteer on the wet front-drive car produces a second
  // breakaway. Check both the clean catch and a genuine correction.
  const doubles=id==='shihu'&&rain
  for(const gain of id==='shihu'?(doubles?[.52,.75]:[.52]):[.65]){
   yield {rain,doubles,gain}
  }
 }
}

export function* suhuaFrames({t,line,pack,pk,id,rain,gain,hz,shift=false}){
 if(!(hz>0&&Number.isInteger(240/hz)))throw Error('invalid Suhua update rate '+hz)
 const interval=240/hz
 // The wet front-drive car is held a moment longer before the big catch.
 const advance=rain&&gain===.75?-5:id==='kitsune'?15:id==='rusa'||id==='mikado'?9:0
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
 // Also exercise the real switch and lever scheduler on an
 // accelerating exit. A separate run forces a sample-accurate
 // lever request to test arbitrary shifts on every chassis.
 const automatic=!shift&&id==='okami'&&!rain
 const world=automatic?{v:{cabin:cab},cam:{mode:'cockpit'},lev:[{}],state:'race',emit(){}}:null
 const ticks=automatic?880:640
 const name=id+(rain?' wet':' dry')+' '+gain+' at '+hz+' Hz'
 let low=0,high=0
 // Keep the thumb and handbrake events on a fixed time line. A
 // late release changes the trajectory, invalidating the comparison.
 let I
 for(let frame=0;frame<ticks/interval;frame++){
  const i=frame*60/hz,steps=Math.min(interval,ticks-frame*interval),dt=DT*steps
  for(let j=0;j<steps;j++){
   const tick=frame*interval+j
   if(tick%4===0){
    const k=tick/4,n=k+advance
    const x=k<12?0:k<17?(k-12)/5:n<62?1:n<68?1-(n-62)*.31:n<76?-gain:n<84?-gain*(1-(n-76)/8):0
    send('pointermove',180-60*x)
    input.touch.thr=k<20?.61:n>72?.54:.14
    input.touch.hb=+(k>=19&&k<48)
    I=input.poll(1/60,c.spd)
   }
   R.step(DT,I)
   if(automatic){
    roadHands(c,R.time,DT,!rain)
    driversStep([c],R.ev,R.time,DT,rain,R.autoGear)
    if(tick===0){
     c.roadGesture=1.96
     c.handRoutine.due=R.time+4
    }
   }
   R.ev.length=0
   if(c.scr||c.wallT||c.rev)throw Error(name+' hit or reversed '+tick)
   low=Math.min(low,c.beta);high=Math.max(high,c.beta)
  }
  const prev=cab.grab||0,prevAngle=cab.st||0
  const ts=R.time
  const p=seatMotion(c,ts,dt)
  eye.position.set(p.eyeRight,p.breath,-p.eyeForward);eye.rotation.set(-.12,0,p.roll*.2);eye.updateMatrixWorld()
  const smoke=id==='okami',drag=automatic?c.roadGesture:smoke?2.3:0
  const L=automatic?Game.prototype.shiftLever.call(world,0,c,dt):null
  const options={car:c,habit:id,eye,posture:p,dt,driveTime:ts,steer:steeringAngle(c),resetHands:!i,a:L?.a||0,b:L?.b||0,reach:automatic?L.h:shift&&i>=130&&i<148?1:0,ax:0,ay:0,roam:true,road:drag,gesture:drag||null}
  cab.pose(options)
  yield {cab,c,i,dt,prev,prevAngle,smoke,automatic,options,p,low,high}
 }
}
