// Six cars, six characters: the same scripted hand drives them all over made-up roads (js/bench.js), and what comes out has to differ the way the game says it does.
import assert from 'node:assert/strict'
import {CARS,SAY,buildSpec} from '../js/cars.js'
import {programme,bench,bars,dyno,STOCK} from '../js/bench.js'
import {HD,hand} from '../js/drive.js'

const live=(id,mode)=>{const g=programme(id,{},mode);let r;do r=g.next();while(!r.done);return r.value}
const E={},N={};for(const id in CARS){E[id]=live(id,'expert');N[id]=live(id,'normal');console.log(CARS[id].name.split(' ')[0],Object.entries(E[id]).map(([k,v])=>k+' '+v.toFixed(2)).join('  '),'| bars',bars(E[id]).map(v=>v.toFixed(1)).join(' '))
 // the figures written down for the selection page are still the figures
 for(const k in STOCK[id])assert(Math.abs(STOCK[id][k]-E[id][k])<=Math.max(.02,Math.abs(E[id][k])*.01),`STOCK ${id}.${k}: written ${STOCK[id][k]}, measured ${E[id][k].toFixed(3)}`)
 assert(SAY[id])}
const top=(k,up=true)=>Object.keys(E).sort((a,b)=>up?E[b][k]-E[a][k]:E[a][k]-E[b][k])

// the lightest car is the yardstick the player already knows: nothing about her is bent
assert(!CARS.tsubame.hd);assert.deepEqual(hand(buildSpec('tsubame')),HD)
// what each of the others is for
assert.equal(top('brake',false)[0],'tsubame');assert(E.okami.brake>E.tsubame.brake*1.10,'黑熊 has to brake early')
assert.equal(top('turn')[0],'shihu');assert.equal(top('turn')[5],'okami');assert(E.shihu.turn>E.okami.turn*1.4)
assert.equal(top('angle')[0],'kitsune');assert(E.kitsune.angle>E.tsubame.angle*1.35&&E.kitsune.angle<70,'雲豹 slides widest and does not spin')
assert(E.kitsune.open>E.tsubame.open*1.2,'the throttle holds 雲豹 sideways');for(const id of['shihu','okami'])assert(E[id].open<E.tsubame.open*.9,'the throttle pulls '+id+' straight')/* a little sooner than the others; it used to be .7, and then nobody could slide 黑熊 through a hairpin at all */
for(const id in E)if(id!=='shihu')assert(E.shihu.lift>E[id].lift*2.5,'only 石虎 slides when the throttle shuts')
assert.equal(top('loss',false)[0],'rusa');assert(E.rusa.loss<E.tsubame.loss*.8,'水鹿 keeps her speed in a slide')
assert.equal(top('swing',false)[0],'mikado');assert(N.mikado.swing<N.tsubame.swing*.85,'帝雉 changes sides fastest')
// four bars: any two cars can be told apart by at least one of them, clearly
for(const a in E)for(const b in E)if(a<b){const x=bars(E[a]),y=bars(E[b]);assert(x.some((v,i)=>Math.abs(v-y[i])>1),a+' and '+b+' look the same')}
// tuning is measured the same way, and the power bench reads what the badge says, give or take
assert(bench('kitsune',{engine:1}).pull<E.kitsune.pull);for(const id in CARS){const d=dyno(id,{}),p=Math.max(...d.p.map(q=>q[1]));assert(Math.abs(p/CARS[id].ps-1)<.09,id+' '+p)}
console.log('Six characters passed')
