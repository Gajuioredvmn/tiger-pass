// 自己下車走一走：開門、站起來、走路、繞過車子回到門邊、坐進去，從頭到尾沒有瞬間移動；不穿牆、不穿車、不走進海裡；後面的車會繞過去，不會撞人也不會塞死
import {readFile} from 'node:fs/promises'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from '../lib/three.module.min.js'
import {CarView,carMaterials} from '../js/carview.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {decodeActor} from '../js/driver-model.js'
import {sharedUniforms} from '../js/env.js'
import {OnFoot,placeOf} from '../js/onfoot.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Traffic} from '../js/traffic.js'
import {Errands} from '../js/errands.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const seeded=sd=>()=>{sd=(sd*16807)%2147483647;return sd/2147483647}
const town=async k=>{const K=TRACKS[k],t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')));return t}
const TOWN={nfa:await town('nfa'),tp:await town('tp')}
const sh=sharedUniforms(),DT=1/60,sum={}
const IDS=process.argv[2]?process.argv[2].split(','):['tsubame','rusa','okami','shihu','kitsune','mikado']
let n=0
for(const id of IDS){const raw=gunzipSync(readFileSync(new URL('data/drivers/'+id+'.bin',ROOT))),actor=decodeActor(id,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),cv=new CarView(id,await pack('data/cars/'+id+'.png'),carMaterials(sh,{sg:{value:null}}),0),view={scene:new T.Scene(),cars:[cv],sh}
 for(const[k,s,d,turn]of[['nfa',800,1.7,0],['nfa',2650,-1.8,Math.PI],['nfa',430,4.2,.12],['tp',3658,6.15,0],['tp',3425,1.7,0],['tp',4040,-1.8,Math.PI]]){const t=view.track=TOWN[k],w=t.pos(s,d),psi=t.th_(s)+turn,L=cv.g?cv:0,box=new T.Box3().setFromObject(cv.body),sp={L:4.2,W:1.72,m:1100,id}
  const p={x:w.x,z:w.z,y:t.land.y(w.x,w.z)+.5,psi,vx:0,vz:0,spd:0,zcg:.5,r:0,Iz:1800,sp,dent(){}}
  cv.pose({x:p.x,y:p.y,z:p.z,psi,th:t.th_(s),s,d,hcg:.5,gx:0,gy:1,gz:0,pit:0,rol:0,w:[0,1,2,3].map(()=>({sp:0,st:0,z:0,rot:0,y:0})),st:0,steerIn:0,...(view.st||{})},0);cv.g.updateMatrixWorld(true)
  const tf=new Traffic(t,{n:14,rnd:seeded(7+n),land:t.land,mix:{sedan:4,suv:3,truck:2,scooter:3}});tf.fill(p);tf.err=new Errands(tf,{rnd:seeded(3+n),first:4})
  const heard=[],f=new OnFoot(view,actor,a=>heard.push(a),{car:p,traffic:()=>tf,folk:null}),E={x:p.x,z:p.z,fx:1,fz:0},hip=()=>actor.joints[0][0].clone().applyMatrix4(f.figure.m[0]).applyMatrix4(f.group.matrix),say=m=>id+' '+k+' '+s+': '+m
  let last=null,time=0,passed=0,seen=new Map(),cam={},eye=null,snap
  const go=(limit,drive,until)=>{for(let i=0;i<limit*60;i++){if(drive)drive(i);tf.foot=f.enter?null:f.body;f.step(DT);tf.step(DT,p,p);tf.err.step(DT,tf.meB,E);time+=DT
    f.draw(cam,DT);const h=hip();if(last)ok(h.distanceTo(last)<.10,say('nobody jumps '+h.distanceTo(last).toFixed(3)+' at '+time.toFixed(2)+(f.leaving?' leaving':f.enter?' entering':' walking')+' up '+f.up.toFixed(2)+' '+[h.x-last.x,h.y-last.y,h.z-last.z,f.body.y,f.velocity.length()].map(v=>v.toFixed(3))));last=h
    if(eye&&f.snaps===snap)ok(eye.distanceTo(cam.p)<.85,say('the lens glides '+eye.distanceTo(cam.p).toFixed(2)));eye=cam.p.clone();snap=f.snaps;ok(cam.p.y>f.high(cam.p.x,cam.p.z)+.15,say('the lens above the ground '+[cam.p.y.toFixed(2),f.high(cam.p.x,cam.p.z).toFixed(2),t.locateFull(cam.p.x,cam.p.z,{}).d.toFixed(2),t.land.sd(cam.p.x,cam.p.z).toFixed(2),t.at(t.hl,s),t.at(t.hr,s),f.follow,p.y,t.land.y(cam.p.x,cam.p.z)]))
    if(!f.enter){const q=f.body;ok(t.land.sd(q.x,q.z)>.02,say('no walking into a wall '+t.land.sd(q.x,q.z).toFixed(2)));ok(t.land.kind(q.x,q.z)!==5||f.onDeck(q.x,q.z),say('nor into the harbour'));const c=Math.cos(psi),S=Math.sin(psi),u=(q.x-p.x)*c+(q.z-p.z)*S,v=-(q.x-p.x)*S+(q.z-p.z)*c;ok(!(u>f.hull.x0+.02&&u<f.hull.x1-.02&&Math.abs(v)<sp.W/2-.02),say('nor through his own car '+u.toFixed(2)+' '+v.toFixed(2)))
     for(const b of tf.L){const C=Math.cos(b.psi),R=Math.sin(b.psi),dx=q.x-b.x,dz=q.z-b.z;if(Math.abs(dx*C+dz*R)<b.sp.L/2&&Math.abs(-dx*R+dz*C)<b.sp.W/2)throw Error(say('a '+b.kind+' drives through him at '+b.spd.toFixed(1)))}}
    for(const b of tf.L){const u=(b.x-p.x)*Math.cos(psi)+(b.z-p.z)*Math.sin(psi),o=seen.get(b);if(o!==undefined&&o*u<0&&Math.abs(o-u)<3&&Math.hypot(b.x-p.x,b.z-p.z)<12)passed++;seen.set(b,u)}
    if(until&&until())return true}return!until}
  ok(go(7,null,()=>!f.leaving),say('he gets out'));const out=time;ok(heard.includes('latch')&&heard.includes('close')&&heard.at(-1)==='out',say('door and steps are heard '+heard))
  /* wander */const r=seeded(11+n*7);let a=1,b=0,j=0,l=0;go(26,i=>{if(i%50===0){a=r()*2-.7;b=r()*2-1;j=r()<.5?1:0;l=(r()-.5)*.03}if(i%50<20)f.look(l,0);f.move(a,b,j)});const far=f.far
  f.move(0,0,0);f.use();const t0=time;ok(go(70,()=>f.move(0,0,0),()=>f.enter),say('he finds the way back to the door from '+far.toFixed(1)+' m: '+[f.pos.x,f.pos.z].map(v=>v.toFixed(2))+' '+f.auto));const back=time-t0;ok(go(8,null,()=>f.done),say('and sits in it'));f.dispose()
  /* from all sides of the car */if(n%3===0)for(let k=0;k<8;k++){const g=new OnFoot(view,actor,()=>{},{car:p,traffic:()=>null,folk:null});for(let i=0;i<60*6&&g.leaving;i++)g.step(DT);const A=k*Math.PI/4+.1,x=Math.cos(A)*3.4,z=Math.sin(A)*2.1;g.up=1;g.frame();const q=g.world(x,z,{});if(t.land.sd(q.x,q.z)<.4){g.dispose();continue}g.pos.set(x,0,z);for(const S of g.steps)S.p.copy(S.rest).add(g.pos);g.use();let i=0;for(;i<60*22&&!g.enter;i++)g.step(DT);ok(g.enter,say('round the car from '+(A*57.3|0)+' degrees, stuck at '+g.pos.x.toFixed(2)+','+g.pos.z.toFixed(2)));g.dispose()}
  sum[id+k+s]=[out.toFixed(1),far.toFixed(0)+'m',back.toFixed(1),passed,f.snaps||0];n++}
}
// ---- on the mountain: as far as the rail, round the parked cars, never through a post
for(const[road,s]of[['suhua',60],['hehuan',1150],['beiheng',1690],['alishan',760]]){const K=TRACKS[road],t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);const pk=await pack(K.dir+'props.png'),props={group:{children:pk.h.m.map(o=>({userData:o,geometry:{attributes:{position:{array:pk.get(o.p)}},index:{array:pk.get(o.i)}}}))}},id='tsubame',raw=gunzipSync(readFileSync(new URL('data/drivers/'+id+'.bin',ROOT))),actor=decodeActor(id,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),cv=new CarView(id,await pack('data/cars/'+id+'.png'),carMaterials(sh,{sg:{value:null}}),0),w=t.pos(s,1.7),psi=t.th_(s),p={x:w.x,z:w.z,y:w.y+.5,psi,vx:0,vz:0,spd:0,zcg:.5,sp:{L:4.2,W:1.72,m:1100,id}},g=placeOf(t)
 cv.pose({x:p.x,y:p.y,z:p.z,psi,th:psi,s,d:1.7,hcg:.5,gx:0,gy:1,gz:0,pit:0,rol:0,w:[0,1,2,3].map(()=>({sp:0,st:0,z:0,rot:0,y:0})),st:0,steerIn:0},0);cv.g.updateMatrixWorld(true);const f=new OnFoot({scene:new T.Scene(),cars:[cv],sh,track:t,props},actor,()=>{},{car:p,traffic:()=>null,folk:null});for(let i=0;i<60*7&&f.leaving;i++)f.step(DT);ok(!f.leaving&&g.S,road+': he gets out and sees what is there')
 const r=seeded(5);let a=1,b=0,most=0,low=9,last=null,cam={};for(let i=0;i<60*90;i++){if(i%80===0){a=r()*2-1;b=r()*2-1}f.move(a,b,r()<.6?1:0);f.step(DT);f.draw(cam,DT);const q=f.body;low=Math.min(low,g.S.sd(q.x,q.z));const o=t.locateFull(q.x,q.z,{});most=Math.max(most,Math.abs(o.d));ok(g.edge(q.x,q.z)>.03,road+': he stays on the road or beside it '+g.edge(q.x,q.z).toFixed(2));if(last)ok(Math.hypot(q.x-last[0],q.z-last[1])<.09&&Math.abs(q.y-last[2])<.09,road+': step by step '+[q.x-last[0],q.z-last[1],q.y-last[2]].map(v=>v.toFixed(3)));last=[q.x,q.z,q.y]}/* straight at the nearest thing that stands there */if(road!=='beiheng'){let T_=null,best=1e9;for(let q=s-24;q<s+24;q+=.4)for(const k of[-1,1])for(let e=2;e<g.lim(q,k>0)-.7;e+=.25){const c=t.pos(q,k*e);if(g.S.sd(c.x,c.z)<-.02){const l=Math.hypot(c.x-f.body.x,c.z-f.body.z);if(l<best){best=l;T_=[c.x,c.z]}}}ok(T_,road+': something stands there');low=9;for(let i=0;i<60*14;i++){const h=Math.atan2(T_[1]-f.body.z,T_[0]-f.body.x)-f.cy;f.move(Math.cos(h),Math.sin(h),1);f.step(DT);low=Math.min(low,g.S.sd(f.body.x,f.body.z))}ok(low<.7,road+': he gets there '+low.toFixed(2)+' '+best.toFixed(1))}ok(low>.0,road+': nothing goes through him '+low.toFixed(2));/* the terrace of the lookout behind the kerb: through the opening, over the kerb, as far as the railing and not past it */const D=K.deck;if(D){const mid=(D.gap[0]+D.gap[1])/2;let l=null;for(const[a1,d1,n]of[[mid,D.kerb[0]-2.5,30],[mid,D.d+1.5,20],[mid+12,D.e-1.2,20],[mid+12,D.e+5,8],[mid+6,D.d+1,12],[mid+6,D.kerb[0]-1,8]]){const c=t.pos(a1,d1);for(let i=0;i<60*n&&Math.hypot(c.x-f.body.x,c.z-f.body.z)>.5;i++){const h=Math.atan2(c.z-f.body.z,c.x-f.body.x)-f.cy;f.move(Math.cos(h),Math.sin(h),1);f.step(DT);const q=f.body;low=Math.min(low,g.S.sd(q.x,q.z));if(l)ok(Math.hypot(q.x-l[0],q.z-l[1])<.09&&Math.abs(q.y-l[2])<.10,road+': step by step on the terrace '+(q.y-l[2]).toFixed(3));l=[q.x,q.z,q.y]}const o=t.locateFull(f.body.x,f.body.z,{}),h=f.body.y-t.pos(o.s,0).y;if(d1>D.e)ok(o.d>D.e-1.1&&o.d<D.e&&Math.abs(h-D.h)<.03,road+': he stands at the railing '+o.d.toFixed(2)+' '+h.toFixed(2));else ok(Math.hypot(c.x-f.body.x,c.z-f.body.z)<.6,road+': he gets to '+a1+','+d1+' but stands at '+o.s.toFixed(1)+','+o.d.toFixed(1))}}f.use();let i=0;for(;i<60*90&&!f.enter;i++){f.step(DT)}ok(f.enter||f.far>14,road+': and back again, '+[f.pos.x,f.pos.z].map(v=>v.toFixed(1)));sum[road]=[most.toFixed(1)+'m',low.toFixed(2),f.enter?(i/60).toFixed(0)+'s':'far '+f.far.toFixed(0)]}
console.log('onfoot',JSON.stringify(sum))
