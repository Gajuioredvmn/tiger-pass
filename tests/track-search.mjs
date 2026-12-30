// A folded mountain road may be closer on a different bend. A search
// hint may speed up the lookup but must never change the chosen sample.
import assert from 'node:assert/strict'
import {Track,trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {packed} from './foot-scene.js'
let queries=0
function reference(t,x,z){
 let d=Infinity,at=0
 for(let i=0;i<=t.L;i+=4){
  const r=(t.x[i]-x)**2+(t.z[i]-z)**2
  if(r<d){d=r;at=i}
 }
 return at
}
for(const id of ['suhua','tp','nfa']){
 const t=trackFromPack(await packed(TRACKS[id].dir+'world.png'))
 const check=(x,z)=>{
  const bi=reference(t,x,z)
  assert.deepEqual(t.locateFull(x,z,{}),t.locate(x,z,bi,{}),id+' at '+[x,z])
  assert.equal(t.nearest_,bi)
  queries++
 }
 for(let i=0;i<1100;i++){
  const s=(i*3947.239)%t.L,d=Math.sin(i*19.77)*68
  const a=t.pos(s,d)
  check(a.x,a.z)
  const u=Math.floor(s/4)*4,v=u+4
  if(v<=t.L)check(.5*(t.x[u]+t.x[v]),.5*(t.z[u]+t.z[v]))
 }
}
for(const n of [2,4,5,63,64,65,67,68,69,128,129,131,132,283]){
 const t={x:new Float32Array(n),z:new Float32Array(n),L:n-1,locate:(x,z,i)=>i}
 for(let i=0;i<n;i++)t.x[i]=i
 for(let i=0;i<=n;i++){
  for(const x of [n-i,i])assert.equal(Track.prototype.locateFull.call(t,x,0),reference(t,x,0))
  queries+=2
 }
}
console.log(queries,'road queries match the original exhaustive search including ties and short end blocks')
