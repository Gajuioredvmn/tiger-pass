import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {CARS} from '../js/cars.js'
import {routeBends,guide,Navigator} from '../js/navigation.js'
const load=async name=>{
 const bytes=await readFile(new URL('../'+name,import.meta.url))
 return parsePack(await fetchBuf('data:image/png;base64,'+bytes.toString('base64')))
}
const ctx=new Proxy({},{get(o,k){return o[k]??((...args)=>{
 for(const x of args)if(typeof x==='number')assert(Number.isFinite(x))
})}})
const nav=new Navigator({getContext:()=>ctx})
for(const id of Object.keys(CARS)){
 const cab=await load('data/cab/'+id+'.png')
 const l=cab.h.parts.live,ix=cab.get(l.i),tag=cab.get(l.k),uv=cab.get(l.u)
 const v=ix.filter(i=>tag[4*i]===9)
 assert.equal(v.length,6)
 assert.equal(new Set(v).size,4)
 for(const i of v)for(const c of [0,1])assert([0,1].includes(uv[2*i+c]*l.us))
 assert.equal(cab.h.nav,['tsubame','mikado','okami'].includes(id)?'phone':'dash')
}
const seen=new Set()
for(const k of Object.getOwnPropertyNames(TRACKS).map(id=>TRACKS[id])){
 const dir=k.dir
 if(seen.has(dir))continue
 seen.add(dir)
 const tr=trackFromPack(await load(dir+'world.png')).dress(k)
 for(const t of [tr,tr.flip()]){
  const cues=routeBends(t)
  assert.equal(routeBends(t),cues)
  assert(cues.length>=2)
  for(const b of cues){
   assert(b.start>=t.start&&b.until>b.start&&b.until<=b.end)
   assert(Math.sign(t.th_(b.end)-t.th_(b.start))===b.sign)
   const q=guide(t,b.start)
   assert.equal(q.side,b.sign)
   assert.equal(q.distance,0)
  }
  for(let s=0;s<t.L;s+=.73){
   const q=guide(t,s)
   assert(q.distance<=q.left&&q.distance>=0)
   assert.equal(q.finished,s>=t.finish)
  }
  nav.mount('rusa',false)
  const c={tr:t,s:t.start,psi:t.th_(t.start)}
  assert(nav.update(c,0))
  assert(!nav.update(c,1))
  c.s+=4
  assert(nav.update(c,1))
  c.s+=2
  assert(!nav.update(c,1.02))
  c.s=t.finish
  assert(nav.update(c,1.03))
  c.s=t.start
  assert(nav.update(c,0))
  nav.mount('tsubame',true)
  assert(nav.update(c,0))
  assert(nav.update({},1))
  assert(!nav.update({},1.1))
  // Both orientations need a distinct in-bend cue. The subsequent bend
  // must replace it on exit, even when the player scrubs backwards.
  const labels=[]
  ctx.fillText=s=>labels.push(s)
  const show=(s,clock)=>{
   labels.length=0
   assert(nav.update({tr:t,s,psi:t.th_(s)},clock))
   return labels[0]
  }
  const b=cues.find((q,i)=>cues[i+1]?.start-q.until>2)
  assert(b)
  for(const id of Object.keys(CARS)){
   nav.mount(id,['tsubame','mikado','okami'].includes(id))
   assert.equal(show(b.start,0),'彎中')
   assert.match(show(b.until,1),/^[1-9].*m$/)
   assert.equal(show((b.start+b.until)*.5,.5),'彎中')
   assert.equal(show(t.finish,3),'FINISH')
  }
  delete ctx.fillText
  console.log(k.id,t.up?'reverse':'forward',cues.length,'bends,',cues.filter(q=>q.hairpin).length,'hairpins')
 }
}
console.log(seen.size,'routes; six live navigation units passed')

// When the port is open the free road heading follows the chassis and
// its s can be beyond L. Reuse the landscape, drop finish flags and track XZ.
{
 const {Chart}=await import('../js/chart.js')
 const {Ground,lie,hand}=await import('../js/open.js')
 const k=TRACKS.nfa,t=trackFromPack(await load(k.dir+'world.png')).dress(k)
 const land=new Ground(await load(k.dir+'ground.png'))
 lie(t,land)
 const saved={document:globalThis.document,Path2D:globalThis.Path2D}
 let canvases=0
 const labels=[]
 const scale=[]
 try{
  globalThis.Path2D=class {moveTo(){}lineTo(){}}
  globalThis.document={createElement(name){
   assert.equal(name,'canvas');canvases++
   const layer={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}}
   return {getContext:()=>layer}
  }}
  ctx.fillText=v=>labels.push(v)
  ctx.scale=(x,y)=>{assert(Number.isFinite(x));assert.equal(x,y);scale.push(x)}
  const hud=new Chart(t),side=t.P[1][0]+10,u=t.pos(side,0)
  const c={s:side,x:u.x,z:u.z,d:0,spd:10,psi:t.th_(side)}
  c.tr=hand(t,c)
  assert(side>t.L)
  for(const id of Object.keys(CARS)){
   nav.mount(id,['tsubame','mikado','okami'].includes(id))
   labels.length=0
   c.rev=false
   assert(nav.update(c,0))
   assert(!nav.update(c,.11))
   assert.equal(nav.chart.c,hud.c)
   assert.equal(nav.chart.small,hud.small)
   assert(!labels.includes('FINISH')&&!labels.includes('R'))
   c.x+=2.2
   assert(!nav.update(c,.04))
   assert(nav.update(c,.12))
   assert.equal(nav.x,c.x)
   assert(!nav.update(c,.25))
   c.rev=true
   assert(nav.update(c,.26));assert.equal(labels.at(-1),'R')
   c.rev=false
   lie(t.flip(),land)
   c.tr=hand(t.flip(),c)
   assert(nav.update(c,.27))
   assert.equal(nav.chart.big,hud.big)
   c.psi+=Math.PI*2
   assert(!nav.update(c,.38))
   c.tr=hand(t,c);c.z+=1
   assert(nav.update(c,0))
  }
  assert.equal(canvases,1,'only one terrain raster')
  assert(scale.length>=30)
  console.log('open chart: side roads, reverse and off-road movement passed')
 }finally{
  for(const [k,v]of Object.entries(saved))if(v===undefined)delete globalThis[k];else globalThis[k]=v
 }
}
