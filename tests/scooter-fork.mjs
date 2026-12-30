import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {KIND} from '../js/traffic.js'
import {TrafficView,join} from '../js/traffic-view.js'

// Run the live instance and level-of-detail code without a GPU.
const load=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../data/cars/'+f,import.meta.url))).toString('base64')))
// The second pack brings the lorries, the coach and the services.
const data=join(await load('street.png'),await load('street2.png'))
const {h}=data
const ctx=new Proxy({},{get(){return ()=>{}}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const view=new TrafficView(data,{},{
 scene:{add(){},remove(){}},cars:[],qn:'low'
})
const cam={position:{x:0,y:1,z:0},fov:60}
const traffic=(kind,x=5,v=10)=>({
 kind,K:KIND[kind],no:1150,v,x,y:0,z:0,psi:0,pit:.04,rol:0,spin:1,steer:.08,
 fade:1,gr:.01,ls:180,ld:2,paint:[.3,.44,.22],flags:0,lamp:15,dents:[],hurt:0
})
const draw=(list,dt=1/60)=>view.draw(list,cam,dt,.9,null,1)

// The new fork is part of the body batch (bit 8), and must follow the
// separate, packed front wheel. Test the live instance values on each
// level and sweep the stationary panels through the front tyre envelope.
for(const id of ['moto','scoot']){
 const {body,wheel,c}=view.parts[id],b=traffic(id)
 const hub=c.ax[0][0],R=c.R
 assert.equal(hub,.645)
 assert.equal(R,.225)
 assert.equal(KIND[id].wb,hub-c.ax[1][0])
 for(const [lod,x] of [5,26].entries()){
  b.x=x
  const obj=body[lod],m=wheel[0][lod]
  const {attributes:{position:P,aN:N},index}=obj.geometry
  const I=index.array,S=obj.matrix.elements[0]
  const A=m.geometry.attributes.aW
  const label=id+' level '+lod
  assert.ok(obj.frame%3===0&&obj.frame>0&&obj.frame/3<=[5900,1600][lod],label+' shell')
  assert.ok(P.count===N.count&&P.count<=65535)
  // Masked-off faces have no fragment on the rear instance. This keeps
  // the original wheel batch while giving the front its own open disc.
  const G=m.geometry,{position:rim,aN:normal}=G.attributes,order=G.index.array
  const rs=m.matrix.elements[0],discId=h.mats.indexOf('disc'),radii=[]
  const usedRim=new Set()
  assert.ok(order.length/3<=[680,195][lod],label+' wheel cost')
  for(let j=0;j<order.length;j+=3){
   const p=order[j],tag=rim.getW(p),rotor=(tag&127)===discId
   if(rotor)assert.ok(tag&128,label+' front-only disc')
   for(let k=j;k<j+3;k++){
    const u=order[k]
    usedRim.add(u)
    assert.equal(rim.getW(u),tag)
    assert.ok(Number.isFinite(normal.getW(u))&&normal.getW(u)>0)
    if(rotor){
     assert.ok(Math.abs(rim.getZ(u)*rs+.001-.051)<1e-6,label+' rotor side')
     radii.push(Math.hypot(rim.getX(u),rim.getY(u))*rs)
    }
   }
  }
  assert.equal(usedRim.size,rim.count)
  assert.equal(radii.length,lod?72:144)
  assert.ok(Math.abs(Math.max(...radii)-.113)<1e-5&&Math.abs(Math.min(...radii)-.081)<1e-5)
  // The dial shares a packed field with the lamp and rider controls.
  // Wheel speed and direction must never change a low flag bit.
  const lowFlags=new Set()
  for(const speed of [0,5,12,-6.65,49]){
   b.v=speed
   draw([b])
   lowFlags.add(view.data[28]&255)
   assert.equal(view.data[28]>>8,Math.min(127,Math.round(3.6*Math.abs(speed))))
   assert.equal(view.data[28]&15,b.lamp)
  }
  assert.equal(lowFlags.size,1)
  b.v=10
  const turns=[]
  for(let step=-31;step<=31;step++){
   b.steer=step*.02
   b.rol=step*.017
   b.pit=step%2?-.024:.016
   draw([b])
   assert.ok(obj.visible&&m.visible)
   assert.ok(Math.abs(A.getX(0)-hub)<1e-6)
   assert.ok(Math.abs(A.getY(0)-.001)<1e-6)
   assert.ok(Math.abs(A.getZ(0)-R)<1e-6)
   assert.equal(A.getW(0),1)
   assert.equal(A.getW(1),0)
   assert.ok(Math.abs(view.data[30]-b.steer)<1e-6)
   turns.push([Math.sin(b.steer),Math.cos(b.steer)])
  }
  const at=i=>[P.getX(i)*S,P.getY(i)*S,P.getZ(i)*S]
  const upper=new Map(),outlet=[]
  const fixed=[],fork=[],materials=new Set(),used=new Set()
  for(let k=0;k<index.count;k+=3){
   const a=I[k],j=I[k+1],t=I[k+2],tag=P.getW(a)
   for(const v of [a,j,t]){
    if(k<obj.frame)assert.equal(P.getW(v),tag)
    assert.ok((N.getW(v)<0)===(k>=obj.frame),label+' '+k+' frame '+obj.frame+' AO '+N.getW(v)+' '+h.mats[tag&127])
    used.add(v)
   }
   if(k>=obj.frame)continue
   const mat=h.mats[tag&127],slider=tag>=256
   assert.ok(mat&&(!(tag&128))&&tag<384)
   materials.add(mat)
   const tri=[at(a),at(j),at(t)]
   if(mat==='gap'&&tri.every(([x,y])=>x<-.636&&y<.48))outlet.push(...tri)
   // A mixed triangle would stretch from the yoke to the fixed
   // apron during a turn. Inspect the exported, quantized positions.
   const movable=tri.map(([x,y])=>x>.055&&(y>.944||mat==='film'||mat==='chrome'&&y>.92))
   if(movable.some(Boolean)){
    assert.ok(movable.every(Boolean),label+' stretched '+mat+' '+k+' '+JSON.stringify(tri))
    if(!upper.has(mat))upper.set(mat,[])
    upper.get(mat).push(...tri)
   }
   if(slider)assert.ok(tri.every(([x,y])=>x>.25&&y<.72))
   if(!slider&&tri.every(([x,y])=>x<.30||y>.55))continue
   const samples=slider?fork:fixed
   for(let u=0;u<=6;u++)for(let v=0;v<=6-u;v++){
    samples.push(tri[0].map((q,i)=>((6-u-v)*q+u*tri[1][i]+v*tri[2][i])/6))
   }
  }
  assert.equal(used.size,P.count,label+' unreferenced vertices')
  for(const name of ['plate','leather','headr','taill','turnf','turnr','paint','mirror'])assert.ok(materials.has(name),label+' '+name)
  // Each glass face sits behind its rim at this viewing angle. It must
  // not extend past the trailing edge, even on the low mesh.
  const round=id==='scoot'
  if(!lod){
   // The road pack uses +X forward and +Z to the rider's right.
   assert.ok(outlet.length>=12&&outlet.every(v=>v[2]>.134),label+' right-side exhaust')
   const face=upper.get(round?'scope':'gauge')
   assert.ok(face?.length>=24,label+' instrument glass')
   assert.ok(face.every(p=>p[0]<.303&&p[1]>1.02&&p[1]<1.12),label+' console')
   assert.equal(upper.has('film'),!round,label+' smoked cowl')
  }
  assert.equal(upper.has('headr'),round,label+' fixed or moving headlamp')
  if(round){
   const points=upper.get('headr')
   assert.ok(points.some(([x,y,z])=>Math.hypot(x-.538,y-1.035,z)<.0001),label+' lamp centre')
   assert.ok(points.every(([x,y,z])=>x>.522&&Math.hypot(y-1.035,z)<.062))
  }
  for(const side of [-1,1]){
   const pane=upper.get('mirror')?.filter(p=>side*p[2]>0)
   assert.ok(pane?.length>6,label+' mirror')
   const span=a=>Math.max(...pane.map(p=>p[a]))-Math.min(...pane.map(p=>p[a]))
   assert.ok(span(0)>.022&&span(1)>.067&&span(2)>(round?.087:.12),label+' mirror shape')
   assert.ok(pane.every(([x,y,z])=>y>1.165&&y<1.31&&x<.332&&side*z<.36))
   for(const [x,y,z] of pane){
    const d=Math.hypot(y-(round?1.244:1.236),z-side*(round?.287:.283))
    assert.ok(Math.abs(x-.306+.019*((side*z-(round?.287:.283))/(round?.055:.076)))<.0001)
    assert.ok(d<.087)
   }
  }
  // The swept face of the spinning rotor must sit between two jaws.
  // Test in fork coordinates, common to the wheel and caliper at any
  // suspension angle. The carrier passes around the outside of the disc.
  let outer=1,inner=1
  for(const [x,y,z] of fork){
   const r=Math.hypot(x-hub,y-R)
   if(x>hub||y<R||r<.081||r>.113)continue
   const gap=z-.051
   if(gap>0)outer=Math.min(outer,gap)
   else inner=Math.min(inner,-gap)
  }
  if(!lod){
   assert.ok(outer>.001&&outer<.008,label+' outboard jaw '+outer)
   assert.ok(inner>.001&&inner<.012,label+' inboard jaw '+inner)
  }
  assert.ok(fork.length>1300&&fixed.length>1200)
  assert.ok(fork.some(([x,y,z])=>x>.755&&y>.39&&Math.abs(z)<.009),label+' guard')
  for(const s of [-1,1])assert.ok(fork.some(([x,y,z])=>Math.hypot(x-hub,y-R,z-s*.083)<.04),label+' slider '+s)
  // The hub, sliders and fender are in one rigid steering frame.
  // Evaluate them once in that frame and the fixed shield at all 63
  // steering angles, including the two limits of suspension pitch.
  let min=1
  for(const [x,y,z] of fork)if(Math.abs(z-.001)<.052&&Math.hypot(x-hub,y-R)>.15)
   min=Math.min(min,Math.hypot(x-hub,y-R)-R)
  for(const pitch of [-.024,0,.016]){
   const sn=Math.sin(pitch),cs=Math.cos(pitch)
   for(const [x,y,z] of fixed){
    const X=x*cs-y*sn-hub,Y=y*cs+x*sn-R,Z=z-.001
    for(const [s,c] of turns){
     const localZ=Z*c-X*s
     if(Math.abs(localZ)<.052)min=Math.min(min,Math.hypot(X*c+Z*s,Y)-R)
    }
   }
  }
  console.log(label,Math.round(min*10000)/10,'mm minimum front tyre clearance')
  assert.ok(min>.007,label+' guard and apron clearance')
 }
}
view.dispose()
