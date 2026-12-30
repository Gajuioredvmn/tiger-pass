// 資料包怎麼打開。大的交給旁邊的工人（Worker）去拆，開車的時候畫面不會頓一下；工人來不了就自己拆
// How a pack is opened. The big ones go to a helper beside the page, so that the next road can be laid while one drives; where no helper comes, the page does it itself.
import {decompress} from './zst.js'
const HELPER=typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope&&self.name==='unpack'
export async function unpack(b){const u=new Uint8Array(b);// data files travel inside ordinary PNG images: read the chunks directly, inflate, drop the per-row filter byte
 if(u[0]!==0x89||u[1]!==0x50||!(u[12]===0x49&&u[33+4]===0x74&&u[33+8]===0x70))return b;const dv=new DataView(b);const W=dv.getUint32(16);let o=8;const parts=[];while(o<b.byteLength){const n=dv.getUint32(o),t=dv.getUint32(o+4);if(t===0x49444154)parts.push(u.subarray(o+8,o+8+n));o+=12+n;}
 const r=new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());const rows=r.length/(W+1);const q=new Uint8Array(rows*W);for(let y=0;y<rows;y++)q.set(r.subarray(y*(W+1)+1,(y+1)*(W+1)),y*W);const len=new DataView(q.buffer).getUint32(0,true);return q[4]===84&&q[7]===51?unbox(q.subarray(4,4+len)):q[4]===84&&q[7]===50?unsqueeze(q.subarray(4,4+len)):q.buffer.slice(4,4+len);}
// TGR2: the pack in pieces, each one arranged the way a packer likes it best: length, distance + (way << 24). Every way is undone here, byte for byte.
// 0 as it is, 1 one plane of bytes behind the other, 2 differences at a distance, 3 both, 4 differences of 16-bit numbers in planes, 5 a picture of them: against left, above and above left
function piece(u,p,out,W,o,len,k){const way=k>>>24,st=k&0xffffff;let m=0;
  if(way===1){m=len/st|0;for(let j=0;j<st;j++)for(let i=o+j,e=p+m;p<e;i+=st)out[i]=u[p++];m*=st}
  else if(way===2){m=len;for(let i=0;i<st&&i<m;i++)out[o+i]=u[p+i];for(let i=o+st,e=o+m,q=p+st;i<e;i++)out[i]=out[i-st]+u[q++];p+=m}
  else if(way===3){m=len/st|0;for(let j=0;j<st;j++){let v=0;for(let i=o+j,e=p+m;p<e;i+=st)out[i]=v=v+u[p++]&255}m*=st}
  else if(way===4||way===5){if(o&1)throw new Error('pack out of step');
   if(way===4){m=len/st|0;const w=st>>1;for(let j=0;j<w;j++,p+=m){let v=0;for(let i=(o>>1)+j,e=p+m;p<e;i+=w,p++)W[i]=v=v+u[p]+(u[p+m]<<8)&65535}m*=st}
   else{const h=len/(2*st)|0,a=h*st;m=2*a;let i=o>>1;for(let y=0;y<h;y++)for(let x=0,l=0;x<st;x++,i++,p++){l=l+u[p]+(u[p+a]<<8)&65535;W[i]=y?l+W[i-st]:l}p+=a}}
  for(;m<len;m++)out[o+m]=u[p++];return p}
function unsqueeze(u){const dv=new DataView(u.buffer,u.byteOffset),n=dv.getUint32(4,true),c=dv.getUint32(8,true),out=new Uint8Array(n),W=new Uint16Array(out.buffer,0,n>>1);let p=12+8*c,o=0;
 for(let g=0;g<c;g++){const len=dv.getUint32(12+8*g,true);p=piece(u,p,out,W,o,len,dv.getUint32(16+8*g,true));o+=len}
 return out.buffer}
// TGR3: the same pieces in boxes packed with zstandard: length of the whole, how many pieces, how many boxes, for each box how long it is packed and open; the first box is the table of the pieces.
// One box is open at a time: a town of a quarter of a gigabyte needs little more room than itself, and between two boxes the page can breathe
async function unbox(u){const dv=new DataView(u.buffer,u.byteOffset),n=dv.getUint32(4,true),c=dv.getUint32(8,true),f=dv.getUint32(12,true),out=new Uint8Array(n),W=new Uint16Array(out.buffer,0,n>>1);let p=16+8*f,o=0,g=0,T=null,max=0;
 for(let i=1;i<f;i++)max=Math.max(max,dv.getUint32(20+8*i,true));const room=new Uint8Array(max);
 for(let i=0;i<f;i++){const cs=dv.getUint32(16+8*i,true),us=dv.getUint32(20+8*i,true),b=decompress(u.subarray(p,p+cs),i?room.subarray(0,us):new Uint8Array(us));p+=cs;if(b.length!==us)throw new Error('box '+i+' is torn');
  if(!i){T=new DataView(b.buffer,b.byteOffset);continue}
  let k=0;while(k<us&&g<c){const len=T.getUint32(8*g,true);k=piece(room,k,out,W,o,len,T.getUint32(8*g+4,true));o+=len;g++}
  if(i+1<f&&!HELPER)await new Promise(r=>setTimeout(r))}
 if(o!==n)throw new Error('pack is short');return out.buffer}

// ---- the helpers: two at most, sent home when nothing has come for a while
const BIG=4e5,team=[],waiting=new Map();let serial=0,off=typeof Worker==='undefined',rest=0
function home(){clearTimeout(rest);for(const w of team)w.terminate();team.length=0}
function giveUp(){off=true;home();for(const w of waiting.values())w(null);waiting.clear()}
function hire(){const url=new URL('./unpack.js',import.meta.url);url.search=new URL(import.meta.url).search;const w=new Worker(url,{type:'module',name:'unpack'});w.load=0;
 const late=setTimeout(giveUp,6000);/* nobody answers: some pages may not have helpers */
 w.onmessage=({data:d})=>{if(d.hi){clearTimeout(late);return}w.load-=d.size;const f=waiting.get(d.key);waiting.delete(d.key);f&&f(d.out||null);if(!waiting.size){clearTimeout(rest);rest=setTimeout(home,12000)}};
 w.onerror=e=>{e.preventDefault&&e.preventDefault();clearTimeout(late);giveUp()};w.onmessageerror=w.onerror;team.push(w);return w}
export async function open(b){if(off||HELPER||b.byteLength<BIG)return unpack(b);
 try{clearTimeout(rest);let w=team.reduce((a,c)=>!a||c.load<a.load?c:a,null);if(!w||w.load>0&&team.length<2)w=hire();const key=++serial,size=b.byteLength;w.load+=size;
  const out=await new Promise(done=>{waiting.set(key,done);w.postMessage({key,size,b})});if(out)return out}catch(e){giveUp()}
 return unpack(b)}
if(HELPER){self.onmessage=async({data:d})=>{let out=null;try{out=await unpack(d.b)}catch(e){console.warn('unpack',e)}self.postMessage({key:d.key,size:d.size,out},out?[out]:[])};self.postMessage({hi:1})}
