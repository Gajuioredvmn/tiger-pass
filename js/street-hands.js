// The close walking figures have separate palms in the packed drawing.
// Replace the solid tips of gesturing hands. Preserve a hand inside a
// pocket or fitted to a strap. Rebuild the phone together with its grip.
import {Vector3} from '../lib/three.module.min.js'
import {phoneGrip} from './phone-grip.js'
const hands={
 girl:3,child:3,lady:3,granny:1,tourist:1,auntie:1,clerk:1,fisher:3,
 fishwife:3,fishman:3,sitlady:3,sitclerk:3,sitgirl:1
}
const V=()=>new Vector3()
const normal=x=>Math.round(127*x)
const small=/^(lady|girl|sitgirl|sitlady|child)$/
export function streetHands(pk,a,bones){
 if(!bones||!bones.F[0])return
 const l=a.l[0],sc=l.sc
 const P=pk.get(l.p),N=pk.get(l.n),G=pk.get(l.g),I=pk.get(l.i)
 const phone=a.n==='tourist'||a.n==='auntie'
 const cut=(l.ts||l.t)*3
 const dist=(j,h)=>(P[j*4]*sc-h[0])**2+(P[j*4+1]*sc-h[1])**2+(P[j*4+2]*sc-h[2])**2
 // Find connected skin islands and ink strokes, not all points inside a
 // sphere. Even folded hands share neither a pen stroke nor a joint.
 const parent=new Uint16Array(P.length/4)
 for(let j=0;j<parent.length;j++)parent[j]=j
 const root=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x]}return x}
 const skin=i=>P[i+3]===0&&(G[i]===3||G[i]===4)
 for(let i=0;i<I.length;i+=3){
  const j=I[i]*4
  if(!skin(j)&&P[j+3]!==11)continue
  const k=root(I[i])
  parent[root(I[i+1])]=k;parent[root(I[i+2])]=k
 }
 const parts=new Map()
 for(let j=0;j<P.length;j+=4){
  if(!skin(j)&&P[j+3]!==11)continue
  const k=root(j/4)
  if(!parts.has(k))parts.set(k,[])
  parts.get(k).push(j/4)
 }
 const rm=new Set(),arm=hands[a.n]||0,s=small.test(a.n)?.94:1
 const p=[],n=[],g=[],idx=[],gg=G.slice(),base=P.length/4
 const toV=j=>new Vector3(P[4*j]*sc,P[4*j+1]*sc,P[4*j+2]*sc)
 for(const [key,c] of parts){
  if(c.length<42||c.length>126||!skin(c[0]*4))continue
  const side=G[c[0]*4]-3,h=bones.J[side*3+2],elbow=bones.J[side*3+1]
  if(phone&&side===1&&c.every(j=>P[j*4+2]*sc>.20)){rm.add(key);continue}
  if(!(arm&(1<<side))||!c.every(j=>dist(j,h)<.144**2))continue
  c.sort((x,y)=>dist(x,elbow)-dist(y,elbow))
  const mean=at=>{const r=V();for(let i=0;i<6;i++)r.add(toV(c[i+at]));return r.multiplyScalar(1/6)}
  const wrist=mean(0),tip=mean(c.length-6),D=tip.clone().sub(wrist).normalize()
  const sign=side*2-1,serving=a.do===1||a.n.startsWith('sit')
  const Y=new Vector3(-sign,serving?1.1:0,.08)
  Y.addScaledVector(D,-D.dot(Y)).normalize()
  const X=V().crossVectors(Y,D)
  const at=c[c.length-1]*4
  const scale=s*Math.max(.92,Math.min(1.035,wrist.distanceTo(tip)/.116))
  const offset=V(),v=V(),norm=V()
  function strip(rings,count){
   let previous=-1
   for(const [cx,cy,cz,rx,ry,angle=0,tone=1,tilt=0] of rings){
    const point=base+p.length/4
    const ca=Math.cos(angle),sa=Math.sin(angle)
    offset.copy(wrist).addScaledVector(X,cx*scale).addScaledVector(Y,cy*scale).addScaledVector(D,cz*scale)
    for(let j=0;j<count;j++){
     const q=j*Math.PI*2/count,x=Math.cos(q),y=Math.sin(q)
     v.copy(offset).addScaledVector(X,x*rx*scale).addScaledVector(Y,y*ry*ca*scale).addScaledVector(D,-y*ry*sa*scale)
     norm.copy(X).multiplyScalar(x).addScaledVector(Y,ca*y+sa*tilt).addScaledVector(D,ca*tilt-sa*y).normalize()
     p.push(Math.round(v.x/sc),Math.round(v.y/sc),Math.round(v.z/sc),0)
     n.push(normal(norm.x),normal(norm.y),normal(norm.z),normal(.93*tone))
     g.push(G[at],G[at+1],G[at+2],Math.round(200*tone))
     if(previous>=0){
      const k=(j+1)%count
      idx.push(previous+j,previous+k,point+j,previous+k,point+k,point+j)
     }
    }
    previous=point
   }
  }
  strip([[0,0,-.021,.006,.005,0,.88,-1],[0,0,-.007,.025,.021],[0,0,.02,.031,.021],
   [0,.001,.049,.036,.017],[0,.002,.068,.031,.011,.08,.96,.4],[0,.003,.071,.006,.003,.12,.82,1.4]],8)
  for(let k=0;k<4;k++){
   const x=sign*(.0258-.0172*k),l=[.065,.069,.064,.051][k]
   const fold=(serving?.21:.14)+.058*k,tipAngle=fold*2.1
   strip([[x,0,.048,.0097,.010],[x,.002,.068,.009,.009,fold],
    [x*1.03,.003+l*fold*.44,.055+l*.57,.0084,.008,fold*1.52,.91],
    [x*1.04,.003+l*fold,.054+l*(.96-.25*fold),.0075,.007,tipAngle],
    [x*1.03,.006+l*fold,.059+l*(.96-.25*fold),.002,.002,tipAngle,1,1.45]],5)
  }
  strip([[sign*.016,.004,.008,.009,.011],[sign*.028,.008,.026,.013,.014,.27],
   [sign*.038,.016,.044,.011,.012,.42,.96],[sign*.043,.022,.063,.009,.009,.38],
   [sign*.043,.024,.069,.003,.003,.33,.97,1.3]],6)
  rm.add(key)
 }
 // Ink in the base mesh can be assigned to the torso although it lies
 // entirely on a hand. Move the whole stroke with the closest palm.
 for(const [key,c] of parts){
  const k=c[0]*4
  if(P[k+3]!==11||![0,3,4].includes(G[k]))continue
  if(phone){
   // The original knuckle dashes and the forearm crease are separate
   // from the skin. One is attached to the shirt, the other to the
   // upper arm. Neither can follow a lifted phone.
   if(c.every(j=>P[j*4]*sc>0&&P[j*4+2]*sc>.25)){rm.add(key);continue}
   // A single arc across shirt and sleeve bridges open air as soon
   // as the elbow rises. Keep back pleats at the ribs and let the
   // actual sleeve silhouette supply the line above the armhole.
   if(c.some(j=>G[j*4]===4)&&c.some(j=>G[j*4]===0)){
    if(c.some(j=>P[j*4+1]*sc>1.14))rm.add(key)
    else for(const j of c)gg[j*4]=gg[j*4+1]=gg[j*4+2]=0
    continue
   }
   if(c.every(j=>G[j*4]===4)&&c.some(j=>P[4*j+2]*sc>.14)){
    for(const j of c)gg[j*4+1]=gg[j*4+2]=31
    continue
   }
  }
  const R=bones.J[2],L=bones.J[5]
  const side=c.reduce((t,j)=>t+dist(j,R)-dist(j,L),0)>0?1:0
  if(!c.every(j=>dist(j,side?L:R)<.112**2))continue
  if(arm&(1<<side)){rm.add(key);continue}
  for(const j of c){
   gg[4*j]=3+side
   gg[4*j+1]=Math.round(255/bones.W[side*2]);gg[4*j+2]=Math.round(255/bones.W[side*2+1])
  }
 }
 if(phone)phoneGrip({p,g,n,idx,base,sc})
 const keep=i=>!rm.has(root(i))&&!(phone&&G[4*i]===4&&[9,10].includes(P[4*i+3]))
 const retain=(from,to)=>{for(let k=from;k<to;k+=3)if(keep(I[k]))idx.push(I[k],I[k+1],I[k+2])}
 retain(0,cut);const ts=idx.length/3;retain(cut,I.length)
 function append(src,add){const all=new src.constructor(src.length+add.length);all.set(src);all.set(add,src.length);return all}
 return {p:append(P,p),g:append(gg,g),n:append(N,n),i:new Uint16Array(idx),ts,t:idx.length/3,sc}
}
