// Rest-space heads exported from Blender. The reflection lives in a
// separate, small depth buffer and is sampled only by the centre glass.
import * as T from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from './pack.js'
import {HEAD} from './glsl.js'

const roles=['tsubame','shihu','kitsune','mikado','rusa','okami']
const assets=new Map()
export function decodeHead(id,bytes){
 const {h,get}=parsePack(bytes)
 if(h.driver!==id)throw Error('Mirror head mismatch: '+id)
 const mesh=new T.BufferGeometry()
 for(const [key,n] of Object.entries({position:3,normal:3,paint:4,lids:3,jaw:3,motion:3}))
  mesh.setAttribute(key,new T.BufferAttribute(get(h[key]),n))
 mesh.setIndex(new T.BufferAttribute(get(h.index),1))
 return mesh
}
export function loadHead(id){
 if(!roles.includes(id))return
 if(!assets.has(id)){
  const pending=fetchBuf('data/mirror/'+id+'.bin?v=91').then(async buf=>{
   if(new Uint8Array(buf)[0]===31){
    const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
    buf=await new Response(stream).arrayBuffer()
   }
   const mesh=decodeHead(id,buf)
   assets.set(id,mesh)
   return mesh
  }).catch(e=>{
   // Retain the road and the existing expression cuts if loading failed.
   console.warn('Mirror driver',id,e)
   assets.set(id,null)
  })
  assets.set(id,pending)
 }
 return assets.get(id)
}
const sat=x=>Math.min(1,Math.max(0,x))
const ramp=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
// All channels are functions of the current driver and recorded time.
// No timers are carried over when the replay changes seats.
export function expression(o){
 const id=o.habit,car=o.car,p=o.posture||{},t=o.driveTime||0
 const i=roles.indexOf(id),at=o.actTime||0
 const shock=sat((p.shock||0)+.9*(p.flinch||0))
 const pressure=Math.max(o.pressure||0,p.pressure||0)
 const focus=sat(.64*(p.brace||0)+.58*pressure+.25*Math.abs(o.steer||0))
 const surprise=sat(shock+pressure*(id==='tsubame'?.64:id==='mikado'?.45:.13))
 const calm=[.24,.13,.29,.16,.21,.27][i]||.15
 const beat=((t+33+i*.731)%(3.67+i*.14))
 const blink=ramp(.09,.15,beat)*(1-ramp(.17,.27,beat))
 const shut=sat(calm+.21*focus-.46*surprise+.12*(p.release||0))
 const chew=id==='rusa'?car.chewTime||0:id==='shihu'&&o.activity==='meal'?Math.max(0,at-1.35):0
 const cycle=chew*2.15+.052*Math.sin(chew*7)
 const jaw=chew>0?.34*(.5-.5*Math.cos(2*Math.PI*cycle)):0
 const sip=o.activity==='drink'?ramp(.94,1.26,at)*(1-ramp(1.63,1.92,at))*(1-(o.actExit||0)):0
 const ex=car.exhaleTime||0
 const puff=ex>0?ramp(0,.19,ex)*(1-ramp(1.28,2.14,ex)):0
 const release=p.release||0, glance=p.mirror||0
 const smile=[-.22,.54,-.26,.41,-.1,.04][i]||0
 return {
  blink:shut+(1-shut)*blink,
  brow:Math.max(-1,Math.min(1,1.15*surprise+.31*glance-.71*focus+.12*Math.sin(t*2.73))),
  gaze:Math.tanh(1.1*glance+3.4*(p.anticipate||0)+.34*(o.steer||0)+.08*Math.sin(t*2.1)),
  jaw:sat(jaw+.56*surprise+.36*sip+.48*puff+.17*release),
  smile:smile+.34*release-.42*focus-.27*surprise,
  nod:.032*jaw+.09*sip+.52*(p.pitch||0)-.07*surprise,
  yaw:.225+(p.anticipate||0)+.15*glance+.07*(p.twist||0),
  roll:-(p.roll||0)*.66,
  x:-.014+.23*(p.eyeRight||0),y:.014+(p.breath||0)-.008*(p.brace||0),
  scale:1.06+.81*(p.eyeForward||0)
 }
}
function material(){
 return new T.RawShaderMaterial({
  glslVersion:T.GLSL3,side:T.DoubleSide,
  uniforms:{face:{value:new T.Vector4()},pose:{value:new T.Vector2()},light:{value:new T.Vector3()}},
  vertexShader:HEAD+`
  in vec3 position,normal,lids,jaw,motion;
  in vec4 paint;
  uniform mat4 modelViewMatrix,projectionMatrix;
  uniform vec4 face;
  uniform vec2 pose;
  out vec3 color,n;
  void main(){
   vec3 p=position*.00001;
   float key=paint.a==1.?face.z:paint.a==2.?face.y:pose.x;
   p+=.00025*(face.x*lids+face.w*jaw+key*motion);
   // Lip corners move together with the surrounding cheek.
   vec2 lip=(vec2(abs(p.y),p.z)-vec2(.024,-.061))/vec2(.015,.012);
   p.z+=pose.y*.008*exp(-dot(lip,lip))*smoothstep(.052,.085,p.x);
   // Aim the brows inwards under load. Gaze remains independent of lids.
   if(paint.a==2.)p.z+=.18*min(0.,face.y)*(.040-abs(p.y));
   if(paint.a==1.)p.y+=.0019*sign(p.y);
   n=mat3(modelViewMatrix)*normal.yzx;
   color=pow(paint.rgb/255.,vec3(2.2));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p.yzx,1.);
  }`,
  fragmentShader:HEAD+`
  in vec3 color,n;
  uniform vec3 light;
  out vec4 outColor;
  void main(){
   vec3 N=normalize(n);
   if(N.z<0.)N=-N;
   float soft=smoothstep(.08,.22,dot(N,normalize(vec3(light.x,.66,.59))));
   float rim=smoothstep(.6,.97,1.-N.z);
   vec3 ink=mix(vec3(.55,.42,.46),vec3(1.,.97,.94),soft);
   outColor=vec4((color*ink*(1.-.38*rim)+.006)*light.y+light.z*vec3(.14,.067,.018),1.);
  }`
 })
}
function stem(){
 const g=new T.CylinderGeometry(.004,.004,.078,12).rotateZ(-Math.PI/2).translate(.039,0,0)
 return new T.Mesh(g,new T.RawShaderMaterial({glslVersion:T.GLSL3,
  uniforms:{sweet:{value:0},hot:{value:0}},
  vertexShader:HEAD+`in vec3 position;uniform mat4 modelViewMatrix,projectionMatrix;
   out float d;void main(){d=position.x/.078;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:HEAD+`in float d;uniform float sweet,hot;out vec4 outColor;
   void main(){vec3 col=vec3(.77,.72,.64);
    if(sweet<.5){if(d<.18)col=vec3(.57,.26,.07);if(d>.91)col=vec3(.35+hot,.048,.009);}
    outColor=vec4(col,1.);}`
 }))
}
export class DriverReflection{
 constructor(){
  this.target=new T.WebGLRenderTarget(192,144,{generateMipmaps:false})
  this.cam=new T.OrthographicCamera(-.134,.134,.1005,-.1005,.02,1)
  this.cam.position.z=.5
  this.scene=new T.Scene()
  this.head=new T.Mesh(new T.BufferGeometry(),material())
  this.head.frustumCulled=false
  this.item=stem()
  this.head.add(this.item)
  this.scene.add(this.head)
  this.clear=new T.Color()
 }
 draw(r,cab,o){
  const id=o.habit,glass=cab.p.mir.material.uniforms
  glass.uHasDriver.value=0
  this.active=null
  const mesh=loadHead(id)
  if(!mesh?.isBufferGeometry||cab.kit?.id!==id)return
  const f=expression(o),head=this.head,u=head.material.uniforms
  head.geometry=mesh
  head.rotation.set(f.nod,f.yaw,f.roll,'YXZ')
  head.position.set(f.x,f.y,0)
  head.scale.setScalar(f.scale)
  u.face.value.set(f.blink,f.brow,f.gaze,f.jaw)
  u.pose.value.set(cab.U.uWindow.value*Math.min(1,(o.car.spd||0)/32),f.smile)
  const night=cab.U.uNight.value
  u.light.value.set(.29+.35*cab.U.uSunL.value.x,(.65-.39*night)*(o.rain?.83:1),0)
  // Use the real prop-to-lip contact, including a cancelled handoff.
  const candy=id==='kitsune'
  const prop=candy?cab.snacks?.sweet:id==='okami'?cab.props?.stick:null
  const item=this.item
  item.visible=false
  if(cab.mouth&&prop?.visible){
   const contact=item.position.set(candy?.052:-.024,0,0).applyMatrix4(prop.matrix)
   if(contact.distanceTo(cab.mouth.at)<.013){
    item.visible=true
    const glow=cab.props?.draw?.value||0
    item.material.uniforms.sweet.value=+candy
    item.material.uniforms.hot.value=glow
    item.position.set(-.006,-.061-.004*f.jaw,.09)
    item.rotation.set(0,-.99,candy?-.51:-.21)
    item.scale.set(candy?.86:1-(o.car.burn||0)/.078,candy?.54:1,candy?.54:1)
    if(!candy)u.light.value.z=glow*.42
   }
  }
  const old=r.getRenderTarget(),alpha=r.getClearAlpha()
  r.getClearColor(this.clear)
  r.setRenderTarget(this.target)
  r.setClearColor(0,0)
  r.clear(true,true,false)
  r.render(this.scene,this.cam)
  r.setRenderTarget(old)
  r.setClearColor(this.clear,alpha)
  glass.uPortrait.value=this.target.texture
  glass.uHasDriver.value=1
  this.active=id
 }
}
