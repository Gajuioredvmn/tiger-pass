// The comic (js/storyboard.js, js/shots.js, js/lettering.js): one race, one book, and nothing in it twice.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Driver,LEVELS,Line} from '../js/ai.js'
import {TRACKS} from '../js/tracks.js'
import {Recorder,Player,STRIDE} from '../js/replay.js'
import {write,search,cut,LAY,Tape} from '../js/storyboard.js'
import {SHOTS,lens,room} from '../js/shots.js'
import {columns} from '../js/lettering.js'
import {RIVALS} from '../js/story.js'

// ---- the paper: every way to cut a page fills it, and no two pictures touch
for(const name in LAY)for(const j of [[0,0,0,0,0,0,0],[.03,-.03,.02,-.02,.03,.01,-.03]]){
 const A=2.36,P=cut(name,A,.024,j),area=p=>Math.abs(p.reduce((a,[x,y],i)=>{const [u,v]=p[(i+1)%p.length];return a+x*v-u*y},0))/2
 const sum=P.reduce((a,p)=>a+area(p),0)
 assert(sum>A*.90&&sum<=A+1e-6,name+' leaves holes')
 for(const p of P){assert(p.length>=3&&p.length<=6,name);assert(area(p)>A*.05,name+' has a picture too small to read');for(const [x,y] of p)assert(x>=-1e-6&&x<=A+1e-6&&y>=-1e-6&&y<=1+1e-6)}
}
// ---- the balloons: no column begins with a full stop, nothing gets lost
for(const t of ['時速 131 公里。','就是現在！','哪一台在前面？','一座山，只容得下一隻虎。','一格一格，不要跟它搶。'])for(let n=3;n<9;n++){
 const L=columns(t,n)
 assert.equal(L.flat().join(''),t.replace(/ /g,''))
 for(const l of L.slice(1))assert(!'，。、！？'.includes(l[0]),t+' '+n)
}

for(const road of ['tiger','suhua','beiheng']){
 const K=TRACKS[road],t=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../'+K.dir+'world.png',import.meta.url))).toString('base64'))))
 t.dress(K,false)
 const L=new Line(t,JSON.parse(await readFile(new URL('../'+K.dir+'line.json',import.meta.url))))
 for(const [lv,me,rain] of [[0,4,false],[4,2,true]]){
  const race=new Race(t,L,{car:'tsubame',rival:RIVALS[lv].car,level:lv,mode:'normal',rain,seed:77}),rec=new Recorder(),I={st:0,thr:.6,brk:0,hb:0}
  rec.clear()
  for(let i=0;i<240*3.6;i++){race.step(DT,I);rec.step(DT,race.cars);race.ev.length=0}
  race.cnt=1;race.go();rec.start=rec.len;race.autoGear=false
  const D=new Driver(race.p,L,LEVELS[me])
  for(let n=1;n<240*400;n++){Object.assign(I,D.step(DT,race.r));race.step(DT,I);rec.step(DT,race.cars);for(const e of race.ev)rec.event(e);race.ev.length=0;if(race.phase==='after'&&race.time>race.fin[race.winner]+4)break}
  rec.end=rec.len
  const titles=[]
  for(const no of [1,2,3]){
   const B=write({race,rec,no,show:1}),tape=B.tape
   assert.equal(JSON.stringify(write({race,rec,no,show:1}).pages),JSON.stringify(B.pages),'the same race gives the same book')
   assert(B.pages.length>=8&&B.pages.length<=12)
   assert.equal(B.pages[0].kind,'cover');assert.equal(B.pages.at(-1).kind,'end')
   assert(B.pages.some(P=>P.kind==='scene'),'one page to breathe')
   titles.push(B.title)
   // time runs forward from page to page, and every picture lies inside the recording
   const at=B.pages.map(P=>Math.max(...P.p.map(p=>p.at)))
   for(let i=2;i<at.length;i++)assert(at[i]>at[i-1]-2.5,'page '+i+' jumps back')
   for(const P of B.pages)for(const p of P.p)assert(p.at>=-3.6&&p.at<=tape.last+1e-6)
   // no two pages in a row are cut alike
   for(let i=1;i<B.pages.length;i++)if(!B.pages[i].splash&&!B.pages[i-1].splash)assert.notEqual(B.pages[i].name,B.pages[i-1].name)
   // nothing is said twice, no sound is written twice
   const said=[],noise=[]
   for(const P of B.pages)for(const p of [...P.p,...(P.tail?[P.tail]:[])]){for(const [,x] of p.say||[])said.push(x);if(p.sfx)noise.push(p.sfx)}
   assert.equal(new Set(said).size,said.length,said.join('/'))
   assert.equal(new Set(noise).size,noise.length,noise.join('/'))
   // no drawing of a face comes twice, and the two by the road have other things to do as well
   const faces=B.pages.flatMap(P=>P.p).filter(p=>p.art==='eyes').map(p=>p.f+':'+p.row)
   assert.equal(new Set(faces).size,faces.length,faces.join(' '))
   assert(B.pages.flatMap(P=>[...P.p,P.tail]).filter(p=>p&&p.art==='folks').length<=2)
   // every page has as many pictures as it has room for, and the largest place goes to the picture it is built round
   for(const P of B.pages){const L=cut(P.name,2.36,.024,P.j);assert.equal(L.length,P.p.length,P.kind+' '+P.name)}
   // no lens is used twice, and each one stands on free ground
   const pl=new Player(rec,race.cars),used=new Set(),seen=[]
   const cars=q=>{pl.seek(rec.start+q);for(const c of pl.c)c.vh=c.spd>1?Math.atan2(c.vz,c.vx):c.psi;return pl.c}
   let pictures=0
   for(const P of B.pages)for(const p of P.p){
    pictures++
    if(p.art==='cover'||p.art==='end')p.s=[].concat(p.lens)
    if(!p.s)continue
    const it=search(p,{tape,T:t,used,cars});let r
    do r=it.next();while(!r.done)
    r=r.value
    assert(r,P.kind+': no picture found')
    seen.push(r.id+(SHOTS[r.id].many?Math.round(p.at):''))
    if(!SHOTS[r.id].seat&&!SHOTS[r.id].sure&&!SHOTS[r.id].empty){
     const C=cars(p.at),q=lens(r.id,{c:C[r.f],o:C[1-r.f],T:t,k:r.k,u:.6,s0:r.s0,g:p.g,view:p.view})
     assert(room(t,q.p,r.s0).ok,r.id+' stands in the rock')
     for(const v of [q.p.x,q.p.y,q.p.z,q.q.x,q.q.y,q.q.z,q.fov])assert(Number.isFinite(v),r.id)
     assert(q.fov>=4&&q.fov<=80,r.id+' '+q.fov)
    }
   }
   assert.equal(new Set(seen).size,seen.length,'twice: '+seen.filter((x,i)=>seen.indexOf(x)!==i))
   assert(pictures>=20,pictures+' pictures are too few')
  }
  // the next book tells the same things in another way
  {const how=no=>write({race,rec,no,show:1}).pages.map(P=>P.kind+':'+P.p.map(p=>[].concat(p.lens||p.s||p.art+(p.row||'')+(p.shot||''))[0]+(p.big?'*':'')).join(',')),x=how(4),y=how(5),z=how(6);let same=0;for(const k of ['cover','start','finish','end'])for(const [u,v] of [[x,y],[y,z]])if(u.find(q=>q.startsWith(k+':'))===v.find(q=>q.startsWith(k+':')))same++;assert(same<=1,'two books in a row begin or end alike\n'+[x,y,z].map(b=>b.filter(q=>/^(cover|start|finish|end)/.test(q)).join(' | ')).join('\n'))}
  // against a friend nobody speaks for him, and the book is as long as any other
  {const B=write({race,rec,no:9,show:1,friend:true});assert(B.pages.length>=8);assert(!B.pages.flatMap(P=>P.p).some(p=>(p.say||[]).some(([w])=>w==='him')));assert(B.line)}
  // a title that was on one of the last covers waits its turn
  {const T1=write({race,rec,no:3,show:1}).title;assert.notEqual(write({race,rec,no:3,show:1,old:[T1]}).title,T1)}
  console.log(road,RIVALS[lv].n,titles.join('、'))
 }
}
// the recording is read with the stride the recorder writes with
{const r=new Recorder(1);assert.equal(r.a[0].length,60*STRIDE)}
console.log('No lens, no line and no sound comes twice in one comic')
