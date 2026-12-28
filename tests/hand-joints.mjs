// 手指是一節一節的：拇指的指腹剛好碰到方向盤，沒有哪一節折過頭，手指不會被壓進皮裡，方向盤轉動時不會跳
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fetchBuf,parsePack} from '../js/pack.js'
import {Cabin} from '../js/cabin.js'
import {seatMotion} from '../js/posture.js'
import {WAYS} from '../js/at-ease.js'
import {thumbPoint,thumbGLSL} from '../js/thumb.js'
import {digitPoint,digitOpen,fingerJoints,FINGERS,TIP,BEYOND} from '../js/finger-joints.js'
const read=f=>readFileSync(new URL('../data/'+f,import.meta.url)),D=57.2958
const pack=parsePack(await fetchBuf('data:image/png;base64,'+read('cabin.png').toString('base64')))
for(const text of[thumbGLSL,fingerJoints])assert.ok(!/NaN|undefined|Infinity/.test(text),'a number is missing in the shader')
// the grip as the shader has it: out, along the rim, towards the driver
const frame=(cab,k)=>{const u=cab.p[k].material.uniforms,m=cab.p[k].matrix.elements,R=cab.U.rimInv.value.elements,x=u.gripOut.value,t=u.rimAlong.value,a=u.wheelAt.value
 const y=[0,1,2].reduce((s,r)=>s+(R[r]*m[4]+R[r+4]*m[5]+R[r+8]*m[6])*t.getComponent(r),0),s=Math.sign(y)||1
 return{u,a,at:p=>{const v=[x.y*t.z-x.z*t.y,x.z*t.x-x.x*t.z,x.x*t.y-x.y*t.x],q=[0,1,2].map(i=>a.getComponent(i)+x.getComponent(i)*p[0]+t.getComponent(i)*s*p[1]+v[i]*p[2]),r=Math.hypot(q[0],q[1]);return{far:Math.hypot(r-cab.h.RR,q[2]),z:q[2]}}}}
let pads=0,tips=0,steepest=0
for(const id of Object.keys(WAYS)){
 const c=new Cabin({},pack,{}),car={sp:{id},spd:14,calm:1,steerA:0,ax:0,ay:0,beta:0,r:0,brk:0,thr:.3},last={}
 const kept=WAYS[id];WAYS[id]=[[8,'rim','rim',0,0],[8,'rim','rim',-1.02,-.60]]
 for(let i=0,t=14;i<60*46;i++,t+=1/60){
  // two ways of holding it, then a slow sweep to both locks and a quick flick
  const steer=i<60*24?0:i<60*40?3.6*Math.sin((i/60-24)*.8):1.6*Math.sin((i/60-40)*5)
  c.pose({car,habit:id,steer,ax:0,ay:0,a:0,b:0,reach:0,dt:1/60,driveTime:t,roam:true,posture:seatMotion(car,t,1/60)})
  for(const k of['handL','handR']){
   const f=frame(c,k),u=f.u,set=u.thumbSet.value.toArray(),open=u.tipOpen.value.toArray(),name=`${id} ${k} ${t.toFixed(2)}`
   assert.ok([...set,...open,...u.tipClose.value.toArray(),...u.tipPush.value.flatMap(v=>v.toArray())].every(Number.isFinite),name+' lost')
   assert.ok(set[0]>-.76&&set[0]<.96&&set[1]>-.5&&set[1]<.76&&set[2]>-.13&&set[2]<.8,name+' thumb out of joint '+set.map(x=>(x*D).toFixed(0)))
   if(last[k]&&u.releaseGrip.value<.5){const jump=Math.max(...set.map((v,j)=>Math.abs(v-last[k][j])))*D;steepest=Math.max(steepest,jump);assert.ok(jump<11,name+' thumb jumps '+jump.toFixed(1))}
   last[k]=set
   const calm=Math.abs(c.st)<.02&&(c.phase||0)===0&&i%(60*8)>60*5&&i<60*24&&f.a.w<.002&&!u.releaseGrip.value&&!u.pinch.value&&!u.candy.value&&!u.m2.value.x&&!u.m2.value.y&&u.uFlex.value.z<.01&&!c.lean&&!c.reach
   if(!calm)continue
   // the thickest part of the pad on the leather, in front of the rim; the shader makes the hand 1.095 times as large
   const pad=f.at(thumbPoint(.001,set)),gap=pad.far-.0163-.0106
   if(u.thumb.value<.09){assert.ok(Math.abs(gap)<.0025&&pad.z>.004,name+` thumb ${(gap*1e3).toFixed(1)} mm off, ${(pad.z*1e3).toFixed(0)} in front`);pads++}
   // no fingertip is pushed into the leather
   const flex=u.fingers.value.toArray(),joints=[0,0,0],p=[0,0,0]
   for(let j=0;j<4;j++){digitPoint(j,BEYOND[j],digitOpen(j,flex[j],0,joints),1,open[j],u.tipClose.value.getComponent(j),p)
    const push=u.tipPush.value[j].length(),q=f.at([(p[0]-.019)*1.095-[.006,.0026,.0002,0][j],(p[1]+[1,0,-1,-2][j]*.0021)*1.095,(p[2]+.009)*1.095-[.0032,.0004,0,0][j]])
    assert.ok(q.far+push>.0161+TIP[j]-.0022,name+` finger ${j} pressed in ${((.0161+TIP[j]-q.far-push)*1e3).toFixed(1)} mm`);tips++}
  }
 }
 WAYS[id]=kept
}
assert.ok(pads>3000&&tips>12000,'too few looks '+[pads,tips])
// an opened finger is as long as a closed one: no point of it comes nearer to its neighbour on the bone
for(let j=0;j<4;j++)for(const more of[0,.3,.7,1]){const a=[0,0,0],b=[0,0,0],o=[0,0,0],q=FINGERS[j];digitPoint(j,.012,o,1,more,0,a);digitPoint(j,-.012,o,1,more,0,b);const bone=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);assert.ok(bone>.0195&&bone<.0245,`finger ${j} shrinks to ${(bone*1e3).toFixed(1)} mm`)}
console.log(`Joints OK: ${pads} looks at the thumbs, ${tips} at the fingertips, quickest thumb ${steepest.toFixed(1)} degrees a frame`)
