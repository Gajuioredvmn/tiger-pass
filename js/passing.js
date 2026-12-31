// 經過的燈：隧道燈、路燈、店家的光，一盞一盞從車窗掃進來；方向盤和手臂的影子跟著落在儀表板上
// Lamps going by. Where they hang is read once from the road's own picture of light (lm2.webp: 4 pixels a metre along, 4 across, rows of 512 m, 113 high),
// so every road has them and nothing has to be written down twice. No drawing in here: tests/passing.mjs measures it.
const ROW=113,PX=4,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
/** px: RGBA of the picture, W wide. → [{s,d,h,c:[r,g,b]}] by s. What is brighter than everything within 4 m is a lamp */
export function lampsIn(px,W,H){const N=Math.floor(H/ROW),len=N*W,q=2/* half a metre */,A=Math.floor(len/q),B=Math.floor(ROW/q),L=new Float32Array(A*B),lin=v=>(v/255)**2
 for(let i=0;i<A;i++){const r=Math.floor(i*q/W),x=i*q-r*W;for(let j=0;j<B;j++){let e=0;for(let a=0;a<q;a++)for(let b=0;b<q;b++){const o=((r*ROW+j*q+b)*W+x+a)*4;e+=lin(px[o])+lin(px[o+1])+lin(px[o+2])}L[i*B+j]=e/(q*q)}}
 // a little smoothing, or one lamp is found three times
 const S=new Float32Array(A*B),K=[1,3,4,3,1];for(let i=0;i<A;i++)for(let j=0;j<B;j++){let e=0,w=0;for(let a=-2;a<=2;a++){const u=i+a;if(u<0||u>=A)continue;for(let b=-1;b<=1;b++){const v=j+b;if(v<0||v>=B)continue;const k=K[a+2]*(b?1:2);e+=k*L[u*B+v];w+=k}}S[i*B+j]=e/w}
 const out=[],R=8,C=9;for(let i=0;i<A;i++)for(let j=0;j<B;j++){const e=S[i*B+j];if(e<.05)continue;let top=true;for(let a=-R;a<=R&&top;a++){const u=i+a;if(u<0||u>=A)continue;for(let b=-C;b<=C;b++){const v=j+b;if(v<0||v>=B)continue;const f=S[u*B+v];if(f>e||f===e&&(a<0||a===0&&b<0)){top=false;break}}}
  if(!top)continue;const r=Math.floor(i*q/W),x=i*q-r*W,o=((r*ROW+j*q)*W+x)*4,c=[lin(px[o]),lin(px[o+1]),lin(px[o+2])],m=(c[0]+c[1]+c[2])||1,d=(j*q+q/2-56.5)/PX
  /* what lights the kerb from the side is a shop: it hangs lower than a lamp */out.push({s:(i*q+q/2)/PX,d,h:Math.abs(d)>9.5?3.2:7,c:c.map(v=>v*e/m)})}
 return out}
/** the ones that count for somebody at s, d who looks along way (1 or -1): at most three, and none of them ever switches on or off — what is taken is by how much each is stronger than the fourth */
export function near(list,s,d,way=1,tk=null){let a=0,b=list.length;const lo=s-9;while(a<b){const m=a+b>>1;list[m].s<lo?a=m+1:b=m}
 const Q=[];for(let i=a;i<list.length&&list[i].s<s+34;i++){const p=list[i],ds=(p.s-s)*way;if(ds<-7)continue;const tun=tk&&p.s>tk[0]&&p.s<tk[1],h=tun?4.4:p.h,dd=p.d-d,r2=ds*ds+dd*dd+(h-1.1)**2,I=(p.c[0]+p.c[1]+p.c[2])*h*h,k=sm(33,22,ds)*sm(-7,-3,ds);if(k>0)Q.push({p,h,tun,w:I/r2*k,k})}
 Q.sort((x,y)=>y.w-x.w);const f=Q.length>3?Q[3].w:0;return Q.slice(0,3).map(q=>({...q,k:q.k*(1-f/q.w)}))}
/** the spokes of a steering wheel: which way they point, from its own mesh (p: x y z w, sc) */
export function spokesOf(p,sc,RR){const n=72,h=new Float32Array(n);for(let i=0;i<p.length;i+=4){const x=p[i]*sc,y=p[i+1]*sc,r=Math.hypot(x,y);if(r>.066&&r<RR-.034)h[Math.floor((Math.atan2(y,x)/Math.PI*.5+1)%1*n)%n]++}
 const g=h.map((_,i)=>h[(i+n-1)%n]*.5+h[i]+h[(i+1)%n]*.5),most=Math.max(...g),out=[];for(let i=0;i<n;i++){if(g[i]<most*.22)continue;let top=true;for(let a=-5;a<=5;a++){const v=g[(i+a+n)%n];if(a&&(v>g[i]||v===g[i]&&a<0)){top=false;break}}if(top){/* its middle, not its thicker edge */let e=0,w=0;for(let b=-4;b<=4;b++){const v=h[(i+b+n)%n];e+=v*b;w+=v}out.push({a:(i+.5+e/(w||1))/n*2*Math.PI,k:g[i]})}}
 return out.sort((x,y)=>y.k-x.k).slice(0,4).map(q=>q.a)}
