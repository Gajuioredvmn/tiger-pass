// 衣櫃：六個人每一件都穿得上，換回自己的就跟原來一模一樣；換掉外衣以後不會再去扶看不到的報袋、圍裙
// Every garment on its owner: the body stays one closed set of sections, joints never move, and his own clothes come back as the very same figure.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const ROOT=new URL('../',import.meta.url)
globalThis.fetch=async u=>{try{return new Response(readFileSync(new URL(String(u).split('?')[0],ROOT)))}catch{return new Response('',{status:404})}}
const M=await import('../js/driver-model.js'),W=await import('../js/wardrobe.js'),{repertoire}=await import('../js/acting-book.js')
let n=0
for(const id of W.WHO){
 const base=await M.loadActor(id),own=W.original(id),h=base.body.attributes.position.count
 assert(base,id)
 for(let k=0;k<6;k++)for(const l of [[k%4,k,own[2]],[(k+1)%4,own[1],k],[(k+2)%4,k,(k+3)%6],[0,(k+1)%6,5],[3,k,4]]){
  const a=await M.wear(id,l),b=a.body,c=b.attributes.position.count,ix=b.index.array
  if(W.same(l,own)){assert.equal(a,base);continue}
  assert.deepEqual(a.costume,l)
  for(const[name,q]of Object.entries(b.attributes))assert.equal(q.array.length,c*q.itemSize,id+l+name)
  let top=0;for(const i of ix)if(i>top)top=i
  assert(top<c,id+' '+l+' index');assert.equal(ix.length%3,0)
  // nobody shrinks, grows or loses a hand: wrists and soles where they were
  const reach=(g,s,i,sign)=>{const[f,m]=g.h.body.spans[s],p=g.body.attributes.position;let v=-1e9;for(let j=f;j<f+m;j++)v=Math.max(v,sign*p.array[3*j+i]);return v/16000}
  assert(Math.abs(reach(a,'arms',1,-1)-reach(base,'arms',1,-1))<.012,id+' '+l+' hands at another height')
  assert(Math.abs(reach(a,'shoes',1,-1)-reach(base,'shoes',1,-1))<.012,id+' '+l+' soles at another height')
  assert.equal(a.joints,base.joints);assert.equal(a.face,base.face)
  if(l[0])assert(!a.h.body.spans.carry,id+' still carries something over a new top')
  for(const near of [false,true]){const f=new M.Figure(a,{},near);f.redress(base);assert.equal(f.actor,base);f.dispose()}
  n++}
 assert.equal(await M.wear(id,own),base,id+' did not get his own clothes back');assert.equal(base.body.attributes.position.count,h)
 for(const list of Object.values(repertoire(id,2)))for(const a of list)for(const line of a.hands)for(const k of line)assert(!['strap','bag','apron'].includes(k),id+' reaches for '+k)
}
console.log('looks tried on',n)
