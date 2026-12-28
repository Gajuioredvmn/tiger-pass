// 平路上每個人用自己的方式讓手休息，而且會換；要用到手的時候馬上回到方向盤
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Cabin} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'
import {WAYS,wayAt} from '../js/at-ease.js'
const read=f=>readFileSync(new URL('../data/'+f,import.meta.url))
const pack=parsePack(await fetchBuf('data:image/png;base64,'+read('cabin.png').toString('base64')))
const ids=Object.keys(WAYS);assert.equal(ids.length,6)
const known=ids.map(id=>wayAt(id,14).slice(1).join());assert.ok(new Set(known).size>=5,'each has a habit of his own '+known)
const bend=(c,s)=>{const m=c.p['hand'+s].matrix.elements,a=c.p['sl'+s].material.uniforms.pickupArm.value.elements;return new Vector3(m[8],m[9],m[10]).angleTo(new Vector3(a[3]-a[0],a[4]-a[1],a[5]-a[2]))*57.3}
const off=(c,s)=>{const p=new Vector3().setFromMatrixPosition(c.p['hand'+s].matrix).applyMatrix4(c.U.rimInv.value);return Math.hypot(Math.hypot(p.x,p.y)-c.h.RR,p.z)}
for(const id of ids)for(const fps of[30,60]){
 const dt=1/fps,c=new Cabin({},pack,{}),car={sp:{id},spd:11,calm:1,steerA:0,ax:0,ay:0,beta:0,r:0,brk:0,thr:.3}
 const step=(t,o={})=>{Object.assign(car,{ay:0,brk:0},o);c.pose({car,habit:id,steer:o.steer||0,ax:car.ax,ay:car.ay,a:0,b:0,reach:o.reach||0,dt,driveTime:t,roam:true,posture:seatMotion(car,t,dt)})}
 const seen=new Set();let last=null,worst=0,t=14
 for(let i=0;i<110*fps;i++,t+=dt){
  step(t);const g=c.easing,L=off(c,'L'),R=off(c,'R')
  assert.ok(Math.min(L,R)<.004,`${id} nobody holds the wheel ${t.toFixed(2)} ${L.toFixed(3)} ${R.toFixed(3)}`)
  worst=Math.max(worst,bend(c,'L'),bend(c,'R'))
  const now=['L','R'].map(s=>new Vector3().setFromMatrixPosition(c.p['hand'+s].matrix));if(last)now.forEach((p,k)=>assert.ok(p.distanceTo(last[k])<4.2*dt,`${id} a hand jumps ${t.toFixed(2)} ${(p.distanceTo(last[k])/dt).toFixed(1)}`));last=now
  if(g.lap>.99)seen.add('lap');if(c.reach>.99)seen.add('knob');if(c.lean>.99)seen.add('sill');if(g.sag[0]<-.4)seen.add('low');if(L<.004&&R<.004&&!g.sag[0]&&!g.sag[1])seen.add('both')}
 assert.ok(seen.size>=3,id+' never changes '+[...seen]);assert.ok(worst<56,id+' folded wrist '+worst.toFixed(0))
 // the road wants him back, whatever he was doing: a bend, the brake, a gear
 for(const w of WAYS[id]){let k=14;while(wayAt(id,k)!==w)k+=.5;for(const o of[{steer:.8,ay:4},{brk:.7,ax:-6}]){for(let i=0;i<5*fps;i++)step(k+i*dt*.9);const g=c.easing;let q=k+5;for(let i=0;i<Math.round(.62*fps);i++,q+=dt)step(q,o)
  assert.ok(off(c,'L')<.004&&off(c,'R')<.03&&g.lap===0,`${id} ${w.slice(1,3)} hands late ${off(c,'L').toFixed(3)} ${off(c,'R').toFixed(3)} ${g.lap.toFixed(2)}`)}}
 if(fps===60)console.log(id,[...seen].join(' '),'wrist',worst.toFixed(0))}
// a pass driven in earnest: both hands stay where they are
{const c=new Cabin({},pack,{}),car={sp:{id:'rusa'},spd:26,calm:0,steerA:0,ax:0,ay:0,beta:0,r:0,brk:0,thr:1};for(let i=0;i<900;i++){car.ay=i%200<60?6:0;c.pose({car,habit:'rusa',steer:0,ax:0,ay:car.ay,a:0,b:0,reach:0,dt:1/60,driveTime:14+i/60,roam:true,posture:seatMotion(car,14+i/60,1/60)});assert.equal(c.easing.lap,0)}}
console.log('Six ways of resting, one hand always on the wheel, back in time OK')
