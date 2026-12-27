// 被房子和山擋住的東西不畫：每走一公尺，往四面八方各看一眼，記下「到這個距離為止，視線被擋到多高」
// What stands behind houses and hills is not drawn. From the eye a ring of rays runs over a height picture (tools: ground.py); each remembers how steep one has to look up to see past everything so far.
const N=512,STEP=8,BINS=64,T2=N/(2*Math.PI)
export class Hide{
 constructor(pk){const h=pk.h;this.V=pk.get(h.V);this.w=h.vw;this.h=h.vh;this.c=h.vc;this.x0=h.x0;this.z0=h.z0;this.y0=h.y0;this.ky=h.vy;this.H=new Float32Array(N*(BINS+1));this.x=1e9;this.y=0;this.z=0;this.on=true;this.n=0
  this.cs=new Float32Array(N);this.sn=new Float32Array(N);for(let i=0;i<N;i++){this.cs[i]=Math.cos((i+.5)/T2);this.sn[i]=Math.sin((i+.5)/T2)}}
 /** where the eye is */
 at(p){const dx=p.x-this.x,dy=p.y-this.y,dz=p.z-this.z;if(dx*dx+dy*dy+dz*dz<.36)return false;this.x=p.x;this.y=p.y;this.z=p.z;this.n++
  const{V,w,h,H,ky}=this,k=1/this.c,ex=(p.x-this.x0)*k,ez=(p.z-this.z0)*k,y=p.y-this.y0
  for(let a=0,o=0;a<N;a++){const cx=this.cs[a]*k,cz=this.sn[a]*k;let m=-9,t=2.4,b=0;H[o++]=-9;for(b=1;b<=BINS;b++){const e=b*STEP;for(;t<e;t+=t<60?1.5:2.6){const i=(ex+cx*t)|0,j=(ez+cz*t)|0;if(i<0||j<0||i>=w||j>=h)continue;const v=V[j*w+i]*ky-y,s=v>0?v/(t+1.6):v/(t-1.2);if(s>m)m=s}H[o++]=m}}
  return true}
 /** is all of this box out of sight? [x0,y0,z0,x1,y1,z1] */
 box(b){const x0=b[0]-1-this.x,x1=b[3]+1-this.x,z0=b[2]-1-this.z,z1=b[5]+1-this.z,nx=x0>0?x0:x1<0?-x1:0,nz=z0>0?z0:z1<0?-z1:0,d=Math.hypot(nx,nz);if(d<STEP+2)return false
  const top=b[4]+.4-this.y,far=Math.hypot(Math.max(-x0,x1),Math.max(-z0,z1)),s=top>0?top/d:top/far,k=Math.min(BINS,(d/STEP)|0)
  // the angles it covers, seen from here: less than half a turn, because the eye is outside
  const m=Math.atan2((z0+z1)/2,(x0+x1)/2);let lo=0,hi=0;for(let i=0;i<4;i++){let q=Math.atan2(i&1?z1:z0,i&2?x1:x0)-m;if(q>Math.PI)q-=2*Math.PI;else if(q<-Math.PI)q+=2*Math.PI;if(q<lo)lo=q;if(q>hi)hi=q}
  const a=Math.floor((m+lo)*T2-.6),e=Math.ceil((m+hi)*T2+.6),H=this.H;for(let i=a;i<=e;i++)if(H[((i%N+N)%N)*(BINS+1)+k]<=s)return false;return true}
 /** something small: its place, how wide, how high its top */
 spot(x,y,z,r){const dx=x-this.x,dz=z-this.z,d=Math.sqrt(dx*dx+dz*dz)-r-1;if(d<STEP+2)return false;const top=y+.3-this.y,s=top/d,k=Math.min(BINS,(d/STEP)|0),m=Math.atan2(dz,dx)*T2,w=(r+1)/d*T2+.5,H=this.H;for(let i=Math.floor(m-w),e=Math.ceil(m+w);i<=e;i++)if(H[((i%N+N)%N)*(BINS+1)+k]<=s)return false;return true}
}
/** the box round a mesh whose points are whole numbers on a grid of its own */
export function around(m){const p=m.geometry.attributes.position,a=p.array,k=p.itemSize,e=m.matrix.elements;let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(let i=0;i<a.length;i+=k){const x=a[i],y=a[i+1],z=a[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z}return[x0*e[0]+e[12],y0*e[5]+e[13],z0*e[10]+e[14],x1*e[0]+e[12],y1*e[5]+e[13],z1*e[10]+e[14]]}
