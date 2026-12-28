import {fetchBuf,parsePack} from './pack.js'
import {place,project} from './space.js'

// One mono contact per landing. Let Sound.play spatialise it at the
// planted foot. With all four surfaces cached the bank stays under 0.8 MiB.
const shoes={
 // [sole pitch, weight, difference between left and right soles]
 tsubame:[1.066,.95,.027], shihu:[1.025,1.03,-.019],
 kitsune:[1.112,.87,-.031], mikado:[.978,.97,.018],
 rusa:[.882,1.12,.031], okami:[.937,.93,-.022]
}
const takes=7
const rate=22050

// Fallback for a delayed or offline sample bank.
// A soft, broad heel impact, roll onto the forefoot, and small grains
// picked up as the sole grips. No looping oscillator or metal click.
function contact(ctx,floor,take){
 // Don't advance the game's random stream when warming the sound bank.
 let seed=Math.imul(take+17,1878333)
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const wet=floor==='wet',cold=floor==='snow',mat=floor==='mat'
 const b=ctx.createBuffer(1,Math.round(rate*(wet?.364:mat?.226:.349)),rate)
 const a=b.getChannelData(0)
 const mix=(x,y)=>x+rand()*(y-x)
 const lp=f=>1-Math.exp(-6.283185*f/rate)
 function press(t,attack,decay,lo,hi,level){
  const up=lp(hi),down=lp(lo),rise=Math.exp(-1/(rate*attack)),fall=Math.exp(-1/(rate*decay))
  const gain=level/Math.sqrt(up-down)
  let u=0,d=0,env=1,fast=1
  for(let i=Math.floor(t*rate);i<a.length&&env>.001;i++){
   u+=up*(rand()*2-1-u)
   d+=down*(u-d)
   a[i]+=gain*(u-d)*(1-fast)*env
   env*=fall
   fast*=rise
  }
 }
 const foot=mix(.036,.071),k=mix(.89,1.13),soft=mat?.42:cold?.57:1
 const heel=mix(.01,.022)
 press(.001,.012,mix(.021,.047),570,2300,mix(.043,.085)*soft)
 const drag=mix(.041,.097)
 press(foot+drag,.019,mix(.041,.077),225,1590,mix(.097,.197))
 // Leave space for the sole to unroll. Match the lighter contact in
 // the sample pack even on the first steps over a slow connection.
 press(heel,.006,mix(.020,.032),78,180*k,.58)
 press(heel+.002,.004,.018,146,353*k,.28*soft)
 press(foot+heel,.008,.025,90,215*k,mix(.32,.54))
 press(foot+heel,.005,.018,240,1080*k,.236*soft)
 press(heel-.004,.006,mix(.021,.036),560,2210*k,.124*soft)
 press(foot+drag*.94,.017,mix(.029,.057),750,3740,mix(.034,.15))
 press(foot+drag+.033,.018,.051,540,3000,mix(.013,.084))
 const scuff=mat?.036:wet?.093:cold?.18:mix(.035,.095)
 press(foot*.61,.014,.044,1200,4950,scuff)
 // Separate patches of grit, spray or packed snow break at uneven intervals.
 const count=mat?3:wet?38:cold?30:13
 for(let i=0;i<count;i++){
  const t=.009+rand()**1.36*(wet?.211:.165)
  const f=mix(650,wet?2910:2310)
  press(t,.0007,mix(.0015,.006),f,f*2.35,mix(.032,.116)*soft*(1-t*3.3))
 }
 if(wet){
  press(.007,.016,.076,510,2710,.18)
  for(let j=0;j<6;j++){
   const t=.042+rand()**1.12*.137,fr=mix(460,1440)
   press(t,.005,.011,fr,fr*1.31,mix(.1,.29))
  }
  press(foot+.049,.016,.049,2150,6680,.17)
 }else if(cold){
  press(.007,.009,.052,380,1430,.22)
  press(.063,.008,.034,830,3800,.32)
  press(foot,.012,.036,720,3100,.33)
 }
 let peak=.001,power=0,dc=0,shade=0,deep=0
 const cut=lp(wet?1760:cold?1270:mat?540:1270)
 for(let i=0;i<a.length;i++){
  dc+=.012*(a[i]-dc)
  shade+=cut*(a[i]-dc-shade)
  deep+=.082*(shade-deep)
  const x=a[i]=(.23*(a[i]-dc)+.69*shade+.19*deep)*Math.min(1,(a.length-1-i)/510)
  power+=x*x
  peak=Math.max(peak,Math.abs(x))
 }
 const rms=wet?.066:cold?.059:mat?.046:.043
 const gain=Math.min(.70/peak,rms/Math.sqrt(power/a.length))
 for(let i=0;i<a.length;i++)a[i]*=gain
 return b
}
export class Footsteps{
 constructor(sound,rand=Math.random){
  this.s=sound
  this.rand=rand
  this.history=[]
 }
 // Load only for people exploring on foot. Decode on the first contact
 // with each surface and drop temporary sounds from a slow connection.
 prime(){
  return this.loading??=fetchBuf('data/snd/steps.png').then(bytes=>{
   const bank=parsePack(bytes)
   if(!bank.h.one||!bank.h.fs)throw new Error('incomplete steps')
   this.bank=bank
   for(const key in bank.h.one)delete this.s.buf[key]
  }).catch(()=>{this.loading=null})
 }
 sample(key,floor,n,bank=this.bank){
  const pair=bank?.h.one[key],s=this.s
  if(!pair)return contact(s.ctx,floor,n)
  const d=s.decode(pair[0],pair[1],bank)
  const sample=s.ctx.createBuffer(1,d.length,bank.h.fs)
  sample.getChannelData(0).set(d)
  return sample
 }
 // Optional mono sports breaths. No load on a normal driving start.
 primeAir(){
  return this.airLoading??=fetchBuf('data/snd/breath.png').then(bytes=>{
   this.air=parsePack(bytes)
  }).catch(()=>{this.airLoading=null})
 }
 stopAir(){
  const part=this.voice
  if(!part)return
  this.voice=null
  const time=this.s.ctx.currentTime
  part.gain?.setTargetAtTime(0,time,.033)
  part.src?.stop?.(time+.132)
 }
 follow(w,cam){
  const part=this.voice
  if(!part?.node)return
  const p=w.figure.mouth().applyMatrix4(w.space)
  place(part.node,project(cam,p.x,p.y,p.z),this.s.ctx.currentTime,.022)
 }
 breathe({kind,tone,force,pitch,take},at){
  this.stopAir()
  if(kind==='stop'||!this.s.ctx)return
  const pant=kind==='pant'
  const key='air-'+tone+'-'+(pant?take%4:kind)
  if(!this.air?.h.one[key])return
  const s=this.s,voice=this.voice={}
  s.buf[key]??=this.sample(key,null,null,this.air)
  const r=pitch*(pant?.904+.068*Math.sin(4.61*take):kind==='in'?.928:1)
  const v=(pant?.147:kind==='in'?.139:.21)*force
  const src=voice.src=s.play(key,{v,r,at,voice})
  if(src?.addEventListener)src.addEventListener('ended',()=>{
   if(this.voice===voice)this.voice=null
  },{once:true})
  return src
 }
 // Only at the two actual weight transfers. Don't generate a footstep
 // in place of fabric if the optional sample bank hasn't arrived yet.
 fabric(cue,at){
  const key='cloth-'+cue,s=this.s
  if(!s.ctx||!this.bank?.h.one[key])return
  s.buf[key]??=this.sample(key)
  return s.play(key,{v:cue==='seat'?.139:.111,r:.964+.073*this.rand(),at})
 }
 play({id,side,force,pace,floor},at){
  const {s,rand,history}=this
  if(!s.ctx)return
  const [pitch,weight,bias]=shoes[id]||shoes.tsubame
  let n=Math.floor(rand()*(takes-history.length))
  for(const i of history.slice().sort())if(n>=i)n++
  history.push(n)
  if(history.length>3)history.shift()
  const key='sole-'+floor+'-'+n
  s.buf[key]??=this.sample(key,floor,n)
  const r=pitch*(.953+.084*rand()+side*bias+.065*pace)
  const strength=floor==='mat'?.084:.117+.045*pace*pace
  const v=weight*strength*(.38+.65*force+.19*pace)*(.861+.197*rand()+side*bias)
  return s.play(key,{v,r,at})
 }
}
