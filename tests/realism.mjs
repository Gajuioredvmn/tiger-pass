import assert from 'node:assert/strict'
import {Track} from '../js/track.js'
import {Car} from '../js/sim.js'
import {buildSpec} from '../js/cars.js'
import {MODES,DT} from '../js/race.js'
import {Cams} from '../js/cam.js'

// Constant curvature with 4.5 m from the centre line to each barrier.
function road(n,k){
 const a={}
 for(const key of ['x','y','z','th','k','e','hl','hr','ll','lr','gl','gr','tl','tr'])a[key]=new Float32Array(n)
 let x=0,z=0,h=0
 for(let i=0;i<n;i++){
  a.x[i]=x;a.z[i]=z;a.th[i]=h;a.k[i]=k
  x+=Math.cos(h+k/2);z+=Math.sin(h+k/2);h+=k
  a.hl[i]=a.hr[i]=4.5
 }
 return new Track({n,types:['open'],start:20,finish:n-10},a)
}
function setup(grade=0,bend=0,speed=30){
 const t=road(320,bend)
 t.g.fill(grade)
 for(let i=0;i<t.n;i++)t.y[i]=grade*i
 const c=new Car(buildSpec('tsubame',{}),t)
 Object.assign(c.asst,MODES.normal.asst)
 c.reset(30,0,speed)
 return c
}
function run(c,time,thr,brk,st=0){
 for(let i=0;i<time/DT;i++)c.step(DT,{st,thr,brk,hb:0})
 return c
}
function stop(grade){
 const c=run(setup(grade),DT,0,1)
 for(let i=0;i<8/DT&&c.spd>1;i++)run(c,DT,0,1)
 assert.ok(c.spd<=1)
 return c.s-30
}
const stops=[.08,0,-.08].map(stop)
console.log('108 km/h to 1 m/s, uphill/flat/downhill (m)',stops)
assert.ok(stops[0]<stops[1]&&stops[1]<stops[2])
assert.ok(run(setup(.08),1,1,0).spd<run(setup(-.08),1,1,0).spd)
assert.ok(setup(0,0,0).w.every(w=>w.T<58))
function turn(temp){
 const c=setup(0,1/80,23)
 c.w.forEach(w=>w.T=temp)
 return run(c,.45,.2,0,1).psi
}
const angles=[42,72,202].map(turn)
console.log('Cold / warm / overheated heading',angles)
assert.ok(angles[1]>angles[0]&&angles[1]>angles[2])
const fast=run(setup(0,1/42,39),.25,1,0,1)
console.log('Speed overload',fast.pushWide)
assert.ok(fast.pushWide>.2)
run(fast,.14,0,0,1)
assert.ok(fast.pushWide<.05)
const trail=run(setup(0,1/77,23),.32,0,.22,.65)
console.log('Front load transfer',trail.trailLoad)
assert.ok(trail.trailLoad>0)

// A fast closing vehicle pulls focus briefly, while a car behind never does.
const c=run(setup(),.12,0,0)
const cam=new Cams(c.tr)
cam.mode='cockpit'
const model={body:{matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}}}
function frames(count,gap,side){
 for(let j=0;j<count;j++){
  cam.drive(c,model,1/60,{other:{spd:c.spd-14,s:c.s+gap,d:c.d+side}})
  assert.ok([cam.p.x,cam.p.y,cam.p.z,cam.roll,...cam.dof].every(Number.isFinite))
  assert.ok(Math.abs(cam.headMotion.y)<.04)
 }
}
frames(30,32,0)
assert.equal(cam.dof[0],0)
frames(14,8,0)
assert.ok(cam.dof[0]>.002&&cam.dof[0]<=.003)
frames(12,0,2)
assert.ok(cam.headMotion.y<-.002)
frames(90,-7,0)
assert.ok(cam.dof[0]<.00002)
assert.ok(Math.abs(cam.headMotion.y)<.001)
console.log('Cockpit approach and pass response passed')

// A single high-rpm lift creates one burst with the correct engine redline.
const rev=setup(0,0,24)
rev.gear=2
run(rev,.64,1,0)
run(rev,.26,0,0)
const pops=rev.ev.filter(e=>e.t==='lift')
assert.equal(pops.length,1)
assert.equal(pops[0].red,rev.sp.eng.red)
