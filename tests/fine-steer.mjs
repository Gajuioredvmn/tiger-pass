// 手指動一分，方向盤和兩隻手就動一分：從正中間一點一點推到底，每一格方向盤都要跟著轉，三十度以內兩隻手都黏著盤走；畫面上的方向盤是圓的，整圈看得到
import {PerspectiveCamera,Vector3,Matrix4} from '../lib/three.module.min.js'
import {ask,reach,rack,steeringAngle,frontAngle,parkingGrip,RATIO} from '../js/steering.js'
import {Cams,cabinLens,EYE} from '../js/cam.js'
import {bend,seen} from '../js/eyelens.js'
import {streetView,packed} from './foot-scene.js'
import {Cabin} from '../js/cabin.js'
import {locateCabin} from '../js/view.js'
const ok=(c,m)=>{if(!c)throw Error(m)},deg=180/Math.PI,out=[]
for(const kmh of[15,30,50,80,120,180]){const V=kmh/3.6
 const settle=u=>{const c={spd:V,fwd:V,aS:16,sp:{wb:2.52,lock:40},asst:{lim:1,arc:1},beta:0,kd:0,r:0,streetDrive:kmh<70},st=Math.pow(u,1.12);c.steerA=ask(st)*reach(c);for(let i=0;i<360;i++)rack(c,1/240,st,true);return c}
 const full=steeringAngle(settle(1))*deg;let last=0,least=9
 for(let k=1;k<=100;k++){const c=settle(k/100),a=steeringAngle(c)*deg,d=a-last;last=a
  least=Math.min(least,d/full*100);ok(d>full*.0028,`${kmh} km/h: the rim hardly moves at ${k}% of the thumb: ${d.toFixed(2)} of ${full.toFixed(0)} degrees`)
  if(a<100)ok(Math.abs(a/(frontAngle(c)*deg)-RATIO)<1.2,`${kmh} km/h: the rim turns ${(a/(frontAngle(c)*deg)).toFixed(1)} times as far as the wheels`)}
 // and at once: a tenth of the way is there before one could count to a tenth of a second
 const c=settle(0),st=Math.pow(.1,1.12);c.steerA=ask(st)*reach(c);let t=0;const goal=steeringAngle(settle(.1))*.9;while(steeringAngle(c)<goal&&t<1){rack(c,1/240,st,true);t+=1/240}ok(t<.1,`${kmh} km/h: ${(t*1000).toFixed(0)} ms late`)
 out.push(`${kmh} km/h ${full.toFixed(0)}°, a tenth ${(steeringAngle(settle(.1))*deg).toFixed(1)}°`)}
// both palms on their own piece of leather
for(const driving of[true,false])for(const way of[-1,1])for(let d=.5;d<=29;d+=.5)for(const side of[-1,1]){const g=parkingGrip(way*d/deg,side,driving);ok(Math.abs(g.offset+way*d/deg)*deg<1.1,`at ${d} degrees the ${side<0?'left':'right'} hand has slipped ${((g.offset+way*d/deg)*deg).toFixed(1)}`)}
// the rim is round, and all of it is in the picture
const base=await packed('data/cabin.png')
for(const id of Object.keys(EYE)){const {cv,sh}=await streetView(id),cab=new Cabin(sh,base,{}),pk=await packed('data/cab/'+id+'.png');cab.dress({pk,h:pk.h,id,face:{}})
 const m=locateCabin(new Matrix4(),cv,base.h,new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)),H=cab.h,w=m.clone().multiply(new Matrix4().makeTranslation(H.WC[0],H.WC[1]+.044,H.WC[2])).multiply(cab.WR),R=H.RR||cab.U.radius.value
 const view=new Cams({at:()=>0,th_:()=>0});view.mode='cockpit'
 for(const kmh of[0,40,90,160]){const car={sp:{id},spd:kmh/3.6,w:Array.from({length:4},()=>({sf:{rough:0}})),s:0,d:0,x:0,y:0,z:0,psi:0,pit:0,rol:0,vx:0,vz:0,brk:0,ax:0,ay:0,rw:0,r:0,beta:0,steerA:0}
  view.reset();view.drive(car,cv,1/60);const a=2.106,l=bend({},cabinLens(view.fov,a)),eye=new PerspectiveCamera(l.fov,a,.02,100);eye.position.copy(view.p);eye.lookAt(view.q.x,view.q.y,view.q.z);eye.updateMatrixWorld()
  let x0=9,x1=-9,y0=9,y1=-9;for(let i=0;i<90;i++){const t=i*Math.PI/45,q=new Vector3(R*Math.cos(t),R*Math.sin(t),0).applyMatrix4(w).project(eye),s=seen(l,q.x,q.y);x0=Math.min(x0,s.x*a);x1=Math.max(x1,s.x*a);y0=Math.min(y0,s.y);y1=Math.max(y1,s.y)}
  const k=(y1-y0)/(x1-x0);ok(k>.96&&k<1.08,`${id} at ${kmh} km/h: the steering wheel is an oval, ${k.toFixed(2)} as high as wide`);ok(y0>-1,`${id} at ${kmh} km/h: its lower edge is out of the picture`);if(!kmh)out.push(id+' '+k.toFixed(2))}}
console.log(out.join(' · '))
