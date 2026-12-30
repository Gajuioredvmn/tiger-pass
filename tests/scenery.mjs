import assert from 'node:assert/strict'
import {QUAL,View} from '../js/view.js'
import {TRACKS} from '../js/tracks.js'

// Follow the same chunk through the detail transition in both directions.
// Hysteresis keeps camera vibration from making the geometry alternate.
for(const kit of Object.values(TRACKS))for(const q of Object.values(QUAL)){
 const make=()=>({userData:{o:[0,0,0],r:5,g:['near','far']}})
 const road=make(),strip=make(),land=make(),prop=make()
 const group=m=>({children:[m]})
 const scene={kit,q,world:{g:{road:group(road),strip:group(strip),terrain:group(land)}},
  props:{group:group(prop)},cam:{position:{x:0,y:0,z:0},fov:60},post:{h:390}}
 const move=x=>{scene.cam.position.x=x;View.prototype.cull.call(scene)}
 for(const [mesh,distance] of [[land,95],[strip,150],[road,215]]){
  move(distance+20)
  assert.equal(mesh.geometry,'far')
  move(distance+4)
  assert.equal(mesh.geometry,'near')
  move(distance+10)
  assert.equal(mesh.geometry,'near')
  move(distance+20)
  assert.equal(mesh.geometry,'far')
 }
 for(const [mesh,end] of [[road,kit.rf||950],[strip,kit.sf||950],[prop,q.prop]]){
  move(end+4)
  assert(mesh.visible)
  move(end+6)
  assert(!mesh.visible)
 }
}
console.log('Scenery draw bounds and detail transitions OK across all routes and quality presets')
