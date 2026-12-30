// Shared uniforms + time-of-day switching
import * as T from '../lib/three.module.min.js';
import {TOD,dirOf,wet} from './sky.js';
import {trackSky} from './daylight.js'
export function sharedUniforms(){const v=x=>({value:x});const m2=()=>[new T.Matrix4(),new T.Matrix4()],v2=()=>[new T.Vector4(),new T.Vector4()];
 return{uTracks:v(Array.from({length:12},()=>new T.Vector4(0,0,-10,0))),uWeather:v(new T.Vector2()),/* which way it blows (x, z), how hard at this moment, how far it has blown */uWind:v(new T.Vector4(1,0,0,0)),/* where the water stands in a typhoon, how deep */uFlood:v(new T.Vector4(-999,-999,-999,-999)),uFloodK:v(0),/* the sea in a typhoon: how much higher it stands, how rough it is, how far it comes up the beach */uSwell:v(new T.Vector4()),uTide:v(new T.Vector2()),uHail:v(new T.Vector4(0,0,1,0)),uVeil:v(new T.Vector4()),uRain:v(0),uRange:v(new T.Vector4(620,1300,950,950)),uSunDir:v(new T.Vector3(0,1,0)),uSunCol:v(new T.Vector3()),uSH:v(Array.from({length:9},()=>new T.Vector3())),uLmSel:v(new T.Vector4(1,0,0,0)),uLampK:v(new T.Vector3()),uTk:v(new T.Vector4(1690,1996,1/4500,1/1024)),uTs:v(new T.Vector4(74,4400,1,1)),uSnow:v(0),uFrost:v(0),uCast:v(0),uNight:v(0),uTime:v(0),uEmis:v(0),uWetK:v(0),
  uFog:v(new T.Vector4()),uFogA:v(new T.Vector3()),uFogB:v(new T.Vector3()),uFogS:v(new T.Vector3()),uSea:v(new T.Vector4()),uLay:v(new T.Vector4(0,1,1,0)),uLayC:v(new T.Vector4()),uSeaA:v(new T.Vector3()),uSeaS:v(new T.Vector3()),uSeaT:v(null),uDap:v(null),uHM:v(m2()),uHP:v(v2()),uHC:v(v2()),uTailP:v(v2()),uTailK:v(new T.Vector4()),uBea:v(new T.Vector4()),uFir:v(new T.Vector4()),/* fireworks (fireworks.js, glsl.js) */uFwP:v([0,1,2].map(()=>new T.Vector4(0,900,0,1))),uFwC:v([0,1,2].map(()=>new T.Vector4())),uFwK:v(0),uEve:v(0),uTerrace:v(new T.Vector4()),uFwM:v(m2()),uFwS:v(new T.Vector4(0,1/3,1,4.25)),uRift:v(new T.Vector4()),uBeaD:v(new T.Vector2(1,0)),uCookie:v(null),uLMs:v(null),uLMa:v(null),uLM2:v(null),uShM:v([...m2(),new T.Matrix4()]),uShT:v(null),uCarN:v(new T.Vector2(2,.5)),uBlob:v([0,1,2].map(()=>new T.Vector4(0,-999,0,0))),uBlobF:v([...v2(),new T.Vector4()]),uContact:v(Array.from({length:12},()=>new T.Vector4(0,0,0,0)))};}
const lerp=(a,b,k)=>typeof a==='number'&&typeof b==='number'?a+(b-a)*k:Array.isArray(a)&&Array.isArray(b)?a.map((v,i)=>lerp(v,b[i]??v,k)):a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)?blend(a,b,k):k<.5?a:b;
const blend=(a,b,k)=>{const o={...a};for(const q in b)o[q]=q in a?lerp(a[q],b[q],k):b[q];return o;};
/** an hour with everything filled in. k: how far the sky has closed, 0 open, 1 rain; between the two every number lies between the two */
export function hourOf(name,kit,k=0){const k0=kit&&kit.tod[name],b=k0?{...TOD[k0.base||name],...k0}:TOD[name],a={lamps:kit&&kit.tod.night&&kit.tod.night.lamp,haze:0,moon:0,gal:0,air:1,snow:0,lay:null,layC:null,shaft:name==='dusk'?.55:.14,...b};if(k<=0)return{p:a,a,b:null};const c=wet(a);return{p:k>=1?c:{...lerp(a,c,k),sky:a.sky,hour:a.hour||a.sky,lay:a.lay&&c.lay?lerp(a.lay,c.lay,k):a.lay},a,b:c};}
const c=(a,k=1)=>new T.Vector3(a[0]*k,a[1]*k,a[2]*k),L=(x,kx,y,ky)=>x.clone().multiplyScalar(kx).addScaledVector(y,ky);
/** the light that falls from one photograph. Its sun sits at our azimuth: the nine numbers (computed in the space of the picture) turn about y by the same angle */
function skyLight(p,i){const rot=i.sun[0]-(((p.az%360)+360)%360)/360,a=rot*2*Math.PI,ca=Math.cos(a),sa=Math.sin(a),sT=p.shT||[1,1,1],s=i.sh.map(x=>c(x.map((q,j)=>q*sT[j]),p.shK));
 // band-2 zonal part about y kept, tesseral part rotated (z-up formulas are mapped to our y-up set)
 return{rot,o:[s[0],s[1],L(s[2],ca,s[3],-sa),L(s[3],ca,s[2],sa),L(s[4],ca,s[5],sa),L(s[5],ca,s[4],-sa),s[6],s[7],s[8]]};}
// Mix two complete moments after applying cloud cover to each. A wet
// sunset and a wet night have different skies, haze and lamp intensities.
function illumination(state,info,k,sun){
 const {a,b}=state
 // The amber panorama has a bright spot. Keep that spot behind the
 // actual disc at dawn and sunset. Do not revolve all the clouds when
 // the noon sun is nearly overhead, or spin the rain through twilight.
 const edge=sun&&a.sky==='dusk'
 const A=skyLight(edge?{...a,az:sun.sunAz*180/Math.PI}:a,info[a.sky])
 const B=b&&skyLight(sun?{...b,az:94}:b,info[b.sky])
 A.shift=edge?T.MathUtils.clamp(Math.asin(sun.solar.y)*180/Math.PI-info[a.sky].sun[1],-3,6):a.shift
 // Fade the baked glow before the sun leaves the horizon panorama.
 // This also changes what the panels and glass reflect.
 A.gain=a.skyK*(edge?.21+.79*T.MathUtils.smoothstep(sun.solar.y,-.1,.035):1)
 if(B)for(let i=0;i<9;i++)A.o[i].lerp(B.o[i],k)
 return A
}
export function applyTOD(name,sh,sky,post,skyInfo,texs,kit,k,sun=null){
 k=k===true?1:+k||0
 const first=sun?.from||name,last=sun?.to||name,f=sun?.weight||0
 const before=hourOf(first,kit,k),after=f?hourOf(last,kit,k):before
 const {a}=before,a2=after.a
 const p=f?lerp(before.p,after.p,f):{...before.p}
 const A=illumination(before,skyInfo,k,sun),A2=f?illumination(after,skyInfo,k,sun):A
 const night=(first==='night'?1-f:0)+(last==='night'?f:0)
 if(sun){
  p.az=sun.az*180/Math.PI
  p.el=sun.el*180/Math.PI
  const strength=(hour,source)=>source.sunI*(hour==='night'?sun.moonlight:sun.direct)
  p.sunI=lerp(strength(first,before.p),strength(last,after.p),f)
  // Prevent a bright reflection running across the sea at twilight.
  const glint=Math.min(1,sun.direct+sun.moonlight*night)
  p.sS=p.sS.map(x=>x*glint)
  p.fS=p.fS.map(x=>x*glint)
 }
 sh.uSunDir.value.copy(dirOf(p.az,p.el));sh.uSunCol.value.copy(c(p.sun,p.sunI))
 const o=sh.uSH.value
 for(let i=0;i<9;i++)o[i].copy(A.o[i]).lerp(A2.o[i],f)
 sh.uLmSel.value.fromArray(p.lm)
 sh.uLampK.value.set(1,1,1).multiplyScalar(9*p.lamp)
 sh.uNight.value=p.night;sh.uEmis.value=p.emis
 sh.uFog.value.fromArray(p.fog);sh.uFogA.value.fromArray(p.fA);sh.uFogB.value.fromArray(p.fB)
 sh.uFogS.value.fromArray(p.fS);sh.uSea.value.fromArray(p.sea)
 sh.uSeaA.value.fromArray(p.sA);sh.uSeaS.value.fromArray(p.sS)
 sh.uLay.value.fromArray(p.lay||[0,1,1,0]);sh.uLayC.value.set(...(p.layC||[0,0,0]),0)
 if(texs.lm)sh.uLMs.value=texs.lm[p.hour||p.sky]
 sh.uCast.value=k;sh.uSnow.value=p.snow||0;sh.uTs.value.w=p.air??1

 const U=sky.U,texture=x=>texs.own?.[x.sky]||texs[x.sky]||texs[x.hour]
 U.uSkyA.value=texture(a);U.uRA.value=A.rot;U.uKA.value=A.gain;U.uSA.value=A.shift
 U.uSkyC.value.fromArray(a.skyC||[1,1,1])
 const skyMix=sun&&first!==last?(first==='night'?f*f:last==='night'?1-(1-f)**2:f):f
 U.uSkyNext.value=texture(a2);U.uNext.value.set(A2.rot,A2.gain,A2.shift,skyMix)
 U.uTintNext.value.fromArray(a2.skyC||[1,1,1])
 U.uGal.value=a.gal+(a2.gal-a.gal)*f
 U.uMoon.value=night?(first==='night'?a:a2).moon:0
 U.uStar.value=k<1?night:0
 if(k<1){
  const disc=lerp(a.sun,a2.sun,f)
  U.uDisc.value.set(...disc,1-T.MathUtils.smoothstep(night,0,.54))
 }else U.uDisc.value.set(0,0,0,0)
 if(sun)trackSky(U,sun,k)
 else{
  U.uSolar.value.copy(sh.uSunDir.value)
  U.uLuna.value.copy(sh.uSunDir.value)
  U.uStarTurn.value.set(1,0,0,1)
 }
 U.uHaze.value=p.haze||0
 U.uWk.value=k;U.uDeck.value=before.b&&!texs.rain?0:1
 if(before.b){
  const over=f?lerp(before.b,after.b,f):before.b
  U.uSkyB.value=texs.rain||U.uSkyA.value
  U.uRB.value=skyInfo[over.sky].sun[0]-(sun?94:p.az)/360
  U.uKB.value=over.skyK;U.uCB.value.fromArray(over.skyC||[1,1,1])
 }else U.uSkyB.value=U.uSkyA.value
 const closed=k>.5&&before.b
 U.uSkyT.value=closed?U.uSkyB.value:U.uSkyA.value
 U.uSkyR.value=closed?U.uRB.value:A.rot;U.uSkyK.value=closed?U.uKB.value:A.gain
 U.uShift.value=closed?0:A.shift
 const g=p.grade,V=post.U
 V.expo.value=p.exp;V.bl.value=p.bloom;V.sat.value=g.sat;V.con.value=g.con
 V.lift.value.fromArray(g.lift);V.tint.value.fromArray(g.tint)
 return p
}
