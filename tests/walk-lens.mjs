// Repeat a walk along the noodle stalls in Taipei. Verify projected
// scale against the old camera and sweep the surveyed pillar field.
import assert from 'node:assert/strict'
import {packed} from './foot-scene.js'
import {Ground,lie} from '../js/open.js'
import {Feet} from '../js/feet.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {walkLens,followFov} from '../js/walk-lens.js'
const {sin,cos,tan,PI,hypot,max,abs}=Math
function make(land,cd=3.05){
 return {land,o:{},cp:-.148,cd,follow:1,run:0}
}
function frame(w,pos,a,far,dt){
 const c=cos(a),s=sin(a),k=cos(w.cp)
 const H={x:pos.x-s*.34,z:pos.z+c*.34,y:1.37}
 const d=walkLens(w,H,c,s,k,far,dt),f=followFov(3.05+.35*w.run,d,w.run)
 const x=H.x-c*k*d,z=H.z-s*k*d,y=H.y+.1-sin(w.cp)*d
 for(const v of [d,f,x,y,z])assert.ok(Number.isFinite(v))
 assert.ok(!w.land.blind(x,z),[pos.x,pos.z,a,d,x,z,'inside a wall'])
 return {x,y,z,d,f}
}
const A={x:0,z:0},street={lens:{sd:()=>8},blind:()=>false}
for(const run of [0,.15,.4,.65,1]){
 const b=3.05+.35*run,w=make(street,b)
 w.run=run
 let view
 for(let i=0;i<240;i++)view=frame(w,A,0,9,1/60)
 const {d,f}=view
 const size=(dist,angle)=>1/(dist*tan(angle*PI/360))
 const old=56+4*run
 assert.ok(abs(size(d,f)/size(b,old)-1)<1e-6,'fixed size of the foreground player')
 if(run<.25){
  assert.ok(size(d+1.6,f)>1.14*size(b+1.6,old),'reduce perspective gap one step ahead')
  assert.ok(d>4.8&&d<5.1)
 }
 if(run===1)assert.equal(d,b,'normal field of view when sprinting')
}
for(const [land,far] of [[{blind:()=>false},10],[street,2.45]]){
 const v=frame(make(land),A,.2,far,1/30)
 assert.equal(v.d,3.05)
 assert.equal(v.f,56)
}
const w=make(street,4.8)
w.o.traffic=()=>({L:[{x:-3,z:0,y:0,psi:0,sp:{L:1.6,W:1.8},K:{H:2.5}}]})
assert.ok(frame(w,A,0,8,1/30).d<2,'do not look through a passing vehicle')

const K=TRACKS.tp,track=trackFromPack(await packed(K.dir+'world.png'))
track.dress(K,false)
const gp=await packed(K.dir+'ground.png')
lie(track,new Ground(gp))
const land=new Feet(gp,track.land)
// The shops are laid out anew whenever the town grows. Look for the
// stretch of arcade with three clear lanes instead of naming one.
let S0=0,LANE=0,free=.27
const spare=(r,d)=>{const p=track.pos(r,d);return land.sd(p.x,p.z)}
for(const [a,b,side] of [[4376,4600,-1],[4256,4350,-1],[3774,3986,-1],[4038,4166,-1],[3640,3722,-1]]){
 for(let r=a;r+23.3<b;r+=.5){
  const hw=track.at(track.hl,r)
  for(let d=hw+3.6;d<hw+5.3;d+=.06){
   let m=9
   for(let q=0;m>free&&q<=23.4;q+=.2)for(const e of [-.19,0,.19])m=Math.min(m,spare(r+q,side*(d+e)))
   if(m>free){free=m;S0=r;LANE=side*d}
  }
 }
}
assert.ok(S0,'one arcade in the town must be clear for 23 m')
let total=0,worst=0,swing=0
for(const hz of [20,30,60])for(const lane of [LANE-.19,LANE,LANE+.19]){
 for(const yaw of [0,.085,-.085,.268,-.26,null])for(const run of [false,true]){
  const w=make(land)
  let last=null
  for(let r=S0;r<S0+23.3;){
   const u=(r-S0)/23.3,pos=track.pos(r,lane)
   const a=track.th_(r)+(yaw??.235*sin(2*PI*1.17*u))
   w.run=run?Math.min(1,max(0,1.33-abs((u-.5)*4))):0
   assert.ok(land.sd(pos.x,pos.z)>=.264,'path must stay walkable')
   const point=frame(w,pos,a,13,1/hz)
   assert.ok(point.d>2.6,'no forced close-up at a column')
   if(last){
    const delta=hypot(last.x-point.x,last.y-point.y,last.z-point.z)
    worst=max(worst,delta)
    swing=max(swing,abs(point.f-last.f))
    assert.ok(delta<(run&&hz<30?.62:.42)&&abs(point.f-last.f)<3.4,[r,a,delta,point.f,last.f])
   }
   total++
   last=point
   r+=(1.38+4*w.run)/hz
  }
  assert.ok(!w.snaps)
 }
}
console.log('Taipei shoulder camera at',S0,LANE.toFixed(2),total,'frames, max step',worst.toFixed(3),'m, max change',swing.toFixed(2),'deg at 20–60 Hz')
