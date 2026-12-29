// Original 44.1 kHz stereo edits. Each loop carries a short copy of both
// ends so MP3 filter overlap never reaches the splice. Beat counts refer
// to the musical phrase only, excluding the two handles.
import {assetURL} from './pack.js'

export const cues={
 start: {title:'鑰匙轉半圈',samples:1539668,beats:64},
 street:{title:'騎樓下的晚餐',samples:2484889,beats:80},
 coast: {title:'彎出去就是海',samples:2116564,beats:96},
 city:  {title:'兩點的高架橋',samples:2685022,beats:96},
 rain:  {title:'白線以外',samples:1814667,beats:96},
 duel:  {title:'過彎前一秒',samples:2649976,beats:160,go:6.02796},
 chase: {title:'鏡裡的紅藍',samples:1957646,beats:128},
 dawn:  {title:'山頂等天亮',samples:1650699,beats:80}
}
const head=5512/44100
const bed=new Set(['coast','city','rain'])
const finish=new Set(['finish','coast','result'])
const mod=(x,y)=>(x%y+y)%y

// A shower varies from bend to bend. Use the same sky clock as the
// lighting, not the selected starting hour or the local tunnel darkness.
export function sceneCue(g,last){
 const st=g.state
 if(st==='load'||g.v.fw)return ''
 if(st==='title'||st==='garage'||st==='intro')return 'start'
 if(st==='board'||g.foot)return 'street'
 if(st==='saga'||g.hu?.set||st==='lost')return 'city'
 if(st==='bust')return 'dawn'
 if(finish.has(st))return g.race?.winner===1?'city':'dawn'
 if(g.hu)return 'chase'
 if(!g.ro||st==='replay')return 'duel'
 const wx=g.race.wx?.mode
 if(wx==='gale'||g.race.o?.rain&&!wx||(g.now?.r||0)>(last==='rain'?.12:.3))return 'rain'
 return g.v.sh.uNight.value>(last==='city'?.38:.6)?'city':'coast'
}

export function loopRange(key,buffer){
 const duration=cues[key].samples/44100
 const extra=buffer.duration-duration-head*2
 if(!Number.isFinite(extra)||extra<-.012||extra>.12)throw Error('Incomplete music: '+key)
 // Some decoders keep the MPEG encoder+decoder delay. Others honour
 // gapless trim. Measure the decoded stream, not network byte length.
 const start=head+(extra>.018?Math.min(1105/44100,extra):0)
 return {start,duration,beat:duration/cues[key].beats}
}
async function read(ctx,key,signal){
 const r=await fetch(assetURL('music/'+key+'.mp3'),{signal})
 if(!r.ok)throw Error('Music '+key+' '+r.status)
 const bytes=await r.arrayBuffer()
 if(signal.aborted)return
 return new Promise((resolve,reject)=>{
  const decoded=ctx.decodeAudioData(bytes,resolve,reject)
  decoded?.then(resolve,reject)
 })
}
function fade(track,now,start,duration){
 const g=track.g.gain
 const level=g.value
 if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(now)
 else{
  g.cancelScheduledValues(now)
  g.setValueAtTime(level,now)
 }
 g.setValueAtTime(level,start)
 g.linearRampToValueAtTime(.64*level,start+duration*.5)
 g.linearRampToValueAtTime(0,start+duration)
 track.src.stop(start+duration+.01)
}

export class Score{
 constructor(snd,load=read){
  this.s=snd
  this.load=load
  this.want=''
  this.cur=null
  this.pending=null
  this.cool=0
  this.level=-1
 }
 clock(){
  const t=this.cur
  if(!t)return null
  const b=t.beat
  return {h:b/2,t:b-mod(this.s.ctx.currentTime+.02-t.st,b)}
 }
 cancel(){
  const p=this.pending
  if(!p)return
  this.pending=null
  clearTimeout(p.timer)
  p.ctrl.abort()
 }
 stop(sec=.26){
  this.cancel()
  if(this.cur)fade(this.cur,this.s.ctx.currentTime,this.s.ctx.currentTime,sec)
  this.cur=null
  this.grid=false
  this.want=''
  this.cool=0
  this.tryAt=0
 }
 request(key){
  const p=this.pending={key,ctrl:new AbortController()}
  const fail=()=>{
   if(p!==this.pending)return
   this.cancel()
   const now=this.s.ctx.currentTime
   // If a different scene cannot load, leave room for its ambience.
   // A missing weather variation can keep the previous cruising track.
   if(this.cur&&!(bed.has(key)&&bed.has(this.cur.key))){
    fade(this.cur,now,now,.65)
    this.cur=null
   }
   this.tryAt=now+12
  }
  p.timer=setTimeout(fail,16000)
  this.load(this.s.ctx,key,p.ctrl.signal).then(buffer=>{
   if(this.pending!==p)return
   p.range=loopRange(key,buffer)
   p.buffer=buffer
   clearTimeout(p.timer)
  }).catch(fail)
 }
 start(g,p,now){
  const s=this.s,key=p.key,c=s.ctx,old=this.cur
  const {start,duration,beat}=p.range
  const grid=key==='duel'&&g.state==='grid'
  // A network countdown does not run until the other car is at the line.
  if(grid&&g.race.net&&!g.race.net.goAt)return
  const go=grid||key==='duel'&&g.state==='race'&&!g.dr
  const soft=old&&bed.has(old.key)&&bed.has(key)
  const f=soft?1.55:grid?.39:finish.has(g.state)?.56:.88
  const wait=old&&!go?Math.min(.32,mod(old.st-now,old.beat)):.015
  const time=now+Math.max(.012,wait)
  // The fifth bar of the edit hits on GO, even after a late decode.
  const offset=go?mod(cues.duel.go+g.sinceGo()+time-now,duration):
   key==='duel'&&g.state==='replay'?beat*64:0
  const src=c.createBufferSource(),gain=s.G(0,this.bus)
  src.buffer=p.buffer
  src.loop=true
  src.loopStart=start
  src.loopEnd=start+duration
  src.connect(gain)
  src.onended=()=>{src.disconnect();gain.disconnect()}
  gain.gain.setValueAtTime(0,time)
  gain.gain.linearRampToValueAtTime(.64,time+f*.5)
  gain.gain.linearRampToValueAtTime(1,time+f)
  src.start(time,start+offset)
  if(old)fade(old,now,time,f)
  this.cur={key,src,g:gain,beat,st:time-offset+.022}
  this.pending=null
  // Avoid holding a third decoded buffer during a rapid change.
  this.cool=old?time+f+.02:0
 }
 tick(g){
  const s=this.s,c=s.ctx
  if(!s.ok||!c||c.state!=='running')return
  const key=sceneCue(g,this.cur?.key)
  if(!key||!s.vol.music){
   if(this.want)this.stop()
   return
  }
  const now=c.currentTime,st=g.state
  if(!this.bus)this.bus=s.G(0,s.mus)
  const quiet=st==='saga'||st==='lost'||g.hu?.set
  const level=quiet?.105:st==='grid'?.105:st==='intro'?.13:
   st==='title'||st==='garage'?.235:key==='street'?.18:
   finish.has(st)||st==='bust'?.215:
   g.book?(g.book.loud()?.155:.065):key==='chase'?.125:
   g.cam.mode==='cockpit'?.18:.145
  if(this.level!==level){
   this.level=level
   this.bus.gain.setTargetAtTime(level,now,st==='race'&&this.grid?.044:.18)
  }
  // A quick retry can skip the menu and both intro shots. Reuse
  // the decoded audio, but align the downbeat to this countdown.
  const retry=st==='grid'&&(!this.grid||g.stT<this.gridTime)
  this.grid=st==='grid'
  this.gridTime=g.stT
  if(key!==this.want){
   this.cancel()
   this.want=key
   const weather=bed.has(key)&&bed.has(this.cur?.key)&&st==='race'&&g.ro
   this.tryAt=now+(weather?3.2:key==='street'?.28:0)
  }
  if(this.cur?.key===key){
   if(retry&&key==='duel')this.cur.align=true
   if(this.cur.align&&(!this.grid||!g.race.net||g.race.net.goAt)){
    const buffer=this.cur.src.buffer
    this.start(g,{key,buffer,range:loopRange(key,buffer)},now)
   }
   return
  }
  if(now<this.tryAt||now<this.cool)return
  if(!this.pending)this.request(key)
  else if(this.pending.buffer)this.start(g,this.pending,now)
 }
}
