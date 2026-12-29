// The first LOD riders and their hardware are different packs. Measure
// the actual indexed triangles in one common frame. Both assemblies turn
// rigidly about the same stem, so clearance here holds through a turn.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {KIND} from '../js/traffic.js'
import {TrafficView,join} from '../js/traffic-view.js'
import {buildCrowd} from '../js/crowd.js'
import {sharedUniforms} from '../js/env.js'
import * as T from '../lib/three.module.min.js'
const read=async f=>parsePack(await fetchBuf('data:image/png;base64,'+
 (await readFile(new URL('../data/'+f+'.png',import.meta.url))).toString('base64')))
const data=join(await read('cars/street'),await read('cars/street2'))
const sh=sharedUniforms(),atlas={},people=buildCrowd(await read('crowd'),atlas,'',sh,1)
const ctx=new Proxy({fillText(){}},{get(o,k){return o[k]||(()=>{})}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const world={cars:[],scene:new T.Scene(),qn:'low',folk:{C:people},track:{kit:{id:'tp'}}}
const tv=new TrafficView(data,sh,world)
const {Vector3:V,Triangle,Ray,Box3}=T
const bar=new T.Line3(new V(.332,1.045,.23), new V(.300,1.050,.345))
const v=new V(),r=new Ray(),hit=new V(),ab=new V()
function crosses(x,y){
 const {a,b,c}=x
 function edge(h,l){
  r.origin.copy(h)
  r.direction.subVectors(l,h)
  const d=r.direction.length()
  if(d<1e-9)return false
  r.direction.multiplyScalar(1/d)
  return r.intersectTriangle(y.a,y.b,y.c,false,hit)&&h.distanceTo(hit)<=d
 }
 return edge(a,b)||edge(b,c)||edge(c,a)
}
function points(q,sc,group,side){
 const P=q.attributes.position,I=q.index.array,G=q.attributes.aG
 const out=[]
 for(let i=0;i<I.length;i+=3){
  const k=I[i],mat=P.getW(k),g=G?.array[4*k]
  // Negative AO marks the fallback occupant, hidden while our rider is shown.
  if(!group&&q.attributes.aN.getW(k)<0)continue
  if(group&&(mat!==0||g!==3&&g!==4))continue
  const p=j=>{
   const w=I[i+j],a=P.getX(w)*sc,b=P.getY(w)*sc,c=P.getZ(w)*sc
   return group?new V(c+.022-.260,b+.020,side*(-a-.007*Math.sign(a))):new V(a,b,side*c)
  }
  const tri=new Triangle(p(0),p(1),p(2))
  const box=new Box3().setFromPoints([tri.a,tri.b,tri.c])
  if(box.min.y>1.104||box.max.y<.971||box.min.x>.422||box.max.x<.193||box.max.z<.170)continue
  out.push({tri,box,name:group?'hand':data.h.mats[mat]})
 }
 return out
}
for(const key of ['rideM','rideW'])for(const side of [-1,1]){
 const {a,q}=people.seats.at(key,0)
 const hands=points(q,a.l[0].sc,true,side)
 let min=1,max=0
 for(const {tri} of hands)for(let i=0;i<=6;i++)for(let j=0;j<=6-i;j++){
  ab.copy(tri.a).multiplyScalar(1-i/6-j/6).addScaledVector(tri.b,i/6).addScaledVector(tri.c,j/6)
  const d=bar.closestPointToPoint(ab,true,v).distanceTo(ab)
  min=Math.min(min,d);max=Math.max(max,d)
 }
 assert.ok(hands.length>500)
 // Grips have 20 mm radius. Check there is no floating hand either.
 assert.ok(min>=.020&&min<=.0235&&max<=.084,key+' '+side+' '+min)
 console.log(key,side,hands.length,'triangles. Closest gap (mm)',((min-.02)*1000).toFixed(2))
 for(const kind of ['scoot','moto']){
  const m=tv.parts[kind].body[0]
  const hardware=points(m.geometry,m.matrix.elements[0],false,side)
  assert.ok(hardware.length>=140&&['steel','alloy','black'].every(m=>hardware.some(x=>x.name===m)))
  const hits={}
  for(const h of hands)for(const l of hardware)if(h.box.intersectsBox(l.box)&&
   (crosses(h.tri,l.tri)||crosses(l.tri,h.tri))){
   hits[l.name]=(hits[l.name]||0)+1
  }
  assert.deepEqual(hits,{},kind+' '+key+' '+side+' hand intersects '+JSON.stringify(hits))
 }
}
console.log('Both riders and both handlebars clear, including brake levers and mirrors.')

const cam={position:{x:0,y:1,z:0},fov:60}
const bus=(x,kind='bus')=>({kind,K:KIND[kind],no:1150+x,v:4,x,y:0,z:0,psi:0,pit:.03,rol:0,
 spin:1,steer:.1,fade:1,gr:.01,ls:180,ld:2,paint:[.3,.44,.22],flags:0,lamp:15,dents:[],hurt:0})
const draw=list=>tv.draw(list,cam,1/60,.9,null,1)
draw([bus(6)])
// The wheel tube is part of the chassis and the rotating hub shares
// the driver's mesh. Check the actual indices on the two bus models.
const hub=new V(3.95,1.385,-.74),axis=new V(.78801,-.61566,0).normalize()
const item=(a,b,c)=>({tri:new Triangle(a,b,c),box:new Box3().setFromPoints([a,b,c])})
for(let j=0;j<2;j++){
 const m=tv.parts.bus.body[j],scale=m.matrix.elements[0]
 const src=m.geometry.attributes.position,I=m.geometry.index.array
 const wheel=[]
 for(let i=0;i<m.frame;i+=3){
  if(data.h.mats[src.getW(I[i])]!=='black')continue
  const p=k=>new V().fromBufferAttribute(src,I[i+k]).multiplyScalar(scale)
  if(p(0).distanceTo(hub)<.24)wheel.push(item(p(0),p(1),p(2)))
 }
 const g=tv.crew[j].geometry,A=g.attributes,P=A.position
 const Q=g.index.array
 const v=new V(),h=new V(),min=[1,1],max=[0,0]
 let count=0
 for(let step=-6;step<=6;step++){
  let hits=0,wrists=0
  const turn=step*.50/6
  for(let i=0;i<Q.length;i+=3){
   const a=Q[i]
   if(A.aRig.getW(a)!==0||P.getX(a)<3.73)continue
   const palm=A.aTile.getW(a)<-.5&&A.aTile.getX(a)===0
   if(!palm&&A.aTile.getW(a)<-.5)continue
   const p=k=>{
    const pos=new V().fromBufferAttribute(P,Q[i+k])
    const angle=palm?turn:turn*T.MathUtils.smoothstep(pos.x,3.62,3.86)
    return pos.sub(hub).applyAxisAngle(axis,angle).add(hub)
   }
   const tri=item(p(0),p(1),p(2))
   if(palm&&step===0){
    const s=tri.tri.a.z<-.74?0:1
    for(let a=0;a<=8;a++)for(let b=0;b<=8-a;b++){
     h.copy(tri.tri.a).multiplyScalar(a/8).addScaledVector(tri.tri.b,b/8)
       .addScaledVector(tri.tri.c,1-(a+b)/8).sub(hub)
     const t=axis.dot(h),radius=v.copy(h).addScaledVector(axis,-t).length()
     const d=Math.hypot(radius-.22,t)
     min[s]=Math.min(min[s],d);max[s]=Math.max(max[s],d)
    }
    count++
   }
   for(const tube of wheel)if(tube.box.intersectsBox(tri.box)&&
    (crosses(tube.tri,tri.tri)||crosses(tri.tri,tube.tri))){
    if(palm)hits++
    else wrists++
   }
  }
  assert.equal(hits+wrists,0,'bus hand through rim at '+turn+' rad, LOD '+j)
 }
 assert.ok(count>=(j?300:900)&&wheel.length>=280)
 for(let side=0;side<=1;side++){
  assert.ok(min[side]>.014&&min[side]<.019,'bus palm should be in reach of the 14mm rim')
  assert.ok(max[side]<.108)
 }
}
tv.dispose();people.dispose()
console.log('Bus wheel contact checked at 13 turn angles on both levels of detail.')
