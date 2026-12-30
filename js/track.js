// Road geometry queries used by physics, AI, cameras and scenery. Pure logic (also runs in Node).
// s = chainage in metres along the centre line, d = lateral offset in metres (right of travel = +).
import {bridgeSpans} from './weather.js'
import {pave} from './surface.js'
/** 路網：主線以外的小路一條接一條排在後面，中間空一段，誰也不會看到隔壁去。side streets come after the end of the main road, each in a stretch of s of its own; between two of them the numbers run on over GAP metres in which nothing changes */
export const GAP=400
const HALF=GAP/2
/** a paved lookout slopes away from the road, for the rain: metres from its edge to metres lower, as it was built (tools: roadside.py) */
const FALL=[[0,0],[.5,.01],[1,.02],[2,.02],[3.2,.03],[5,.04],[7,.05],[1e4,.05]];
export const fall=v=>{for(let i=1;i<FALL.length;i++){const a=FALL[i-1],b=FALL[i];if(v<b[0])return a[1]+(b[1]-a[1])*(v-a[0])/(b[0]-a[0]);}return .05;};
export class Track{
 constructor(info,arr){this.info=info;this.n=info.n;this.L=info.n-1;this.P=null;Object.assign(this,arr);this.types=info.types;this.start=info.start;this.finish=info.finish;if(info.pb&&info.pb.length)this.net(info.pb,info.n);else if(info.pieces){this.P=info.pieces;this.L=this.P[0][1];this.index();}this.E=this.P?this.n-1.001:this.L-.001;
  const n=this.n;this.g=new Float32Array(n);for(let i=0;i<n;i++){const q=this.P?this.piece(i):null,a=q?Math.min(q[1]-2,Math.max(q[0],i-2)):Math.max(0,i-2),b=q?Math.max(q[0]+2,Math.min(q[1],i+2)):Math.min(n-1,i+2);const ds=Math.hypot(this.x[b]-this.x[a],this.z[b]-this.z[a]);this.g[i]=(this.y[b]-this.y[a])/ds;}
  this.bridges=bridgeSpans(this);this.ds=1;}
 at(a,s){s=s<0?0:s>this.E?this.E:s;const i=s|0,f=s-i;return a[i]*(1-f)+a[i+1]*f;}
 /** the file has the pieces shoulder to shoulder; here they move apart. pb: where each side street begins in the file */
 net(pb,m){const B=[0,...pb,m];this.P=[];let o=0;for(let j=0;j<B.length-1;j++){const len=B[j+1]-B[j];this.P.push([o,o+len-1,B[j]]);o+=len+GAP;}this.n=o;this.L=this.P[0][1];
  for(const k of['x','y','z','th','k','e','hl','hr','ll','lr','tl','tr','gl','gr'])if(this[k]){const A=this[k],C=new A.constructor(o);for(const[a,b,f]of this.P)C.set(A.subarray(f,f+b-a+1),a);this[k]=this.fill(C);}this.index();}
 fill(C){const P=this.P,n=C.length;P.forEach(([a,b],j)=>{for(let i=b+1;i<Math.min(n,b+1+(j===P.length-1?GAP:HALF));i++)C[i]=C[b];if(j)for(let i=a-HALF;i<a;i++)C[i]=C[a];});return C;}
 index(){const w=this.pi=new Uint8Array(this.n);this.P.forEach(([a,b],j)=>w.fill(j,Math.max(0,a-HALF),j===this.P.length-1?this.n:b+1+HALF));}
 /** the piece a chainage belongs to: [first, last] */
 piece(s){return this.P[this.pi[s<0?0:s>this.n-1?this.n-1:s|0]];}
 /** chainage in the file -> here */
 far(s){if(!this.P)return s;for(let j=this.P.length-1;j>0;j--)if(s>=this.P[j][2])return s-this.P[j][2]+this.P[j][0];return s;}
 /** and back: the pictures of light are laid out as the file is */
 raw(s){if(!this.P)return s;const q=this.piece(s);return s-q[0]+q[2];}
 /** the same place, counted from the other end of the piece */
 mir(s){if(!this.P)return this.L-s;const q=this.piece(s);return q[0]+q[1]-s;}
 /** an array along the road, turned round piece by piece */
 turn(A,k=1,o=0){const n=A.length,B=new A.constructor(n);if(!this.P){for(let i=0;i<n;i++)B[i]=A[n-1-i]*k+o;return B;}for(const[a,b]of this.P)for(let i=a;i<=b;i++)B[i]=A[a+b-i]*k+o;return this.fill(B);}
 th_(s){s=s<0?0:s>this.E?this.E:s;const i=s|0,f=s-i;return this.th[i]+(this.th[i+1]-this.th[i])*f;}
 // world position of (s,d) with height h over the road plane
 pos(s,d,h=0,o={}){const x=this.at(this.x,s),y=this.at(this.y,s),z=this.at(this.z,s),t=this.th_(s),c=Math.cos(t),sn=Math.sin(t);const e=this.at(this.e,s);const hl=d<0?this.at(this.hl,s):this.at(this.hr,s);const dc=Math.max(-hl-.3,Math.min(hl+.3,d));const over=(d<0?-d:d)-hl;o.x=x-sn*d;o.y=y-e*dc+h-(over>0&&this.typeAt(s,d>=0)==='plaza'?fall(over):0);o.z=z+c*d;o.th=t;return o;}
 // project a world point; hint = previous chainage
 locate(x,z,hint,o){let lo=0,hi=this.L-.01;if(this.P){const q=this.piece(hint);lo=q[0];hi=q[1]-.01+(lo?0:this.ext||0);}let s=hint<lo?lo:hint>hi?hi:hint,d=0;for(let k=0;k<4;k++){const i=s|0,f=s-i;const px=this.x[i]*(1-f)+this.x[i+1]*f,pz=this.z[i]*(1-f)+this.z[i+1]*f,t=this.th[i]+(this.th[i+1]-this.th[i])*f;const c=Math.cos(t),sn=Math.sin(t),dx=x-px,dz=z-pz;const a=dx*c+dz*sn;d=-dx*sn+dz*c;const kd=1-this.k[i]*d;const st=a/(kd<.25?.25:kd);s+=st;if(s<lo)s=lo;else if(s>hi)s=hi;if(st<.002&&st>-.002)break;}o.s=s;o.d=d;return o;}
 // The pavement, feet and spectator contacts share this search. Keep the
 // same four-metre samples, including the earlier sample on an exact tie.
 // The centre line is immutable. A bend can bring a distant part of the
 // road alongside, so reject blocks by their bounds, never by chainage.
 locateFull(x,z,o){
  const X=this.x,Z=this.z,L=this.L
  let boxes=this.blocks_
  if(!boxes){
   boxes=this.blocks_=new Float64Array(4*(1+(L>>6)))
   for(let i=0;i<=L;i+=64){
    const k=i>>4
    let a=X[i],b=a,c=Z[i],d=c
    for(let j=i+4;j<=L&&j<i+64;j+=4){
     a=Math.min(a,X[j]);b=Math.max(b,X[j])
     c=Math.min(c,Z[j]);d=Math.max(d,Z[j])
    }
    boxes[k]=a;boxes[k+1]=b;boxes[k+2]=c;boxes[k+3]=d
   }
  }
  // Seed only the bound. Visit the surviving samples in the old order.
  let bi=this.nearest_||0,b=(x-X[bi])**2+(z-Z[bi])**2
  for(let k=0;k<boxes.length;k+=4){
   const dx=Math.max(0,boxes[k]-x,x-boxes[k+1])
   const dz=Math.max(0,boxes[k+2]-z,z-boxes[k+3])
   if(dx*dx+dz*dz>b)continue
   const end=Math.min((k<<4)+64,L+1)
   for(let i=k<<4;i<end;i+=4){
    const q=(x-X[i])**2+(z-Z[i])**2
    if(q<b||q===b&&i<bi){b=q;bi=i}
   }
  }
  this.nearest_=bi
  return this.locate(x,z,bi,o)
 }
 // surface under a tyre: height, grip multiplier, roughness, gutter state
 surf(s,d,o){const i=s<0?0:s>this.E-1.01?this.E-1|0:s|0,f=s-i;const L=d<0;const hw=L?this.hl[i]*(1-f)+this.hl[i+1]*f:this.hr[i]*(1-f)+this.hr[i+1]*f;const ad=L?-d:d;const e=this.e[i]*(1-f)+this.e[i+1]*f;const over=ad-hw;const dc=over>.3?(L?-hw-.3:hw+.3):d;let y=this.y[i]*(1-f)+this.y[i+1]*f-e*dc;
  // gentle undulation and patchwork of an old mountain road
  y+=.0045*Math.sin(s*.83+d*.9)+.0035*Math.sin(s*1.71-d*1.3)+.006*Math.sin(s*.241+1.3*d);
  o.mu=1;o.rough=0;o.gut=0;o.edge=over;
  if(over>0){const g=L?this.gl[i]:this.gr[i];const t=this.types[L?this.tl[i]:this.tr[i]];
   if(g){if(over>.05&&over<.58){const q=(over-.315)/.265;const w=1-q*q;y-=.125*w*w*(3-2*w);o.gut=1;o.mu=.95;}else o.mu=.9;}
   else if(t==='bank'){y-=.02;o.mu=over>.55?.62:.88;o.rough=over>.55?1:.25;}
   else if(t==='curb'||t==='house'||t==='bridge'||t==='tunnel'){y+=over>.05?(t==='curb'?.09:.16):0;o.mu=.85;o.rough=.55;}
   else if(t==='plaza'){o.mu=1;y-=fall(over);}
   else if(t==='street'){o.mu=1;}
   else{o.mu=over>.35?.78:.95;o.rough=over>.35?.6:.1;y-=.02;}}
  o.y=y;return o;}
 /** cars stand in the bays beside the road there: nobody drives further than their noses. [right side?, from, to] */
 fence(list,m=3.95){if(list&&list.length&&!this.bays)this.bays=[Float32Array.from(this.ll),Float32Array.from(this.lr)];for(const[r,a,b]of list||[]){const A=r?this.lr:this.ll;for(let i=a;i<=b;i++)A[i]=Math.min(A[i],m);}return this;}
 /** lay the pieces that are not tarmac (surface.js) */
 pave(list,cold,frost){this.cold=!!cold;return pave(this,list,cold,frost);}
 /** barriers stand on the road there: [right side?, from, to, metres left on that side of the middle]. They close in over fourteen metres at either end */
 squeeze(list){if(!list||!list.length)return this;this.tight=list.map(([,a,b])=>[Math.max(0,a-20),Math.min(this.n-1,b+20)]);const ty=this.types.indexOf('block');
  for(const[r,a,b,w]of list){const H=r?this.hr:this.hl,A=r?this.lr:this.ll,K=r?this.tr:this.tl;for(let i=Math.max(0,a-14);i<=Math.min(this.n-1,b+14);i++){const u=i<a?(a-i)/14:i>b?(i-b)/14:0,m=w+(H[i]+A[i]-w)*u;if(m>=H[i]+A[i]-.01)continue;H[i]=Math.min(H[i],m-.10);A[i]=m-H[i];if(ty>=0)K[i]=ty;}}
  return this;}
 /** everything a road says about itself (tracks.js, gates.js): the parked cars, the ground, where it narrows, the wind. cold: it lies under snow */
 dress(K,cold){this.kit=K;return this.fence(K.park).pave(K.surf,cold).squeeze(K.tight).wind(K.gale);}
 /** wind from a gap in the ridge (surface.js: blow) */
 wind(z){this.gale=z||null;return this;}
 /** the same road the other way round: what was its end is where it begins, right is left, down is up. Made once, and made again when the road is dressed again */
 flip(){const L=this.L,K=this.kit||{};if(this.rv&&this.rv.of===K&&this.rv.cold===this.cold)return this.rv;
  const rev=(A,k,o)=>this.turn(A,k,o),turn=l=>l&&l.map(([a,b,...q])=>[L-b,L-a,...q]);
  const t=new Track({...this.info,n:this.n,pb:null,pieces:this.P,start:L-this.finish,finish:L-this.start},{x:rev(this.x),y:rev(this.y),z:rev(this.z),th:rev(this.th,1,Math.PI),k:rev(this.k,-1),e:rev(this.e,-1),hl:rev(this.hr),hr:rev(this.hl),ll:rev(this.lr),lr:rev(this.ll),tl:rev(this.tr),tr:rev(this.tl),gl:rev(this.gr),gr:rev(this.gl)});
  // the pieces of ground lie where they lie (surface.js)
  const way=P=>P&&P.map(([s,d])=>[L-s,-d]).reverse();
  t.pave(K.surf&&K.surf.map(([a,b,kind,lo,hi,sl])=>lo&&typeof lo==='object'?[L-b,L-a,kind,{...lo,on:way(lo.on),off:way(lo.off)},undefined,sl]:[L-b,L-a,kind,...(lo===undefined||lo===null?[lo,hi]:[-(hi??9),-lo]),sl]),this.cold);
  t.tight=turn(this.tight);if(this.gale)t.gale=[L-this.gale[1],L-this.gale[0],-this.gale[2]];
  t.kit={...K,tun:K.tun&&[L-K.tun[1],L-K.tun[0]],gates:null,sec:null,surf:t.surfs};t.fwd=this;t.rv=this;t.of=K;t.up=true;this.rv=t;return t;}
 // lateral position of the solid barrier face
 lim(s,right){const a=right?this.lr:this.ll,h=right?this.hr:this.hl;return this.at(h,s)+this.at(a,s);}
 // where a tyre really has to stop: an earth bank already begins at its toe, before the drawn face
 edge(s,right){const l=this.lim(s,right);return this.typeAt(s,right)==='bank'?Math.min(l,this.at(right?this.hr:this.hl,s)+.55):l;}
 typeAt(s,right){const i=Math.max(0,Math.min(this.n-1,s|0));return this.types[right?this.tr[i]:this.tl[i]];}
}
export function trackFromPack(p){const a={};for(const k in p.h.track.a)a[k]=p.get(p.h.track.a[k]);return new Track(p.h.track,a);}
