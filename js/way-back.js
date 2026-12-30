// 自己走回車上：先在地面圖上找一條走得通的路，再照著走；攤子、整排機車、巷子轉角都繞得過去
// The way back to the car. Pushing straight at the door works on an open street, not between stalls, rows of scooters and the corners of an alley.
// Once, when he turns round, every square he could stand on within some twenty metres learns how far it is from the door; then he only has to go down that slope.
const N=192,INF=1e9
const D=new Float32Array(N*N),S=new Uint8Array(N*N),heap=new Int32Array(N*N*4),key=new Float32Array(N*N*4)
const STEP=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.415],[1,-1,1.415],[-1,1,1.415],[-1,-1,1.415]]
export class WayBack{
 constructor(){this.on=false;this.seen=-9}
 /** f: who walks (onfoot.js). false: no map here, or too far away */
 plan(f){
  this.on=false;const L=f.land,B=L&&L.body&&L.body.at?L.body:null;if(!B&&!(L&&L.sw))return false      // a mountain road: rail, ditch and rock leave only one way anyhow
  const h=f.hull,e=f.M.elements,g=this.g={x0:L.x0,z0:L.z0,c:B?L.bc:.25},a=f.world(f.pos.x,f.pos.z,{}),b=f.world(f.start.x,f.start.z,{})
  if(Math.hypot(a.x-b.x,a.z-b.z)>N*g.c-8)return false
  const i0=this.i=Math.floor(((a.x+b.x)/2-g.x0)/g.c)-(N>>1),j0=this.j=Math.floor(((a.z+b.z)/2-g.z0)/g.c)-(N>>1)
  for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++)S[k]=(B?B.at(i0+i,j0+j):L.sd(g.x0+(i0+i+.5)*g.c,g.z0+(j0+j+.5)*g.c)<.06)?1:0
  // his own car is not on the map
  for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++){const X=g.x0+(i0+i+.5)*g.c-e[12],Z=g.z0+(j0+j+.5)*g.c-e[14],x=e[0]*X+e[2]*Z,z=e[8]*X+e[10]*Z;if(x>h.x0-.08&&x<h.x1+.08&&Math.abs(z)<h.w+.08)S[k]=1}
  D.fill(INF);let n=0
  const push=(k,d)=>{let i=n++;while(i){const p=i-1>>1;if(key[p]<=d)break;key[i]=key[p];heap[i]=heap[p];i=p}key[i]=d;heap[i]=k}
  const pop=()=>{const k=heap[0],d=key[--n],q=heap[n];let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&key[c+1]<key[c])c++;if(key[c]>=d)break;key[i]=key[c];heap[i]=heap[c];i=c}key[i]=d;heap[i]=q;return k}
  const u=Math.floor((b.x-g.x0)/g.c)-i0,v=Math.floor((b.z-g.z0)/g.c)-j0
  for(let j=v-1;j<=v+1;j++)for(let i=u-1;i<=u+1;i++)if(i>1&&j>1&&i<N-2&&j<N-2){const k=j*N+i;D[k]=Math.hypot(i-u,j-v);push(k,D[k])}
  const tight=k=>S[k]||S[k+1]||S[k-1]||S[k+N]||S[k-N]
  while(n){const d=key[0],k=pop();if(d>D[k])continue;const i=k%N,j=k/N|0;if(i<2||j<2||i>N-3||j>N-3)continue
   for(const[p,q,l]of STEP){const m=k+p+q*N;if(tight(m))continue;const w=S[m+N+1]||S[m+N-1]||S[m-N+1]||S[m-N-1]||S[m+2]||S[m-2]||S[m+2*N]||S[m-2*N]?1.9:1,t=d+l*w;if(t<D[m]-1e-4&&n<heap.length){D[m]=t;push(m,t)}}}
  this.D=Float32Array.from(D);this.S=Uint8Array.from(S);return this.on=true}
 cell(x,z){const g=this.g,i=Math.floor((x-g.x0)/g.c)-this.i,j=Math.floor((z-g.z0)/g.c)-this.j;return i<2||j<2||i>N-3||j>N-3?-1:j*N+i}
 /** nothing between two places that would stop a pair of shoulders */
 clear(a,b,open){const l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(l/.12),S=this.S;for(let q=1;q<=n;q++){const u=q/n,k=this.cell(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u);if(k<0)return false;if(l*u<open)continue;if(S[k]||S[k+1]||S[k-1]||S[k+N]||S[k-N])return false}return true}
 /** the next place to make for, in the frame of the car; null: straight on, as on an open street */
 next(f,out){
  if(f.age-this.seen>.35||f.age<this.seen){this.t=f.age;this.plan(f)}this.seen=f.age
  if(!this.on)return null
  if(f.age-this.t>5){this.t=f.age;if(!this.plan(f))return null}                      // somebody may have pushed him aside
  const a=f.world(f.pos.x,f.pos.z,{}),b=f.world(f.start.x,f.start.z,{});if(Math.hypot(a.x-b.x,a.z-b.z)<1.1||this.clear(a,b,.2))return null
  const D=this.D;let k=this.cell(a.x,a.z);if(k<0)return null
  if(D[k]>=INF){let m=INF,w=-1;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const q=k+i+j*N,d=q>=0&&q<D.length?D[q]+4*Math.hypot(i,j):INF;if(d<m){m=d;w=q}}if(w<0||m>=INF)return null;k=w}
  const g=this.g,at=q=>({x:g.x0+(this.i+q%N+.5)*g.c,z:g.z0+(this.j+(q/N|0)+.5)*g.c});let best=at(k)
  for(let s=0;s<14;s++){let m=D[k],w=-1;for(const[p,q]of STEP){const r=k+p+q*N;if(D[r]<m){m=D[r];w=r}}if(w<0)break;k=w;const c=at(k);if(s>1&&!this.clear(a,c,.3))break;best=c}
  const e=f.M.elements,X=best.x-e[12],Z=best.z-e[14];return out.set(e[0]*X+e[2]*Z,0,e[8]*X+e[10]*Z)}
}
