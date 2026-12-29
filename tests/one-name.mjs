// The workshop and the pictures of the shops in a town once had the
// same name in the view: after a drive through Taipei the shutter of
// the workshop stayed shut. A field that holds a room of the game is
// set in one place only.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const s=await readFile(new URL('../js/view.js',import.meta.url),'utf8')
const set=[...s.matchAll(/this\.shop\s*=(?!=)\s*([^;,)]{0,14})/g)].map(m=>m[1])
assert.deepEqual(set,['new Shop(this'])
assert.equal([...s.matchAll(/this\.goods\s*=(?!=)/g)].length>0,true)
console.log('One name for the workshop, another for the shelves of the town')
