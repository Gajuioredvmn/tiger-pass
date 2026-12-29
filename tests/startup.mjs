// Run the same inline fallback that works before any external JS is available.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {UI} from '../js/ui.js'

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const script=html.match(/<script id="startup-check">([\s\S]*?)<\/script>/)[1]
assert.match(html,/<script type="module" id="entry" src="js\/main\.js\?v=[a-f0-9]+">/)
function tab({offline=false,hidden=false,webgl=true,blocked=false,hasLoad=true}={}){
 const saved=new Map(),reads={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)}
 function start(){
  const job={reloads:0},button={hidden:true},status={}
  const panel=new EventTarget()
  Object.assign(panel,{hidden:false,classList:{toggle(){}},querySelector:q=>q==='p'?status:button})
  const entry=new EventTarget(),window={}
  const document={hidden,createElement:()=>({getContext:()=>webgl}),getElementById:id=>(
   {entry,startup:panel,load:hasLoad}[id])}
  const navigator={onLine:!offline}
  runInNewContext(script,{
   window,document,navigator,
   get sessionStorage(){if(blocked)throw Error('denied');return reads},
   location:{reload(){job.reloads++}},
   setTimeout:fn=>(job.next=fn),clearTimeout:()=>{job.next=null}
  })
  return Object.assign(job,{panel,button,window,status,navigator,document,
   fire:k=>entry.dispatchEvent(new Event(k)),advance:()=>job.next?.(),
   assets:()=>panel.dispatchEvent(new Event('assets-failed'))})
 }
 return start
}
const open=tab()
const first=open()
first.fire('error')
assert.match(first.status.textContent,/重新連線/)
assert.equal(first.button.hidden,true)
first.advance()
assert.equal(first.reloads,1)
const second=open()
second.fire('error')
second.advance()
assert.equal(second.reloads,0)
assert.equal(second.button.hidden,false)
second.button.onclick()
assert.equal(second.reloads,1)
const ok=open()
ok.fire('load')
assert.equal(ok.panel.hidden,true)
ok.window.READY=1
ok.fire('error')
ok.assets()
ok.advance()
assert.equal(ok.panel.hidden,true)
assert.equal(ok.reloads,0)
const fresh=open()
fresh.fire('error')
fresh.advance()
assert.equal(fresh.reloads,1)
for(const options of [{blocked:true},{offline:true},{hidden:true},{webgl:false}]){
 const page=tab(options)()
 page.fire('error')
 page.advance()
 assert.equal(page.reloads,0)
 assert.equal(page.button.hidden,false)
 if(options.offline)assert.match(page.status.textContent,/離線/)
 if(options.webgl===false)assert.match(page.status.textContent,/WebGL 2/)
}
for(const pause of [p=>p.document.hidden=true,p=>p.navigator.onLine=false,p=>p.window.READY=1]){
 const page=tab()()
 page.fire('error')
 pause(page)
 page.advance()
 assert.equal(page.reloads,0)
}
for(const when of ['early','late','noUI']){
 const page=tab({hasLoad:when!=='noUI'})()
 if(when==='early')page.assets()
 page.fire('load')
 if(when==='late')page.assets()
 page.advance()
 assert.equal(page.panel.hidden,false)
 assert.equal(page.button.hidden,false)
 assert.equal(page.reloads,0)
}
const els={'.pc':{},'.ln':{},'.bar i':{style:{}},'i':{style:{}}}
for(const [p,pct] of [[0,0],[.37,37],[.995,99.5],[1.01,100],[-.1,0]]){
 UI.prototype.prog.call({l:{querySelector:k=>els[k]}},p,'載入中')
 assert.equal(els['.pc'].textContent,Math.round(pct))
 assert.equal(els['.ln'].textContent,'載入中')
 assert.equal(els['.bar i'].style.left,pct+'%')
 assert.equal(els.i.style.left,undefined)
}
console.log('Startup retries once. Offline, blocked storage, no WebGL, interrupted loads and progress passed.')
