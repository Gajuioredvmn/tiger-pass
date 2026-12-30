// The actual Suhua lookout. Use the same parked suspension, stall boxes,
// people, fireworks clock, controller and camera as the New Year outing.
import * as T from '../lib/three.module.min.js'
import {Car} from '../js/sim.js'
import {poseOf} from '../js/view.js'
import {buildSpec} from '../js/cars.js'
import {packed,streetView} from './foot-scene.js'
import {placeOf} from '../js/onfoot.js'
import {Evening,PLACE} from '../js/newyear.js'
import {Fireworks} from '../js/fireworks.js'
import {Lots} from '../js/lots.js'
import {Cafe} from '../js/cafe.js'
import {guests} from '../js/guests.js'
import {buildFolk} from '../js/folk.js'
import {trackFromPack} from '../js/track.js'
import {buildWorld} from '../js/world.js'
import {buildProps} from '../js/props.js'
import {lookoutParking} from '../js/lookout-parking.js'
import {TRACKS} from '../js/tracks.js'

const K=TRACKS.suhua,wp=await packed(K.dir+'world.png'),t=trackFromPack(wp)
t.dress(K,false)
const pk=await packed(K.dir+'props.png')
const world=buildWorld(null,wp,{},null,null,{},null)
const original=buildProps(pk,{},{sky:{}})
const parking=lookoutParking(K.id,original,null,world)
if(parking?.n!==4)throw new Error('incomplete Suhua stand')
const lots=new Lots(K.id,original.group,t)
lots.show(true)
const cp=await packed('data/crowd.png'),cafePack=await packed('data/cafe.png')

export async function evening(id='tsubame',at=8){
 const {cv,view,actor,sh}=await streetView(id)
 const {s,d}=PLACE,land=placeOf(t),car=new Car(buildSpec(id),t)
 car.reset(s,d,0)
 for(let i=0;i<360;i++){
  car.step(1/240,{st:0,thr:0,brk:1,hb:1})
  car.vx=car.vz=car.r=0
 }
 car.ev.length=0;car.spd=0
 const ground_=(x,z)=>{
  const o=t.locateFull(x,z,{}),e=t.at(o.d>0?t.hr:t.hl,o.s)
  return Math.abs(o.d)<=e+.02?t.pos(o.s,o.d,0,{}).y:land.y(x,z)
 }
 const cafe=new Cafe(cafePack,null,sh,{},t,K.cafe,ground_)
 const props={group:{children:[...original.group.children,...cafe.solids()],userData:original.group.userData}}
 const folk=buildFolk(guests(t,cafe,K,ground_),sh,{U:sh,mat:{fragmentShader:''}},cp)
 folk.tidy(t,land,null,props)
 land.look(props.group,car.x,car.z)
 const cam=new T.PerspectiveCamera(58,2.22,.04,500),fw=new Fireworks(sh,{n:130})
 Object.assign(view,{lots,track:t,kit:K,todN:'night',cafe,ground_,cam,folk,props,blaze:on=>on?fw:fw.dispose()})
 sh.uSunDir.value.set(0,-1,0);sh.uNight.value=sh.uEve.value=1
 const pose=poseOf(car)
 for(let i=0;i<90;i++)cv.pose(pose,.05)
 cv.g.updateMatrixWorld(true)
 const w=new Evening(view,actor,()=>{},{car,folk,traffic:()=>lots.tf,at,year:2027})
 const camera={}
 const tick=(dt=1/30)=>{
  w.step(dt);w.draw(camera,dt)
  cam.position.copy(camera.p);cam.lookAt(camera.q);cam.updateMatrixWorld(true)
  sh.uTime.value+=dt;fw.step(dt,cam,440)
  w.people.present();folk.update(cam,false,1)
 }
 tick();w.walk()
 for(let i=0;i<72;i++){w.move(0,0);tick()}
 return {w,t,car,actor,cv,view,sh,fw,land,folk,cafe,cam,camera,tick}
}
