import assert from 'node:assert/strict'
import {FrameLog} from '../js/frame-log.js'
import {Box} from '../js/box.js'
import {turnHistory,closestFrame} from '../js/turn-log.js'

const car={spd:17,beta:-.06,steerA:-.45,wheelA:-.23,posture:{right:-.045,eyeRight:-.033}}
const hand=(x,y)=>({material:{uniforms:{wheelAt:{value:{x,y,w:.001}},hiddenHand:{value:0}}}})
const cab={st:-.7,glide:.31,grab:.08,p:{handL:hand(-1,.5),handR:hand(1,.5)}}
const log=new FrameLog()
const series=[18,19,20,50,120,18,17,58,24,20]
for(const ms of series)log.push(ms,-.85,car,cab)
const h=turnHistory(log)
assert.equal(h.rows.length,10)
assert.equal(h.span,series.slice(1).reduce((a,b)=>a+b))
assert.equal(closestFrame(h,-1),0)
assert.equal(closestFrame(h,h.end+400),9)
assert.equal(closestFrame(h,h.rows[3].time+52),3)
assert.equal(closestFrame(h,h.rows[3].time+65),4)
assert.equal(h.scale,45)
assert.equal(h.rows[2].lean,-45)
assert.ok(Math.abs(h.rows[2].left-153.435)<.01)
assert.ok(Math.abs(h.rows[2].right-26.565)<.01)
assert.ok(Math.abs(h.rows[2].front-(-.23*180/Math.PI))<1e-4)
cab.p.handR.material.uniforms.hiddenHand.value=1
log.push(20,.3,car,cab)
cab.p.handR.material.uniforms.hiddenHand.value=0
cab.reach=.9
log.push(20,.25,car,cab)
cab.p.handL.material.uniforms.wheelAt.value.w=.14
log.push(20,0,car,cab)
log.push(19,0,car,null)
const rows=turnHistory(log).rows
for(const q of rows.slice(-4))assert.ok(Number.isNaN(q.right))
assert.ok(Number.isNaN(rows.at(-2).left))
assert.ok(Number.isNaN(rows.at(-1).wheel))
assert.equal(h.rows.length,10)
log.reset()
assert.equal(turnHistory(log),null)
assert.equal(closestFrame(h,h.rows[5].time),5)
assert.equal(turnHistory(null),null)
for(let i=0;i<200;i++)log.push(30,0,car,null)
assert.equal(turnHistory(log),null)
const fpsOnly=new FrameLog(null,false)
for(let i=0;i<100;i++)fpsOnly.push(44,0,car,cab)
assert.equal(turnHistory(fpsOnly),null)

for(const hz of [10,12,15,18,20,25,30,60,72,90,120,144,240]){
 const b=new Box(),frames=new FrameLog()
 for(let i=0;i<18*hz;i++){
  b.push(1/hz,car,{st:1,brk:.2,thr:.6},1000/hz,1.2)
  frames.push(1000/hz,1,car,cab)
  if(i===6*hz-1)assert.equal(b.secs,6)
 }
 assert.equal(b.n,360)
 assert.equal(b.secs,12)
 assert.ok(Math.abs(b.a[6]-1000/hz)<1e-3)
 const turns=turnHistory(frames)
 assert.ok(Math.abs(turns.stats.fps-hz)<.001)
 for(const [i,q]of turns.rows.entries())assert.equal(closestFrame(turns,q.time),i)
}
console.log('Twelve seconds at 13 frame rates, elapsed-time scrub, disconnected hands and mode changes passed')

// Re-use the live cabin. A partially lifted palm must disappear from
// the rim diagram, even before the wrist is 55 mm clear of the leather.
log.reset()
cab.reach=0
cab.passHold={stage:.41}
const wrist=cab.p.handL.material.uniforms
wrist.releaseGrip={value:.6}
wrist.wheelAt.value.w=.023
log.frame(16,0,car,cab,true)
log.frame(17,0,car,cab,true)
cab.passHold.stage=0
wrist.wheelAt.value.w=0
log.frame(19,0,car,cab,false)
const [active,free]=log.samples()
assert.deepEqual([active.held,active.transfer,free.held,free.transfer],[1,1,0,0])
assert.ok(Number.isNaN(active.left)&&Number.isFinite(free.left))
