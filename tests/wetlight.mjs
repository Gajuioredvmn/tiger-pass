// A rainy day keeps no sunshine: every hour of every road has a version under a closed sky, and a dry day afterwards is as it was.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {TOD,wet,makeSky} from '../js/sky.js'
import {sharedUniforms,applyTOD} from '../js/env.js'
import {TRACKS} from '../js/tracks.js'
const at=f=>new URL('../'+f,import.meta.url),info=JSON.parse(readFileSync(at('data/sky.json')))
assert.ok(info.rain&&info.rain.sh.length===9,'the closed sky has no light')
assert.ok(existsSync(at('tex/sky_rain.webp')),'the closed sky has no picture')
const sh=sharedUniforms(),sky=makeSky(sh)
const post={U:Object.fromEntries(['expo','bl','sat','con'].map(k=>[k,{value:0}]).concat(['lift','tint'].map(k=>[k,{value:{fromArray(a){this.a=[...a]}}}])))}
const lm={day:'d',dusk:'u',night:'n'},texs={day:1,dusk:2,night:3,lm}
const up=()=>{const s=sh.uSH.value;return s[0].y*.282095+s[1].y*.488603},side=()=>sh.uSH.value[0].y*.282095
const seen=()=>JSON.stringify([sh.uSunCol.value,sh.uSH.value,sh.uFog.value,sh.uFogA.value,sh.uNight.value,sh.uCast.value,sky.U.uSkyT.value,sky.U.uSkyC.value,sky.U.uDisc.value,sky.U.uStar.value,sh.uLMs.value,post.U.expo.value])
let n=0
for(const[id,K]of Object.entries(TRACKS))for(const h of K.hours||['day','dusk','night']){
 const k=K.tod&&K.tod[h],p=k?{...TOD[k.base||h],...k}:TOD[h],w=wet(p)
 for(const q in p)assert.notEqual(w[q],undefined,`${id} ${h}: ${q} is missing in the rain`)
 assert.ok(w.sunI<=p.sunI*.11,'the sun still shines in the rain')
 assert.ok(w.lamp>=p.lamp&&w.night>=p.night&&w.emis>=p.emis,'lamps go out when it rains')
 assert.ok(!w.shaft&&!w.moon&&!w.shift,'no beams, no moon behind a closed sky')
 applyTOD(h,sh,sky,post,info,texs,K);const dry=seen(),bright=sh.uSunCol.value.length()
 // until the photograph has come the clouds are drawn over the dry sky
 applyTOD(h,sh,sky,post,info,texs,K,true);assert.equal(sky.U.uDeck.value,0);assert.equal(sky.U.uSkyT.value,texs[p.sky])
 applyTOD(h,sh,sky,post,info,{...texs,rain:9},K,true)
 assert.equal(sky.U.uDeck.value,1);assert.equal(sky.U.uSkyT.value,9);assert.equal(sh.uCast.value,1);assert.equal(sh.uLMs.value,lm[p.sky])
 assert.ok(sh.uSunCol.value.length()<bright*.13&&sky.U.uDisc.value.w===0&&sky.U.uStar.value===0)
 assert.ok(up()>side()*1.5,'under clouds the light comes from above')
 applyTOD(h,sh,sky,post,info,{...texs,rain:9},K);assert.equal(seen(),dry,`${id} ${h}: the rain leaves traces`)
 assert.ok(existsSync(at(`data/sel/${id}_${h}_r.webp`)),`no picture of ${id} ${h} in the rain`);n++
}
assert.equal(n,23)
console.log('wet light ok',n)
