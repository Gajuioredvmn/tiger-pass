// Run from the project root with node tests/held-wheel.mjs.
// A thumb held all the way over keeps the steering wheel over, whether the car grips or slides, in every car and every mode, and the car itself
// goes on turning. How far over goes by the speed: past half a turn at a hairpin, a quarter of a turn on a fast road, where the car itself
// hardly turns either (the rim shows what the car does). The line is an experienced driver's; what reaches the car is a thumb: out, stay, back.
// It has to be the player's own car: Driver() hands the rival's way of driving to whatever it is given (that is how this went unnoticed for so long).
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line,Driver,LEVELS} from '../js/ai.js'
import {TRACKS} from '../js/tracks.js'
import {steeringAngle} from '../js/steering.js'

const DEG=180/Math.PI,read=(K,f)=>readFile(new URL('../'+K.dir+f,import.meta.url))
const at=(a,u)=>[...a].sort((x,y)=>x-y)[Math.min(a.length-1,a.length*u|0)]
async function road(id){const K=TRACKS[id],t=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await read(K,'world.png')).toString('base64'))));t.dress(K,false);return{t,line:new Line(t,JSON.parse(await read(K,'line.json')))}}
const roads={};let holds=0,slid=0
for(const [id,mode,car] of [['tiger','normal','tsubame'],['suhua','normal','shihu'],['tiger','easy','kitsune'],['suhua','easy','okami'],['tiger','expert','mikado'],['suhua','normal','rusa'],['tiger','normal','okami'],['suhua','expert','tsubame'],['tiger','easy','shihu']]){
 const {t,line}=roads[id]||(roads[id]=await road(id)),Q=new Race(t,line,{car,rival:car==='kitsune'?'tsubame':'kitsune',rain:false,level:1,mode,seed:3});Q.solo=true;Q.phase='race'
 const p=Q.p,own={...p.asst},D=new Driver(p,line,LEVELS[2]);p.asst=own;Q.r.reset(4,-2,0);p.reset(40,0,12);let th=0,to=0,B=null;const H=[]
 for(let i=0;i<240*70&&p.s<t.L-60;i++){const J=D.step(DT,{s:-999,d:0,spd:0});if(i%24===0){const a=Math.abs(J.st);to=Math.sign(J.st)*(a<.10?0:a<.34?.35:a<.62?.7:1)}
  th+=Math.max(-DT/.10,Math.min(DT/.10,to-th));Q.step(DT,{st:th,thr:J.thr,brk:J.brk,hb:J.hb});const g=Math.sign(th),rim=steeringAngle(p)*DEG*g
  if(Math.abs(th)>.9){if(!B||B.g!==g)B={g,s:p.s|0,t:0,min:1e9,max:0,yaw:0,kd:0};B.t+=DT;B.yaw+=p.r*g*DT*DEG;B.kd=Math.max(B.kd,p.kd);if(B.t>.3)B.min=Math.min(B.min,rim);B.max=Math.max(B.max,rim)}
  else if(B){if(B.t>.45)H.push(B);B=null}}
 assert.ok(p.kd>=0&&p.aS>0,'this is the player\'s model')
 assert.ok(H.length>8,`${id} ${mode} ${car}: enough bends`)
 for(const b of H){assert.ok(b.min>60,`${id} ${mode} ${car} at ${b.s} m: the wheel fell back to ${b.min.toFixed(0)}° under a held thumb`)
  assert.ok(b.yaw/b.t>9,`${id} ${mode} ${car} at ${b.s} m: the car stopped turning, ${(b.yaw/b.t).toFixed(1)}°/s`)}
 assert.ok(at(H.map(b=>b.min),.5)>106,`${id} ${mode} ${car}: held over, the wheel stays far round`);assert.ok(at(H.map(b=>b.max),.5)>138)
 holds+=H.length;slid+=H.filter(b=>b.kd>.5).length}
assert.ok(slid>holds*.5,'most of these are slides')
console.log(`held wheel: ${holds} holds, ${slid} of them sliding; it never falls back and the car keeps turning`)
// ---- and the hands: held far over for seconds, through small changes and a gear change, they take hold once on their own sides and stay there -------------
{const {Cabin}=await import('../js/cabin.js'),{Vector3}=await import('../lib/three.module.min.js')
 const pack=parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../data/cabin.png',import.meta.url))).toString('base64')))
 for(const id of ['okami','tsubame'])for(const side of [-1,1])for(const top of [1.6,2.0,2.4,2.8,3.6,4.4]){const c=new Cabin({},pack,{}),car={beta:-.3*side,spd:17,sp:{id}};let last,fast=0,crossed=0,passes=0,prev=9
  for(let i=0;i<60*8;i++){const t=i/60,w=t<.3?0:t<.7?(t-.3)/.4:t<6?1:Math.max(0,1-(t-6)/.45),steer=side*top*w*(1+(w===1?.05*Math.sin(t*2.3)+.02*Math.sin(t*7):0)),lever=t>3.2&&t<3.6?Math.sin((t-3.2)/.4*Math.PI):0
   c.pose({dt:1/60,steer,car,habit:id,a:0,b:0,reach:lever,ax:0,ay:0});const P=[c.p.handL,c.p.handR].map(h=>new Vector3().setFromMatrixPosition(h.matrix));if(last)fast=Math.max(fast,...P.map((p,j)=>p.distanceTo(last[j])*60));last=P
   if(t>1.9&&t<6){const a=Math.abs(c.phase);if(a>.5&&a<1.5)crossed+=1/60;if(a>.5&&prev<=.5)passes++;prev=a}}
  assert.ok(crossed<.1&&passes===0,`${id} ${(top*DEG).toFixed(0)}°: arms crossed for ${crossed.toFixed(1)} s, ${passes} more passes`);assert.ok(fast<5.5,`${id} ${(top*DEG).toFixed(0)}°: a hand jumps, ${fast.toFixed(1)} m/s`)}
 console.log('hands stay where they took hold')}
