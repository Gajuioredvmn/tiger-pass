// Every part in the workshop does what its line on the work order says, on every car, by a clear margin; the standard parts change nothing.
import assert from 'node:assert/strict'
import {CARS,TUNE,TUNE_DEF,FEEL,buildSpec} from '../js/cars.js'
import {programme,bench,STOCK} from '../js/bench.js'
import {HD,hand} from '../js/drive.js'

const run=(id,t,mode)=>{const g=programme(id,t,mode);let r;do r=g.next();while(!r.done);return r.value}
assert.deepEqual(Object.keys(TUNE),Object.keys(TUNE_DEF));assert.deepEqual(Object.keys(FEEL),Object.keys(TUNE))
for(const k in TUNE){assert.equal(TUNE[k].o.length,3);assert(!FEEL[k][TUNE_DEF[k]],k+': the standard part has a feel of its own');for(const f of FEEL[k])for(const q in f||{})assert(q in HD,k+'.'+q)}
// a car on standard parts is the car she was, and an old save without the new parts is a car on standard parts
for(const id in CARS){assert.deepEqual(buildSpec(id),buildSpec(id,{engine:0,final:0,susp:1,brake:1,tire:0,diff:1,weight:0,aero:0}));assert.deepEqual(hand(buildSpec(id)),{...HD,...CARS[id].hd})}
assert.deepEqual(hand(buildSpec('tsubame')),HD)
// the original is not touched by building tuned copies
{const a=JSON.stringify(CARS);for(const id in CARS)buildSpec(id,{kit:2,tire:2,diff:2,weight:2});assert.equal(JSON.stringify(CARS),a)}

// what each one is for: [figure, how much of it at least, in per cent; negative = it has to get smaller]
const WHAT={
 engine:[,[['top',2],['pull',-1.5]],[['exit',-1.5],['top',-9,1]]],
 pipe:[,[['pull',-2]],[['pull',-2.5],['top',-1,9]]],
 final:[,[['exit',-6],['top',-20,.5]],[['exit',6]]],
 susp:[[['turn',-7],['swing',10]],,[['turn',3],['swing',-4.5]]],
 brake:[[['brake',-3],['angle',-3]],,[['brake',4],['angle',3],['loss',4]]],
 tire:[,[['grip',4],['brake',-3],['loss',12]],[['grip',-4],['brake',3],['loss',-8]]],
 diff:[[['turn',3],['keep',-25]],,[['turn',-4],['keep',-1,99]]],
 weight:[,[['pull',-1.5],['brake',-1]],[['pull',-3],['brake',-2.5]]],
 aero:[,[['grip',.8]],[['grip',2],['pull',3]]],
 kit:[,[['pull',-1]],[['grip',3],['pull',2]]],
}
let n=0
for(const id in CARS){const b=STOCK[id];for(const k in WHAT)WHAT[k].forEach((w,i)=>{if(!w)return;const q=run(id,{[k]:i},'expert');n++;for(const[m,lo,hi]of w){const d=(q[m]/b[m]-1)*100;const ok=hi!==undefined?d>=lo&&d<=hi:lo<0?d<=lo:d>=lo;assert(ok,`${CARS[id].name} ${TUNE[k].n} ${TUNE[k].o[i][0]}: ${m} ${d.toFixed(1)} %, wanted ${lo}${hi!==undefined?'…'+hi:''}`)}
 // and nothing may break the car: she still stops, slides and comes back
 for(const m in q)assert(Number.isFinite(q[m]),id+k+i+m);assert(q.angle<75,`${id} ${k} ${i} spins: ${q.angle}`)})}
// all the wildest parts at once: the tail goes far, and still nobody goes round
for(const id in CARS)for(const mode of['normal','expert']){const q=run(id,{engine:1,pipe:2,brake:2,tire:2,diff:2,weight:2,kit:1},mode);assert(q.angle<78,`${id} ${mode} everything loose: ${q.angle.toFixed(0)}°`);assert(q.brake<95)
 const r=run(id,{brake:0,tire:1,diff:0,aero:2,kit:2,susp:2},mode);assert(r.grip>STOCK[id].grip*1.09&&r.brake<STOCK[id].brake*.93,id+' everything tight')}
// the wide body is wider for the barriers too
assert(Math.abs(buildSpec('okami',{kit:2}).W-buildSpec('okami').W-.08)<1e-9)
assert(bench('mikado',{pipe:2}).pull<STOCK.mikado.pull)
console.log('Parts passed:',n,'fitted and driven')
