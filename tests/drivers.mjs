import assert from 'node:assert/strict'
import {actor,mood,cue} from '../js/rival-cut.js'
import {RIVALS} from '../js/story.js'
const car={s:50,brk:0,spd:33,beta:0,steerA:0}
const g={race:{time:90},state:'replay',pl:{t:1.5},rec:{start:3,end:90},src:[{s:20},car],v:{panels:{on:2,seq:[],fx:[]}}}
const styles=new Set()
for(const {car:id} of RIVALS){
 g.rv=id
 const profile=actor(g)
 styles.add(profile.style)
 console.log(profile.name)
 if(id==='okami'||id==='rusa')assert.equal(cue(g),undefined)
 else assert.equal(cue(g)[0],'start')
 assert.ok(mood(g).free)
}
assert.equal(styles.size,6)
g.rv='tsubame'
g.pl.t=8.4
car.s=25
assert.equal(cue(g),undefined)// on the road the replay stays a film: the drawings are in the comic
g.v.panels.busy=true
assert.equal(cue(g),undefined)
g.v.panels.busy=false
g.v.panels.on=-1
assert.equal(cue(g),undefined)
g.v.panels.on=2
car.s=68
car.brk=1
assert.equal(cue(g),undefined)
car.brk=0
g.pl.t=88
assert.equal(cue(g)[0],'end')
g.pal={}
assert.equal(actor(g),null)
assert.equal(cue(g),undefined)
g.pal=null
g.src[0].spd=24
car.s=27
assert.ok(mood(g).pullingAway)
assert.equal(mood(g).pressure,0)
g.src[0].spd=36
assert.ok(mood(g).pressure>0)
g.state='race'
assert.equal(cue(g),undefined)
g.state='grid'
g.stT=1.43
assert.equal(cue(g)[0],'start')
g.state='coast'
assert.equal(cue(g)[0],'end')
