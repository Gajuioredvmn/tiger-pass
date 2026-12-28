// Run from the project root with node tests/cafe.mjs.
// The coffee vans, their tables and the people round them: nothing else stands where they stand, the model is whole, everybody has ground under his feet.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../lib/three.module.min.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {TRACKS} from '../js/tracks.js'
import {guests} from '../js/guests.js'
const read=async f=>parsePack(await fetchBuf('data:image/png;base64,'+readFileSync(new URL('../'+f,import.meta.url)).toString('base64')))
const pk=await read('data/cafe.png')
for(const n of['van','set']){const h=pk.h[n];assert.ok(h.lod.every((l,i)=>!i||l.t<h.lod[i-1].t*.75),n+': each size is lighter than the one before');assert.ok(h.lod[0].t<62000&&h.lod.at(-1).t<3200);for(const l of[...h.lod,...(h.glass?[h.glass]:[])]){const P=pk.get(l.p),I=pk.get(l.i),E=pk.get(l.e);assert.equal(P.length/4,l.n);assert.equal(I.length,l.t*3);let top=0;for(const i of I)assert.ok(i<l.n);for(let i=1;i<P.length;i+=4)top=Math.max(top,P[i]*h.sc);assert.ok(top>1.9&&top<3.4,n+' is '+top.toFixed(2)+' m high');assert.ok(l!==h.lod[0]||E.some(v=>v>90),n+': its lamps give light')}}
let vans=0,sets=0,people=0
for(const K of Object.values(TRACKS)){if(!K.cafe)continue;const w=await read(K.dir+'world.png'),a=w.h.track.a,A={};for(const k of['x','y','z','th','hl','hr'])A[k]=w.get(a[k]);const at=(k,s)=>{const i=s|0,f=s-i;return A[k][i]*(1-f)+A[k][i+1]*f},t={th_:s=>at('th',s),pos:(s,d,h,o={})=>{const q=at('th',s);o.x=at('x',s)-Math.sin(q)*d;o.z=at('z',s)+Math.cos(q)*d;o.y=at('y',s);return o}}
 const pr=await read(K.dir+'props.png'),L=[]
 for(const p of K.cafe){const o=t.pos(p.s,p.d),th=t.th_(p.s)+(p.f<0?Math.PI:0)+(p.yaw||0)*Math.PI/180,set=p.m==='set',C=Math.cos(th),S=Math.sin(th),y=o.y+(p.h||0),M=new T.Matrix4().set(C,0,-S,o.x,0,1,0,y,S,0,C,o.z,0,0,0,1);L.push({M,set,U:{uYard:{value:0}},p});set?sets++:vans++
  /* what is built there already: nothing of it in the van, nor where the chairs stand */const box=set?[[-.45,.45,.25,2.3,-.45,.45]]:[[-2.25,2.30,.12,2.3,-.93,.93],[-1.85,-1.25,.30,1.1,2.24,2.66],[1.38,1.86,.30,1.1,1.8,2.2],[-2.6,-2.44,.30,2.6,1.64,1.80]]
  for(const m of pr.h.m){if(Math.hypot(m.o[0]-o.x,m.o[2]-o.z)>(m.r||80)+12)continue;const P=pr.get(m.p),I=pr.get(m.i),X=[0,0,0],Z=[0,0,0],Y=[0,0,0];for(let i=0;i<I.length;i+=3){if(I[i]===I[i+1])continue;for(let k=0;k<3;k++){const j=I[i+k]*4,x=P[j]*m.sc+m.o[0]-o.x,z=P[j+2]*m.sc+m.o[2]-o.z;X[k]=C*x+S*z;Z[k]=-S*x+C*z;Y[k]=P[j+1]*m.sc+m.o[1]-y}
    for(const[x0,x1,y0,y1,z0,z1]of box)if(Math.min(...X)<x1&&Math.max(...X)>x0&&Math.min(...Y)<y1&&Math.max(...Y)>y0&&Math.min(...Z)<z1&&Math.max(...Z)>z0){/* a long flat thing may only pass by with the corner of its box */let inn=false;for(let u=0;u<=8&&!inn;u++)for(let v=0;v<=8-u;v++){const q=8-u-v,x=(X[0]*u+X[1]*v+X[2]*q)/8,yy=(Y[0]*u+Y[1]*v+Y[2]*q)/8,z=(Z[0]*u+Z[1]*v+Z[2]*q)/8;if(x>x0&&x<x1&&yy>y0&&yy<y1&&z>z0&&z<z1)inn=true}assert.ok(!inn,`${K.id}: something stands in the ${set?'table':'van'} at ${p.s} (${X[0].toFixed(1)}, ${Y[0].toFixed(1)}, ${Z[0].toFixed(1)})`)}}}}
 /* two of them never share a place */for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const A_=L[i].M.elements,B=L[j].M.elements,d=Math.hypot(A_[12]-B[12],A_[14]-B[14]);assert.ok(d>2.9,K.id+': too close, '+d.toFixed(1)+' m')}
 const G=guests(t,{L:L.map(l=>({...l,set:l.set}))},K,()=>0),b=G.get('b');people+=G.list.length;assert.ok(G.list.filter(p=>p.job===1).length===L.filter(l=>!l.set).length,'every van has its keeper');let sum=0;for(const[a0,m]of G.h.r)sum+=m;assert.equal(sum,G.h.n);assert.equal(b.length,G.h.n*16)
 for(let i=0;i<G.list.length;i++)for(let j=0;j<i;j++){const p=G.list[i],q=G.list[j];assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.62,K.id+': two people in one place')}
 /* the railing is in front of them, not in them */const R=K.guests?.rail,D=K.deck;if(R&&D)assert.ok(D.rail-R[1]>.42)}
console.log(`${vans} vans, ${sets} tables, ${people} people; cafe passed`)
