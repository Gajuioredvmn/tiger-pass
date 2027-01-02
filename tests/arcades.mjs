// 騎樓：從頭走到尾不能有東西擋路；頭上有屋頂，裡面不下雨
// Every bay of every arcade (tests/arcades.json, written by the builder: x y z, along, outward, width, depth) can be walked through from one side to the other, and no rain falls there.
import {readFileSync} from 'node:fs'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Feet} from '../js/feet.js'
import {Roof} from '../js/roof.js'
const ROOT=new URL('../',import.meta.url),read=f=>readFileSync(new URL(f,ROOT)),pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+read(f).toString('base64')))
const B=JSON.parse(read('tests/arcades.json')),SHOULDER=.3,/* rows that end against a house: the far end of the market, the walking street beside the cinema */ENDS={tch:16,tpe:16,tp:16,nfa:16,kh:60},/* in Kaohsiung one shop leaves its glass door open beside a table, one bay ends half way at a house */SHUT={/* stairs of the metro come down beside five of them */tch:5,tpe:5,tp:0,nfa:0,kh:2}
for(const id of Object.keys(B)){
 const K=TRACKS[id],t=trackFromPack(await pack(K.dir+'world.png')),gp=await pack(K.dir+'ground.png'),g=new Ground(gp);t.dress(K,false);lie(t,g);const F=new Feet(gp,g),R=new Roof(gp,g),st=.125;let ok=0,ends=0,wet=0;const bad=[]
 for(const[x,y,z,tx,tz,rx,rz,w,d]of B[id]){
  const nx=Math.ceil((w+.6)/st),nz=Math.ceil((d-.1)/st),G=new Uint8Array(nx*nz),q=[];for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const u=-w/2-.3+i*st,v=-d+.05+j*st;G[i*nz+j]=F.sd(x+u*tx+v*rx,z+u*tz+v*rz)>SHOULDER?1:0}
  for(let j=0;j<nz;j++)if(G[j]){G[j]=2;q.push(j)}let far=q.length?0:-1;while(q.length){const o=q.pop(),i=o/nz|0,j=o%nz;if(i>far)far=i;for(const[p,r]of[[i+1,j],[i-1,j],[i,j+1],[i,j-1]])if(p>=0&&r>=0&&p<nx&&r<nz&&G[p*nz+r]===1){G[p*nz+r]=2;q.push(p*nz+r)}}
  if(far>=nx-1)ok++;else{const u=-w/2-.3+far*st;if(far<=0||u<-w/2+.95||u>w/2-.95)ends++;else bad.push([(x+u*tx-1.4*rx).toFixed(1),(z+u*tz-1.4*rz).toFixed(1)])}
  for(const u of[-.3,0,.3])for(const v of[-.4,-.75])if(!R.dry(x+u*w*tx+v*d*rx,y+1.7,z+u*w*tz+v*d*rz))wet++}
 let open=0,n=0;for(let s=130;s<t.L-130;s+=3){if(t.deck[s|0])continue;const p=t.pos(s,0);n++;if(!R.over(p.x,p.z))open++}
 console.log('arcades',id,'bays',B[id].length,'walked through',ok,'ends',ends,'blocked',bad.length,JSON.stringify(bad.slice(0,8)),'wet spots under the roof',wet,'open sky over the road',(open/n*100).toFixed(1)+'%')
 if(bad.length>SHUT[id]||ends>ENDS[id]||wet>B[id].length*.03||open/n<(id==='tpe'||id==='tch'?.85/* the metro runs over it */:.93))process.exitCode=1}
