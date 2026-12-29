// 在觀景台上自己擺姿勢。每一種怎麼站、兩隻手做什麼（lean.js 負責算），以及從一個姿勢換到另一個姿勢的中間那半秒
// Free poses at the lookout: what they are, what each of the six makes of them, and how a body gets from one into the next without a jump.
import * as T from '../lib/three.module.min.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),turnY=a=>Q().setFromAxisAngle(V(0,1,0),a)
/** n: what the button says; lens: he looks into it, otherwise at the sky; d: how far away the lens stands; up: how far it looks up; az: from which side (0 from behind or from the front) */
export const POSES=[
 {id:'ya',n:'比 YA',lens:1,d:2.15,up:.13,az:.16},
 {id:'selfie',n:'自拍',lens:1,d:2.05,up:.12,az:-.30},
 {id:'cheer',n:'歡呼',d:3.3,up:.17,az:.22},
 {id:'point',n:'指天空',d:2.8,up:.17,az:.42},
 {id:'phone',n:'拍煙火',d:2.3,up:.12,az:.62},
 {id:'pocket',n:'插口袋',d:2.9,up:.15,az:.40},
 {id:'hip',n:'叉腰',d:2.9,up:.15,az:.30},
 {id:'fold',n:'抱胸',lens:1,d:2.25,up:.13,az:-.20},
 {id:'squat',n:'蹲著',lens:1,d:2.2,up:.10,az:.30},
 {id:'rail',n:'靠欄杆',d:2.7,up:.10,az:.66}
]
/** what the other hand does, and who puts only one arm in the air */
/* how high the middle of each forearm lies above the handrail: a winter jacket is thicker than a bare arm (tests/newyear.mjs measures it). REACH: how far he stands from it */export const REACH=who=>who==='rusa'?.52:.43
const THICK={tsubame:[.0564,.0619],shihu:[.0343,.037],kitsune:[.0474,.0488],mikado:[.0559,.062],rusa:[.0395,.0389],okami:[.0441,.0521]}
const OTHER={tsubame:'pocket',shihu:'akimbo',kitsune:'pocket',mikado:'akimbo',rusa:'hang',okami:'hang'},LOUD={shihu:1,mikado:1,okami:1}
/** the way he stands, for lean.js. at: {x, z, yaw} in the frame of the car, rail: the height of its top there */
export function wayOf(who,id,at){const o=OTHER[who],K={x:at.x,z:at.z,turn:at.yaw+PI/2,out:0,tip:.02,legs:'stand',L:o,R:'hang',room:.045}
 if(id==='ya')return{...K,R:'ya',side:-.035,tip:.03};if(id==='selfie')return{...K,L:'selfie',R:'ya',tip:.05};if(id==='cheer')return{...K,L:LOUD[who]?'cheer':o,R:'cheer',legs:'wide',tip:.07};if(id==='point')return{...K,R:'point',tip:.05};if(id==='phone')return{...K,L:'phone',R:'phone',tip:.04};
 if(id==='pocket')return{...K,L:'pocket',R:'pocket',tip:.05};if(id==='hip')return{...K,L:'akimbo',R:'akimbo',legs:'wide',tip:.04};if(id==='fold')return{...K,L:'fold',R:'fold',legs:'wide'};if(id==='squat')return{...K,sit:'squat',legs:'squat',L:'knee',R:'knee',tip:-.42,back:.0};
 return{...K,L:'rail',R:'rail',tip:-.20,reach:at.reach,rail:at.rail,legs:'stand',thick:THICK[who]}}
/** on his feet, his arms hanging */
export const standing=(x,z,yaw)=>({x,z,turn:yaw+PI/2,out:0,tip:.02,legs:'stand',L:'hang',R:'hang',room:.045})
/** the figure as it stands now, seen from his own feet */
export function take(f,x,z,yaw){const R=turnY(-yaw),O=V(x,0,z),J=f.actor.joints,at=(i,m)=>J[i][0].clone().applyMatrix4(f.m[m]),own=p=>p.sub(O).applyQuaternion(R),rot=n=>R.clone().multiply(Q().setFromRotationMatrix(f.m[n])),L=[]
 for(const i of[5,8,11,14]){const a=at(i,i),b=at(i+1,i+1),e=at(i+2,i+2);L.push({i,pole:b.clone().addScaledVector(a.add(e),-.5).normalize().applyQuaternion(R),end:own(e),rot:rot(i+2)})}
 return{x,z,yaw,c:own(at(0,0)),q:[rot(0),rot(2),rot(4)],L,bend:f.U.handBend.value.clone(),dig:f.U.digits&&f.U.digits.value.slice(),splay:f.U.splay&&f.U.splay.value.clone()}}
/** between A and B, k 0..1; o: {hop: the hips go up on the way, hands: they are there by then, tight: the arms stay close to the body, over: 'in' or 'out', onto the car or off it, clear: how much higher they go on the way}. The feet step one after the other, the hands go round the body, not through it */
export function between(f,A,B,k,o){const J=f.actor.joints,kb=sm(0,1,k),kh=o&&o.hands?sm(0,o.hands,k):kb,hop=o&&o.hop?o.hop*Math.sin(PI*kb):0,D=wrap(B.yaw-A.yaw),put=(u,p,out)=>{const y=turnY(A.yaw+D*u);return p.applyQuaternion(y).add(V(mix(A.x,B.x,u),0,mix(A.z,B.z,u)))},Y=turnY(A.yaw+D*kb),qq=n=>Y.clone().multiply(A.q[n].clone().slerp(B.q[n],kb))
 f.spine(put(kb,A.c.clone().lerp(B.c,kb).add(V(0,hop,0))).sub(J[0][0]),qq(0),qq(1),qq(2))
 A.L.forEach((a,n)=>{const b=B.L[n],leg=a.i===5||a.i===11,s=a.i<11?-1:1,u=leg?(s<0?sm(0,.62,k):sm(.38,1,k)):kh,e=a.end.clone().lerp(b.end,u),far=a.end.distanceTo(b.end)+Math.abs(D)*.12+Math.hypot(B.x-A.x,B.z-A.z)
  if(leg)e.y+=Math.min(.07,far*.4)*Math.sin(PI*u);else{const w=Math.min(1,far*3)*Math.sin(PI*u)*(o&&o.tight?-.6:1);e.x+=.05*w;e.z+=s*.055*w;/* over the edge of what they lie on, not through it: up first and then across, or across first and then down */if(o&&o.over){const h=o.hands||1,q=k/h,i=o.over==='in',ay=i?sm(0,.60,q):sm(.36,1,q),ax=i?sm(.30,1,q):sm(0,.68,q);e.set(mix(a.end.x,b.end.x,ax)+.05*w,mix(a.end.y,b.end.y,ay)+(o.clear||.05)*Math.sin(PI*u),mix(a.end.z,b.end.z,ax)+s*.055*w)}}
  const y=turnY(A.yaw+D*u);f.limb(a.i,put(u,e),a.pole.clone().lerp(b.pole,u).normalize().applyQuaternion(y),y.clone().multiply(a.rot.clone().slerp(b.rot,u)),leg?0:1.0,true)})
 f.U.handBend.value.copy(A.bend).lerp(B.bend,kb);if(A.dig&&B.dig){const d=f.U.digits.value;for(let i=0;i<12;i++){const h=i<6?0:1,a=A.dig[i]<-5?A.bend.getComponent(h):A.dig[i],b=B.dig[i]<-5?B.bend.getComponent(h):B.dig[i];d[i]=A.dig[i]<-5&&B.dig[i]<-5?-9:mix(a,b,kb)}f.U.splay.value.copy(A.splay).lerp(B.splay,kb)}f.skirt()}
