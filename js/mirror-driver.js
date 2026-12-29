// Rest-space heads exported from Blender. The reflection lives in a
// separate, small depth buffer and is sampled only by the centre glass.
import * as T from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from './pack.js'
import {loadActor,portraitVS,lipShape} from './driver-model.js'
import {windowDraft} from './driver-response.js'
import {cigaretteTilt} from './smoke.js'
import {HEAD} from './glsl.js'

const roles=['tsubame','shihu','kitsune','mikado','rusa','okami']
// Normal head coverage is about 48% of the glass. Extra transparent
// space lets the silhouette move as the driver leans. Each view uses
// the physical aspect of its mirror so faces retain their proportions.
export const portraitSpan=.62
// Mirror aspect, visible height (metres), horizontal and vertical centre.
const framing={
 tsubame:[222/50,.097,.001,.016],
 shihu:[212/48,.104,.006,.020],
 kitsune:[218/48,.107,.007,.018],
 mikado:[218/46,.096,.005,.029],
 rusa:[236/48,.088,.006,.034],
 okami:[230/52,.090,.004,.028]
}
// The six skull centres differ. Keep the eyes on the rear-window
// horizon and the original viewing angle when changing seats.
const reading={
 tsubame:[.103,.001],
 shihu:[.104,.003],
 kitsune:[.110,.003],
 mikado:[.101,.010],
 rusa:[.102,.020],
 okami:[.101,.021]
}
const mirrorFit={
 tsubame:[.82,.010],shihu:[.82,.005],kitsune:[.84,.013],
 mikado:[.80,.018],rusa:[.80,.021],okami:[.88,.027]
}
// Cabin +Z points back towards the seat. The head in the glass
// faces +Z, so map the raised cup into the same forward frame.
const toGlass=new T.Quaternion(0,1,0,0)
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
export function loadHead(id,retry=false){
 if(!roles.includes(id))return
 const prev=assets.get(id)
 if(!assets.has(id)||retry&&(!prev||prev.isBufferGeometry&&!prev.userData.driver)){
  const pending=Promise.resolve(loadActor(id,retry)).then(async actor=>{
   let mesh=actor?.face
   if(mesh){
    const [scale,offset]=mirrorFit[id]
    const lip=actor.mouth
    mesh.userData.lip=new T.Vector3(-lip.z*scale,lip.y*scale+offset,lip.x*scale)
   }
   if(!mesh&&prev?.isBufferGeometry)mesh=prev
   if(!mesh){
    // Offline fallback for clients retaining only the last mirror kit.
    let buf=await fetchBuf('data/mirror/'+id+'.bin?v=92')
    if(new Uint8Array(buf)[0]===31){
     const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
     buf=await new Response(stream).arrayBuffer()
    }
    mesh=decodeHead(id,buf)
    for(const key of ['position','normal','lids','jaw','motion']){
     const a=mesh.attributes[key].array
     for(let i=0;i<a.length;i+=3){const y=a[i+1];a[i+1]=a[i+2];a[i+2]=-y}
    }
   }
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
// Winning and losing do not swap the same face. A-Ming startles, Fen
// laughs, Xue narrows her eyes, Lü exhales, Shu sets his jaw, Chen nods.
//   won and lost: lids, brow, lip, jaw, nod;  follow-through of the gaze
const overtakes=[
 [[-.04,.22,.56,.17,.026],[ -.14,.66,-.44,.49,-.069],1.04],
 [[ .21,.36,.68,.39,.073],[ .02,.38,-.78,.28,-.047], .91],
 [[ .04,.04,.37,.02,.021],[ .17,-.51,-.38,.05,.035], .72],
 [[ .16,.27,.43,.28,.048],[ -.1,.41,-.53,.34,-.044],1.07],
 [[ .06,.06,.28,.03,.024],[ .08,-.45,-.31,.01,.033], .74],
 [[ .17,.14,.21,.06,.064],[ .06,-.22,-.24,.04,.048], .62]
]
export function expression(o,cab={}){
 const id=o.habit,car=o.car,p=o.posture||{},t=o.driveTime||0
 const i=roles.indexOf(id),at=o.actTime||0
 const shock=sat((p.shock||0)+.9*(p.flinch||0))
 const pressure=Math.max(o.pressure||0,p.pressure||0)
 const focus=sat(.64*(p.brace||0)+.58*pressure+.25*Math.abs(o.steer||0))
 const r=car?.response||{}
 const surprise=(id==='okami'?.45:id==='rusa'?.62:1)*sat(shock+pressure*(id==='tsubame'?.64:id==='mikado'?.45:.13))
 const calm=[.07,.05,.11,.04,.055,.07][i]||.08
 const beat=((t+33+i*.731)%(3.67+i*.14))
 const blink=Math.max(r.blink||0,ramp(.09,.15,beat)*(1-ramp(.17,.27,beat)))
 const squint=id==='okami'?.35*(r.apex||0):id==='kitsune'?.21-.35*(r.drift||0):0
 const shut=sat(calm+squint+.16*focus-.42*surprise+.12*(p.release||0))
 const chew=p.stopChew?0:id==='rusa'?car.chewTime||0:id==='shihu'&&o.activity==='meal'?Math.max(0,at-1.35):0
 const cycle=chew*2.15+.052*Math.sin(chew*7)
 const pulse=Math.sin(Math.PI*cycle)**4
 const jaw=.34*(.5-.5*Math.cos(2*Math.PI*cycle))
 // Use the solved hand and cup poses. A cut, early return or queued
 // shift must never leave the face playing a separate gesture.
 const sip=o.activity==='drink'?cab.toLips||0:0
 const bite=o.activity==='meal'?cab.toLips||0:0
 // Lift the chin and ease back a little to keep the moving lip and
 // the end of the utensil together in the narrow centre glass.
 const eating=Math.max(sip,bite)
 const back=1-ramp(0,.67,o.actExit||0)
 const reach=(o.activity==='drink'?-1:o.activity==='meal'?1:0)*
  ramp(0,.40,at)*(1-ramp(.61,1.10,at))*back
 const pick=cab.pickup||0,spit=cab.cupLift||0,rest=cab.lean||0
 const cross=Math.sin((cab.phase||0)*Math.PI*.5)
 const turn=(p.shoulderTurn||0)+.28*(p.twist||0)
 const shift=cab.reach||0
 // seatMotion already filters the chest and then the eyes. Only the
 // residual suspension movement is visible relative to the mirror.
 const sway=p.eyeRight||0,surge=p.eyeForward||0
 const roll=(p.roll||0)+.43*(car.rol||0)
 const pitch=(p.pitch||0)+.36*(car.pit||0)
 const tilt=.11*pick+.085*spit+.052*Math.abs(reach)+.045*bite-
   (cab.beverage?.straw?.016:.081)*sip+.022*shift
 const drop=.008*pick+.006*spit+.003*shift+.002*Math.abs(cross)
 const glanceDown=pick+spit+.57*Math.abs(reach)
 const ex=car.exhaleTime||0
 const puff=ex>0?ramp(0,.19,ex)*(1-ramp(1.28,2.14,ex)):0
 const release=p.release||0, glance=p.mirror||0
 const smile=([-.22,0,-.26,.41,-.1,.04][i]||0)-(id==='shihu'?.46*(r.tension||0):0)
 const button=cab.press||0
 const [won,lost,follow]=overtakes[i]||overtakes[0]
 const reaction=k=>won[k]*(r.passAhead||0)+lost[k]*(r.passBehind||0)
 const leanEyes=(r.flank||0)*follow*(1-.76*focus)*(1-.71*eating)
 const lid=sat(shut+reaction(0))
 const free=1-Math.max(sip,bite,puff,spit,cab.toLips||0)
 return {
  draft:windowDraft(car?.spd||0,cab.U?.uWindow?.value||0),ventTime:t,
  blink:lid+(1-lid)*blink,attention:surprise*(1-blink),
  brow:Math.max(-1,Math.min(1,1.15*surprise+.31*glance+reaction(1)-(id==='kitsune'?.37*(r.drift||0):0)-.71*focus+.12*Math.sin(t*2.73))),
  gaze:Math.tanh(.83*leanEyes+1.1*glance+3.4*(p.anticipate||0)+.34*(o.steer||0)+.08*Math.sin(t*2.1)+.7*reach+.74*pick-.48*rest-.42*button),
  down:sat(glanceDown+.28*shift+.25*button),
  jaw:sat(jaw+reaction(3)*free+.56*surprise*(1-(r.hold||0))+(cab.beverage?.straw?.114:.36)*sip+.52*bite+.48*puff+.17*release+.39*spit),
  smile:smile+reaction(2)*free-.72*eating*sip+.34*release-.42*focus-.27*surprise,
  nod:reaction(4)*free-.13*eating+.032*jaw+.62*pitch+tilt-.07*surprise+.034*puff,
  yaw:.13+.084*leanEyes*free+(p.anticipate||0)+.15*glance+.46*turn+.072*cross+
    .16*pick+.084*reach+.042*shift-.09*rest-.06*button,
  roll:-.79*roll+.035*cross-.036*shift-.033*pick+.046*rest+.004*pulse*(Math.floor(cycle)%2?1:-1),
  x:-.014+.49*sway+.016*pick+.006*shift-.012*rest+.004*cross,
  y:.014+.012*eating+(p.breath||0)-.003*(p.brace||0)-.25*(p.shoulderLift||0)-drop-.028*pitch+
    .00165*pulse+.055*(p.roadKick||0),
  scale:1.06-.05*eating+1.03*surge+.035*pick+.012*spit
 }
}
function material(){
 return new T.RawShaderMaterial({
  glslVersion:T.GLSL3,side:T.DoubleSide,
  uniforms:{fit:{value:new T.Vector2(1,0)},face:{value:new T.Vector4()},pose:{value:new T.Vector4()},light:{value:new T.Vector3()},ventTime:{value:0}},
  vertexShader:HEAD+portraitVS+`
  uniform mat4 modelViewMatrix,projectionMatrix;
  uniform vec2 fit;
  out vec3 color,n;
  void main(){
   vec3 p=facePosition()*fit.x;
   p.y+=fit.y;
   n=mat3(modelViewMatrix)*vec3(-normal.z,normal.y,normal.x);
   color=pow(paint.rgb/255.,vec3(2.2));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(-p.z,p.y,p.x,1.);
  }`,
  fragmentShader:HEAD+`
  in vec3 color,n;
  uniform vec3 light;
  out vec4 outColor;
  void main(){
   vec3 N=normalize(n);
   if(N.z<0.)N=-N;
   float soft=smoothstep(-.14,.36,dot(N,normalize(vec3(light.x,.37,.87))));
   float rim=smoothstep(.6,.97,1.-N.z);
   vec3 ink=mix(vec3(.68,.54,.51),vec3(1.,.99,.96),soft);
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
// The cup uses packed sRGB cabin vertices, the loose props use linear
// colours. Draw both directly into the mirror's linear render target.
function utensilMaterial(light,packed=false){
 return new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,
  uniforms:packed?{light,atlas:{value:null},us:{value:1}}:{light},
  vertexShader:HEAD+`
   in vec3 position;
   ${packed?'in vec4 aC,aN;in vec2 aU;uniform float us;out vec2 uv;flat out int label;':'in vec3 color,normal;'}
   uniform mat4 projectionMatrix,modelViewMatrix;
   uniform mat3 normalMatrix;
   out vec3 base,N;
   void main(){
    base=${packed?'pow(aC.rgb,vec3(2.2))':'color'};
    ${packed?'uv=aU*us;label=(int(aC.a*255.+.5)&15)==6?1:0;':''}
    N=normalMatrix*${packed?'aN.xyz':'normal'};
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:HEAD+`
   in vec3 base,N;
   ${packed?'uniform sampler2D atlas;in vec2 uv;flat in int label;':''}
   uniform vec3 light;
   out vec4 outColor;
   void main(){
    vec3 n=normalize(N);
    float diffuse=dot(n,normalize(vec3(light.x,.8,.55)));
    float edge=smoothstep(.02,.32,abs(n.z));
    vec3 albedo=base;
    ${packed?'if(label!=0){vec4 ink=texture(atlas,uv);albedo=mix(base,ink.rgb,ink.a);}':''}
    outColor=vec4((albedo*(.58+.52*smoothstep(-.3,.6,diffuse))+.005)
        *(.42+.58*edge)*light.y,1.);
   }`
 })
}
// A 40 px mirror resolves about 2.5 mm at the face. Accumulate even
// slow motion against the last *rendered* portrait, never the last tick.
// Glass, cabin and controls are still evaluated on every display frame.
function samePortrait(last,r,mesh,f,y,nod,scale,u){
 return last&&last.renderer===r&&last.mesh===mesh&&
  Math.abs(f.x-last.x)<.00032&&Math.abs(y-last.y)<.00032&&
  Math.abs(nod-last.nod)<.003&&Math.abs(f.yaw-last.yaw)<.003&&
  Math.abs(f.roll-last.roll)<.003&&Math.abs(scale-last.scale)<.0028&&
  Math.abs(f.blink-last.blink)<.012&&Math.abs(f.brow-last.brow)<.024&&
  Math.abs(f.gaze-last.gaze)<.022&&Math.abs(f.jaw-last.jaw)<.012&&
  Math.abs(f.down-last.down)<.018&&Math.abs(f.attention-last.attention)<.018&&
  Math.abs(u.pose.value.y-last.lips)<.012&&
  Math.abs(u.light.value.x-last.sky)<.005&&Math.abs(u.light.value.y-last.sun)<.002
}
export class DriverReflection{
 constructor(){
  this.target=new T.WebGLRenderTarget(384,144,{generateMipmaps:false})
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
 // Reuse the actual spoon, rice and straw meshes. The cabin hand and
 // this head have different local axes. Anchor each utensil at the
 // moving lower lip and follow the hand's solved lift on both legs.
 meal(cab,o,f){
  if(this.utensil)this.utensil.visible=false
  const lift=cab.toLips
  if(!lift)return
  const b=cab.beverage
  const drink=o.activity==='drink'&&cab.drinkPose&&b?.id===o.habit&&b.mesh.visible
  const spoon=o.habit==='shihu'&&o.activity==='meal'&&cab.snacks?.spoon
  const source=drink?b.top||b.mesh:spoon
  if(!source?.visible)return
  if(!this.utensil){
   const light=this.head.material.uniforms.light,mat=utensilMaterial(light)
   this.cup=new T.Mesh(source.geometry,utensilMaterial(light,true))
   this.cup.frustumCulled=false
   this.utensil=new T.Group()
   this.tool=new T.Mesh(source.geometry,mat)
   this.rice=new T.Mesh(source.geometry,mat)
   this.utensil.add(this.tool,this.rice,this.cup)
   this.head.add(this.utensil)
  }
  const group=this.utensil,tool=this.tool,rice=this.rice
  group.visible=true
  tool.geometry=source.geometry
  tool.visible=!!(spoon||b?.top)
  this.cup.visible=!!(drink&&b.mesh.geometry.index.count)
  const gap=1-lift,lip=this.head.geometry.userData.lip
  const y=(lip?.y??-.041)-.005*f.jaw
  rice.visible=!!(spoon&&cab.snacks.food.visible)
  if(drink){
   // Straw, flask and open can meet the same anchor. The two cans
   // have no separate cap mesh. The amber cup lives entirely in top.
   tool.position.copy(b.lip).negate()
   this.cup.geometry=b.mesh.geometry
   const shell=cab.p.shell.material.uniforms
   this.cup.scale.setScalar(shell.sc.value)
   const ink=this.cup.material.uniforms
   ink.atlas.value=cab.kit.face
   ink.us.value=shell.us.value
   this.cup.position.copy(tool.position).sub(b.base)
   group.quaternion.setFromRotationMatrix(cab.drinkPose).premultiply(toGlass)
   // An upright rim reaches farther towards the chin at the start
   // and end of a sip. Use the tilt of the actual drink, even when
   // returning early. A straw already ends at the contact point.
   const upright=Math.max(0,.84-cab.drinkPose.elements[6])
   const clear=b.straw?.002:b.top?.0145+.016*upright:
    (b.id==='kitsune'?.006:.0098)+.012*upright
   group.position.set((lip?.x||0)+.065*gap,y-.165*gap,
    (lip?.z??.094)+clear+.060*gap)
  }else{
   tool.position.set(-.098,0,0)
   rice.position.copy(tool.position)
   rice.scale.y=1-.61*ramp(.8,1,lift)
   rice.geometry=cab.snacks.food.geometry
   group.rotation.set(0,.67,.29,'YXZ')
   group.position.set(-.009-.095*gap,y-.010-.20*gap,.111+.032*gap)
  }
 }
 draw(r,cab,o){
  const id=o.habit,glass=cab.p.mir.material.uniforms
  glass.uHasDriver.value=0
  this.active=null
  const mesh=loadHead(id)
  if(!mesh?.isBufferGeometry||cab.kit?.id!==id)return
  if(this.head.geometry!==mesh){
   const [aspect,fallbackHeight,x,fallbackY]=framing[id]
   const [h,y]=mesh.userData.driver?reading[id]:[fallbackHeight,fallbackY]
   const w=h*aspect*portraitSpan
   const cam=this.cam
   cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2
   cam.position.set(x,y,.5)
   cam.updateProjectionMatrix()
  }
  const f=expression(o,cab),head=this.head,u=head.material.uniforms
  head.geometry=mesh
  u.fit.value.fromArray(mesh.userData.driver?mirrorFit[id]:[1,0])
  u.face.value.set(f.blink,f.brow,f.gaze,f.jaw)
  u.ventTime.value=f.ventTime
  u.pose.value.set(f.draft,lipShape(id,f.smile,f.jaw),f.down,f.attention)
  const night=cab.U.uNight.value
  u.light.value.set(.29+.35*cab.U.uSunL.value.x,(.79-.49*night)*(o.rain?.83:1),0)
  this.meal(cab,o,f)
  // Use the real prop-to-lip contact, including a cancelled handoff.
  const candy=id==='kitsune'
  const prop=candy?cab.snacks?.sweet:id==='okami'?cab.props?.stick:null
  const item=this.item
  let chin=0
  item.visible=false
  if(cab.mouth&&prop?.visible){
   const contact=item.position.set(candy?.052:-.024,0,0).applyMatrix4(prop.matrix)
   const gap=contact.distanceTo(cab.mouth.at)
   chin=1-ramp(.013,.115,gap)
   if(gap<.013){
    item.visible=true
    const glow=cab.props?.draw?.value||0
    item.material.uniforms.sweet.value=+candy
    item.material.uniforms.hot.value=glow
    const lip=mesh.userData.lip
    item.position.set(-.006,(lip?.y??(candy?-.049:-.037))-.004*f.jaw,lip?.z??.09)
    // The glass sees +Z forward and -X to the driver's right.
    // Pivot at the mouth. Only the free end lags behind a reversal.
    if(candy)item.rotation.set(0,-.99,-.245)
    else {
     const {yaw,pitch}=cigaretteTilt(o.posture||o.car.posture)
     item.rotation.set(0,-.99-yaw,-.115+pitch)
    }
    item.scale.set(candy?.86:1-(o.car.burn||0)/.078,candy?.54:1,candy?.54:1)
    if(!candy)u.light.value.z=glow*.42
   }
  }
  // Tip the chin a little as the hand reaches the mouth. The stem
  // remains a child of the moving head, including during braking.
  const nod=f.nod-.126*chin
  head.rotation.set(nod,f.yaw,f.roll,'YXZ')
  const scale=f.scale-.034*chin
  head.scale.setScalar(scale)
  let y=f.y+.004*chin
  if(mesh.userData.driver){
   // The head turns about the skull. A small counter-movement of the
   // neck limits how far the face can rise or fall as the chin tips.
   const dy=y-.014-.078*scale*Math.sin(nod)
   y+=.004*Math.tanh(dy/.004)-dy
   const sip=o.activity==='drink'?cab.toLips||0:0
   y+=Math.max((cab.beverage?.straw?.003:.0005)*sip,.004*f.jaw)
  }
  head.position.set(f.x,y,0)
  glass.uPortrait.value=this.target.texture
  glass.uHasDriver.value=1
  this.active=id
  if(item.visible||this.utensil?.visible||f.draft>0){
   // Smoke, wind-blown strands and moving props have their own clocks.
   this.portrait=null
  }else{
   if(samePortrait(this.portrait,r,mesh,f,y,nod,scale,u)){
    head.updateMatrixWorld(true)
    return
   }
   this.portrait=f
   f.renderer=r;f.mesh=mesh;f.nod=nod;f.y=y;f.scale=scale
   f.lips=u.pose.value.y;f.sky=u.light.value.x;f.sun=u.light.value.y
  }
  const old=r.getRenderTarget(),alpha=r.getClearAlpha()
  r.getClearColor(this.clear)
  r.setRenderTarget(this.target)
  r.setClearColor(0,0)
  r.clear(true,true,false)
  r.render(this.scene,this.cam)
  r.setRenderTarget(old)
  r.setClearColor(this.clear,alpha)
 }
}
