import assert from 'node:assert/strict'
import {FrameLog,recordTurn} from '../js/frame-log.js'
import {Box} from '../js/box.js'
import {turnHistory,closestFrame,gripState,turnLabel} from '../js/turn-log.js'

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
cab.glide=cab.grab=0
const wrist=cab.p.handL.material.uniforms
wrist.releaseGrip={value:.6}
wrist.wheelAt.value.w=.023
log.frame(16,0,car,cab,true)
log.frame(17,0,car,cab,true)
cab.passHold.stage=0
cab.passHold.relax=true
wrist.wheelAt.value.w=0
log.frame(19,0,car,cab,false)
const [active,free]=log.samples()
assert.deepEqual([active.held,active.transfer,free.held,free.transfer],[1,1,0,0])
assert.ok(Number.isNaN(active.left)&&Number.isFinite(free.left))

assert.ok(active.leftOpen>.59)
assert.equal(gripState(active),'左手換位')
assert.equal(gripState({...active,left:180,leftOpen:.03,rightOpen:.65}),'右手換位')
assert.equal(gripState({...active,left:180,leftOpen:.03}),'雙手接穩')
assert.equal(gripState(free),'滑回')
assert.equal(gripState({...free,grab:.9}),'回抓')
assert.equal(gripState({...free,wheel:NaN}),'無手位紀錄')
assert.equal(gripState({...free,unwind:0}),'手位')

// Show sub-degree steering, without inventing a side at rounded zero.
assert.equal(turnLabel(-.083,'°'),'左 0.1°')
assert.equal(turnLabel(-.019,'°'),'0.0°')
assert.equal(turnLabel(.112,'°'),'右 0.1°')
assert.equal(turnLabel(1.76,'°'),'右 1.8°')
assert.equal(turnLabel(NaN,'°'),'—')
assert.equal(turnLabel(-23.61,' mm'),'左 24 mm')
assert.equal(turnLabel(91.51,'%'),'右 92%')
log.reset()
cab.passHold=null
cab.reach=.24
log.push(16,0,car,cab)
cab.reach=0
cab.easing={lap:.9}
log.push(17,0,car,cab)
cab.easing.lap=0
log.push(17,0,car,cab)
const [lever,lap,back]=log.samples()
assert.equal(gripState(lever),'右手往排檔桿')
assert.equal(gripState(lap),'右手擱腿')
assert.ok(Number.isNaN(lever.right)&&Number.isNaN(lap.right)&&Number.isFinite(back.right))
assert.equal(gripState(back),'手位')

cab.press=.7
log.push(17,0,car,cab)
cab.press=0
log.push(16,0,car,cab)
const [switching,returned]=log.samples().slice(-2)
assert.equal(gripState(switching),'左手按車窗')
assert.ok(Number.isNaN(switching.left)&&Number.isFinite(switching.right))
assert.ok(Number.isFinite(returned.left)&&Number.isFinite(returned.right))
assert.equal(gripState(returned),'手位')

// Label a rollover separately from the two-palm contact that follows.
for(const side of [-1,1]){
 const log=new FrameLog(null,true)
 const hand={side,reverse:1}
 const moving={side,scoop:true}
 const test={...cab,glide:0,grab:0,press:0,reach:0,easing:null}
 for(const passHold of [{stage:1,moving},{stage:0,next:hand},null])
  log.push(16,side,car,{...test,passHold},true)
 const [roll,grip,rest]=log.samples()
 const name=side<0?'左手':'右手'
 assert.deepEqual([roll.hook,grip.hook,rest.hook],[2*side,side,0])
 assert.deepEqual([roll.transfer,grip.transfer,rest.transfer],[1,1,0])
 assert.equal(gripState(roll),name+'翻掌')
 assert.equal(gripState(grip),name+'反握')
}

// Keep recording the same player's real grip when the camera changes.
// A missing seat, walking and a mismatched kit must leave gaps.
{
 const car={sp:{id:'okami'},wheelA:.1,steerA:.06}
 const seat={kit:{id:'okami'},st:.81,p:{handL:hand(-1,.1),handR:hand(1,.1)}}
 const g={cam:{mode:'cockpit',inside:true},race:{p:car},v:{seats:[seat],cabin:{st:-.9}}}
 const input={st:.28,steeringHeld:true},log=new FrameLog()
 const tick=()=>recordTurn(log,g,17,input)
 tick();tick()
 for(const mode of ['chase','hood','cockpit']){
  g.cam.mode=mode
  g.cam.inside=false
  tick()
 }
 g.cam.inside=true
 tick()
 g.foot={}
 tick()
 g.foot=null
 g.board={}
 tick()
 g.board=null
 seat.kit.id='kitsune'
 tick()
 g.v.seats=null
 tick()
 const {rows}=turnHistory(log)
 assert.deepEqual(rows.map(r=>r.view),[1,2,3,2,1,0,0,0,0])
 for(const q of rows.slice(0,5)){
  assert.ok(Math.abs(q.wheel-180*.81/Math.PI)<.0001)
  assert.ok(q.left>170&&q.right>5&&q.held)
 }
 for(const q of rows.slice(5))assert.ok([q.wheel,q.left,q.right].every(Number.isNaN))
}
