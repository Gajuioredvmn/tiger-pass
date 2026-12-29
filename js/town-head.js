// Close, pen-outlined profiles. The coarse far mesh is unchanged.
// All coordinates and normals stay in the packed actor's local space.
const clamp=x=>Math.max(0,Math.min(1,x))
export function portrait(a,mesh){
 if(/^(dog|cat)/.test(a.n))return mesh
 const {p:P,n:N,g:G,i:I,sc}=mesh
 const school=/^(?:boy|girl|sitgirl|child)$/.test(a.n),child=a.n==='child'
 const full=/^(?:auntie|fishwife|granny|sitgranny)$/.test(a.n)
 const hat=a.n==='tourist'||a.n==='granny'
 const end=(mesh.ts||mesh.t)*3
 let tris=0
 for(let k=0;k<end;k+=3){
  const j=I[k]*4
  if(G[j]===5&&P[j+3]<=1)tris++
 }
 // Use packed typed storage throughout. Spreading every vertex of a
 // crowd into JS numbers caused a long collection at the lookout.
 const size=P.length+12*tris
 const p=new Int16Array(size),g=new Uint8Array(size),n=new Int8Array(size)
 p.set(P);g.set(G);n.set(N)
 const idx=new Uint16Array(I.length+9*tris)
 let write=0,vert=P.length
 for(let j=0;j<P.length;j+=4){
  if(G[j]!==5)continue
  const m=P[j+3],x=P[j]*sc,y=P[j+1]*sc-a.head[1],z=P[j+2]*sc-a.head[2]
  if(hat&&(m===8||m===11&&y>0)){
   // Tip the brim up; keep its ink, lining and crown together.
   p[j+1]+=Math.round(.138*Math.max(0,z)*clamp((.157-y)/.08)/sc)
  }
  if(m===1||m===11&&y<-.04){
   const chin=clamp((-y-.055)/.083)
   const contour=clamp((Math.abs(x)-.02)/.054)
   let side=(school?.095:.022)*chin
   if(child||full)side-=(child?.145:.06)*contour*clamp((-y+.015)/.09)
   p[j]=Math.round(x*(1+side)/sc)
   p[j+1]+=Math.round(chin*chin*(school?.012:full?.005:.003)/sc)
   if(school&&z>.103)p[j+2]-=Math.round(.003*clamp((z-.103)/.017)/sc)
  }
 }
 // Round the long silhouette edges of the jaw and ears with the two
 // endpoint tangents. Every triangle sharing that edge uses the same
 // midpoint; the contour and colour passes use the same indices.
 const edges=new Map()
 function mid(x,y){
  if(x>y){const t=y;y=x;x=t}
  const key=x*65536+y
  if(edges.has(key))return edges.get(key)
  x*=4;y*=4
  let dotA=0,dotB=0
  for(let k=0;k<3;k++){
   const d=p[y+k]-p[x+k]
   dotA+=d*N[x+k];dotB+=d*N[y+k]
  }
  const index=vert/4
  edges.set(key,index)
  const f=Math.max(1,Math.hypot(n[x]+n[y],n[x+1]+n[y+1],n[x+2]+n[y+2]))
  for(let k=0;k<3;k++){
   const bump=(dotB*n[y+k]-dotA*n[x+k])*(.096/(127*127))
   p[vert+k]=Math.round((p[x+k]+p[y+k])*.5+Math.max(-52,Math.min(52,bump)))
   n[vert+k]=Math.round((n[x+k]+n[y+k])*127/f)
  }
  p[vert+3]=p[x+3];n[vert+3]=Math.round((n[x+3]+n[y+3])*.5)
  g[vert]=5;g[vert+1]=255
  g[vert+3]=Math.round((g[x+3]+g[y+3])*.5)
  vert+=4
  return index
 }
 for(let k=0;k<end;k+=3){
  const i=I[k],j=I[k+1],h=I[k+2]
  if(G[4*i]===5&&P[4*i+3]<=1&&P[4*j+3]===P[4*i+3]&&P[4*h+3]===P[4*i+3]){
   const x=mid(i,j),y=mid(j,h),z=mid(h,i)
   idx.set([i,x,z,x,j,y,y,h,z,x,y,z],write);write+=12
  }else {idx[write++]=i;idx[write++]=j;idx[write++]=h}
 }
 const ts=write/3
 idx.set(I.subarray(end),write);write+=I.length-end
 return {p:p.slice(0,vert),g:g.slice(0,vert),n:n.slice(0,vert),i:idx.subarray(0,write),ts,t:write/3,sc}
}
