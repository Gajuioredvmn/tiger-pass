// A small sidestep is a transfer of support, with one shoe planted,
// even if two people have to yield in opposite directions in succession.
const {cos,sin,hypot,abs,max,min,round}=Math
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const shoe=(p,s,c)=>({x:p.shownX+s*c,z:p.shownZ-s*sin(p.facing),height:0,grade:0,side:s})

// Each spare float in the RGBA32F path holds one foot, including the
// slope of the pavement. Quantise in *model* space for smaller children
// as well as grown-ups. All three bytes are exact on highp phones.
function ankle(p,f,c,s,land,ground,dt){
 const dx=f.x-p.x,dz=f.z-p.z,scale=p.scale
 const unit=v=>min(255,max(0,128+round(500*v/scale)))
 const dy=ground==null?0:(land.y(f.x,f.z)-ground)/scale
 const grade=abs(dy)<.12?min(.072,max(-.072,dy)):0
 f.grade+=min(1,dt*18)*(grade-f.grade)
 return -(unit(c*dx-s*dz-f.side)+256*unit(s*dx+c*dz)+65536*(96+round(1000*(f.height+f.grade))))
}
export function sidestep(p,dt,land){
 const c=cos(p.facing),s=sin(p.facing),scale=p.scale
 const dx=p.x-p.shownX,dz=p.z-p.shownZ
 if(!p.feet){
  if(abs(dx)+abs(dz)<.0001)return false
  p.feet=[shoe(p,-.094*scale,c),shoe(p,.094*scale,c)]
 }
 let gap=0,free=0
 const speed=hypot(dx,dz)/max(.001,dt)/scale
 for(let i=0;i<2;i++){
  const f=p.feet[i]
  f.aimX=p.x+c*f.side;f.aimZ=p.z-s*f.side
  const dist=hypot(f.aimX-f.x,f.aimZ-f.z)
  // Lead with the foot on the open side. Bring the trailing foot in
  // before another step so that the ankles never exchange places.
  const score=(dist+.55*(dx*c-dz*s)*(i?1:-1))/scale
  if(score>gap){gap=score;free=i}
 }
 if(p.swing==null&&gap>.036){
  p.swing=free
  const f=p.feet[free]
  f.x0=f.x;f.z0=f.z;f.u=0
  f.span=(.254+.024*p.timing-.084*ease((speed-.24)/.7))*Math.sqrt(scale)
  f.lift=.016+.036*ease(gap/.17)
 }
 const settle=p.swing==null&&speed<.08?min(1,dt*11):0
 for(let i=0;i<2;i++){
  const f=p.feet[i]
  if(p.swing===i){
   const u=f.u=min(1,f.u+dt/f.span),lift=16*u*u*(1-u)*(1-u)
   const lead=min(2.95,(1-u)*f.span/max(.001,dt))*.77
   f.x=f.x0+ease(u)*(f.aimX-f.x0+dx*lead)
   f.z=f.z0+ease(u)*(f.aimZ-f.z0+dz*lead)
   f.height=lift*f.lift
   if(u===1)p.swing=null
  }
  // Limit inward movement independently. Keep sending *both* offsets
  // through double support, including the frame the leading foot lands.
  const x=(f.x-f.aimX)*(1-settle)/scale,z=(f.z-f.aimZ)*(1-settle)/scale
  const forward=s*x+c*z,side=c*x-s*z
  const out=max(-.049,min(.18,i?side:-side))*(i?1:-1)
  const reach=max(-.171,min(.171,forward))
  f.x=f.aimX+scale*(out*c+reach*s);f.z=f.aimZ+scale*(-out*s+reach*c)
 }
 if(settle&&gap<.0025){
  p.feet=null
  return false
 }
 const ground=land?.y?land.y(p.x,p.z):null
 p.ankleL=ankle(p,p.feet[0],c,s,land,ground,dt)
 p.ankleR=ankle(p,p.feet[1],c,s,land,ground,dt)
 return true
}
// A brief acknowledgement when a passer-by actually meets our gaze.
// Cooldown and delay vary between people so a crowd never nods in unison.
export function respond(p,d,fore,interest,dt){
 const id=typeof p.key==='number'?p.key:(p.key.seed||0)
 if(p.reply==null){
  p.reply=p.cooldown=0
  p.timing=(Math.abs(id*37+11)%29)/29
 }
 p.cooldown=max(0,p.cooldown-dt)
 if(!p.cooldown&&interest>.48&&fore>-.12&&d<1.55-p.timing*.31&&p.timing>.29){
  p.reply=1.04+p.timing*.21
  p.cooldown=5.3+p.timing*4
 }
 p.reply=max(0,p.reply-dt)
 p.nod=ease((.84-p.reply)/.24)*ease((p.reply-.23)/.37)*(.61+.39*p.timing)
}

// A signed eye turn plus a six-bit nod in the reserved 0..0.1 interval.
export function contact(p){
 return (2.5+round(56*p.nod)+.48*p.look)/640
}
