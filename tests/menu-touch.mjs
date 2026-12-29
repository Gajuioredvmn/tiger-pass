// After a race the driving controls must not lie, unseen, over the menus: they once swallowed every tap on 「出發」
import fs from 'node:fs';import assert from 'node:assert/strict';
import {Night} from '../js/night.js'
const css=fs.readFileSync(new URL('../css/ui.css',import.meta.url),'utf8');
assert.match(css,/#hud:not\(\.on\) #touch,#hud:not\(\.on\) #touch \*\{visibility:hidden!important;pointer-events:none!important\}/);
console.log('Driving controls leave with the driving screen');

// On a first tap the audio engine has to start before the next scene.
// Opening a sheet must keep the map behind it, even after a trip or a
// previous visit to the driver picker. The other two routes need cars.
for(const mode of ['home','pick']){
 for(const action of ['set','how','garage','duel']){
  const calls=[],map=action==='set'||action==='how'
  const night=Object.assign(Object.create(Night.prototype),{
   air:true,mode,was:mode==='home'?'pick':'home',
   I:{leave:()=>calls.push('leave'),enter:()=>calls.push('enter'),look(){}},
   e:{},ui:{show:s=>calls.push(s)},sfx:s=>calls.push(s),
   menu:s=>calls.push(s),pick(){},place(){}
  })
  night.openMenu(action)
  assert.equal(night.air,map)
  assert.equal(night.was,mode)
  assert.deepEqual(calls,map?['tick',action]:['tick','leave',action])
  night.back()
  assert.equal(night.mode,mode)
  assert.equal(night.air,true)
  assert.equal(calls.at(-1),'night')
 }
}
console.log('Settings and help keep the island. Garage and duel switch to cars. All return to the original screen.')
