import {parsePack} from './pack.js'
import {growCut} from './driver-cut.js'

// Keeping the encoded mesh alongside the decoded mesh doubles its cost on
// small phones. Expand each stream back into its own slot in the CAST file.
// The slot and type are unchanged, only the predictor is removed.
export function expandDriver(buffer){
 const view=new DataView(buffer)
 const {h,get}=parsePack(buffer)
 const size=view.getUint32(4,true)
 const bytes=new Uint8Array(buffer,8+size)
 let changed=false
 for(const section of [h.face,h.body]){
  for(const spec of Object.values(section)){
   if(!Array.isArray(spec)||typeof spec[0]!=='string'||!spec[3])continue
   const a=get(spec)
   bytes.set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),spec[1])
   spec.length=3
   changed=true
  }
 }
 if(changed){
  const text=new TextEncoder().encode(JSON.stringify(h))
  if(text.length>size)throw Error('CAST header size')
  const header=new Uint8Array(buffer,8,size)
  header.set(text)
  header.fill(32,text.length)
 }
 return buffer
}
async function inflate(bytes){
 if(new Uint8Array(bytes)[0]!==31)return bytes
 const data=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(data).arrayBuffer()
}

if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=async({data:{key,bytes,prepare}})=>{
  try{
   const buffer=expandDriver(await inflate(bytes))
   const transfer=[buffer]
   let cut
   if(prepare){
    const {h,get}=parsePack(buffer)
    cut=growCut(h.driver,h.face,get)
    if(cut){
     transfer.push(cut.index.buffer,cut.data.wisps.buffer)
     for(const attr of Object.values(cut.out))transfer.push(attr.buffer)
    }
   }
   self.postMessage({key,buffer,cut},transfer)
  }catch{
   self.postMessage({key})
  }
 }
}

// A single short-lived decoder serves both cars. Keep the original bytes
// for local recovery on old WebViews or if the module request is blocked.
let worker,idle,disabled=false,serial=0
const waiting=new Map()
function close(){
 clearTimeout(idle)
 worker?.terminate()
 worker=null
}
function fallback(){
 disabled=true
 close()
 for(const done of waiting.values())done(null)
 waiting.clear()
}
function offload(bytes,prepare){
 if(disabled||typeof Worker==='undefined')return null
 clearTimeout(idle)
 if(!worker){
  const url=new URL('./actor-stream.js',import.meta.url)
  url.search=new URL(import.meta.url).search
  worker=new Worker(url,{type:'module',name:'driver-mesh'})
  worker.onmessage=({data:{key,buffer,cut}})=>{
   waiting.get(key)?.(buffer?{buffer,cut}:null)
   waiting.delete(key)
   if(!waiting.size)idle=setTimeout(close,8000)
  }
  worker.onmessageerror=fallback
  worker.onerror=e=>{e.preventDefault();fallback()}
 }
 return new Promise(resolve=>{
  const key=++serial
  const timer=setTimeout(fallback,4500)
  waiting.set(key,result=>{clearTimeout(timer);resolve(result)})
  worker.postMessage({key,bytes,prepare})
 })
}
export async function openDriver(bytes,prepare=false){
 try{
  const result=await offload(bytes,prepare)
  if(result)return prepare?result:result.buffer
 }catch{fallback()}
 const buffer=await inflate(bytes)
 return prepare?{buffer}:buffer
}
