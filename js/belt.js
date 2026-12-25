// The belt of cloud on 阿里山公路. The fog itself is in glsl.js; here the light follows the eye: full sun above the clouds, a soft white dusk inside, broken sun below
import * as T from '../lib/three.module.min.js';
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
export class Belt{
 constructor(v){this.v=v;this.on=null;/** how deep in the cloud we are, 0..1: lamps go on, birds go quiet */this.murk=0;this.ex=1;this.f=1;this.sun=new T.Vector3();this.sh=Array.from({length:9},()=>new T.Vector3());}
 /** a new hour: remember its full light */
 set(P){const s=this.v.sh;this.on=P.lay?P:null;this.murk=0;this.ex=this.f=1;this.sun.copy(s.uSunCol.value);s.uSH.value.forEach((q,i)=>this.sh[i].copy(q));this.last=1;}
 /** y: height of the eye. true when the light has changed enough for a new picture of the sky */
 step(y){const P=this.on,s=this.v.sh;if(!P)return false;const[lo,hi]=P.lay,S=P.sea,under=ss(lo+10,lo-22,y),deep=ss(hi+5,hi-22,y)*(1-under);this.murk=deep;s.uLayC.value.w=S[0]>hi+200?1:ss(S[0]+S[1],S[0]-S[1]*.5,y);
  const q=P.laySun||[.16,.80],f=this.f=1-(1-q[0])*deep-(1-q[1])*under;s.uSunCol.value.copy(this.sun).multiplyScalar(f);const a=1+(P.layAmb??.12)*deep;s.uSH.value.forEach((v,i)=>v.copy(this.sh[i]).multiplyScalar(i?a*(1-.45*deep):a));this.ex=1+(P.layExp??.10)*deep;
  if(Math.abs(f-this.last)>.09){this.last=f;return true;}return false;}}
