// 手勢：每一根手指自己伸直或彎起來。比 YA、指天空、握手機，手掌本來只會整隻一起張開或握住
// Which finger every point of a hand belongs to, so that a hand can make a sign. The two shapes a hand is modelled in (open, and round a rim) stay as they are; only how much of the second one each finger takes is its own affair.
import * as T from '../lib/three.module.min.js'
/** one entry per finger: thumb, index, middle, ring, little; 0 straight, 1 closed. splay: how far index and middle finger part (rad) */
export const SIGN={
 ya:{f:[.95,-.04,-.04,1.12,1.10],splay:.15},
 point:{f:[.95,0,1.08,1.10,1.08],splay:0},
 flat:{f:[.10,.04,.04,.05,.06],splay:0},
 spread:{f:[-.06,0,0,.02,.02],splay:.05},
 grip:{f:[.55,.72,.70,.70,.72],splay:0},
 // Only sampled part way, on an empty upswing. The thumb stays
 // alongside the index while the outer fingers fold further in.
 run:{f:[1.16,1.16,1.25,1.31,1.29],splay:0},
 in:{f:[.25,.12,.12,.12,.12],splay:0},
 fist:{f:[1.05,1.14,1.14,1.14,1.12],splay:0}
}
const cl=(v,a,b)=>v<a?a:v>b?b:v
/** the frame of a hand at rest: where it begins, along the fingers, towards the thumb, out of the palm; how big it is */
export function handFrame(joints,side){const [root,tip]=joints[side<0?10:16],al=tip.clone().sub(root),size=al.length()/.096;al.normalize();const th=al.clone().cross(new T.Vector3(0,0,-1)).normalize(),pa=th.clone().cross(al).multiplyScalar(side);return{root,al,th,pa,size}}
/** adds the attribute `digit` (0 the palm, 1 thumb … 5 little finger) to the body of a figure that is seen from close by */
export function markDigits(actor,body){
 if(body.attributes.digit)return body
 const P=body.attributes.position,B=body.attributes.bones,D=new Uint8Array(P.count),F={10:handFrame(actor.joints,-1),16:handFrame(actor.joints,1)},p=new T.Vector3()
 for(let i=0;i<P.count;i++){const f=F[B.getX(i)];if(!f)continue;p.fromBufferAttribute(P,i).multiplyScalar(1/16000).sub(f.root);const a=p.dot(f.al)/f.size*1000,x=p.dot(f.th)/f.size*1000,out=p.dot(f.pa)/f.size*1000
  if(a<104&&(x>37||a<100&&x>30&&out>12))D[i]=1;else if(a>98)D[i]=x>20.5?2:x>.3?3:x>-20.5?4:5}
 body.setAttribute('digit',new T.BufferAttribute(D,1));return body}
/** the uniforms that go with it */
export function signUniforms(actor){const L=handFrame(actor.joints,-1),R=handFrame(actor.joints,1);return{digits:{value:new Float32Array(12).fill(-9)},splay:{value:new T.Vector2()},handAl:{value:[L.al,R.al]},handTh:{value:[L.th,R.th]},handRo:{value:[new T.Vector4(...L.root.toArray(),L.size),new T.Vector4(...R.root.toArray(),R.size)]}}}
/** side −1 left, 1 right; name: one of SIGN or null; k: how far it has got */
export function sign(U,side,name,k=1,bend=0){if(!U.digits)return;const o=side<0?0:6,s=SIGN[name];for(let i=0;i<5;i++)U.digits.value[o+1+i]=s?bend+(s.f[i]-bend)*k:-9;U.splay.value.setComponent(side<0?0:1,s?s.splay*k:0)}
/** in the vertex shader, before the hand is bent (driver-model.js) */
export const SIGNS=`
 in float digit;uniform float digits[12];uniform vec2 splay;uniform vec3 handAl[2],handTh[2];uniform vec4 handRo[2];
 float ownFinger(float f){int d=int(digit+.5);if(d<1)return f;float s=digits[d+(bones.x==16.?6:0)];return s>-5.?s:f;}
 /* index and middle finger part from the knuckle on */
 vec3 parted(vec3 rest){int d=int(digit+.5),h=bones.x==16.?1:0;if(d<2||d>3)return vec3(0.);float a=dot(rest-handRo[h].xyz,handAl[h])/handRo[h].w-.100;return handTh[h]*(max(a,0.)*handRo[h].w*(d==2?1.:-1.)*(h==1?splay.y:splay.x));}
`
