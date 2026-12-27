// The way round Taiwan (js/people.js): eight places in a ring, no road leads nowhere, and whoever turns round comes back to where he was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {RING,PEOPLE,HOLE,next} from '../js/people.js'
import {TRACKS} from '../js/tracks.js'
import {CARS} from '../js/cars.js'
const at=p=>new URL('../'+p,import.meta.url)
for(const[id]of RING){assert(TRACKS[id],id);const K=TRACKS[id];for(const k of['n','km','turns','sh','tod','ac'])assert(K[k],id+' has no '+k);assert(existsSync(at(K.dir+'world.png')),id+': its road is there')}
for(const up of[0,1]){let id=RING[0][0],u=up,seen=[];for(let i=0;i<RING.length;i++){seen.push(id);const N=next(id,u?0:1);assert(N&&TRACKS[N.n],id);
  // turn round right behind the crossing: the road one came from, driven the other way
  const B=next(N.n,N.up?1:0);assert.equal(B.n,id,`${N.n}: back to ${id}`);assert.equal(!!B.up,!u,`${id}: against the way one came`);id=N.n;u=N.up?1:0}
 assert.equal(id,RING[0][0],'the ring is closed');assert.equal(new Set(seen).size,RING.length,'every place once');console.log(up?'counter-clockwise':'clockwise',seen.map(q=>TRACKS[q].n).join(' > '))}
for(const p of PEOPLE){assert(CARS[p.car],p.id+' has a car');for(const f of['','_i'])assert(existsSync(at(`tex/cast/${p.id}${f}.webp`)),p.id+f)}
assert.equal(new Set(PEOPLE.map(p=>p.car)).size,6,'six people, six cars')
for(const id in HOLE)assert.equal(HOLE[id].length,2)
const z=JSON.parse(await readFile(at('data/sizes.json')));if(z['data/tp/world.png'])assert(Object.keys(z).filter(f=>f.startsWith('data/isle/')).length>=6,'the map is counted as well')
