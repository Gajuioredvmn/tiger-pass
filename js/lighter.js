// A driver seen through the rear window from behind the car is some forty points tall, yet he was drawn with every
// lock of hair and every finger joint: a fifth of all the triangles on the screen. From there he gets a lighter
// list of triangles over the very same points: points that lie in the same small cube, look the same way and belong
// to the same stuff become one. Nothing else changes, so he moves, bends and holds the wheel as before.
const made=new WeakMap()
/** how fine: body, head, hands, sleeves. From behind, all one sees of him is a dark shape beside the headrest */
export const FROM_AFAR=[90,30,16,16],FROM_BEHIND=[40,18,10,10]
/** cubes: how many of them along the longest side of the thing */
export function lighter(geo,cubes){
 let known=made.get(geo)
 if(!known)made.set(geo,known={})
 if(known[cubes])return known[cubes]
 const A=geo.attributes,p=A.position,a=p.array,w=p.itemSize
 const n=(A.normal||A.aN),na=n?.array,nw=n?.itemSize,c=(A.paint||A.aC),ca=c?.array,cw=c?.itemSize
 const ix=geo.index.array,from=geo.drawRange.start,to=Math.min(ix.length,from+geo.drawRange.count)
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
 for(let i=from;i<to;i++)for(let k=0;k<3;k++){const q=a[ix[i]*w+k];if(q<lo[k])lo[k]=q;if(q>hi[k])hi[k]=q}
 const cell=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/cubes
 const slot=new Int32Array(p.count).fill(-1),cubesOf=new Map(),S=[]
 for(let i=from;i<to;i++){
  const v=ix[i];if(slot[v]>=0)continue
  let key=0
  for(let k=0;k<3;k++)key=key*1024+Math.floor((a[v*w+k]-lo[k])/cell)
  key*=8;if(na)key+=(na[v*nw]>0)+2*(na[v*nw+1]>0)+4*(na[v*nw+2]>0)
  key*=256;if(cw>3)key+=ca[v*cw+3]
  let s=cubesOf.get(key)
  if(s===undefined){s=S.length/4;cubesOf.set(key,s);S.push(0,0,0,0)}
  slot[v]=s;S[4*s]+=a[v*w];S[4*s+1]+=a[v*w+1];S[4*s+2]+=a[v*w+2];S[4*s+3]++
 }
 // the point nearest to the middle of its cube stands for all of them
 const best=new Int32Array(S.length/4).fill(-1),near=new Float64Array(S.length/4).fill(Infinity)
 for(let v=0;v<slot.length;v++){
  const s=slot[v];if(s<0)continue
  const m=S[4*s+3],d=(a[v*w]-S[4*s]/m)**2+(a[v*w+1]-S[4*s+1]/m)**2+(a[v*w+2]-S[4*s+2]/m)**2
  if(d<near[s]){near[s]=d;best[s]=v}
 }
 const out=[],seen=new Set(),N=best.length
 for(let i=from;i<to;i+=3){
  const q=slot[ix[i]],r=slot[ix[i+1]],s=slot[ix[i+2]]
  if(q===r||r===s||q===s)continue
  const f=Math.min(q,r,s),l=Math.max(q,r,s),key=(f*N+(q+r+s-f-l))*N+l
  if(seen.has(key))continue
  seen.add(key);out.push(best[q],best[r],best[s])
 }
 const g=new geo.constructor()
 for(const k in A)g.setAttribute(k,A[k])
 g.setIndex(new geo.index.constructor(p.count<65536?new Uint16Array(out):new Uint32Array(out),1))
 g.userData=geo.userData;g.boundingSphere=geo.boundingSphere
 return known[cubes]=g
}
