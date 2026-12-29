// Test the actual profile deformation, including the details drawn on it.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {ids,packed} from './foot-scene.js'
import {parsePack} from '../js/pack.js'
import {decodeActor} from '../js/driver-model.js'
import {growCut} from '../js/driver-cut.js'
import {streetProfile} from '../js/nose.js'
import {fitProfile,portrait,streetFaces,faceColumns} from '../js/town-head.js'
import {fitTown} from '../js/town-fit.js'
import {fitMask} from '../js/street-mask.js'

const tips=[]
for(const id of ids){
 const bytes=gunzipSync(readFileSync(new URL('../data/drivers/'+id+'.bin',import.meta.url)))
 const buf=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
 const {h,get}=parsePack(buf),cut=growCut(id,h.face,get)
 const before=cut.out.position.slice(),normal=cut.out.normal.slice()
 const {face}=decodeActor(id,buf,cut)
 const {position,normal:n}=face.attributes
 let peak=0,count=0
 for(let i=0;i<position.count;i++){
  const k=3*i,p=before[k],x=before[k+2]/100,y=-before[k+1]/100
  assert.equal(position.getY(i),before[k+1])
  assert.equal(position.getZ(i),before[k+2])
  const diff=(position.getX(i)-p)/100
  // Chen's hair also has a separate inset at the nape.
  if(id==='okami'&&p< -5450)continue
  if(diff===0)continue
  assert.ok(i<cut.data.base&&Math.abs(x)<=31&&y> -9&&y<53&&p>=7600,id+' face bounds')
  assert.ok(diff>0&&diff<=10.25,id+' tip')
  const length=Math.hypot(n.getX(i),n.getY(i),n.getZ(i))
  assert.ok(Math.abs(length-127)<1,id+' front normal')
  peak=Math.max(peak,diff)
  count++
 }
 // Fit the full mesh, dots and outlines together. Animation keys stay
 // untouched; changing expression must not separate the mouth from skin.
 assert.ok(count>=135&&peak>=3.95,id+' depth')
 for(const channel of ['lids','jaw','motion']){
  const a=face.attributes[channel].array
  assert.deepEqual(a.subarray(0,5081*3),get(h.face[channel]).subarray(0,5081*3))
 }
 assert.deepEqual(n.array.subarray(cut.data.base*3),normal.subarray(cut.data.base*3))
 tips.push(peak)
}
assert.equal(new Set(tips).size,6)
const pk=fitTown(await packed('data/crowd.png'))
let people=0,masks=0
const faces=new Set()
let clearance=1,checked=0
// Compare the actual triangles at the nose, mouth and both sides of
// the chin. A wide enough bounding box alone misses low-poly chords.
function checkCloth(a,m){
 const {p,g,i,sc,hair}=m
 const fields=[new Float32Array(101*76),new Float32Array(101*76)]
 const at=k=>[0,1,2].map(j=>(p[4*k+j]*sc-a.head[j])*(j===1?-500:500))
 for(let j=0;j<i.length;j+=3){
  const k=4*i[j],mat=p[k+3]
  if(g[k]!==5||(mat!==1&&mat!==15)||hair[k+2]===255)continue
  const z=fields[+(mat===15)]
  const [x0,y0,z0]=at(i[j]),[x1,y1,z1]=at(i[j+1]),[x2,y2,z2]=at(i[j+2])
  const d=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
  if(Math.abs(d)<1e-6)continue
  const left=Math.max(-50,Math.ceil(Math.min(x0,x1,x2)))
  const right=Math.min(50,Math.max(x0,x1,x2))
  const low=Math.min(75,Math.max(y0,y1,y2))
  for(let y=Math.max(7,Math.ceil(Math.min(y0,y1,y2)));y<=low;y++){
   for(let x=left;x<=right;x++){
    const s=((x-x0)*(y2-y0)-(y-y0)*(x2-x0))/d
    const t=((x1-x0)*(y-y0)-(y1-y0)*(x-x0))/d
    if(s<0||t<0||s+t>1)continue
    const off=y*101+x+50
    z[off]=Math.max(z[off],z0+s*(z1-z0)+t*(z2-z0))
   }
  }
 }
 for(let y=7;y<=75;y++)for(let x=-50;x<=50;x++){
  const k=y*101+x+50,skin=fields[0][k],cloth=fields[1][k]
  if(y>=15&&y<=59&&Math.abs(x)<17)assert.ok(cloth>0,a.n+' coverage')
  if(!skin||!cloth)continue
  assert.ok(cloth>skin,[a.n,x*2,y*2,cloth*2,skin*2])
  clearance=Math.min(clearance,(cloth-skin)*.002)
  checked++
 }
}
const atlas=readFileSync(new URL('../data/crowd_faces.webp',import.meta.url))
assert.equal(atlas.toString('ascii',12,16),'VP8X')
const width=1+atlas.readUIntLE(24,3)
assert.equal(width,1+atlas.readUIntLE(27,3))
assert.ok(width%faceColumns===0&&width<=1600)
for(const a of pk.h.a){
 if(/^(cat|dog)/.test(a.n))continue
 const mask=a.face.includes(24)
 const cells=streetFaces(a)
 assert.equal(mask,cells.some(f=>f===24||f===33))
 assert.ok(cells.length>=a.face.length)
 for(const f of cells){
  assert.ok(Number.isInteger(f)&&f>=0&&f<faceColumns**2)
  faces.add(f)
 }
 for(const [level,m] of a.l.entries()){
  const raw={...m,p:pk.get(m.p),g:pk.get(m.g),n:pk.get(m.n),i:pk.get(m.i)}
  const p=raw.p.slice(),n=raw.n.slice(),g=raw.g.slice()
  const mesh=level?fitProfile(a,raw):portrait(a,raw)
  for(let j=3;j<raw.p.length;j+=4)assert.notEqual(raw.p[j],15,'material for pleats')
  const face={...mesh,hair:new Uint8Array(mesh.p.length)}
  const result=fitMask(a,face,level)
  if(!mask)assert.equal(result,face)
  else{
   const {p:P,n:N,g:G,i:I,t,sc}=result
   assert.ok(I.length===t*3&&I.every(v=>v<P.length/4))
   assert.ok(t>mesh.t&&t-mesh.t<=[320,112,32][level])
   assert.equal(result.ts,mesh.ts||mesh.t)
   assert.deepEqual(P.subarray(0,mesh.p.length),mesh.p)
   let nose=-1,chin=-1,peak=0,hem=0,left=0,right=0
   for(let k=0;k<P.length;k+=4){
    const extra=k>=mesh.p.length
    if(extra){
     assert.equal(G[k],5,a.n+' head bone')
     assert.equal(P[k+3],15)
     assert.ok(Math.abs(Math.hypot(N[k],N[k+1],N[k+2])-127)<1)
    }else if(G[k]!==5||P[k+3]!==1)continue
    const x=P[k]*sc-a.head[0],y=a.head[1]-P[k+1]*sc,z=P[k+2]*sc-a.head[2]
    if(extra){
     peak=Math.max(peak,z)
     hem=Math.max(hem,y)
     left=Math.min(left,x);right=Math.max(right,x)
    }else{
     chin=Math.max(chin,y)
     if(y>.008&&y<.056)nose=Math.max(nose,z)
    }
   }
   assert.ok(peak>nose+.001&&hem>chin+.001,[a.n,level,nose,peak,chin,hem])
   assert.ok(left<-.086&&right>.086,a.n+' cheeks')
   checkCloth(a,result)
  }
  assert.deepEqual(raw.p,p)
  assert.deepEqual(raw.n,n)
  assert.deepEqual(raw.g,g)
  assert.ok(mesh.i.every(i=>i<mesh.p.length/4))
  streetProfile(a,p,n,g,m.sc)
  let moved=0,peak=0
  for(let i=0;i<p.length;i+=4){
   const d=(p[i+2]-raw.p[i+2])*m.sc*1000
   assert.equal(p[i],raw.p[i])
   assert.equal(p[i+1],raw.p[i+1])
   assert.equal(p[i+3],raw.p[i+3])
   assert.equal(n[i+3],raw.n[i+3])
   if(!d)continue
   assert.ok(g[i]===5&&(p[i+3]===1||p[i+3]===11))
   const x=p[i]*m.sc-a.head[0],y=a.head[1]-p[i+1]*m.sc
   assert.ok(Math.abs(x)<.032&&y>-.010&&y<.056)
   assert.ok(d>0&&d<10)
   const len=Math.hypot(n[i],n[i+1],n[i+2])
   assert.ok(len>114&&len<129)
   peak=Math.max(peak,Math.abs(d))
   moved++
  }
  // A far silhouette can have no vertex in the bridge region.
  if(level===0)assert.ok(moved>=10&&peak>4,a.n)
  if(level===1)assert.ok(moved>0,a.n)
 }
 if(mask)masks++
 people++
}
assert.equal(people,25)
assert.equal(masks,5)
assert.equal(faces.size,faceColumns**2)
assert.ok(checked>40000)
console.log('Cloth depth samples',checked,'minimum clearance (mm)',(clearance*1000).toFixed(2))
console.log('Nose relief (mm)',tips,'and',people,'street profiles,',masks,'mask fittings at three distances.')
