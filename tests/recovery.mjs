// Full-out sprint, last supports, recovery and cancellation in the
// production on-foot loop. Display frequency must not set stamina.
import assert from 'node:assert/strict'
import {ids,streetView,packed} from './foot-scene.js'
import {OnFoot} from '../js/onfoot.js'
import {Footsteps} from '../js/footsteps.js'
import {Sound} from '../js/audio.js'

const onset={}
for(const id of ids){
 const {actor,view,car}=await streetView(id)
 const results=[]
 for(const hz of [20,30,60,120]){
  const dt=1/hz,log=[]
  let time=-8
  const w=new OnFoot(view,actor,(k,p,s)=>{
   if(k==='breath'){
    assert.ok(p.distanceTo(w.figure.mouth().applyMatrix4(w.space))<1e-5)
    log.push({time,kind:s.kind,velocity:w.velocity.length(),side:w.swing?.side})
   }
  },{car,stand:[-4,-6,0]})
  const air=w.acting.runner
  const advance=()=>{
   w.step(dt)
   if(time>0||Math.round(time*hz)%3===0)w.pose()
  }
  w.move(1,0,1,1,1)
  for(let i=-8*hz;i<0;i++){time=i*dt;advance()}
  const start=w.pos.clone(),tag=id+' '+hz+' Hz'
  assert.ok(w.velocity.length()>.97*w.gait.sprint,tag)
  w.move(0,0)
  let stopped,lift=0,open=0,relax=0,support,purse=0
  for(let i=0;i<8*hz;i++){
   time=i*dt
   advance()
   if(stopped==null&&w.velocity.length()<.15)stopped=time
   lift=Math.max(lift,air.lift)
   open=Math.max(open,air.open)
   relax=Math.max(relax,air.drop)
   if(air.deep){
    if(air.drop>.5)purse=Math.max(purse,w.figure.U.purse?.value||0)
    support??=w.steps.map(x=>x.p.clone())
    w.steps.forEach((s,n)=>assert.ok(s.p.distanceTo(support[n])<.003,tag+' moving shoe during recovery'))
    assert.equal(w.behavior.active,null,tag+' idle interrupted recovery')
   }
  }
  const rest=log.filter(e=>e.kind==='in'||e.kind==='out')
  assert.deepEqual(rest.map(e=>e.kind),['in','out'],tag)
  assert.ok(stopped>1.66&&stopped<1.96&&rest[0].time>=stopped&&rest[0].time<2.7,tag)
  assert.ok(rest[0].velocity<.08&&!rest[0].side,tag+' inhaled while still running')
  assert.ok(rest[1].time-rest[0].time>1.1,tag+' short intake')
  assert.ok(open>.36&&lift>.82&&relax>.63&&!air.deep,tag+' face or chest')
  if(id==='shihu'){
   assert.ok(purse>.78,tag+' draw the mouth in during the sigh')
   // The last bit of spring motion must be under .05 mm per lip.
   assert.ok(w.figure.U.purse.value<.002,tag+' return to the original lips')
   w.figure.features({blink:0,brow:0,gaze:0,jaw:.41,down:0,attention:0,smile:.48},0)
   assert.equal(w.figure.U.purse.value,0,tag+' preserve a later smile')
  }else assert.equal(purse,0)
  results.push([w.pos.distanceTo(start),...rest.map(e=>e.time)])
  const pant=log.find(e=>e.kind==='pant'&&e.time<0)
  if(id==='okami')assert.ok(pant,tag+' needs a breather')
  if(id==='rusa')assert.ok(!pant,tag+' mountain walker should be fresh')
  if(hz===60)onset[id]=pant?.time??0
  w.dispose()
 }
 for(let i=0;i<3;i++){
  const a=results.map(r=>r[i])
  assert.ok(Math.max(...a)-Math.min(...a)<(i?.099:.051),id+' frame-rate drift '+a)
 }
}
assert.ok(onset.okami<onset.shihu&&onset.shihu<onset.rusa)

{
 const {actor,view,car}=await streetView('okami')
 const events=[]
 const w=new OnFoot(view,actor,(k,p,o)=>{if(k==='breath')events.push(o.kind)},{car,stand:[-4,-6,0]})
 const walk=(n,s=0,r=0)=>{
  w.move(s,0,r,r,r)
  for(let i=0;i<n;i++)w.step(1/60)
 }
 walk(1100,.52)
 walk(210)
 assert.deepEqual(events,[])
 walk(260,1,1)
 walk(160)
 assert.equal(events.at(-1),'in')
 walk(15,.55)
 assert.equal(events.at(-1),'stop')
 walk(170)
 assert.ok(!w.acting.runner.deep)
 assert.ok(!events.includes('out'),'old long release fired on the next stop')
 w.dispose()
}

{
 const calls=[],ended=[],sound=new Sound(),fx=new Footsteps(sound)
 const play={kind:'in',tone:'low',force:.96,pitch:1,take:1}
 const at=[-.2,.13,1.6]
 fx.breathe(play,at)
 assert.equal(calls.length,0)
 fx.air=await packed('data/snd/breath.png')
 sound.ctx={currentTime:1,createBuffer(ch,n,rate){
  assert.equal(ch,1)
  assert.equal(rate,16000)
  const a=new Float32Array(n)
  return {duration:n/rate,getChannelData:()=>a}
 }}
 let stopped=0
 sound.play=(key,o)=>{
  assert.equal(o.at,at)
  assert.ok(o.v>0&&o.r>0)
  calls.push(key)
  return {stop(t){assert.ok(t>1);stopped++},addEventListener(k,fn){ended.push(fn)}}
 }
 for(const tone of ['low','soft']){
  for(const kind of ['in','out','pant','pant','pant','pant']){
   fx.breathe({...play,kind,tone,take:calls.length},at)
   const b=sound.buf[calls.at(-1)]
   assert.ok(b.getChannelData(0).some(x=>Math.abs(x)>.05))
   assert.ok(b.duration>(kind==='out'?2.2:kind==='in'?.8:.40))
  }
 }
 assert.equal(new Set(calls).size,12)
 ended[0]()
 assert.ok(fx.voice,'stale ended callback cleared the new breath')
 fx.breathe({kind:'stop'},at)
 assert.equal(fx.voice,null)
 assert.equal(stopped,12)
}
console.log('Six runners, four refresh rates, foot plants, recovery cues and spatial breath bank passed')
