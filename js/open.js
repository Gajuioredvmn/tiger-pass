// 開放的地方：車子可以離開馬路。地面多高、是什麼做的、哪裡有東西擋著，都從蓋好的模型量出來（tools: ground.py），看到什麼就撞到什麼
// A place to roam. On the road everything stays as it was (track.js); beside it the ground picture takes over: height, what it is made of, and the distance to the next solid thing.
import {bodyBounds} from './cars.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
/** 離開馬路以後的地面。g 抓地　rough 顛不顛　drag 拖住車子（每秒掉幾公尺，越快越多）　k 揚起什麼（kick.js 的編號） */
export const LAND_=[
 {n:'空地',  g:.97,rough:.04,drag:0,  k:0},
 {n:'鋪面',  g:.95,rough:.10,drag:0,  k:0},
 {n:'草地',  g:.74,rough:.42,drag:.8, k:0},
 {n:'海灘',  g:.60,rough:.55,drag:1.7,k:3},
 {n:'草叢',  g:.62,rough:.85,drag:5.5,k:16},
 {n:'水',    g:.25,rough:.10,drag:11, k:5},
 {n:'土路',  g:.80,rough:.38,drag:.35,k:11},
]
export class Ground{
 constructor(pk){const h=this.h=pk.h;this.H=pk.get(h.H);this.K=pk.get(h.K);this.S=pk.get(h.S);this.x0=h.x0;this.z0=h.z0;this.w=h.w;this.hh=h.h;this.sw=h.sw;this.sh=h.sh}
 y(x,z){const u=cl(x-this.x0-.5,0,this.w-1.001),v=cl(z-this.z0-.5,0,this.hh-1.001),i=u|0,j=v|0,f=u-i,g=v-j,o=j*this.w+i,H=this.H;return this.h.y0+this.h.ky*((H[o]*(1-f)+H[o+1]*f)*(1-g)+(H[o+this.w]*(1-f)+H[o+this.w+1]*f)*g)}
 kind(x,z){const i=(x-this.x0)|0,j=(z-this.z0)|0;return i<0||j<0||i>=this.w||j>=this.hh?4:this.K[j*this.w+i]}
 /** metres to the next solid thing, less than nothing inside it */
 sd(x,z){const u=(x-this.x0)*2-.5,v=(z-this.z0)*2-.5;if(u<1||v<1||u>this.sw-2||v>this.sh-2)return-1;const i=u|0,j=v|0,f=u-i,g=v-j,o=j*this.sw+i,S=this.S;return((S[o]*(1-f)+S[o+1]*f)*(1-g)+(S[o+this.sw]*(1-f)+S[o+this.sw+1]*f)*g)/16-2}
 /** which way is out */
 out(x,z,o){const e=.5;let a=this.sd(x+e,z)-this.sd(x-e,z),b=this.sd(x,z+e)-this.sd(x,z-e);const l=Math.hypot(a,b);if(l<1e-4){o.x=0;o.z=0;return 0}o.x=a/l;o.z=b/l;return l}
}
const OPENT={curb:1,street:1,plaza:1}
/** every road near a place, whichever it belongs to: samples of all pieces in squares of 12 m */
const CELL=12
class Near{
 constructor(t){const M=this.M=new Map(),P=t.P||[[0,t.L]];for(const[a,b]of P)for(let i=a;i<=b;i+=2){const k=this.key(t.x[i],t.z[i]);let l=M.get(k);if(!l)M.set(k,l=[]);l.push(i)}}
 key(x,z){return Math.floor(x/CELL)*8192+Math.floor(z/CELL)}
 /** the road whose edge is nearest, among those at that height. s0: where the car is now (its own road does not count) */
 find(t,x,z,y,s0,o){let b=26,bi=-1;const u=Math.floor(x/CELL),v=Math.floor(z/CELL),q0=t.P?t.piece(s0):null;for(let i=u-2;i<=u+2;i++)for(let j=v-2;j<=v+2;j++){const l=this.M.get(i*8192+j);if(l)for(const s of l){if(Math.abs(s-s0)<34&&(!q0||s>=q0[0]&&s<=q0[1]))continue;const e=Math.hypot(x-t.x[s],z-t.z[s])-(t.hl[s]+t.hr[s])*.5;if(e<b&&Math.abs(t.y[s]-y)<2.4){b=e;bi=s}}}
  if(bi<0)return null;t.locate(x,z,bi,o);o.e=gapTo(t,o.s,o.d,x,z);return o}
}
/** how far outside the tarmac a place lies, also past the end of a street */
export function gapTo(t,s,d,x,z){const over=Math.abs(d)-t.at(d>0?t.hr:t.hl,s);let u=0;if(t.P){const q=t.piece(s);if(q[0]&&(s<q[0]+.05||s>q[1]-.05)){const h=t.th_(s);u=((x-t.at(t.x,s))*Math.cos(h)+(z-t.at(t.z,s))*Math.sin(h))*(s<q[0]+.05?-1:1)}}return Math.max(0,over,u)}
/** a road that lies in open country. K.shut: sides of it that are walls although they look like a street, K.decks: where it runs above the ground */
export function lie(t,gr){
 if(t.land===gr)return t
 const K=t.of||t.kit||{},L=t.L,flip=!!t.fwd,n=t.n,A=[new Uint8Array(n),new Uint8Array(n)],base=t.surf;t.land=gr;t.deck=new Uint8Array(n)
 const span=(a,b)=>flip?[L-b,L-a]:[a,b]
 for(let i=0;i<n;i++){A[0][i]=OPENT[t.types[t.tl[i]]]||0;A[1][i]=OPENT[t.types[t.tr[i]]]||0}
 for(const[a,b,sd]of K.shut||[]){const[p,q]=span(a,b),r=(sd>0)!==flip?1:0;for(let i=Math.max(0,p|0);i<Math.min(n,q);i++)A[r][i]=0}
 for(const[a,b]of K.decks||[]){const[p,q]=span(a,b);for(let i=Math.max(0,p|0);i<Math.min(n,q);i++){t.deck[i]=1;A[0][i]=A[1][i]=0}}
 /** may a car leave the road on that side? */
 t.free=(s,right)=>A[right?1:0][cl(s|0,0,n-1)]===1
 // junctions, seen from both roads: [s, half the width, no faster than]
 if(t.info.mouths){const B=t.fwd||t,at=s=>{const q=B.far(s);return flip?B.mir(q):q};t.mouths=t.info.mouths.flatMap(([s,,h,p])=>[[at(s),h,15],[at(p),4,15]])}
 t.near=new Near(t)
 // beside the road the picture of the ground takes over within a metre
 t.surf=(s,d,o,x,z,y)=>{base.call(t,s,d,o);if(x===undefined)return o;const right=d>0,over=o.edge,i=cl(s|0,0,n-1),low=y!==undefined&&y<o.y-1.7;let u=0;if(t.P){const q=t.piece(s);if(q[0]&&(s<q[0]+.02||s>q[1]-.04)){const h=t.th_(s);u=((x-t.at(t.x,s))*Math.cos(h)+(z-t.at(t.z,s))*Math.sin(h))*(s<q[0]+.05?-1:1)}}let k=low?1:u>0?Math.max(sm(0,.8,u),over>0?1:0):over<=0?0:A[right?1:0][i]?sm(0,.9,over):Math.abs(d)>t.lim(s,right)+.7?1:0;if(k<=0)return o
  const q=LAND_[gr.kind(x,z)],y1=gr.y(x,z);o.y+=(y1-o.y)*k;o.mu+=(q.g-o.mu)*k;o.rough+=(q.rough-o.rough)*k;o.gut=0;o.edge=over*(1-k)+(q.drag>.3?.2:-.6)*k;o.off=k;o.drag=q.drag*k;o.kd=q.k;return o}
 return t}
/** the road as one car knows it. While it is free there is no bend to follow, no edge to keep away from and nothing against turning round (drive.js asks all of that) */
export function hand(t,C){const o=Object.create(t);C.free=C.free||0;C.fh=C.fg=C.fe=0;
 o.root=t;o.at=(a,s)=>{if(C.free){if(a===t.k)return 0;if(a===t.g)return C.fg;if(a===t.e)return C.fe;if(a===t.hl||a===t.hr)return 60}return t.at(a,s)}
 o.th_=s=>C.free?C.fh:t.th_(s);o.edge=(s,r)=>C.free||t.free(s,r)?999:t.edge(s,r);o.lim=(s,r)=>C.free||t.free(s,r)?(C.free?999:t.lim(s,r)+6):t.lim(s,r)
 for(const k of['pos','locate','locateFull','surf','typeAt'])o[k]=(...a)=>t[k](...a);return o}
const O={},P={},N={x:0,z:0},Q={}
/** once every step, before the tyres: is it off the road, at a junction, or turning round? I: the pedals */
export function roam(C,dt,I){
 const t=C.tr.root;if(!t)return;if(t.near&&(C.tk=((C.tk||0)+1)%7)===0)change(t,C);const g=t.land,s=C.loc.s,d=C.loc.d,right=d>0,hw=t.at(right?t.hr:t.hl,s),i=cl(s|0,0,t.n-1),v=C.spd,hv=v>1.6&&C.fwd>-.2?Math.atan2(C.vz,C.vx):C.psi,he=wrap(C.psi-t.th_(s)),st=Math.abs(I.st)
 const roadY=t.at(t.y,s),below=C.y-C.zcg<roadY-1.9;C.low=below
 const off=below||t.P&&gapTo(t,s,d,C.x,C.z)>1.2&&s>t.L||Math.abs(d)>hw+.35&&(t.free(s,right)||Math.abs(d)>t.lim(s,right)+.7);C.offR=off
 // 想掉頭：慢下來、方向打到底，或拉手煞車甩過去
 C.turnT=st>.86&&v<13.5&&Math.abs(t.at(t.k,s+v*.5))<.014?(C.turnT||0)+dt:Math.max(0,(C.turnT||0)-dt*3)
 const spin=I.hb>.3&&st>.55&&v<24&&v>4,mouth=nearMouth(t,s,C)
 if(off||mouth||C.turnT>.38||spin||Math.abs(he)>1.05){C.free=1;C.back_=0}else if(C.free){C.back_=(C.back_||0)+dt;if(Math.abs(he)<.55&&C.back_>.30)C.free=0}
 if(C.free){C.fh=hv;const c=Math.cos(hv),n=Math.sin(hv);if(off){const e=1.6;C.fg=cl((g.y(C.x+c*e,C.z+n*e)-g.y(C.x-c*e,C.z-n*e))/(2*e),-.9,.9);C.fe=cl(-(g.y(C.x-n*e,C.z+c*e)-g.y(C.x+n*e,C.z-c*e))/(2*e),-.6,.6)}
  else{/* on the tarmac, but not along it */const q=t.at(t.g,s),e=t.at(t.e,s),th=t.th_(s),a=Math.cos(hv-th),b=Math.sin(hv-th);C.fg=q*a-e*b;C.fe=e*a+q*b}}
}
/** junctions: [s, right?, half the width of the mouth]. Close to one the driver may turn in */
function nearMouth(t,s,C){const M=t.mouths;if(!M)return false;for(const m of M)if(Math.abs(s-m[0])<m[1]+9&&C.spd<m[2])return true;return false}
/** 換到別條路上：開著開著，離另一條路比較近了 */
const F={}
function change(t,C){const l=C.loc,y=C.y-C.zcg,e0=gapTo(t,l.s,l.d,C.x,C.z)+(Math.abs(t.at(t.y,l.s)-y)>2.4?30:0);if(e0<.05)return false;const o=t.near.find(t,C.x,C.z,y,l.s,F);if(!o||o.e>e0-(e0>2.5?1.2:.35))return false;l.s=o.s;l.d=o.d;C.s=o.s;C.d=o.d;C.hop=(C.hop||0)+1;C.free=1;C.back_=0;return true}
// The distance field is bilinear on a half-metre grid. A bumper can
// straddle a raised corner even when the two ends and centre are clear.
// Visit the grid crossings along each edge. Inside a cell the distance
// along a line is quadratic, so an interior minimum costs one more probe.
function nearby(g,h,x,z,d){
 if(d<h.gap&&g.out(x,z,N)){
  h.gap=d;h.nx=N.x;h.nz=N.z;h.px=x;h.pz=z
 }
}
function traceEdge(g,h,x,z,dx,dz){
 const u=(x-g.x0)*2-.5,v=(z-g.z0)*2-.5
 const du=dx?Math.abs(.5/dx):Infinity,dv=dz?Math.abs(.5/dz):Infinity
 let tx=dx?(dx>0?Math.floor(u)+1-u:u-Math.ceil(u)+1)*du:Infinity
 let tz=dz?(dz>0?Math.floor(v)+1-v:v-Math.ceil(v)+1)*dv:Infinity
 let a=0,da=g.sd(x,z)
 nearby(g,h,x,z,da)
 while(a<1){
  const b=Math.min(1,tx,tz),X=x+b*dx,Z=z+b*dz,db=g.sd(X,Z)
  nearby(g,h,X,Z,db)
  // Axis-parallel intervals are linear. Distant intervals cannot
  // reach a kerb between two samples in the same cell.
  if(dx*dz!==0&&b>a&&Math.min(da,db)<.8){
   const m=(a+b)*.5,dm=g.sd(x+m*dx,z+m*dz)
   const k=2*(da+db-2*dm)
   if(k>1e-7&&Math.abs(da-db)<k){
    const t=.5+(da-db)/(2*k),r=a+(b-a)*t
    nearby(g,h,x+r*dx,z+r*dz,da-k*t*t)
   }
  }
  if(tx<=b)tx+=du
  if(tz<=b)tz+=dv
  a=b;da=db
 }
}
// One response for both the player's car and loose traffic. The hull
// includes both bumper faces, flanks and the part that carries the mirrors.
export function projectHull(g,o,front,rear,w,mirror,margin){
 if(g.sd(o.x,o.z)>Math.hypot(Math.max(front,rear),mirror)+.45)return
 const c=Math.cos(o.psi),s=Math.sin(o.psi),h=o.streetWall??={}
 const x0=o.x,z0=o.z
 let px=0,pz=0
 // A rounded nose can have two normals on adjoining cells. Resolve
 // any residual depth before integration returns, with one impulse.
 for(let pass=0;pass<5;pass++){
  h.gap=margin
  for(let sign=-1;sign<=1;sign+=2){
   const l=sign>0?front:-rear
   traceEdge(g,h,o.x+c*l+s*w,o.z+s*l-c*w,-2*s*w,2*c*w)
   traceEdge(g,h,o.x-c*rear-s*w*sign,o.z-s*rear+c*w*sign,c*(front+rear),s*(front+rear))
   if(mirror>w)traceEdge(g,h,o.x+c*.25-s*mirror*sign,o.z+s*.25+c*mirror*sign,c*.5,s*.5)
  }
  const depth=margin-h.gap
  if(depth<.00001)break
  if(pass===0){px=h.px;pz=h.pz}
  const push=Math.min(depth,.5)
  o.x+=h.nx*push;o.z+=h.nz*push
  if(depth>.5)break
  if(g.sd(h.px+h.nx*push,h.pz+h.nz*push)>=margin-.002&&depth<.009)break
 }
 const dx=o.x-x0,dz=o.z-z0
 if(!dx&&!dz)return
 h.push=Math.hypot(dx,dz)
 h.nx=dx/h.push;h.nz=dz/h.push;h.px=px;h.pz=pz
 return h
}
// Physics and the fraction of a tick drawn by the camera must agree
// about which side of an overpass or tunnel is solid.
export function streetGround(C){
 const t=C.tr?.root
 if(!t?.land||!C.loc)return
 const s=cl(C.loc.s|0,0,t.n-1);if(t.deck[s]&&!C.low)return
 // A bumper may have reached the divider while the centre is
 // still on the bridge. Keep the tunnel ceiling out of the test.
 if(!C.low&&Math.abs(C.loc.d)<t.lim(C.loc.s,C.loc.d>0)&&!t.free(s,true)&&!t.free(s,false)){
  if(t.types?.[t.tl[s]]==='tunnel'||
     !t.free(s-3,true)&&!t.free(s-3,false)&&!t.free(s+3,true)&&!t.free(s+3,false))return
 }
 return t.land
}
// The tyre step and traffic step share a boundary. Only the tyre step
// applies rolling resistance, impact damage, steering and sound.
export function projectStreet(C){
 const g=streetGround(C)
 if(!g)return
 const t=C.tr.root,p=C.sp
 const body=bodyBounds[p.id],w=body?.[2]??p.W/2
 const hit=projectHull(g,C,body?.[0]??p.L/2,body?.[1]??p.L/2,w,body?.[3]??w,.045)
 if(!hit)return
 t.locate(C.x,C.z,C.loc.s,C.loc)
 C.s=C.loc.s;C.d=C.loc.d
 return hit
}
/** 開到路面以外拖住車子；碰到東西彈開、擦過去。每一步在輪胎之後做一次 */
export function meet(C,dt){
 const t=C.tr.root;if(!t)return;const p=C.sp,v0=Math.hypot(C.vx,C.vz)
 {let dr=0;for(const w of C.w)if(w.sf.off&&w.Fz>150)dr+=(w.sf.drag||0)*.25;if(dr>0&&v0>.3){const a=dr*(.25+.75*cl(v0/16,0,1.7))*dt/v0;C.vx-=C.vx*Math.min(.5,a);C.vz-=C.vz*Math.min(.5,a)}}
 const wall=projectStreet(C)
 if(!wall)return
 const {px,pz,nx:bx,nz:bz}=wall,c=Math.cos(C.psi),n=Math.sin(C.psi)
 const rx=px-C.x,rz=pz-C.z,vx=C.vx-C.r*rz,vz=C.vz+C.r*rx,vn=vx*bx+vz*bz
 if(vn<0){const rn=rx*bz-rz*bx,im=1/p.m+rn*rn/C.Iz,J=-vn*1.22/im,tx=-bz,tz=bx,vt=vx*tx+vz*tz,Jt=cl(-vt*p.m*.5,-J*.12,J*.12),ix=bx*J+tx*Jt,iz=bz*J+tz*Jt;C.vx+=ix/p.m;C.vz+=iz/p.m;C.r=cl(C.r+(rx*iz-rz*ix)/C.Iz,-2.8,2.8)
  // glancing along a wall costs little, driving into it costs what it costs
  const hit=-vn;if(hit>1.6){const q=1-Math.min(.55,Math.max(0,hit-2.4)*.032);C.vx*=q;C.vz*=q}
  if(hit>1.1&&(C.wallT<=0||hit>(C.wallV||0)+2.5)){C.ev.push({t:'wall',v:hit,x:px,z:pz,right:rx*-n+rz*c>0,ty:'block',open:1});C.wallT=.22;C.wallV=hit}}
 // the nose comes round until the car lies along the wall
 {const a=wrap(C.psi-Math.atan2(bz,bx));if(Math.abs(a)>1.6&&Math.abs(a)<3.05&&C.thr>.15&&C.spd<16)C.psi+=-Math.sign(a)*Math.min(Math.abs(a)-1.5708,dt*1.3)}
 C.scr=Math.max(C.scr,cl(v0/14,0,1));C.scrP={x:px,z:pz,right:rx*-n+rz*c>0};C.dent(px,pz,Math.max(.36*C.scr,Math.max(0,-vn)*.06))
}
/** how deep the water is where the car stands */
export const depth=C=>{const t=C.tr.root;if(!t||t.deck[cl(C.loc.s|0,0,t.n-1)]&&!C.low)return 0;return t.land.kind(C.x,C.z)===5?-Math.min(0,C.y-C.zcg+.15):0}
