// 山路邊的東西（涼亭柱子、欄杆、招牌、停著的車、木頭車）走路時要擋得住：下車的那一刻，把附近的模型在膝蓋到胸口的高度切一刀，記下哪裡是實心的
// What stands by a mountain road, for somebody on foot: the models near him cut between knee and chest, drawn into a small map of where one cannot walk. Made when he gets out, and again when he has walked far
// Keep the working radius under 45 m. The outermost metre is not
// rasterized, a distance query needs its full 1.35 m neighbourhood,
// and a sprint can cross half a metre between updates.
const N=640,C=.15,HALF=N*C/2,G=3,GN=Math.ceil(N*C/G)+2,FAR=9
const start=23,shift=38,pin=42,outer=44.4
const offset=(p,x,z)=>Math.max(Math.abs(x-p.x),Math.abs(z-p.z))
export class Solids{
 /** meshes: those of props.js; ground(x,z): how high the road or the verge is there */
 constructor(meshes,ground){this.M=meshes;this.ground=ground;this.X=new Float64Array(8);this.Z=new Float64Array(8);this.D=new Uint8Array(N*N);this.h=new Float32Array(GN*GN);this.x=1e9;this.z=0}
 // Prebuild the next field in slices while the current one covers all
 // look-ahead queries. Grid points stay fixed in world space, including
 // the 3 m ground samples. The rail or a table cannot shift underfoot.
 near(x,z,hub){
  const anchored=hub&&this.x===hub.x&&this.z===hub.z
  const d=offset(this,x,z),deck=hub?offset(hub,x,z):Infinity
  if(!anchored&&deck<pin){
   if(this.deck)this.use(this.deck)
   else this.draw(hub.x,hub.z)
   this.deck=this.tile
   return true
  }
  if(!this.tile||d>HALF){
   this.draw(x,z)
   return true
  }
  if(d<start||anchored&&d<30)return false
  const next=this.next
  if(!next||offset(next,x,z)>Math.max(start-1,d-5)){
   const a=hub||this
   const cx=a.x+G*Math.round((x-a.x)/G),cz=a.z+G*Math.round((z-a.z)/G)
   this.next=this.schedule(cx,cz)
  }
  const t=this.next
  if(!t.ready){
   // Bound work per update even with coarse browser timers. Never
   // expose a partly built buffer, even after a discontinuous jump.
   const until=performance.now()+(d<shift-2?.65:1.3)
   let slices=0
   do{
    t.ready=t.work.next().done
    slices++
   }while(!t.ready&&(d>=outer||slices<24&&performance.now()<until))
  }
  if(t.ready&&d>=(anchored?outer:shift)){
   this.use(t)
   return true
  }
  return false
 }
 // One spare buffer. The deck is pinned so doubling back never has to
 // redraw the busiest part of the lookout.
 schedule(x,z){
  const tile=this.next||this.spare||{D:new Uint8Array(N*N),h:new Float32Array(GN*GN)}
  this.spare=null
  tile.x=x;tile.z=z;tile.ready=false
  tile.work=this.build(tile)
  return tile
 }
 use(t){
  this.spare=this.tile===this.deck?null:this.tile
  if(this.spare===t)this.spare=null
  this.tile=t;this.next=null;t.work=null
  this.D=t.D;this.h=t.h;this.x=t.x;this.z=t.z;this.tris=t.tris
 }
 draw(cx,cz){
  const t=this.tile?this.schedule(cx,cz):{D:this.D,h:this.h,x:cx,z:cz}
  const work=t.work||this.build(t)
  while(!work.next().done){}
  this.use(t)
 }
 *build(tile){
  const {x:cx,z:cz,D,h}=tile,x0=cx-HALF,z0=cz-HALF
  D.fill(FAR*10)
  for(let j=0;j<GN;j++){
   for(let i=0;i<GN;i++)h[j*GN+i]=this.ground(x0+i*G,z0+j*G)
   yield
  }
  const P=new Float64Array(3*8),Q=new Float64Array(3*8);let tris=0
  for(const m of this.M){const u=m.userData;if(!u.o||u.t)continue;const o=u.o,sc=u.sc,r=u.r||60;if(Math.abs(o[0]-cx)>HALF+r||Math.abs(o[2]-cz)>HALF+r)continue;const p=m.geometry.attributes.position.array,ix=m.geometry.index.array
   for(let k0=0;k0<ix.length;k0+=3072){
    const end=Math.min(k0+3072,ix.length)
    tris+=this.slice(D,h,x0,z0,p,ix,o,sc,P,Q,k0,end)
    yield
   }
  }
  for(let j=1;j<N;j++){
   for(let q=j*N+1,end=q+N-2;q<end;q++)D[q]=Math.min(D[q],D[q-1]+10,D[q-N]+10,D[q-N-1]+14,D[q-N+1]+14)
   if(!(j%24))yield
  }
  for(let j=N-2;j>=0;j--){
   for(let q=j*N+N-2,end=j*N;q>end;q--)D[q]=Math.min(D[q],D[q+1]+10,D[q+N]+10,D[q+N-1]+14,D[q+N+1]+14)
   if(!(j%24))yield
  }
  tile.tris=tris
 }
 slice(D,h,x0,z0,p,ix,o,sc,P,Q,start,end){
  let tris=0
  for(let k=start;k<end;k+=3){const a=ix[k]*4,b=ix[k+1]*4,c=ix[k+2]*4,ax=p[a]*sc+o[0],bx=p[b]*sc+o[0],dx=p[c]*sc+o[0],az=p[a+2]*sc+o[2],bz=p[b+2]*sc+o[2],dz=p[c+2]*sc+o[2],X0=Math.min(ax,bx,dx),X1=Math.max(ax,bx,dx),Z0=Math.min(az,bz,dz),Z1=Math.max(az,bz,dz);if(X1<x0+1||X0>x0+2*HALF-1||Z1<z0+1||Z0>z0+2*HALF-1||X1-X0>60||Z1-Z0>60)continue
    const ay=p[a+1]*sc+o[1],by=p[b+1]*sc+o[1],dy=p[c+1]*sc+o[1],mx=Math.min(Math.max((X0+X1)/2-x0,0),2*HALF-.01)/G,mz=Math.min(Math.max((Z0+Z1)/2-z0,0),2*HALF-.01)/G,i=mx|0,j=mz|0,fx=mx-i,fz=mz-j,q=j*GN+i,g=(h[q]*(1-fx)+h[q+1]*fx)*(1-fz)+(h[q+GN]*(1-fx)+h[q+GN+1]*fx)*fz
    let lo=g+.38
    const hi=g+1.65,top=Math.max(ay,by,dy),bottom=Math.min(ay,by,dy)
    if(bottom>hi)continue
    if(top<lo){
     // A monument's low plinth can extend well past the pillar.
     // Include its broad top, leaving narrow kerbs and traversable
     // sills to foot placement. Check the actual terrace elevation
     // here, not just the coarse height grid across its edge.
     if(top<g+.11||top-bottom>.09)continue
     const area=Math.abs((bx-ax)*(dz-az)-(bz-az)*(dx-ax))
     if(area<.14)continue
     const edge2=Math.max((ax-bx)**2+(az-bz)**2,(bx-dx)**2+(bz-dz)**2,(dx-ax)**2+(dz-az)**2)
     if(area*area<.32*.32*edge2||(ay+by+dy)/3-this.ground((ax+bx+dx)/3,(az+bz+dz)/3)<.20)continue
     lo=bottom
    }
    tris++
    P[0]=ax;P[1]=ay;P[2]=az;P[3]=bx;P[4]=by;P[5]=bz;P[6]=dx;P[7]=dy;P[8]=dz;let n=cut(P,3,Q,lo,1);n=cut(Q,n,P,hi,-1);if(n<2)continue;this.poly(D,P,n,x0,z0)}
  return tris
 }
 poly(D,P,n,x0,z0){const X=this.X,Z=this.Z;let a=1e9,b=-1e9;for(let i=0;i<n;i++){X[i]=(P[i*3]-x0)/C;Z[i]=(P[i*3+2]-z0)/C;a=Math.min(a,Z[i]);b=Math.max(b,Z[i])}
  for(let i=0;i<n;i++){const j=(i+1)%n,dx=X[j]-X[i],dz=Z[j]-Z[i],k=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz)))||1;for(let t=0;t<=k;t++){const x=X[i]+dx*t/k|0,z=Z[i]+dz*t/k|0;if(x>0&&z>0&&x<N-1&&z<N-1)D[z*N+x]=0}}
  for(let z=Math.max(1,Math.ceil(a-.5)),e=Math.min(N-2,Math.floor(b-.5));z<=e;z++){const y=z+.5;let l=1e9,r=-1e9;for(let i=0;i<n;i++){const j=(i+1)%n;if((Z[i]<=y)===(Z[j]<=y))continue;const x=X[i]+(y-Z[i])/(Z[j]-Z[i])*(X[j]-X[i]);l=Math.min(l,x);r=Math.max(r,x)}for(let x=Math.max(1,Math.ceil(l-.5));x<=Math.min(N-2,r-.5);x++)D[z*N+x]=0}}
 /** metres to the nearest solid thing, up to FAR cells */
 sd(x,z){const u=(x-this.x+HALF)/C-.5,v=(z-this.z+HALF)/C-.5,i=Math.floor(u),j=Math.floor(v);if(i<1||j<1||i>N-3||j>N-3)return FAR*C;const f=u-i,g=v-j,q=j*N+i,D=this.D;return((D[q]*(1-f)+D[q+1]*f)*(1-g)+(D[q+N]*(1-f)+D[q+N+1]*f)*g)*C*.1-.07}
 out(x,z,n){const e=.15,a=this.sd(x+e,z)-this.sd(x-e,z),b=this.sd(x,z+e)-this.sd(x,z-e),l=Math.hypot(a,b);if(l<1e-4)return false;n.x=a/l;n.z=b/l;return true}
}
function cut(A,n,B,y,k){let m=0;for(let i=0;i<n;i++){const j=(i+1)%n,a=(A[i*3+1]-y)*k,b=(A[j*3+1]-y)*k;if(a>=0){B[m*3]=A[i*3];B[m*3+1]=A[i*3+1];B[m*3+2]=A[i*3+2];m++}if((a>=0)!==(b>=0)){const t=a/(a-b);for(let q=0;q<3;q++)B[m*3+q]=A[i*3+q]+(A[j*3+q]-A[i*3+q])*t;m++}}return m}
