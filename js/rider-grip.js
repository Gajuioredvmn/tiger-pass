// Close riders. The distant pack keeps its simple closed hand. Sketch
// each bent finger around the measured rubber axis of the bar, using
// the same pivot for wrist, knuckle, lever and rim hardware. Metres.
const grip=[.289,1.0475,.576]
const along=[.9626,.0418,-.26785],up=[-.04025,.99913,.0112],out=[.2681,0,.9634]
function local(u,h,f,j){return u*along[j]+h*up[j]+f*out[j]}
function extend(src,extra){
 const all=new src.constructor(src.length+extra.length)
 all.set(src);all.set(extra,src.length)
 return all
}
export function riderGrip(mesh){
 const {p:P,g:G,n:N,i:I,sc}=mesh,cut=(mesh.ts||mesh.t)*3
 const p=[],g=[],n=[],idx=[]
 // Clear the two old mitten shapes and their short ink strokes only.
 // Keep the original sleeve, watch band, leathers and linework.
 function keep(a,b){
  for(let j=a;j<b;j+=3){
   const k=I[j]*4,m=P[k+3]
   if(G[k]===3||G[k]===4){
    if(m===0||m===11&&P[k+2]*sc>.5)continue
   }
   idx.push(I[j],I[j+1],I[j+2])
  }
 }
 keep(0,cut)
 for(const s of [-1,1]){
  // The shader offsets the sleeve to the bars. Store the inverse of
  // that translation, so the hand can turn rigidly with the grip.
  function vertex(u,h,f,du,dh,df,light){
   const v=(P.length+p.length)/4
   p.push(Math.round(s*(grip[0]-.007+local(u,h,f,0))/sc),
    Math.round((grip[1]-.020+local(u,h,f,1))/sc),
    Math.round((grip[2]-.022+local(u,h,f,2))/sc),0)
   const q=126.95/Math.hypot(du,dh,df)
   n.push(Math.round(s*q*local(du,dh,df,0)),Math.round(q*local(du,dh,df,1)),
    Math.round(q*local(du,dh,df,2)),Math.round(88+light*36))
   g.push(s<0?3:4,255,255,Math.round(157+light*43))
   return v
  }
  // Sections run from wrist to fingertips. The cross-section rotates
  // around the handle, so the palm never cuts the inside of the bar.
  function section(rows,count){
   let prev
   for(const [u,h,f,w,r,angle,lit] of rows){
    const a=Math.cos(angle),b=Math.sin(angle),ring=[]
    for(let k=0;k<count;k++){
     const theta=2*Math.PI*k/count,c=Math.cos(theta),d=Math.sin(theta)
     ring.push(vertex(u+c*w,h+d*r*a,f+d*r*b,c*r/w,d*a,d*b,lit))
    }
    if(prev)for(let k=0;k<count;k++){
     const j=(k+1)%count
     const a=prev[k],b=prev[j],c=ring[j],d=ring[k]
     if(s>0)idx.push(a,b,c,a,c,d)
     else idx.push(a,c,b,a,d,c)
    }
    prev=ring
   }
  }
  section([
   [.014,.014,-.067,.028,.022,-.14,.64],
   [.008,.016,-.046,.033,.020,-.29,.86],
   [.005,.024,-.031,.039,.017,-.35,.97],
   [0,.031,-.016,.040,.012,-.30,1],
   [0,.032,-.003,.037,.010,-.06,.96],
   [0,.031,.004,.034,.006,.07,.84]
  ],10)
  for(let j=0;j<4;j++){
   const root=[-.029,-.009,.011,.029][j],r=[.0095,.0098,.0093,.0082][j]
   const rows=[]
   for(const [angle,rad,size,light] of [
    [-.34,.032,.94,.90],[.11,.033,1,1],[.61,.033,.99,.98],
    [1.1,.032,.95,.94],[1.61,.031,.89,.85],[2.22,.031,.87,.79],
    [2.72,.031,.77,.68],[2.91,.030,.47,.59],[3.04,.030,.11,.55]
   ]){
    const a=angle*(j===1?1.04:j===3?.83:j===2?.95:1)
    rows.push([root-.0031*a,rad*Math.cos(a),rad*Math.sin(a),r*size,r*size,a,light])
   }
   section(rows,6)
  }
  // Thumb passes inside the index finger and curls under the grip.
  section([
   [-.018,.009,-.045,.014,.014,-.62,.84],
   [-.027,-.002,-.036,.014,.013,-1.15,.81],
   [-.034,-.017,-.030,.012,.012,-1.73,.75],
   [-.039,-.028,-.020,.011,.011,-2.21,.71],
   [-.042,-.034,-.008,.010,.010,-2.88,.63],
   [-.043,-.033,.000,.004,.004,-3.11,.56],
  ],7)
 }
 const ts=idx.length/3
 keep(cut,I.length)
 return {...mesh,p:extend(P,p),n:extend(N,n),g:extend(G,g),i:new Uint16Array(idx),ts,t:idx.length/3}
}
