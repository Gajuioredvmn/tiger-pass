// A three-quarter shell, an upturned smoke shield and the shoe last in
// the original crowd rig. Dimensions are mm before the portrait fit.
// Shared with parked riders. Keep the driver's pose, palette and outline
// batches. No new material, alpha pass, vertex attribute or per-frame work.
const {sin,cos,abs,min,max,round,PI}=Math
const rad=PI/180
const rise=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
const norm=([x,y,z])=>{const k=127/Math.hypot(x,y,z);return [round(x*k),round(y*k),round(z*k)]}

// Sections of the rubber beading. Follow the eyebrow until the hinge,
// descend in front of the ear, wrap the ear, rise to the nape.
const front=[
 [0,55],[18,54],[36,51],[48,46],[55,36],[60,15],[64,-28],
 [69,-57],[78,-74],[90,-78],[105,-75],[123,-65],[150,-51],[180,-47]]
const mid=[0,2,4,6,8,10,12,13].map(j=>front[j])
const far=[0,2,5,8,11,13].map(j=>front[j])

function lid(add,patch,j,short){
 const fine=j===0,high=j<2
 const profile=[front,mid,far][j]
 const outline=profile.slice(1,-1).reverse().map(([a,y])=>[-a,y]).concat(profile)
 const anchor=1500
 const band=(amount,inset,dy,mat,tone,occlusion)=>{
  const row=[]
  for(const [deg,drop] of outline){
   const a=deg*rad,start=Math.asin(drop/154)
   const arc=mix(start,PI*.5,amount)
   const l=sin(a),d=cos(a),x=l*cos(arc),y=sin(arc),z=d*cos(arc)
   row.push(add(5,mat,[x*(134-inset),anchor+154*y+dy,10+z*(151-inset)],
    [x,inset>1?-5:y,z],tone,occlusion,[abs(deg)/180,amount,0]))
  }
  return row
 }
 // Thick return visible behind the cheeks. Keep a dark lip even at LOD 1.
 let prev
 if(high){
  if(fine){
   // Roll the lining towards the eye opening. Its top and bottom
   // follow the same perimeter as the painted shell.
   const edge=band(0,13,1,9,91,78)
   const foam=outline.map(([angle,y])=>{
    const a=angle*rad,h=rise(44,71,abs(angle))*(1-rise(102,137,abs(angle)))
    const d=Math.asin(y/154),r=cos(d)
    return add(5,9,[(124-1.5*h)*sin(a)*r,anchor+y+11+19*h,10+136*cos(a)*r],
     [-sin(a),-.19,-cos(a)],144,86)
   })
   patch(foam,edge,true)
   prev=edge
  }
  const welt=band(0,1.5,-4.4,9,102,86)
  if(fine)patch(prev,welt,true)
  patch(welt,band(0,0,0,9,103,90),true)
  prev=null
 }
 for(const d of (fine?[0,.06,.23,.4,.55,.70,.837,.936]:high?[0,.31,.61,.84]:[0,.46,.78])){
  const row=band(d,0,0,8,174,100+round(26*min(1,d*5)))
  if(prev)patch(prev,row,true)
  prev=row
 }
 patch(prev,[add(5,8,[0,1654,10],[0,1,0],174,126,[.5,1,0])],true)
 // Compact, hinged half visor, set outside the shell. The rim wraps to
 // the pivot. Its arc need not reach across the rider's eyes.
 const half=fine?8:high?4:3
 prev=null
 for(const t of (fine?[0,.47,1]:[0,1])){
  const row=[]
  for(let i=-half;i<=half;i++){
   const q=i/half,a=q*rad*75,w=abs(q),end=rise(.55,1,w)
   const y=1543-14*w*w-29*end+t*(58-24*end)
   const h=(y-anchor)/154,c=Math.sqrt(1-h*h),r=(1-end)*(7+7*(1-t))+6
   const x=(134+r)*c*sin(a),z=(151+r)*c*cos(a)+10
   row.push(add(5,9,[x,y,z],[c*sin(a),h*.61+.36,c*cos(a)],189,118,[(q+1)/2,t,1]))
  }
  if(prev)patch(prev,row)
  prev=row
 }
 if(!high)return
 for(const s of [-1,1]){
  if(fine){
   // Mount plate, raised metal catch and a rubber washer.
   const ring=(depth,r,mat,light)=>Array.from({length:8},(_,i)=>{
    const a=-i*s*PI/4,y=sin(a),z=cos(a)
    return add(5,mat,[s*(depth-z*r*.24),1516+y*r,48+z*r],[s*.87,.55*y,.55*z+.26],
     light,118,[(1+y)*.5,(1+z)*.5,.6])
   })
   const lip=ring(138,19,9,134),middle=ring(142,14.8,10,112)
   patch(lip,ring(142,14.8,9,136),true)
   patch(middle,[add(5,10,[s*143,1516,48],[s,.2,.32],151,118,[.5,.5,.6])],true)
  }
  // Each side is a single strap, tucked into the ear pad with a
  // return under the jaw. The mask has its own loops behind this.
  prev=null
  const tab=fine?[[109,1443,38],[91,1418,42],[72,1393,44],[51,1373,48],[27,1360,54],[0,1350,62]]:
   [[109,1443,38],[74,1390,44],[47,1368,51],[0,1350,62]]
  for(const [x,y,z] of tab){
   const row=[-s*8,s*8].map(d=>add(5,9,[s*x,y+(short?11*(1-rise(8,62,x)):0),z+d],[s*x,-(114-x),0],129,92))
   if(prev)patch(prev,row)
   prev=row
  }
 }
}

// Short face-framing strands. The root sits inside the brow of the
// helmet and the tip follows the cheek just outside a worn mask.
// Keep this section pinned to the head, like the hair under the pads.
function temples(add,patch,fine){
 for(const s of [-1,1]){
  const lock=(rows,pigment,phase)=>{
   let prev
   for(let j=0;j<rows.length;j++){
    if(!fine&&(j===1||j===3))continue
    const [y,x,z,w,lift]=rows[j]
    const t=j/(rows.length-1)
    const row=(fine?[-1,0,1]:[-1,1]).map(u=>{
     const depth=(1-abs(u))*(1-t)
     return add(5,2,[s*(x-u*w*.55+3*depth),y+u*lift,z+u*w+1.5*depth],
      [s*(1-.48*u),.24-.60*t,.58+.55*u],pigment+round(12*depth),99+round(20*t),
      [(u+1)*.5,t,phase])
    })
    if(prev)patch(prev,row,false,s<0)
    prev=row
   }
  }
  lock([[1540,77,92,24,4],[1530,81,89,23,6],[1507,89,81,18,8],
   [1486,96,79,14,6],[1467,98,76,8,5],[1452,97,78,4,3],[1440+(s<0?0:5),96,81,.8,.5]],170,.64)
  if(fine)lock([[1542,67,107,13,4],[1534,71,105,13,5],[1517,79,100,8,5],
   [1503,86,100,4,3],[1492+(s<0?2:0),88,105,.7,.6]],154,.32)
 }
}

// Separate the rubber outsole and toe piece on the same contour.
// Height 317 at the ball and heel is the ankle IK's contact plane.
function shoe(add,patch,side,down,near){
 const bone=side<0?1:2
 const last=[[-34,-113],[-18,-123],[17,-123],[32,-115],[40,-91],[43,-47],
  [48,8],[48,65],[43,100],[30,118],[11,124],[-17,122],[-39,111],[-47,84],
  [-49,39],[-44,-4],[-38,-38],[-38,-91]]
 const shape=near?last:last.filter((_,i)=>[0,2,4,6,8,10,12,14,16].includes(i))
 const ox=down?305:160,oy=down?2:317,oz=down?325:435
 let prev
 // Upper and outsole share their two junctions exactly. UV channels
 // store the local last, so the seams follow both parked foot poses.
 const stack=near?
  [[.92,0,0,0,10,89],[1,9,0,0,10,122],[1,22,0,0,10,164],
   [1,22,0,0,5,149],[1.01,33,0,0,5,159],[.973,51,14,-2,5,172],
   [.87,71,29,-10,5,170],[.75,88,25,-28,5,149],[.53,94,0,-47,5,101]]:
  [[.94,0,0,0,10,100],[1,22,0,0,10,147],[1,22,0,0,5,149],[.96,62,22,-3,5,167],[.60,91,4,-43,5,142]]
 for(const [scale,h,low,off,m,v] of stack){
  const row=[]
  for(const [a,b] of shape){
   const tip=rise(35,118,b),ankle=rise(-87,24,b)
   const u=a*scale,x=ox+u,z=b*scale+off,y=h-low*tip+tip*7+(h>57?9*(1-ankle):0)
   const light=round(100+19*rise(0,69,h))
   row.push(add(bone,m,[side*x,oy+y,oz+z],
    [side*a/44,(h-22)*.009+(h>65?.42:0),b/104],v,light,
    [(u+56)/112,y/112,(z+128)/256]))
  }
  // Repeat the junction for a hard change in material at the welt.
  if(prev&&!(h===22&&m===5))patch(prev,row,true,side>0)
  if(!prev)patch(row,[add(bone,m,[side*ox,oy+2,oz],[0,-1,0],78,73)],true,side<0)
  prev=row
 }
 patch(prev,[add(bone,5,[side*ox,oy+91,oz-47],[0,1,0],108,95)],true,side>0)
}

// Remap only referenced indices. Preserve the original cut between the
// triangles receiving a silhouette and the strokes receiving colour only.
export function riderKit(a,mesh,level){
 if(!a.n.startsWith('ride'))return mesh
 const {p:P,g:G,n:N,i:I,sc}=mesh
 const end=(mesh.ts||mesh.t)*3,units=.001/sc,shortJaw=a.n.startsWith('rideW')
 const p=[],g=[],n=[],hair=[],idx=[]
 const map=new Int32Array(P.length/4)
 const replace=(id,bone)=>(bone===5&&(id===8||id===9))||(level!==2&&(bone===1||bone===2))
 function old(k){
  if(map[k])return map[k]-1
  map[k]=p.length/4+1
  const v=k*4,m=P[v+3],b=G[v]
  for(let h=0;h<4;h++){
   p.push(P[v+h]);g.push(G[v+h]);n.push(N[v+h]);hair.push(mesh.hair?.[v+h]||0)
  }
  // Hair below the helmet is free to fly; colour and ink above the
  // lining are tucked inside the shell before applying any wind.
  if(shortJaw&&b===5&&(m===2||m===12)){
   const y=P[v+1]/units,z=P[v+2]/units
   const cover=rise(1306,1407,y)
   p[p.length-4]=round(P[v]*(1-.355*cover))
   p[p.length-2]=round(P[v+2]-cover*(max(0,z+25)*.68+min(0,z+88)*.72)*units)
   g[g.length-3]=round(G[v+1]*(1-rise(1330,1396,y)))
  }
  if(b===5&&m===0&&abs(P[v])/units>79){
   p[p.length-4]=round(.94*P[v])
  }
  return map[k]-1
 }
 function keep(start,stop){
  for(let k=start;k<stop;k+=3){
   const h=I[k]*4
   if(!replace(P[h+3],G[h]))idx.push(old(I[k]),old(I[k+1]),old(I[k+2]))
  }
 }
 function add(b,m,[x,y,z],normal,v,light,uv=[0,0,0]){
  const k=p.length/4
  p.push(round(x*units),round(y*units),round(z*units),m)
  n.push(...norm(normal),light)
  g.push(b,m===2?0:255,m===2?201:b===5?0:255,v)
  hair.push(...uv.map(x=>round(min(1,max(0,x))*255)),255)
  return k
 }
 function patch(a,b,loop=false,flip=false){
  for(let i=0;i<a.length-(loop?0:1);i++){
   const j=(i+1)%a.length
   if(b.length===1)idx.push(a[i],a[j],b[0])
   else idx.push(a[i],a[j],b[i],a[j],b[j],b[i])
   if(flip){
    const at=idx.length-(b.length===1?3:6)
    for(let h=at;h<idx.length;h+=3)[idx[h],idx[h+1]]=[idx[h+1],idx[h]]
   }
  }
 }
 keep(0,end)
 lid(add,patch,level,shortJaw)
 if(shortJaw&&level!==2)temples(add,patch,!level)
 if(level!==2)for(const s of [-1,1])shoe(add,patch,s,a.n.endsWith('d'),!level)
 const ts=idx.length/3
 keep(end,I.length)
 return {...mesh,p:new Int16Array(p),n:new Int8Array(n),g:new Uint8Array(g),hair:new Uint8Array(hair),i:new Uint16Array(idx),ts,t:idx.length/3}
}
