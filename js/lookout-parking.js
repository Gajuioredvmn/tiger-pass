// Roadside stands in the mountain packs used to be part of the rail and
// lamp geometry. Give them the same running gear and LODs as the towns.
// The scenery buffers are shared with the map and replay: never edit a
// packed array, only replace the draw index on this scene's geometry.
import * as T from '../lib/three.module.min.js'
import {buildFolk} from './folk.js'
import {scooterSpec,footprint} from './parked-scooters.js'

// [prop chunk, first vertex, first index, count]. Checked against the
// two tyres, headstock and number plate before changing a single index.
const stands={
 beiyi:[[0,3998,10428,4],[1,4280,11676,6],[22,6185,16572,2]],
 hehuan:[[0,19051,24186,5],[34,5137,7326,6]],
 suhua:[[0,17855,22602,4]],
 moon:[[0,15762,15714,4],[26,12309,21114,2]],
 alishan:[[0,49567,74724,5],[5,7239,13869,5],[21,27329,46923,3]],
 beiheng:[[13,8281,15885,3]]
}
const vertices=1259,indices=4794
function take(m,v,k,n){
 const g=m?.geometry,b=m?.userData
 const p=g?.attributes.position?.array,attr=g?.attributes,ix=g?.index?.array
 if(!b?.sc||!p||!ix||!attr.aC||!attr.aL||!attr.aE||b.lv||
    v+n*vertices>p.length/4||k+n*indices>ix.length)return []
 const C=attr.aC.array,spots=[]
 for(let i=0;i<n;i++){
  const j=4*(v+i*vertices),start=k+i*indices
  if(p[j+3]!==0||C[j]!==8||C[j+1]!==8||C[j+2]!==9||C[j+4*205]!==8||
     p[j+4*155+3]!==1||C[j+4*1235]!==224)return []
  for(let a=start;a<start+indices;a++)if(ix[a]<j/4||ix[a]>=j/4+vertices)return []
  function axle(t){
   let x=0,z=0,lo=Infinity
   for(let q=t;q<t+4*105;q+=4){
    x+=p[q];z+=p[q+2];lo=Math.min(lo,p[q+1])
   }
   return [b.o[0]+x*b.sc/105,b.o[1]+lo*b.sc,b.o[2]+z*b.sc/105]
  }
  const a=axle(j),r=axle(j+4*205),l=j+692*4
  spots.push({x:(a[0]+r[0])/2,z:(a[2]+r[2])/2,y:a[1],yaw:Math.atan2(a[0]-r[0],a[2]-r[2]),
   rgb:C.subarray(j+4*452,j+4*452+3),light:attr.aL.array.subarray(l,l+4),em:attr.aE.array.subarray(l,l+3)})
 }
 const keep=ix.slice(0,ix.length-indices*n)
 keep.set(ix.subarray(k+indices*n),k)
 g.setIndex(new T.BufferAttribute(keep,1))
 return spots
}

// The old wheel bottoms can be 9 cm above the actual paving. Use the
// rendered road surface here. The two exceptions are a gravel pull-off
// and two spaces on a raised concrete platform in Beiyi.
function ground(list,x,y,z){
 let best=-Infinity
 for(const m of list){
  const {o,r,sc,g}=m.userData
  if(!o||!r||Math.abs(x-o[0])>r||Math.abs(z-o[2])>r)continue
  const unit=sc??m.matrix.elements[0],q=g?.[0]||m.geometry
  if(!q?.index||q.attributes.position.itemSize!==4)continue
  const P=q.attributes.position.array,I=q.index.array,X=(x-o[0])/unit,Z=(z-o[2])/unit
  for(let i=0;i<I.length;i+=3){
   const a=4*I[i],b=4*I[i+1],c=4*I[i+2]
   const x0=P[a],z0=P[a+2],x1=P[b],z1=P[b+2],x2=P[c],z2=P[c+2]
   if(X<Math.min(x0,x1,x2)||X>Math.max(x0,x1,x2)||Z<Math.min(z0,z1,z2)||Z>Math.max(z0,z1,z2))continue
   const u=X-x0,v=Z-z0,ax=x1-x0,az=z1-z0,bx=x2-x0,bz=z2-z0,D=ax*bz-az*bx
   if(!D)continue
   const t=(u*bz-v*bx)/D,s=(v*ax-u*az)/D
   if(t<0||s<0||s+t>1)continue
   const h=o[1]+unit*((1-s-t)*P[a+1]+t*P[b+1]+s*P[c+1])
   if(Math.abs(h-y)<.18&&h>best)best=h
  }
 }
 return best
}

// Eight original, fictional plates. Rasterise once on load without any
// DOM, font, network or texture-atlas dependency. Local +V points up.
function plates(){
 const w=512,h=128,p=new Uint8Array(w*h*4)
 const chars={
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31],H:[17,17,17,31,17,17,17],K:[17,18,20,24,20,18,17],
  L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,21,19,17,17],
  P:[30,17,17,30,16,16,16],R:[30,17,17,30,20,18,17],T:[31,4,4,4,4,4,4],
  S:[15,16,16,14,1,1,30],W:[17,17,17,21,21,21,10],Y:[17,17,10,4,4,4,4],
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],'-':[0,0,0,14,0,0,0]
 }
 const labels=['MLD-6832','WST-1295','KEN-7193','TPE-0587','LYN-8269','BRK-3074','MPS-9261','AHD-5720']
 for(const [i,code] of labels.entries())for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  const j=4*((i&3)*128+x+w*((i>>2)*64+63-y))
  const u=(x-8)/14,row=Math.floor((y-19)/4),col=Math.floor((u%1)*6)
  const bolt=(Math.abs(x-64)-39)**2+(y-10)**2<9
  const letter=u>=0&&u<8&&row>=0&&row<7&&(chars[code[u|0]][row]&(16>>col))
  const v=letter?23:bolt?88:x<4||x>123||y<4||y>59?182:237
  p[j]=v;p[j+1]=v;p[j+2]=v+5;p[j+3]=255
 }
 const t=new T.DataTexture(p,w,h)
 t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true
 return t
}

// The walking distance field needs just a few closed boxes per stand.
// Derive them after the forks are fitted, with the identical seat,
// handlebar and mirror dimensions used when packing the town bays.
function solid(parts,x,y,z){
 const P=[],I=[]
 for(const p of parts){
  const n=P.length/4
  for(let i=0;i<8;i++){
   const a=(i&1)?p.w:-p.w,b=(i&4)?p.h:-p.h
   P.push(p.x-x+p.c*a-p.s*b,(i&2?p.hi:p.lo)-y,p.z-z+p.s*a+p.c*b,0)
  }
  for(const [a,b,c,d] of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]])
   I.push(n+a,n+b,n+c,n+a,n+c,n+d)
 }
 return {userData:{o:[x,y,z],sc:1,r:1.8},geometry:{attributes:{position:{array:new Float32Array(P)}},index:{array:new Uint16Array(I)}}}
}

const slot=['scA','scB','scA','scC','scB']
const plate=new Int16Array([125,250,7875,250,7875,15750,125,15750])
export function lookoutParking(id,props,rig,world){
 const rows=stands[id]
 if(!rows)return null
 const order=['scA','scB','scC'],list=[]
 for(const [m,v,k,n] of rows){
  const found=take(props.group.children[m],v,k,n)
  for(const s of found){
   s.kind=slot[list.length%slot.length]
   s.floor=id==='alishan'&&m===21?world.g.strip.children:
    id==='beiyi'&&m===22?props.group.children:world.g.road.children
   list.push(s)
  }
 }
 const n=list.length
 if(!n)return null
 const f=new Float32Array(8*n),d=new Uint8Array(16*n),r=[],k=[],boxes=[]
 let i=0
 for(const name of order){
  const start=i
  for(const s of list){
   if(s.kind!==name)continue
   const b=scooterSpec(name,i&1)
   const c=Math.cos(s.yaw),a=Math.sin(s.yaw)
   const g=(u,v)=>ground(s.floor,s.x+u*c+v*a,s.y,s.z-u*a+v*c)
   const front=g(0,b.front),rear=g(0,b.rear),l=g(.28,0),h=g(-.28,0)
   const y=Number.isFinite(front+rear)?(front+rear)/2-.003:s.y
   const slope=x=>Number.isFinite(x)?Math.round(128+Math.max(-127,Math.min(127,x*1024))):128
   f.set([s.x,y,s.z,s.yaw,0,0,0,1],8*i)
   d.set([...s.rgb,slope((l-h)/.56),255,255,255,slope((front-rear)/(b.front-b.rear)),...s.light,...s.em,255],16*i)
   i++
  }
  k.push({n:name,far:162,near:8.25,sh:[.245,.71,.69],plate})
  r.push([start,i-start])
 }
 const atlas=plates(),pk={h:{n,k,r,f,d,pl:[.25,.5],verge:true},get:v=>v}
 const own={...props,U:{...props.U,uSg:{value:atlas}}}
 const api=buildFolk(pk,props.U,own,null,null,rig)
 const {pa,off}=api.rows
 for(const [j,[start,length]] of r.entries())for(let i=start;i<start+length;i++){
  if(off[i])continue
  const p=i*8,x=pa[p],y=pa[p+1],z=pa[p+2]
  const shape=footprint(scooterSpec(order[j],i&1),x,y,z,pa[p+3],1)(pa[p+5])
  boxes.push(solid(shape,x,y,z))
 }
 props.group.userData.parking=boxes
 const clear=api.dispose
 api.dispose=()=>{atlas.dispose();clear();delete props.group.userData.parking}
 return api
}
