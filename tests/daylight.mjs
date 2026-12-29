// The sky, in-car illumination and road use the same cloud and solar
// sample. Check the actual shipped SH and palettes, including port dawn.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../lib/three.module.min.js'
import {makeSky} from '../js/sky.js'
import {sharedUniforms,applyTOD} from '../js/env.js'
import {TRACKS} from '../js/tracks.js'
import {PLACES} from '../js/places.js'
import {daylight,sundial,skyChange,trackSky,period} from '../js/daylight.js'
import {Climate} from '../js/climate.js'

const info=JSON.parse(readFileSync(new URL('../data/sky.json',import.meta.url)))
const sh=sharedUniforms(),sky=makeSky(sh)
const post={U:{expo:{},bl:{},sat:{},con:{},lift:{value:new T.Vector3()},tint:{value:new T.Vector3()}}}
const texs={day:1,dusk:2,night:3,rain:4,lm:{day:5,dusk:6,night:7}}
const changing=new Climate('auto',452)
assert.equal(sundial({dayCycle:false,tod:'night'}),null)
for(const tod of ['snow','fog','snight'])assert.equal(sundial({tod}),null)
assert.equal(sundial({tod:'day'},0),0)
assert.equal(sundial({tod:'night'},590),590)
assert.equal(sundial({tod:'dusk',track:'nfa'}),536)
assert.ok(!skyChange({from:'day',to:'dusk',weight:.5},{from:'day',to:'dusk',weight:.501},.003))
function sample(kit,time,k){
 const sun=daylight(kit,time)
 const name=sun.weight<.5?sun.from:sun.to
 const p=applyTOD(name,sh,sky,post,info,texs,kit,k,sun)
 const floats=[p.exp,p.lamp,p.night,p.moon,p.shaft,p.el,p.az,p.sunI,
  ...sh.uSH.value.flatMap(v=>v.toArray()),...p.fog,...p.grade.tint,...p.lm,
  ...sky.U.uNext.value.toArray(),sky.U.uGal.value,sky.U.uStar.value,
  ...sh.uSunDir.value.toArray(),...sky.U.uStarTurn.value.toArray(),
  ...sky.U.uSolar.value.toArray(),...sky.U.uLuna.value.toArray()]
 assert.ok(floats.every(Number.isFinite),kit.id+' '+time+' missing light')
 assert.ok(sh.uLMs.value&&sky.U.uSkyNext.value&&sky.U.uSkyA.value)
 assert.ok(p.el>0&&p.lamp>=0)
 assert.ok(Math.abs(sh.uSunDir.value.length()-1)<1e-9)
 if(k===1)assert.deepEqual([sky.U.uDisc.value.w,sky.U.uStar.value],[0,0])
 return p
}
for(const kit of Object.values({...TRACKS,...PLACES})){
 assert.equal(daylight(kit,713).from,'day')
 const start=sundial({track:kit.id,tod:'dusk'})
 const rises=daylight(kit,start+1).solar.y>daylight(kit,start).solar.y
 assert.equal(rises,['清晨','日出'].includes(kit.todn?.dusk?.[0]),kit.id+' twilight direction')
 assert.equal(sundial({track:kit.id,tod:'dusk'},201),201)
 for(const k of [0,.58,1,'auto']){
  let prev
  for(let i=0;i<=720;i++){
   const p=sample(kit,i,k==='auto'?changing.at(i).k:k)
   if(prev){
    for(const u of ['night','exp','lamp','sunI']){
     const delta=Math.abs(prev[u]-p[u])
     const limit=({night:.09,exp:.18,lamp:.23,sunI:k==='auto'?2.3:.65})[u]
     assert.ok(delta<limit,kit.id+' '+k+' '+u+' jumped '+delta+' at '+i)
    }
   }
   prev=p
  }
 }
 for(const h of ['day','dusk','eve','night']){
  if(!kit.tod?.[h])continue
  const a=sundial({tod:h,track:kit.id})
  const p=sample(kit,a,0)
  const manual=applyTOD(h,sh,sky,post,info,texs,kit,0)
  assert.equal(p.night,manual.night)
  assert.equal(manual.az,kit.tod[h].az)
  assert.ok(sky.U.uSolar.value.equals(sh.uSunDir.value))
  assert.deepEqual(sky.U.uStarTurn.value.toArray(),[1,0,0,1])
 }
}
// Observe a whole day and cross noon again without moving the observer.
const place=TRACKS.suhua,U=sky.U,vec=p=>new T.Vector3().copy(p)
const north=new T.Vector3(0,Math.sin(23.7*Math.PI/180),-Math.cos(23.7*Math.PI/180))
const star=(p,t)=>{
 const [c,s,a,b]=t.toArray(),m=p.y*b+p.z*a,r=p.y*a-p.z*b
 return new T.Vector3(p.x*c+m*s,(m*c-p.x*s)*b+r*a,(m*c-p.x*s)*a-r*b)
}
const one=new T.Vector3(.15,.43,-.73).normalize(),two=new T.Vector3(.58,-.34,.14).normalize()
let prev
for(let i=0;i<=period*10+2;i++){
 const now=daylight(place,i/10)
 trackSky(U,now,0)
 const a=vec(now.solar),b=vec(now.lunar),spin=U.uStarTurn.value
 assert.ok(Math.abs(a.length()-1)<1e-8&&Math.abs(b.length()-1)<1e-8)
 assert.ok(Math.abs(star(one,spin).dot(star(two,spin))-one.dot(two))<1e-10)
 assert.ok(star(north,spin).distanceTo(north)<1e-10)
 if(prev){
  const diff=a.distanceTo(prev.solar),other=b.distanceTo(prev.lunar)
  assert.ok(diff>.0008&&diff<.0009&&other>.0008&&other<.0009)
  assert.ok(vec(now.light).distanceTo(prev.light)<.017,'twilight lighting discontinuity')
  assert.ok(star(one,spin).distanceTo(prev.star)>.00005)
 }
 if(a.y>.08)assert.deepEqual([U.uDisc.value.w,U.uStar.value],[1,0])
 if(a.y<-.25)assert.deepEqual([U.uDisc.value.w,U.uStar.value],[0,1])
 prev={solar:a,lunar:b,light:vec(now.light),star:star(one,spin)}
}
for(const key of ['solar','lunar']){
 const start=key==='solar'?-170:201
 const dir=x=>daylight(place,start+x)[key]
 assert.ok(dir(0).x>.9&&dir(0).y>0&&dir(165).y>.85&&dir(330).x<-.9&&dir(330).y>0)
}
// Dawn and dusk also have to work on days when both bodies are
// above the horizon, and during the darkest part of the lunar month.
let lag,maxJump=0
for(let i=0;i<=period*30*10;i++){
 const t=daylight(place,i/10)
 assert(t.phase>=0&&t.phase<=1)
 assert(t.stars>=0&&t.stars<=1&&t.moonlight<=t.phase)
 if(t.lunar.y<=-.01)assert.equal(t.moonlight,0)
 if(lag)maxJump=Math.max(maxJump,lag.distanceTo(t.light))
 lag=vec(t.light)
}
assert.ok(maxJump<.017,'shadow reversed during the month')
// Departure is near full moon, not exactly at opposition.
const initial=daylight(place,0).phase
assert.ok(initial>.99)
assert.ok(Math.abs(daylight(place,period*14.765).phase+initial-1)<1e-8)
assert.ok(Math.abs(daylight(place,period*29.53).phase-initial)<1e-8)
console.log('All routes and weather, locked selections, independent sunrise and moonrise, sidereal rotation, noon rollover, 30-day twilight continuity')
