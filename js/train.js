// The little red train of the forest railway beside 阿里山公路: a hood diesel, always at the downhill end, and four coaches.
// Three of them: one pulls out of 阿里山 station while you wait for the start and runs beside the road for half a kilometre, so you overtake it;
// one comes out of the tunnel above the third hairpin and rolls onto the iron bridge just as you go under it; one stands at 十字路 and waits for the other to pass.
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';import {PROPF} from './props.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const KIND=['loco','coach','coach','coach','coach'],LEN={loco:9.6,coach:8.6},HB={loco:2.75,coach:2.8},GAP=.78;
/** how far behind the nose the middle of each vehicle is; the whole length */
const MID=[];let END=0;for(const k of KIND){MID.push(END+LEN[k]/2);END+=LEN[k]+GAP;}END-=GAP;
/** metres run after t seconds from a standstill */
const run=(t,a,V)=>t<=0?0:t<V/a?.5*a*t*t:.5*V*V/a+V*(t-V/a);
export const HOME=262,PASS=2452;const V=8,A0=.45,LEAVE=-19.2;
const VS=VCOM+`in vec4 position;in vec4 aN;in vec4 aC;in vec2 aU;in vec4 iA,iB,iC;uniform vec2 uTW;out vec4 vN;out vec3 vC;out vec2 vU;out vec3 vE;flat out int vM;out vec3 vP;out vec4 vQ;
void main(){vM=int(position.w+.5);mat3 R=mat3(iA.xyz,iB.xyz,cross(iA.xyz,iB.xyz));vN=vec4(R*aN.xyz,aN.w);vC=aC.rgb;vU=vM==5||vM>=10?aU/200.:aU/32000.;vE=vec3(0.);vP=position.xyz+vec3(iC.w*37.,0.,iC.w*11.);
 // the light of the line lies in a strip, one value a metre: shade of the trees runs along the train as it moves
 vQ=vec4((iA.w+position.x+.5)*uTW.x,(iB.w+.5)*.5,aC.a,iA.w+position.x);place(R*position.xyz+iC.xyz);}`;
const FS=FCOM+PROPF.replace('in vec4 vL;','in vec3 vP;in vec4 vQ;uniform sampler2D uTL;uniform float uTK;uniform vec4 uTE;vec4 vL;').replace('void main(){','void main(){{vec2 e=vQ.y<.5?uTE.xy:uTE.zw;if(vQ.w<e.x||vQ.w>e.y)discard;}vL=texture(uTL,vQ.xy);vL.b*=vQ.z;').replace('n1=vns(vW.xz*1.7+vW.y*2.1),n2=vns(vW.xz*6.+vW.y*9.)','n1=vns(vP.xz*1.7+vP.y*2.1),n2=vns(vP.xz*6.+vP.y*9.)').replaceAll('uEmis','uTK');
export class Train{
 constructor(pk,sh,tex){const h=pk.h,L=this.L={};let W=0;for(const k of['A','B']){const l=h.lines[k];L[k]={...l,P:pk.get(l.p),S:pk.get(l.s)};W=Math.max(W,l.n);}
  const px=new Uint8Array(W*8);['A','B'].forEach((k,r)=>{const l=L[k],q=pk.get(l.l);for(let i=0;i<W;i++){const j=Math.min(i,l.n-1)*4;px.set(q.subarray(j,j+4),(r*W+i)*4);}});
  const lt=this.tx=new T.DataTexture(px,W,2,T.RGBAFormat,T.UnsignedByteType);lt.minFilter=lt.magFilter=T.LinearFilter;lt.needsUpdate=true;this.sh=sh;
  const U=this.U=Object.assign({},sh,{uSg:tex.sg,uA:{value:tex.arrA},uN:{value:tex.arrN},uSkyT:tex.sky.uSkyT,uSkyR:tex.sky.uSkyR,uSkyK:tex.sky.uSkyK,uShift:tex.sky.uShift,uTL:{value:lt},uTK:{value:0},uTW:{value:new T.Vector2(1/W,0)},uTE:{value:new T.Vector4(-99,L.A.b+7,L.B.a-7,L.B.b+7)}});
  const m=this.m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VS,fragmentShader:FS});const g=this.g=new T.Group();g.matrixAutoUpdate=false;this.K={};
  for(const[k,n]of[['loco',3],['coach',12]]){const o=h.parts[k],p=pk.get(o.p),P=new Float32Array(p.length);for(let i=0;i<p.length;i++)P[i]=i%4===3?p[i]:p[i]*o.sc;const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.BufferAttribute(P,4));q.setAttribute('aN',new T.BufferAttribute(pk.get(o.n),4,true));q.setAttribute('aC',new T.BufferAttribute(pk.get(o.c),4,true));q.setAttribute('aU',new T.BufferAttribute(pk.get(o.u),2,false));q.setIndex(new T.BufferAttribute(pk.get(o.i),1));
   const a=['iA','iB','iC'].map(s=>{const b=new T.InstancedBufferAttribute(new Float32Array(n*4),4);b.setUsage(T.DynamicDrawUsage);q.setAttribute(s,b);return b;});q.boundingSphere=new T.Sphere(new T.Vector3(),1e5);const e=new T.Mesh(q,m);e.frustumCulled=false;e.matrixAutoUpdate=false;e.layers.enable(1);e.layers.enable(3);g.add(e);this.K[k]={e,q,a,n:0};}
  /** x: where the nose is on its line; v: speed; off: beside the line (the passing track) */
  this.a={L:L.A,row:0,x:HOME,v:0,off:0,on:true,id:0};this.b={L:L.B,row:1,x:0,v:0,off:0,on:false,id:5};this.c={L:L.B,row:1,x:L.B.sta[1]-5,v:0,off:-3.2,on:true,id:10};this.all=[this.a,this.b,this.c];this.tt=0;this.st='';this.blow=[];this.ear=null;}
 /** a point of a line; past its ends it runs straight on */
 at(l,x,o){const i=cl(Math.floor(x),0,l.n-2),u=x-i,P=l.P,j=i*3;o[0]=P[j]+(P[j+3]-P[j])*u;o[1]=P[j+1]+(P[j+4]-P[j+1])*u;o[2]=P[j+2]+(P[j+5]-P[j+2])*u;return o;}
 /** o: st game state, t seconds since the start (negative before it), s and v of the car you follow */
 step(dt,o){const a=this.a,b=this.b,B=this.L.B,new_=o.st!==this.st;this.st=o.st;const x0=a.x;
  if(o.st==='title'||o.st==='garage'||o.st==='load'){if(new_)this.tt=0;this.tt+=dt;const c=this.tt%200,R=t=>run(t,.40,V);/* it goes down to the tunnel and is pushed up again, loco last, as on the real line */a.x=HOME+(c<26?0:c<100?R(c-26):R(165-c));b.on=false;}
  else{a.x=HOME+run(o.t-LEAVE,A0,V);if(!new_&&x0<=HOME+.02&&a.x>HOME+.02)this.blow.push(a);
   const s=o.s;if(o.st==='intro'||o.st==='grid'||s<1900||s>4000)b.on=false;
   else{const left=PASS-26-s;/* its nose is over the road when you are twenty-six metres from the bridge */
    if(!b.on&&s>1985){b.on=true;b.blown=s>2380;b.v=7;b.x=left>0?Math.max(20,B.i1+9-7*left/27):B.i1+9+7*Math.min(30,-left/33);}
    if(b.on){if(left>4){const t=left/cl(o.v*.55+14,12,38);b.v+=(cl((B.i1+9-b.x)/t,4.2,10.5)-b.v)*(1-Math.exp(-dt*1.8));}else b.v+=(7-b.v)*(1-Math.exp(-dt*.8));
     const to=B.sta[1]-5-b.x;b.v=Math.min(b.v,Math.sqrt(Math.max(0,1.0*to)));b.x+=b.v*dt;if(!b.blown&&s>2262){b.blown=true;this.blow.push(b);}}}}
  a.v=dt>0?Math.abs(a.x-x0)/dt:0;if(a.v>12)a.v=0;a.on=a.x<a.L.b+END+6;}
 /** seat every vehicle on its two bogies; k: how dark or foggy it is (lamps) */
 draw(cam,night,murk,time,air){const q=cam.position,K=this.K,lit=Math.max(night,murk*.92);this.U.uTK.value=lit;K.loco.n=K.coach.n=0;const p=this._p||(this._p=[[0,0,0],[0,0,0]]);let near=1e9,E=null,L=null;
  for(const t of this.all){if(!t.on)continue;const far=this.at(t.L,t.x-END/2,p[0]);if(Math.hypot(far[0]-q.x,far[1]-q.y,far[2]-q.z)>700)continue;
   for(let i=0;i<KIND.length;i++){const k=KIND[i],c=t.x-MID[i];if(c-LEN[k]/2>t.L.b+7||c+LEN[k]/2<t.L.a-7&&t.row)continue;const f=this.at(t.L,c+HB[k],p[0]),r=this.at(t.L,c-HB[k],p[1]);let X=f[0]-r[0],Y=f[1]-r[1],Z=f[2]-r[2];const l=Math.hypot(X,Y,Z);X/=l;Y/=l;Z/=l;const h=Math.hypot(X,Z),rx=-Z/h,rz=X/h;
    // two centimetres of play: the body leans and nods on old track
    const w=t.v>.2?.0075*Math.min(1,t.v/5)*Math.sin(time*3.1+c*.31+i*1.7):0;let ux=-X*Y/h+rx*w,uy=h,uz=-Z*Y/h+rz*w;const un=Math.hypot(ux,uy,uz);ux/=un;uy/=un;uz/=un;
    const cx=(f[0]+r[0])/2+rx*t.off,cy=(f[1]+r[1])/2,cz=(f[2]+r[2])/2+rz*t.off;const G=K[k],n=G.n++*4;G.a[0].array.set([X,Y,Z,c],n);G.a[1].array.set([ux,uy,uz,t.row],n);G.a[2].array.set([cx,cy,cz,t.id+i],n);
    const D=Math.hypot(cx-q.x,cy-q.y,cz-q.z);if(t.v>.3&&D<near){near=D;E={d:D,x:cx,z:cz,v:t.v};}if(i===0&&(!L||D<L.d))L={d:D,x:cx,z:cz,v:t.v};
    // its lamps: two in front, two red ones behind the last coach
    const lamp=(x,y,z,s,R,Gc,Bc,kk,sg)=>{const wx=cx+X*x+ux*y+rx*z,wy=cy+Y*x+uy*y,wz=cz+Z*x+uz*y+rz*z,dx=q.x-wx,dy=q.y-wy,dz=q.z-wz,dd=Math.hypot(dx,dy,dz)||1;air.glow(wx,wy,wz,s+.012*dd,R,Gc,Bc,kk*ss(-.12,.55,(X*dx+Y*dy+Z*dz)/dd*sg)*(night+murk*2.1*(1-.7*night)),murk);if(sg>0){const k=Math.max(murk,night*.16)*(.30+.45*night);air.cone(wx,wy,wz,X*26,Y*26-1.1,Z*26,.12,3.2,k,k*.88,k*.66);}};
    if(i===0)for(const z of[-.30,.30])lamp(4.56,2.28,z,1.15,1,.86,.62,2.2,1);if(i===KIND.length-1)for(const z of[-.8,.8])lamp(-4.33,1.12,z,.42,1,.07,.03,1.2,-1);}}
  for(const k of['loco','coach']){const G=K[k];G.e.visible=G.n>0;G.q.instanceCount=G.n;if(G.n)for(const a of G.a)a.needsUpdate=true;}/* for the ears: the nearest rolling wheels, the nearest diesel */this.ear=E;this.mill=L;}
 /** where a train that sounds its horn is */
 horn(){const t=this.blow.shift();if(!t)return null;const p=this.at(t.L,t.x-3,[0,0,0]);return{x:p[0],y:p[1],z:p[2]};}
 dispose(){this.tx.dispose();this.m.dispose();for(const k in this.K)this.K[k].q.dispose();}
}
