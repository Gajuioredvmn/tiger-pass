// 阿里山小火車開進市區：車子跟山上那一列是同一種（車頭永遠在下坡那一端，上山是用推的），照平交道的時鐘跑
// The mountain train where it runs through the town. Railway (railway.js) says where its nose is; this draws it, with the engine always at the lower end, as on the real line.
import {Train} from './train.js'
/** metres from buffer to buffer: an engine and four coaches */
export const HILL=47.1
const NONE={cone(){},glow(){}}
export class HillTrain{
 /** o: {pk the bodies, sh, tex}; P: the line, [x,y,z] after each other, from the town up to the mountains */
 constructor(o,P){let L=0;const c=[0],Q=P.slice().reverse();for(let i=1;i<Q.length;i++)c.push(L+=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][2]-Q[i-1][2]))
  const n=Math.floor(L),p=new Float32Array(n*3),s=new Float32Array(n),l=new Uint8Array(n*4);for(let i=0,j=0;i<n;i++){while(j<c.length-2&&c[j+1]<i)j++;const u=(i-c[j])/Math.max(1e-6,c[j+1]-c[j]);for(let k=0;k<3;k++)p[i*3+k]=Q[j][k]+(Q[j+1][k]-Q[j][k])*u+(k===1?.27:0);l.set([255,235,235,255],i*4)}
  const A={n,a:0,b:n-14,sta:[0,0],p,s,l},pk={h:{lines:{A,B:A},parts:o.pk.h.parts},get:k=>k&&k.BYTES_PER_ELEMENT?k:o.pk.get(k)};this.L=L;this.t=new Train(pk,o.sh,o.tex);this.g=this.t.g;this.up=false;this.N=[0,1].map(()=>({L:this.t.L.A,row:0,x:0,v:0,off:0,on:false,id:20}));this.ear=null
  this.lamps={cone(){},glow:(x,y,z,sz,r,g,b,k)=>{const red=b<.2,f=k*.9;if(f<.01)return;if(this.up?red:!red)this.R.glow(x,y,z,Math.min(1.2,sz),f*1.5,f*1.3,f*.95);else this.R.glow(x,y,z,.45,f*1.5,f*.08,f*.05)}}}
 clear(){for(const t of this.N)t.on=false;this.k=0}
 /** nose: how far along its own way; d: 1 up to the mountains, -1 down; t: seconds after its hour at the station */
 put(nose,d,t){if(nose<0||nose-HILL>this.L||this.k>=this.N.length)return;const q=this.N[this.k++];q.on=true;q.x=d>0?this.L-nose+HILL:nose;q.v=t>0&&t<13?0:5;this.up=d>0}
 draw(cam,night,murk,time,R){this.R=R;const t=this.t;t.all=this.N;t.ear=null;t.draw({position:cam},night,murk||0,time,this.lamps);const e=t.ear;this.ear=e&&e.d<400?{d:e.d,x:e.x,y:cam.y,z:e.z}:null}
 dispose(){this.t.dispose()}
}
