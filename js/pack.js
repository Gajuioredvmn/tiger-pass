// binary container used by all data files
const TY={f4:Float32Array,i2:Int16Array,u2:Uint16Array,u1:Uint8Array,i1:Int8Array,u4:Uint32Array};
// Refresh changed car and map packs for phones returning from an older race.
// Logical keys stay stable for the progress meter and asset cache.
const editions={
 "data/al/props.png": "a0cfd816",
 "data/bh/props.png": "27d21538",
 "data/by/plain.png": "55cc6dba",
 "data/cab/kitsune.png": "dead0644",
 "data/cab/mikado.png": "0974148c",
 "data/cab/okami.png": "a26aed38",
 "data/cab/rusa.png": "e141fa2f",
 "data/cab/shihu.png": "2f448375",
 "data/cab/tsubame.png": "bbdffa10",
 "data/cars/kitsune.png": "f2eaaa83",
 "data/cars/mikado.png": "2105e16b",
 "data/cars/rusa.png": "a1872ba3",
 "data/cars/shihu.png": "a285de87",
 "data/cars/street.png": "b03d9e71",
 "data/cars/tsubame.png": "49b2242c",
 "data/crowd.png": "94881916",
 "data/hh/props.png": "ad3df2b4",
 "data/mn/props.png": "0f5b3972",
 "data/nfa/folk.png": "85a20b6e",
 "data/sh/props.png": "b5e4c517",
 "data/sizes.json": "0a01970f",
 "data/tp/folk.png": "a22cca0a",
 "data/cars/street2.png": "99c3f7b0",
 "data/snd/breath.png": "7824e481",
 "data/snd/steps.png": "400eb257",
 "data/al/lm_ao.webp": "7adeab08",
 "data/al/lm_day.webp": "70f1a9c4",
 "data/al/lm_dusk.webp": "e208f234",
 "data/al/lm_night.webp": "35ce543a",
 "data/al/veg.png": "61b9bcc4",
 "data/bh/lm_ao.webp": "4307993e",
 "data/bh/lm_day.webp": "1114803b",
 "data/bh/lm_dusk.webp": "6371c772",
 "data/bh/lm_night.webp": "cd4effc5",
 "data/hh/lm_ao.webp": "6fd76913",
 "data/hh/lm_night.webp": "8641c7e0",
 "data/hh/veg.png": "fadb2a71",
 "data/hh/world.png": "e15084b2",
 "data/mn/lm_ao.webp": "b888a7b4",
 "data/mn/lm_dusk.webp": "2ca69c40",
 "data/sh/lm_ao.webp": "d9081426",
 "data/sh/lm_day.webp": "32a4523b",
 "data/sh/lm_dusk.webp": "f74e0b76",
 "data/sh/lm_night.webp": "bdbf282e",
 "data/sh/veg.png": "f80c1ada",
 "data/sh/world.png": "9fc9df41",
 "data/cafe.png": "90bfbc41",
 "tex/cafe.webp": "aa2682cb",
 "data/nfa/ground.png": "946bd1b0",
 "data/nfa/lm_ao.webp": "8314a1c0",
 "data/nfa/lm_dusk.webp": "83acf418",
 "data/nfa/lm_night.webp": "90aff432",
 "data/nfa/world.png": "69142719",
 "data/nfa/veg.png": "aacb28d1",
 "data/nfa/lm_day.webp": "ac56d4de",
 "data/nfa/lm2.webp": "5d644a5b",
 "data/nfa/props.png": "ed77ba96",
 "data/nfa/signs.webp": "fad5b679",
 "data/tp/world.png": "d27df3f2",
 "data/tp/props.png": "34b83618",
 "data/tp/veg.png": "b68f77f5",
 "data/tp/ground.png": "91094648",
 "data/tp/lm_dusk.webp": "a17454c3",
 "data/tp/lm2.webp": "6fecc39d",
 "data/tp/lm_ao.webp": "ce1d68ac",
 "data/tp/lm_night.webp": "1813fb45",
 "data/tp/lm_day.webp": "e014802b",
 "data/tp/signs.webp": "07ef4282"
}
export function assetURL(key){const v=editions[key];return v?key+'?v='+v:key}
export async function fetchBuf(u,prog){const r=await fetch(assetURL(u));if(!r.ok)throw new Error(u+' '+r.status);if(!r.body||!prog)return gunz(await r.arrayBuffer());const rd=r.body.getReader(),p=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;p.push(value);n+=value.length;prog(value.length);}const o=new Uint8Array(n);let k=0;for(const a of p){o.set(a,k);k+=a.length;}return gunz(o.buffer);}
async function gunz(b){const u=new Uint8Array(b);// data files travel inside ordinary PNG images: read the chunks directly, inflate, drop the per-row filter byte
 if(u[0]!==0x89||u[1]!==0x50||!(u[12]===0x49&&u[33+4]===0x74&&u[33+8]===0x70))return b;const dv=new DataView(b);const W=dv.getUint32(16);let o=8;const parts=[];while(o<b.byteLength){const n=dv.getUint32(o),t=dv.getUint32(o+4);if(t===0x49444154)parts.push(u.subarray(o+8,o+8+n));o+=12+n;}
 const r=new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());const rows=r.length/(W+1);const q=new Uint8Array(rows*W);for(let y=0;y<rows;y++)q.set(r.subarray(y*(W+1)+1,(y+1)*(W+1)),y*W);const len=new DataView(q.buffer).getUint32(0,true);return q.buffer.slice(4,4+len);}
export function parsePack(buf){const dv=new DataView(buf),n=dv.getUint32(4,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,n)));const b=8+n;return{h,get:a=>a[3]?undelta(new Uint8Array(buf,b+a[1]),a[2],a[3],TY[a[0]]):new TY[a[0]](buf,b+a[1],a[2])};}
// [type, offset, count, k]: k interleaved components, stored one component after another as differences, 16-bit values as all low bytes, then all high bytes.
// Deflate does three times better on that than on the plain array.
function undelta(u,n,c,A){const o=new A(n),m=n/c,w=A.BYTES_PER_ELEMENT;let p=0;for(let k=0;k<c;k++){let v=0;if(w===1)for(let i=k;i<n;i+=c){v=(v+u[p++])&255;o[i]=v;}else for(let i=k;i<n;i+=c,p++){v=(v+u[p]+(u[p+n]<<8))&65535;o[i]=v;}}return o;}
