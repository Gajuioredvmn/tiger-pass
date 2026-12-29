// Hand drawn partings and sweeps for the six drivers. Work over the
// actual Blender cranium in millimetres. The skin, lower lids, glasses,
// earrings, band, nose plaster and lip shapes are separate mesh islands.
import {HairSweep,ramp,scalpMap} from './hair-sweep.js'

const {sin,cos,PI,min,max,round,abs,hypot,sqrt}=Math
const deg=PI/180
const mix=(a,b,t)=>a*(1-t)+t*b
const arc=(a,b,c,t)=>mix(mix(a,b,t),mix(b,c,t),t)
const cubic=(a,b,c,d,t)=>mix(arc(a,b,c,t),arc(b,c,d,t),t)
const byte=x=>min(255,max(0,round(x)))
const normal=(x,y,z)=>{const r=hypot(x,y,z)||1;return [x/r,y/r,z/r]}

// Matching the tagged v18 CAST exports. Vertex spans are half-open.
// Keep only the undercoat of the old hair and the listed accessories.
// Stage a new cut only for a matching export, never trim an unknown head.
const layout={
 tsubame:{vertices:23231,cap:[9559,10968],end:22737,top:166,side:122,ahead:129,back:147,shade:[66,62,62]},
 shihu:{vertices:25302,cap:[9678,10631],end:22708,keep:[[12926,14265],[18017,18523]],top:144,side:115,ahead:113,back:130,shade:[65,57,57]},
 kitsune:{vertices:31832,cap:[8781,10728],end:31832,top:163,side:125,ahead:118,back:139,shade:[59,56,61]},
 mikado:{vertices:24246,cap:[8821,10235],end:22470,top:159,side:116,ahead:117,back:139,shade:[74,67,67]},
 rusa:{vertices:40275,cap:[11062,15977],end:40275,top:165,side:131,ahead:120,back:136,shade:[62,58,59]},
 okami:{vertices:34094,cap:[11240,16177],end:34094,keep:[[26240,26762]],top:149,side:113,ahead:102,back:111,shade:[116,111,110]}
}

// End of a bang is set independently from its origin. The shorthand
// is root angle, shoulder, tip angle, tip height, half width and arch.
const bangs={
 tsubame:[
  [-42,-70,-68,-19,12,5],[-27,-52,-57,13,16,7],[-14,-46,-49,25,17,9],
  [-21,-36,-44,20,15,9],[-8,-32,-33,40,19,5],[-12,-25,-31,28,12,11],
  [-3,-14,-24,32,15,14],[-9,-19,-20,22,9,7],[-5,-7,-13,41,11,10],
  [-3,-10,-8,30,16,10],[-2,4,1,47,14,9],[12,3,6,23,15,10],
  [5,17,12,35,11,8],[8,22,23,38,17,15],[20,24,34,21,14,10],
  [16,39,43,28,18,12],[25,44,48,17,12,7],[31,52,58,3,14,8],
  [30,65,63,-26,12,9]],
 kitsune:[
  [-51,-65,-58,-29,14,4],[-35,-43,-51,12,17,8],[-26,-44,-42,17,18,6],
  [-24,-30,-33,28,14,8],[-29,-24,-29,21,12,7],[-20,-22,-22,20,11,7],
  [-19,-12,-14,31,14,12],[-16,-13,-8,23,10,7],[-12,-4,-1,35,11,10],
  [-5,-1,9,22,15,8],[0,10,16,34,12,8],[7,15,24,25,13,11],
  [9,26,34,30,16,9],[22,37,39,17,13,6],[20,43,49,11,16,8],[39,62,59,-35,14,5]],
 shihu:[
  [-21,-37,-55,10,10,3],[-18,-32,-46,35,7,5],[-15,-31,-36,39,4,7],
  [-9,-10,-28,50,4,6],[-7,3,8,42,4,8],[-6,12,25,37,5,6],
  [0,30,38,33,7,4],[8,31,54,11,9,3]]
}

function hairstyle(id,profile,level){
 const cut=layout[id],{top,side,ahead,back}=cut
 const bob=id==='kitsune',fen=id==='shihu',clerk=id==='mikado'
 const buzz=id==='rusa',silver=id==='okami',short=buzz||silver
 const bank=new HairSweep(level,[0,28,-14])
 const root=top-(short?15:22)
 function head(angle,y,extra=0){
  const a=angle*deg,h=sin(a),f=cos(a)
  const l=(y-25)/(top-25)
  const cap=sqrt(max(.0001,1-min(1,max(-.98,l))**2))
  const rx=side*cap,rz=(f>0?ahead:back)*cap
  const r=hypot(h*rx,f*rz)
  const measured=profile(angle,y)
  const follow=ramp(1,18,measured)*ramp(58,36,abs(measured-r))
  const distance=mix(r,measured,.92*follow)+extra
  return [[h*distance,y,f*distance-14],normal(h*cap,l,f*cap)]
 }
 function stroke(sample,width,o={}){
  const peak=o.peak??.36,tip=o.endWidth??.008,base=o.base??.38
  const thick=o.thick??.315
  bank.guide(t=>{
   const [p,n]=sample(t)
   const f=t<peak?mix(base,1,ramp(0,peak,t)):
     mix(1,tip,Math.pow((t-peak)/(1-peak),o.power??1.82))
   return {p,n,w:max(.13,f*width),h:max(.09,width*thick*f**.76)}
  },o)
 }
 // Each curve has a section buried under the part, then clears the
 // scalp on the way down and only peels off near the free end.
 function fall(spec,o={}){
  const [a,b,c,y1,width,lift,y0=root,swing=0,flick=0]=spec
  stroke(t=>{
   const y=mix(y0,y1,t*(.77+.23*t))
   const angle=arc(a,b,c,t)+swing*sin(t*PI*2)
   const shift=mix(-6,lift,ramp(0,.55,t))+flick*ramp(.69,1,t)
   return head(angle,y,shift)
  },width,o)
 }
 // Find the scalp on a ray from the centre of the skull. Vertical
 // rays directly over the part end at the crown, where a horizontal
 // slice alone is unstable. Keep a few millimetres of relief.
 function conform(q,loft){
  const x=q[0],y=q[1]-26,z=q[2]+14,r=hypot(x,z)
  if(y<-44||r+y<25)return
  const az=Math.atan2(x,z)/deg,len=hypot(r,y)||1
  let lo=.45,hi=1.52
  for(let i=0;i<8;i++){
   const mid=.5*(lo+hi),h=26+y*mid,outer=profile(az,h)
   if(h<top&&r*mid<(outer||.93*side*sqrt(max(0,1-(y*mid/(top-26))**2))))lo=mid
   else hi=mid
  }
  const f=lo+loft/len
  q[0]=x*f;q[1]=y*f+26;q[2]=z*f-14
 }
 function path(p,width,o={}){
  stroke(t=>{
   const q=[0,1,2].map(i=>cubic(p[0][i],p[1][i],p[2][i],p[3][i],t))
   if(o.crown!=null)conform(q,mix(-3,o.crown,ramp(0,.48,t))+(o.turn||0)*ramp(.65,1,t))
   const up=o.out?o.out(q,t):normal(q[0]/side,(q[1]-27)/(top-27),(q[2]+14)/back)
   return [q,up]
  },width,o)
 }
 function sweepBack(){
  const shafts=[66,71,78,86,93,99,104,109,115,121,128,134,141,147,154,159,166,172,179]
  const ends=[-19,-9,4,12,7,-10,-18,-62,-75,-82,-92,-94,-98,-110,-103,-111,-102,-118,-105]
  for(const s of [-1,1])for(let i=0;i<shafts.length;i++){
   const a=shafts[i],az=a*s,k=i+s+1
   const y=ends[i]+(k%5)*3
   const bulk=i<4?7:11
   const h=136-(k%4)*12
   fall([az-s*24,az+s*(k%3?5:-3),az,y,13+k%4*2,bulk-5+(k%4)*1.1,h,
    s*(k%3?1.35:2.6),k%3===0?9:2],{tip:true,hold:i>6?.74:.56,shade:.56,peak:.43,kids:k%2})
   if(i>2&&i%2===0)fall([az-s*10,az-s*6,az+s*5,y-7,6,15,h-48,3,8],
    {kids:0,tone:.84,hold:.93,tip:true})
  }
 }
 function tousle(){
  sweepBack()
  // The short undercut barely lifts. Keep a second line behind
  // each ear when a gust separates the long outer locks.
  for(const s of [-1,1]){
   for(let i=0;i<18;i++){
    const a=[51,58,64,72,83,95,106,112,118,122,129,135,141,150,159,166,171,178][i]
    const low=[22,9,-10,-3,8,7,-25,-49,-66,-72,-86,-89,-93,-100,-98,-103,-94,-91][i]
    const x=a*s,d=(i%3-1)*s
    fall([x+3*d,x+s*6,x+s*(9-i*.81),low+3*s*sin(i),10.2+(i%3),3.7,
     79+12*cos(i*3),d,1.2+i%4],{thick:.24,tone:.92+.08*sin(i*2),hold:.14,pull:.41,kids:i%4===0?1:0,peak:.48})
   }
  }
  // The characteristic pair of bent crown hairs stays on the same
  // side of the part from the front and in the mirror.
  path([[14,142,0],[42,181,21],[12,191,4],[-31,183,-4]],3.5,{thick:.37,kids:1,hold:.79})
  path([[16,148,1],[40,158,-12],[42,189,-8],[11,196,-2]],1.95,{kids:1,hold:.9})
  path([[22,153,4],[33,176,22],[-7,185,40],[-60,162,61]],2.4,{kids:1,hold:.82})
  for(const s of [-1,1]){
   const tops=[
    [[5,151,9],[52,180,32],[116,140,71],[122,53,6]],
    [[-3,153,-7],[50,190,-22],[88,141,-59],[128,100,-54]],
    [[3,155,-4],[46,166,-58],[113,113,-113],[121,64,-93]],
    [[13,144,1],[90,187,15],[122,100,25],[142,22,-3]],
    [[15,151,7],[81,166,55],[83,154,86],[131,77,45]],
    [[6,147,4],[59,170,38],[84,116,96],[111,68,74]]
   ]
   for(let i=0;i<tops.length;i++){
    const q=tops[i].map(([x,y,z],j)=>[s*x,y+(i%3-1)*s*(j?5:0),z+(s>0?3:-2)])
    path(q,[23,19,17,14,13,17][i],{kids:i%2?1:2,tip:true,hold:.71,thick:.33,crown:5+1.9*(i%3),turn:[12,18,14,10,19,13][i]})
   }
   for(let j=0;j<4;j++){
    const z=21-28*j
    path([[82*s,102,z],[110*s,124,z],[151*s,83,z-17],[(130+j%2*12)*s,36-j*8,z-29]],
     10+j,{hold:.89,tip:true,kids:1,crown:8,turn:6+j%2*6})
   }
   for(let j=0;j<7;j++){
    const x=23*s,z=-44-j*7
    path([[x,144,-31],[s*(45+10*j),163,z],[s*(57+13*j),121-j*4,-109],[s*(62+10*j),72-j*9,-136+j*9]],
     14,{crown:3+(j%3),turn:3+5*(j%3),hold:.76,tip:true,kids:j%2})
   }
   for(let j=0;j<4;j++){
    const a=j*13+54
    fall([s*(a-13),s*(a-6),s*(a+2),34+sin(j*3+1)*11,5+j,12,116-7*j,2*s,11-j],
      {hold:.65,tip:true,kids:1,peak:.48,thick:.31})
   }
  }
 }
 function bobbed(){
  // One smooth inner layer runs behind the ears. The upper layer
  // changes direction below the cheek before tapering at the jaw.
  for(const s of [-1,1]){
   const hem=[-121,-143,-149,-151,-153,-156,-154,-152,-149,-147,-141,-144,-142,-138,-137,-135,-138,-132]
   for(let i=0;i<hem.length;i++){
    const az=57+7.08*i
    const c=az*s
    const k=i+(s+1)
    const bottom=hem[i]+2.9*sin(i*2.31+s)+1.8*cos(i*3.1-s)
    const wide=i<3?13:19+k%5
    const depth=5+4*(k%3)
    stroke(t=>{
     const angle=arc(c-26*s,c+(-12+s*4),c,t)+3*sin(t*PI*2+k*.48)
     const y=mix(152-7*(k%4),bottom,t)
     const [q,n]=head(angle,max(-24,y),-4+ramp(0,.42,t)*depth)
     const f=ramp(40,-98,y),g=ramp(-85,bottom,y)
     q[1]=y
     q[0]+=s*f*(6-11*g+sin(k)*4)
     q[2]-=f*(9+4*(k%3))+g*(5+2*sin(k))
     n[1]*=1-.8*f
     if(i<3){q[0]-=s*12*g;q[2]+=f*24-g*8}
     return [q,n]
    },wide,{hold:.94,trail:1,pull:.30,peak:.47,tip:true,kids:i%2?1:2,thick:.30,
     power:[4.1,6.1,4.4,6.5][i%4],endWidth:i%4===1?.128:.023})
    // The longest nib comes from beneath the hem. Break the silhouette
    // at different depths, including the inward curl behind the jaw.
    if(i>1&&i%3!==1){
     const curl=sin(k*4.71+s),a=c+(3+2*cos(i))*s
     stroke(t=>{
      const y=mix(49+7*sin(k),bottom-4-7*curl,t)
      const [p,n]=head(a-6*s*(1-t)+2.7*sin(t*4+k),max(-24,y),mix(-7,depth+3,ramp(0,.46,t)))
      const f=ramp(40,-98,y),g=ramp(-77,bottom,y)
      p[0]+=s*f*(8-g*(13+9*curl)+4*sin(k))
      p[1]=y
      p[2]-=f*(12+3*(k%3))+g*(8+6*curl)
      n[1]*=1-.85*f
      return [p,n]
     },3.1+(i%4)*.9,{hold:.97,trail:1,pull:.22,peak:.57,tip:true,kids:0,thick:.34,power:1.89,tone:1.07})
    }
   }
   for(let k=0;k<4;k++){
    const y=[-73,-104,-123,-153][k],z=66-12*k
    path([[36*s,130,36],[101*s,102,87],[82*s,-37,92-k*6],[(94+k*4)*s,y,z]],
     [4,9,6,10][k],{hold:.98,trail:1,tip:true,fringe:.31,delay:k/3,kids:1})
   }
   path([[4,141,9],[60*s,193,28],[103*s,115,64],[113*s,53,59]],19,{hold:.41,kids:1,crown:2.1})
  }
  // Close the part over the crown. Centre-back strands divide into
  // a shallow Y, then rejoin the two side curtains below the ear.
  for(let j=-5;j<=5;j++){
   const s=j<0?-1:1,x=13*j
   path([[x*.46-7,145,17],[x*.61,173,-58],[x+s*21,82,-124],[x*.86,8-4*j,-151]],
    11+2.1*cos(j*2.5),{tone:1+.11*sin(2.1*j),hold:.26,kids:1,crown:5.8,turn:2.2,peak:.41,thick:.22})
  }
 }
 function ponyBun(){
  // The checked band and earrings are rigid. Comb the roots into a
  // low base, with much shorter escape hairs below and over the ear.
  for(const s of [-1,1]){
   // A cushion of combed-back hair under the checked cloth. Its
   // underside is fixed to the scalp, clear of the loose forehead curls.
   for(let j=0;j<9;j++){
    const low=[85,76,69,49,36,22,4,-7,-13][j]
    const a=7+9*j
    fall([(a-11)*s,(a-13)*s,a*s,low+2*sin(j*3),16+j%2,
     3+5*ramp(40,72,a),119+(j%3)*4,1.6*s,2],{hold:.085,shade:.59,thick:.22,kids:0,power:2.2})
   }
   for(let j=0;j<16;j++){
    const az=61+j*7.75
    const low=[8,16,10,13,16,4,-22,-28,-36,-52,-50,-61,-51,-66,-56,-59][j]
    fall([(az-2)*s,(az-15)*s,az*s,low,12+j%3,1.1+j%2,93+j%5*7,s*1.9,1],
     {hold:.39,tip:true,kids:1,pull:.52,thick:.25})
   }
   // Two short curls follow the hairline in front of the ear.
   // The free lock moves more, the roots remain beneath the band.
   fall([55*s,69*s,71*s,-34+s*4,11,2.2,52,1.9*s,1],
    {hold:.125,tip:true,kids:0,pull:.34,thick:.24})
   path([[89*s,49,38],[118*s,10,36],[108*s,-9,22],[112*s,-39+s*3,31]],
    4.8,{hold:.32,tip:true,kids:1,thick:.27})
   for(let j=0;j<4;j++){
    const x=98+j*3,z=38-j*5,low=[-43,-55,-38,-61][j]+s*6
    path([[s*88,46,z],[s*(x+4),-4,z+36],[s*(x+18),-24,z+4],[s*(x-2),low,z+18+5*sin(j)]],
      [2.6,4.5,2.2,1.4][j],{hold:1,tip:true,kids:j===1?1:0})
   }
   for(let j=0;j<3;j++){
    const x=65+j*9,z=-83+j*7
    path([[s*x,55,z],[s*(x+18),-18,z-41],[s*(x+24),-55,z-4],[s*(x+17),-79-9*cos(j),z-17]],
     3-j*.8,{hold:.94,tip:true,kids:1})
   }
   for(let j=0;j<7;j++){
    const a=(j-.5)*PI/8
    path([[58*s,63,-65],[s*(60+17*cos(a)),106+47*cos(a),-71-52*sin(a)],
      [s*(40+14*cos(a)),164+8*cos(a),-88-56*sin(a)],[29*s,128,-65]],16,
      {hold:.06,pull:.85,kids:1,shade:.57})
   }
  }
  for(let j=0;j<10;j++){
   const d=j*.1
   path([[-39+76*d,116,-70],[-69+108*d,187,-34],[-16+98*d,203,-87],[45,111,-123]],
    15,{hold:.065,kids:j%2,thick:.29,tone:1.03+.08*sin(j)})
  }
  // Two interleaved coils around the measured ellipsoids of the knot.
  // Tangents travel across the occiput into the tie, not down the neck.
  for(const [x,y,z,w,h,d,tilt] of [[-16,126,-82,51,46,49,.27],[-48,106,-84,46,41,47,-.46]]){
   for(let k=-5;k<=5;k++){
    const lat=k*.215
    stroke(t=>{
     const b=lat+.26*sin(PI*t)-.18*t,a=mix(-2.62,1.97,t)+lat*.47
     const u=sin(b),v=cos(a)*cos(b),f=-sin(a)*cos(b)
     const n=[u*cos(tilt)-v*sin(tilt),u*sin(tilt)+v*cos(tilt),f]
     const r=1+.051*sin(PI*t)+.016*sin(2.6*k)-.15*(1-ramp(0,.14,t))-.18*ramp(.81,1,t)
     return [[x+w*n[0]*r,y+h*n[1]*r,z+d*f*r],n]
    },8.4+1.5*sin(k),{hold:.05,thick:.28,tone:1.08+.18*cos(2.7*k),kids:k%3?0:1})
   }
  }
  path([[-18,133,23],[-50,119,81],[-48,90,104],[-83,49,90]],5,{hold:.46,fringe:.73,kids:1})
  path([[1,94,68],[36,92,105],[37,62,117],[32,37,108]],3.8,{hold:.8,kids:1,fringe:.78})
  for(const s of [-1,1])for(let k=0;k<4;k++){
   path([[s*13,111,45],[s*43,76+4*k,96],[s*72,61+3*k,72],[s*(92+k),4+3*k,51-4*k]],10,
    {hold:.4,kids:1,tip:true,crown:1.7+k*.9,turn:2})
  }
 }
 function waves(){
  for(const s of [-1,1]){
   // Two different waves, parted slightly to the right. Keep the tips
   // above the temples of the glasses.
   const part=13*s
   for(let j=0;j<13;j++){
    const z=91-11*j
    const x=13+1.6*j
    const yEnd=[44,51,42,38,47,42,32,14,6,-5,-14,-29,-40][j]
    const over=s<0?1:.89
    const width=18+5*sin(.9*j)
    stroke(t=>{
     const a=t<.52?t/.52:(t-.52)/.48
     const q=t<.52?
      [cubic(part,x,64,88,a),cubic(123+j*2,175+sin(j)*8,132+7*cos(j),100+j*1.4,a),
       cubic(z*.73,z*.97+35,z+25,z+5,a)]:
      [cubic(88,122,169-7*cos(j),116+12*cos(j),a),
       cubic(100+j*1.4,57,50-15*sin(j),yEnd+s*6,a),
       cubic(z+5,z*.86-15,z-41,z-59,a)]
     q[0]=s*(q[0]*over+.18*x)+6
     const curl=7*(1+sin(t*3.4*PI+.73*j-.4*s))
     conform(q,mix(-4,4+curl,ramp(0,.25,t))+(3+4*cos(j))*ramp(.59,1,t))
     return [q,normal(q[0],q[1]-46,q[2]+10)]
    },width,{peak:.43,hold:.71,tip:true,kids:j%3?1:2,thick:.36,fringe:j<3?.56:0,delay:(j%3)*.5})
   }
   for(let j=0;j<13;j++){
    const a=(100+j*6.5)*s
    fall([a-30*s,a-6*s,a,-17-70*ramp(0,6,j)-(j%3)*6,18,9,123,s*4,3],
     {hold:.77,tip:true,thick:.37,kids:1})
   }
   path([[s*17,138,4],[s*55,190,56],[s*103,115,71],[s*141,103,-4]],7,{hold:.93,tip:true,kids:2,crown:10,turn:7})
   path([[s*72,104,39],[s*87,34,87],[s*131,45,42],[s*114,-5,26]],6,{hold:.76,tip:true,kids:1})
   for(let j=0;j<4;j++){
    const x=s*(118+6*sin(j)),y=68-j*4,z=30-j*28
    path([[s*69,103,z+18],[s*108,y-25,z+34],[x*1.3,y-34,z-28],[x*1.23,y+6*s+7*cos(j),z-42]],
     10+j,{hold:.78,tip:true,kids:2,crown:14,turn:9})
   }
   // Sweep under the two corners of the part. Let one lock hang low
   // toward the ear and leave the other side open.
   for(let j=0;j<4;j++){
    const z=100-7*j
    path([[17,139,z-36],[s*19,96+j*10,z+17],[s*70,99-j*14,z+4],[s*(91+3*j),54-9*j+(s===1?13:-10),z*.48]],
     10+j,{tip:true,hold:.52,kids:1,crown:4,turn:4,peak:.48,fringe:.5})
   }
   // The windswept S above each temple rolls out and up again.
   for(let j=0;j<6;j++){
    const z=70-j*14,h=99+5*cos(j*2+s)
    stroke(t=>{
     const u=t<.67?t/.67:(t-.67)/.33
     const p=t<.67?
      [cubic(6+9*s,56*s,65*s,115*s,u),cubic(120,193-4*j,89,h,u),cubic(.86*z,z+31,z+17,z-7,u)]:
      [cubic(115*s,147*s,(157-j)*s,(136+6*sin(j))*s,u),cubic(h,h+4,h+31,h+40+sin(j)*5,u),
       cubic(z-7,z-13,z-25,z-33,u)]
     conform(p,mix(-3,13+6*sin(j),ramp(0,.39,t))+(22+7*sin(2*j))*ramp(.58,.93,t))
     p[0]+=s*(9-2*s)*ramp(.48,.92,t)
     p[1]-=ramp(.45,.79,t)*(38+3*j-5*s)
     return [p,normal(p[0],p[1]-26,p[2]+14)]
    },9+j%3,{tip:true,hold:.69,shade:.64,peak:.49,kids:2,tone:1.12,thick:.3})
   }
   for(let j=0;j<4;j++){
    const y=36+j*8,z=54-j*16
    path([[79*s,110,z],[96*s,77,z+16],[143*s,y-32,z],[s*(137+j*2.5),y+8,z-24]],10-j*.9,
     {tip:true,hold:.78,shade:.54,thick:.24,kids:1,peak:.56,tone:1.17})
   }
  }
 }
 function temples(){
  for(const s of [-1,1]){
   for(let j=0;j<7;j++){
    const a=124+8.6*j
    const y=(buzz?-45:-39)-6*j+4*sin(j*3+s)
    fall([s*(a-13),s*(a-5),s*a,y,6+j%2,7,22+j*3,s*1.7,3],
     {tone:.89+.19*(j%3),hold:.35,tip:true,kids:0})
   }
   for(let j=0;j<22;j++){
    const az=64+5.43*j
    const stretch=ramp(66,107,az)
    const low=[-17,-20,-10,-1,7,0,-5,-11,-37,-53,-57,-71,-73,-78,-80,-77,-90,-82,-89,-85,-94,-85][j]
    const end=low*(buzz?1.21:1)+(j%3-1)*3
    const h=90+(j%4)*7+14*stretch
    const length=buzz?20:-20+42*stretch
    const grey=1-ramp(90,143,az)
    fall([(az-length)*s,(az-.61*length)*s,az*s,end,11+(j%3),2+j%2*2,h,s*1.2,1],
     {tone:1.02+grey*(buzz?.81:.32),shade:.49,thick:.205,hold:.24,tip:true,kids:1})
   }
   // Silver arcs bend just above the ear. The two cuts grow in
   // opposite directions here: clipped diagonally up, or brushed back.
   for(let j=0;j<(buzz?16:20);j++){
    const k=j/(buzz?15:19),alt=sin(j*3.4+s)
    const start=(buzz?91:63)+6*alt+8*ramp(.57,1,k)
    const lift=6+1.7*cos(j*.92)
    const end=(buzz?61:124)+(buzz?-4:14)*k+10*alt
    const silverline=(j%3)===1
    stroke(t=>{
     const a=(mix(start,end,t)+2.3*sin(3*t))*s
     const y=buzz?
      cubic(3+62*k,28+58*k,46+59*k,71+21*k+4*alt,t):
      cubic(-8+74*k,31+63*k,24+70*k,1+55*k+4*alt,t)
     const r=(silverline?1:0)+mix(-1,lift,ramp(0,.24,t))+2*ramp(.7,1,t)
     return head(a,y,r)
    },silverline?1.2:6.9+1.4*alt,{base:.06,peak:.37,power:1.55,
     tone:(buzz?1.76:1.33)+.24*alt+(silverline?.25:0),shade:.65,thick:.19,
     hold:.25,tip:true,kids:0})
   }
  }
 }
 function crew(){
  temples()
  for(let i=-13;i<=13;i++){
   const k=i+13,a=i*4.8
   fall([a+5,a-5,a+2,90-(k*11%14)-42*ramp(40,66,abs(a)),8+k%3,4,138-k%4*5,.8,k%3],
    {peak:.5,fringe:.46,tip:true,hold:.31,delay:k%3*.5,kids:1})
  }
  // Short front-facing growth breaks the flat outline of the crop.
  for(let band=0;band<4;band++)for(let j=-9;j<=9;j++){
   const x=j*10,z=58-31*band,sy=(j+10+band*2)%5
   const h=157-(x*x*.0036)-(z*z*.0048)
   const lean=7+8*sin(j*.87+band)
   path([[x*.84,h-13,z-18],[x,h+13,z-7],[x+lean*.36,h+12,z+2],[x+lean,h+17-sy*2,z+17+sy*2]],
    7+sy%3,{tone:.87+.06*sy,hold:.39,tip:j%3===0,peak:.45,thick:.36,kids:(j+band)%2===0?1:0,
     crown:4.2,turn:4+2*(sy%3)+3*sin(j*2.9+band*4.2)})
  }
 }
 function combBack(){
  temples()
  // Short silver flyaways leave the hairline before the longer
  // combed strokes reach the crown. Their roots stay on the temples,
  // never share a spring with the moustache or lift it in the wind.
  for(let i=-6;i<=6;i++){
   const x=12.4*i+3.8*sin(i*2.13),z=75-1.12*i*i,y=93-.67*i*i+6.1*cos(i*1.79)
   const tilt=17+7*sin(i*2.46)
   path([[x,y,z],[x+9,y+15,z+12],[x+tilt,y+31,z+1],[x+tilt+6,y+39,z-14]],
    2.2+.99*cos(3*i),{hold:.39,fringe:.62,base:.025,delay:((i+6)%3)*.5,pull:.10,thick:.36,
     crown:4.1,turn:3.2,tone:1.17+.14*cos(i*2),kids:i%3===0?1:0,tip:true})
  }
  for(let i=-13;i<=13;i++){
   const f=i/13,k=i+13,x=98*f
   const y=98-14*f*f+7*cos(k*2.1)+3.7*sin(k*.68)
   const z=62-54*f*f
   const lift=147-38*f*f
   const sweep=11+6*sin(k*.74)
   stroke(t=>{
    const a=t<.47?t/.47:(t-.47)/.53
    const q=t<.47?
     [cubic(.76*x,.87*x,.95*x+sweep,.9*x+sweep,a),
      cubic(y,124-24*f*f,lift+4,lift,a),
      cubic(z,z+23,z-12,-12+13*f,a)]:
     [cubic(.9*x+sweep,.91*x+sweep,x-12,.83*x-19,a),
      cubic(lift,lift+3,lift-13,17-15*sin(k),a),
      cubic(-12+13*f,-80+22*f*f,-125+17*f*f,-128+32*f*f,a)]
    conform(q,mix(-3,3+2*sin(k*2.4),ramp(0,.26,t))+3.2*ramp(.63,1,t))
    return [q,normal(q[0],q[1]-21,q[2]+14)]
   },12+k%4,{tone:.92+.052*(k%5),shade:.48,hold:.22,base:.09,peak:.39,kids:2,tip:true,fringe:.34,delay:k%3*.5,thick:.3})
  }
 }
 if(bangs[id]){
  const sheet=bangs[id]
  for(let j=0;j<sheet.length;j++){
   const row=sheet[j]
   const delay=(j%3)*.5
   fall([...row,fen?107-3*(j%2):root-(j%4)*4,(j%3-1)*1.6,2.1+3*sin(2*j)],
    {fringe:1-ramp(39,70,abs(row[2]))*.59,hold:fen?.74:.96,
     tip:true,peak:.34+delay*.11,thick:fen?.20:.33,delay,shade:.59})
  }
  if(!fen)for(const s of [-1,1])for(let j=0;j<5;j++){
   const a=9.85*j+4,b=a+4*sin(2*j+s)
   const y=33+(bob?4:0)+7*cos(j*3+s)
   fall([s*(a-4),s*b,s*(a+5),y,4,7,99+j%4*8,s*.6,5],
    {fringe:.31+sin(j*2)*.088,hold:.55,tip:true,peak:.49,kids:1,thick:.27,delay:.83})
  }
 }
 // Draw across the whorl to connect the two banks of side hair.
 // The crown is the part of the cut most visible in the chase view.
 if(!fen&&!silver&&!bob)for(let j=-6;j<=6;j++){
  const x=13*j,dx=7*cos(j*.67)
  const y=top-10
  path([[x*.53+11,y-14,20],[x+26,y+24,-40],[x-12,y-28,-127],[x*.78+dx,y-122,-145]],
   15+2*sin(j),{tone:.98+.12*cos(2*j),hold:.47,kids:1,crown:buzz?4:5.3,turn:buzz?1:4,peak:.41,thick:.28})
 }
 if(fen)ponyBun()
 else if(bob)bobbed()
 else if(clerk)waves()
 else if(buzz)crew()
 else if(silver)combBack()
 else tousle()
 return bank.finish()
}

// Ram air enters on the driver's left (-Z), heading aft and inboard.
// Encode the full-open displacement in quarter millimetres in CAST's
// original channel. Only the cabin and its mirror read this channel.
const travel={tsubame:9,shihu:6,kitsune:16,mikado:8,rusa:2.6,okami:2.4}
function cabinLocks(id,out,weights,lo,hi){
 const {position,paint,motion}=out
 const range=travel[id]*4
 for(let i=lo;i<hi;i++){
  const j=i*3,k=i*4
  if(paint[k+3]!==3||!weights[k])continue
  const x=position[j]*.01,y=position[j+1]*.01,z=position[j+2]*.01
  const bang=weights[k+3]/255
  const near=1-ramp(-105,90,z)
  const pull=range*(weights[k]/255)*(.49+.51*near)*(1-.82*ramp(68,150,y))
  // Sweep over the brow and along the temple. Project the inwards
  // component off the head, including the underlayer of the bob.
  let a=-.81+.51*bang,b=.26+.57*bang,c=.35+.22*near
  const u=x+14,v=y-27
  const into=min(0,(a*u+b*v+c*z)/max(1,u*u+v*v+z*z))*(1-ramp(40,133,-y))
  a-=into*u;b-=into*v;c-=into*z
  motion[j]=round(a*pull)
  motion[j+1]=round(b*pull)
  motion[j+2]=round(c*pull)
 }
}

export function growCut(id,section,get){
 const cfg=layout[id]
 if(!cfg||section.position[2]!==cfg.vertices*3)return
 const p=get(section.position)
 const {cap:[lo,hi],end,keep}=cfg
 // Each span ends at a mesh boundary, not part way through a strand.
 const keepVertex=i=>i<hi||i>=end||keep?.some(([a,b])=>i>=a&&i<b)
 const original=get(section.index)
 const map=new Int32Array(cfg.vertices)
 let count=0
 for(let i=0;i<map.length;i++)map[i]=keepVertex(i)?count++:-1
 const profile=scalpMap(-14,cfg.top,-166,i=>{
  if(i>=5081&&(i<lo||i>=hi))return
  return [-p[i*3+2]*.01,p[i*3+1]*.01,p[i*3]*.01]
 },original)
 const bank=hairstyle(id,profile,0)
 const size=count+bank.point.length/3
 if(size>65535)throw Error('Hair budget exceeded for '+id)
 const idx=new Uint16Array(original.length+bank.index.length)
 let used=0
 for(let k=0;k<original.length;k+=3){
  const a=map[original[k]],b=map[original[k+1]],d=map[original[k+2]]
  if(a<0||b<0||d<0)continue
  idx[used++]=a;idx[used++]=b;idx[used++]=d
 }
 for(const [i,n] of section.contours)if(i+n>used)throw Error('Hair moved a facial contour')
 const offset=used
 for(const x of bank.index)idx[used++]=count+x
 const out={}
 for(const key of ['position','normal','paint','lids','jaw','motion']){
  const data=key==='position'?p:get(section[key]),n=key==='paint'?4:3
  if(data.length!==cfg.vertices*n)throw Error('Invalid face channel '+key)
  const target=new data.constructor(size*n)
  for(let i=0;i<map.length;i++){
   if(map[i]<0)continue
   for(let j=0;j<n;j++)target[map[i]*n+j]=data[i*n+j]
  }
  out[key]=target
 }
 // The original dark scalp catches colour between the locks. The
 // loose lower lining of the bob and the short nape still need to
 // follow the headwind, or there will be a second, rigid silhouette.
 const ink=new Uint8Array(size*4),weights=new Uint8Array(size*4)
 const strand=new Uint8Array(size*4),wind=new Uint8Array(size)
 const bob=id==='kitsune',ming=id==='tsubame',curl=id==='mikado'
 for(let i=lo;i<hi;i++){
  out.motion.fill(0,3*i,3*i+3)
  for(let k=0;k<3;k++)out.paint[4*i+k]=byte(out.paint[4*i+k]*.90)
  if(!bob&&!ming&&!curl)continue
  const x=p[i*3]*.01,y=p[i*3+1]*.01,z=p[i*3+2]*.01
  const skirt=bob?ramp(46,-122,y):ramp(38,-63,y)*ramp(-27,-120,x)
  const temple=ramp(116,8,y)*ramp(71,116,abs(z))
  const fall=max(skirt,temple*(bob?.36:.28))
  if(!fall)continue
  const side=ramp(-113,113,z)
  if(bob){
   out.position[3*i+1]+=round((734+180*cos(x*.14))*skirt*skirt)
   out.position[3*i+2]-=round(z*4.5*skirt)
  }else if(ming){
   out.position[3*i]+=round(920*skirt)
   out.position[3*i+1]+=round(1510*skirt+380*temple)
   out.position[3*i+2]-=round(z*max(7.5*temple,10.8*skirt))
  }
  weights.set([byte(fall*(bob?166:82)),byte(255*side),byte(255*ramp(27,-106,x)),0],4*i)
  strand.set([byte(249*fall),174,byte(76+63*side),0],4*i)
  wind[i]=(round(Math.atan2(-z,x+14)*6/PI)+12)%12
 }
 const [red,green,blue]=cfg.shade
 for(let i=0;i<size-count;i++){
  const j=count+i,u=i*3,v=i*4
  const x=bank.point[u],y=bank.point[u+1],z=bank.point[u+2]
  const m=bank.motion,hold=m[v],fringe=m[v+2]
  const tone=bank.colour[i*2]*(.86+.14*bank.ink[v+3])
  const extent=hold>0&&!(id==='okami'&&z>21&&y<0)?hold:0
  out.position.set([round(100*z),round(100*y),-round(100*x)],3*j)
  out.normal.set([round(127*bank.normal[u+2]),round(127*bank.normal[u+1]),-round(127*bank.normal[u])],3*j)
  out.paint.set([byte(red*tone),byte(green*tone),byte(blue*tone),3],4*j)
  weights.set([byte(255*extent),byte(127.5-x),byte(255*ramp(21,-112,z)),byte(255*fringe)],4*j)
  for(let k=0;k<4;k++)ink[4*j+k]=byte(bank.ink[v+k]*255)
  strand.set([ink[4*j+1],byte(255*m[v+3]),ink[4*j+2],weights[4*j+3]],4*j)
  wind[j]=m[v+1]
 }
 cabinLocks(id,out,weights,lo,hi)
 cabinLocks(id,out,weights,count,size)
 out.hairInk=ink;out.lockWeight=weights;out.strand=strand;out.bundle=wind
 // These small offsets are all the close pass needs. The authoring
 // arrays (positions, guides and raycasts) can now be collected.
 const pen=[]
 for(const g of bank.wisps)pen.push(count+g.first,g.steps,g.sides)
 return {out,index:idx.slice(0,used),data:{base:count,hairStart:offset,cuts:bank.guides.length,wisps:new Uint16Array(pen)}}
}
