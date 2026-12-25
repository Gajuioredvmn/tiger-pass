import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'

const data=name=>readFile(new URL('../data/'+name,import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await data('world.png')).toString('base64'))))
const line=new Line(track,JSON.parse(await data('line.json')))
const race=new Race(track,line,{car:'tsubame',rival:'kitsune',mode:'normal'})
const initial=race.p.s
for(const st of [-1,1,0]){
 for(let i=0;i<120;i++)race.step(DT,{st,thr:0,brk:0,hb:0})
 assert.equal(Math.sign(race.p.steerA),st)
 assert.ok(Math.abs(race.p.s-initial)<.1)
}
