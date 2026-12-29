// Fit the neck and cloth around the measured bones of the packed town
// cast. All distances are in metres. The shirt shares shoulder vertices
// with the sleeve. Leave that joint and the full length of the arm alone.
const {abs,min,max,round}=Math
const ramp=(lo,hi,v)=>{
 const t=min(1,max(0,(v-lo)/(hi-lo)))
 return t*t*(3-2*t)
}
const cap=(v,a,b)=>min(b,max(a,v))
const dist=(x,y,z)=>x*x+y*y+z*z

// Sleeve ends, trouser hems and type of shoe. The sign marks the foot
// that is further forward in this particular rest pose. These measures
// are the same across all three distances and every colourway.
const outfits={
 //            sleeve, hem,   shoe, front leg, shirt, pockets
 uncle:      [0,       .385,  0,    -1, .858,0],
 granny:     [.801,    .164,  1,    -1, .799,1],
 fishman:    [1.006,   .287,  2,    -1, .859,0],
 fishwife:   [.955,    .287,  2,    -1, .860,0],
 girl:       [.997,    .500,  1,    -1, .883,1],
 boy:        [.993,    .035,  3,     1, .829,1],
 courier:    [.821,    .036,  3,    -1, .819,1],
 lady:       [.995,    .420,  3,    -1, .898,0],
 tourist:    [.998,    .371,  3,    -1, .809,1],
 clerk:      [1.004,   .030,  1,     1, .873,1],
 child:      [.989,    .385,  3,    -1, .799,0],
 fisher:     [.775,    .287,  2,    -1, .799,1],
 auntie:     [1.000,   .157,  0,    -1, .819,1],
 grandpa:    [1.017,   .027,  0,    -1, .819,1],
 porter:     [0,       .286,  2,     1, .858,0]
}
const seated=[0,0,0,0,0,0]

export function streetOutfit(name){
 const [sleeve,hem,shoe,front,shirt,pockets]=outfits[name]||seated
 return [sleeve,hem,front*(shoe+1),pockets?shirt:-shirt]
}

// Move radially about a line between actual sockets. Ease out well
// before the palm so phone, straps and fingers stay in register.
function padArm(p,k,scale,x,y,z,bone,J,shirt,amount){
 const i=bone===3?0:3,E=J[i+1]
 let best=.093*.093,dx=0,dy=0,dz=0,along=0
 for(let j=i;j<i+2;j++){
  const A=J[j],B=J[j+1],ax=B[0]-A[0],ay=B[1]-A[1],az=B[2]-A[2]
  const u=x-A[0],v=y-A[1],w=z-A[2]
  const t=cap((u*ax+v*ay+w*az)/max(.0001,dist(ax,ay,az)),0,1)
  const X=u-ax*t,Y=v-ay*t,Z=w-az*t,d=dist(X,Y,Z)
  if(d<best){best=d;dx=X;dy=Y;dz=Z;along=t+j-i}
 }
 const r=Math.sqrt(best)
 if(!along||r<.002)return
 const start=ramp(.10,.62,along),end=1-ramp(1.45,1.82,along)
 const gain=amount*start*end*(1-ramp(.068,.093,r))
 const swell=(shirt?.129:.158)*gain
 const elbow=1-ramp(.013,.065,abs(y-E[1]))
 const spread=1+.14*elbow
 p[k]+=round(swell*dx*spread/scale)
 p[k+1]+=round(swell*dy/scale)
 p[k+2]+=round(swell*dz*(1+.22*elbow)/scale)
}

export function tailor(actor,mesh,source,bones,show){
 if(!bones)return source
 const {sc,g}=mesh
 const p=mesh.p===source?source.slice():source
 const name=actor.n,seat=name.startsWith('sit')
 const [,hem,shoe,front]=outfits[name]||seated
 const shoulder=actor.ja[0]
 const collared=/^(?:girl|boy|fishwife|granny|fisher|clerk|grandpa|tourist|sitgirl|sitman|sitclerk|sitgranny)$/.test(name)
 const full=/^(?:granny|auntie|fishman|fishwife|porter|uncle|situncle)$/.test(name)
 const slight=/^(?:girl|lady|child|sitgirl|sitlady)$/.test(name)
 const lift=slight?.83:full?1.18:1
 for(let k=0;k<p.length;k+=4){
  const b=g[k],m=p[k+3]
  if(b===5||b>6)continue
  const x=p[k]*sc,y=p[k+1]*sc,z=p[k+2]*sc
  const t=y-shoulder,r=abs(x)
  if(b===0&&m===0&&t>.035&&r<.107){
   // A soft taper below the ears. The base of the neck fans into
   // the collar and the head sits slightly forward of the shoulder.
   const base=actor.head[1]-.219
   const upper=ramp(base,base+.151,y)
   const lower=ramp(base-.024,base+.022,y)*(1-ramp(base+.024,base+.086,y))
   const jaw=ramp(-.014,.030,z)
   const centre=actor.head[0]*(.6+.4*upper)
   p[k]+=round((x-centre)*(.086*lower-.084*upper)/sc)
   p[k+2]+=round((upper*(.013-.008*jaw)+lower*z*.085)/sc)
  }else if(b===0&&(m===3||m===11)&&t>.03&&t<.185){
   // Roll a shirt collar inward over the seam at the base of the
   // neck. The old back points projected like stiff little wings.
   const n=ramp(.037,.077,t)*(1-ramp(.105,.17,r))
   const rear=ramp(.033,.106,-z)
   const fall=n*rear*(collared?1:.45)
   p[k+1]-=round(.024*fall/sc)
   p[k+2]+=round((.018*fall+.006*rear*n*ramp(.082,.139,t))/sc)
   p[k]-=round(x*n*(.039+.061*rear)/sc)
  }else if((b===3||b===4)&&!show&&(m===0||m===3||m===11||m===6)){
   padArm(p,k,sc,x,y,z,b,bones.J,m===3||m===6,lift)
  }else if(!seat&&front&&(b===1||b===2)){
   // Leave the inner seam and the width at the shoe contact alone.
   // A slight flare catches the ink at the knee and the gathered hem.
   const leg=b===1?-1:1,forward=front===leg
   const taper=ramp(.028,.088,r)*(1-ramp(.58,.77,y))
   const axis=.089+(forward?.038:.003)*(1-ramp(.08,.67,y))
   const centre=(forward?.047:-.016)+.020*ramp(.20,.50,y)
   if((m===4||m===11)&&y>hem-.035&&hem<.4&&taper){
    const crease=1-ramp(.0,.048,abs(y-.448-.095*x))
    const cuff=1-ramp(.013,.10,abs(y-max(.112,hem+.038)+.12*z))
    const fill=(.064-.042*crease+.102*cuff)*taper
    p[k]+=round(leg*(r-axis)*fill/sc)
    p[k+2]+=round((z-centre)*fill*.83/sc)
   }else if((m===0||m===11)&&y<hem&&hem>.13){
    // Calf has a full head near the knee and a narrow ankle.
    const muscle=ramp(.08,.245,y)*(1-ramp(.29,.402,y))
    const amount=taper*(.074+.07*muscle)*ramp(.085,.148,y)
    p[k]+=round(leg*(r-axis)*amount/sc)
    p[k+2]+=round(((z-centre)*amount-.0044*muscle)/sc)
   }else if(m===5&&shoe===2){
    const rolled=ramp(.279,.315,y)*taper
    p[k]+=round(leg*(r-axis)*.073*rolled/sc)
    p[k+2]+=round((z-centre)*.081*rolled/sc)
   }
  }
 }
 return p
}
