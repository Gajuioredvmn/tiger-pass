// On a city pavement a longer sightline reduces the apparent size
// difference between people one step apart. Narrow the field of view
// by the same ratio so the player keeps the original framing.
const {abs,min,max,sin,cos,exp,PI}=Math
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)

export function followFov(normal,d,run){
 const fov=56+4*run
 if(d<=normal)return fov
 return Math.atan(Math.tan(fov*PI/360)*normal/d)*360/PI
}

export function walkLens(w,H,c,s,k,far,dt){
 const base=3.05+.35*w.run,L=w.land,T=w.o.traffic?.()
 const field=L.lens
 const street=field?ease((far-2.6)/2.7)*ease((w.follow-.55)/.45)*
  (1-ease((abs(w.cp+.11)-.21)/.26)):0
 const want=base+1.84*street*(1-ease((w.run-.28)/.72))
 const dy=sin(w.cp),len=max(want,w.cd)
 const count=Math.ceil(len/.16),step=len/count
 // Pivot close to the centre of the body in narrow passages: a ray
 // starting at the usual 34 cm shoulder offset may itself start in a
 // pillar. Returning to the car restores the original door camera.
 const mix=ease(street/.36),offset=.34*mix
 const x0=H.x+s*offset,z0=H.z-c*offset,side=offset/len
 function room(yaw,margin){
  const dx=-c*k-s*(yaw+side),dz=-s*k+c*(yaw+side)
  for(let i=3;i<=count;i++){
   const d=i*step
   if(field.sd(x0+dx*d,z0+dz*d)<min(margin,.145+.063*max(0,d-.55)))
    return max(.62,d-step)
  }
  return len
 }
 let yaw=0,cap=len
 if(street){
  // Check the entire arm, not just its tip. Leave a little extra
  // room to glide around a post before the camera reaches it.
  const last=w.boom||0
  let best=room(0,.255)-abs(last)*2.7
  for(let i=1;i<=18&&best<len-.135;i++){
   const v=(i%2?1:-1)*Math.ceil(i/2)*.04*mix
   const cost=abs(v)*3.15+abs(v-last)*2.7
   if(best>=len-cost)continue
   const score=room(v,.255)-cost
   if(score>best){yaw=v;best=score}
  }
  if(yaw||last||best<len){
   const pace=.93*dt
   const slide=last+max(-pace,min(pace,(yaw-last)*(1-exp(-dt*(yaw?9:4.8)))))
   const enough=min(want,w.cd)-.035
   if(room(slide,.169)>=enough)yaw=slide
   else if(room(last,.169)>=enough)yaw=last
   else{
    // If the previous line has closed, take only as much of the
    // turn as is needed to clear the corner, not the entire orbit.
    const limit=min(enough,room(yaw,.181)-.05)
    let lo=slide,hi=yaw
    for(let i=0;i<5;i++){
     const mid=(lo+hi)*.5
     if(room(mid,.17)<limit)lo=mid
     else hi=mid
    }
    yaw=hi
   }
   if(abs(yaw)<.0001)yaw=0
   cap=room(yaw,.169)
  }
 }
 w.boom=yaw
 const dx=-c*k-s*(side+yaw),dz=-s*k+c*(side+yaw),terrace=w.eve&&w.onTerrace
 function blocked(d){
  const x=x0+dx*d,z=z0+dz*d
  if(!terrace&&(L.blind?L.blind(x,z):L.sd(x,z)<.15))return true
  if(T)for(const b of T.L){
   const X=x-b.x,Z=z-b.z
   if(X*X+Z*Z>49)continue
   const C=cos(b.psi),S=sin(b.psi)
   if(abs(X*C+Z*S)<b.sp.L*.5+.25&&abs(-X*S+Z*C)<b.sp.W*.5+.25&&
    H.y-dy*d-b.y<(b.K?.H??1.5)+.25)return true
  }
  return false
 }
 let d=min(want,cap)
 for(let i=1,n=street?count:14;i<=n;i++){
  const a=d*i/n
  if((!street||a>=.62)&&blocked(a)){d=max(.62,a-.16);break}
 }
 if(street&&d===.62){
  while(d>.08&&blocked(d))d-=.035
 }
 w.cd+=(d-w.cd)*min(1,dt*(d<w.cd?15:2.6))
 if(w.cd>d&&(w.cd>cap||blocked(w.cd))){
  if(w.cd-d>.21)w.snaps=(w.snaps||0)+1
  w.cd=d
 }
 // Facing away from a wall can leave less than 62 cm behind the
 // player. Move up to the near shoulder instead of filming the wall.
 if(street&&blocked(w.cd)){
  while(w.cd>.08&&blocked(w.cd))w.cd-=.035
 }
 const shift=(side+yaw)*w.cd-offset
 H.x-=s*shift;H.z+=c*shift
 return w.cd
}
