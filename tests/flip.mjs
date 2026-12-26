// The same road driven the other way (js/track.js, flip): every point of the world must be the same ground, seen from the other side.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {kindAt,gripAt} from '../js/surface.js'
const near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,m+': '+a+' / '+b)
for(const id in TRACKS){
 const K=TRACKS[id],t=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../'+K.dir+'world.png',import.meta.url))).toString('base64'))));t.dress(K,false)
 const b=t.flip(),L=t.L;assert.equal(t.flip(),b,'made once');assert.equal(b.fwd,t)
 let pieces=0
 for(let i=0;i<4000;i++){
  const s=20+(L-40)*((i*.61803398)%1),d=-5+10*((i*.7548776)%1),p=t.pos(s,d),q=b.pos(L-s,-d)
  near(p.x,q.x,1e-3,'x');near(p.z,q.z,1e-3,'z');near(p.y,q.y,2e-3,'height')
  const o=b.locate(p.x,p.z,L-s+3,{}),o0=t.locate(p.x,p.z,s-3,{})
  // both ways of asking give the same place (in the tightest bends a point far inside belongs to two)
  if(Math.abs(o0.s-s)<.05&&Math.abs(o0.d-d)<.05){near(o.s,L-s,.08,id+' s '+s.toFixed(0));near(o.d,-d,.05,id+' d')}
  near(b.lim(L-s,true),t.lim(s,false),1e-3,'the barrier on the left is the barrier on the right');assert.equal(b.typeAt(L-s-.5|0,true)!=null,true)
  near(b.at(b.k,L-s),-t.at(t.k,s),1e-5,'bend');near(b.at(b.g,L-s),-t.at(t.g,s),2e-3,'what goes down goes up')
  const k=kindAt(t,s,d);if(k){pieces++;assert.equal(kindAt(b,L-s,-d),k,id+' ground at '+s.toFixed(1)+' '+d.toFixed(1))}
 }
 // the heading never jumps
 for(let i=1;i<b.n;i++)assert(Math.abs(b.th[i]-b.th[i-1])<.2)
 assert(b.start>0&&b.finish<=L&&b.start<b.finish)
 console.log(id,'both ways the same road,',pieces,'points on special ground')
}
