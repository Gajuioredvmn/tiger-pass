// Arms for the lookout. A connected shirt that was drawn with an arm at
// the side cannot be rotated 150 degrees. Keep the torso and what the
// other hand is holding. The new sleeve, skin and fingers share one tube
// at the elbow and wrist. Only spectators use these buffers.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const sideOf=g=>g===3?0:g===4?1:-1
const bare=/^(?:uncle|situncle|porter)$/

export function audienceMesh(pk,a,level,bones){
 const m=a.l[level],P=pk.get(m.p),G=pk.get(m.g),N=pk.get(m.n),I=pk.get(m.i)
 const pos=P.slice(),skinG=G.slice(),base=P.length/4,p=[],g=[],n=[],idx=[],lines=[]
 const {F,W,J}=bones
 const mobile=u=>u>=0&&F[u]
 const removed=new Uint8Array(P.length/4)
 // Split off whole ink strokes. One stroke can have vertices bound to
 // both shoulders, the torso and a thumb on the opposite side.
 const line=(m.ts||m.t)*3
 for(let k=0;k<P.length;k+=4){
  const side=sideOf(G[k]),mat=P[k+3],x=P[k]*m.sc,y=P[k+1]*m.sc,z=P[k+2]*m.sc
  if(mobile(side)){
   const weight=G[k+1]*W[2*side]/255
   if(mat===11||mat!==0&&mat!==3||G[k+2]>0||weight>.46)removed[k/4]=1
   else skinG[k]=skinG[k+1]=skinG[k+2]=0
  }
  // The source mesh also painted part of the deltoid on the shirt.
  // Roll that edge under the moving sleeve, including its ink line.
  // Otherwise a small second shoulder sticks out above a raised arm.
  const arm=+(x>0)
  if(!skinG[k]&&mobile(arm)&&(mat===0||mat===3||mat===11)){
   const S=J[3*arm],inner=Math.abs(S[0])-.045
   const excess=Math.abs(x)-inner
   if(excess>0&&Math.abs(z-S[2])<.143){
    const t=clamp((.165-Math.abs(y-S[1]))/.095,0,1)
    const round=.043*Math.tanh(excess/.043)
    pos[k]=Math.round((x-Math.sign(x)*t*t*(3-2*t)*(excess-round))/m.sc)
   }
  }
  if(mat===11&&G[k]===0){
   for(let i=0;i<2;i++)if(mobile(i)){
    const H=J[2+i*3]
    if(Math.abs(x-H[0])<.11&&Math.abs(y-H[1])<.11&&Math.abs(z-H[2])<.11)removed[k/4]=1
   }
  }
 }
 for(const reverse of[false,true])for(let k=reverse?I.length-3:line;k>=line&&k<I.length;k+=reverse?-3:3){
  const x=I[k],y=I[k+1],z=I[k+2]
  if(P[x*4+3]===11&&(removed[x]||removed[y]||removed[z]))removed[x]=removed[y]=removed[z]=1
 }
 const seams=[[],[]]
 for(let k=0;k<I.length;k+=3){
  const x=I[k],y=I[k+1],z=I[k+2]
  const count=removed[x]+removed[y]+removed[z]
  if(!count)(k<line?idx:lines).push(x,y,z)
  else if(count===1&&k<line&&(P[4*x+3]===3||P[4*x+3]===0)){
   const u=removed[x]?y:removed[y]?z:x,v=removed[x]?z:removed[y]?x:y
   seams[+(P[u*4]+P[v*4]>0)].push(u,v)
  }
 }
 // The armpit is shared with the torso. Re-stitch its exact cut edges
 // to a shaded panel below the cap, including the view from behind.
 for(let arm=0;arm<2;arm++){
  const seam=seams[arm]
  if(!seam.length)continue
  const sign=2*arm-1,S=J[arm*3],outer=Math.abs(S[0])
  let y=0,z=0
  for(const j of seam){
   const height=P[j*4+1]*m.sc
   const inset=clamp((S[1]+.03-height)*.16,0,.038)
   pos[j*4]=sign*Math.round(Math.min(Math.abs(pos[j*4]),(outer-inset)/m.sc))
   y+=P[j*4+1];z+=P[j*4+2]
  }
  const c=base+p.length/4
  p.push(Math.round(sign*(outer-.016)/m.sc),Math.round(y/seam.length),Math.round(z/seam.length),bare.test(a.n)?0:3)
  n.push(sign*127,0,0,88);g.push(0,0,0,181)
  for(let j=0;j<seam.length;j+=2)idx.push(seam[j],seam[j+1],c)
 }
 const res=[10,7,5][level],sc=m.sc,sz=bones.hand
 const normal=v=>clamp(Math.round(127*v),-127,127)
 const soft=level===0
 for(let arm=0;arm<2;arm++){
  if(!mobile(arm))continue
  const sign=arm*2-1
  // A ring is distance along the bone (arm) or metres (palm and
  // phalanges), width, depth, tonal accent, material, next bone blend.
  function tube(parts,count=res){
   const start=base+p.length/4
   for(let i=0;i<parts.length;i++){
    const [group,h,width,depth=width,shade=1,mat=0,joint=0,tilt=0]=parts[i]
    for(let j=0;j<count;j++){
     const q=2*Math.PI*j/count,x=Math.cos(q),y=Math.sin(q)
     const w=1/Math.sqrt(1+tilt*tilt)
     p.push(Math.round(sz*width*x/sc),Math.round(sz*depth*y/sc),Math.round(h*(group<2?1:sz)/sc),mat)
     n.push(normal(x*w),normal(y*w),normal(tilt*w),normal(.91*shade))
     g.push(16+2*group+arm,Math.round(joint*255),Math.round(sz*180),Math.round(shade*200))
     if(i){
      const o=start+(i-1)*count,b=o+j,d=o+(j+1)%count
      idx.push(b,d,b+count,d,d+count,b+count)
     }
    }
   }
  }
  // Shoulder cap under the collar. The cuff returns inwards to the
  // forearm; no open disc is visible when looking up a short sleeve.
  const skin=bare.test(a.n),coat=a.n==='fisher',cover=a.n==='fishwife'
  const sleeve=skin?0:3,loose=skin?.056:coat?.075:.069
  const end=a.n==='lady'?.51:a.n==='girl'?.64:cover||a.n.includes('granny')?.84:.722
  const rolls=skin||coat?[]:[
   ...(soft?[[0,end-.17,.062,.065,.94,3],[0,end-.12,.066,.067,1,3]]:[]),
   [0,end-.04,.062,.064,.97,3],
   [0,end-.033,.064,.066,.93,3],
   [0,end,.063,.065,.73,3],
   [0,end-.009,.051,.050,.60,3],
   [0,end-.047,.045,.043,.81,cover?6:0]
  ]
  const w=coat?.055:cover?.047:.041,s=coat?3:cover?6:0
  tube([
   [0,-.34,.002,.002,.97,sleeve,0,-2],
   [0,-.23,loose*.79,loose*.84,1,sleeve,0,-.48],
   ...(soft?[[0,-.16,loose*.92,loose*.98,1,sleeve,0,-.24]]:[]),
   [0,-.092,loose,loose*1.06,1,sleeve,0,-.19],
   [0,.114,loose,loose*1.075,1,sleeve,0,.09],
   [0,.314,loose*.89,loose*.94,.99,sleeve],
   ...(skin||coat?[[0,.526,loose*.86,loose*.94,1,sleeve],[0,.73,w*1.06,w*1.12,1,sleeve,0,.17]]:[]),
   ...rolls,
   [0,.86,w*.99,w*1.02,.99,s],
   ...(soft?[[0,.94,w*.963,w*.95,.99,s,.33]]:[]),
   [0,1,w*.96,w*.94,.94,s,1],
   ...(soft?[[1,.064,w*.99,w*.954,.96,s,.33]]:[]),
   [1,.16,w*1.015,w*1.02,.98,s],
   [1,.32,w*1.06,w*1.08,1,s],
   ...(soft?[[1,.49,w*.96,w*.92,1,s]]:[]),
   ...(s?[[1,.69,w*.79,w*.79,.97,s],[1,.77,w*.77,w*.75,.71,s],[1,.772,.029,.025,.82,s]]:[]),
   [1,.808,.03,.025,.96,0],
   [1,.888,.028,.022,1,0,1],
   [2,-.011,.036,.019,1],
   [2,.019,.037,.017,1],
   [2,.038,.033,.014,.94,0,0,.49],
   [2,.042,.002,.003,.78,0,0,2]
  ])
  if(level===2){
   tube([[3,-.006,.031,.013,1,0,1],[3,.044,.028,.012,1,0,1],[3,.071,.003,.003,1,0,1,2]],5)
  }else{
   for(let i=0;i<5;i++){
    const h=[.075,.080,.074,.060,.063][i],r=[.0105,.0108,.0103,.0091,.013][i]
    const d=i+3
    // Even the middle distance needs a knuckle: a straight triangle
    // from the base to the tip cuts across the edge of a held phone.
    tube([[d,-.008,r*.89],[d,.017,r,r*.94,1],...(soft?
      [[d,h*.49,r*.91,r*.87,.95],[d,h*.66,r*.84,r*.84,.90]]:[[d,h*.538,r*.865,r*.84,.96]]),
      [d,h*.83,r*.78,r*.76,1],...(soft?[[d,h*.945,r*.64,r*.62,1,0,0,.59]]:[]),
      [d,h,.0034,.0031,1,0,0,1.7]],soft?6:4)
   }
  }
 }
 const ts=idx.length/3
 function append(src,add){const all=new src.constructor(src.length+add.length);all.set(src);all.set(add,src.length);return all}
 return {p:append(pos,p),g:append(skinG,g),n:append(N,n),i:new Uint16Array(idx.concat(lines)),ts,t:ts+lines.length/3,sc}
}
