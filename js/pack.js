// binary container used by all data files
const TY={f4:Float32Array,i2:Int16Array,u2:Uint16Array,u1:Uint8Array,i1:Int8Array,u4:Uint32Array};
// Refresh changed car and map packs for phones returning from an older race.
// Logical keys stay stable for the progress meter and asset cache.
const editions={
 "data/al/props.png": "0465b21f",
 "data/bh/props.png": "60c9a7ef",
 "data/by/plain.png": "0ef80093",
 "data/cab/kitsune.png": "c59812d2",
 "data/cab/mikado.png": "e6bb2f36",
 "data/cab/okami.png": "383a27d4",
 "data/cab/rusa.png": "1dfa872a",
 "data/cab/shihu.png": "aeaccae5",
 "data/cab/tsubame.png": "164f28d2",
 "data/cars/kitsune.png": "f2eaaa83",
 "data/cars/mikado.png": "2105e16b",
 "data/cars/rusa.png": "a1872ba3",
 "data/cars/shihu.png": "a285de87",
 "data/cars/street.png": "4f1ab4fe",
 "data/cars/tsubame.png": "49b2242c",
 "data/crowd_faces.webp": "e00decab",
 "data/crowd.png": "e9e0fd6e",
 "data/hh/props.png": "4c86ddb6",
 "data/mn/props.png": "63b89916",
 "data/nfa/folk.png": "d6929346",
 "data/sh/props.png": "463c4628",
 "data/sizes.json": "15ea7d55",
 "data/tp/folk.png": "0ab55590",
 "data/cars/street2.png": "30494fed",
 "data/snd/breath.png": "c738a8c0",
 "data/snd/steps.png": "be699937",
 "data/al/lm_ao.webp": "7adeab08",
 "data/al/lm_day.webp": "70f1a9c4",
 "data/al/lm_dusk.webp": "e208f234",
 "data/al/lm_night.webp": "35ce543a",
 "data/al/veg.png": "14f936d0",
 "data/bh/lm_ao.webp": "4307993e",
 "data/bh/lm_day.webp": "1114803b",
 "data/bh/lm_dusk.webp": "6371c772",
 "data/bh/lm_night.webp": "cd4effc5",
 "data/hh/lm_ao.webp": "6fd76913",
 "data/hh/lm_night.webp": "8641c7e0",
 "data/hh/veg.png": "45405d0f",
 "data/hh/world.png": "03cc54e4",
 "data/mn/lm_ao.webp": "b888a7b4",
 "data/mn/lm_dusk.webp": "2ca69c40",
 "data/sh/lm_ao.webp": "d9081426",
 "data/sh/lm_day.webp": "32a4523b",
 "data/sh/lm_dusk.webp": "f74e0b76",
 "data/sh/lm_night.webp": "bdbf282e",
 "data/sh/veg.png": "6ed1c14c",
 "data/sh/world.png": "fba2a3c2",
 "data/cafe.png": "9cdd66d1",
 "tex/cafe.webp": "aa2682cb",
 "data/nfa/ground.png": "2b525b9d",
 "data/nfa/lm_ao.webp": "8314a1c0",
 "data/nfa/lm_dusk.webp": "83acf418",
 "data/nfa/lm_night.webp": "90aff432",
 "data/nfa/world.png": "24b66223",
 "data/nfa/veg.png": "742e5487",
 "data/nfa/lm_day.webp": "ac56d4de",
 "data/nfa/lm2.webp": "5d644a5b",
 "data/nfa/props.png": "0fc6fbc1",
 "data/nfa/signs.webp": "fad5b679",
 "data/tp/world.png": "c6bd6628",
 "data/tp/props.png": "1fae38e6",
 "data/tp/veg.png": "6ca95a08",
 "data/tp/ground.png": "40b2e7be",
 "data/tp/lm_dusk.webp": "853dabf4",
 "data/tp/lm2.webp": "4bf9f3b9",
 "data/tp/lm_ao.webp": "81a0015d",
 "data/tp/lm_night.webp": "3938f8cc",
 "data/tp/lm_day.webp": "1d28fc96",
 "data/tp/signs.webp": "4ef2bc7b",
 "data/al/gates.png": "2288b29e",
 "data/tp/nd.webp": "cdbacdb9",
 "data/by/props.png": "95a6fdaa",
 "data/snd/mikado.png": "204e5d57",
 "data/snd/tsubame.png": "b01b4cbf",
 "data/cars/truck.png": "4fac0ea0",
 "data/snd.png": "7c32461a",
 "data/bh/gates.png": "f6ed591a",
 "data/world.png": "7c9d46b5",
 "data/by/gates.png": "283dc5fd",
 "data/bh/veg.png": "3674481e",
 "data/hh/gates.png": "56ab3ba8",
 "data/mn/gates.png": "ef7511fa",
 "data/sh/land.png": "05e920a6",
 "data/mn/world.png": "53d43f53",
 "data/snd/shihu.png": "21c664bc",
 "data/al/train.png": "55964bac",
 "data/thru/nfa_sh.png": "dafe6bd2",
 "data/snd/kitsune.png": "cbc1e2f3",
 "data/snd/rusa.png": "43513e14",
 "data/sh/vista.png": "8020e938",
 "data/bh/river.png": "b25c2996",
 "data/cabin.png": "27e54e27",
 "data/by/world.png": "7b37cd39",
 "data/gates.png": "4e3838cd",
 "data/bh/world.png": "b66be893",
 "data/tp/land.png": "c6304e64",
 "data/by/veg.png": "2d4ff477",
 "data/al/world.png": "15184f28",
 "data/sets.png": "eceb30f2",
 "data/mn/land.png": "cb392b75",
 "data/sh/gates.png": "e6102316",
 "data/veg.png": "581d4399",
 "data/tp/fx.png": "e420dea1",
 "data/nfa/land.png": "ab8828f6",
 "data/props.png": "375b8e93",
 "data/snd/okami.png": "7da3b016",
 "data/hh/land.png": "1ed6400a",
 "data/mn/veg.png": "cce34caa",
 "data/bh/land.png": "06bdc18d",
 "data/al/land.png": "cb201ddf",
 "data/sel/lantern_eve.webp": "dd43140c",
 "data/sel/lantern_t.webp": "68358288",
 "data/sel/lantern_day_r.webp": "700a48ca",
 "data/tp/ring.png": "b0b22361",
 "data/sel/lantern_eve_r.webp": "f953d8ed",
 "data/sel/lantern_night.webp": "9a1ac6ec",
 "data/sel/lantern_dusk.webp": "164aa443",
 "data/sel/lantern_dusk_r.webp": "c2a51b3a",
 "data/tp/ring.webp": "8e3952a0",
 "data/sel/lantern_day.webp": "2372677f",
 "data/sel/lantern_night_r.webp": "547b4bed",
 "tex/shopz.webp": "3e7638b3",
 "tex/shops.webp": "1d74c41a",
 "music/chase.mp3": "456976cc",
 "music/city.mp3": "4d7cc7e6",
 "music/coast.mp3": "d45e3dd3",
 "music/dawn.mp3": "01b32d27",
 "music/duel.mp3": "0ac5b298",
 "music/rain.mp3": "fd68473b",
 "music/start.mp3": "060e3a0e",
 "music/street.mp3": "7cfda3ef"
}
export function assetURL(key){const v=editions[key];return v?key+'?v='+v:key}
/* where files are counted (a page on Claude holds 512) the small pictures of a road travel in one bag; which lies where is filled in when the page is made: name -> [bag, from, how long] */
const BAGS={},open_=new Map();
const bag=k=>{let p=open_.get(k);if(!p){p=fetch(assetURL(k)).then(r=>{if(!r.ok)throw new Error(k+' '+r.status);return r.arrayBuffer()}).then(gunz);open_.set(k,p);p.catch(()=>open_.delete(k));setTimeout(()=>open_.delete(k),6e4)}return p};
export async function fetchBuf(u,prog){const g=BAGS[u];if(g){const b=(await bag(g[0])).slice(g[1],g[1]+g[2]);prog&&prog(g[2]);return gunz(b)}
 const r=await fetch(assetURL(u));if(!r.ok)throw new Error(u+' '+r.status);if(!r.body||!prog)return gunz(await r.arrayBuffer());const rd=r.body.getReader(),p=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;p.push(value);n+=value.length;prog(value.length);}const o=new Uint8Array(n);let k=0;for(const a of p){o.set(a,k);k+=a.length;}return gunz(o.buffer);}
async function gunz(b){const u=new Uint8Array(b);// data files travel inside ordinary PNG images: read the chunks directly, inflate, drop the per-row filter byte
 if(u[0]!==0x89||u[1]!==0x50||!(u[12]===0x49&&u[33+4]===0x74&&u[33+8]===0x70))return b;const dv=new DataView(b);const W=dv.getUint32(16);let o=8;const parts=[];while(o<b.byteLength){const n=dv.getUint32(o),t=dv.getUint32(o+4);if(t===0x49444154)parts.push(u.subarray(o+8,o+8+n));o+=12+n;}
 const r=new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());const rows=r.length/(W+1);const q=new Uint8Array(rows*W);for(let y=0;y<rows;y++)q.set(r.subarray(y*(W+1)+1,(y+1)*(W+1)),y*W);const len=new DataView(q.buffer).getUint32(0,true);return q[4]===84&&q[7]===50?unsqueeze(q.subarray(4,4+len)):q.buffer.slice(4,4+len);}
// TGR2: the pack in pieces, each one arranged the way deflate likes it best: length, distance + (way << 24). Every way is undone here, byte for byte.
// 0 as it is, 1 one plane of bytes behind the other, 2 differences at a distance, 3 both, 4 differences of 16-bit numbers in planes, 5 a picture of them: against left, above and above left
export function unsqueeze(u){const dv=new DataView(u.buffer,u.byteOffset),n=dv.getUint32(4,true),c=dv.getUint32(8,true),out=new Uint8Array(n),W=new Uint16Array(out.buffer,0,n>>1);let p=12+8*c,o=0;
 for(let g=0;g<c;g++){const len=dv.getUint32(12+8*g,true),k=dv.getUint32(16+8*g,true),way=k>>>24,st=k&0xffffff;let m=0;
  if(way===1){m=len/st|0;for(let j=0;j<st;j++)for(let i=o+j,e=p+m;p<e;i+=st)out[i]=u[p++];m*=st}
  else if(way===2){m=len;for(let i=0;i<st&&i<m;i++)out[o+i]=u[p+i];for(let i=o+st,e=o+m,q=p+st;i<e;i++)out[i]=out[i-st]+u[q++];p+=m}
  else if(way===3){m=len/st|0;for(let j=0;j<st;j++){let v=0;for(let i=o+j,e=p+m;p<e;i+=st)out[i]=v=v+u[p++]&255}m*=st}
  else if(way===4||way===5){if(o&1)throw new Error('pack out of step');
   if(way===4){m=len/st|0;const w=st>>1;for(let j=0;j<w;j++,p+=m){let v=0;for(let i=(o>>1)+j,e=p+m;p<e;i+=w,p++)W[i]=v=v+u[p]+(u[p+m]<<8)&65535}m*=st}
   else{const h=len/(2*st)|0,a=h*st;m=2*a;let i=o>>1;for(let y=0;y<h;y++)for(let x=0,l=0;x<st;x++,i++,p++){l=l+u[p]+(u[p+a]<<8)&65535;W[i]=y?l+W[i-st]:l}p+=a}}
  for(;m<len;m++)out[o+m]=u[p++];o+=len}
 return out.buffer}
export function parsePack(buf){const dv=new DataView(buf),n=dv.getUint32(4,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,n)));const b=8+n;return{h,get:a=>a[3]?undelta(new Uint8Array(buf,b+a[1]),a[2],a[3],TY[a[0]]):new TY[a[0]](buf,b+a[1],a[2])};}
// [type, offset, count, k]: k interleaved components, stored one component after another as differences, 16-bit values as all low bytes, then all high bytes.
// Deflate does three times better on that than on the plain array.
function undelta(u,n,c,A){const o=new A(n),m=n/c,w=A.BYTES_PER_ELEMENT;let p=0;for(let k=0;k<c;k++){let v=0;if(w===1)for(let i=k;i<n;i+=c){v=(v+u[p++])&255;o[i]=v;}else for(let i=k;i<n;i+=c,p++){v=(v+u[p]+(u[p+n]<<8))&65535;o[i]=v;}}return o;}
