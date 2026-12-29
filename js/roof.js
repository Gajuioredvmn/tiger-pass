// 頭上有沒有屋頂：騎樓、店裡、雨遮、高架橋下面不下雨（tools: roofs.py）
// Where rain cannot fall. The town knows for every half metre how high the lowest cover hangs over the ground (tenths of a metre, 0: open sky), kept in tiles of 16 m.
// The picture gets the 64 m round the lens as a small texture; a streak that would hang below a roof is not drawn.
import * as T from '../lib/three.module.min.js'
const N=128,TILE=32,STEP=.5
export class Roof{
 constructor(pk,g){const h=pk.h;this.g=g;this.x0=h.x0;this.z0=h.z0;this.w=h.sw;this.h=h.sh;this.tw=h.Rw;this.i=pk.get(h.Ri);this.t=pk.get(h.Rt);this.D=new Uint8Array(N*N);const m=this.map=new T.DataTexture(this.D,N,N,T.RedFormat,T.UnsignedByteType);m.minFilter=m.magFilter=T.NearestFilter;m.generateMipmaps=false;m.unpackAlignment=1;m.needsUpdate=true;this.ci=this.cj=-1e9}
 cell(i,j){if(i<0||j<0||i>=this.w||j>=this.h)return 0;const k=this.i[(j/TILE|0)*this.tw+(i/TILE|0)];return k?this.t[(k-1)*TILE*TILE+(j%TILE)*TILE+i%TILE]:0}
 /** metres of air under the lowest cover above a place, 0 where it is open */
 over(x,z){return this.cell((x-this.x0)/STEP|0,(z-this.z0)/STEP|0)/10}
 /** is this point, a head or a lens, out of the rain? */
 dry(x,y,z){const h=this.over(x,z);return h>0&&y<this.g.y(x,z)+h+.15}
 /** brings the window along; at: x0, z0 of the window, 1/size, height of the ground below the lens */
 window(p,at){const i=(p.x-this.x0)/STEP|0,j=(p.z-this.z0)/STEP|0;if(Math.abs(i-this.ci)>24||Math.abs(j-this.cj)>24){this.ci=i;this.cj=j;const D=this.D;for(let b=0,k=0;b<N;b++)for(let a=0;a<N;a++,k++)D[k]=this.cell(i-N/2+a,j-N/2+b);this.map.needsUpdate=true}
  return at.set(this.x0+(this.ci-N/2)*STEP,this.z0+(this.cj-N/2)*STEP,1/(N*STEP),this.g.y(p.x,p.z))}
}
