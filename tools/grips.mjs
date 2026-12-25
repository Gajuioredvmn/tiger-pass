// Run python tools/grips.py to bake these palm and digit profiles (mm).
import * as T from '../lib/three.module.min.js'
import fs from 'node:fs'
const mix=(a,b,t)=>a+(b-a)*t
function create(kind){
 const xyz=[],indices=[],attr=[],V=(...a)=>new T.Vector3(...a);
 // Rounded elliptical cross sections along the metacarpals and phalanges.
 function loft(nodes,part,flat=1){
  if(part){
   // Round the fingertip over the distal pad, including the nail edge.
   const end=nodes.pop(),a=nodes.at(-1),r=a[3];
   const d=V(...end.slice(0,3)).sub(V(...a.slice(0,3))).normalize();
   for(let i=1;i<=4;i++){
    const angle=i*Math.PI/8;
    nodes.push([...V(...a.slice(0,3)).addScaledVector(d,.87*r*Math.sin(angle)).toArray(),r*Math.cos(angle)]);
   }
  }
  const path=new T.CatmullRomCurve3(nodes.map(p=>V(...p.slice(0,3))));
  const steps=(nodes.length-1)*5,n=16;
  const base=xyz.length/3;
  let b=V(0,0,1);
  for(let i=0;i<=steps;i++){
   const f=i/steps,p=path.getPoint(f),z=path.getTangent(f);
   const a=b.clone().cross(z).normalize();b=z.clone().cross(a).normalize();
   const k=Math.min(nodes.length-2,Math.floor(i/5)),t=i/5-k;
   const size=j=>mix(nodes[k][j]??nodes[k][3],nodes[k+1][j]??nodes[k+1][3],t);
   for(let j=0;j<n;j++){
    const theta=Math.PI*2*j/n,s=Math.sin(theta),c=Math.cos(theta);
    const h=p.clone().addScaledVector(a,size(3)*c).addScaledVector(b,size(4)*flat*s);
    xyz.push(h.x*.001,h.y*.001,h.z*.001);
    attr.push(part?f*(nodes.length-1)/(nodes.length-3):f,s,part);
    if(i){
     const l=base+(i-1)*n+j,r=base+(i-1)*n+(j+1)%n;
     indices.push(l,r,l+n,r,r+n,l+n);
    }
   }
  }
  // Close both ends before voxel union.
  for(let j=1;j<n-1;j++){
   const e=base+steps*n;
   indices.push(base,base+j+1,base+j,e,e+j,e+j+1)
  }
 }
 if(kind==='lighter'){
  loft([[256,-255,90,.2],[208,-217,72,44,37],[139,-149,41,34,28],[130,-139,38,34,28],[117,-126,33,28,21],[70,-81,18,36,22],[47,-50,0,37,25],[38,-30,-4,26,22],[32,-21,-8,2]],0)
  for(let i=0;i<4;i++){
   const y=-17-i*17,r=9.6-.61*i;
   loft([[39,y-10,-6,11],[23,y-5,-14,11],[0,y,-15,r+1],[-17+i*2,y,-9,r],[-20+i*2,y,6,r],[-10+i*2,y-2,14,r*.87],[2+i,y-4,15,r*.72],[7+i,y-5,14,.2]],1+i,.93)
  }
  loft([[74,-85,24,9],[52,-61,26,20],[40,-34,24,17],[32,-11,19,13],[19,6,17,12],[6,10,13,10],[1,9,11,.3]],5,.91)

 }else{
  // Left palm faces the viewer, radial side up. Grip centre is the origin.
  const open=kind==='open',leaf=open||kind==='leaf'
  loft([[-268,-116,68,1],[-241,-101,60,43,35],[-170,-57,33,37,32],[-153,-50,25,36,30],[-135,-43,15,29,20],[-101,-32,2,35,19],[-71,-27,-4,42,17],[-50,-22,-5,39,15],[-40,-19,-6,29,11],[-34,-18,-8,2]],0)
  if(open){
   loft([[-116,-26,12,13],[-93,-13,16,21],[-79,10,17,16],[-67,30,12,13],[-52,45,8,11],[-36,54,7,10],[-30,58,6,.1]],5,.9)
   loft([[-61,1,-5,12],[-32,6,-5,10.5],[-6,11,0,10],[15,13,3,9],[21,14,5,.1]],1)
   loft([[-60,-18,-5,12],[-31,-17,-6,10],[1,-15,0,9],[24,-16,6,8],[31,-16,8,.1]],2)
  }else if(leaf){
   loft([[-116,-26,12,13],[-93,-13,16,21],[-70,7,19,16],[-48,21,15,13],[-23,24,9,11],[0,20,3,10],[8,17,1,.1]],5,.9)
   loft([[-61,-10,-5,12],[-38,-10,-7,10.5],[-18,-15,-5,10],[1,-19,-1,9],[7,-19,1,.1]],1)
   loft([[-60,-29,-5,12],[-31,-31,-6,10],[-9,-34,0,9],[4,-38,9,8],[8,-41,13,.1]],2)
  }else{
   loft([[-120,-36,9,10],[-92,-19,13,21],[-75,5,16,17],[-64,24,17,13],[-44,33,14,11],[-26,37,10,10],[-19,40,7,.1]],5,.94)
   loft([[-61,5,-5,13],[-31,11,-3,11],[0,13.7,0,10],[17,12,4,9],[27,7,10,8],[40,4,15,.1]],1)
   loft([[-62,-15,-6,12],[-32,-12,-6,11],[0,-13.7,0,10],[16,-18,7,9],[27,-26,15,8],[41,-31,19,.1]],2)
  }
  for(let i=0;i<2;i++){
   const dx=-i*15,dy=-i*17-(leaf?17:0),r=9-i;
   if(open||kind==="release"){
    const y=-39-21*i
    loft([[-77,y,-5,12],[-45+dx,y,-6,r+2],[-20+dx,y-1,0,r],[1+dx,y-3,4,r*.94],[14+dx,y-9,9,r*.84],[21+dx,y-8,12,.1]],3+i)
   }else loft([[-77,-32+dy,-5,12],[-45+dx,-33+dy,-6,r+2],[-16+dx,-40+dy,2,r],[-5+dx,-46+dy,9,r*.94],[1+dx,-51+dy,17,r*.84],[4+dx,-54+dy,24,.1]],3+i)
  }
 }
 return {xyz,indices,attr}
}
for(const k of ['leaf','smoker','lighter','open','release'])fs.writeFileSync(k+'72.json',JSON.stringify(create(k)))
