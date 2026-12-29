// Compare the real cast in metres. A screenshot by itself conflates
// shorter people, hats, a perspective gap, and a differently scaled rig.
import assert from 'node:assert/strict'
import {packed,streetView,ids} from './foot-scene.js'
import {fitTown,townCut} from '../js/town-fit.js'

function span(values){
 assert.ok(values.length>1)
 return Math.max(...values)-Math.min(...values)
}
const drivers=[]
for(const id of ids){
 const {actor:a}=await streetView(id)
 const face=a.face.attributes.position,p=a.body.attributes.position
 const shoulders=[],head=[]
 for(let j=0;j<face.count;j++)head.push(face.getZ(j)*1e-5)
 for(let j=0;j<p.count;j++)if(Math.abs(p.getY(j)/16000-a.joints[8][0].y+.04)<.015)shoulders.push(p.getZ(j)/16000)
 const h=a.centre.y+a.crown
 drivers.push({id,h,head:span(head)/h,shoulders:span(shoulders)/h})
}
const amin=drivers.find(d=>d.id==='tsubame')
const limits=key=>[Math.min(...drivers.map(v=>v[key])),Math.max(...drivers.map(v=>v[key]))]
const [small,big]=limits('head'),[narrow,wide]=limits('shoulders')
const source=await packed('data/crowd.png')
const originals=source.h.a.flatMap(a=>a.l.map(m=>[m.p,source.get(m.p).slice()]))
const town=fitTown(source)
assert.equal(town,fitTown(source))
assert.equal(town,fitTown(town))
let adults=0,seated=0,driversOnBikes=0,children=0,checks=0
for(const a of source.h.a){
 const [w,h,,drop]=townCut(a.n)
 const riding=a.n.startsWith('ride'),sitting=a.n.startsWith('sit')
 const animal=/^(dog|cat)/.test(a.n),child=a.n==='child'
 for(const m of a.l){
  const p=town.get(m.p),g=town.get(m.g),src=source.get(m.p),k=m.sc
  assert.equal(p.length,src.length)
  if(animal){
   assert.deepEqual(p,src)
   assert.deepEqual(townCut(a.n),[1,1,1,0,0,0,0])
   continue
  }
  const head=[],shoulders=[]
  let low=Infinity,top=-Infinity,oldTop=-Infinity
  for(let i=0;i<p.length;i+=4){
   const x=p[i]*k,y=p[i+1]*k,z=p[i+2]*k,b=g[i]
   assert.equal(src[i+1],p[i+1],'keep heel, seat and joints at their original level')
   assert.equal(src[i+3],p[i+3],'ink and material')
   if(b===5){
    assert.equal(p[i],src[i],'the shader fits the head once, after face coordinates')
    assert.equal(p[i+2],src[i+2])
    if(p[i+3]<=2)head.push(x*w)
   }
   if(b<5&&Math.abs(y-a.ja[0]+.05)<.024)shoulders.push(x)
   if(sitting&&y<a.ja[0]-.36||riding){
    assert.equal(src[i],p[i])
    assert.equal(src[i+2],p[i+2])
   }
   assert.ok(Math.abs(x)<1.4&&Math.abs(z)<1.4,a.n)
   low=Math.min(low,y)
   top=Math.max(top,b===5?(y-a.head[1])*h+a.head[1]-drop:y)
   oldTop=Math.max(oldTop,y)
   checks++
  }
  assert.ok(Math.abs(top-oldTop)<.026,a.n+' crown')
  if(m!==a.l[0])continue
  if(riding){driversOnBikes++;continue}
  if(sitting){seated++;assert.ok(span(head)>.25&&span(head)<.322,a.n);continue}
  if(child){children++;assert.ok((top-low)*.72<1.3&&span(head)/(top-low)>amin.head);continue}
  adults++
  const stature=top-low,face=span(head)/stature,shoulder=span(shoulders)/stature
  assert.ok(face>=small&&face<=big+.009,[a.n,'head',face,small,big].join(' '))
  assert.ok(shoulder>=narrow-.004&&shoulder<=wide+.004,[a.n,'shoulders',shoulder,narrow,wide].join(' '))
  if(['grandpa','fishman','fishwife'].includes(a.n)){
   assert.ok(Math.abs(face/amin.head-1)<.075,a.n+' head compared with A-Ming')
   assert.ok(Math.abs(shoulder/amin.shoulders-1)<.17,a.n+' shoulder compared with A-Ming')
  }
 }
}
for(const [key,old] of originals)assert.deepEqual(source.get(key),old)
assert.deepEqual([adults,seated,driversOnBikes,children],[14,6,4,1])
console.log('Town fit:',drivers.length,'drivers,',adults,'standing adults,',seated,'seated,',driversOnBikes,'riders,',children,'child,',checks,'vertices; original crowd intact')
