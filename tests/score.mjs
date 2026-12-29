// Playback decisions and audio scheduling with a controllable clock. No
// speakers, network, browser, or compressed-audio decoder required.
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cues,sceneCue,loopRange,Score} from '../js/score.js'
import {Song,STATIONS} from '../js/audio.js'
import {assetURL} from '../js/pack.js'

const bytes=JSON.parse(readFileSync(new URL('../data/sizes.json',import.meta.url)))
const file=k=>'music/'+k+'.mp3'
const buf=k=>({duration:(cues[k].samples+11024)/44100})
let size=0
for(const [key,o] of Object.entries(cues)){
 const path=file(key),url=new URL('../'+path,import.meta.url)
 const length=statSync(url).size
 assert.equal(length,bytes[path])
 size+=length
 const sha=createHash('sha1').update(readFileSync(url)).digest('hex').slice(0,8)
 assert.equal(assetURL(path),path+'?v='+sha)
 assert.ok(length<1e6&&o.beats%4===0&&o.title)
 const b=buf(key)
 for(const delay of [0,1/32000,1/48000,.028,.045]){
  const {start,duration,beat}=loopRange(key,{duration:b.duration+delay})
  assert.ok(start>=.12&&start<=.151&&start+duration<b.duration-.09)
  assert.ok(60/beat>83&&60/beat<174)
  assert.equal(duration,o.samples/44100)
 }
 for(const d of [NaN,.75,b.duration+1,b.duration-.075]){
  assert.throws(()=>loopRange(key,{duration:d}),/Incomplete music/)
 }
}
assert.equal(Object.keys(cues).length,8)
assert.ok(size<6*1024*1024)
assert.equal(STATIONS[0].id,'auto')
assert.ok(STATIONS.some(x=>x.id==='off'))
const base=()=>({
 state:'title',race:{o:{},winner:0},v:{sh:{uNight:{value:0}}},
 cam:{mode:'cockpit'},now:{r:0},stT:0,sinceGo(){return this.stT-3.6}
})
const expectations={
 load:'',title:'start',garage:'start',intro:'start',board:'street',
 race:'duel',grid:'duel',replay:'duel',bust:'dawn',saga:'city',
 lost:'city',finish:'dawn',coast:'dawn',result:'dawn'
}
for(const [state,key] of Object.entries(expectations)){
 const g={...base(),state}
 assert.equal(sceneCue(g),key,state)
 g.v.fw={};assert.equal(sceneCue(g),'',state)
}
{
 const g={...base(),state:'race',ro:{}}
 assert.equal(sceneCue(g),'coast')
 g.v.sh.uNight.value=.5
 assert.equal(sceneCue(g,'city'),'city')
 assert.equal(sceneCue(g,'coast'),'coast')
 g.now.r=.22
 assert.equal(sceneCue(g,'coast'),'coast')
 assert.equal(sceneCue(g,'rain'),'rain')
 g.now.r=0
 g.race.o.rain=true;assert.equal(sceneCue(g),'rain')
 g.race.wx={mode:'auto'};assert.equal(sceneCue(g),'coast')
 g.race.wx={mode:'gale'};assert.equal(sceneCue(g),'rain')
 g.foot={};assert.equal(sceneCue(g),'street')
 g.foot=null;g.hu={};assert.equal(sceneCue(g),'chase')
 g.hu.set=true;assert.equal(sceneCue(g),'city')
 g.hu=null;g.state='result';g.race.winner=1
 assert.equal(sceneCue(g),'city')
}
const flush=()=>new Promise(resolve=>setImmediate(resolve))
function sound(){
 const events=[]
 const ctx={currentTime:0,state:'running',createBufferSource(){
  const src={
   connect(){},disconnect(){},start(t,at){this.t=t;this.at=at},
   stop(t){this.end=t}
  }
  events.push(src)
  return src
 }}
 const G=(value,parent)=>({
  parent,disconnect(){},gain:{
   value,linearRampToValueAtTime(v){this.value=v},
   setValueAtTime(v){this.value=v},cancelScheduledValues(){},
   setTargetAtTime(v){this.value=v}
  }
 })
 return {G,ctx,mus:{},radio:{},ok:true,vol:{music:.55},events}
}
{
 const g=base(),s=sound(),requests=[]
 const sc=new Score(s,async(c,key,signal)=>{
  assert.equal(c,s.ctx)
  requests.push([key,signal])
  return buf(key)
 })
 const at=t=>{s.ctx.currentTime=t;sc.tick(g)}
 async function play(t,key){
  at(t);await flush();at(t+.05);assert.equal(sc.cur.key,key)
 }
 assert.equal(sc.clock(),null)
 await play(0,'start')
 assert.equal(sc.bus.parent,s.mus)
 assert.equal(sc.cur.g.parent,sc.bus)
 assert.ok(sc.cur.src.loop&&sc.cur.src.loopEnd>34)
 g.state='garage'
 at(.24);assert.equal(requests.length,1)
 g.state='race';g.ro={}
 await play(.3,'coast')
 assert.ok(s.events[0].end>s.events[1].t)
 g.now.r=.8;at(2);at(5)
 assert.equal(requests.length,2)
 g.now.r=0;at(5.1);at(9);assert.equal(requests.length,2)
 g.now.r=.8;at(10);await play(13.21,'rain')
 g.foot={};at(15.5);at(15.63);assert.equal(requests.length,3)
 await play(15.82,'street')
 g.foot=null;g.ro=null;g.hu={}
 await play(18,'chase')
 g.hu=null;g.state='grid';g.race.net={goAt:0}
 at(20);await flush();at(21)
 assert.equal(sc.cur.key,'chase')
 g.race.net.goAt=1;g.stT=1.5;at(22)
 let src=sc.cur.src
 assert.equal(sc.cur.key,'duel')
 assert.ok(Math.abs(src.at-src.loopStart-(src.t-22)-g.sinceGo()-cues.duel.go)<1e-6)
 assert.ok(sc.clock().h>0&&sc.clock().t>0)
 g.state='race';at(25);assert.equal(src,sc.cur.src)
 g.stT=0;g.state='grid';at(27)
 assert.notEqual(src,sc.cur.src)
 assert.equal(requests.filter(x=>x[0]==='duel').length,1)
 src=sc.cur.src
 assert.ok(Math.abs(src.at-src.loopStart-(src.t-27)+3.6-cues.duel.go)<1e-6)
 g.stT=.1;at(27.1);assert.equal(src,sc.cur.src)
 g.state='result';s.ctx.state='suspended';at(29)
 assert.equal(sc.cur.key,'duel')
 s.ctx.state='running';await play(30,'dawn')
 s.vol.music=0;at(31)
 assert.equal(sc.cur,null);assert.equal(sc.clock(),null)
 assert.ok(s.events.every(x=>Number.isFinite(x.end)))
}
{
 // The first decode completes after the destination changed twice.
 const requests=[],s=sound(),g=base()
 const sc=new Score(s,(ctx,key,signal)=>new Promise((resolve,reject)=>{
  requests.push({key,signal,resolve,reject})
 }))
 sc.tick(g);g.state='grid';sc.tick(g)
 assert.ok(requests[0].signal.aborted)
 requests[0].resolve(buf('start'));await flush()
 assert.equal(sc.pending.key,'duel')
 assert.equal(sc.cur,null)
 requests[1].resolve(buf('duel'));await flush();sc.tick(g)
 assert.equal(sc.cur.key,'duel')
 g.state='result';sc.tick(g);requests[2].reject(Error('offline'))
 await flush();assert.equal(sc.cur,null)
 s.ctx.currentTime=11;sc.tick(g);assert.equal(requests.length,3)
 s.ctx.currentTime=13;sc.tick(g);assert.equal(requests.length,4)
 sc.stop();assert.ok(requests[3].signal.aborted)
 requests[3].resolve(buf('dawn'));await flush()
 assert.equal(sc.cur,null);assert.equal(sc.pending,null)
}
{
 const original=globalThis.fetch,waiting=[]
 try{
  globalThis.fetch=url=>new Promise((resolve,reject)=>waiting.push({url,resolve,reject}))
  const s=sound(),song=new Song(s),g=base()
  let decodes=0
  s.ctx.decodeAudioData=async()=>{decodes++;return {duration:96}}
  await song.load('off');song.tick(g)
  await song.load('auto');await song.prep();await song.play()
  assert.equal(waiting.length,0)
  const first=song.load('apex').catch(()=>null)
  await song.load('off')
  const last=song.load('apex'),entry=song.fixed
  waiting[0].reject(Error('slow'));await first
  assert.equal(song.fixed,entry)
  waiting[1].resolve(new Response(new Uint8Array(32)))
  await last;await Promise.all([song.prep(),song.prep(),song.play({lead:3.6})])
  assert.equal(decodes,1)
  assert.equal(song.cur.g.parent,s.radio)
  const fixed=song.cur.s
  await song.load('auto')
  assert.ok(fixed.end>0)
  assert.equal(song.fixed,null)
  song.score.load=async(_,k)=>buf(k)
  song.tick(g);await flush();song.tick(g);song.leave()
  assert.equal(song.title(),cues.start.title)
  await song.load('off')
  assert.equal(song.title(),'')
  assert.equal(song.score.cur,null)
 }finally{globalThis.fetch=original}
}
console.log('8 cues,',size,'bytes. Gate, retry, pause, weather, decoded loop ranges, cancellation, radio and mute passed.')
