import * as T from '../lib/three.module.min.js'

// The seat face already follows the body. Add thickness outwards only.
// Both skins follow the same compression keys. The welt closes the two
// independent outlines and stays on their evaluated positions at all times.
function piping(m,trace){
 const {frame,offset,rear,face}=trace.welt
 const P=m.geometry.getAttribute('position'),N=m.geometry.getAttribute('aN')
 const scale=1/(1000*m.scale.x)
 const ids=[...new Set([...frame,...trace.index])]
 const pos=ids.map(i=>[P.getX(i),P.getY(i)]),normals=ids.map(i=>[N.getX(i),N.getY(i),N.getZ(i)])
 frame.forEach((i,j)=>P.setXY(i,Math.round(P.getX(i)+offset[j][0]*scale),Math.round(P.getY(i)+offset[j][1]*scale)))
 const colors=[],indices=[],geometry=new T.BufferGeometry()
 const widths=[0,.103,.128,.16,.42,.83,1]
 const hues=[0x24242b,0x5b585b,0x8c8280,0x1a1a21,0x29282f,0x1b1a20,0x101014]
 const M=widths.length,n=face.length
 const v=new T.BufferAttribute(new Float32Array(n*3*M),3)
 for(let i=0;i<n;i++){
  const a=i*M,b=((i+1)%n)*M
  const light=.55+.45*Math.min(1,P.getY(face[i])*m.scale.x)
  for(let j=0;j<M;j++){
   new T.Color(hues[j]).multiplyScalar(light).toArray(colors,3*(a+j))
   if(j+1<M)indices.push(a+j,a+j+1,b+j+1,a+j,b+j+1,b+j)
  }
 }
 geometry.setAttribute('position',v)
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(indices)
 const cover=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 cover.frustumCulled=false
 cover.layers.mask=m.layers.mask
 m.add(cover)
 function update(){
  for(let i=0;i<n;i++){
   const a=4*face[i],b=4*rear[i],p=P.array
   for(let j=0;j<M;j++){
    const t=widths[j]
    v.setXYZ(i*M+j,p[a]*(1-t)+p[b]*t,p[a+1]*(1-t)+p[b+1]*t,p[a+2]*(1-t)+p[b+2]*t)
   }
  }
  v.needsUpdate=true
 }
 function dispose(){
  cover.removeFromParent()
  geometry.dispose();cover.material.dispose()
  ids.forEach((i,j)=>{P.setXY(i,...pos[j]);N.setXYZ(i,...normals[j])})
  P.clearUpdateRanges();N.clearUpdateRanges()
  P.needsUpdate=N.needsUpdate=true
 }
 return {cover,update,dispose}
}


// Only deform the parked body owned by the opened driver door.
export function fitBolster(cv,trace){
 const m=cv.meshL[0],g=m.geometry
 const welt=piping(m,trace)
 const pt=g.getAttribute('position'),normal=g.getAttribute('aN')
 const {time,index,pressure,forward}=trace
 const n=index.length
 const base=new Float32Array(n*2),sum=new Float32Array(n*3)
 const slot=new Int32Array(pt.count).fill(-1)
 const P=pt.array,sc=1/(m.scale.x*1000)
 const abc=g.getIndex().array,faces=[],bounds=[]
 index.forEach((j,k)=>{
  slot[j]=k
  base[2*k]=P[4*j];base[2*k+1]=P[4*j+1]
 })
 index.slice().sort((a,b)=>a-b).forEach(j=>{
  const last=bounds.at(-1)
  if(last&&j<last[1]+9)last[1]=j
  else bounds.push([j,j])
 })
 for(let i=0;i<abc.length;i+=3){
  const a=abc[i],b=abc[i+1],c=abc[i+2]
  if(slot[a]>=0||slot[b]>=0||slot[c]>=0)faces.push(a*4,b*4,c*4)
 }
 function notice(attr){
  if(attr.clearUpdateRanges){
   attr.clearUpdateRanges()
   for(const [lo,hi] of bounds)attr.addUpdateRange(4*lo,4*(hi-lo+1))
  }
  attr.needsUpdate=true
 }
 let stamp=NaN
 const fit=t=>{
  const timeNow=Math.max(time[0],Math.min(time.at(-1),t))
  if(stamp===timeNow)return
  stamp=timeNow
  let j=0
  while(j<time.length-2&&time[j+1]<stamp)j++
  const f=(stamp-time[j])/(time[j+1]-time[j]),a=pressure[j],b=pressure[j+1]
  for(let k=0;k<n;k++){
   const d=(a[k]+(b[k]-a[k])*f)*sc,offset=index[k]*4
   const slide=forward?(forward[j][k]*(1-f)+forward[j+1][k]*f)*sc:0
   P[offset]=Math.round(base[2*k]+slide-.1*d)
   P[offset+1]=Math.round(base[2*k+1]-d)
  }
  sum.fill(0)
  for(let k=0;k<faces.length;k+=3){
   const a=faces[k],b=faces[k+1],c=faces[k+2]
   const u=P[b]-P[a],v=P[b+1]-P[a+1],w=P[b+2]-P[a+2]
   const p=P[c]-P[a],q=P[c+1]-P[a+1],r=P[c+2]-P[a+2]
   const x=v*r-w*q,y=w*p-u*r,z=u*q-v*p
   for(let i=k;i<k+3;i++){
    const off=slot[faces[i]>>2]*3
    if(off>=0){sum[off]+=x;sum[off+1]+=y;sum[off+2]+=z}
   }
  }
  for(let k=0;k<n;k++){
   const x=sum[k*3],y=sum[k*3+1],z=sum[k*3+2],length=Math.hypot(x,y,z)
   if(length>1e-6)normal.setXYZ(index[k],x/length,y/length,z/length)
  }
  notice(pt)
  notice(normal)
  welt.update()
 }
 fit.welt=welt
 fit(time[0])
 return fit
}
