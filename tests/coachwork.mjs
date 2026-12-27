// The lights, wheels and cockpit share material tables with the rest of the fleet.
// Check referenced faces (a pack can still contain unused factory vertices).
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {CARS} from '../js/cars.js'

const parts=async (kind,id)=>{
 const data=await readFile(new URL(`../data/${kind}/${id}.png`,import.meta.url))
 return parsePack(await fetchBuf('data:image/png;base64,'+data.toString('base64')))
}
function materials(pack,mesh,live=false){
 const ix=pack.get(mesh.i),p=pack.get(mesh.p),ch=live?pack.get(mesh.k):p
 assert.equal(ix.length,3*mesh.t)
 assert.equal(p.length,ch.length)
 const set=new Set()
 for(const i of ix){
  assert(i*4+3<p.length)
  set.add(ch[4*i+(live?0:3)])
 }
 return set
}
for(const id of Object.keys(CARS)){
 const car=await parts('cars',id),cab=await parts('cab',id)
 const {body,wheel1,glass}=car.h.cars[id]
 for(const mesh of [...body,...glass,...(wheel1||[])]){
  const m=materials(car,mesh)
  for(const v of m)assert(v<66||v>73,`${id} uses road service material ${v}`)
  if(id!=='okami')continue
  if(mesh===body[0]||mesh===body[1]){
   for(const k of [96,98,99,100,106,108,110,111,112])assert(m.has(k),`missing GT lamp ${k}`)
  }
  if(wheel1.includes(mesh))for(const k of [36,37,113,114,115,116])assert(m.has(k),`missing casting or tyre ${k}`)
 }
 const screen=materials(cab,cab.h.parts.live,true)
 assert.equal(screen.has(8),id==='okami',`${id} boost display`)
}
console.log('Six passenger car packs, GT lights, alloys and live display passed')
