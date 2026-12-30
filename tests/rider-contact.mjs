// The first LOD riders and their hardware are different packs. Measure
// the actual indexed triangles in one common frame. Both assemblies turn
// rigidly about the same stem, so clearance here holds through a turn.
import assert from 'node:assert/strict'
import {faceTree,treeOverlap,faceHit} from './mesh-contact.js'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {column} from '../js/street-grip.js'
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

// Both the articulated atlas and the crowd fallback have boots. Run
// each through the full release/plant path against the actual LOD,
// measuring indexed surfaces rather than ankle or foot proxies.
function riderSoles(kind,level,key){
 const pack=tv.parts[kind],bike=pack.body[level],model=pack.legs[level]
 const {a,q}=key?people.seats.at(key,0):{q:model.geometry}
 const {position:p,aG:group,aStop:end}=q.attributes,ids=q.index.array
 const k=key?a.l[0].sc:model.matrix.elements[0],shoes=[],panels=[]
 const {attributes:{position:B},index:{array:I}}=bike.geometry,s=bike.matrix.elements[0]
 const point=(p,i,k)=>new V().fromBufferAttribute(p,i).multiplyScalar(k)
 const face=(a,b,c)=>({tri:new Triangle(a,b,c),box:new Box3().setFromPoints([a,b,c])})
 for(let j=0;j<bike.frame;j+=3){
  const t=face(point(B,I[j],s),point(B,I[j+1],s),point(B,I[j+2],s))
  const {min,max}=t.box
  if(max.x>=-.13&&min.x<=.402&&min.y<.55&&max.y>=0)panels.push(t)
 }
 for(let j=0;j<ids.length;j+=3){
  const v=ids[j]
  if(key?![1,2].includes(group.array[v*4]):p.getY(v)*k>.524)continue
  shoes.push([v,ids[j+1],ids[j+2]])
 }
 const name=kind+' '+level+' '+(key||'packed')
 assert.ok(panels.length>30&&shoes.length>=130,name)
 const marked=new Set(shoes.flat())
 for(let i=0;i<=100;i++){
  const t=i/100,f=t*t*(3-2*t),points=[]
  let low=Infinity
  for(const i of marked){
   let v=point(p,i,k)
   if(key){
    // crowd.js maps the same foot path to either side at a small
    // phase offset. Test each phase on both sides.
    const z=Math.sign(v.x),out=Math.sin(Math.PI*.5*Math.min(1,t/.63)),lift=Math.sin(Math.PI*t)
    v.set(v.z-.389+.357-.087*t+.080*lift-.26,v.y-.386+.414-.344*f+.083*lift,
     -v.x+z*(.155-.108-.197*out))
   }else{
    const weight=1-T.MathUtils.smoothstep(v.y,.40,.90)
    const lift=4*f*(1-f)*weight,rest=(1-f)*weight
    v.lerp(point(end,i,k),f)
    v.z+=Math.sign(v.z)*(lift*.101-.031*rest)
    v.x-=lift*.033+.034*rest
    v.y+=lift*.107+.0385*rest
   }
   points[i]=v
   low=Math.min(low,v.y)
  }
  if(!i)assert.ok(low>=.344&&low<.351,name+' floats off mat '+low)
  if(i===100)assert.ok(low>=-.001&&low<.017,name+' floats off road '+low)
  for(const [i,j,k] of shoes){
   const a=face(points[i],points[j],points[k])
   for(const b of panels)if(a.box.intersectsBox(b.box)){
    if(crosses(a.tri,b.tri)||crosses(b.tri,a.tri))assert.fail(name+' intersects at '+t+' '+hit.toArray())
   }
  }
 }
}
for(const kind of ['scoot','moto'])for(const lod of [0,1]){
 for(const key of ['rideM','rideW',null])riderSoles(kind,lod,key)
}
console.log('Boots clear the deck, lip, cubby and shroud through 101 steps per rider and LOD.')

const cam={position:{x:0,y:1,z:0},fov:60}
const bus=(x,kind='bus')=>({kind,K:KIND[kind],no:1150+x,v:4,x,y:0,z:0,psi:0,pit:.03,rol:0,
 spin:1,steer:.1,fade:1,gr:.01,ls:180,ld:2,paint:[.3,.44,.22],flags:0,lamp:15,dents:[],hurt:0})
const draw=list=>tv.draw(list,cam,1/60,.9,null,1)
draw([bus(6)])
// The wheel tube is part of the chassis and the rotating hub shares
// the driver's mesh. Check the actual indices on the two bus models.
const hub=new V(3.95,1.385,-.74),axis=new V(.78801,-.61566,0).normalize()
const item=(a,b,c)=>({tri:new Triangle(a,b,c),box:new Box3().setFromPoints([a,b,c])})
for(const kind of ['bus','coach'])for(let j=0;j<2;j++){
 const m=tv.parts[kind].body[j],scale=m.matrix.elements[0]
 const src=m.geometry.attributes.position,I=m.geometry.index.array
 const wheel=[]
 for(let i=0;i<m.frame;i+=3){
  if(data.h.mats[src.getW(I[i])]!=='black')continue
  const p=k=>{
   const p=new V().fromBufferAttribute(src,I[i+k]).multiplyScalar(scale)
   if(kind==='coach')p.y-=.30
   return p
  }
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
  assert.equal(hits+wrists,0,kind+' hand through rim at '+turn+' rad, LOD '+j)
 }
 assert.ok(count>=(j?300:900)&&wheel.length>=280)
 for(let side=0;side<=1;side++){
  assert.ok(min[side]>.014&&min[side]<.019,'bus palm should be in reach of the 14mm rim')
  assert.ok(max[side]<.108)
 }
}
// Every close non-bus driver has a different world-space steering column.
// Check triangles in the packed chassis coordinates, including the spokes
// and the portion of the sleeve connecting a rotating cuff to an elbow.
for(const [kind,rig] of Object.entries(column)){
 const car=tv.parts[kind].body[0],g=car.geometry
 const sc=car.matrix.elements[0],P=g.attributes.position,N=g.attributes.aN,I=g.index.array
 const center=new V().fromArray(rig.hub),axis=new V(rig.nx,-rig.ny,0)
 const points=new Map(),rim=[],hold=[],arm=[],radii=[1,1]
 let loose=0
 function point(id){
  if(!points.has(id))points.set(id,new V().fromBufferAttribute(P,id).multiplyScalar(sc).sub(center))
  return points.get(id)
 }
 for(let i=0;i<I.length;i+=3){
  const a=I[i],b=I[i+1],c=I[i+2]
  const flags=+(P.getW(a)>=128)+ +(P.getW(b)>=128)+ +(P.getW(c)>=128)
  if(!flags){
   // Old wheel segments must not remain under the new one, and the
   // connector should still be under the steering wheel's centre.
   if(i>=car.frame)continue
   if(Math.abs(P.getX(a)*sc-center.x)>.25||Math.abs(P.getY(a)*sc-center.y)>.25)continue
   if(!['black','leather','metal','steel'].includes(data.h.mats[P.getW(a)]))continue
   if([a,b,c].every(k=>{
    const p=point(k),d=p.dot(axis),r=Math.sqrt(Math.max(0,p.lengthSq()-d*d))
    return Math.abs(d)<.034&&Math.abs(r-rig.radius)<.029
   }))loose++
   continue
  }
  const tri=item(point(a),point(b),point(c))
  if(i<car.frame){
   assert.equal(flags,3)
   assert.ok(N.getW(a)>0)
   rim.push(tri)
  }else{
   assert.ok(N.getW(a)<0)
   if(data.h.mats[P.getW(a)-128]==='skin'){
    assert.equal(flags,3)
    hold.push(tri)
   }else arm.push([a,b,c])
  }
 }
 assert.equal(loose,0,kind+' retains part of the old steering wheel')
 assert.ok(hold.length>=900&&rim.length>=460&&arm.length>=120,kind+' lost the near grip')
 assert.ok(P.count<65536&&data.h.mats.length<128,kind+' packed attributes out of range')
 const hits=(a,b)=>a.box.intersectsBox(b.box)&&(crosses(a.tri,b.tri)||crosses(b.tri,a.tri))
 let through=0,cuff=0
 // Every finger and the rim turn by exactly the same angle, so their
 // relative contact is invariant. Measure in the rest system once.
 for(const h of hold){
  for(const r of rim)if(hits(h,r))through++
  const side=h.tri.a.z>0?1:0
  for(let a=0;a<=6;a++)for(let b=0;b<=6-a;b++){
   const u=v.copy(h.tri.a).multiplyScalar(a/6).addScaledVector(h.tri.b,b/6)
     .addScaledVector(h.tri.c,1-(a+b)/6)
   const d=u.dot(axis),r=u.addScaledVector(axis,-d).length()
   radii[side]=Math.min(radii[side],Math.hypot(r-rig.radius,d))
  }
 }
 for(let step=-6;step<=6;step++){
  const a=step*.37/6
  const local=id=>P.getW(id)>=128?point(id):point(id).clone().applyAxisAngle(axis,-a)
  for(const ring of arm){
   const sleeve=item(...ring.map(local))
   for(const r of rim)if(hits(sleeve,r))cuff++
  }
 }
 assert.equal(through,0,kind+' finger through steering wheel')
 assert.equal(cuff,0,kind+' sleeve through steering wheel')
 for(const d of radii)assert.ok(d>.014&&d<.019,kind+' hand separated from steering wheel')
}
tv.dispose();people.dispose()
console.log('Checked 13 steering angles on both bus and coach LODs and all 19 near road drivers.')
// Test the deformed positions, including both extremes of the reading
// movement and an oblique brake load. A fist that misses the case fails
// even if the case passes the intersection test.
for(const [j,m] of tv.crew.entries()){
 const {attributes:A,index:{array:I}}=m.geometry
 const {position:P,aRig:R,aUV:U,aTile:L}=A
 for(const [angle,load] of [[0,0],[.174,.055],[.174,-.055],[-.024,-.055],[-.024,.055]]){
  const pts=Array.from({length:P.count},(_,k)=>{
   const v=new V().fromBufferAttribute(P,k)
   const f=L.getW(k)<-1.5?T.MathUtils.smoothstep(U.getZ(k),.10,.19):0
   if(f){
    const pivot=new V(R.getX(k)+.046,1.185,0)
    v.sub(pivot).applyAxisAngle(new V(0,0,1),angle*f).add(pivot)
   }
   const k0=T.MathUtils.smoothstep(T.MathUtils.lerp(v.y,1.335,f),.98,1.68)
   v.addScaledVector(new V(-load*.58,-.15*Math.SQRT2*Math.abs(load),load*.58),k0)
   return v
  })
  for(const seat of [1,2,3,4,7]){
   const read=seat===3,prop=[],hands=[[],[]],legs=[]
   for(let n=0;n<I.length;n+=3){
    const k=I[n]
    if(R.getW(k)!==seat)continue
    const code=L.getX(k),tag=L.getW(k)
    if(tag>0)continue
    const t=item(pts[k],pts[I[n+1]],pts[I[n+2]])
    if(read&&code===4)legs.push(t)
    if((read&&(code===9||code===10))||(!read&&code===8))prop.push(t)
    if(code===0&&tag<0)
     hands[+(U.getX(k)>0)].push(t)
   }
   for(const side of [0,1]){
    const label='passenger '+seat+' LOD '+j+' side '+side+' at '+angle
    const targets=read&&!side?legs:prop
    let closest=1
    assert.ok(hands[side].length>25&&targets.length>=12,label)
    for(const a of hands[side])for(const b of targets){
     const pad=.008
     if(a.box.max.x<b.box.min.x-pad||a.box.min.x>b.box.max.x+pad||
        a.box.max.y<b.box.min.y-pad||a.box.min.y>b.box.max.y+pad||
        a.box.max.z<b.box.min.z-pad||a.box.min.z>b.box.max.z+pad)continue
     if(a.box.intersectsBox(b.box))
      assert.ok(!crosses(a.tri,b.tri)&&!crosses(b.tri,a.tri),label+' intersects')
     for(const [t,q] of [[a.tri,b.tri],[b.tri,a.tri]])
      for(const p of [t.a,t.b,t.c])
       closest=Math.min(closest,p.distanceTo(q.closestPointToPoint(p,v)))
    }
    assert.ok(closest<(read&&!side?.008:.003),label+' gap '+closest)
   }
  }
 }
}
console.log('Fingers on the moving phone, lap and four satchels clear through brake and corner loads.')

// The three-quarter helmet follows the head as a rigid part. Compare
// packed surfaces in head space across both parked and moving rigs. Hair
// can move in the wind below the lining. Include the outer ink pass.
function headgear(name,lod){
 const {a,q}=people.seats.at(name,lod),{position:p,aG:g,aN:n}=q.attributes
 const unit=a.l[lod].sc,I=q.index.array,info=name+' LOD '+lod
 const hats=[],face=[],temples=[],cheeks=[],P=new Float64Array(p.count*3),rest=new Float64Array(p.count*3)
 const shoes=[new Set(),new Set()],soles=[new Set(),new Set()]
 const groups=new Set(),mobile=[]
 const B=new V(),C=new V(),A=new V(),W=new V()
 for(let i=0;i<p.count;i++){
  const index=i*3,group=g.array[i*4],id=p.getW(i)
  A.fromBufferAttribute(p,i).multiplyScalar(unit).toArray(P,index)
  if(group===5&&(id===2||id===12)&&g.array[i*4+1]>0)mobile.push(i)
  if(group!==1&&group!==2||lod===2)continue
  const h=P[index+1]-(name.endsWith('d')?.002:.317)
  if(h>.0219&&h<.0291){
   const v=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
   if(id===5)shoes[group-1].add(v)
   if(id===10)soles[group-1].add(v)
  }
 }
 for(let j=0;j<I.length;j+=3){
  const i=I[j],bone=g.array[i*4],id=p.getW(i)
  if(bone===5){
   // Tapered locks are held under the temple pads, above the elastic.
   if(id===2&&g.array[i*4+1]===0&&P[i*3+2]>.060)temples.push(j)
   if(id===1||id===15||id===0)cheeks.push(j)
   if(id===8||id===9||id===10){
    hats.push(j);groups.add(id)
   }else if(id<=2||id===12||id===15)face.push(j)
   else continue
  }
  if(!(bone===5&&(id===8||id===9||id===10)||lod<2&&(bone===1||bone===2)))continue
  A.fromArray(P,i*3);B.fromArray(P,I[j+1]*3);C.fromArray(P,I[j+2]*3)
  B.sub(A).cross(C.sub(A))
  W.set(0,0,0)
  for(let z=j;z<j+3;z++){
   const k=I[z]
   assert.equal(p.getW(k),id,info+' mixed face')
   assert.equal(g.array[k*4],bone,info+' mixed bone')
   W.add(A.fromBufferAttribute(n,k))
  }
  assert.ok(B.lengthSq()>1e-12&&B.dot(W)>0,info+' folded panel '+j)
 }
 assert.ok(hats.length>40&&face.length>30&&groups.has(8)&&groups.has(9))
 if(lod===0)assert.ok(groups.has(10)&&hats.length<700)
 if(lod<2)for(let s=0;s<2;s++){
  assert.ok(shoes[s].size===(lod?9:18),info+' no upper')
  assert.deepEqual(shoes[s],soles[s],info+' upper and sole must meet')
 }
 rest.set(P)
 const geom={attributes:{position:{array:rest}},index:q.index}
 const rigid=faceTree(geom,hats,P)(),locks=faceTree(geom,face,P)
 const hits=(u,v)=>{
  const a=3*I[u],b=3*I[u+1],c=3*I[u+2],d=3*I[v],e=3*I[v+1],f=3*I[v+2]
  return faceHit(P,a,b,d,e,f)||faceHit(P,b,c,d,e,f)||faceHit(P,c,a,d,e,f)||
   faceHit(P,d,e,a,b,c)||faceHit(P,e,f,a,b,c)||faceHit(P,f,d,a,b,c)
 }
 if(name.startsWith('rideW')&&lod<2){
  for(const side of [-1,1]){
   assert.ok(temples.some(j=>P[3*I[j]]*side>.085&&P[3*I[j]+1]<1.476),info+' empty temple')
  }
  assert.equal(treeOverlap(faceTree(geom,temples,P)(),faceTree(geom,cheeks,P)(),hits),false,info+' hair through cheek or mask')
 }
 for(const [x,y,z] of [[0,0,0],[.036,.022,-.049],[-.036,.022,-.049],[0,.018,.037],[0,.026,-.082]]){
  for(const i of mobile){
   const w=g.array[4*i+1]/255,k=3*i
   P[k]=rest[k]+w*x;P[k+1]=rest[k+1]+w*y;P[k+2]=rest[k+2]+w*z
  }
  const contact=treeOverlap(rigid,locks(),hits)
  assert.equal(contact,false,info+' helmet contact at '+[x,y,z])
 }
}
for(const name of ['rideW','rideM','rideWd','rideMd'])for(let i=0;i<3;i++)headgear(name,i)
console.log('Four rider rigs, three detail levels, five hair loads. Checked helmet clearance and stitched soles.')
