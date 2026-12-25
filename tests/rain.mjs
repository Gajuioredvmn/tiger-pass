import assert from 'node:assert/strict'
import {Sound} from '../js/audio.js'

// A slow frame crossing a sweep boundary must start at the current blade position.
const sound=new Sound()
const starts=[],levels=[]
sound.ctx={currentTime:3,createBufferSource:()=>({
 playbackRate:{setTargetAtTime(){}},connect(){},stop(){},start(t,offset){starts.push(offset)}
})}
sound.rainMix=Array.from({length:4},(_,i)=>({
 gain:{gain:{setTargetAtTime(v){levels[i]=v}}},buf:{duration:i===3?1/.79:6.75}
}))
const weather={x:.8,y:0,z:20},inside={value:1},cars=[{water:0},{water:1}]
const game={v:{post:{U:{weather:{value:weather},inside}},cars},state:'race'}
sound.rainSound(game,true)
assert.equal(starts.length,4)
const dryLane=levels[2]
weather.y=1.4
game.state='replay'
game.rf=1
sound.rainSound(game,true)
assert.equal(starts.length,5)
assert.ok(Math.abs(starts[4]-(1.4-1/.79))<1e-6)
assert.ok(levels[2]>dryLane)
inside.value=0
sound.rainSound(game,true)
assert.equal(levels[3],0)
weather.x=0
sound.rainSound(game,true)
assert.ok(sound.rainMix.every(l=>!l.src))
assert.deepEqual(levels,[0,0,0,0])

// The mechanical assembly and the wet-glass pass use the same sweep clock.
import {makeWipers,wiperMotion,WIPE} from '../js/fx.js'
import * as T from '../lib/three.module.min.js'
const middle=(.055+WIPE.up)/2
for(const [phase,angle] of [[0,.055],[.25,middle],[.5,WIPE.up],[.75,middle],[1,.055]]){
 const [a,lip,jitter]=wiperMotion(phase/.79)
 assert.ok(Math.abs(a-angle)<1e-6)
 assert.ok(Math.abs(jitter)<.005)
 if(phase===.25||phase===.75)assert.equal(Math.sign(lip),phase===.25?1:-1)
}
const motion=new T.Vector3(...wiperMotion(.31))
makeWipers()({render(mesh){
 assert.equal(mesh.count,2)
 assert.ok(mesh.material.uniforms.motion.value.equals(motion))
 mesh.geometry.computeBoundingBox()
 assert.ok(mesh.geometry.boundingBox.max.z>.05)
 assert.ok(mesh.geometry.boundingBox.max.x<.68)
}},null,new T.Matrix4(),motion,1)
