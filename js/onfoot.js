// 下車後左手控制畫面上的移動方向，右手轉視角。回到車邊再坐進去。
// The town, collision surface and follow camera for the player on foot.
import {Fitting} from './fitting.js'
import * as T from '../lib/three.module.min.js'
import {jointBend} from './driver-model.js'
import {Boarding,finish} from './boarding.js'
import {Alight,exitProgress,leaveDuration} from './egress.js'
import {passingCar} from './stride-acting.js'
import {walkLens,followFov} from './walk-lens.js'
import {FootTraffic} from './foot-traffic.js'
import {encounter} from './street-encounter.js'
import {Mail} from './mail.js'
import {WayBack} from './way-back.js'
import {RunnerShadow} from './runner-shadow.js'
import {Solids} from './solid.js'
import {keepShoe,terraceLevel,stepLevel,predictStep,placeHeel} from './step-clearance.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a},sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4(),Q=()=>new T.Quaternion(),ONE=V(1,1,1),UP=V(0,1,0)
const A={},B={},N={x:0,z:0}
// The six housings extend 139–162 mm beyond the door collision surface.
const wingDepth=.168
function weight(x){
 const t=Math.abs(x)
 return (t<1?4-6*t*t+3*t*t*t:(2-t)**3)/6
}
/** a mountain road: he can walk as far as the rail, the ditch or the rock */
const LOW={rail:1,pipe:1,curb:1,bridge:1,stone:1,plaza:1}
class Verge{constructor(t){this.t=t;this.o={};this.p={}}
 /** what stands beside the road, as he goes along */
 look(props,x,z){
  if(!props)return
  if(this.g!==props){
   this.g=props
   const parked=props.userData?.parking
   this.S=new Solids(parked?props.children.concat(parked):props.children,(a,b)=>this.y(a,b))
   // Keep the entrance, cafe and full boardwalk in one distance field.
   // Following the car through the middle of the crowd used to rebuild
   // the entire map during a step and shift the grid under planted feet.
   const D=this.t.kit?.deck
   if(D)this.hub=this.t.pos((D.s[0]+D.s[1]+11)/2,D.kerb[0],0,{})
  }
  this.S.near(x,z,this.hub)
 }
 /** between the parked cars as well, on foot */
 lim(s,r){const t=this.t,e=t.edge(s,r),B=t.bays;return B&&t.typeAt(s,r)==='plaza'?Math.max(e,t.at(r?t.hr:t.hl,s)+t.at(B[r?1:0],s)-.1):e}
 at(x,z){return this.t.locateFull(x,z,this.o)}
 /** a terrace behind the kerb of a lookout, up to its railing: how far inside it he is */
 deck(o){const D=this.t.kit&&this.t.kit.deck;return D&&o.d>0?Math.min(D.e-o.d,o.s-D.s[0],D.s[1]-o.s):-1e3}
 /** at the railing with something to look at beyond it: 0..1. c, s: which way the lens looks */
 over(x,z,c,s){const o=this.at(x,z),D=this.t.kit&&this.t.kit.deck;if(!D||this.deck(o)<0)return 0;const h=this.t.th_(o.s);return sm(4.6,1.4,D.e-o.d)*sm(.1,.7,Math.cos(h)*s-Math.sin(h)*c)}
 y(x,z){const o=this.at(x,z),e=this.lim(o.s,o.d>0),y=this.t.pos(o.s,cl(o.d,-e,e),0,this.p).y,D=this.t.kit&&this.t.kit.deck;if(!D||o.d<D.kerb[0]-.25||this.deck(o)<-.5)return y;
  const c=this.t.pos(o.s,0,0,this.p).y,k=D.kerb,l=c+D.lawn+(D.h-D.lawn)*sm(D.d-.12,D.d+.02,o.d),q=y+(l-y)*sm(k[0]-.05,k[1]+.05,o.d);return o.s>D.gap[0]&&o.s<D.gap[1]?q:Math.max(q,y+(c+k[2]-y)*sm(k[0]-.25,k[0]+.02,o.d)*(1-sm(k[1]-.02,k[1]+.25,o.d)))}
 edge(x,z){const o=this.at(x,z);return Math.max(this.deck(o),Math.min(this.lim(o.s,o.d>0)-Math.abs(o.d),o.s-6,this.t.L-6-o.s))}
 sd(x,z){const e=this.edge(x,z);return this.S?Math.min(e,this.S.sd(x,z)):e}
 out(x,z,n){if(this.S&&this.S.sd(x,z)<this.edge(x,z)&&this.S.out(x,z,n))return true;const o=this.at(x,z),h=this.t.th_(o.s),k=o.d>0?1:-1,D=this.t.kit&&this.t.kit.deck,w=this.deck(o);if(w>this.lim(o.s,o.d>0)-Math.abs(o.d)&&w<D.e-o.d){const q=o.s-D.s[0]<D.s[1]-o.s?1:-1;n.x=Math.cos(h)*q;n.z=Math.sin(h)*q}else if(Math.min(o.s-6,this.t.L-6-o.s)<this.lim(o.s,o.d>0)-Math.abs(o.d)){const q=o.s<50?1:-1;n.x=Math.cos(h)*q;n.z=Math.sin(h)*q}else{n.x=k*Math.sin(h);n.z=-k*Math.cos(h)}return true}
 kind(){return 1}
 /** the lens may hang over a rail, not in a wall */
 blind(x,z){const o=this.at(x,z),r=o.d>0;return this.S&&this.S.sd(x,z)<.05||Math.max(this.deck(o),this.lim(o.s,r)-Math.abs(o.d))<(LOW[this.t.typeAt(o.s,r)]?-2.4:.25)}}
/** what he walks on: measured for a body where a town has been (feet.js), the car's ground elsewhere, a mountain road at worst */
export const placeOf=t=>t.land?t.land.feet||t.land:t.verge_||(t.verge_=new Verge(t))
export class OnFoot extends Boarding{
 /** o: car (sim.js), traffic(): the other cars, folk */
 constructor(view,actor,event,o){super(view,actor,event);this.o=o;this.land=placeOf(view.track);this.enter=true;this.leaving=true;this.elapsed=finish;this.left=leaveDuration(this.car.id);this.exitTime=0
  const p=o.car.sp;this.hull={x0:-p.L/2,x1:p.L/2,w:this.door.spec.width+.01}
  this.M=M();this.up=0;this.q0=Q();this.q1=Q();this.at_=V();this.follow=0;this.cy=0;this.cp=-.10;this.quiet=9;this.pan_=0;this.cd=2.9;this.ey=null
  this.body={man:1,x:o.car.x,y:o.car.y-(o.car.zcg||.5),z:o.car.z,psi:0,vx:0,vz:0,spd:0,sp:{L:.6,W:.6,m:80,id:'*'}};this.settle();this.frame()
  this.people=new FootTraffic(this)
  // Prepare this with the figure, not on the first running stride.
  if(view.sh.uSunDir?.value.y>.02)this.sunShade=new RunnerShadow(this.figure)
  if(actor.id==='tsubame')this.mail=new Mail(this)
  if(o.stand)this.noSpace=!this.stood(o.stand)
 }
 /** he is not in the car at all: he stands beside it, and the sky lets you down to him */
 stood([x,z,a]){this.leaving=this.enter=false;this.elapsed=0;this.up=1;this.follow=1;this.frame();this.pos.set(x,0,z)
  if(!this.people.place(this.pos))return false
  this.yaw=a;this.resetStance();this.cy=this.psi-a;this.track(0)
  return true
 }
 /** the light of the street, where he stands */
 light(sh){this.stand={value:new T.Vector4(0,0,0,0)};return{...sh,uStand:this.stand}}
 resetStance(){
  this.curvature=0
  this.direct=false
  for(const s of this.steps){
   s.p.copy(s.rest).applyAxisAngle(UP,this.yaw).add(this.pos)
   s.yaw=this.yaw
   s.roll=s.push=s.heel=s.grade=0
   s.splay=undefined
  }
 }
 settle(){this.pos.copy(this.start);this.velocity.set(0,0,0);this.yaw=0;this.resetStance();this.swing=this.landing=null;this.stride=this.run=this.jog=this.phase=0;this.next=1
  this.armDrive=this.armSpeed=this.anticipation=this.pitch=this.beat=0
  this.alongEdge=this.twistRate=this.glance=this.recoveryHeight=this.recoveryBias=0
  this.recoveryAge=this.skirtTime=this.blockedAt=this.bumpAt=undefined
  this.supportShift=this.supportRate=undefined
  this.recoilSpeed=this.beatRate=this.dash=this.lengthen=this.launch=this.burst=this.build=this.effort=0
  this.sprint=this.kick=this.drive=this.runOut=this.brace=this.coast=0
  // Skipping can miss the last frame where the seated pose releases.
  const u=this.figure.U
  u.carpal.value.set(0,0);u.settling.value.set(0,0);u.shelter.value=0
  if(u.satchel)u.satchel.value=0
  if(u.sitCloth)u.sitCloth.value=0
 }
 /** the frame he lives in: the car's while he holds on to it, an upright one when he walks */
 get space(){return this.M||this.car.body.matrixWorld}
 frame(){const m=this.car.body.matrixWorld,k=this.up*this.up*(3-2*this.up);m.decompose(this.at_,this.q0,ONE.set(1,1,1));ONE.set(1,1,1);const e=m.elements;this.psi=Math.atan2(e[2],e[0]);if(k>0){this.q1.setFromAxisAngle(UP,-this.psi);this.q0.slerp(this.q1,k)}this.M.compose(this.at_,this.q0,ONE)}
 world(x,z,o=A){const e=this.M.elements;o.x=e[0]*x+e[8]*z+e[12];o.z=e[2]*x+e[10]*z+e[14];o.y=e[1]*x+e[9]*z+e[13];return o}
 local(x,z,o=B){const c=Math.cos(this.psi),s=Math.sin(this.psi),e=this.M.elements,X=x-e[12],Z=z-e[14];o.x=c*X+s*Z;o.z=-s*X+c*Z;return o}
 /** how high the pavement is there */
 high(x,z){const t=this.view.track,o=t.locateFull(x,z,this.lo||(this.lo={})),e=o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s),on=Math.abs(o.d)<=e+.02,y=on?t.pos(o.s,o.d,0,this.po||(this.po={})).y:0;const g=this.land.y(x,z);/* on the bridge or under it: the one nearer to his feet */const h=this.body.y;return on&&(Math.abs(y-g)<.6||Math.abs(y-h)<Math.abs(g-h))?y:g}
 // Cache a shoe-width spline. The planted soles and the pelvis use
 // different support areas as they cross a raised sill.
 support(x,z){return terraceLevel(this,x,z)}
 placeHeel(at,shoe){placeHeel(this,at,shoe)}
 predictStep(a,dt){predictStep(this,a,dt)}
 foothold(i,foot,heading,base){return stepLevel(this,i,foot,heading,base)}
 floor(x,z,exact=false){
  const point=this.world(x,z,this.solePoint??={}),cell=.181
  if(exact)return (this.high(point.x,point.z)-point.y)/this.M.elements[5]
  const u=point.x/cell,w=point.z/cell
  const i=Math.floor(u),j=Math.floor(w)
  const surface=this.surface??=new Float64Array(16*16*3).fill(NaN)
  let h=0
  for(let a=i-1;a<=i+2;a++){
   let row=0
   for(let b=j-1;b<=j+2;b++){
    const ix=((a&15)*16+(b&15))*3
    if(surface[ix]!==a||surface[ix+1]!==b||Math.abs(surface[ix+2]-this.body.y)>.74){
     surface[ix]=a;surface[ix+1]=b
     surface[ix+2]=this.high(a*cell,b*cell)
    }
    row+=surface[ix+2]*weight(w-b)
   }
   h+=row*weight(u-a)
  }
  return (h-point.y)/this.M.elements[5]
 }
 get far(){return Math.hypot(this.pos.x-this.start.x,this.pos.z-this.start.z)}
 get near(){return this.far<5.5}
 // The car stays parked while the player runs. Its high-detail mesh
 // has a separate hinged door; the two distance meshes include it.
 parkedView(cam,quality){
  const door=this.door.group
  const closed=!this.enter&&!this.leaving&&!this.angle&&!this.mail?.playing&&this.mode!=='lean'
  const far=closed&&this.pos.lengthSq()>121
  this.car.walker=far?null:this.figure.g
  if(!closed){door.visible=true;return null}
  const p=this.o.car,b=cam.position,e=cam.matrixWorld.elements
  const x=p.x-b.x,y=p.y-b.y,z=p.z-b.z
  const behind=x*e[8]+y*e[9]+z*e[10]>4
  const d=Math.hypot(x,z)*Math.tan(cam.fov*Math.PI/360)/.55
  const near=quality==='low'?10:quality==='mid'?14:18
  const lod=d<near+(this.car.lod===0?2:0)?0:d<(this.car.lod===2?46:51)?1:2
  door.visible=lod===0
  // An empty parked car out of sight doesn't need a new reflection
  // on each footfall. The actor and camera still update every frame.
  const interval=quality==='low'?4:quality==='mid'?2:1
  this.reflectStep=((this.reflectStep||0)+1)%interval
  let shadow
  if(this.eve||this.view.sh.uSunDir?.value.y>.02){
   this.sunShade??=new RunnerShadow(this.figure)
   shadow=this.sunShade.update(this,behind)
  }
  return {lod,behind,shadow,hold:behind||lod===2||this.reflectStep!==0}
 }
 // Walk in the screen plane. Neither the last direction of the hips
 // nor the horizontal throw of the movement stick owns the camera.
 move(f,s,run=0,burst=0,sprint=0){
  if(this.leaving){
   // Preserve a held stick through the last step away from the door.
   // Read the final direction in the walking lens, never the door
   // camera. A released stick cancels this even on a slow frame.
   if(this.left<.42){
    if(f*f+s*s<=.0144)this.depart=null
    else{
     const a=this.depart??=[]
     a[0]=f;a[1]=s;a[2]=run;a[3]=burst;a[4]=sprint
    }
   }
   return
  }
  if(this.enter||this.mail?.playing)return
  if(this.fit_&&!this.fit_.out)return
  const l=Math.hypot(f,s)
  if(l<=.12){this.input.set(0,0,0);this.waitReleased=false}
  else{
   const angle=this.cy-this.psi,k=1/Math.max(1,l)
   const c=Math.cos(angle)*k,d=Math.sin(angle)*k
   this.input.set(f*c-s*d,0,s*c+f*d)
   if(!this.waitReleased)this.auto=false
  }
  this.jog=cl(+run||0,0,1)
  this.burst=cl(+burst||0,0,1)
  this.sprint=cl(+sprint||0,0,1)
 }
 /** a finger on the other half of the screen turns his head for him */
 look(dx,dy){this.cy=wrap(this.cy+dx);this.cp=cl(this.cp+dy,-.75,.42);this.quiet=0}
 inspect(){}
 /** seen that often enough */
 skip(){
  if(this.mail?.playing)return this.mail.finish()
  // Debounce the touch that opened the door. Once the skip prompt
  // appears it must work for every driver, whatever their exit duration.
  if(this.enter&&(!this.leaving||this.age>=.45))this.hurry=1
 }
 // ---- hooks of boarding.js -------------------------------------------------------------------------------------------------------------
 /** where to go next on the way to the door, round the car if need be */
 goal(){const way=(this.way??=new WayBack()).next(this,this.next_??=V());if(way)return way;const p=this.pos,h=this.hull,s=this.start,w=h.w+.16,hit=(a,b)=>{for(let k=1;k<16;k++){const u=k/16,x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u;if(x>h.x0-.16&&x<h.x1+.16&&Math.abs(z)<w)return true}return false};if(!hit(p,s))return s
  const C=[[h.x0-.55,-w-.42],[h.x1+.55,-w-.42],[h.x0-.55,w+.42],[h.x1+.55,w+.42]].map(c=>V(c[0],0,s.z>0?-c[1]:c[1]));let best=null,m=1e9;for(const[i,j]of[[0,-1],[1,-1],[2,0],[3,1]]){const c=C[i];if(hit(p,c))continue;const q=this.world(c.x,c.z,{}),l=p.distanceTo(c)+(j<0?c.distanceTo(s):c.distanceTo(C[j])+C[j].distanceTo(s))+(this.land&&this.land.sd(q.x,q.z)<.3?30:0);if(l<m&&p.distanceTo(c)>.12){m=l;best=c}}return best||s}
 // Read the changes of level ahead, including the near edge of a
 // kerb or steps. Shorten the stride before the next foot is airborne.
 clearance(target){
  const gap=Math.min(this.people.gap,this.people.brakeRoom,this.carRoom(target))
  if(gap<=.25||this.auto||this.jog<.27&&this.velocity.lengthSq()<9||target.lengthSq()<.25)return gap
  if(this.gradeTime>this.age)return Math.min(this.gradeRoom,gap)
  this.gradeTime=this.age+.053
  const l=1/target.length(),c=Math.cos(this.psi)*l,s=Math.sin(this.psi)*l
  const x=c*target.x-s*target.z,z=s*target.x+c*target.z
  const b=this.body
  let prev=0,h=b.y,room=9
  for(const d of [.40,.86,1.39,2.04,2.75,3.55,4.31,5.14,5.93,6.69,7.45,8.21,8.97]){
   if(d>6&&(!this.coast&&this.velocity.lengthSq()<24))break
   const u=b.x+x*d,v=b.z+z*d
   if(this.land?.sd(u,v)<.285){
    room=Math.min(room,Math.max(.27,d-.41))
    break
   }
   const y=this.high(u,v)
   if(Math.abs(y-h)>.194*(d-prev)){
    // A kerb asks for a gathered running stride, never a stop.
    // Keep checking ahead for a wall or a larger change of level.
    if(Math.abs(y-h)>.33){room=Math.min(room,Math.max(.53,d-.24));break}
    room=Math.min(room,Math.max(1.71,d-.24))
   }
   prev=d;h=y
  }
  this.gradeRoom=room
  return Math.min(room,gap)
 }
 // The driver's own car isn't part of the pavement distance field.
 // Approach the face that lies ahead, including the front and rear.
 // Keep the tangential component available to walk around it.
 carRoom(v){
  const h=this.hull,p=this.pos
  const dx=Math.abs(p.x)-h.x1,dz=Math.abs(p.z)-h.w
  if(Math.max(dx,dz)>9.32)return 9
  const x=v.x*Math.sign(p.x),z=v.z*Math.sign(p.z)
  const tx=dx>.32?(x<-.001?(.32-dx)/x:Infinity):0
  const tz=dz>.32?(z<-.001?(.32-dz)/z:Infinity):0
  const t=Math.max(tx,tz)
  if(!Number.isFinite(t)||Math.abs(p.x+t*v.x)>h.x1+.321||Math.abs(p.z+t*v.z)>h.w+.321)return 9
  return t*v.length()
 }
 // Turn into the aisle as the last two steps shorten. Steering is
 // softened only into a panel. Pushing parallel still follows the car.
 approach(target){
  const p=this.pos,h=this.hull
  if(!this.go&&this.land?.parking){
   const w=this.world(p.x,p.z),d=this.land.parking(w.x,w.z,N)
   if(d<1.16){
    this.byScooter=1-sm(.62,1.16,d)
    const c=Math.cos(this.psi),s=Math.sin(this.psi)
    const x=c*N.x+s*N.z,z=c*N.z-s*N.x
    const inward=-x*target.x-z*target.z
    if(inward>0){
     // Ease head-on pressure without turning a small stick error
     // into a sharp pivot. Oblique approaches keep sliding along the row.
     const keep=sm(.48,1.10,d)
     const across=z*target.x-x*target.z
     const along=across*(keep+(1-keep)*sm(.47,.94,Math.abs(across)/inward))
     target=V(z*along-x*keep*inward,0,-x*along-z*keep*inward)
    }
   }
  }
  const dx=Math.abs(p.x)-h.x1,dz=Math.abs(p.z)-h.w
  if(Math.max(dx,dz)>1.95)return target
  const x=target.x*Math.sign(p.x),z=target.z*Math.sign(p.z)
  const ease=(gap,dir,other,across)=>{
   if(dir>=0)return 1
   const way=other+across*Math.max(0,(gap-.32)/-dir)
   return 1-(1-sm(.19,0.535,way))*(1-sm(0.436,0.954,gap))
  }
  const out=target.clone()
  // Allow for the projecting mirror before shortening the last stride.
  // A straight approach has no sideways motion to guide a shoulder clear.
  const distance=Math.abs(p.x-this.door.spec.front)
  // Fade once shoulder and mirror no longer overlap. Keeping the
  // full buffer at the centre of the door stalls the final step.
  const mirror=wingDepth*(1-sm(.43,.71,distance))
  if(dx>=dz)out.x*=ease(dx,x,dz,z)
  else out.z*=ease(dz-mirror,z,dx,x)
  // Clear the near shoulder before rounding a corner. Trying to
  // push the wrist alone away from a panel traps it against the hip.
  if(!this.go&&target.lengthSq()>.025){
   // At elbow height the mirror sticks out beyond the side panel.
   // Let a shoulder drift clear before it reaches the mirror housing.
   const wing=1-sm(.81,1.93,distance)
   const offset=this.car.id==='rusa' ? .145 : this.car.id==='shihu' ? .090 : .052
   const clear=(gap,end,along,away,limit=.515)=>{
    if(gap<.035||gap>=limit||end>0&&along>=0)return 0
    const room=sm(.035,.182,gap)*(1-sm(.31,1.95,end))
    const drift=Math.min(.27*Math.abs(along),2.85*(limit-gap))
    return Math.max(0,room*drift-Math.max(0,away))
   }
   out.z+=Math.sign(p.z)*clear(dz,dx,x,z,.515+offset*wing)
   out.x+=Math.sign(p.x)*clear(dx,dz,z,x)
   out.clampLength(0,target.length())
  }
  return out
 }
 // When the next gesture would touch a fender, tuck the forearm
 // toward the chest. Keep the original wrist angle. Rotating an
 // extended arm about the shoulder here can flip as it levels out.
 guardArm(a,root){
  const h=this.hull,p=this.pos
  const dx=Math.abs(p.x)-h.x1,dz=Math.abs(p.z)-h.w
  if(Math.max(dx,dz)>1.13)return
  const x=Math.max(0,dx)**3,z=Math.max(0,dz)**3
  const normal=V(Math.sign(p.x)*x,0,Math.sign(p.z)*z).normalize()
  let base=root.dot(normal)-Math.abs(normal.x)*h.x1-Math.abs(normal.z)*h.w
  const {m,actor:{joints:j}}=this.figure
  const wrist=j[a+2][0].clone().applyMatrix4(m[a+2])
  const tip=j[a+2][1].clone().applyMatrix4(m[a+2]).lerp(wrist,-.77)
  const elbow=j[a+1][0].clone().applyMatrix4(m[a+1])
  // Once stopped the hand can still sweep down from a watch or a
  // collar. Include the housing above the leading seam on either door.
  // Ease in a forearm's width before reaching it so the hand describes
  // an arc past the mirror instead of popping out on contact.
  const {front,top}=this.door.spec
  if(Math.abs(p.x-front)<1.39&&dx<0){
   const mx=front-.09,my=top+.02
   const u=Math.max(0,Math.min(elbow.x,wrist.x,tip.x)-mx,mx-Math.max(elbow.x,wrist.x,tip.x))
   const v=Math.max(0,Math.min(elbow.y,wrist.y,tip.y)-my,my-Math.max(elbow.y,wrist.y,tip.y))
   base-=wingDepth*(1-sm(.164,.39,Math.hypot(u,v)))
  }
  const margin=p=>base+(p.x-root.x)*normal.x+(p.z-root.z)*normal.z
  const fold=Math.max(.072-margin(wrist),0.058-margin(tip))
  if(fold<-.017&&margin(elbow)>.107)return
  const ease=x=>x>.017?x:x<-.017?0:(.017+x)**2/.068
  const diff=(from,to,at,out)=>{
   const rot=Q().setFromUnitVectors(from.normalize(),to.normalize())
   return M().makeRotationFromQuaternion(rot).setPosition(out.clone().sub(at.clone().applyQuaternion(rot)))
  }
  if(fold>-.017){
   const target=wrist.clone().addScaledVector(normal,ease(fold))
   const {lengths:l}=this.figure.actor
   const arm=wrist.clone().sub(root).normalize()
   const pole=elbow.clone().sub(root)
   pole.addScaledVector(arm,-pole.dot(arm))
   const {elbow:next,end}=jointBend(root,target,pole,l[a],l[a+1])
   m[a].premultiply(diff(elbow.clone().sub(root),next.clone().sub(root),root,root))
   const fore=diff(wrist.clone().sub(elbow),end.clone().sub(next),elbow,next)
   m[a+1].premultiply(fore)
   m[a+2].premultiply(fore)
   elbow.copy(next)
  }
  if(margin(elbow)<.107){
   const d=elbow.sub(root),l=d.length(),proj=d.dot(normal)
   const correction=ease(.09-base-proj)
   const angle=Math.acos(cl(proj/l,-1,1))-Math.acos(cl((proj+correction)/l,-1,1))
   const axis=d.cross(normal)
   if(axis.lengthSq()<=1e-8)return
   const turn=M().makeRotationAxis(axis.normalize(),Math.min(.67,angle))
   turn.setPosition(root.clone().sub(root.clone().applyMatrix4(turn)))
   for(let n=a;n<=a+2;n++)m[n].premultiply(turn)
  }
 }
 // The same shoe clearance applies at the planned heel strike and
 // on the way around the other boot. At a corner use a continuous
 // outward normal. An already planted heel must stay where it landed.
 keep(at,shoe,free=1){
  if(this.land?.S instanceof Solids)keepShoe(this,at,free)
  const h=this.hull,p=this.pos
  const gap=0.224
  if(Math.abs(at.x)>h.x1+.57||Math.abs(at.z)>h.w+.57)return
  const dx=Math.max(0,Math.abs(p.x)-h.x1),dz=Math.max(0,Math.abs(p.z)-h.w)
  const nx=dx**3,nz=dz**3,l=Math.hypot(nx,nz)
  if(!l)return
  const x=Math.sign(p.x)*at.x-h.x1,z=Math.sign(p.z)*at.z-h.w
  const need=gap-(nx*x+nz*z)/l
  if(need<=-0.018)return
  const amount=need>0.018?need:(need+0.018)**2/0.072
  const weight=sm(.02,0.21,free)*(1-sm(.128,.267,Math.max(x,z)))
  at.x+=Math.sign(p.x)*nx/l*weight*amount
  at.z+=Math.sign(p.z)*nz/l*weight*amount
 }
 // A parked bumper or a short post can trap a sustained diagonal input
 // exactly on its normal. Let the next half step round its nearer end.
 // Never carry a released stick along a wall, rail or pedestrian.
 roundEnd(was,x,z){
  const field=this.land.S
  if(!(field instanceof Solids)||!this.auto&&this.input.lengthSq()<.09||field.sd(x,z)>.276||
     !field.out(was.x,was.z,N))return 0
  const dx=x-was.x,dz=z-was.z,step=Math.hypot(dx,dz)
  if(step<.001)return 0
  const across=N.x*dz-N.z*dx
  const force=-(N.x*dx+N.z*dz)/step
  const same=this.age-this.skirtTime<.12&&this.skirtX*N.x+this.skirtZ*N.z>.64
  if(same&&force>.57){
   this.skirtTime=this.age
   return this.skirtSide*step*.77*sm(.57,.89,force)
  }
  // A grid corner can alternate between two contact normals. Two tiny
  // opposing slides look like walking speed, yet gain no ground. Use net
  // travel before choosing a side, then hold that side through the corner.
  const stalled=this.age-this.blockedAt<.49&&this.age-this.bumpAt<.063&&
    Math.hypot(was.x-this.blockX,was.z-this.blockZ)<.047
  this.bumpAt=this.age
  if(!stalled){
   this.blockedAt=this.age
   this.blockX=was.x;this.blockZ=was.z
  }
  const stuck=stalled&&this.age-this.blockedAt>.17
  if(force<(stuck?.58:.83)||!stuck&&this.stride>.087)return 0
  const side=across<0?-1:1
  for(let d=.36;d<1.28;d+=.22)for(const sign of [side,-side]){
   if(across*sign<-.33*step)continue
   const a=x-N.z*d*sign-N.x*.28,b=z+N.x*d*sign-N.z*.28
   if(field.sd(a,b)<.30)continue
   this.skirtTime=this.age;this.skirtSide=sign
   this.skirtX=N.x;this.skirtZ=N.z
   return sign*step*(stuck?.68:.56*sm(.83,.994,force))
  }
  return 0
 }
 /** out of whatever is solid: walls, cars, his own car, people, the edge of the quay */
 confine(p,x,z){const h=this.hull,r=.27;if(p.x>h.x0-r&&p.x<h.x1+r&&Math.abs(p.z)<h.w+r){const a=p.x-(h.x0-r),b=h.x1+r-p.x,c=h.w+r-Math.abs(p.z);if(c<=Math.min(a,b))p.z=(p.z<0?-1:1)*(h.w+r);else p.x=a<b?h.x0-r:h.x1+r}
  if(!this.land)return;const w=this.world(p.x,p.z),o={x:w.x,z:w.z},was=this.world(x,z,{});let X=o.x,Z=o.z
  const T_=this.o.traffic&&this.o.traffic();if(T_)for(const b of T_.L){const dx=X-b.x,dz=Z-b.z;if(b.gone||dx*dx+dz*dz>64)continue;const c=Math.cos(b.psi),s=Math.sin(b.psi),u=dx*c+dz*s,v=-dx*s+dz*c,hl=b.sp.L/2+.26,hw=b.sp.W/2+.24,v0=Math.max(0,b.spd||0);if(Math.abs(u)>hl||Math.abs(v)>hw)continue;const a=hw-Math.abs(v),q=u+hl;if(q<a&&v0<1){X-=c*q;Z-=s*q}else if(v0<1&&hl-u<a){X+=c*(hl-u);Z+=s*(hl-u)}else{const k=(v<0?-1:1)*a;X-=s*k;Z+=c*k}}
  /* he does not step out in front of a car that cannot stop any more */if(T_)for(const b of T_.L){const v0=b.spd||0;if(b.gone||v0<1.2)continue;const c=Math.cos(b.psi),s=Math.sin(b.psi),hl=b.sp.L/2,hw=b.sp.W/2+.42,far=hl+.6+v0*.22+v0*v0/22,inn=(x,z)=>{const u=(x-b.x)*c+(z-b.z)*s;return u>-hl-.3&&u<far&&Math.abs((z-b.z)*c-(x-b.x)*s)<hw};if(!inn(X,Z))continue;if(!inn(was.x,was.z)){const l=(X-was.x)*c+(Z-was.z)*s;X=was.x+c*l;Z=was.z+s*l;if(inn(X,Z)){X=was.x;Z=was.z}}else{const v=(was.z-b.z)*c-(was.x-b.x)*s,k=v<0?-1:1;X-=s*k*.022;Z+=c*k*.022}}
  /* a train does not stop for him */if(T_&&T_.rail){const q=T_.rail.foot(X,Z,T_.time);if(q){X+=q[0];Z+=q[1]}}
  if(!this.people.street&&this.o.folk?.close){const q=this.o.folk.close(X,Z,.44,N);if(q){X+=N.x;Z+=N.z}}
  const around=this.roundEnd(was,X,Z)
  if(around){X-=around*N.z;Z+=around*N.x}
  for(let k=0;k<3;k++){const e=.27-this.land.sd(X,Z);if(e<=0)break;if(!this.land.out(X,Z,N))break;X+=N.x*Math.min(e,.12);Z+=N.z*Math.min(e,.12)}
  /* a drop, the harbour, or in the end still inside something: he stays where he was */
  const y0=this.high(was.x,was.z),bad=(a,b)=>this.land.sd(a,b)<.06||this.land.kind(a,b)===5&&!this.onDeck(a,b)||Math.abs(this.high(a,b)-y0)>.34;if(bad(X,Z)){if(!bad(X,was.z))Z=was.z;else if(!bad(was.x,Z))X=was.x;else if(!bad(was.x,was.z)){X=was.x;Z=was.z}}
  /* pushed aside no faster than his legs carry him */{const a=X-was.x,b=Z-was.z,l=Math.hypot(a,b),m=Math.max(.026,Math.hypot(o.x-was.x,o.z-was.z));if(l>m){X=was.x+a*m/l;Z=was.z+b*m/l}}
  const next={x:X,z:Z}
  this.people.constrain(was,next);X=next.x;Z=next.z
  if(X!==o.x||Z!==o.z){const l=this.local(X,Z);p.x=l.x;p.z=l.z}}
 onDeck(x,z){const t=this.view.track,o=t.locateFull(x,z,this.lo||(this.lo={}));return Math.abs(o.d)<=(o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s))}
 // ---- time -----------------------------------------------------------------------------------------------------------------------------
 // Sample what is in front of the standing driver, independently of
 // where a player has orbited the camera. Use the active shell lights,
 // not the date: a celebration can be behind the viewer or still dark.
 noticeView(){
  const o=this.conditions,{x,y,z,psi}=this.body
  const last=o.lookout
  o.lookout=false
  o.flares=null
  if(this.enter||this.leaving||this.auto||this.input.lengthSq()>.012||this.velocity.lengthSq()>.009)return
  // Sample once at rest. A different stop or time of arrival can
  // start a different phrase without randomising successive frames.
  if(!this.behavior.halted||o.visit==null)
   o.visit=(Math.floor(1.71*x+.94*z)+Math.floor((this.view.time||0)*.39))&3
  const c=Math.cos(psi),s=Math.sin(psi)
  if(this.land?.over)o.lookout=this.land.over(x,z,c,s)>(last?.24:.57)
  const sh=this.view.sh
  if(!sh?.uFwK?.value)return
  let best=.015
  for(let i=0;i<3;i++){
   const tint=sh.uFwC.value[i],point=sh.uFwP.value[i]
   const strength=tint.x+tint.y+tint.z
   if(strength<best)continue
   const dx=point.x-x,dz=point.z-z,dy=point.y-y-1.5
   const ahead=dx*c+dz*s,across=dz*c-dx*s
   if(dy<2||ahead<Math.abs(across)*.56)continue
   best=strength
   o.flares={yaw:Math.atan2(-across,ahead),height:Math.atan2(dy,Math.hypot(dx,dz))}
  }
 }
 step(dt){
  this.people.update(dt)
  this.noticeView()
  encounter(this.people,dt)
  this.approaching=this.enter?null:passingCar(this)
  super.step(dt)
 }
 advance(dt){this.frame();if(this.land.look)this.land.look(this.view.props&&this.view.props.group,this.body.x,this.body.z);this.up=cl(this.up+dt*(this.leaving||this.enter?-1.6:1.25),0,1)
  if(this.mail?.playing){
   this.age+=dt
   this.mail.step(dt)
   this.track(dt)
   return
  }
  if(this.mail?.pending){
   if(!this.auto)this.mail.cancel()
   else if(this.age-this.mail.since>10)this.mail.cancel(true)
  }
  if(this.hurry&&!this.leaving){this.done=true;return}
  if(this.leaving){
   this.age+=dt
   const last=this.exitTime
   this.left=this.hurry?0:Math.max(0,this.left-dt)
   this.exitTime=exitProgress(leaveDuration(this.car.id)-this.left,this.car.id)
   this.elapsed=finish*(1-this.exitTime/Alight.end)
   if(!this.hurry)this.exitMotion().cues(last,this.exitTime)
   if(!this.left){
    this.hurry=0;this.elapsed=0;this.door.set(0);this.angle=0
    this.leaving=this.enter=false;this.settle();this.behavior.afterExit();this.cy=this.psi
    this.pushOffUntil=this.age+.31
    if(this.depart){
     this.move(...this.depart)
     this.depart=null
    }
    this.event('out')
   }
   this.track();return
  }
  this.byScooter=0
  super.advance(dt)
  if(this.mail?.pending&&this.enter){
   this.mail.begin()
   this.track(dt)
   return
  }
  if(this.auto&&!this.enter&&this.people.near.length){
   // Let an occupied door or a completely blocked approach time out
   // gently. Thumb input can take control at any moment.
   const held=this.people.blocked&&this.far<1.35||
    this.people.dist<.35&&this.stride<.065&&this.far>.21
   this.waiting=held?(this.waiting||0)+dt:0
   if(this.waiting>1.82){
    this.auto=this.waitReleased=false
    this.input.setScalar(0)
    this.event('occupied')
   }
  }else this.waiting=0
  if(this.enter&&!this.told){this.told=1;this.entryTime=0;this.event('in')}this.quiet+=dt;this.track(dt)}
 track(dt){const b=this.body,w=this.world(this.pos.x,this.pos.z);if(dt>0&&!this.enter){const v=this.velocity,c=Math.cos(this.psi),s=Math.sin(this.psi);b.vx=c*v.x-s*v.z;b.vz=s*v.x+c*v.z}else b.vx=b.vz=0;b.x=w.x;b.z=w.z;b.y=b.yb=this.high(w.x,w.z);b.spd=Math.hypot(b.vx,b.vz);b.psi=this.psi-this.yaw;const t=this.view.track,o=t.locateFull(w.x,w.z,this.lo||(this.lo={}));this.roadS=o.s;this.stand.value.set(t.raw?t.raw(o.s):o.s,o.d,this.up,0)}
 // ---- the lens -------------------------------------------------------------------------------------------------------------------------
 // Both lenses orbit the same person. Sliding between their positions
 // instead would push the lens through the driver on a head-on return.
 swingToDoor(eye,aim,p,q,w,u){
  let angle=wrap(Math.atan2(p.z-w.z,p.x-w.x)-Math.atan2(eye.z-w.z,eye.x-w.x))
  if(this.doorArc!=null)angle=this.doorArc+wrap(angle-this.doorArc)
  else if(angle<-2.8)angle+=2*PI // prefer the open side of the car
  this.doorArc=angle
  const around=(v,c,s)=>{
   const x=v.x-w.x,z=v.z-w.z
   v.x=w.x+x*c-z*s
   v.z=w.z+x*s+z*c
  }
  const turn=(a,b,t)=>{
   const c=Math.cos(t),s=Math.sin(t)
   around(a,c,s)
   around(b,c,s)
  }
  turn(eye,aim,angle*u)
  turn(p,q,angle*(u-1))
 }
 // The car is parked. Probe the shoulder once, leaving railings open
 // to the view. A ray from the free camera alone misses walls on the
 // outside of the arc.
 doorClearance(){
  const land=this.land,pt={}
  let room=4.3
  for(const dx of [-1.9,-.9,0,.9,1.9]){
   for(let d=.2;d<room+.19;d+=.2){
    this.world(this.start.x+dx,this.start.z-d,pt)
    if(land.blind?land.blind(pt.x,pt.z):land.sd(pt.x,pt.z)<.15){
     room=Math.min(room,d-.22)
     break
    }
   }
  }
  return room<4.3?this.start.z-Math.max(.24,room):-Infinity
 }
 clearDoor(cam,w,u){
  const p=cam.p,q=cam.q,l=this.local(p.x,p.z,{}),g=this.hull
  const edge=Math.max(l.x-g.x1,g.x0-l.x,Math.abs(l.z)-g.w)
  const roof=sm(1,.74,u)*sm(.85,-.06,edge)*(this.at_.y+2.1-p.y)
  const gap=(this.doorLimit??=this.doorClearance())-l.z
  // Round off the last few centimetres to avoid a sudden camera
  // stop. Trade horizontal reach for height and keep the torso centred.
  const push=sm(1,.965,u)*(gap<-.24?0:gap>.24?gap:(gap+.24)**2/.96)
  if(roof>0||push>0){
   const sitting=sm(1.1,3.45,this.elapsed)
   const lift=Math.max(0,roof,push*.97*(1-sitting))
   const aim=sm(.1,1.2,lift)*(1-sitting)
   // During the wide shot the target may be several metres beyond
   // the driver. Shift focus to the same ray at torso depth first.
   const d=Math.hypot(p.x-w.x,p.z-w.z)/Math.max(.1,Math.hypot(p.x-q.x,p.z-q.z))
   q.lerpVectors(p,q,d+(1-d)*sitting)
   q.x+=(w.x-q.x)*aim
   q.y+=(w.y+.84-q.y)*aim
   q.z+=(w.z-q.z)*aim
   p.x-=Math.sin(this.psi)*push
   p.z+=Math.cos(this.psi)*push
   p.y+=lift
   // Preserve the seated profile under the roof by widening the
   // close-up instead of lifting the lens above the window.
   cam.fov+=Math.min(17,push*19)*sm(.55,2.55,this.elapsed)
  }
  p.y=Math.max(p.y,this.high(p.x,p.z)+.35)
 }
 // The camera may be outside the opposite door and still see only
 // the roof. Trace from the driver's ribs to the eye, using the cabin
 // rather than the much lower bonnet. Lift without stealing yaw.
 seeOverRoof(p,q,ground,d,dt){
  let target=0,minimum=0
  if(this.pos.lengthSq()<44){
   const eye=this.local(p.x,p.z),g=this.hull
   const height=this.at_.y+this.door.spec.top+.49
   const ribs=ground+1.01
   const dx=eye.x-this.pos.x,dz=eye.z-this.pos.z
   const edge=Math.max(eye.x-g.x1,g.x0-eye.x,Math.abs(eye.z)-g.w)
   minimum=sm(.39,.04,edge)*Math.max(0,this.at_.y+1.71-p.y)
   for(let i=2;i<=14;i++){
    const t=i/14
    const x=this.pos.x+dx*t,z=this.pos.z+dz*t
    const dist=Math.max(Math.abs(x+.18)-1.05,Math.abs(z)-g.w+.16)
    if(dist>=.15)continue
    const high=ribs+(height-ribs)/Math.max(.2,t)
    const rise=Math.min(high,ground+3.23)-p.y
    target=Math.max(target,sm(.15,-.035,dist)*rise)
   }
  }
  const last=this.roofLift||0
  const lift=last+(Math.max(target,minimum)-last)*(1-Math.exp(-dt*(target>last?11:4.3)))
  this.roofLift=lift<.0001?0:lift
  const add=Math.max(this.roofLift,minimum)
  p.y+=add
  q.y-=add*3/Math.max(1.5,d)
 }
 exitMotion(){
  if(!this.alight){
   // Sample the car-specific seated pose once, including rim and pedal fit.
   this.board(finish)
   this.alight=new Alight(this)
  }
  return this.alight
 }
 pose(){
  if(this.mail?.playing){
   if(this.mail.edge)super.pose()
   this.figure.U.digits.value.fill(-9)
   this.mail.pose()
  }
  else if(this.leaving){
   this.figure.U.digits.value.fill(-9)
   this.exitMotion().pose(this.exitTime)
  }
  else super.pose()
 }
 /** he can try something on: beside his car, on his own two feet, with nothing else going on */
 get canFit(){return !this.done&&!this.enter&&!this.leaving&&!this.auto&&!this.eve&&!this.inspecting&&!this.mail?.playing&&!this.mail?.pending&&this.far<5.5}
 fit(on){
  if(!on){if(this.fit_)this.fit_.out=true;return true}
  if(!this.canFit)return false
  this.input.set(0,0,0)
  this.fit_=new Fitting(this)
  return true
 }
 /** what he has just put on. k: 0 top, 1 trousers, 2 shoes, -1 everything */
 dress(actor,k){
  this.figure.redress(actor)
  this.behavior.retarget()
  if(this.mail)this.mail.place(this.o.car.mailStowed=(actor.costume?.[0]||0)>0)
  this.behavior.observe(['top','pants','shoes'][Math.max(0,k)],5)
  this.fit_?.look(k)
 }
 draw(cam,dt=.016){
  this.walkView(cam,dt)
  if(this.fit_&&this.fit_.camera(cam,dt))this.fit_=null
 }
 walkView(cam,dt){
  this.frame()
  super.draw(cam,dt)
  if(this.leaving)this.alight.camera(cam,this.exitTime)
  const p0=cam.p,q0=cam.q,f0=cam.fov,walk=!this.enter
  // Let the follow shot settle on the door while both feet still move.
  // From the passenger side, first get around the parked car.
  const far=this.far
  const approach=this.auto&&!this.mail?.pending&&!this.mail?.playing&&(far<1.3||
   far<2.75&&this.pos.z<-this.hull.w&&Math.abs(this.pos.z-this.start.z)<1.32)
  const closing=approach||(this.enter&&!this.leaving)
  if(closing&&this.follow>0&&this.doorRate==null){
   this.doorRate=-1/(.88+.74*sm(.65,2.55,Math.abs(wrap(this.cy-this.psi))))
   this.panSpeed=this.doorRate
  }
  // A stop or a thumb taking over can reverse an unfinished return.
  // Keep the same side of the orbit and ease the lens to a halt first.
  const target=walk&&!approach ? .85 : (this.doorRate??-1.1)
  if(this.doorRate!=null)this.panSpeed+=(target-this.panSpeed)*(1-Math.exp(-13*dt))
  this.follow=cl(this.follow+dt*(this.panSpeed??target),0,1)
  if((!this.follow&&this.enter)||(this.follow===1&&!closing)){
   this.doorRate=this.panSpeed=this.doorArc=null
  }
  // The upper body pivots towards the door near the end of the run.
  // Leave the lens on its own arc rather than chasing that last turn.
  if(this.auto&&walk&&!approach&&this.quiet>.9){
   this.cy=wrap(this.cy+wrap(this.psi-this.yaw-this.cy)*Math.min(1,dt*1.6))
  }
  const w=this.world(this.pos.x,this.pos.z,{}),y=this.high(w.x,w.z);this.ey=this.ey===null||this.follow<.02?y:this.ey+(y-this.ey)*Math.min(1,dt*7);const h=this.figure.actor.centre.y,c=Math.cos(this.cy),s=Math.sin(this.cy),k=Math.cos(this.cp),H=V(w.x-s*.34,this.ey+h-.16,w.z+c*.34)
  const base=3.05+.35*this.run,d=walkLens(this,H,c,s,k,far,dt)
  const p=V(H.x-c*k*d,H.y+.10-Math.sin(this.cp)*d,H.z-s*k*d),u=this.follow*this.follow*(3-2*this.follow);if(d<1.5)p.y+=(1.5-d)*.30;p.y=Math.max(p.y,this.high(p.x,p.z)+.35);const q=V(H.x+c*k*3,H.y+.04+Math.sin(this.cp)*3,H.z+s*k*3)
  /* at the railing the lens goes up over his shoulder: the view, not the rail */{const o=this.land.over&&walk?this.land.over(w.x,w.z,c,s):0;this.rise=(this.rise||0)+(o-(this.rise||0))*Math.min(1,dt*1.5);p.y+=1.05*this.rise;q.y-=.35*this.rise}

  // Keep the toe of the trailing shoe in shot when coming to a stop.
  // Preserve the lookout and a player's deliberate tilt of the lens.
  q.y-=.465*sm(7.5,2.8,far)*sm(.44,.04,Math.abs(this.cp+.1))*(1-this.rise)
  // Keep the eyes and soles at the same screen heights when moving
  // farther back on the sightline in a busy street.
  if(this.boom){q.x+=s*this.boom*(d+3);q.z-=c*this.boom*(d+3)}
  if(d>base)p.y+=(d-base)*(H.y+.10-q.y+Math.sin(this.cp)*3)/(base+3)
  // Glance over a passer-by between the lens and the near shoulder.
  // A head is transient, so avoid the hard camera cut used for walls.
  const lift=walk?this.people.sightline(w,p,this.cp)*(1-this.rise):0
  const last=this.above||0
  this.above=last+(lift-last)*(1-Math.exp(-(lift>last?7.8:2.52)*dt))
  p.y+=this.above
  q.y-=this.above*3/Math.max(2.12,d)
  this.seeOverRoof(p,q,y,d,dt)
  // A passer-by may ask for more height than the arcade has. Pivot
  // back about the driver rather than putting the lens in the ceiling.
  const headroom=this.people.street?.headroom
  if(headroom&&walk&&u>0){
   const drop=p.y-headroom(p.x,y,p.z,p.y)
   p.y-=drop
   q.y+=drop*3/Math.max(2.12,d)
  }
  const swing=this.doorRate!=null&&u>0&&u<1
  if(swing)this.swingToDoor(p0,q0,p,q,w,u)
  cam.p=p0.lerp(p,u)
  cam.q=q0.lerp(q,u)
  cam.fov=f0+(followFov(base,d,this.run)-f0)*u
  if(u<1)this.clearDoor(cam,w,u)
  cam.roll=0
  cam.dof=[0,3]
  this.mail?.camera(cam)
 }
 dispose(back=false){this.sunShade?.dispose();this.mail?.dispose(back);this.people.dispose();super.dispose()}
}
