// 山上往下看的鎮：不是背景畫，是那個鎮真正的房子、招牌、碼頭、漁船，開下去就是同一個地方（tools3/vista.py 挑出山上看得到的部分）
// The town below the mountain road. Its houses, signs, quays and boats are the very ones one drives past down there; only what can be seen from above was packed. At night its lamps burn, stand in the water of the harbour, and cars go through its streets
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {buildProps} from './props.js'
/** the trees of the slopes below join the wood of the road */
export function graft(veg,vis){
 const t=vis.h.trees,h=veg.h,n=h.count,A=veg.get(h.pos),B=veg.get(h.light),P=new Float32Array(A.length+t.n*4),L=new Uint8Array(B.length+t.n*8),g=veg.get.bind(veg)
 P.set(A);P.set(vis.get(t.pos),A.length);L.set(B);L.set(vis.get(t.light),B.length)
 h.count=n+t.n;h.pos='P';h.light='L';veg.get=a=>a==='P'?P:a==='L'?L:g(a)
 h.sets.f=h.sets.f.concat(t.sets.map(c=>[c[0],c[1],c[2],c[3],c[4].map(r=>[r[0],r[1]+n,r[2]])]))
 return veg
}
/* the air over a town one looks down on is thinner than the haze along the coast */const clear=f=>f.replace('vec3 fogC(vec3 c,vec3 P){','vec3 fogC(vec3 c,vec3 P){P=mix(cameraPosition,P,.50);'),FC=clear(FCOM)
const GV=VCOM+`in vec4 position;in vec4 aN;in vec4 aC;in vec4 aL;uniform vec3 uTo[2];out vec3 vN;out vec3 vC;out vec4 vL;out vec2 vU;void main(){vN=aN.xyz;vC=aC.rgb*aC.rgb;vL=aL;vec3 w=(modelMatrix*vec4(position.xyz,1.)).xyz;vU=vec2(dot(uTo[0],vec3(w.xz,1.)),dot(uTo[1],vec3(w.xz,1.)));place(w);}`
const GF=FC+`uniform sampler2D uG,uS,uL;in vec3 vN;in vec3 vC;in vec4 vL;in vec2 vU;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec2 e=smoothstep(vec2(.0),vec2(.012),vU)*smoothstep(vec2(1.),vec2(.988),vU);float in_=e.x*e.y;vec4 g=texture(uG,vU),s=texture(uS,vU);vec3 l=texture(uL,vU).rgb;
 vec3 a=mix(vC,g.rgb*g.rgb,in_);float sn=mix(dot(vL,uLmSel),dot(vec4(s.rg,0.,s.b),uLmSel),in_),ao=mix(vL.b,1.,in_*.8);
 /* where it is wood: crowns, one beside the other, lit from the side */float wood=smoothstep(.018,.045,a.g-a.r)*smoothstep(3.,9.,vW.y),px=length(fwidth(vW.xz));if(wood>.01){vec2 p=vW.xz*.17+vW.y*.05;float h0=vns(p)+.55*vns(p*2.3+4.),hx=vns(p+vec2(.17,0.))+.55*vns((p+vec2(.17,0.))*2.3+4.),hz=vns(p+vec2(0.,.17))+.55*vns((p+vec2(0.,.17))*2.3+4.),k=wood*(1.-smoothstep(1.6,6.,px));N=normalize(N+vec3(h0-hx,0.,h0-hz)*2.4*k);a*=mix(1.,.45+.75*h0,k);ao*=mix(1.,smoothstep(.1,1.1,h0),k*.7);}
 vec3 c=a*shI(N)*ao+uSunCol*sn*lit(uSunDir,N,V,a,.85,.03);c+=l*l*uLampK*a/PI*2.2*in_;fin(c,vW);}`
// lamps: a point of light that never gets smaller than a dot, and what of it stands in the water
const PV=VCOM+`in vec2 position;in vec3 aP;in vec4 aK;uniform float uOn,uPx;uniform vec3 uTo[2];uniform float uWet_;flat out vec4 vK;out vec2 vQ;out vec2 vU;
void main(){vQ=position;vK=aK;vec3 v=cameraPosition-aP;float d=length(v);vU=vec2(0.);if(uWet_<.5){float r=max(.42,uPx*d*1.5)*(1.+.4*aK.w);vec3 F=v/d,R=normalize(vec3(F.z,0.,-F.x)),U=cross(F,R);place(aP+F*.5+(R*position.x+U*position.y)*r*2.6);vK.rgb*=uOn*aK.w;}
 else{/* the place on the water that shows this lamp to the eye */float k=cameraPosition.y/max(cameraPosition.y+aP.y,.1);vec2 w=mix(cameraPosition.xz,aP.xz,k),D=normalize(aP.xz-cameraPosition.xz);float l=6.+.055*d*k,b=max(.55,uPx*d*1.4);vec2 q=w+D*position.y*l+vec2(-D.y,D.x)*position.x*b;vU=vec2(dot(uTo[0],vec3(q,1.)),dot(uTo[1],vec3(q,1.)));vK.rgb*=uOn*aK.w*.55;place(vec3(q.x,.22,q.y));}}`
const PF=FC+`flat in vec4 vK;in vec2 vQ;in vec2 vU;uniform float uWet_;uniform sampler2D uS;void main(){float r=length(vQ);if(r>1.)discard;float a;if(uWet_<.5)a=exp(-r*r*16.)*1.6+.10*exp(-r*3.)*(1.-r);else{if(texture(uS,vU).a>.5||vU.x<0.||vU.y<0.||vU.x>1.||vU.y>1.)discard;float n=vns(vec2(vW.x*.9+vW.z*.7,uTime*1.1)+vW.zx*.55);a=exp(-vQ.x*vQ.x*3.)*(1.-abs(vQ.y))*(.35+1.1*smoothstep(.35,.75,n));}
 vec3 f=fogC(vec3(1.),vW)-fogC(vec3(0.),vW);oC=vec4(vK.rgb*a*clamp(dot(f,vec3(.333)),0.,1.),0.);}`
const CV=VCOM+`in vec4 position;in vec3 normal;in vec4 aP;in vec4 aC;uniform float uOn;out vec3 vN;out vec3 vC;out vec3 vO;void main(){float c=cos(aP.w),s=sin(aP.w);vec3 p=position.xyz;vO=p;vN=vec3(c*normal.x-s*normal.z,normal.y,s*normal.x+c*normal.z);vC=position.w>.5?vec3(.03):aC.rgb;place(aP.xyz+vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z)*aC.w);}`
const CF=FC+`in vec3 vN;in vec3 vC;in vec3 vO;uniform float uOn;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec3 c=vC*shI(N)+uSunCol*.8*lit(uSunDir,N,V,vC,.4,.04);if(abs(vO.x)>2.1&&vO.y<.95&&vO.y>.55&&abs(vO.z)>.42)c+=(vO.x>0.?vec3(1.,.9,.72)*5.:vec3(1.,.03,.02)*2.2)*uOn;fin(c,vW);}`
export class Vista{
 /** tex: sg signs, g ground, s shadows and land, l lamps (all of the town), and what buildProps wants */
 constructor(pk,sh,tex){
  const G=this.group=new T.Group(),h=pk.h,U=this.U=Object.assign({},sh,{uRange:{value:new T.Vector4(9000,9000,9000,9000)}}),to={value:[new T.Vector3(...h.uv.slice(0,3)),new T.Vector3(...h.uv.slice(3,6))]};this.own=[]
  const P=buildProps(pk,U,{...tex,city:true,clear});P.group.remove(P.group.children[P.group.children.length-1]);G.add(P.group);this.houses=P.group
  const at=(q,n,a,k,nz)=>q.setAttribute(n,new T.BufferAttribute(pk.get(a),k,nz)),g=h.g,q=new T.BufferGeometry();at(q,'position',g.p,4,false);at(q,'aN',g.n,4,true);at(q,'aC',g.c,4,true);at(q,'aL',g.l,4,true);q.setIndex(new T.BufferAttribute(pk.get(g.i),1));q.boundingSphere=new T.Sphere(new T.Vector3(),g.r/g.sc)
  const gm=new T.Mesh(q,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},U,{uG:{value:tex.g},uS:{value:tex.s},uL:{value:tex.l},uTo:to}),vertexShader:GV,fragmentShader:GF,side:T.DoubleSide}));gm.matrixAutoUpdate=false;const e=gm.matrix.elements;e[0]=e[5]=e[10]=g.sc;e[12]=g.o[0];e[13]=g.o[1];e[14]=g.o[2];gm.matrixWorld.copy(gm.matrix);G.add(gm)
  // lamps, and the cars' lights among them
  const L=pk.get(h.lp),n=L.length/7,X=this.X=new Float32Array((n+CARS*2)*3),C=this.C=new Float32Array((n+CARS*2)*4);for(let i=0;i<n;i++){X.set([L[i*7],L[i*7+1],L[i*7+2]],i*3);C.set([L[i*7+3],L[i*7+4],L[i*7+5],Math.min(1.6,L[i*7+6])],i*4)}this.n=n
  const card=new Float32Array([-1,-1,1,-1,-1,1,1,1]),lamp=(wet,m)=>{const b=new T.InstancedBufferGeometry();b.setAttribute('position',new T.BufferAttribute(card,2));b.setIndex([0,1,2,1,3,2]);b.boundingSphere=new T.Sphere(this.mid,2e3);const p=new T.InstancedBufferAttribute(X,3),k=new T.InstancedBufferAttribute(C,4);p.setUsage(T.DynamicDrawUsage);k.setUsage(T.DynamicDrawUsage);b.setAttribute('aP',p);b.setAttribute('aK',k);b.instanceCount=m;const o=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},U,{uOn:this.on,uPx:this.px,uWet_:{value:wet},uTo:to,uS:{value:tex.s}}),vertexShader:PV,fragmentShader:PF,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}),q=new T.Mesh(b,o);q.frustumCulled=false;q.renderOrder=39-wet;q.matrixAutoUpdate=false;G.add(q);return q}
  this.mid=new T.Vector3(...g.o);this.on={value:0};this.px={value:.001};this.pts=lamp(0,n+CARS*2);this.wet=lamp(1,n)
  // the cars of the town: they keep to the streets that can be seen from here
  this.R=pk.get(h.ro);this.runs=[];const R=this.R,m=R.length/5;for(let i=0,a=-1;i<=m;i++){const ok=i<m&&(a<0||Math.hypot(R[i*5]-R[i*5-5],R[i*5+2]-R[i*5-3])<12);if(ok&&a<0)a=i;else if(!ok){if(a>=0&&i-a>30)this.runs.push([a,i-1]);a=i<m?i:-1}}
  this.cars=[];const len=this.runs.reduce((s,r)=>s+r[1]-r[0],0);for(let i=0;i<CARS;i++){let u=(i+.5)/CARS*len,r=this.runs.find(r=>(u-=r[1]-r[0])<0)||this.runs[0];if(!r)break;const w=Math.sin(i*91.7)*.5+.5,big=i%9===4;this.cars.push({r,u:Math.max(0,u+r[1]-r[0])*6,d:i%2?1:-1,v:8+5*w,big,c:PAINT[i*7%PAINT.length]})}
  const b=new T.InstancedBufferGeometry(),bx=(x0,x1,y0,y1,w,k)=>{const q=new T.BoxGeometry(x1-x0,y1-y0,w);q.translate((x0+x1)/2,(y0+y1)/2,0);return[q,k]},pcs=[bx(-2.15,2.15,.28,.98,1.75,0),bx(-1.35,.75,.98,1.44,1.5,1),bx(-1.2,.6,1.44,1.47,1.4,0)],ps=[],ns=[],ix=[];for(const[q,k]of pcs){const p=q.attributes.position.array,o=ps.length/4;for(let i=0;i<p.length;i+=3)ps.push(p[i],p[i+1],p[i+2],k);ns.push(...q.attributes.normal.array);for(const i of q.index.array)ix.push(i+o);q.dispose()}
  b.setAttribute('position',new T.BufferAttribute(new Float32Array(ps),4));b.setAttribute('normal',new T.BufferAttribute(new Float32Array(ns),3));b.setIndex(ix);this.cp=new Float32Array(CARS*4);this.cc=new Float32Array(CARS*4);this.cars.forEach((c,i)=>this.cc.set([...c.c,c.big?1.7:1],i*4));const a=new T.InstancedBufferAttribute(this.cp,4);a.setUsage(T.DynamicDrawUsage);b.setAttribute('aP',a);b.setAttribute('aC',new T.InstancedBufferAttribute(this.cc,4));b.instanceCount=this.cars.length
  const cm=this.cm=new T.Mesh(b,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},U,{uOn:this.on}),vertexShader:CV,fragmentShader:CF}));cm.frustumCulled=false;cm.matrixAutoUpdate=false;G.add(cm)
  this.at=new T.Vector3(...g.o);this.tex=[tex.sg.value,tex.g,tex.s,tex.l]
 }
 /** cam: the lens, h: how many dots the picture is high */
 update(cam,dt,h){
  const f=cam.position.distanceTo(this.at)<this.far;this.group.visible=f;if(!f)return
  const s=this.U,on=this.on.value=Math.min(1,s.uLampK.value.x/6);this.px.value=2*Math.tan(cam.fov*Math.PI/360)/h;this.pts.visible=this.wet.visible=on>.03
  const R=this.R,n=this.n;this.cars.forEach((c,i)=>{const[a,b]=c.r,L=(b-a)*6;c.u=(c.u+c.v*dt)%L;const u=c.d>0?c.u:L-c.u,k=Math.min(b-1,a+(u/6|0)),t=u/6-(k-a),j=k*5,sd=c.d*1.75,y=R[j+3]+(c.d>0?0:Math.PI),x=R[j]+(R[j+5]-R[j])*t-Math.sin(R[j+3])*sd,z=R[j+2]+(R[j+7]-R[j+2])*t+Math.cos(R[j+3])*sd,h=R[j+1]+(R[j+6]-R[j+1])*t,q=Math.cos(y),w=Math.sin(y);this.cp.set([x,h,z,y],i*4)
   const o=(n+i*2)*3,v=(n+i*2)*4,m=c.big?1.7:1;this.X.set([x+q*2.3*m,h+.75,z+w*2.3*m,x-q*2.3*m,h+.85,z-w*2.3*m],o);/* which end one sees */const p=cam.position,fr=(p.x-x)*q+(p.z-z)*w>0;this.C.set([1,.93,.78,fr?.85:.12,1,.05,.03,fr?0:.5],v)})
  this.cm.geometry.attributes.aP.needsUpdate=true;for(const m of[this.pts]){const g=m.geometry;for(const k of['aP','aK']){const a=g.attributes[k];a.clearUpdateRanges();a.addUpdateRange(this.n*a.itemSize,CARS*2*a.itemSize);a.needsUpdate=true}}
 }
 far=2600
 dispose(){this.group.traverse(m=>{m.geometry&&m.geometry.dispose();m.material&&m.material.dispose()})}
}
const CARS=34,PAINT=[[.52,.52,.50],[.30,.31,.32],[.02,.022,.026],[.24,.02,.016],[.03,.07,.18],[.60,.36,.03],[.45,.44,.40]]
