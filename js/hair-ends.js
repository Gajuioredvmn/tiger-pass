// Pen lines which leave the edge of a swept lock. Use its real rings,
// not a second haircut guessed from the size of the head. Three sides
// at the root taper to one point. Only the walk-up needs this buffer.
import * as T from '../lib/three.module.min.js'
import {strandVS} from './hair.js'
import {ramp} from './hair-sweep.js'

const {sin,cos,abs,round,min,max}=Math
const clamp=x=>min(255,max(0,round(x)))
const vec=()=>new T.Vector3()

export function looseEnds(face){
 const {driver:id,wisps}=face.userData
 const bob=id==='kitsune',curl=id==='mikado',ming=id==='tsubame'
 const grey=id==='okami',short=grey||id==='rusa'
 const {position,paint,strand,bundle,lockWeight}=face.attributes
 const P=[],N=[],A=[],F=[],C=[],I=[],L=[],S=[],W=[]
 const a=vec(),b=vec(),edge=vec(),up=vec(),tip=vec(),q=vec(),normal=vec()
 const read=(v,i)=>v.fromBufferAttribute(position,i).multiplyScalar(.01)
 let step=0
 for(let k=0;k<wisps?.length;k+=3){
  const first=wisps[k],rows=wisps[k+1],sides=wisps[k+2],mid=sides===6?2:1
  const last=first+sides*rows
  const front=strand.getW(last),seed=strand.getZ(last)
  const back=position.getX(last)<-7900&&position.getY(last)<2000
  const hem=bob&&position.getY(last)<-5000
  const roots=position.getY(first)
  const outward=position.getZ(last)>0?1:-1
  const pigment=paint.getX(first)
  const forks=(short?(back||grey&&pigment>129):(front>.55||back||hem||rows>=9))?2:1
  const span=min(rows-1,short?5:hem?9:7)
  // Match the tangent of the parent right up to the tip.
  read(tip,last+mid).sub(read(a,last-sides+mid)).normalize()
  for(let split=0;split<forks;split++){
   const sign=step++%2?1:-1
   const phase=(seed+.278*split+.173*(k%5))%1
   const strength=sin(17.41*phase+step),angle=2*phase-1
   const bright=split&&short||phase>.83
   const shade=bright?(short?1.41:1.25):.49+.16*strength
   const width=(.78+.35*strength)*(short?.82:front>.42?.98:1.12)
   const begin=split?max(1,rows-span-2):rows-span
   const finish=split?rows-1:rows
   const reach=(back?22:12)+6*strength+(ming?10:curl?6:hem?9:0)
   const stroke=(split?.38:1)*(short?6:front>.58?8:13)+4*angle
   const delay=strand.getY(last)
   for(let i=begin;i<=finish;i++){
    const f=first+i*sides,j=f+mid
    const t=(i-begin)/(finish-begin),free=ramp(.18,1,t)
    const flourish=sin(Math.PI*t)*t
    const amount=.24+.76*ramp(0,.39,t)
    read(q,j);read(a,f);read(b,f+2*mid)
    edge.subVectors(b,a).normalize()
    up.fromBufferAttribute(face.attributes.normal,j).normalize()
    q.lerp(sign>0?b:a,(split?.25:.59)+.15*strength)
    // Offset the outer ink from the parting just enough to draw
    // against the sky. The thinner return stroke crosses the ridge.
    q.addScaledVector(up,-.34+(split?.9:2)*amount+(2+2*angle)*flourish)
    q.addScaledVector(edge,sign*((split?.65:3.4)*free+(.84+angle)*flourish*6))
    q.addScaledVector(tip,free*stroke)
    if(hem)q.z+=outward*(6+5*strength)*flourish
    if(curl&&roots>5900)q.y+=9*flourish
    const radius=width*amount*(1-t*t)
    const base=P.length/3
    for(let s=0;s<3;s++){
     const l=base+s,next=base+(s+1)%3
     if(i>begin){
      I.push(l-3,next-3,t===1?base:l)
      if(t<1)I.push(l,next-3,next)
     }
     if(t===1&&s)continue
     normal.copy(edge).multiplyScalar(s===1?.866:s===2?-.866:0)
      .addScaledVector(up,s?-.5:1)
     const x=round(10*(q.x+normal.x*radius)),y=round(10*(q.y+normal.y*radius)),z=round(10*(q.z+normal.z*radius))
     P.push(x,y,z)
     A.push(x-round(10*free*reach),y+round(10*free*(14+5*angle)),z+round(10*free*(7*outward+5*sign)))
     N.push(round(normal.x*127),round(normal.y*127),round(normal.z*127))
     F.push(round(255*t),round(255*delay),round(255*phase),short?3:hem?2:front>.34?1:0)
     for(let c=0;c<3;c++)C.push(clamp(paint.array[4*j+c]*shade+(bright?8:0)))
     C.push(3)
     for(let c=0;c<4;c++){
      L.push(lockWeight.array[4*j+c])
      S.push(strand.array[4*j+c])
     }
     W.push(bundle.getX(j))
    }
   }
  }
 }
 const out=new T.BufferGeometry()
 for(const [key,data,dim,norm] of [
  ['position',new Int16Array(P),3],['air',new Int16Array(A),3],
  ['normal',new Int8Array(N),3],['fibre',new Uint8Array(F),4],
  ['paint',new Uint8Array(C),4],['lockWeight',new Uint8Array(L),4,true],
  ['strand',new Uint8Array(S),4,true],['bundle',new Uint8Array(W),1]
 ])out.setAttribute(key,new T.BufferAttribute(data,dim,!!norm))
 out.setIndex(new T.BufferAttribute(new Uint16Array(I),1))
 return out
}

export const fibreVS=strandVS+`
 in vec3 position,air,normal;
 in vec4 paint,fibre;
 uniform float strokeZoom;
 vec3 stroke(){
  vec3 p=comb(position*.0001);
  float seed=fibre.z/255.,t=fibre.x/255.,lag=fibre.y/255.;
  bool crop=fibre.w==3.;
  float turn=sin(6.283*seed+7.9*t-3.21*lag-ripple.y);
  float load=clamp(.72*ripple.x+.41*sweep.z,0.,1.);
  float edge=t*t*(2.-t);
  float lift=load*(.68+.28*turn+.14*seed);
  p+=(air-position)*.0001*lift;
  p.z+=edge*(.0037*turn*load+.011*sweep.x);
  p.y+=edge*(.0031*turn+.0017*ripple.w*sin(8.*t-ripple.z+seed*5.))*load;
  // At a distance boost a few contour lines only. Never move a root.
  float pen=strokeZoom*step(fract(37.19*seed),.28);
  float flare=pen*smoothstep(0.,.32,t)*(1.-smoothstep(.65,1.,t));
  return p+normal*(flare*(.0028/127.)*(crop?.62:1.));
 }`
