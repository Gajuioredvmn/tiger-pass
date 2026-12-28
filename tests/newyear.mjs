// Run from the project root with node tests/newyear.mjs.
// New Year's Eve at the lookout: the running order, the people leaning on their cars, what one hears and when.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from '../lib/three.module.min.js'
import {CarView,carMaterials} from '../js/carview.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Figure,decodeActor} from '../js/driver-model.js'
import {sharedUniforms} from '../js/env.js'
import {pose,WAY,CAN,CUP,LIPS} from '../js/lean.js'
import {program,Show,PARTS,BAR,LENGTH,spot} from '../js/fireshow.js'
import {KINDS,SLOTS,Fireworks,written} from '../js/fireworks.js'
import {FireSound} from '../js/firesound.js'
import {CUTS,season,untilMidnight,yearOf} from '../js/newyear.js'
import {POSES,wayOf,take,between,REACH,standing} from '../js/posing.js'
import {Seat} from '../js/seat.js'
import {skinned} from './skin.js'

// ---- the running order ----
{const L=program(2027,'2027'),after=L.filter(c=>c.T>=0);assert.ok(LENGTH>=300,'he asked for five minutes at least');assert.ok(PARTS.length===8&&PARTS.every((p,i)=>!i||p.at>PARTS[i-1].at)&&PARTS.at(-1).at*BAR<LENGTH)
 assert.ok(after.length>400);const end=c=>c.T+(c.life??KINDS[c.kind].life)
 // never dark for long, except where it holds its breath
 let dark=0;for(let t=0;t<LENGTH-14;t+=.25){const on=after.some(c=>c.t<=t&&end(c)>t),hush=t>=PARTS[6].at*BAR-2&&t<PARTS[7].at*BAR||t>=84*BAR&&t<88*BAR;dark=on||hush?0:dark+.25;assert.ok(dark<2.6,'nothing in the sky before '+t)}
 // everything that is written down can be shown: there is a place for each shell when its time comes
 const fake={kinds:KINDS,S:Array(SLOTS).fill(0),n:0,drop:0,now:0,fire(c){const i=this.S.findIndex(e=>e<=this.now);if(i<0){this.drop++;return null}this.S[i]=this.now+(c.climb||0)+(c.life??KINDS[c.kind].life);this.n++;return{}},clear(){this.S.fill(0)}}
 const S=new Show(fake,[0,0],{at:-12,year:2027});let most=0;while(S.t<LENGTH){fake.now+=1/30;S.step(1/30);most=Math.max(most,fake.S.filter(e=>e>fake.now).length)}
 assert.equal(fake.drop,0,'shells without a place');console.log(`show: ${(LENGTH/60).toFixed(1)} min, ${fake.n} shells, at most ${most} of ${SLOTS} at once`)
 for(const c of L)assert.ok(KINDS[c.kind]&&c.at.every(Number.isFinite)&&c.from.every(Number.isFinite)&&c.r>0)
 assert.equal(JSON.stringify(program(2027,'2027')),JSON.stringify(L),'the same evening every time')
 const P=written('2028',160);assert.ok(P.length===320&&P.every(v=>Math.abs(v)<=1.05))
 assert.ok(CUTS.every((c,i)=>!i||c[0]>CUTS[i-1][0]))}
// ---- the days and the clock ----
assert.ok(season(new Date(2026,11,28))&&season(new Date(2027,0,3))&&!season(new Date(2026,6,1))&&!season(new Date(2026,11,1)))
assert.equal(yearOf(new Date(2026,11,31)),2027);assert.equal(yearOf(new Date(2027,0,2)),2027)
assert.equal(untilMidnight(new Date(2026,11,31,23,50)),600);assert.equal(untilMidnight(new Date(2026,11,31,12)),null);assert.equal(untilMidnight(new Date(2026,11,30,23,55)),null)
// ---- what is heard, and when ----
{const said=[],G=()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){},value:0},connect(){},disconnect(){}}),snd={G,ctx:{state:'running',currentTime:10,createBufferSource:()=>({playbackRate:{},connect(){},start(t){said.push(t-10)},stop(){}}),createBiquadFilter:()=>({frequency:{},connect(){}})}}
 const F=new FireSound(snd);F.j=JSON.parse(readFileSync(new URL('../data/air/fire.json',import.meta.url)));F.off=0;F.bus={};F.b={}
 const cam={p:{x:0,y:0,z:0},q:{x:0,y:0,z:-1}},at={x:0,y:300,z:-640}
 for(const k in KINDS){const s={kind:k,K:KINDS[k],r:170,climb:2,life:4,from:[0,3,-640],at:[90,300,-640],sweep:1},n=said.length;F.live.clear();for(const w of KINDS[k].k===9?['fall']:KINDS[k].k===8?['row']:KINDS[k].k===14?['bees']:KINDS[k].k===12?['dome']:['lift','burst'])F.fire(w,s,at,cam);assert.ok(said.length>n,k+' makes no sound')}
 F.live.clear();said.length=0;F.fire('burst',{kind:'peony',r:140},at,cam);assert.ok(Math.abs(said[0]-Math.hypot(300,640)/343)<.02,'the light comes first')
 const [x,z]=spot(452,316);assert.ok(Number.isFinite(x+z))}
// ---- the six of them ----
const read=f=>readFileSync(new URL('../data/'+f,import.meta.url)),sh=sharedUniforms(),v=new T.Vector3()
for(const id of Object.keys(WAY)){const raw=gunzipSync(read('drivers/'+id+'.bin')),actor=decodeActor(id,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),f=new Figure(actor,sh)
 const cv=new CarView(id,parsePack(await fetchBuf('data:image/png;base64,'+read('cars/'+id+'.png').toString('base64'))),carMaterials(sh,{sg:{value:null}}),0)
 // the skin of the car, seen from the side he leans on, every two centimetres
 const K=WAY[id],SD=Math.sign(K.z)/* which side of the car he is on */,C=.02,Z=new Map(),Y=new Map();cv.g.updateMatrixWorld(true);cv.g.traverse(m=>{const g=m.geometry;if(!m.isMesh||!g||!g.index||!g.attributes.position)return;const P=g.attributes.position,I=g.index.array,p=[new T.Vector3(),new T.Vector3(),new T.Vector3()];for(let i=0;i<I.length;i+=3){for(let k=0;k<3;k++)p[k].fromBufferAttribute(P,I[i+k]).applyMatrix4(m.matrixWorld).multiply({x:1,y:1,z:SD});if(p.every(q=>q.z<(K.butt?.05:.35))||p.some(q=>!(Math.abs(q.x)<3&&Math.abs(q.y)<3)))continue;const n=Math.min(24,Math.ceil(Math.max(p[0].distanceTo(p[1]),p[1].distanceTo(p[2]),p[2].distanceTo(p[0]))/C));for(let a=0;a<=n;a++)for(let b=0;b<=n-a;b++){const u=a/n,w=b/n,x=p[0].x*(1-u-w)+p[1].x*u+p[2].x*w,y=p[0].y*(1-u-w)+p[1].y*u+p[2].y*w,z=p[0].z*(1-u-w)+p[1].z*u+p[2].z*w,k1=Math.round(x/C)+','+Math.round(y/C),k2=Math.round(x/C)+','+Math.round(z/C);if(!(Z.get(k1)>=z))Z.set(k1,z);if(!(Y.get(k2)>=y))Y.set(k2,y)}}})
 const zc=cv.zcg||0,ground=Math.min(...[...Z.keys()].map(k=>+k.split(',')[1]))*C;let deep=0,gap=9,rest=9,where='',lip=0,sole=[9,-9],bend=0
 const V=actor.body.attributes
 for(const up of[0,.5,1])for(const look of[[-Math.PI/2,.15],[-1.1,.45],[-2.0,.3]]){const R=pose(f,id,{t:up*3+look[0],look,up,floor:()=>0})
  for(const b of[7,13]){let lo=9;for(let i=0;i<V.position.count;i+=1)if(V.bones.getX(i)===b&&V.position.getY(i)<1200){v.fromBufferAttribute(V.position,i).multiplyScalar(1/16000).applyMatrix4(f.m[b]);lo=Math.min(lo,v.y)}sole=[Math.min(sole[0],lo),Math.max(sole[1],lo)]}
  if(up===1)for(const n of['can','cup']){const h=R.hold[n];if(!h)continue;const o=n==='can'?CAN:CUP,rim=h.at.clone().addScaledVector(h.axis,o.h/2),m=v.set(LIPS[id][0],LIPS[id][1],0).applyMatrix4(f.head.matrix);lip=Math.max(lip,rim.distanceTo(m)-o.r)}
  const put=skinned(f),o3=[0,0,0];for(let i=actor.h.body.spans.chest[0];i<V.position.count;i+=3){const b=V.bones.getX(i);if(b>16||K.sit&&id==='tsubame'&&Math.round(V.paint.getW(i)*(V.paint.normalized?255:1))>3/* the satchel lies in his lap when he sits, that is done in the shader */)continue;const q=v.fromArray(put(i,o3)),kx=(q.z*=SD,Math.round(q.x/C)),z=Z.get(kx+','+Math.round(q.y/C)),y=Y.get(kx+','+Math.round(q.z/C));if(K.sit==='wing'?[0,5,11].includes(b)&&y!==undefined:(K.sit?[0,1,2]:[0,1,5,11]).includes(b)&&z!==undefined)gap=Math.min(gap,K.sit==='wing'?q.y-y:q.z-z);if([9,10].includes(b)&&y!==undefined)rest=Math.min(rest,q.y-y);if(z===undefined||y===undefined)continue;/* who sits on it sinks into his own trousers */const d=Math.min(z-q.z,y-q.y)-(K.sit==='wing'&&[0,5,11].includes(b)?.038:0);if(d>deep){deep=d;where=`joint ${b} at ${q.toArray().map(a=>a.toFixed(2))}, up ${up}`}}}
 console.log(id,'soles',sole.map(a=>(a*100).toFixed(1)).join('…'),'cm, lip',(lip*100).toFixed(1),'cm, deepest in the car',(deep*100).toFixed(1),'cm',where,'| hips from the wing',(gap*100).toFixed(1),'cm, arm above the car',(rest*100).toFixed(1))
 /* down onto it and up again: he does not go through the metal on the way */{let in_=0,at_='';const zs=Math.sign(K.z),spot={can:1,bag:1}[K.L]?{p:new T.Vector3(id==='shihu'?1.27:1.29,Y.get(Math.round((id==='shihu'?1.27:1.29)/C)+','+Math.round((id==='shihu'?.58:.52)/C)),id==='shihu'?.58:.52),n:new T.Vector3(0,1,0)}:K.R==='cup'?{p:new T.Vector3(K.x-.36,0,K.z+.17),n:new T.Vector3(0,1,0)}:null,base={floor:()=>0,look:[-1.57,.2],t:1,spot};for(const down of[true,false]){if(down)pose(f,id,{t:1,look:[-1.57,.2],up:0,floor:()=>0,way:standing(K.x+.3,zs*1.30,1.9)});else pose(f,id,{t:1,look:[-1.57,.2],up:0,floor:()=>0});const S=new Seat(f,id,{...base,down,...(down?{x:K.x+.3,z:zs*1.30,yaw:1.9}:{x:K.x,z:K.z,yaw:-Math.PI/2+K.turn,to:{x:K.x,z:zs*1.17}})});assert.ok(S.long>.4&&S.long<4,id+': '+S.long);let last=null;for(let n=0;n<=24;n++){S.t=S.long*n/24;pose(f,id,{t:1,look:[-1.57,.2],up:0,floor:()=>0});const P=S.set(down?take(f,S.end.x,S.end.z,S.end.yaw):null);assert.ok(f.m.every(m=>m.elements.every(Number.isFinite)));/* no jump from one picture to the next */const h=new T.Vector3().setFromMatrixPosition(f.m[0]);if(last)assert.ok(h.distanceTo(last)<.20,id+': he jumps '+h.distanceTo(last).toFixed(2));last=h;const put=skinned(f),o3=[0,0,0];for(let i=actor.h.body.spans.chest[0];i<V.position.count;i+=5){const b=V.bones.getX(i);if(b>16||V.paint.getW(i)>3)continue;put(i,o3);const z=o3[2]*SD,kx=Math.round(o3[0]/C),zz=Z.get(kx+','+Math.round(o3[1]/C)),y=Y.get(kx+','+Math.round(z/C));if(zz===undefined||y===undefined)continue;const d=Math.min(zz-z,y-o3[1]);if(d>in_){in_=d;at_=`${down?'down':'up'} ${n}/24 joint ${b} at ${o3.map(a=>a.toFixed(2))}`}}}assert.ok(S.done)}console.log('  sitting down and getting up, deepest',(in_*100).toFixed(1),'cm',at_);assert.ok(in_<(K.sit==='wing'?.05:.012),id+': on the way he goes through the car')}
 if(K.sit!=='wing')assert.ok(sole[0]>-.012&&sole[1]<.012,id+': both shoes stand on the ground');assert.ok(lip<.03,id+': what is raised reaches the lips');assert.ok(deep<.012,id+': nothing goes into the car');assert.ok(gap<(K.L==='rest'?.20:.03),id+' leans on it, not on the air');if(WAY[id].L==='rest')assert.ok(rest<.03,id+': the arm lies on the car')}
// ---- the poses he can choose himself, all of them, for all six ----
{let worst=0;const tear={};for(const id of Object.keys(WAY)){const raw=gunzipSync(read('drivers/'+id+'.bin')),actor=decodeActor(id,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),f=new Figure(actor,sh),V=actor.body.attributes,inv=new T.Matrix4(),A=new T.Vector3(),B=new T.Vector3();let last=null
 for(const P of POSES){const K=wayOf(id,P.id,{x:0,z:0,yaw:0,reach:REACH(id),rail:1.145}),R=pose(f,id,{t:2.3,look:[0,.2],up:0,floor:()=>0,way:K,at:new T.Vector3(.6,.75,-.2)}),say=id+', '+P.n
  for(const b of[7,13]){let lo=9;for(let i=0;i<V.position.count;i++)if(V.bones.getX(i)===b&&V.position.getY(i)<1200){v.fromBufferAttribute(V.position,i).multiplyScalar(1/16000).applyMatrix4(f.m[b]);lo=Math.min(lo,v.y)}assert.ok(Math.abs(lo)<.013,say+': shoe '+(lo*100).toFixed(1)+' cm from the ground')}
  inv.copy(f.head.matrix).invert();const put=skinned(f),o3=[0,0,0],X=REACH(id),lie=[9,9],hands=[[],[]];for(let i=actor.h.body.spans.chest[0];i<V.position.count;i+=P.id==='rail'?1:2){const b=V.bones.getX(i);if(b>16)continue;v.fromArray(put(i,o3));
   if(b===10||b===16||b===9||b===15){A.copy(v).applyMatrix4(inv);assert.ok((A.x/.080)**2+((A.y+.02)/.110)**2+(A.z/.066)**2>1,say+': a hand in the face')}
   if(P.id==='rail'){const r=Math.hypot(v.x-X,v.y-1.10);if(b>=8&&b<=10||b>=14){assert.ok(r>.045,say+': an arm in the railing, '+((.045-r)*100).toFixed(1)+' cm');const s=b<11?0:1;lie[s]=Math.min(lie[s],r-.045);if(b===10||b===16)hands[s].push(v.z)}else assert.ok(v.x<X-.05||v.y>1.16,say+': he stands in the railing')}}
  if(P.id==='rail'){assert.ok(lie.every(d=>d<.006),say+': both arms lie on it');assert.ok(Math.min(...hands[1])-Math.max(...hands[0])>.004,say+': the hands do not touch')}
  /* a hand never folds back at the wrist */for(const n of[8,14]){const q=(i,k)=>actor.joints[i][k].clone().applyMatrix4(f.m[i]);A.subVectors(q(n+1,1),q(n+1,0));B.subVectors(q(n+2,1),q(n+2,0));const a=A.angleTo(B)*180/Math.PI;worst=Math.max(worst,a);assert.ok(a<72,say+': the wrist is bent by '+a.toFixed(0))}
  if(R.hold.phone){const M=f.m[10].clone().multiply(R.hold.phone);for(const x of[-1,1])for(const y of[-1,1]){v.set(x*.038,y*.079,0).applyMatrix4(M).applyMatrix4(inv);assert.ok(v.length()>.16,say+': the telephone in the face')}}
  const now=take(f,0,0,0);if(last)for(const k of[.25,.5,.75]){between(f,last,now,k);assert.ok(f.m.every(m=>m.elements.every(Number.isFinite)),say+': on the way there')}last=now}
/* a sleeve does not break off where it is sewn on: an arm that goes up stretches the cloth a little everywhere, not a lot in one place */{let was=0,sum=0,n=0;const I=actor.body.index.array,[,,i0,ic]=actor.h.body.spans.arms,P_=V.position,o1=[0,0,0],o2=[0,0,0];for(const pid of['rail','cheer','phone','point']){pose(f,id,{t:2.3,look:[0,.2],up:0,floor:()=>0,way:wayOf(id,pid,{x:0,z:0,yaw:-1.9,reach:REACH(id),rail:1.145}),at:new T.Vector3(-.2,.75,.6)});const put=skinned(f);for(let k=i0;k<i0+ic;k+=3)for(const[a,b]of[[I[k],I[k+1]],[I[k+1],I[k+2]]]){if(V.bones.getX(a)===10||V.bones.getX(a)===16)continue;const l=Math.hypot(P_.getX(a)-P_.getX(b),P_.getY(a)-P_.getY(b),P_.getZ(a)-P_.getZ(b))/16000;if(l<.004)continue;put(a,o1);put(b,o2);const m=Math.hypot(o1[0]-o2[0],o1[1]-o2[1],o1[2]-o2[2]);n++;sum+=l;if(m>l*2.6)was+=l}}tear[id]=was/sum;}
 }
 for(const k in tear)assert.ok(tear[k]<.004,k+': the cloth is torn at the shoulder, '+(tear[k]*100).toFixed(2)+'%');
 console.log('cloth that is pulled too far:',Object.entries(tear).map(([k,v])=>k+' '+(v*100).toFixed(2)+'%').join(', '));
 console.log('poses:',POSES.length,'for six people, wrists never past',worst.toFixed(0)+'°')}
console.log('New Year passed')
