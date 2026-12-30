import assert from 'node:assert/strict'
import {Fit} from '../js/fit.js'
import {View,QUAL} from '../js/view.js'
import {FrameLog,frameLog} from '../js/frame-log.js'
const view=(preset,w=900,h=406,dpr=1)=>{
 const v=Object.assign(Object.create(View.prototype),{q:QUAL[preset],qn:preset,sized:new Fit(),bowed:true,
  post:{size(...a){this.sizeAt=a}},r:{n:0,setSize(){this.n++}},cam:{updateProjectionMatrix(){}}})
 v.resize(w,h,dpr)
 return v
}
function feed(v,hz,n,busy=false){
 for(let i=0;i<n;i++){
  const before=v.r.n
  v.adapt(hz?1000/hz:10+30*v.sized.scale,busy)
  assert.equal(v.r.n,before,'changing size after the frame would erase the picture')
  if(v.sized.take())v.resize(v.cw,v.ch,v.dpr)
 }
}
for(const preset of ['low','mid','high'])for(const dpr of [1,2.625]){
 const v=view(preset,900,406,dpr)
 const native=v.pw*v.ph,full=v.post.sizeAt
 assert.ok(native<=Math.min(900*406*dpr*dpr,v.q.px)*1.005)
 assert.equal(v.cam.aspect,900/406)
 feed(v,60,365)
 v.adapt(118,true);v.adapt(2020);v.adapt(0);v.adapt(NaN)
 feed(v,60,75)
 assert.equal(v.sized.scale,1,'one shader stall should not change resolution')
 assert.equal(v.r.n,1)
 feed(v,0,50,true)
 assert.equal(v.r.n,1,'defer a change during a short brake')
 feed(v,0,1)
 assert.ok(v.pw*v.ph<native*.81,'the first step must reduce actual pixels')
 assert.equal(v.r.n,2)
 feed(v,0,305)
 assert.ok(v.pw*v.ph>=190000)
 assert.ok(v.pw*v.ph<native*.57)
 assert.ok(v.pw%2===0&&v.ph%2===0)
 assert.ok(v.post.sizeAt[0]<=v.pw*1.04)
 const floor=v.sized.scale,changes=v.r.n
 feed(v,60,310)
 assert.equal(v.sized.scale,floor)
 feed(v,60,12000)
 assert.equal(v.sized.scale,1)
 assert.deepEqual(v.post.sizeAt,full)
 const count=v.r.n
 feed(v,60,600,true)
 assert.equal(v.r.n,count,'should not thrash')
 assert.ok(changes<10)
}
const log=new FrameLog({})
const car={wheelA:-.32,steerA:-.4,posture:{right:-.07,eyeRight:-.06}}
const cab={st:-4,glide:0,grab:1,p:{handL:{material:{uniforms:{wheelAt:{value:{x:1,y:1}}}}}}}
for(let i=0;i<3900;i++)log.push(i%10?1000/60:1000/30,-1,car,cab)
const a=log.stats(),s=log.samples()
assert.equal(s.length,a.frames)
assert.ok(a.ms>=11999.99&&a.ms<12034)
assert.ok(Math.abs(a.fps-600/11)<.2&&a.p95>33&&a.p95<34)
assert.equal(s.at(-1).left,45)
assert.ok(Math.abs(s.at(-1).lean+70)<.001)
assert.ok(Math.abs(s.at(-1).wheel+4*180/Math.PI)<.001)
assert.ok(Number.isNaN(s.at(-1).right))
assert.ok(log.tag.textContent.includes('P95'))
log.reset()
assert.equal(log.count,0)
assert.equal(log.tag.hidden,true)
assert.equal(log.stats().fps,0)
for(let i=0;i<450;i++)log.push(1000/30,0,{},null)
assert.ok(Math.abs(log.stats().fps-30)<.001)
log.reset()
log.frame(9040,0,car,cab)
for(let i=0;i<15;i++)log.frame(40,.5,car,cab)
assert.equal(log.stats().fps,25)
assert.equal(log.stats().p95,40)
assert.equal(log.tag.textContent,'25 fps · P95 40.0 ms')
log.frame(719,0,{...car},cab)
assert.equal(log.count,0)
assert.equal(log.tag.hidden,true)
assert.equal(frameLog(null,new URLSearchParams()),null)
assert.ok(frameLog(null,new URLSearchParams('dev')) instanceof FrameLog)
console.log('Six pixel budgets, isolated stutter, sustained braking, recovery and per-frame diagnostics passed')

// The in-game switch must work with and without the development flag.
const plain=new FrameLog({},false)
for(let i=0;i<65;i++)plain.push(1000/60,.5,car,cab)
assert.equal(plain.tag.textContent,'60 fps')
assert.equal(frameLog(null,new URLSearchParams('fps=1'),0),null)
assert.equal(frameLog(null,new URLSearchParams(),-1),null)
assert.equal(frameLog(null,new URLSearchParams(),null),null)
assert.equal(frameLog(null,new URLSearchParams('fps=0')),null)
