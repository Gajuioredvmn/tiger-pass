// The lights, wheels and cockpit share material tables with the rest of the fleet.
// Check referenced faces (a pack can still contain unused factory vertices).
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {CARS,WHEELS} from '../js/cars.js'
import {rimOption,PAGE} from '../js/garage.js'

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
const factory={tsubame:[0,8],kitsune:[2,5],okami:[1,5],shihu:[4,14],mikado:[2,5],rusa:[3,6]}
const stamps=new Set()
for(const id of Object.keys(CARS)){
 const car=await parts('cars',id),cab=await parts('cab',id)
 const carParts=car.h.cars[id]
 const {body,glass}=carParts
 function checked(mesh){
  const m=materials(car,mesh)
  for(const v of m)assert(v<66||v>73,`${id} uses road service material ${v}`)
  return m
 }
 for(const mesh of glass)checked(mesh)
 for(const [j,mesh] of body.entries()){
  const m=checked(mesh)
  if(j>1)continue
  const extras=id==='okami'?[98,99,106]:[117,118]
  for(const k of [96,100,102,107,108,110,111,112,...extras])assert(m.has(k),`${id} LOD ${j} missing fixture ${k}`)
 }
 const [stock,spokes]=factory[id]
 for(const [j,style] of WHEELS.entries()){
  const {name,path}=rimOption(id,j)
  assert(name&&path&&!/NaN|undefined/.test(path))
  if(j===stock){
   assert.equal(path.split('M').length-1,spokes*(id==='shihu'?1:2),id)
   stamps.add(path)
  }else{
   assert.equal(name,style)
   assert.equal(path,PAGE.RIMS[j])
  }
  const rims=carParts['wheel'+j]
  assert.equal(rims.length,2)
  for(const layer of rims){
   const m=checked(layer)
   for(const k of [113,114,115,116])assert.equal(m.has(k),j===stock,`${id} rim ${j} finish ${k}`)
   if(j===stock)for(const k of [36,37])assert(m.has(k),`${id} missing tyre ${k}`)
  }
 }
 const screen=materials(cab,cab.h.parts.live,true)
 assert.equal(screen.has(8),id==='okami',`${id} boost display`)
}
assert.equal(stamps.size,6)
console.log('Six lamp and trim sets, all 30 wheel options and live instruments passed')
