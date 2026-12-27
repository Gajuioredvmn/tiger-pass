import assert from 'node:assert/strict'
import {sprayBudget,roadSpray} from '../js/street-contact.js'
import {KIND,FLAG} from '../js/traffic.js'
const aT=new Float32Array(320*4).fill(-99)
const drops=[]
const mist={i:303,n:320,a:{aT:{array:aT}},put({aP,aV,aT}){drops.push([...aP,...aV,...aT])}}
const fx={t:2,mist},weather={x:1,y:0},dt=1/60
assert.equal(sprayBudget(fx,weather,dt,true),2)
assert.equal(sprayBudget(fx,weather,dt,false),4)
for(const lapse of [0,-1/60,.15,NaN])assert.equal(sprayBudget(fx,weather,lapse,true),0)
assert.equal(sprayBudget(fx,{x:0},dt,true),0)
assert.equal(sprayBudget(null,weather,dt,true),0)
aT[35*4]=1.45
assert.equal(sprayBudget(fx,weather,dt,true),0,'retain the 52-slot reserve across wrap')
fx.t=3
assert.equal(sprayBudget(fx,weather,dt,true),2)
const plane={y:1.3,pitch:-.03,bank:.06},ax=[[1.39,1.50],[-1.29,1.56]]
const car={K:KIND.sedan,no:1150,s0:48,d0:1.55,x:2,z:6,v:23,mode:'road',seg:{dir:1}}
const drop={aP:[0,0,0,0],aV:[0,0,0,0],aT:[0,0,0,0]}
const spray=(b,dt,low=true,d=10,t={})=>roadSpray(fx,weather,t,b,plane,ax,d,dt,low,1,0,drop)
for(const patch of [{mode:'free'},{s0:NaN},{parked:true},{gone:true},{v:5}]){
 assert.equal(spray({...car,...patch},.1),0)
}
assert.equal(spray({...car},.1,true,10,{kit:{tun:[35,55]}}),0)
assert.equal(spray({...car},.1,true,36),0)
assert.equal(spray({...car},.1,false,54),0)
assert.equal(drops.length,0)
for(const brake of [0,FLAG.brake]){
 spray({...car,flags:brake,spray:.94},dt)
 assert.equal(drops.length,2)
 assert.equal(drops[0][11],brake?1.88:1.19)
 assert.equal(drops[1][11],-drops[0][11])
 drops.length=0
}
// The player's current portal can be the opposite one. The rear wheels
// enter and leave the covered interval later than the front of the car.
for(const dir of [1,-1]){
 const tunnel={kit:{tun:[500,600],tuns:[[35,55],[500,600]]}}
 const at=dir===1?35:55,base={...car,seg:{dir},spray:.80}
 assert.equal(spray({...base,s0:at+dir*.3},.025,true,10,tunnel),1)
 assert.equal(drops.length,2)
 assert.equal(spray({...base,s0:at+dir*2.3},.025,true,10,tunnel),0)
 assert.equal(spray({...base,s0:at+dir*21.2},.025,true,10,tunnel),0)
 assert.equal(drops.length,2)
 assert.equal(spray({...base,s0:at+dir*22.3},.025,true,10,tunnel),1)
 assert.equal(drops.length,4)
 drops.length=0
}
function pass(fps,low,kind){
 const b={...car,K:KIND[kind]}
 drops.length=0
 for(let i=1;i<=fps;i++){
  fx.t=i/fps
  b.x=car.x+fx.t*b.v
  b.s0=car.s0+fx.t*b.v
  weather.y=fx.t
  spray(b,1/fps,low)
 }
 const tracks=b.K.two?1:2
 assert.equal(drops.length,(low?12:18)*tracks)
 for(const [i,record] of drops.entries()){
  assert(record.every(Number.isFinite))
  const [x,y,z,a,,,vz,r,t,life,layer]=record
  const offset=b.K.two?0:(i%2===0?.78:-.78)
  assert(Math.abs(z-car.z-offset)<1e-6)
  assert(Math.abs(x-(car.x+b.v*t-1.29-b.K.x0))<1e-6)
  assert(Math.abs(y-plane.y+1.29*plane.pitch-offset*plane.bank-.103)<1e-6)
  assert(a>0&&a<=.51&&life>0&&life<.612&&r>0&&layer>=0&&layer<=3)
  if(offset)assert(vz*offset>0,'spray fans out')
 }
 return drops.map(p=>p.slice())
}
for(const kind of Object.keys(KIND)){
 for(const low of [true,false]){
  const ref=pass(60,low,kind)
  for(const fps of [24,30,90,120]){
   const sample=pass(fps,low,kind)
   sample.forEach((p,i)=>[0,1,2,3,4,5,6,7,8,9,10,11].forEach(k=>assert(Math.abs(p[k]-ref[i][k])<1e-6)))
  }
 }
}
console.log('Traffic tyre wake: ring reserve / weather / 23 vehicles at 24–120 Hz OK')
