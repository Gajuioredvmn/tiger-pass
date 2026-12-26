// Six Blender shape-key sets use a common welded index buffer. Decode
// only the two drivers in this race. Positions retain the cockpit's scale.
import * as T from '../lib/three.module.min.js'

let library, pending
const ready=new Map()

export function decodeHands(buffer){
 const header=new DataView(buffer)
 if(header.getUint32(0)!==0x48503936)throw Error('Unexpected hand library')
 const n=header.getUint32(4,true),m=header.getUint32(8,true)
 const offset=12+2*m,base=offset+n+(n&1)
 if(n>65535||!n||m%3||base+63*n!==buffer.byteLength)throw Error('Incomplete hand library')
 const index=new Uint16Array(buffer,12,m)
 if(index.some(i=>i>=n))throw Error('Hand topology')
 library={n,index,ao:new Uint8Array(buffer,offset,n),pose:new Int16Array(buffer,base,9*n),
          delta:new Int8Array(buffer,base+18*n)}
 ready.clear()
}
export function loadHands(){
 return pending??=fetch('data/driver-hands.bin?v=13').then(async r=>{
  if(!r.ok)throw Error(r.statusText)
  let buf=await r.arrayBuffer()
  if(new Uint8Array(buf)[0]===31){
   const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
   buf=await new Response(stream).arrayBuffer()
  }
  decodeHands(buf)
 }).catch(e=>{pending=null;console.warn('Using built-in steering poses',e)})
}
export function studioHand(style,sc,finish){
 if(!library||style<1||style>6)return
 if(ready.has(style))return ready.get(style)
 const {n,index,ao,pose,delta}=library
 const g=new T.BufferGeometry(),color=new Uint8Array(n*4)
 g.setIndex(new T.BufferAttribute(index,1))
 const temp=new T.BufferGeometry()
 temp.setIndex(g.index)
 const xyz=new Float32Array(n*3)
 temp.setAttribute('position',new T.BufferAttribute(xyz,3))
 for(let key=0;key<3;key++){
  const data=new Int16Array(n*4),normal=new Int8Array(n*4)
  const offset=key*3*n,shift=(style-2)*9*n
  for(let i=0;i<n;i++){
   for(let k=0;k<3;k++){
    const j=3*i+k,p=offset+j
    xyz[j]=data[4*i+k]=pose[p]+(style===1?0:Math.round(delta[shift+p]*(.00004/sc)))
   }
   data[4*i+3]=ao[i]
   if(!key)color.set([205,204,199,37],4*i)
  }
  temp.computeVertexNormals()
  const ns=temp.attributes.normal.array
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)normal[4*i+k]=Math.round(ns[3*i+k]*127)
  g.setAttribute(['position','aP2','aP3'][key],new T.BufferAttribute(data,4))
  g.setAttribute(['aN','aN2','aN3'][key],new T.BufferAttribute(normal,4,true))
 }
 g.setAttribute('aC',new T.BufferAttribute(color,4,true))
 g.setAttribute('aU',new T.BufferAttribute(new Int16Array(2*n),2))
 g.userData.driverStyle=style
 finish(g,sc)
 ready.set(style,g)
 return g
}
