// 靠在自己的車旁邊，抬頭看天空。六個人各有各的靠法；每一個接觸的地方都是量過的，沒有東西穿過去
// Leaning on the wing of one's own car. Everything is worked out in the frame of the car (x ahead, y up, z to the right, the ground at 0), so it can be measured without a picture (tests/lean.mjs).
import * as T from '../lib/three.module.min.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')),UP=V(0,1,0)
/** x, z: where the hips are; turn: how far he faces ahead instead of straight away from the car; out: how far the feet stand in front of the hips; tip: how far the back leans over the bonnet; L, R: what each arm does; legs: which one is crossed over */
export const WAY={
 tsubame:{x:1.00,z:.925,turn:.12,out:.30,tip:.05,legs:'cross',L:'can',R:'hang',room:.055},
 shihu:{x:1.00,z:.985,turn:.10,out:.25,tip:.10,legs:'step',L:'bag',R:'pick'},
 kitsune:{x:1.00,z:.978,turn:.10,out:.30,tip:.05,legs:'cross',L:'waist',R:'cup'},
 mikado:{x:-.10,z:1.115,turn:.80,out:.05,away:[.02,.16],tip:.0,side:-.33,legs:'cross',L:'rest',R:'hang',room:.115,elbow:[-.24,.99,.72],wrist:[-.05,1.234,.455]},
 rusa:{x:.98,z:.995,turn:.08,out:.31,tip:.05,legs:'apart',L:'fold',R:'fold'},
 okami:{x:.93,z:1.075,turn:.72,out:.04,away:[.0,.13],tip:.02,side:-.20,legs:'step',L:'rest',R:'smoke',elbow:[.80,.95,.74],wrist:[1.04,.975,.585]}
}
/** the height of the bonnet of each car where a hand comes down on it (x≈.95, z from .55 to .70) */
export const BONNET={tsubame:.832,shihu:.898,kitsune:.828,mikado:.81,rusa:.918,okami:.915}
export const CAN={r:.0265,h:.118},CUP={r:.036,h:.095},BAG={r:.043,h:.12}
/** the lips, from the middle of the head: ahead, up */
export const LIPS={tsubame:[.109,-.088],shihu:[.101,-.077],kitsune:[.098,-.084],mikado:[.108,-.082],rusa:[.124,-.087],okami:[.091,-.087]}
/** turns a hand so that its fingers point along a and its palm looks towards p */
export function handTo(actor,side,a,p){const [root,tip]=actor.joints[side<0?10:16],al=tip.clone().sub(root).normalize(),ix=al.clone().cross(V(0,0,-1)).normalize(),pa=ix.clone().cross(al).multiplyScalar(side),A=a.clone().normalize(),P=p.clone().addScaledVector(A,-A.dot(p)).normalize(),I=A.clone().cross(P).multiplyScalar(side);
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(I,A,P).multiply(new T.Matrix4().makeBasis(ix,al,pa).transpose()))}
/** o: t seconds, look: [yaw, pitch] of the eyes in the frame of the car, up: 0..1 raises what he holds, floor(x,z), face: {blink,...} */
export function pose(f,id,o={}){
 const K=WAY[id],a=f.actor,j=a.joints,t=o.t||0,U=f.U,floor=o.floor||(()=>0),yaw=-PI/2+K.turn,Y=q(0,yaw,0),F=V(1,0,0).applyQuaternion(Y),S=V(0,0,1).applyQuaternion(Y),at=(x,y,z)=>V().addScaledVector(F,x).addScaledVector(S,z).setY(y)
 const br=Math.sin(t*1.45),slow=Math.sin(t*.31+1),sway=.006*Math.sin(t*.53)
 // the legs are straight and lean: how much lower that brings the hips
 const hip=j[0][0].y,leg=j[5][0].y-j[7][0].y,drop=leg-Math.sqrt(Math.max(.2,leg*leg-K.out*K.out-(K.away?K.away[1]**2:0)))
 const c=V(K.x,floor(K.x,K.z)+hip-drop-.006+(K.low||0),K.z),tip=K.tip,lat=K.side||0
 const hips=q(lat*.6+(K.legs==='cross'?.035:.02)+sway,yaw,tip*.9+.03),chest=q(lat+sway*.5,yaw+(K.twist||0)+.012*slow,tip+.012*br*.5)
 // the head follows the eyes, the neck comes along a little later
 const L=o.look||[-PI/2,.2],hy=yaw+cl(Math.atan2(Math.sin(L[0]-yaw),Math.cos(L[0]-yaw)),-1.05,1.05),hp=cl(L[1],-.3,.62),head=q(-lat*.4+.015*slow,hy,hp)
 f.spine(c.clone().sub(j[0][0]),hips,chest,head)
 let bag=null;const FEET={cross:[[-.03,-.075,-.10,0],[.215,-.012,.10,0]],step:[[.10,-.095,-.10,0],[-.13,.085,.16,0]],apart:[[.02,-.125,-.16,0],[-.01,.125,.16,0]]}[K.legs],out=[]
 for(const s of[-1,1]){const n=s<0?5:11,[x,z,toe]=FEET[+(s>0)],p=V(K.x+(K.away?K.away[0]:0),0,K.z+(K.away?K.away[1]:0)).add(at(K.out+x,0,z)),y=floor(p.x,p.z);p.y=y+j[n+2][0].y;{/* no further out than the leg is long: a shoe stands on the ground, it does not hang above it */const h=j[n][0].clone().applyMatrix4(f.m[0]),w=(a.lengths[n]+a.lengths[n+1])*.9975,dy=h.y-p.y,m=Math.sqrt(Math.max(.0004,w*w-dy*dy)),dx=p.x-h.x,dz=p.z-h.z,l=Math.hypot(dx,dz);if(l>m){p.x=h.x+dx*m/l;p.z=h.z+dz*m/l}}const front=K.legs==='cross'&&s>0;f.limb(n,p,V().addScaledVector(F,1).addScaledVector(S,front?.10:s*.16),q(0,yaw-toe,0));out.push({s,p:p.clone(),y,yaw:yaw-toe})}
 const hold={},[mx,my]=LIPS[id],mouth=V(mx,my,0).applyMatrix4(f.head.matrix),Fh=V(1,0,0).transformDirection(f.head.matrix),Uh=V(0,1,0).transformDirection(f.head.matrix),dir=(a,b,k)=>a.clone().normalize().lerp(b.clone().normalize(),k).normalize()
 for(const s of[-1,1]){const n=s<0?8:14,mode=K[s<0?'L':'R'],sh=j[n][0].clone().applyMatrix4(f.m[2]),up=a.lengths[n],fo=a.lengths[n+1],size=j[n+2][1].distanceTo(j[n+2][0])/.096,B=q(0,chest?yaw:0,0),bend=v=>U.handBend.value.setComponent(+(s>0),v),lift=o.up||0,k=K[s<0?'L':'R']==='bag'?0:sm(0,1,lift)
  /* a hand round something: c its middle, ax its axis (upwards), al where the fingers point */const round=(c,ax,al,R)=>{const A=ax.clone().normalize(),l=al.clone().addScaledVector(A,-A.dot(al)).normalize(),P=A.clone().cross(l).multiplyScalar(s);r=handTo(a,s,l,P);w=c.clone().addScaledVector(l,-.078*size).addScaledVector(P,-.015-R)}
  /* the near edge of a can or a cup on the lower lip */const sip=(o,fi)=>{const A=Uh.clone().multiplyScalar(Math.cos(fi)).addScaledVector(Fh,-Math.sin(fi)),N=Uh.clone().multiplyScalar(Math.sin(fi)).addScaledVector(Fh,Math.cos(fi));return[mouth.clone().addScaledVector(A,-o.h/2).addScaledVector(N,o.r+.002),A]}
  let w,p,r,lim=.62
  if(mode==='hang'){const h=j[n+2][0].clone().sub(j[n][0]);h.z+=s*(K.room||.03);h.x+=.03;h.setLength(Math.sqrt(up*up+fo*fo+2*up*fo*Math.cos(.36)));w=h.applyQuaternion(B).add(sh);p=V(-.84,-.4,s*.35).applyQuaternion(B);r=q(0,yaw,.10);bend(.22+.03*slow)}
  else if(mode==='palm'){const [x,z]=K.palm,al=V(-.42,-.30,-.86).normalize();w=V(x,K.y+.034,z).addScaledVector(al,-.062*size);r=handTo(a,s,al,V(0,-1,0));p=V(-.95,.05,s*.30).applyQuaternion(B);bend(.08);lim=.80}
  else if(mode==='can'){const [C,A]=sip(CAN,.80);round(sh.clone().add(at(.325,-.225,-s*.06)).lerp(C,k),dir(V(0,1,0).addScaledVector(F,.06),A,k),dir(at(.80,.12,-s*.42),at(.42,.10,-s*.80),k),CAN.r);p=V(-.28,-.86,s*mix(.52,.75,k)).applyQuaternion(B);bend(.66)}
  else if(mode==='cup'){const [C,A]=sip(CUP,.62);round(sh.clone().add(at(.275,-.095,-s*.15)).lerp(C,k),dir(V(0,1,0).addScaledVector(F,.10),A,k),dir(at(.62,.25,-s*.55),at(.42,.10,-s*.80),k),CUP.r);p=V(.06,-.92,s*mix(.36,.62,k)).applyQuaternion(B);bend(.52)}
  else if(mode==='bag'){bag=sh.clone().add(at(.305,-.155,-s*.085));round(bag,V(0,1,0).addScaledVector(F,.08),at(.72,.20,-s*.50),BAG.r);p=V(-.06,-.90,s*.46).applyQuaternion(B);bend(.42)}
  else if(mode==='pick'){/* two fingers in the bag, then up to the mouth */const al=dir(at(.28,-.46,-s*.84),at(-.62,.56,-s*.56),k),tip_=bag.clone().add(V(0,BAG.h/2+.020,0)).lerp(mouth.clone().addScaledVector(Fh,.034).addScaledVector(Uh,.002),k).addScaledVector(F,.10*Math.sin(PI*k));w=tip_.addScaledVector(al,-.168*size);r=handTo(a,s,al,dir(at(-.35,-.60,-s*.30),Fh.clone().negate(),k));p=V(.06,mix(-.30,-.80,k),s*mix(.95,.62,k)).applyQuaternion(B);bend(mix(.42,.50,k))}
  else if(mode==='waist'){w=V().copy(sh).add(at(.235,-.330,-s*.155));r=handTo(a,s,at(.16,.10,-s*.97),at(-.70,.66,0));p=V(.02,-.74,s*.86).applyQuaternion(B);bend(.6)}
  else if(mode==='fold'){const front=s>0;w=V().copy(sh).add(at(front?.300:.198,front?-.205:-.285,-s*(front?.255:.190)));r=handTo(a,s,at(front?-.34:.02,front?.12:.02,-s*.94),front?at(-.94,0,0):at(-.9,0,0));p=V(.16,-.52,s*.86).applyQuaternion(B);bend(front?.40:.3)}
  else if(mode==='smoke'){/* between two fingers, the filter on the side of the palm */const al=dir(at(.9,-.30,-s*.12),at(-.06,.82,-s*.55),k),c0=sh.clone().add(at(.20,-.33,s*.115)).addScaledVector(at(.9,-.30,-s*.12).normalize(),.125*size);w=c0.lerp(mouth.clone().addScaledVector(Fh,.052),k).addScaledVector(F,.07*Math.sin(PI*k)).addScaledVector(al,-.125*size);r=handTo(a,s,al,dir(at(0,-.25,-s),Fh.clone().negate(),k));p=V(-.42,-.75,s*mix(.62,.70,k)).applyQuaternion(B);bend(mix(.45,.30,k))}
  else if(mode==='rest'){/* the forearm lies on the car */w=V(...K.wrist);p=V(...K.elbow).sub(sh);r=handTo(a,s,V(...K.wrist).sub(V(...K.elbow)).setY(K.flat||0),V(0,-1,0));bend(.20)}
  f.limb(n,w,p,r,lim);
  // what the hand holds is where the palm is
  if(mode==='can'||mode==='cup'||mode==='bag'||mode==='smoke'){const M=f.m[n+2],[root,tip]=j[n+2],al=tip.clone().sub(root).normalize(),ix=al.clone().cross(V(0,0,-1)).normalize(),pa=ix.clone().cross(al).multiplyScalar(s),R=mode==='can'?CAN.r:mode==='bag'?BAG.r:CUP.r;hold[mode]={at:root.clone().addScaledVector(al,mode==='smoke'?.125*size:.078*size).addScaledVector(pa,mode==='smoke'?.010:.015+R).applyMatrix4(M),axis:(mode==='smoke'?pa.clone().negate():ix.clone()).transformDirection(M),along:al.clone().transformDirection(M),palm:pa.clone().transformDirection(M)}}
 }
 f.skirt()
 return{feet:out,hold,c}
}
