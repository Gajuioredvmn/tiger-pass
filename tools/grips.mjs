// Run python tools/grips.py to bake these palm and digit profiles (mm).
import * as T from '../lib/three.module.min.js'
import fs from 'node:fs'
const mix=(a,b,t)=>a+(b-a)*t
const smoothEnd=t=>Math.max(0,Math.min(1,t))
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
    // Flesh is fuller under a phalanx and flatter across the nail.
    const distal=part?smoothEnd(i/5-(nodes.length-6)):0
    const depth=part?s*(1-.13*distal*Math.abs(s)):s
    const h=p.clone().addScaledVector(a,size(3)*c).addScaledVector(b,size(4)*flat*depth);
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
  // Right hand. The first knuckles are behind the case, with the
  // pads of the curled fingers ending on its near face.
  loft([[260,-251,88,.2],[200,-198,66,43,36],[129,-130,44,36,30],[116,-117,38,35,28],
   [110,-112,35,28,22],[92,-94,31,28,20],[70,-71,20,34,22],[50,-52,6,37,24],
   [36,-34,-3,29,21],[24,-28,-11,15,13],[14,-25,-13,3]],0)
  for(let i=0;i<4;i++){
   const y=-18-i*17.8,r=9.1-.53*i,x=-4-i*1.65;
   loft([[44,y-13,-4,12],[25,y-5,-14,11],[4,y,-17,r+1],[-14,y+1,-13,r],
    [-20+i,y+1,0,r+.3],[-16+i,y,11,r-.6],[x,y-1,15,r-.85],[x+6,y-2,15,r-1.45],[x+11,y-3,14,.1]],i+1,.94)
  }
  // Opposing thumb from the heel of the palm to the striker.
  loft([[94,-94,27,5],[70,-70,24,20],[53,-51,22,23],[40,-36,19,19],[32,-22,16,11]],0,.86)
  loft([[74,-72,19,13],[51,-47,20,23],[36,-22,19,18],[29,-8,16,14],[25,1,14,11.4],
   [21,8,11,11.8],[9,11,5,10.2],[2,10,1,.2]],5,.93)
 }else{
  // Left hand, radial edge uppermost. All targets share the same
  // section counts so the baker can transfer flexion after remeshing.
  const open=kind==='open',leaf=open||kind==='leaf',relax=open||kind==='release'
  loft([[-269,-102,68,.2],[-242,-89,57,42,35],[-180,-57,30,39,32],
   [-160,-48,23,34,28],[-155,-46,21,35,28],[-150,-45,19,28,21],[-134,-40,14,26,18],
   [-116,-33,8,29,18],[-99,-29,4,36,19],[-78,-25,0,43,17],[-62,-23,-2,43,15],
   [-47,-20,-3,38,14],[-33,-18,-4,29,10],[-26,-17,-5,.2]],0)
  // Thenar pad slopes into the wrist and the thumb web.
  loft([[-127,-35,11,3],[-111,-25,13,13],[-94,-15,13,24],[-75,-4,10,19],[-58,1,7,10],[-45,3,6,.2]],0,.62)
  if(leaf){
   loft(open?
    [[-111,-24,9,12],[-91,-8,14,22],[-84,6,12,17],[-79,19,11,13.3],[-72,29,10,10.5],[-65,36,10,10.7],[-55,41,11,9.3],[-48,43,11,.2]]:
    [[-111,-24,9,12],[-88,-6,13,22],[-68,9,12,18],[-52,20,10,14],[-36,24,8,10.8],[-25,24,6,11.3],[-11,20,3,10],[-4,17,1,.2]],5,.92)
   loft(open?
    [[-64,-3,-4,13],[-43,1,-5,10.5],[-25,3,-3,9.2],[-15,4,-1,9.6],[0,4,5,8.1],[11,3,11,8.25],[19,1,18,7.2],[24,0,23,.2]]:
    [[-64,-6,-4,13],[-44,-7,-6,10.3],[-32,-12,-6,9.1],[-24,-17,-6,9.5],[-19,-19,-5,8.5],[-14,-19,-3,8.6],[-8,-18.5,0,8.1],[-1,-15,3,.2]],1)
   loft(open?
    [[-64,-21,-4,12],[-41,-19,-4,10.3],[-23,-18,-2,9.3],[-14,-18,0,9.8],[3,-19,7,8.5],[13,-20,14,8.6],[21,-21,23,7.4],[25,-22,29,.2]]:
    [[-64,-27,-4,12],[-43,-29,-4,10.5],[-26,-32,2,9.3],[-18,-34,8,9.7],[-7,-36,17,8.5],[-5,-36,26,8.7],[-9,-36,37,7.6],[-12,-35,42,.2]],2)
  }else if(relax){
   // Windbreak: a shallow cup, four fingers together, thumb lifted.
   loft([[-111,-24,9,12],[-91,-8,14,22],[-80,6,15,18],[-71,16,17,14],[-64,22,18,10.7],[-57,25,20,11],[-49,26,21,9.4],[-42,26,22,.1]],5,.92)
   loft([[-61,5,-5,13],[-39,8,-4,10.8],[-22,9,-2,9.6],[-13,9,0,10],[0,8,5,9.7],[12,8,12,8.4],[21,8,21,7.5],[25,7,26,.1]],1)
   loft([[-62,-15,-6,12],[-39,-13,-6,10.6],[-22,-12,-4,9.6],[-12,-12,-2,10],[0,-12,4,9.7],[13,-12,12,8.9],[24,-13,23,7.8],[28,-14,29,.1]],2)
  }else{
   loft([[-111,-24,9,12],[-91,-8,14,22],[-79,7,13,18],[-67,21,15,14],[-58,27,17,10.7],[-52,29,17,11],[-44,29,15,9.6],[-37,28,14,.1]],5,.92)
   loft([[-61,5,-5,13],[-39,10,-4,10.8],[-22,12,-3,9.6],[-13,13,-2,10],[0,13.6,0,9.7],[14,13,4,8.4],[25,11,10,7.5],[30,9,14,.1]],1)
   loft([[-62,-15,-6,12],[-39,-14,-6,10.6],[-22,-14,-5,9.6],[-12,-14,-3,10],[0,-13.6,0,9.7],[16,-16,6,8.9],[24,-21,15,7.8],[28,-25,22,.1]],2)
  }
  // Stagger the PIP and DIP bends. The little finger flexes furthest.
  for(let i=0;i<2;i++){
   const x=-i*13,r=9.3-i*1.1
   const y=(relax?(open?-40:-32):leaf?-56:-36)-i*20
   loft(relax?
    [[-69+x,y+5,-5,11],[-44+x,y,-5,r+1],[-28+x,y,-1,r],[-19+x,y+1,3,r+.25],[-4+x,y,10,r-.95],[3+x,y-1,17,r-.8],[10+x,y-5,22,r-1.75],[14+x,y-6,27,.1]]:
    [[-69+x,y+4+i*15,-5,11],[-44+x,y+i*5,-5,r+1],[-28+x,y,2,r],[-20+x,y,8,r+.25],[-13+x,y+1,18,r-.95],[-12+x,y+1,28,r-.8],[-17+x,y+3,37-i*4,r-1.75],[-21+x,y+5,42-i*4,.1]],3+i)
  }
 }
 return {xyz,indices,attr}
}
for(const k of ['leaf','smoker','lighter','open','release'])fs.writeFileSync(k+'.json',JSON.stringify(create(k)))
