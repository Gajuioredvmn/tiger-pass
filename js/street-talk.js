// Make small, local scenes out of people already looking at one another.
// Only run when the street loads or the set of people changes. The colour
// bytes of the old unrigged models are free on the new crowd meshes.
import {streetGap} from './feet.js'
const size=1.88
const key=(x,z)=>x*65536+z

export function conversations(street,land){
 const {groups,base,da,off}=street
 const grid=new Map(),pairs=[],partner=new Int32Array(off.length).fill(-1)
 for(const {a,m,kind} of groups){
  if(kind>=6)continue
  for(let i=a;i<a+m;i++){
   da[i*16+7]=0
   const p=i*8
   if(off[i]||base[p+4]>.1)continue
   const ax=base[p],az=base[p+2],angle=base[p+3]
   const x=Math.floor(ax/size),z=Math.floor(az/size)
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const nearby=grid.get(key(x+dx,z+dz))
    if(!nearby)continue
    for(const j of nearby){
     const q=j*8,X=base[q]-ax,Z=base[q+2]-az
     const d2=X*X+Z*Z
     if(street.family?.[i]===j){
      // A child looks up at the accompanying adult beside them,
      // rather than starting a chat across the pavement.
      const d=Math.atan2(X,Z)
      pairs.push({i,j,first:Math.sin(d-angle),second:Math.sin(d+Math.PI-base[q+3]),
       merit:-1,family:true})
      continue
     }
     // Do not lean towards a stranger on the far side of a rail, a
     // different level, or the back of another customer's chair.
     if(d2>size*size||d2<.66||Math.abs(base[p+1]-base[q+1])>.18)continue
     const dir=Math.atan2(X,Z),aa=dir-angle,bb=dir+Math.PI-base[q+3]
     const f=Math.cos(aa),g=Math.cos(bb)
     if(Math.min(f,g)<.56)continue
     if(land&&kind<4&&streetGap(land,ax+X*.5,az+Z*.5)<.018)continue
     pairs.push({i,j,first:Math.sin(aa),second:Math.sin(bb),
      merit:d2*.33+2-f-g})
    }
   }
   const idx=key(x,z)
   if(!grid.has(idx))grid.set(idx,[])
   grid.get(idx).push(i)
  }
 }
 pairs.sort((a,b)=>a.merit-b.merit)
 for(const {i,j,first,second,family} of pairs){
  if(partner[i]!==-1||partner[j]!==-1)continue
  partner[i]=j;partner[j]=i
  const phase=(i*57+j*103)&255,tempo=(i*163+j*49)&255
  const set=(n,gaze,who)=>da.set([128+Math.round(124*gaze),phase,tempo,who],n*16+4)
  if(family){
   const child=(da[i*16+3]>>3)===6
   set(i,first,child?3:4);set(j,second,child?4:3)
  }else{
   set(i,first,1);set(j,second,2)
  }
 }
 street.partner=partner
 street.U.uDat.value.needsUpdate=true
}

// Taking a taxi removes the original street instance. Its partner
// should no longer carry on a conversation with an empty space.
export function leaveConversation(street,index){
 const partner=street?.partner
 if(!partner||partner[index]<0)return
 const other=partner[index]
 partner[other]=partner[index]=-1
 street.da[index*16+7]=street.da[other*16+7]=0
 street.U.uDat.value.needsUpdate=true
}
