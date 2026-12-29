// Both the module worker and the fallback must render exactly the same rig.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {parsePack} from '../js/pack.js'
import {expandDriver,openDriver} from '../js/actor-stream.js'
import {decodeActor} from '../js/driver-model.js'
import {growCut} from '../js/driver-cut.js'

const ids=['tsubame','shihu','kitsune','mikado','rusa','okami']
const get=id=>readFileSync(new URL('../data/drivers/'+id+'.bin',import.meta.url))
const transfer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
for(const id of ids){
 const bytes=get(id)
 const original=transfer(gunzipSync(bytes))
 const sync=decodeActor(id,original)
 const expanded=expandDriver(original.slice(0))
 // The fitted sleeve uses the decoded body in place. Give each
 // simulated consumer its own transfer, as the worker does.
 const workerBytes=expanded.slice(0)
 const restored=decodeActor(id,expanded)
 assert.equal(expandDriver(expanded),expanded)
 const {h,get:stream}=parsePack(expanded)
 const source=parsePack(workerBytes)
 const cut=growCut(id,source.h.face,source.get)
 const cooked=decodeActor(id,workerBytes,cut)
 assert.ok(cut.data.cuts>0)
 assert.deepEqual(cooked.face.userData,restored.face.userData)
 assert.deepEqual(cooked.face.index.array,restored.face.index.array)
 for(const section of ['face','body']){
  const a=sync[section],b=restored[section]
  assert.deepEqual(a.index.array,b.index.array)
  for(const [name,attribute] of Object.entries(a.attributes)){
   assert.deepEqual(attribute.array,b.attributes[name].array)
   assert.deepEqual(attribute.array,cooked[section].attributes[name].array)
   // The four hair attributes are swept after decoding. Verify their
   // channels independently of every original, in-place CAST stream.
   const generated=section==='face'&&['hairInk','strand','lockWeight','bundle'].includes(name)
   if(generated){
    assert.equal(attribute.count,a.attributes.position.count)
    assert.equal(attribute.normalized,name!=='bundle')
    assert.ok(attribute.array instanceof Uint8Array)
    assert.notEqual(attribute.array.buffer,expanded)
    assert.equal(cooked.face.attributes[name].array,cut.out[name])
   }else assert.equal(stream(h[section][name]).buffer,expanded)
  }
 }
 assert.deepEqual(sync.h.seat,h.seat)
 assert.deepEqual(sync.joints,restored.joints)
 assert.deepEqual(await openDriver(transfer(bytes)),original)
}
const keep=globalThis.Worker
try{
 let starts=0
 globalThis.Worker=class{
  constructor(){starts++}
  postMessage(){
   queueMicrotask(()=>this.onerror({preventDefault(){}}))
  }
  terminate(){}
 }
 const pair=['tsubame','shihu']
 const files=await Promise.all(pair.map(id=>openDriver(transfer(get(id)))))
 for(const [i,data] of files.entries())assert.equal(decodeActor(pair[i],data).id,pair[i])
 assert.equal(starts,1)
 assert.equal(decodeActor('rusa',await openDriver(transfer(get('rusa')))).id,'rusa')
 assert.equal(starts,1)
}finally{
 if(keep)globalThis.Worker=keep
 else delete globalThis.Worker
}
console.log('Six identical driver meshes, simultaneous fallback, no worker retry loop')
