// Run from the project root with node tests/held-wheel.mjs.
// A thumb held all the way over keeps the steering wheel over, whether the car grips or slides, in every car and every mode, and the car itself
// goes on turning. The line is an experienced driver's; what reaches the car is a thumb: out, stay, back.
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
 for(const b of H){assert.ok(b.min>72,`${id} ${mode} ${car} at ${b.s} m: the wheel fell back to ${b.min.toFixed(0)}° under a held thumb`)
  assert.ok(b.yaw/b.t>9,`${id} ${mode} ${car} at ${b.s} m: the car stopped turning, ${(b.yaw/b.t).toFixed(1)}°/s`)}
 assert.ok(at(H.map(b=>b.min),.5)>128,`${id} ${mode} ${car}: held over, the wheel stays far round`);assert.ok(at(H.map(b=>b.max),.5)>150)
 holds+=H.length;slid+=H.filter(b=>b.kd>.5).length}
assert.ok(slid>holds*.5,'most of these are slides')
console.log(`held wheel: ${holds} holds, ${slid} of them sliding; it never falls back and the car keeps turning`)
