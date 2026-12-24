// Shared uniforms + time-of-day switching
import * as T from '../lib/three.module.min.js';
import {TOD,dirOf} from './sky.js';
export function sharedUniforms(){const v=x=>({value:x});const m2=()=>[new T.Matrix4(),new T.Matrix4()],v2=()=>[new T.Vector4(),new T.Vector4()];
 return{uRange:v(new T.Vector4(620,1300,950,950)),uSunDir:v(new T.Vector3(0,1,0)),uSunCol:v(new T.Vector3()),uSH:v(Array.from({length:9},()=>new T.Vector3())),uLmSel:v(new T.Vector4(1,0,0,0)),uLampK:v(new T.Vector3()),uTk:v(new T.Vector4(1690,1996,1/4500,1/1024)),uTs:v(new T.Vector4(74,4400,1,1)),uSnow:v(0),uNight:v(0),uTime:v(0),uEmis:v(0),uWetK:v(0),
  uFog:v(new T.Vector4()),uFogA:v(new T.Vector3()),uFogB:v(new T.Vector3()),uFogS:v(new T.Vector3()),uSea:v(new T.Vector4()),uSeaA:v(new T.Vector3()),uSeaS:v(new T.Vector3()),uSeaT:v(null),uDap:v(null),uHM:v(m2()),uHP:v(v2()),uHC:v(v2()),uTailP:v(v2()),uTailK:v(new T.Vector4()),uCookie:v(null),uLMs:v(null),uLMa:v(null),uLM2:v(null),uShM:v(m2()),uShT:v(null),uBlob:v([new T.Vector4(0,-999,0,0),new T.Vector4(0,-999,0,0)]),uBlobF:v(v2()),uContact:v(Array.from({length:8},()=>new T.Vector4(0,0,0,0)))};}
export function applyTOD(name,sh,sky,post,skyInfo,texs,kit){const k0=kit&&kit.tod[name],p=k0?{...TOD[k0.base||name],...k0}:TOD[name],i=skyInfo[p.sky];const c=(a,k=1)=>new T.Vector3(a[0]*k,a[1]*k,a[2]*k);sh.uSunDir.value.copy(dirOf(p.az,p.el));sh.uSunCol.value.copy(c(p.sun,p.sunI));
 // the panorama is rotated so its sun sits at our azimuth; SH (computed in panorama space) is rotated about y by the same angle
 const rot=i.sun[0]-(((p.az%360)+360)%360)/360;const a=rot*2*Math.PI,ca=Math.cos(a),sa=Math.sin(a);const s=i.sh.map(x=>c(x,p.shK));const o=sh.uSH.value;const L=(x,kx,y,ky)=>x.clone().multiplyScalar(kx).addScaledVector(y,ky);
 o[0].copy(s[0]);o[1].copy(s[1]);o[3].copy(L(s[3],ca,s[2],sa));o[2].copy(L(s[2],ca,s[3],-sa));o[4].copy(L(s[4],ca,s[5],sa));o[5].copy(L(s[5],ca,s[4],-sa));
 // band-2 zonal part about y kept, tesseral part rotated (z-up formulas are mapped to our y-up set)
 o[6].copy(s[6]);o[7].copy(s[7]);o[8].copy(s[8]);
 sh.uLmSel.value.fromArray(p.lm);sh.uLampK.value.set(1,1,1).multiplyScalar(9*p.lamp);sh.uNight.value=p.night;sh.uEmis.value=p.emis;sh.uFog.value.fromArray(p.fog);sh.uFogA.value.copy(c(p.fA));sh.uFogB.value.copy(c(p.fB));sh.uFogS.value.copy(c(p.fS));sh.uSea.value.fromArray(p.sea);sh.uSeaA.value.copy(c(p.sA));sh.uSeaS.value.copy(c(p.sS));
 if(texs.lm)sh.uLMs.value=texs.lm[p.sky];sky.U.uSkyT.value=texs.own&&texs.own[p.sky]||texs[p.sky];sky.U.uGal.value=p.gal||0;sky.U.uSkyR.value=rot;sh.uSnow.value=p.snow||0;sh.uTs.value.w=p.air??1;sky.U.uHaze.value=p.haze||0;sky.U.uMoon.value=p.moon||0;sky.U.uSkyK.value=p.skyK;sky.U.uShift.value=p.shift;sky.U.uStar.value=name==='night'?1:0;sky.U.uDisc.value.set(p.sun[0],p.sun[1],p.sun[2],name==='night'?0:1);
 const g=p.grade,U=post.U;U.expo.value=p.exp;U.bl.value=p.bloom;U.sat.value=g.sat;U.con.value=g.con;U.lift.value.fromArray(g.lift);U.tint.value.fromArray(g.tint);return p;}
