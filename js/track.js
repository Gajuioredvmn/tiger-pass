// Road geometry queries used by physics, AI, cameras and scenery. Pure logic (also runs in Node).
// s = chainage in metres along the centre line, d = lateral offset in metres (right of travel = +).
import {bridgeSpans} from './weather.js'
import {pave} from './surface.js'
export class Track{
 constructor(info,arr){this.info=info;this.n=info.n;this.L=info.n-1;Object.assign(this,arr);this.types=info.types;this.start=info.start;this.finish=info.finish;
  const n=this.n;this.g=new Float32Array(n);for(let i=0;i<n;i++){const a=Math.max(0,i-2),b=Math.min(n-1,i+2);const ds=Math.hypot(this.x[b]-this.x[a],this.z[b]-this.z[a]);this.g[i]=(this.y[b]-this.y[a])/ds;}
  this.bridges=bridgeSpans(this);this.ds=1;}
 at(a,s){s=s<0?0:s>this.L-.001?this.L-.001:s;const i=s|0,f=s-i;return a[i]*(1-f)+a[i+1]*f;}
 th_(s){s=s<0?0:s>this.L-.001?this.L-.001:s;const i=s|0,f=s-i;return this.th[i]+(this.th[i+1]-this.th[i])*f;}
 // world position of (s,d) with height h over the road plane
 pos(s,d,h=0,o={}){const x=this.at(this.x,s),y=this.at(this.y,s),z=this.at(this.z,s),t=this.th_(s),c=Math.cos(t),sn=Math.sin(t);const e=this.at(this.e,s);const hl=d<0?this.at(this.hl,s):this.at(this.hr,s);const dc=Math.max(-hl-.3,Math.min(hl+.3,d));o.x=x-sn*d;o.y=y-e*dc+h;o.z=z+c*d;o.th=t;return o;}
 // project a world point; hint = previous chainage
 locate(x,z,hint,o){let s=hint<0?0:hint>this.L-.01?this.L-.01:hint,d=0;for(let k=0;k<4;k++){const i=s|0,f=s-i;const px=this.x[i]*(1-f)+this.x[i+1]*f,pz=this.z[i]*(1-f)+this.z[i+1]*f,t=this.th[i]+(this.th[i+1]-this.th[i])*f;const c=Math.cos(t),sn=Math.sin(t),dx=x-px,dz=z-pz;const a=dx*c+dz*sn;d=-dx*sn+dz*c;const kd=1-this.k[i]*d;const st=a/(kd<.25?.25:kd);s+=st;if(s<0)s=0;else if(s>this.L-.01)s=this.L-.01;if(st<.002&&st>-.002)break;}o.s=s;o.d=d;return o;}
 locateFull(x,z,o){let b=1e18,bi=0;for(let i=0;i<this.n;i+=4){const q=(x-this.x[i])**2+(z-this.z[i])**2;if(q<b){b=q;bi=i;}}return this.locate(x,z,bi,o);}
 // surface under a tyre: height, grip multiplier, roughness, gutter state
 surf(s,d,o){const i=s<0?0:s>this.L-1.01?this.L-2:s|0,f=s-i;const L=d<0;const hw=L?this.hl[i]*(1-f)+this.hl[i+1]*f:this.hr[i]*(1-f)+this.hr[i+1]*f;const ad=L?-d:d;const e=this.e[i]*(1-f)+this.e[i+1]*f;const over=ad-hw;const dc=over>.3?(L?-hw-.3:hw+.3):d;let y=this.y[i]*(1-f)+this.y[i+1]*f-e*dc;
  // gentle undulation and patchwork of an old mountain road
  y+=.0045*Math.sin(s*.83+d*.9)+.0035*Math.sin(s*1.71-d*1.3)+.006*Math.sin(s*.241+1.3*d);
  o.mu=1;o.rough=0;o.gut=0;o.edge=over;
  if(over>0){const g=L?this.gl[i]:this.gr[i];const t=this.types[L?this.tl[i]:this.tr[i]];
   if(g){if(over>.05&&over<.58){const q=(over-.315)/.265;const w=1-q*q;y-=.125*w*w*(3-2*w);o.gut=1;o.mu=.95;}else o.mu=.9;}
   else if(t==='bank'){y-=.02;o.mu=over>.55?.62:.88;o.rough=over>.55?1:.25;}
   else if(t==='curb'||t==='house'||t==='bridge'||t==='tunnel'){y+=over>.05?(t==='curb'?.09:.16):0;o.mu=.85;o.rough=.55;}
   else if(t==='plaza'||t==='street'){o.mu=1;}
   else{o.mu=over>.35?.78:.95;o.rough=over>.35?.6:.1;y-=.02;}}
  o.y=y;return o;}
 /** cars stand in the bays beside the road there: nobody drives further than their noses. [right side?, from, to] */
 fence(list,m=3.95){for(const[r,a,b]of list||[]){const A=r?this.lr:this.ll;for(let i=a;i<=b;i++)A[i]=Math.min(A[i],m);}return this;}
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
 flip(){const n=this.n,L=this.L,K=this.kit||{};if(this.rv&&this.rv.of===K&&this.rv.cold===this.cold)return this.rv;
  const rev=(A,k=1,o=0)=>{const B=new A.constructor(n);for(let i=0;i<n;i++)B[i]=A[n-1-i]*k+o;return B;},turn=l=>l&&l.map(([a,b,...q])=>[L-b,L-a,...q]);
  const t=new Track({...this.info,start:L-this.finish,finish:L-this.start},{x:rev(this.x),y:rev(this.y),z:rev(this.z),th:rev(this.th,1,Math.PI),k:rev(this.k,-1),e:rev(this.e,-1),hl:rev(this.hr),hr:rev(this.hl),ll:rev(this.lr),lr:rev(this.ll),tl:rev(this.tr),tr:rev(this.tl),gl:rev(this.gr),gr:rev(this.gl)});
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
