// Reproduce the touch geometry of both sticks, including the CSS rotation
// on a phone whose browser cannot lock landscape. No DOM or WebGL needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {UI} from '../js/ui.js'
import {Sound} from '../js/audio.js'
import {Input} from '../js/input.js'
import {Footsteps} from '../js/footsteps.js'

const listeners={},listen=(key,fn)=>(listeners[key]??=[]).push(fn)
const gamepad={connected:true,axes:[0,0],buttons:[]}
let active=false
const replace={addEventListener:listen,document:{addEventListener:listen},
 navigator:{getGamepads:()=>[gamepad]},innerWidth:0,innerHeight:0}
const original=Object.getOwnPropertyDescriptors(globalThis)
try{
 for(const [k,value] of Object.entries(replace))
  Object.defineProperty(globalThis,k,{value,writable:true,configurable:true})
 const input=new Input({addEventListener:listen},()=>active)
 const key=(type,code)=>listeners[type].forEach(f=>f({code,preventDefault(){}}))
 active=true
 for(const shift of ['ShiftLeft','ShiftRight']){
  key('keydown','KeyW');key('keydown',shift)
  assert.deepEqual(input.walking(),[1,0,1])
  assert.deepEqual(input.take(),[],'running must not request boarding')
  key('keyup','KeyW');key('keyup',shift)
 }
 key('keydown','KeyW')
 key('keydown','KeyZ')
 assert.deepEqual(input.walking(),[.9,0,.72])
 key('keydown','KeyD')
 assert.ok(Math.abs(Math.hypot(...input.walking().slice(0,2))-.9)<1e-5)
 key('keyup','KeyD')
 key('keyup','KeyZ')
 key('keydown','Space')
 assert.deepEqual(input.walking(),[1,0,1,1])
 key('keydown','ShiftLeft')
 assert.deepEqual(input.walking(),[1,0,1,1,1])
 key('keyup','ShiftLeft')
 assert.deepEqual(input.walking(),[1,0,1,1])
 assert.deepEqual(input.take(),[])
 key('keyup','KeyW')
 key('keyup','Space')
 gamepad.axes[1]=-1;gamepad.buttons[7]={value:1}
 input.poll(1/60,0)
 assert.equal(input.walking()[3],1)
 gamepad.buttons[10]={value:1}
 input.poll(1/60,0)
 assert.equal(input.walking()[4],1)
 gamepad.buttons[10]=null
 gamepad.axes[1]=0
 input.poll(1/60,0)
 assert.equal(input.walking().some(Boolean),false,'RT alone must not move the player')
 gamepad.buttons[7]=null
 active=false
 key('keydown','ShiftLeft');key('keyup','ShiftLeft')
 assert.deepEqual(input.take(),['up'],'shifting still works while driving')
 for(const [a,run] of [[.6,0],[1,1],[0,0]]){
  gamepad.axes[1]=-a;input.poll(1/60,0);assert.equal(input.walking()[2],run)
 }
 for(const [w,h,em] of [[640,320,6],[844,390,8],[915,412,9],[1024,768,12]])for(const rot of [false,true]){
  input.o.rot=rot;globalThis.innerWidth=rot?h:w;globalThis.innerHeight=rot?w:h
  const make=(x,y,width,height)=>{
   const actions={},tags=new Set(),style={setProperty(k,v){this[k]=v}}
   return {style,tags,addEventListener(k,f){actions[k]=f},setPointerCapture(){},
    classList:{add:k=>tags.add(k),remove:(...keys)=>keys.forEach(k=>tags.delete(k)),
     toggle:(k,on)=>on?tags.add(k):tags.delete(k)},
    getBoundingClientRect(){return rot?{top:x,right:h-y,width:height,height:width}:
     {top:y,left:x,width,height}},
    do(k,u=0,v=0,pointerId=1){
     actions[k]({pointerId,pointerType:'touch',preventDefault(){},stopPropagation(){},
      clientX:rot?h-v:u,clientY:rot?u:v})
    }}
  }
  const left=make(0,h*.18,w/2,h*.82),right=make(w/2,h*.18,w/2,h*.82)
  left.firstElementChild=make(0,0,11*em,11*em)
  input.bindStroll(left,right)
  const board=make(3*em,h-14.3*em,11.6*em,11.6*em)
  board.firstElementChild=make(0,0,4.85*em,4.85*em)
  input.bindWalking(board)
  for(const [stick,x,y,r] of [[left,10*em,h*.68,5.5*em],[board,8.8*em,h-8.5*em,11.6*em*.34]]){
   for(const [dx,dy] of [[-1,0],[0,1]]){
    stick.do('pointerdown',x,y)
    stick.do('pointermove',x+r*dx,y+r*dy)
    assert.equal(input.walking()[3],undefined)
    stick.do('pointermove',dx?.14*r:x,dy?h-.14*r:y)
    assert.equal(input.walking()[4],1,'outermost pace before the bezel')
    assert.ok(Math.abs(input.walking()[0]+dy)<1e-5&&Math.abs(input.walking()[1]-dx)<1e-5)
    stick.do('pointerup')
   }
   for(const end of ['pointerup','pointercancel','lostpointercapture','blur']){
    stick.do('pointerdown',x,y)
    stick.do('pointermove',x,y-r*.6)
    const [f,s,j]=input.walking()
    assert.ok(Math.abs(f-.6)<.001&&Math.abs(s)<.001&&j===0)
    const read=(d)=>{
     stick.do('pointermove',x,y-d*r)
     return input.walking()
    }
    const slow=read(.82)
    assert.ok(Math.abs(slow[0]-.90)<.0001&&slow[2]===.72)
    assert.ok(stick.tags.has('running')&&!stick.tags.has('fast'))
    read(1)
    assert.ok(stick.tags.has('running')&&stick.tags.has('fast'))
    assert.equal(input.walking()[3],undefined)
    assert.equal(read(1.13)[3],undefined)
    assert.equal(read(1.72)[3],1)
    assert.ok(stick.tags.has('burst'))
    assert.equal(input.walking()[4],undefined)
    assert.equal(read(2.13)[4],1)
    assert.ok(stick.tags.has('sprint'))
    // Sweep down, preserving direction and crossing each band without
    // the old dead spot where a shorter throw meant a faster step.
    let last=read(2.15)
    for(let d=2.145;d>=.55;d-=.005){
     const q=read(d)
     for(const i of [0,2,3,4]){
      const drop=(last[i]||0)-(q[i]||0)
      assert.ok(drop>=-1e-8&&drop<.039)
     }
     last=q
    }
    read(2.14)
    assert.equal(input.walking()[2],1)
    stick.do('pointerdown',x,y,2)
    assert.equal(input.walking()[2],1)
    right.do('pointerdown',w*.67,y,3);right.do('pointermove',w*.71,y,3)
    assert.ok(input.looking()[0]>0)
    right.do('pointerup',0,0,3)
    assert.equal(input.walking()[4],1)
    if(end==='blur')listeners.blur.forEach(f=>f())
    else stick.do(end)
    assert.ok(!stick.tags.has('sprint')&&!stick.tags.has('running')&&!input.walking().some(Boolean))
   }
  }
 }
}finally{
 for(const k of Object.keys(replace)){
  if(original[k])Object.defineProperty(globalThis,k,original[k])
  else delete globalThis[k]
 }
}

// Check the audio delivered to the existing 3D bus, including the quiet
// case before the first user gesture has unlocked the audio context.
for(const offline of [true,false]){
 let seed=4141
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const s=new Sound()
 s.play=(key,{at,v,r})=>({key,at,v,r})
 const steps=new Footsteps(s,rand)
 steps.play({id:'tsubame',side:-1,force:1,pace:1,floor:'dry'},[0,0,0])
 assert.deepEqual(s.buf,{})
 let bytes=0
 s.ctx={createBuffer(channels,n,rate){
  assert.equal(channels,1)
  assert.ok(rate>=16000&&n<=rate*.57)
  const a=new Float32Array(n)
  bytes+=a.byteLength
  return {getChannelData:()=>a}
 }}
 const real=globalThis.fetch
 let calls=0
 try{
  globalThis.fetch=async url=>{
   calls++
   assert.equal(url.split('?')[0],'data/snd/steps.png')
   if(offline)throw new Error('offline')
   return new Response(readFileSync(new URL('../data/snd/steps.png',import.meta.url)))
  }
  const first=steps.prime()
  assert.equal(steps.prime(),first)
  const before=steps.play({id:'tsubame',side:-1,force:.7,pace:.4,floor:'dry'},[0,0,0])
  assert.ok(before.key in s.buf)
  await first
  assert.equal(calls,1)
  assert.equal(Boolean(steps.bank),!offline)
  assert.equal(before.key in s.buf,offline)
 }finally{globalThis.fetch=real}
 const recent=[]
 for(const floor of ['dry','wet','snow','mat']){
  const used=new Set()
  for(const id of ['tsubame','shihu','kitsune','mikado','rusa','okami']){
   for(let i=0;i<17;i++){
    const side=i%2?1:-1,at=[side*.1,-1,-2],force=.82,pace=i>7?1:0
    const p=steps.play({id,side,floor,force,pace},at)
    assert.equal(p.at,at)
    assert.ok(p.v>0&&p.v<.28&&p.r>.73&&p.r<1.36)
    assert.ok(p.key.startsWith('sole-'+floor+'-'))
    assert.ok(!recent.includes(p.key))
    recent.push(p.key)
    if(recent.length>3)recent.shift()
    used.add(p.key)
   }
  }
  assert.equal(used.size,7)
  const sig=new Set()
  for(const key of used){
   const a=s.buf[key].getChannelData(0)
   if(!offline){
    const [ptr,gain]=steps.bank.h.one[key]
    assert.deepEqual(a,s.decode(ptr,gain,steps.bank))
   }
   assert.ok(a.length<=.4*22050)
   const power=a.reduce((sum,x)=>sum+x*x,0)/a.length
   assert.ok(power>.0007&&a.every(x=>Math.abs(x)<.95))
   if(floor==='dry'&&!offline){
    // Keep the quieter heel AND the roll of the sole. The old bank
    // put most of the energy into a single 20 ms thud.
    const heel=a.subarray(0,Math.round(.023*22050))
    const share=heel.reduce((sum,x)=>sum+x*x,0)/(power*a.length)
    assert.ok(share>.3&&share<.67&&a.every(x=>Math.abs(x)<.57),key)
   }
   assert.ok(Math.abs(a[0])+Math.abs(a.at(-1))<.00001)
   sig.add(a[540])
  }
  assert.equal(sig.size,7)
 }
 for(const cue of ['rise','seat']){
  const at=[-.2,.4,-1.7],p=steps.fabric(cue,at)
  if(offline)assert.equal(p,undefined)
  else{
   assert.equal(p.at,at)
   assert.ok(p.v<.15&&p.r>.95&&p.r<1.05)
   assert.equal(p.key,'cloth-'+cue)
   const a=s.buf[p.key].getChannelData(0)
   assert.ok(a.length>22050*.44&&a.every(x=>Math.abs(x)<.95))
   assert.ok(a.reduce((sum,x)=>sum+x*x,0)/a.length>.001)
   assert.ok(Math.abs(a[0])+Math.abs(a.at(-1))<.00001)
  }
 }
 assert.ok(bytes<840000)
}

// The car remains reachable throughout the 5.5–30 metre gap. The
// moving player can also stop before the door sequence takes control.
{
 const nodes={'.fin b':{},'.fcar span':{},'.fcar i':{style:{}},'.fmail':{firstElementChild:{}},'.fwear':{}}
 const foot={dataset:{},classList:{toggle(){}},querySelector:key=>nodes[key]}
 const view={s:{foot}},pos={x:0,z:0}
 const state={world:(x,z)=>({x,z}),cy:0,start:pos,pos}
 for(const [far,extra,st,label] of [
  [5.49,{},'near','上車'],[5.5,{},'mid','跑回車邊'],[29.99,{},'mid','跑回車邊'],
  [30,{},'far','直接回車上'],[9,{auto:true},'auto','停下'],
  [3,{auto:true},'auto','停下'],[2,{auto:true,enter:true},'busy','跳過'],
  [2,{},'near','上車'],[2,{leaving:true},'busy','跳過']
 ]){
  UI.prototype.footHint.call(view,{...state,far,...extra})
  assert.equal(foot.dataset.input,'touch')
  assert.equal(foot.dataset.st,st)
  assert.equal(nodes['.fin b'].textContent,label)
 }
 for(const kind of ['key','pad','touch']){
  UI.prototype.footHint.call(view,{...state,far:10},kind)
  assert.equal(foot.dataset.input,kind)
  const bag=nodes['.fmail']
  assert.ok(bag.hidden)
  for(const stowed of [false,true]){
   UI.prototype.footHint.call(view,{...state,far:3,mail:{available:true,stowed}},kind)
   assert.ok(!bag.hidden)
   assert.equal(bag.firstElementChild.textContent,(kind==='touch'?'':'B　')+(stowed?'取回報袋':'放到副駕'))
  }
 }
}
