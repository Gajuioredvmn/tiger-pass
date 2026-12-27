// 路上的車也有真的會開的門：把整台車那一塊車門從模型上裁下來，門有厚度、門框裡看得到座位。車門開著的時候才用這一份
// Doors of ordinary cars. The door is cut out of the finished body along its own shut line, given an inside and a thickness, and hung on its front edge. Used only while one is open.
/** side: 1 right -1 left; P: the shut line seen from the side (x along the car, y up); belt: where the glass begins; seat: where he sits (x), z the hips when seated */
export const DOOR={
 taxi: {side:1, hinge:-.362,belt:1.0, seat:-.90,z:.40,P:[[-.362,.258],[-.362,1.412],[-.40,1.412],[-.80,1.386],[-.985,1.318],[-1.0,1.0],[-1.062,.90],[-1.066,.76],[-1.018,.57],[-.93,.40],[-.81,.258]]},
 sedan:{mir:[.50,.93,1.20,.84],side:-1,hinge:.688, belt:1.0, seat:-.02,z:.38,P:[[.685,.258],[.695,.60],[.692,.76],[.672,.90],[.595,1.0],[.21,1.332],[.075,1.380],[-.31,1.412],[-.352,1.412],[-.352,.258]]},
 suv:  {mir:[.55,1.06,1.34,.86],side:-1,hinge:.755, belt:1.135,seat:.02, z:.40,P:[[.755,.345],[.765,.60],[.745,1.06],[.62,1.13],[.60,1.225],[.235,1.507],[.11,1.552],[-.36,1.594],[-.40,1.594],[-.40,.345]]},
 hatch:{mir:[.45,.90,1.16,.80],side:-1,hinge:.660, belt:.975,seat:-.02,z:.36,P:[[.650,.254],[.675,.50],[.672,.66],[.645,.905],[.53,.975],[.525,1.065],[.21,1.347],[.10,1.380],[-.31,1.420],[-.35,1.420],[-.35,.254]]},
}
const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
/** a flat outline as triangles, anticlockwise */
export function ears(P){let L=P.map((p,i)=>i),A=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];A+=a[0]*b[1]-b[0]*a[1]}if(A<0)L.reverse();const T=[];let guard=200;while(L.length>3&&guard--){for(let i=0;i<L.length;i++){const n=L.length,a=P[L[(i+n-1)%n]],b=P[L[i]],c=P[L[(i+1)%n]];if(area(a,b,c)<=1e-9)continue;let ok=true;for(const k of L){const q=P[k];if(q===a||q===b||q===c)continue;if(area(a,b,q)>=0&&area(b,c,q)>=0&&area(c,a,q)>=0){ok=false;break}}if(ok){T.push([L[(i+n-1)%n],L[i],L[(i+1)%n]]);L.splice(i,1);break}}}if(L.length===3)T.push([...L]);return T}
/** l: one mesh of the pack {p,n,i,sc}; returns {shell,leaf}: {p Float (x y z material), n (x y z shade), i}. what: which materials are part of a door */
export function cut(pk,l,D,mats,frame=true){
 const p=pk.get(l.p),n=pk.get(l.n),ix=pk.get(l.i),sc=l.sc,nk=1/127,P=[],N=[],V=[];for(let i=0;i<p.length;i+=4){P.push(p[i]*sc,p[i+1]*sc,p[i+2]*sc,p[i+3]);N.push(n[i]*nk,n[i+1]*nk,n[i+2]*nk,n[i+3]*nk)}
 const skin=new Set(['paint','black','gap','glass','film','chrome','chromed','cover'].map(k=>mats.indexOf(k))),card=new Set(['int','cloth','leather','cloth2'].map(k=>mats.indexOf(k))),T=ears(D.P).map(t=>t.map(i=>D.P[i])),sg=D.side
 const x0=Math.min(...D.P.map(q=>q[0])),x1=Math.max(...D.P.map(q=>q[0])),y0=Math.min(...D.P.map(q=>q[1])),y1=Math.max(...D.P.map(q=>q[1])),shell=[],leaf=[]
 const mid=(a,b,t)=>{const k=P.length/4;for(let c=0;c<3;c++)P.push(P[a*4+c]+(P[b*4+c]-P[a*4+c])*t);P.push(P[a*4+3]);for(let c=0;c<4;c++)N.push(N[a*4+c]+(N[b*4+c]-N[a*4+c])*t);return k}
 const fan=(L,q)=>{for(let i=2;i<q.length;i++)L.push(q[0],q[i-1],q[i])}
 for(let i=0;i<ix.length;i+=3){const t=[ix[i],ix[i+1],ix[i+2]],m=P[t[0]*4+3];let a=9,b=-9,c=9,d=-9,z=9,zo=-9;for(const v of t){const x=P[v*4],y=P[v*4+1];a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);d=Math.max(d,y);z=Math.min(z,P[v*4+2]*sg);zo=Math.max(zo,P[v*4+2]*sg)}
  const deep=(c+d)/2>D.belt+.02?.46:.64;if(!(skin.has(m)&&z>deep||card.has(m)&&z>.66)||D.mir&&a>D.mir[0]&&c>D.mir[1]&&d<D.mir[2]&&zo>D.mir[3]/* the mirror stays where it is */||b<x0||a>x1||d<y0||c>y1){shell.push(...t);continue}
  let rest=[t];for(const tr of T){const next=[];for(let poly of rest){let gone=false;for(let e=0;e<3;e++){const u=tr[e],w=tr[(e+1)%3],f=v=>area(u,w,[P[v*4],P[v*4+1]]);const F=poly.map(f);if(F.every(q=>q>=-1e-7))continue;if(F.every(q=>q<=1e-7)){next.push(poly);gone=true;break}const keep=[],out=[];for(let j=0;j<poly.length;j++){const k=(j+poly.length-1)%poly.length,s=poly[k],v=poly[j],fs=F[k],fv=F[j];if(fs*fv<0){const q=mid(s,v,fs/(fs-fv));keep.push(q);out.push(q)}if(fv>=0)keep.push(v);if(fv<=0)out.push(v)}if(out.length>2)next.push(out);poly=keep;if(poly.length<3){gone=true;break}}if(!gone)fan(leaf,poly)}rest=next;if(!rest.length)break}
  for(const q of rest)fan(shell,q)}
 // how far out the metal is along the shut line
 const edge=[],pack=L=>{const u=new Map(),p=[],n=[],i=[];for(const v of L){let k=u.get(v);if(k===undefined){k=u.size;u.set(v,k);for(let c=0;c<4;c++){p.push(P[v*4+c]);n.push(N[v*4+c])}}i.push(k)}return{p:new Float32Array(p),n:new Float32Array(n),i:new Uint16Array(i)}};if(!frame)return{shell:pack(shell),leaf:pack(leaf)};D.P.forEach((q,i)=>{const w=D.P[(i+1)%D.P.length],n=Math.max(1,Math.ceil(Math.hypot(w[0]-q[0],w[1]-q[1])/.09));for(let k=0;k<n;k++)edge.push([q[0]+(w[0]-q[0])*k/n,q[1]+(w[1]-q[1])*k/n])})
 const PA=mats.indexOf('paint'),GA=mats.indexOf('gap'),BK=mats.indexOf('black'),mx=(x0+x1)/2,my=(y0+y1)/2,near=(x,y)=>{/* where the sheet is, straight in from the side */const l=Math.hypot(mx-x,my-y)||1;x+=(mx-x)/l*.004;y+=(my-y)/l*.004;let z=0,zb=0,far=1e9,zf=.8;for(let k=0;k<leaf.length;k+=3){const A=leaf[k]*4,B=leaf[k+1]*4,C=leaf[k+2]*4,m=P[A+3];if(m!==PA&&m!==GA&&m!==BK)continue;const d=(P[B]-P[A])*(P[C+1]-P[A+1])-(P[B+1]-P[A+1])*(P[C]-P[A]);if(Math.abs(d)>1e-9){const u=((x-P[A])*(P[C+1]-P[A+1])-(y-P[A+1])*(P[C]-P[A]))/d,v=((P[B]-P[A])*(y-P[A+1])-(P[B+1]-P[A+1])*(x-P[A]))/d;if(u>-.02&&v>-.02&&u+v<1.02){const q=(P[A+2]+u*(P[B+2]-P[A+2])+v*(P[C+2]-P[A+2]))*sg;if(m===BK)zb=Math.max(zb,q);else if(q>z)z=q}}for(const V of[A,B,C]){const e=(P[V]-x)**2+(P[V+1]-y)**2;if(e<far){far=e;zf=P[V+2]*sg}}}return z||zb||zf}
 for(const e of edge)e.push(near(e[0],e[1])-.0)
 const add=(L,q,mt,ao,ref)=>{const a=q.map(([x,y,z])=>{P.push(x,y,z,mt);return P.length/4-1}),u=[1,2].map(k=>[0,1,2].map(c=>q[k][c]-q[0][c]));let v=[u[0][1]*u[1][2]-u[0][2]*u[1][1],u[0][2]*u[1][0]-u[0][0]*u[1][2],u[0][0]*u[1][1]-u[0][1]*u[1][0]];const k=1/(Math.hypot(...v)||1),s=v[0]*ref[0]+v[1]*ref[1]+v[2]*ref[2]<0?-1:1;v=v.map(c=>c*k*s);for(let i=0;i<q.length;i++)N.push(...v,ao);fan(L,a)}
 const BL=mats.indexOf('black'),IN=mats.indexOf('int'),CL=mats.indexOf('cloth'),cx=(x0+x1)/2,cy=(y0+y1)/2,put=(x,y,z)=>[x,y,z*sg]
 edge.forEach((a,i)=>{const b=edge[(i+1)%edge.length],ux=b[1]-a[1],uy=a[0]-b[0],k=1/(Math.hypot(ux,uy)||1),nx=ux*k,ny=uy*k,out=(nx*((a[0]+b[0])/2-cx)+ny*((a[1]+b[1])/2-cy))<0?-1:1,ox=nx*out,oy=ny*out,q=(e,o,dz)=>put(e[0]-ox*o,e[1]-oy*o,e[2]-dz)
  // the edge of the door, then the black seal, and the frame it closes against
  add(leaf,[q(a,.002,.001),q(b,.002,.001),q(b,.010,.040),q(a,.010,.040)],PA,.8,[ox,oy,0]);add(leaf,[q(a,.010,.040),q(b,.010,.040),q(b,.034,.062),q(a,.034,.062)],BL,.7,[ox,oy,-sg])
  add(shell,[q(a,-.001,.001),q(b,-.001,.001),q(b,.004,.075),q(a,.004,.075)],PA,.55,[-ox,-oy,0]);add(shell,[q(a,.004,.075),q(b,.004,.075),q(b,.026,.100),q(a,.026,.100)],BL,.5,[-ox,-oy,0])})
 // the inside of the door: a panel up to the glass, an arm rest, a pocket
 const low=[];edge.forEach((a,i)=>{const b=edge[(i+1)%edge.length],B=D.belt-.004,pt=e=>[e[0]+(cx-e[0])*.075,e[1]+(cy-e[1])*.055,e[2]-.064],f=(e,g)=>{const t=(B-e[1])/(g[1]-e[1]);return[e[0]+(g[0]-e[0])*t,B,e[2]+(g[2]-e[2])*t]};if(a[1]<=B)low.push(pt(a));if((a[1]<=B)!==(b[1]<=B))low.push(pt(f(a,b)))})
 for(const t of ears(low))add(leaf,t.map(i=>put(...low[i])),IN,.75,[0,0,-sg])
 const zi=low.reduce((s,q)=>s+q[2],0)/low.length,bx=(x,y,z,a,b,c,m)=>{for(const[u,v,w]of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const e=u?[[0,-1,-1],[0,1,-1],[0,1,1],[0,-1,1]]:v?[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]]:[[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0]];add(leaf,e.map(([i,j,k])=>put(x+(i+u)*a,y+(j+v)*b,z+(k+w)*c)),m,.75,[u,v,w*sg])}}
 bx(cx,D.belt-.245,zi-.022,(x1-x0)*.27,.026,.024,CL);bx(cx-.02,D.belt-.52,zi-.014,(x1-x0)*.30,.070,.015,BL)
 let zh=0;{let b=9;for(const e of edge){const d=Math.abs(e[0]-D.hinge)+Math.max(0,e[1]-D.belt)*4;if(d<b){b=d;zh=e[2]}}}
 return{shell:pack(shell),leaf:pack(leaf),hinge:[D.hinge,0,(zh-.030)*sg],edge}
}
