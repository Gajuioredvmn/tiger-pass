// Run python tools/grips.py to bake these palm and digit profiles (mm).
import * as T from '../lib/three.module.min.js'
import fs from 'node:fs'
const mix=(a,b,t)=>a+(b-a)*t
const smoothEnd=t=>Math.max(0,Math.min(1,t))
// Flex a single index skeleton. The two poses differ in direction, never
// in bone lengths. The last loft section is the pad, not the fingertip.
function indexPose(open){
 const root=open?[-43,1,-5]:[-42,-6,-6]
 const nodes=[[-64,-4,-4,13],[...root,10.5]]
 const axis=open?[[28,3,4],[25,-1,12],[12,-3,13]]:[[27,-12,-5],[23,-2.5,12],[10,5,14]]
 const joint=new T.Vector3(...root)
 for(let i=0;i<3;i++){
  const dir=new T.Vector3(...axis[i]).normalize(),length=[29.5,27,17.8][i]
  const pad=i===2?length-.87*7.65:length*.55
  nodes.push([...joint.clone().addScaledVector(dir,pad).toArray(),[9.05,8.2,7.65][i]])
  nodes.push([...joint.addScaledVector(dir,length).toArray(),[9.65,8.55,.2][i]])
 }
 return nodes
}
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
  const steps=(nodes.length-1)*5,n=24;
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
    const dorsal=part===5&&kind==='lighter'?s:-s
    const depth=part?s*(1-distal*(.035+.14*Math.max(0,dorsal)**2)):s
    // Shallow flexion grooves stop at the edges of the volar pad.
    const u=i/5,crease=part?Math.max(0,-dorsal)*(
     .065*Math.exp(-((u-3)**2)/.052)+.048*Math.exp(-((u-5)**2)/.04)):0
    const h=p.clone().addScaledVector(a,size(3)*c).addScaledVector(b,size(4)*flat*depth*(1-crease));
    xyz.push(h.x*.001,h.y*.001,h.z*.001);
    attr.push(part?f*(nodes.length-1)/(nodes.length-3):f,s,part,c);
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
 if(kind==='cup'){
  // Right hand gripping the tapered wall. Cup axis +Y, lip at 106 mm.
  loft([[266,-153,145,.2],[218,-109,125,40,35],[165,-65,84,34,29],
   [139,-43,63,32,27],[129,-34,56,29,23],[111,-17,45,27,20],
   [84,10,26,33,20],[65,36,5,40,19],[54,48,-9,39,16],[43,53,-23,34,13],[30,53,-32,20,8]],0)
  for(let i=0;i<4;i++){
   const y=[83,63,44,27][i],r=[9.5,9.7,8.9,7.8][i],a=[2.35,2.55,2.47,2.16][i]
   const around=(u,dy,size)=>{
    const rad=29.3+.091*(y+dy)+size
    return [rad*Math.cos(u),y+dy,-rad*Math.sin(u),size]
   }
   loft([[62,y-16,1,12],around(.49,-4,r+2),around(.85,-1,r+.6),around(1.18,0,r),
    around(1.47,1,r-.55),around(1.73,1,r-.05),around(a-.23,1,r-.87),
    around(a,0,r-1.2),around(a+.15,-1,r-1.5)],i+1)
  }
  loft([[115,-22,47,8],[83,18,36,20],[59,45,31,23],[43,65,34,16],[29,73,37,5]],0,.88)
  loft([[91,5,39,12],[63,36,34,20],[46,61,33,15],[32,73,36,13],
   [18,77,44,11],[6,79,47,11.2],[-5,80,46,10.4],[-15,80,44,9.7],[-23,79,41,.2]],5,.96)
 }else if(kind==='lighter'){
  // Right hand. The first knuckles are behind the case, with the
  // pads of the curled fingers ending on its near face.
  loft([[260,-251,88,.2],[200,-198,66,43,36],[129,-130,44,36,30],[116,-117,38,35,28],
   [110,-112,35,28,22],[92,-94,31,28,20],[70,-71,20,34,22],[50,-52,6,37,24],
   [36,-34,-3,29,21],[24,-28,-11,15,13],[14,-25,-13,3]],0)
  for(let i=0;i<4;i++){
   const y=[-18.5,-37.8,-56.3,-73.5][i],r=[9.05,9.3,8.6,7.7][i]
   const x=[2.6,4,1.2,-3.5][i],turn=-13.1-r
   const down=[1.1,.6,-.3,-1.2][i]
   loft([[44,y-13,-4,12],[25,y-5,-14,11],[4,y,-17.6,r+.6],[-15,y+.55,-13.6,r-.1],
    [turn,y+.7,0,r+.22],[-16.6,y,12,r-.65],[x-6,y-down*.55,8.2+r-1.05,r-.92],
    [x,y-down,7.95+r-1.26,r-1.33],[x+6,y-down*1.3,14,.1]],i+1,.96)
  }
  // Opposing thumb from the heel of the palm to the striker.
  loft([[94,-94,27,5],[70,-70,24,20],[53,-51,22,23],[40,-36,19,19],[32,-22,16,11]],0,.86)
  loft([[74,-72,19,13],[51,-47,20,23],[37,-22,19,17],[29,-8,15,13.4],[24,1,13,10.8],
   [20,8,10,11.2],[9.5,12.1,4,10.1],[2,10,1,.2]],5,.93)
 }else{
  // Left hand, radial edge uppermost. All targets share the same
  // section counts so the baker can transfer flexion after remeshing.
  const open=kind==='open',leaf=open||kind==='leaf',relax=open||kind==='release'
  // The radial palm edge recedes below the index knuckle. Keep the
  // little-finger edge fixed and let the index loft form the upper contour.
  loft([[-269,-102,68,.2],[-242,-89,57,42,35],[-180,-57,30,39,32],
   [-162,-49,24,33,26],[-155,-46,21,30,23],[-150,-45,19,28,21],[-134,-40,14,26,18],
   [-116,-33,8,29,18],[-99,-30,4,35,18.5],[-78,-30,0,37,16],[-62,-31,-2,34,14.5],
   [-47,-30,-3,28,13.5],[-33,-24,-4,23,10],[-26,-17,-5,.2]],0)
  // Keep the thenar pad at the heel, tapering before the web.
  loft([[-143,-35,8,3],[-118,-30,9,14],[-95,-21,9,21],[-78,-12,8,16],[-67,-8,6,10],[-55,-7,4,.2]],0,.55)
  if(leaf){
   loft(open?
    [[-120,-27,8,13],[-93,-10,11,19],[-84,6,12,15.4],[-79,19,11,12.5],[-72,29,10,10.5],[-65,36,10,10.7],[-55,41,11,9.3],[-48,43,11,.2]]:
    [[-120,-27,8,13],[-91,-9,10,19],[-69,7,10,15.4],[-52,19,9,13],[-36,24,8,10.8],[-25,24,6,11.3],[-11,19.6,3,10],[-4,16.4,1,.2]],5,.92)
   loft(indexPose(open),1)
   loft(open?
    [[-64,-21,-4,12],[-41,-19,-4,10.3],[-23,-18,-2,9.3],[-14,-18,0,9.8],[3,-19,7,8.5],[13,-20,14,8.6],[21,-21,23,7.4],[25,-22,29,.2]]:
    [[-64,-27,-4,12],[-42,-28,-4,10.5],[-25,-32,1,9.3],[-14,-34,6,9.8],[-2,-35.5,16,8.5],[1,-36,27,8.8],[-3,-36,38,7.75],[-8,-35,44,.2]],2)
  }else if(relax){
   // Windbreak: a shallow cup, four fingers together, thumb lifted.
   loft([[-120,-27,8,13],[-93,-10,11,19],[-79,6,13,16],[-70,16,16,13.2],[-64,22,18,10.7],[-57,26,20,11],[-48,28,24,9.4],[-42,29,28,.1]],5,.92)
   loft([[-61,5,-5,13],[-39,8,-4,10.8],[-22,9,-2,9.6],[-13,9,0,10],[0,8,5,9.7],[12,8,12,8.4],[21,8,21,7.5],[25,7,26,.1]],1)
   loft([[-62,-15,-6,12],[-39,-13,-6,10.6],[-22,-12,-4,9.6],[-12,-12,-2,10],[0,-12,4,9.7],[13,-12,12,8.9],[24,-13,23,7.8],[28,-14,29,.1]],2)
  }else{
   loft([[-120,-27,8,13],[-93,-10,11,19],[-77,4,12,16],[-64,13,16,13.4],[-55,16,21,10.8],[-47,15,25,11],[-37,10,28,9.6],[-31,6,29,.1]],5,.92)
   loft([[-61,5,-5,13],[-39,10,-4,10.8],[-22,12,-3,9.6],[-13,13,-2,10],[0,13.6,0,9.7],[14,13,4,8.6],[25,10,10,7.6],[30,8,14,.1]],1)
   loft([[-62,-15,-6,12],[-39,-14,-6,10.6],[-22,-14,-5,9.6],[-12,-14,-3,10],[0,-13.6,0,9.7],[15,-15,7,8.9],[24,-18,16,7.9],[28,-21,23,.1]],2)
  }
  // Stagger the PIP and DIP bends. The little finger flexes furthest.
  for(let i=0;i<2;i++){
   const x=-i*12,r=9.15-i*1.1
   const y=(relax?(open?-40:-32):leaf?-57:-36)-i*20
   loft(relax?
    [[-69+x,y+5,-5,11],[-44+x,y,-5,r+1],[-28+x,y,-1,r],[-19+x,y+1,3,r+.25],[-4+x,y,10,r-.95],[3+x,y-1,17,r-.8],[10+x,y-5,22,r-1.75],[14+x,y-6,27,.1]]:
    [[-69+x,y+6+i*15,-5,11],[-44+x,y+1+i*4,-5,r+1],[-28+x,y,2,r],[-20+x,y,8,r+.25],[-10+x,y+1,18,r-.95],[-9+x,y+1,28,r-.7],[-14+x-i*2,y+3,38-i*5,r-1.55],[-21+x-i*2,y+4,42-i*5,.1]],3+i)
  }
 }
 return {xyz,indices,attr}
}
for(const k of ['leaf','smoker','lighter','open','release','cup'])fs.writeFileSync(k+'.json',JSON.stringify(create(k)))
