import assert from 'node:assert/strict'
import {Panels} from '../js/panels.js'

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
 assert.equal(panels.seq.find(p=>p.dual).on,Number(t==='passed'))
 panels.evFilm(e,g)
 assert.equal(panels.preview,null)
 assert.equal(panels.seq.length,3)
}
panels.clear()
panels.evFilm({t:'shift',dir:-1,from:4,to:3},g)
assert(panels.seq.find(p=>p.fn==='pedals').o.down)
assert.equal(panels.seq.find(p=>p.fn==='selector').o.a1,-1)
console.log('Replay passes in both directions and downshift panels OK')

// The cockpit cut starts on actual grip, even after a delayed return from
// crossed arms. The ink hand must use the physical selector's coordinates.
const {Game}=await import('../js/game.js')
for(const room of [[.245,.742],[.03,.97]]){
 panels.clear()
 const cabin={reach:0}
 const lever={}
 Object.assign(panels,{room,v:{cabin},M:{D:{},shoot(){},tile(){}}})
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
 cabin.reach=1
 update()
 const [hand,feet]=panels.seq
 assert.equal(hand.fn,'selector')
 assert(Math.min(...hand.poly.filter((v,i)=>i%2===0))>.5)
 assert(Math.max(...feet.poly.filter((v,i)=>i%2===0))<.5)
 panels.tiles(g)
 assert.equal(panels.M.D.a,lever.a)
 assert.deepEqual(panels.fx.map(f=>f.impact),[-1])
 for(let i=0;i<6;i++)update()
 panels.tiles(g)
 assert.deepEqual(panels.fx.map(f=>f.impact),[-1,1])
 cabin.reach=.4
 panels.tiles(g)
 assert(hand.hidden)
 panels.clear()
 c.brk=.9
 panels.step(.016,g)
 assert.equal(panels.seq[0].fn,'brake')
 assert(panels.cx(panels.seq[0].poly)[0]<.5)
 assert.equal(panels.fx[0].impact,-1)
 c.brk=0
}
console.log('Cockpit grip, pedal placement and impact lettering OK')
