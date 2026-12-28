import assert from 'node:assert/strict'
import {Track} from '../js/track.js'
import {Car,wrap} from '../js/sim.js'
import {CARS,buildSpec} from '../js/cars.js'
import {MODES,DT} from '../js/race.js'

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
function run(mode,v,radius,st,sign=1,id='tsubame'){
 const track=road(120,sign/radius)
 const c=new Car(buildSpec(id,{}),track)
 Object.assign(c.asst,MODES[mode].asst)
 c.reset(30,0,v)
 const start=c.psi
 for(let j=0;j<.5/DT;j++)c.step(DT,{st:sign*st,thr:.25,brk:0,hb:0})
 return [sign*wrap(c.psi-start)*180/Math.PI,sign*c.d,sign*c.r,sign*wrap(Math.atan2(c.vz,c.vx)-start)*180/Math.PI]
}
// Check velocity heading as well as body yaw: a sideways slide alone
// must not count as a successful turn.
for(const id of Object.keys(CARS))for(const sign of [-1,1]){
 for(const mode of ['easy','normal','expert']){
  for(const [v,r] of [[10,30],[20,100],[30,220],[40,400]]){
   const full=run(mode,v,r,1,sign,id)
   const partial=run(mode,v,r,.6,sign,id)
   assert.ok(full[0]>partial[0]&&full[3]>partial[3], [id,mode,v,sign,full,partial].join(' '))
   assert.ok(full[1]>.2&&full[1]<2.4)
  }
  assert.ok(run(mode,25,Infinity,1,sign,id)[2]>.1,'steering lost before reaching edge')
 }
}
const normal=run('normal',20,100,1)
assert.ok(normal[3]>17)
const most=run('normal',20,100,.6)[3];assert.ok(most>8&&most<normal[3],'six tenths of the way '+most)
console.log('Full lock on 100m radius bend after 0.5s',normal)
