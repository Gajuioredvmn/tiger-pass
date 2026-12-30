// 用走的走得到哪裡：騎樓、廟埕的台階、攤子之間都走得進去；圍牆、櫃台、樹籬擋得住人（tools: feet.py）
// Where somebody on foot can go. The car's map (open.js) closes every gap a car cannot use; this one is measured for a body: squares of 25 cm, one bit each,
// and the height of the floor to the centimetre. Distances are worked out for a window round him and kept until he leaves it.
const cl=(v,a,b)=>v<a?a:v>b?b:v
const N=128,INF=1e9
/** squared distance (in squares) to the nearest zero of f, exact (Felzenszwalb & Huttenlocher) */
const F=new Float32Array(N),V=new Int32Array(N),Z=new Float32Array(N+1),R=new Float32Array(N)
function line(a,o,st){let k=0;for(let i=0;i<N;i++)F[i]=a[o+i*st];V[0]=0;Z[0]=-INF;Z[1]=INF;for(let q=1;q<N;q++){let s;do{const v=V[k];s=(F[q]+q*q-F[v]-v*v)/(2*q-2*v)}while(s<=Z[k]&&--k>=0);k++;V[k]=q;Z[k]=s;Z[k+1]=INF}k=0;for(let q=0;q<N;q++){while(Z[k+1]<q)k++;const v=V[k];R[q]=(q-v)*(q-v)+F[v]}for(let i=0;i<N;i++)a[o+i*st]=R[i]}
function far(a){for(let i=0;i<N;i++)line(a,i,N);for(let j=0;j<N;j++)line(a,j*N,1)}
/** distances to the edge of what one bit map calls solid, for a window of 32 m */
class Field{
 constructor(bits,g){this.b=bits;this.g=g;this.i=this.j=-1e9;this.D=new Float32Array(N*N);this.I=new Float32Array(N*N)}
 at(i,j){
  const g=this.g
  if(i<0||j<0||i>=g.bw||j>=g.bh)return 1
  const k=j*g.bw+i
  if(this.b[k>>3]>>(k&7)&1)return 1
  return this.parked(i,j)
 }
 parked(i,j){
  const tile=this.extra?.[j>>5]?.[i>>5]
  return tile?tile[j&31]>>>(i&31)&1:0
 }
 // Only a few curbside cells differ from the shared street pack.
 // A tile stores 8 m by 8 m at 25 cm per bit. Leave the lens field,
 // the car mesh and other users of the original map untouched.
 block(i,j){
  const g=this.g
  if(i<0||j<0||i>=g.bw||j>=g.bh)return
  const row=((this.extra??=[])[j>>5]??=[])
  const tile=row[i>>5]??=new Uint32Array(32)
  tile[j&31]|=1<<(i&31)
  this.i=-1e9
 }
 load(i,j){this.i=i-(N>>1);this.j=j-(N>>1);const D=this.D,I=this.I;for(let q=0,k=0;q<N;q++)for(let p=0;p<N;p++,k++){const s=this.at(this.i+p,this.j+q);D[k]=s?0:1e6;I[k]=s?1e6:0}far(D);far(I);for(let k=0;k<N*N;k++)D[k]=(Math.sqrt(D[k])-Math.sqrt(I[k]))*g_(this)}
 /** metres to the next solid thing, less than nothing inside it */
 sd(x,z){const g=this.g,u=(x-g.x0)/g.bc-.5,v=(z-g.z0)/g.bc-.5;if(u<1||v<1||u>g.bw-2||v>g.bh-2)return-1;let p=u-this.i,q=v-this.j;if(p<14||q<14||p>N-15||q>N-15){this.load(u|0,v|0);p=u-this.i;q=v-this.j}const i=p|0,j=q|0,f=p-i,h=q-j,o=j*N+i,D=this.D;return(D[o]*(1-f)+D[o+1]*f)*(1-h)+(D[o+N]*(1-f)+D[o+N+1]*f)*h}}
const g_=f=>f.g.bc

// A market can change shifts while the player is standing still. A
// full 128 x 128 distance transform for every new cluster of pedestrians
// would evict the player's walking window hundreds of times that frame.
const ring=[]
for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++)
 if(dx||dz)ring.push({dx,dz,d:Math.hypot(dx,dz)})
ring.sort((a,b)=>a.d-b.d)

function nearCell(field,i,j){
 const solid=field.at(i,j),sign=solid?-1:1
 for(let k=0;k<ring.length;k++){
  const {dx,dz,d}=ring[k]
  if(field.at(i+dx,j+dz)!==solid)return sign*d
 }
 return sign*3
}

// For crowd layout and sight lines only. Match Field.sd's four floats
// at the edge. If a sample clips at three cells, the other three are
// at least (3 - sqrt(2)) cells from the same edge. All four are then
// beyond the largest clearance tested here (.29 m + .025 m).
export function streetGap(land,x,z,layout=false){
 const f=land.body,h=land.bc
 if(!(f instanceof Field)||h<.21)return land.sd(x,z)
 const u=(x-land.x0)/h-.5,v=(z-land.z0)/h-.5
 if(u<1||v<1||u>land.bw-2||v>land.bh-2)return -1
 const i=u|0,j=v|0,p=u-i,q=v-j
 const a=nearCell(f,i,j),b=nearCell(f,i+1,j),c=nearCell(f,i,j+1),d=nearCell(f,i+1,j+1)
 // Arranging a walk underneath an awning compares two negative
 // distances. Keep the full depth for that uncommon case.
 if(layout&&Math.min(a,b,c,d)<=-3)return land.sd(x,z)
 const top=Math.fround(a*h)*(1-p)+Math.fround(b*h)*p
 const bottom=Math.fround(c*h)*(1-p)+Math.fround(d*h)*p
 return top*(1-q)+bottom*q
}

export class Feet{
 /** pk: the ground picture, g: the ground as the car knows it */
 constructor(pk,g){const h=this.h=pk.h;this.g=g;this.x0=h.x0;this.z0=h.z0;this.bw=h.bw;this.bh=h.bh;this.bc=h.bc;this.D=pk.get(h.D);this.w=h.bw>>1;this.hh=h.bh>>1;this.body=new Field(pk.get(h.B),this);this.lens=new Field(pk.get(h.Q),this)}
 y(x,z){const s=2*this.bc,u=cl((x-this.x0)/s-.5,0,this.w-1.001),v=cl((z-this.z0)/s-.5,0,this.hh-1.001),i=u|0,j=v|0,f=u-i,g=v-j,o=j*this.w+i,D=this.D;return this.g.y(x,z)+.01*((D[o]*(1-f)+D[o+1]*f)*(1-g)+(D[o+this.w]*(1-f)+D[o+this.w+1]*f)*g)}
 kind(x,z){return this.g.kind(x,z)}
 sd(x,z){return this.body.sd(x,z)}
 out(x,z,o){const e=.2;let a=this.sd(x+e,z)-this.sd(x-e,z),b=this.sd(x,z+e)-this.sd(x,z-e);const l=Math.hypot(a,b);if(l<1e-4){o.x=0;o.z=0;return 0}o.x=a/l;o.z=b/l;return l}
 // A shop wall closer than the bar must not hide the bike ahead.
 // Blend the directions away from nearby occupied cells. A single
 // nearest cell would pivot the shoulders at every stair-step edge.
 parking(x,z,n){
  const field=this.body,r=1.16
  if(!field.extra||this.sd(x,z)>r+.1)return Infinity
  const h=1/this.bc,u=(x-this.x0)*h-.5,v=(z-this.z0)*h-.5,R=r*h
  const lo=Math.ceil(u-R),hi=Math.floor(u+R)
  let best=R*R,a=0,b=0
  for(let j=Math.ceil(v-R);j<=v+R;j++){
   const row=field.extra[j>>5]
   if(!row)continue
   const dz=v-j
   for(let i=lo;i<=hi;){
    const tile=row[i>>5]
    if(!tile||!tile[j&31]){i=(i|31)+1;continue}
    if(tile[j&31]>>>(i&31)&1){
     const dx=u-i,d=dx*dx+dz*dz
     if(d<best)best=d
     const t=Math.max(0,R*R-d),w=t*t*t/(.8+d)
     a+=w*dx;b+=w*dz
    }
    i++
   }
  }
  const length=Math.hypot(a,b)
  if(length<1e-6)return Infinity
  n.x=a/length;n.z=b/length
  return Math.sqrt(best)*this.bc
 }
 /** may the lens not stand there? Rails, tables and hedges it looks over, walls and pillars it does not go through */
 blind(x,z){return this.lens.sd(x,z)<.14}}
