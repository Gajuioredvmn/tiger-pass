// 靠在自己的車旁邊，抬頭看天空。六個人各有各的靠法；每一個接觸的地方都是量過的，沒有東西穿過去
// Leaning on the wing of one's own car. Everything is worked out in the frame of the car (x ahead, y up, z to the right, the ground at 0), so it can be measured without a picture (tests/lean.mjs).
import * as T from '../lib/three.module.min.js'
import {sign} from './hand-signs.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')),UP=V(0,1,0)
/** x, z: where the hips are; turn: how far he faces ahead instead of straight away from the car; out: how far the feet stand in front of the hips; tip: how far the back leans over the bonnet; L, R: what each arm does; legs: which one is crossed over */
export const WAY={
 /* 江明彥：累了一夜的送報少年，管他的，一屁股坐上引擎蓋，駝著背，一手往後撐 */tsubame:{x:1.02,z:.655,turn:.10,out:0,tip:.13,sit:'wing',legs:'hang',L:'can',R:'edge',edge:[.775,.912,.734],seat:.820},
 /* 許雅芬：坐不住。屁股只沾一點點車邊，邊吃邊抖腳，看到大朵的就指給你看 */shihu:{x:1.00,z:1.014,turn:.16,out:.25,tip:.10,legs:'step',L:'bag',R:'pick',lively:1},
 /* 沈映雪：剛下大夜班，站都不想站，背靠著車門滑坐到地上，膝蓋屈起來捧一杯熱的 */kitsune:{x:.18,z:1.040,turn:.06,out:0,tip:-.16,sit:'ground',legs:'drawn',L:'knee',R:'cup'},
 /* 陸承遠：主持人的樣子，手肘搭在車頂，腳踝交叉，另一隻手一直在講話 */mikado:{x:-.10,z:1.115,turn:.80,out:.05,away:[.02,.16],tip:.0,side:-.33,legs:'cross',L:'rest',R:'talk',room:.115,elbow:[-.24,.99,.72],wrist:[-.05,1.234,.455]},
 /* 高振宇：雙手抱胸，兩腳站開，像在站崗，一動也不動 */rusa:{x:.98,z:.995,turn:.08,out:.31,tip:.05,legs:'apart',L:'fold',R:'fold'},
 /* 陳茂源：不急，繞到靠山那一邊，兩隻手臂趴在車頂上，隔著車看，偶爾吸一口菸 */okami:{x:-.42,z:-1.06,turn:.0,out:-.20,tip:-.34,legs:'step',L:'rest',R:'smoke',elbow:[-.15,1.412,-.65],wrist:[-.34,1.388,-.47],butt:[-.54,1.51,-.45]}
}
/** the height of the bonnet of each car where a hand comes down on it (x≈.95, z from .55 to .70) */
export const BONNET={tsubame:.832,shihu:.898,kitsune:.828,mikado:.81,rusa:.918,okami:.915}
export const CAN={r:.0265,h:.118},CUP={r:.036,h:.095},BAG={r:.043,h:.12},PHONE={w:.0765,h:.158,d:.0085}
/** the lips, from the middle of the head: ahead, up */
export const LIPS={tsubame:[.109,-.088],shihu:[.101,-.077],kitsune:[.098,-.084],mikado:[.108,-.082],rusa:[.124,-.087],okami:[.091,-.087]}
/** turns a hand so that its fingers point along a and its palm looks towards p */
export function handTo(actor,side,a,p){const [root,tip]=actor.joints[side<0?10:16],al=tip.clone().sub(root).normalize(),ix=al.clone().cross(V(0,0,-1)).normalize(),pa=ix.clone().cross(al).multiplyScalar(side),A=a.clone().normalize(),P=p.clone().addScaledVector(A,-A.dot(p)).normalize(),I=A.clone().cross(P).multiplyScalar(side);
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(I,A,P).multiply(new T.Matrix4().makeBasis(ix,al,pa).transpose()))}
/** o: t seconds, look: [yaw, pitch] of the eyes in the frame of the car, up: 0..1 raises what he holds, floor(x,z), way: how he stands instead (posing.js), at: a direction in the frame of the car to point in, k: how far a sign has got */
export function pose(f,id,o={}){
 const K=o.way||WAY[id],a=f.actor,j=a.joints,t=o.t||0,U=f.U,floor=o.floor||(()=>0),yaw=-PI/2+K.turn,Y=q(0,yaw,0),F=V(1,0,0).applyQuaternion(Y),S=V(0,0,1).applyQuaternion(Y),at=(x,y,z)=>V().addScaledVector(F,x).addScaledVector(S,z).setY(y)
 const br=Math.sin(t*1.45),slow=Math.sin(t*.31+1),sway=.006*Math.sin(t*.53)
 // the legs are straight and lean: how much lower that brings the hips
 const hip=j[0][0].y,leg=j[5][0].y-j[7][0].y,drop=leg-Math.sqrt(Math.max(.2,leg*leg-K.out*K.out-(K.away?K.away[1]**2:0)))
 const c=V(K.x,K.sit==='wing'?K.seat+.092:floor(K.x,K.z)+(K.sit==='ground'?.112:K.sit==='squat'?.335:hip-drop-.006+(K.low||0)),K.z),tip=K.tip,lat=K.side||0
 const hips=q(lat*.6+(K.legs==='cross'?.035:.02)+sway,yaw,tip*.9+.03),chest=q(lat+sway*.5,yaw+(K.twist||0)+.012*slow,tip+.012*br*.5)
 // the head follows the eyes, the neck comes along a little later
 const L=o.look||[-PI/2,.2],hy=yaw+cl(Math.atan2(Math.sin(L[0]-yaw),Math.cos(L[0]-yaw)),-1.05,1.05),hp=cl(L[1],-.3,.62),head=q(-lat*.4+.015*slow,hy,hp)
 f.spine(c.clone().sub(j[0][0]),hips,chest,head)
 let bag=null;const FEET={hang:[[.42,-.105,-.12,0],[.375,.085,.14,0]],drawn:[[.43,-.105,-.10,0],[.50,.115,.14,0]],squat:[[.19,-.15,-.30,0],[.12,.15,.34,0]],stand:[[-.015,-.095,-.12,0],[.02,.10,.15,0]],wide:[[.0,-.185,-.22,0],[.0,.185,.22,0]],cross:[[-.03,-.075,-.10,0],[.215,-.012,.10,0]],step:[[.10,-.095,-.10,0],[-.13,.085,.16,0]],apart:[[.02,-.125,-.16,0],[-.01,.125,.16,0]]}[K.legs],out=[]
 for(const s of[-1,1]){const n=s<0?5:11,[x,z,toe]=FEET[+(s>0)],p=V(K.x+(K.away?K.away[0]:0),0,K.z+(K.away?K.away[1]:0)).add(at(K.out+x,0,z)),y=floor(p.x,p.z);p.y=y+j[n+2][0].y;
  if(K.sit==='wing'){/* the legs hang down in front of the wing; one of them swings a little */p.y=c.y-.025-a.lengths[n+1]*.985;p.addScaledVector(F,s>0?.035*Math.sin(t*1.9):0);f.limb(n,p,V(0,.8,0).add(at(.9,0,s*.12)),q(0,yaw-toe,-.34),0,true);continue}
  if(K.sit){f.limb(n,p,V(0,1,0).add(at(.75,0,s*(K.sit==='squat'?.55:.12))),q(0,yaw-toe,0),0,true);out.push({s,p:p.clone(),y,yaw:yaw-toe});continue}
  {/* no further out than the leg is long: a shoe stands on the ground, it does not hang above it */const h=j[n][0].clone().applyMatrix4(f.m[0]),w=(a.lengths[n]+a.lengths[n+1])*.9975,dy=h.y-p.y,m=Math.sqrt(Math.max(.0004,w*w-dy*dy)),dx=p.x-h.x,dz=p.z-h.z,l=Math.hypot(dx,dz);if(l>m){p.x=h.x+dx*m/l;p.z=h.z+dz*m/l}}const front=K.legs==='cross'&&s>0;f.limb(n,p,V().addScaledVector(F,1).addScaledVector(S,front?.10:s*.16),q(0,yaw-toe,0),0,true);out.push({s,p:p.clone(),y,yaw:yaw-toe})}
 const hold={},[mx,my]=LIPS[id],mouth=V(mx,my,0).applyMatrix4(f.head.matrix),Fh=V(1,0,0).transformDirection(f.head.matrix),Uh=V(0,1,0).transformDirection(f.head.matrix),dir=(a,b,k)=>a.clone().normalize().lerp(b.clone().normalize(),k).normalize()
 for(const s of[-1,1]){const n=s<0?8:14,mode=K[s<0?'L':'R'],sh=j[n][0].clone().applyMatrix4(f.m[2]),up=a.lengths[n],fo=a.lengths[n+1],size=j[n+2][1].distanceTo(j[n+2][0])/.096,B=q(0,chest?yaw:0,0),bend=v=>U.handBend.value.setComponent(+(s>0),v),lift=o.up||0,k=K[s<0?'L':'R']==='bag'?0:sm(0,1,lift)
  /* a hand round something: c its middle, ax its axis (upwards), al where the fingers point */const round=(c,ax,al,R)=>{const A=ax.clone().normalize(),l=al.clone().addScaledVector(A,-A.dot(al)).normalize(),P=A.clone().cross(l).multiplyScalar(s);r=handTo(a,s,l,P);w=c.clone().addScaledVector(l,-.078*size).addScaledVector(P,-.015-R)}
  /* the near edge of a can or a cup on the lower lip */const sip=(o,fi)=>{const A=Uh.clone().multiplyScalar(Math.cos(fi)).addScaledVector(Fh,-Math.sin(fi)),N=Uh.clone().multiplyScalar(Math.sin(fi)).addScaledVector(Fh,Math.cos(fi));return[mouth.clone().addScaledVector(A,-o.h/2).addScaledVector(N,o.r+.002),A]}
  let w,p,r,lim=.62,sg=null;const hipAt=(x,y,z)=>V(x,y,z).add(j[0][0]).applyMatrix4(f.m[0]),knee=()=>j[s<0?6:12][0].clone().applyMatrix4(f.m[s<0?6:12])
  if(mode==='hang'){const h=j[n+2][0].clone().sub(j[n][0]);h.z+=s*(K.room||.03);h.x+=.03;h.setLength(Math.sqrt(up*up+fo*fo+2*up*fo*Math.cos(.36)));w=h.applyQuaternion(B).add(sh);p=V(-.84,-.4,s*.35).applyQuaternion(B);r=q(0,yaw,.10);bend(.22+.03*slow)}
  else if(mode==='palm'){const [x,z]=K.palm,al=V(-.42,-.30,-.86).normalize();w=V(x,K.y+.034,z).addScaledVector(al,-.062*size);r=handTo(a,s,al,V(0,-1,0));p=V(-.95,.05,s*.30).applyQuaternion(B);bend(.08);lim=.80}
  else if(mode==='edge'){/* the heel of the hand on the edge of the wing, the fingers over it */w=V(...K.edge);r=handTo(a,s,at(.76,-.64,0),at(-.64,-.76,0));p=V(-.80,.02,s*.55).applyQuaternion(B);bend(.30);lim=.95}
  else if(mode==='take'){/* what he has put down: he reaches for it from the side he stands on */const g=K.grab,l=g.at.clone().sub(sh).setY(0).normalize(),ax=g.n.clone().addScaledVector(l,g.low??.55);round(g.at.clone().addScaledVector(g.n,g.up??.026),ax,l.clone().setY(-(g.low??.55)),g.R);p=V(-.30,-.10,s*.95).applyQuaternion(B);bend(.42);lim=1.0}
  else if(mode==='can'){const [C,A]=sip(CAN,.80);round(sh.clone().add(at(.325,-.225,-s*.06)).lerp(C,k),dir(V(0,1,0).addScaledVector(F,.06),A,k),dir(at(.80,.12,-s*.42),at(.42,.10,-s*.80),k),CAN.r);p=V(-.28,-.86,s*mix(.52,.75,k)).applyQuaternion(B);bend(.66)}
  else if(mode==='cup'){const [C,A]=sip(CUP,.62);round(sh.clone().add(at(.275,-.095,-s*.15)).lerp(C,k),dir(V(0,1,0).addScaledVector(F,.10),A,k),dir(at(.62,.25,-s*.55),at(.42,.10,-s*.80),k),CUP.r);p=V(.06,-.92,s*mix(.36,.62,k)).applyQuaternion(B);bend(.52)}
  else if(mode==='bag'){bag=sh.clone().add(at(.305,-.155,-s*.085));round(bag,V(0,1,0).addScaledVector(F,.08),at(.72,.20,-s*.50),BAG.r);p=V(-.06,-.90,s*.46).applyQuaternion(B);bend(.42)}
  else if(mode==='pick'){/* two fingers in the bag, then up to the mouth */const al=dir(at(.28,-.46,-s*.84),at(-.62,.56,-s*.56),k),tip_=bag.clone().add(V(0,BAG.h/2+.020,0)).lerp(mouth.clone().addScaledVector(Fh,.034).addScaledVector(Uh,.002),k).addScaledVector(F,.10*Math.sin(PI*k));w=tip_.addScaledVector(al,-.168*size);r=handTo(a,s,al,dir(at(-.35,-.60,-s*.30),Fh.clone().negate(),k));p=V(.06,mix(-.30,-.80,k),s*mix(.95,.62,k)).applyQuaternion(B);bend(mix(.42,.50,k))}
  else if(mode==='waist'){w=V().copy(sh).add(at(.235,-.330,-s*.155));r=handTo(a,s,at(.16,.10,-s*.97),at(-.70,.66,0));p=V(.02,-.74,s*.86).applyQuaternion(B);bend(.6)}
  else if(mode==='fold'){const front=s>0;w=V().copy(sh).add(at(front?.300:.198,front?-.205:-.285,-s*(front?.255:.190)));r=handTo(a,s,at(front?-.34:.02,front?.12:.02,-s*.94),front?at(-.94,0,0):at(-.9,0,0));p=V(.16,-.52,s*.86).applyQuaternion(B);bend(front?.40:.3)}
  else if(mode==='smoke'){/* between two fingers, the filter on the side of the palm */const down=K.butt?at(.80,.20,-s*.50):at(.9,-.30,-s*.12),al=dir(down,K.butt?at(-.12,.42,-s*.90):at(-.06,.82,-s*.55),k),c0=K.butt?V(...K.butt).addScaledVector(down.clone().normalize(),.125*size):sh.clone().add(at(.20,-.33,s*.115)).addScaledVector(down.clone().normalize(),.125*size);w=c0.lerp(mouth.clone().addScaledVector(Fh,.052),k).addScaledVector(F,.07*Math.sin(PI*k)).addScaledVector(al,-.125*size);r=handTo(a,s,al,dir(at(0,-.25,-s),Fh.clone().negate(),k));p=K.butt?V(K.butt[0]-.17,K.butt[1]-.10,K.butt[2]-.22).sub(sh).lerp(V(-.62,.10,s*.95).applyQuaternion(B),k):V(-.42,-.75,s*mix(.62,.70,k)).applyQuaternion(B);bend(mix(.45,.30,k))}
  else if(mode==='talk'){/* he explains it to everybody */const g=.5+.5*Math.sin(t*1.7)*Math.sin(t*.53+1),e=Math.sin(t*2.6);w=V().copy(sh).add(at(.235+.03*g,-.225+.075*g,s*(.055+.075*g)));r=handTo(a,s,at(.80,.30+.25*g,s*(.18+.2*g)+.04*e),at(-.25,.95,-s*.35));p=V(-.30,-.90,s*.40).applyQuaternion(B);bend(.12);sg='flat'}
  else if(mode==='knee'){const N=knee();w=N.addScaledVector(F,K.sit==='squat'?.045:.015).add(at(0,K.sit==='squat'?.055:.062,-s*.012));r=handTo(a,s,at(.62,-.74,-s*(K.sit==='squat'?.42:.16)),at(-.74,-.62,0));p=V(-.10,-.55,s*.80).applyQuaternion(B);bend(.34+.03*slow);lim=1.0}
  else if(mode==='pocket'){w=hipAt(-.026,.058,s*.140);r=handTo(a,s,at(.10,-.99,-s*.02),at(-.30,0,-s));p=V(-.80,-.10,s*.62).applyQuaternion(B);bend(.30);sg='in';lim=.75}
  else if(mode==='akimbo'){w=hipAt(.012,.155,s*.206);r=handTo(a,s,at(.66,-.60,-s*.42),at(-.30,-.28,-s*.90));p=V(-.22,-.10,s).applyQuaternion(B);bend(.26);lim=1.05}
  else if(mode==='ya'){/* beside the cheek */const E=V(.135,-.060,s*.232).applyMatrix4(f.head.matrix),al=at(.06,1,s*.20).normalize();w=E.addScaledVector(al,-.105*size);r=handTo(a,s,al,at(1,0,-s*.05));p=V(-.10,-.90,s*.55).applyQuaternion(B);bend(.2);sg='ya';lim=.75}
  else if(mode==='point'){const d=(o.at?o.at.clone():at(.8,.5,0)).normalize();w=sh.clone().addScaledVector(d,(up+fo)*.985);r=handTo(a,s,d,V(0,-1,0).addScaledVector(S,-s*.25));p=V(-.3,-.75,s*.5).applyQuaternion(B);bend(.1);sg='point';lim=.35}
  else if(mode==='cheer'){const e=.03*Math.sin(t*5.2+s);w=sh.clone().add(at(.035+e,.455+.02*Math.sin(t*5.2),s*.165));r=handTo(a,s,at(.03,1,s*.22),at(1,0,0));p=V(-.12,.10,s).applyQuaternion(B);bend(.0);sg='spread';lim=.5}
  else if(mode==='phone'||mode==='selfie'){/* the screen looks back at him; the fingers hold it from behind and below */const one=mode==='selfie',L_=one?sh.clone().add(at(.430,.165,s*.075)):V(0,0,0).applyMatrix4(f.head.matrix).add(at(.375,.035,0)),M_=L_;hold.lens=M_.clone();const n_=one?V().subVectors(V(.05,-.02,0).applyMatrix4(f.head.matrix),M_).normalize():at(-1,-.02,0).normalize();hold.face=n_;const al=(one?at(-.05,.86,-s*.50):at(.0,.74,-s*.67)).addScaledVector(n_,0);al.addScaledVector(n_,-al.dot(n_)).normalize();w=M_.clone().addScaledVector(one?V(0,-1,0).addScaledVector(S,s*.35):S.clone().multiplyScalar(s),one?.052:.090).addScaledVector(al,one?-.076*size:-.116*size).addScaledVector(n_,-.022);r=handTo(a,s,al,n_);p=V(one?-.2:.1,-.88,s*(one?.35:.45)).applyQuaternion(B);bend(one?.42:.5);sg='grip';lim=.9}
  else if(mode==='rail'){/* both forearms lie across the handrail, the hands hang down on the far side of it and touch neither it nor each other */const h=K.rail+(K.thick?K.thick[+(s>0)]:.04),x=c.clone().add(at(K.reach+.062,0,s*(s>0?.090:.104)*Math.max(1,size*1.06))).setY(h-.004),e=c.clone().add(at(K.reach-.105,0,s*.215)).setY(h+.006);w=x;r=handTo(a,s,at(.70,-.58+.03*slow,-s*(s>0?.27:.19)),at(-.30,-.86,-s*.12));p=e.sub(sh);bend(.34);lim=.9}
  else if(mode==='rest'){/* the forearm lies on the car */w=V(...K.wrist);p=V(...K.elbow).sub(sh);r=handTo(a,s,V(...K.wrist).sub(V(...K.elbow)).setY(K.flat||0),V(0,-1,0));bend(.20)}
  sign(U,s,sg,o.k??1,U.handBend.value.getComponent(+(s>0)));f.limb(n,w,p,r,lim,true);
 }
 Object.assign(hold,held(f,K));if(hold.lens){/* the telephone goes with the hand that holds it */const Y=(K.L==='selfie'?UP.clone():S.clone()),Z=hold.face.clone(),X=Y.clone().cross(Z).normalize();Y.copy(Z).cross(X);hold.phone=f.m[10].clone().invert().multiply(new T.Matrix4().makeBasis(X,Y,Z).setPosition(hold.lens))}
 f.skirt()
 return{feet:out,hold,c}
}

/** where the things are that he holds: always where the palm is */
export function held(f,K){const j=f.actor.joints,hold={};for(const s of[-1,1]){const n=s<0?8:14,mode=K[s<0?'L':'R'];if(mode!=='can'&&mode!=='cup'&&mode!=='bag'&&mode!=='smoke')continue
  const size=j[n+2][1].distanceTo(j[n+2][0])/.096,M=f.m[n+2],[root,tip]=j[n+2],al=tip.clone().sub(root).normalize(),ix=al.clone().cross(V(0,0,-1)).normalize(),pa=ix.clone().cross(al).multiplyScalar(s),R=mode==='can'?CAN.r:mode==='bag'?BAG.r:CUP.r
  hold[mode]={at:root.clone().addScaledVector(al,mode==='smoke'?.125*size:.078*size).addScaledVector(pa,mode==='smoke'?.010:.015+R).applyMatrix4(M),axis:(mode==='smoke'?pa.clone().negate():ix.clone()).transformDirection(M),along:al.clone().transformDirection(M),palm:pa.clone().transformDirection(M)}}return hold}
