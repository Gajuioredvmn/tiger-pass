// 坐在車裡低頭看到的腿、鞋子和踏板：就是那個人自己的褲子和鞋，踩的就是你按下去的那麼深
// The driver's own legs in his own car: the lower half of the same figure that walks up to it, on three pedals that go exactly as far as his soles push them.
// What the feet do comes from footwork.js; here it becomes hips, knees and shoes.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {Figure,loadActor} from './driver-model.js'
import {footwork,stand,still,BOX,FEET} from './footwork.js'
/** the pedal box in the cabin (x right, y up, z back, from the driver's eye): under the dashboard, clear of the tunnel */
export const AT=[-.074,-.9526,-.685]
/** how high he sits, measured on the seated figures */
const SEAT_Y={tsubame:-.688,okami:-.701,mikado:-.724,rusa:-.707,kitsune:-.656,shihu:-.638}
/** The figures are drawn a little smaller than life, each with his own build; the cabin, the wheel and his arms are not. Down here he is as tall as he is up there: how much longer the legs become */
const TALL={tsubame:1.10,shihu:1.13,kitsune:1.09,mikado:1.03,rusa:1.0,okami:1.13}
const M4=()=>new T.Matrix4(),V=(...a)=>new T.Vector3(...a)
// the figure looks along +x with his right at +z; the cabin has right at +x and forward at -z
const TURN=M4().set(0,0,-1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1),BACK=TURN.clone().invert(),BASE=TURN.clone().multiply(M4().makeTranslation(...AT))
const rigid=m=>M4().set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1)
function part(src,first,count,index){const g=new T.BufferGeometry();for(const[k,a]of Object.entries(src.attributes))g.setAttribute(k,a);g.setIndex(index||src.index);if(count)g.setDrawRange(first,count);return g}
export class Lower extends Figure{
 constructor(actor,sh){super(actor,sh,false);const k=this.k=TALL[actor.id]||1;this.head.removeFromParent();this.U.shelter.value=.42;if(this.U.sitCloth)this.U.sitCloth.value=0
  // Use the same trouser shaping, garment coordinates and fold
  // attributes as the standing figure. Fan keeps her apron on her lap.
  const {legs,shoes,lining,carry}=actor.h.body.spans
  const end=shoes[2]+shoes[3]
  const range=([,,first])=>{
   const src=this.skin.geometry
   const edges=actor.h.body.contours.filter(([i])=>i>=first&&i<end)
   const count=edges.reduce((n,[,length])=>n+length,0)
   const indices=new src.index.array.constructor(count)
   let j=0
   for(const [i,n]of edges){
    indices.set(src.index.array.subarray(i,i+n),j)
    j+=n
   }
   return {skin:part(src,first,end-first),line:part(src,0,0,new T.BufferAttribute(indices,1))}
  }
  // Do not send the shirt, collar and lining to the GPU in a race.
  actor.lower??=range(this.U.drape?carry:legs)
  if(this.U.drape){
   this.U.eyeCut.value=1
   this.U.armCut.value=2
   actor.bib??=range(lining)
  }
  this.wear(actor.lower)
  // the soles as points, seen from the heel; which way a shoe has to be turned from how it stands in the figure
  const P=actor.body.attributes.position,B=actor.body.attributes.bones;this.sole=[];this.rest=[];this.long=[]
  for(const b of[7,13]){let x0=9,x1=-9;const q=new Map(),z=actor.joints[b][0].z;for(let i=shoes[0];i<shoes[0]+shoes[1];i++)if(B.getX(i)===b){const x=P.getX(i)/16000;x0=Math.min(x0,x);x1=Math.max(x1,x)}
   for(let i=shoes[0];i<shoes[0]+shoes[1];i++){if(B.getX(i)!==b)continue;const x=P.getZ(i)/16000-z,y=P.getY(i)/16000,s=-(P.getX(i)/16000-x0);if(y>.06)continue;const k_=Math.round(x/.006)+'_'+Math.round(s/.006),o=q.get(k_);if(!o||y*k<o[1])q.set(k_,[x*k,y*k,s*k])}
   this.sole.push(Float64Array.from([...q.values()].flat()));this.long.push((x1-x0)*k);this.rest.push(M4().set(0,0,1,-z*k,0,1,0,0,-1,0,0,x0*k,0,0,0,1))}
  this.o={};this.t=V();this.q=new T.Quaternion();this.hip=this.seat()}
 wear(range){
  if(this.skin.geometry===range.skin)return
  this.skin.geometry=range.skin
  for(const e of this.skin.children)e.geometry=range.line
 }
 shoe(i){return BASE.clone().multiply(rigid(i?this.o.R:this.o.L)).multiply(this.rest[i])}
 /** the same shoe in the figure's own measure */
 small(m){const e=m.elements;e[12]/=this.k;e[13]/=this.k;e[14]/=this.k;return m}
 /** the seat is as far forward as his legs are long: no pedal is out of reach, no knee is ever straight */
 seat(){const{joints:j,lengths:l,id}=this.actor,k=this.k,y=(SEAT_Y[id]??-.69)/k;let x=-.13/k
  for(const f of[{},{gas:1},{rf:0},{rf:0,brk:1},{rf:0,brk:1,roll:1},{lf:1},{lf:1,clu:1}]){stand({...still(),...f},this.sole,this.long,this.o);for(const i of[0,1]){const a=j[i?13:7][0].clone().applyMatrix4(this.small(this.shoe(i))),n=i?11:5,L=(l[n]+l[n+1])*.945,dy=a.y-y,dz=a.z-(i?.095:-.085)/k;x=Math.max(x,a.x-Math.sqrt(Math.max(.01,L*L-dy*dy-dz*dz)))}}
  return V(x,y,.005/k)}
 pose(f){const j=this.actor.joints,mid=j[5][0].clone().add(j[11][0]).multiplyScalar(.5);stand(f,this.sole,this.long,this.o);this.m[0].makeRotationZ(.075).setPosition(0,0,0);mid.applyMatrix4(this.m[0]);this.m[0].setPosition(this.hip.x-mid.x,this.hip.y-mid.y,this.hip.z-mid.z);this.m[1].copy(this.m[0])
  this.m[2].copy(this.m[0])
  if(this.U.drape){
   // Recline the top of the bib with her back against the seat.
   const pivot=j[0][0],base=pivot.clone().applyMatrix4(this.m[0])
   const m=this.m[2].makeRotationZ(.63)
   m.setPosition(base.sub(pivot.clone().applyMatrix4(m)))
  }
  for(const i of[0,1]){const n=i?11:5,m=this.small(this.shoe(i)),at=j[n+2][0].clone().applyMatrix4(m);this.q.setFromRotationMatrix(m);this.limb(n,at,V(.15,1,i?.42:-1.05)/* knees apart: one towards the door, one against the console */,this.q.clone())}
  this.g.updateMatrixWorld()}}
const VS=VCOM+`in vec4 position,aN,aC;uniform float sc;out vec3 vN,vO;out vec2 vC;void main(){vO=position.xyz*sc;vN=mat3(modelMatrix)*aN.xyz;vC=aC.xy;place((modelMatrix*vec4(vO,1.)).xyz);}`
const FS=FCOM+`in vec3 vN,vO;in vec2 vC;uniform float shelter;void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 float key=dot(N,normalize(uSunDir+vec3(.03,.29,.01))),nv=max(dot(N,V),0.),steel=smoothstep(.22,.5,vC.x);vec3 a=mix(vec3(.030,.031,.035),vec3(.30,.32,.35),steel)*(.55+vC.x);
 float sun=(1.-.65*shelter)*(1.-.67*uNight);vec3 c=a*sun*(.62+.26*N.y+.24*max(0.,key))+a*.05*shelter;
 // brushed steel with rubber studs: one soft streak from the windscreen above
 vec3 R=reflect(-V,N);c+=mix(vec3(.02),vec3(.20,.22,.25),steel)*pow(sat(R.y*.8+.25),5.)*sun*(.4+vC.y);c*=1.-.55*smoothstep(.70,.98,1.-nv);oC=vec4(fogC(c,vW),-1./vZ);}`
function board(w,h,t){const g=new T.BoxGeometry(w,t,h),n=g.attributes.position.count,P=new Float32Array(n*4),N=new Float32Array(n*4),C=new Float32Array(n*4);for(let i=0;i<n;i++){P.set([g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i),0],i*4);N.set([g.attributes.normal.getX(i),g.attributes.normal.getY(i),g.attributes.normal.getZ(i),0],i*4);C.set([.20,.1,0,1],i*4)}const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(P,4));o.setAttribute('aN',new T.BufferAttribute(N,4));o.setAttribute('aC',new T.BufferAttribute(C,4));o.setIndex(g.index);return o}
// Slide the seated driver onto the pedals as the camera clears the door.
// Work in the car frame until the parking folds have relaxed: their floor
// and tunnel clearances are measured from the chassis, not from the eye.
function settleLegs(legs,w){
 const lower=legs.man,{joints:j}=lower.actor
 const t=w.leaving?1-T.MathUtils.smoothstep(w.exitTime,.08,.79):
   T.MathUtils.smoothstep(w.elapsed,3.91,4.727)
 if(t>=1)return false
 const car=w.car.body.matrixWorld
 const to=M4().copy(car).invert().multiply(legs.w)
 const size=1+(lower.k-1)*t
 lower.skin.matrixWorld.copy(car).scale(V(size,size,size))
 if(lower.U.drape)lower.U.columnHub.value.copy(w.car.parts.steer.position).divideScalar(size)
 lower.U.shelter.value=.95-.53*t
 if(lower.U.sitCloth)lower.U.sitCloth.value=1-t
 const prev=V().addVectors(j[5][0],j[11][0]).multiplyScalar(.5)
 const base=V(),joint=V(),begin=new T.Quaternion(),end=new T.Quaternion()
 const turn=new T.Quaternion().setFromRotationMatrix(to)
 for(const i of [0,1,2,5,6,7,11,12,13]){
  const m=lower.m[i],from=w.figure.m[i]
  end.setFromRotationMatrix(m).premultiply(turn)
  begin.setFromRotationMatrix(from).slerp(end,t)
  base.copy(i<3?prev:j[i][0])
  if(i<3){
   joint.copy(base).applyMatrix4(from)
   joint.lerp(V().copy(base).applyMatrix4(m).multiplyScalar(lower.k).applyMatrix4(to),t).multiplyScalar(1/size)
  }else joint.copy(base).applyMatrix4(lower.m[i===5||i===11?0:i-1])
  m.makeRotationFromQuaternion(begin).setPosition(joint.sub(base.applyQuaternion(begin)))
 }
 return true
}

/** one pair of legs and one pedal box for one cabin */
export class Legs{
 constructor(actor,sh,sets,h){this.id=actor.id;this.man=new Lower(actor,sh);this.g=new T.Group();this.g.matrixAutoUpdate=this.g.matrixWorldAutoUpdate=false;this.U={...sh,shelter:this.man.U.shelter};this.ped=[]
  const mk=(geo,sc)=>{const q=new T.Mesh(geo,new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:FS,side:T.DoubleSide,uniforms:{...this.U,sc:{value:sc}}}));q.frustumCulled=false;q.matrixAutoUpdate=q.matrixWorldAutoUpdate=false;this.g.add(q);return q}
  for(const k of['pedC','pedB','pedT']){const p=sets.P[k];this.ped.push(mk(p.geometry,p.material.uniforms.sc.value))}
  if(this.man.U.drape&&h){
   this.hub=V(...h.WC)
   this.hub.y+=.044
   this.hub.applyMatrix4(TURN).divideScalar(this.man.k)
  }
  // the rest beside the clutch lies right under his left shoe
  {const n=.70*(.292-this.man.long[0]),a=50*Math.PI/180,s=.15,d=-.0085,q=mk(board(.082,.235,.009),1);this.pad=q;q.matrix.copy(BASE).multiply(M4().makeTranslation(FEET.lx-.012,.0236+s*Math.sin(a)+d*Math.cos(a),-.020-n-s*Math.cos(a)+d*Math.sin(a))).multiply(M4().makeRotationY(13*Math.PI/180)).multiply(M4().makeRotationX(a))}
  this.man.skin.matrixAutoUpdate=false;this.man.skin.matrixWorldAutoUpdate=false;this.size=V(1,1,1).multiplyScalar(this.man.k);this.all=[...this.ped,this.pad];this.g.add(this.man.skin);this.w=M4()}
 /** cab: where the cabin is in the world */
 frame(cab,car,dt,boarding){const f=footwork(car,dt),w=this.w.multiplyMatrices(cab,BACK);this.man.pose(f);const o=this.man.o;[BOX.C[5],BOX.B[5],BOX.T[5]].forEach((x,i)=>this.ped[i].matrix.copy(BASE).multiply(M4().makeRotationX(o.ped[i]*Math.PI/180).setPosition(x,BOX.PV[1],BOX.PV[2])))
  for(const q of this.all)q.matrixWorld.multiplyMatrices(w,q.matrix)
  const {skin,U}=this.man
  skin.matrixWorld.copy(w).scale(this.size)
  U.shelter.value=.42
  if(U.sitCloth)U.sitCloth.value=0
  if(this.hub)U.columnHub.value.copy(this.hub)
  const glance=boarding?.inSeat&&settleLegs(this,boarding)
  if(U.drape){
   const {actor,m}=this.man
   this.man.wear(glance?actor.bib:actor.lower)
   // The shirt ends at the shoulder. Neither sleeve belongs to this kit.
   if(glance)for(const i of [3,4,8,9,14,15])m[i].copy(m[2])
   this.man.skirt()
  }
  for(const e of skin.children){
   e.matrixWorldAutoUpdate=false
   e.matrixWorld.copy(skin.matrixWorld)
  }
 }
 dispose(){this.g.removeFromParent();this.man.dispose();for(const q of this.all)q.material.dispose();this.pad.geometry.dispose()}}
/** the legs that belong into this cabin, once his figure is here; null for somebody who has none */
export function legsFor(cab,id,sh,sets,ready){const a=loadActor(id);if(cab.legs&&cab.legs.id===id&&(!a?.body||cab.legs.actor===a))return cab.legs;if(!SEAT_Y[id]||!sets||!sets.P)return null;if(!a||!a.body)return null;if(cab.legs)cab.legs.dispose();cab.legs=new Legs(a,sh,sets,cab.h);cab.legs.actor=a;cab.g.add(cab.legs.g);ready&&ready(cab.legs.g);return cab.legs}
