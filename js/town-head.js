import {streetProfile} from './nose.js'
// Close, pen-outlined profiles. Match the brow-to-chin curve in every LOD.
// All coordinates and normals stay in the packed actor's local space.
const clamp=x=>Math.max(0,Math.min(1,x))
// The first 25 cells keep the IDs in the crowd pack. Pick a face once
// per person, so glasses, brows and freckles survive every change of LOD.
const courier=[0,1,3,33]
const rider=[0,3,33]
const portraitCells={
 lady:[34,25,4,31,27,32],sitlady:[26,7,32,25,29,27],
 girl:[28,6,30,26,5],sitgirl:[31,29,30,28,7],
 auntie:[13,35,14,15],fishwife:[13,35,15,14],
 rideW:[32,24,27],rideWd:[4,24,31],rideM:rider,rideMd:rider,courier
}
export const streetFaces=actor=>portraitCells[actor.n]||actor.face
export const faceColumns=6
// The old street profile fell back 28–32 mm from the nose to the
// mouth, then came forward to the point of the chin. In the six
// drivers the lip lies 6–16 mm behind the tip. Fit in the undistorted
// frame of the drawing so a smile never slides around the cheek.
const profiles={
 // bridge, nose, upper lip, lower lip, chin, width at the jaw
 boy:[105,117,106,102,102,1.01],girl:[103,111,103,99,94,.98],
 child:[105,112,106,101,94,1.02],sitgirl:[104,113,104,98,94,.98],
 lady:[104,114,104,100,93,.98],sitlady:[104,114,104,98,91,.98],
 auntie:[103,117,111,102,97,1.04],fishwife:[98,112,108,103,96,1.04],
 uncle:[102,117,106,100,99,1.02],situncle:[103,120,108,100,96,1.04],
 grandpa:[99,112,99,94,90,.96],fisher:[100,116,102,97,93,.98],
 granny:[101,114,102,98,94,.98],sitgranny:[100,115,105,99,91,1.01],
 courier:[104,119,107,103,104,1.04],porter:[105,119,108,108,106,1.065],
 fishman:[102,118,108,106,104,1.05],tourist:[104,116,109,104,102,1.03],
 clerk:[104,116,106,101,99,.97],sitclerk:[104,117,106,101,100,.99],
 sitman:[105,121,110,105,103,1.025],
 rideW:[103,113,105,99,96,.99],rideWd:[103,113,105,99,96,.99]
}
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
function profile(a,p,g,sc){
 const style=profiles[a.n]
 if(!style)return
 const [b,tip,lip,under,chin,width]=style
 const round=a.n==='girl'||a.n==='sitgirl'
 const taper=a.n==='lady'||a.n==='sitlady'||a.n.startsWith('rideW')
 for(let i=0;i<p.length;i+=4){
  if(g[i]!==5||p[i+3]!==1&&p[i+3]!==11)continue
  const x=p[i]*sc-a.head[0],u=Math.abs(x),y=a.head[1]-p[i+1]*sc
  const z=p[i+2]*sc-a.head[2]
  if(y<-.052||z<.015)continue
  const soft=smooth((y+.052)/.054)*smooth((z-.015)/.070)
  const middle=1-smooth((u-.012)/.064)
  const point=smooth((.058-y)/.026)
  // Preserve the original width of the nostrils. Press the two
  // flanks down gradually as they approach the cheekbone.
  const nose=smooth((y+.003)/.028)*smooth((.031-u)/.020)
  const front=b-105+nose*(tip-122-b+105)
  const gap=smooth((y-.063)/.025)
  const mouth=lip-98+(under-lip+5)*gap
  const c=smooth((y-.082)/.032)
  const delta=(1-point)*((1-c)*mouth+c*(chin-98))+point*front
   +1.5*smooth((y-.048)/.012)*smooth((.079-y)/.015)
  const cheek=(1-middle)*smooth((y-.06)/.052)
  p[i+2]+=Math.round((delta*.001*middle+.003*cheek)*soft/sc)
  p[i]+=Math.round(x*soft*cheek*(width-1)/sc)
  // Let the jaw turn in under the lip. Keep the eye line fixed so a
  // smile still follows the lip drawing rather than stretching the eyes.
  if(round||taper){
   const curve=smooth((y-.059)/.078)
   const rise=round?.005:a.n==='sitlady'?.012:.009
   p[i+1]+=Math.round(curve*rise/sc)
   const philtrum=smooth((y-.033)/.022)*smooth((.069-y)/.014)
   p[i+2]+=Math.round((.004*philtrum+.003*smooth((y-.046)/.018)-curve*.006)*middle*soft/sc)
   p[i]-=Math.round(x*smooth((y-.05)/.068)*soft*(round?.047:.064)/sc)
  }
 }
}

export function fitProfile(a,mesh){
 if(!profiles[a.n]&&!a.n.startsWith('ride'))return mesh
 const p=mesh.p.slice(),n=mesh.n.slice(),g=mesh.g.slice()
 profile(a,p,g,mesh.sc)
 streetProfile(a,p,n,g,mesh.sc)
 return {...mesh,p,n,g}
}
export function portrait(a,mesh,refine=true){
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
 if(!refine)tris=0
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
  if(a.n.startsWith('ride')&&m===0&&Math.abs(x)>.087){
   // Fold the pinna under the foam liner.
   p[j]-=Math.round(.013*Math.sign(x)*smooth((Math.abs(x)-.087)/.021)/sc)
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
  if(refine&&G[4*i]===5&&P[4*i+3]<=1&&P[4*j+3]===P[4*i+3]&&P[4*h+3]===P[4*i+3]){
   const x=mid(i,j),y=mid(j,h),z=mid(h,i)
   idx.set([i,x,z,x,j,y,y,h,z,x,y,z],write);write+=12
  }else {idx[write++]=i;idx[write++]=j;idx[write++]=h}
 }
 const ts=write/3
 idx.set(I.subarray(end),write);write+=I.length-end
 profile(a,p.subarray(0,vert),g,sc)
 streetProfile(a,p.subarray(0,vert),n,g,sc)
 return {p:p.slice(0,vert),g:g.slice(0,vert),n:n.slice(0,vert),i:idx.subarray(0,write),ts,t:write/3,sc}
}
