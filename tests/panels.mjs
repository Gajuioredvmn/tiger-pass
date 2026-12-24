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
