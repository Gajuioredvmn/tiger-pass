import assert from 'node:assert/strict'
import {Panels,fitReplayWord,fitCabinWord} from '../js/panels.js'

const panels=Object.assign(Object.create(Panels.prototype),{t:0,k:0,seq:[],fx:[],on:2})
const car=d=>({d,x:0,y:.5,z:d,zcg:.5,psi:0,s:100,spd:30,beta:0})
const g={state:'replay',src:[car(-1),car(1)],t:{locate:(x,z)=>({s:x,d:z}),lim:()=>4}}
for(const t of ['pass','passed']){
 panels.clear()
 panels.cool=2
 const e={t,f:60}
 g.pl={ei:0,R:{ev:[e]},t:.2}
 panels.stepFilm(.016,g)
 assert.equal(panels.seq.length,0)
 g.pl.t=.4
 panels.stepFilm(.016,g)
 assert.equal(panels.preview,e)
 const rush=panels.fx.find(w=>w.travel==='rush')
 assert(rush.film&&rush.s>.30&&rush.s<.4&&rush.impact)
 assert.equal(panels.seq.find(p=>p.dual).on,Number(t==='passed'))
 panels.evFilm(e,g)
 assert.equal(panels.preview,null)
 assert.equal(panels.seq.length,3)
}
panels.clear()
panels.evFilm({t:'shift',dir:-1,from:4,to:3},g)
assert(panels.seq.find(p=>p.fn==='pedals').o.down)
assert(!panels.seq.some(p=>p.fn==='selector'))
panels.step(.57,g)
assert(!panels.seq.some(p=>p.fn==='pedals'))
assert.equal(panels.seq.find(p=>p.fn==='selector').o.a1,-1)
console.log('Replay passes in both directions and downshift panels OK')

// Shift lettering follows physical contact. No drawings or artificial hold.
const {Game}=await import('../js/game.js')
for(const room of [[.245,.742],[.03,.97]]){
 panels.clear()
 const cabin={reach:0}
 const lever={}
 Object.assign(panels,{room,v:{cabin},M:{D:{},shoot(set,cam){this.cam=cam},tile(){}}})
 Object.assign(g,{state:'race',cam:{mode:'cockpit'},lev:[lever],v:{panels,cabin},emit(){}})
 const c=g.src[0]
 const update=()=>Game.prototype.shiftLever.call(g,0,c,.025)
 c.gear=2
 update()
 const e={t:'shift',from:2,to:3,dir:1}
 Game.prototype.onEvent.call(g,e)
 c.gear=3
 for(let i=0;i<10;i++)update()
 assert.equal(panels.seq.length,0)
 assert.equal(panels.fx.length,0)
 cabin.reach=1
 update()
 assert.deepEqual(panels.fx.map(f=>f.key),['gear'])
 assert.equal(panels.seq.length,0)
 assert.equal(panels.q.length,0)
 for(let i=0;i<6;i++)update()
 assert.ok(lever.gate>0)
 panels.clear()
 c.brk=.9
 panels.step(.016,g)
 assert.equal(panels.seq.length,0)
 assert.equal(panels.fx[0].key,'brake')
 assert.equal(panels.fx[0].impact,-1)
 c.brk=0
}
console.log('Cockpit grip, pedal placement and impact lettering OK')

// The mirror (y .20 to .29 on every screen shape) shows the road behind and the car on it. No drawing goes over it, least of all with him on your bumper.
{
 Object.assign(g,{state:'race',cam:{mode:'cockpit'}})
 Object.assign(g.src[0],{s:100,brk:0,thr:1,ay:0,beta:0,driftT:0})
 for(const behind of [3,5,8]){
  panels.clear()
  g.src[1].s=100-behind
  for(let i=0;i<360;i++){panels.step(1/60,g);assert.equal(panels.seq.length,0,'a drawing appeared with him '+behind+' m behind')}
 }
 for(const t of ['pass','passed','crack']){
  panels.clear()
  panels.ev({t,w:t==='crack'?1:0},g)
  assert.equal(panels.seq.length,0)
  if(t!=='crack')assert.equal(panels.fx[0].travel,'rush')
 }
 panels.clear()
}
console.log('The mirror is left to the road behind')

// The in-car instruments occupy the middle of the lower half. Check the
// outer edges at full size, including the initial scale overshoot.
for(const aspect of [1.55,16/9,2.16,2.4])for(const room of [[.245,.742],[.245,.822],[.03,.97]]){
 panels.clear()
 panels.asp=aspect
 panels.room=room
 for(const part of ['L','R','dial']){
  const {poly}=panels.nook(g,part)
  const [x,y]=panels.cx(poly)
  if(part==='R'){
   panels.punch({poly},'gear',1)
   const caption=panels.fx.pop()
   assert(caption.y>.32&&caption.y<poly[1])
   assert(Math.max(poly[2],poly[4])<=room[1])
   assert(poly[1]<poly[3]&&poly[7]>poly[5])
   // The inner edge opens below the gauges to show the stick and boot.
   const innerAt=y=>poly[0]+(poly[6]-poly[0])*(y-poly[1])/(poly[7]-poly[1])
   assert(innerAt(.75)>.605)
   assert(poly[4]-innerAt(.78)>.125)
   assert(poly[4]-poly[6]>.15)
  }else if(part==='L'){
   assert.equal(poly[0],poly[6],'Left pedal panel must have a vertical outer edge')
   assert.equal(poly[2],poly[4],'Pedal panel sides must stay parallel')
   assert(poly[1]>=.78&&poly[3]>=.62,'Clear the side glass and the base of the windscreen')
   assert(poly[1]>poly[3]&&poly[5]>poly[7])
   // The lower point must stay left of the speed digits.
   assert(poly[4]<.30)
  }else assert(Math.max(...poly.filter((_,i)=>i%2))<.81)
  if(part!=='dial'){
   const top=Math.min(poly[1],poly[3])
   assert(Math.max(poly[5],poly[7])-top>.40)
   assert(y+(top-y)*1.16>.54,'Keep the expanded cut-in below the windshield')
  }
  for(let j=0;j<8;j+=2){
   const at=i=>poly[(j+i)%8]
   assert((at(2)-at(0))*(at(5)-at(3))>(at(3)-at(1))*(at(4)-at(2)))
   const edge=x+(poly[j]-x)*1.16
   if(part==='R')assert(edge>(poly[j+1]>.9?.54:.625))
   else assert(edge<.365)
  }
 }
 for(const t of ['pass','passed']){
  panels.clear()
  panels.cool=2
  panels.seq=[{kind:'set',fn:'selector'}]
  panels.evPlay({t},g)
  assert.equal(panels.seq[0].fn,'selector')
  assert.equal(panels.fx[0].travel,'rush')
  assert.equal(panels.fx[0].c,7)
  assert.equal(panels.fx.some(f=>f.travel==='stamp'),t==='pass')
  assert(panels.fx[0].impact)
 }
 panels.clear()
 panels.cool=1
 Object.assign(g.src[0],{driftT:.4,beta:-.34})
 panels.step(.016,g)
 assert.equal(panels.fx[0].travel,'skid')
 assert(!panels.fx[0].film)
 assert(panels.fx[0].s>.32&&panels.fx[0].s<=.38)
 assert(panels.fx[0].y<.45)
 assert.equal(panels.fx[0].impact,-1)
 panels.step(.016,g)
 assert.equal(panels.fx.length,1)
}
console.log('Gauge clearance and action lettering during cooldown OK')

for(const state of ['race','replay'])for(const fps of [30,60,120]){
 panels.clear()
 Object.assign(g.src[0],{driftT:0,beta:0,brk:.9})
 Object.assign(g,{state,cam:{mode:'chase'},pl:{ei:0,R:{ev:[]},t:0}})
 panels.ev({t:'shift',dir:-1,from:3,to:2},g)
 const seen=new Set()
 for(let i=0;i<fps*1.5;i++){
  panels.step(1/fps,g)
  const frames=panels.seq.map(p=>p.fn)
  const foot=frames.includes('pedals')||frames.includes('brake')
  const hand=frames.includes('selector')
  assert(!(foot&&hand))
  const ink=panels.fx.map(f=>f.impact)
  assert(!(ink.includes(-1)&&ink.includes(1)))
  if(foot)seen.add('foot')
  if(hand)seen.add('hand')
 }
 assert.deepEqual([...seen],[])// neither the race nor its replay cuts pages in: they are a book of their own (tests/comic.mjs)
}
console.log('Live captions at 30/60/120 fps, clean replay OK')
for(const on of [-1,0,1,2]){
 panels.clear()
 panels.on=on
 Object.assign(g,{state:'race',cam:{mode:'cockpit'}})
 const c=g.src[0]
 Object.assign(c,{driftT:.5,beta:.33,brk:.8,hs:{go:1}})
 for(const t of ['hold','shift','pass','passed','crack','gutin']){
  const e={t,dir:-1,from:3,to:2}
  panels.ev(e,g)
  panels.step(.05,g)
  assert.equal(panels.seq.length+panels.q.length,0)
  assert.equal(e.mute,undefined)
  assert.equal(panels.time(g),1)
  assert.equal(c.hs.go,1)
 }
 assert.equal(!!panels.fx.length,on>0)
 c.hs=null
}
panels.on=2

for(const [w,h] of [[856,396],[740,360],[1920,1080],[2560,1080]]){
 for(const angle of [-.45,-.214,0,.155,.42])for(const scale of [.9,1,1.45,1.75]){
  const cs=Math.cos(angle),sn=Math.sin(angle)
  for(const [fx,fy] of [[.60,.727],[.47,.555],[.18,.9],[.78,.16]]){
   const [x,y,W,H]=fitReplayWord(fx*w,fy*h,w*.576*scale,w*.222*scale,cs,sn,w,h)
   for(const dx of [-W/2,W/2])for(const dy of [-H/2,H/2]){
    const X=x+dx*cs-dy*sn,Y=y+dx*sn+dy*cs
    assert(X>=.019*w&&X<=.981*w&&Y>=.019*h&&Y<=.901*h)
   }
  }
 }
}
console.log('Rotated replay lettering stays clear of the frame and controls')

// Only a committed slide or a close pass should trigger the ink treatment.
g.state='race'
g.cam.mode='cockpit'
Object.assign(g.src[0],{spd:29,d:0,beta:.27,driftT:0,brk:0})
for(const [action,beta,separation,active] of [
 ['slide',.27,2,false],['slide',-.4,2,true],
 ['pass',0,4,false],['pass',0,2,true],['passed',0,-2,true]
]){
 panels.clear()
 g.src[0].beta=beta
 g.src[1].d=separation
 panels.actionWord(g,action)
 assert.equal(panels.burst>0,active)
 for(let n=0;n<24;n++)panels.step(1/60,g)
 assert.equal(panels.burst,0)
}
panels.clear()
panels.actionWord(g,'pass',true)
assert.equal(panels.burst,0)
console.log('Live ink intensity, duration and replay isolation OK')

// Vehicle panels carry the scene without a speed-line overlay.
g.state='replay'
for(const action of ['slide','pass','passed']){
 panels.clear()
 assert(panels.spread(g,action))
 assert(panels.seq.some(p=>p.frame&&!p.detail))
 assert(!panels.seq.some(p=>p.sweep))
}

// A cut must sample the new world buffer, even past the old freeze time.
// The inset is a crop of the same exposure, with no second studio render.
const {PerspectiveCamera}=await import('../lib/three.module.min.js')
const cam=new PerspectiveCamera(60,2,.1,100)
cam.updateMatrixWorld()
const captures=[]
panels.v={cam,post:{U:{expo:{value:1.2}},rt:{width:800,height:400}}}
panels.M={tile:(...args)=>captures.push(args)}
g.src=[car(0),car(2)]
for(const c of g.src)c.z=-10
for(const action of ['pass','passed','slide','finish']){
 panels.clear()
 assert(panels.spread(g,action))
 assert(!panels.covers())
 const main=panels.seq.find(p=>p.frame&&!p.detail)
 const inset=panels.seq.find(p=>p.detail)
 assert(main&&!main.cam)
 for(const p of panels.seq)p.t=p.lt=1
 const before=captures.length
 for(const x of [-2,2]){
  g.src[inset.on].x=x
  const rt=panels.v.post.rt={width:800,height:400}
  panels.replayFrame(g)
  const [tile,style,src]=captures.at(-1)
  assert.equal(src,rt)
  assert.equal(tile,main.tile)
  assert.equal(inset.source,tile)
  assert.equal(main.aspect,2)
  assert.deepEqual(style,{scene:true,exp:1.2,line:1,...(main.dual?{col:1}:{})})
  assert.equal(Math.sign(inset.pan[0]),Math.sign(x))
 }
 assert.equal(captures.length,before+2)
 for(const c of g.src)c.z=10
 panels.replayFrame(g)
 assert(inset.hidden)
 for(const c of g.src)c.z=-10
}
console.log('Replay drawings sample the current scene and track the visible car')

// The replay is a film from start to end, whatever happens on the road.
for(const [ay,steer,ev] of [[-6,-.13,[]],[7,.12,[]],[6,.12,[{t:'pass',f:70}]]]){
 panels.clear()
 g.pl={ei:0,t:0,R:{ev}}
 Object.assign(g.src[0],{spd:24,beta:.31,ay,steerA:steer})
 for(const e of ev)panels.ev(e,g)
 for(let i=0;i<90;i++)panels.step(1/60,g)
 assert.equal(panels.seq.length+panels.fx.length,0)
}
console.log('No pages are cut into the replay')

// A finish is inked once. Later finish-camera motion must not overwrite it.
panels.clear()
panels.on=2
g.state='finish'
panels.finish(g)
const mark=captures.length
panels.step(.12,g)
panels.tiles(g)
panels.step(.25,g)
panels.tiles(g)
assert.equal(captures.length,mark+1)
panels.step(.51,g)
assert.equal(panels.seq.length,0)
console.log('Finish exposure frozen and released')

// Whoever is drawn: both eyes stay inside the strip that is cut into the
// drive, from the top of the open lid to the bottom one, all the way through.
for(const id of['tsubame','shihu','kitsune','mikado','rusa','okami','']){
 let item
 const cut=Object.assign(Object.create(Panels.prototype),{
  v:{r:{setRenderTarget(){}}},M:{draw([it]){item=it}},
  eyeId:id,eyeR:id?{}:null,fx:[],sq:Array.from({length:8},()=>({}))
 })
 for(const row of [1,2])for(const duel of [-1,0])for(let f=0;f<=90;f++){
  cut.seq=[{kind:'eyes',shot:1,wide:1,row,duel,t:f/60,end:1.5,poly:[0,0,1,0,1,1,0,1]}]
  cut.draw(g,856,406)
  const centre=.5-item.pan[1],half=.5/item.zoom
  assert.ok(centre-half>=-.02&&centre+half<=1.09,id+' shows more than was drawn')
  assert.ok(Math.abs(centre-item.lids[2])<half-.12,id+' eyes leave the panel')
 }
}
console.log('Both eyes of everybody stay inside the driving shot')

// Check the whole animated footprint, not only its centre.
for(const [w,h] of [[640,360],[920,414],[1180,820],[2048,922]]){
 for(const side of [-1,1])for(const spin of [-.38,-.21,0,.17,.38])for(const factor of [.7,1,1.45]){
  const cs=Math.cos(spin),sn=Math.sin(spin)
  const [x,y,W,H]=fitCabinWord((.5+side*.307)*w,.325*h,w*.36*factor,w*.13*factor,cs,sn,w,h)
  assert.ok(W>70&&H>22)
  for(const a of [-.5,.5])for(const b of [-.5,.5]){
   const u=(x+a*W*cs-b*H*sn)/w,v=(y+a*W*sn+b*H*cs)/h
   assert.ok(u>.016&&u<.984&&(side<0?u<.326:u>.674))
   assert.ok(v>(side<0?.294:.321)&&v<(side<0?.489:.465))
  }
 }
}
