// In metres, a six-head driver has 24–31 cm of hair/ear width,
// a 30–33 cm chin-to-crown and a 34–45 cm clothed trunk. Keep the
// town cast on that sheet. Never resize someone as the camera moves.
//               head width / height / depth / drop   shirt  depth  leg
const cuts={
 uncle:         [1.053,1.042,1.07,.013, .053,.057,.18],
 granny:        [1.024,1.045,1.04,.016, .092,.069,.14],
 fishman:       [1.148,1.064,1.13,.023, .133,.129,.21],
 fishwife:      [1.156,1.065,1.11,.021, .135,.104,.19],
 girl:          [1.121,1.038,1.09,.011, .102,.092,.083],
 boy:           [1.092,1.041,1.08,.017, .128,.108,.223],
 courier:       [1.090,1.028,1.06,.013, .104,.097,.212],
 lady:          [1.094,1.045,1.10,.014, .115,.084,.091],
 tourist:       [1.065,1.043,1.07,.015, .087,.082,.181],
 clerk:         [1.061,1.040,1.06,.016, .106,.082,.207],
 child:         [1.096,1.082,1.10,.021, .137,.103,.143],
 fisher:        [1.068,1.044,1.08,.014, .101,.117,.196],
 auntie:        [1.022,1.028,1.02,.014, .120,.097,.158],
 grandpa:       [1.124,1.071,1.14,.023, .124,.124,.24],
 porter:        [1.148,1.060,1.13,.019, .098,.153,.202],
 sitman:        [1.076,1.030,1.08,.015, .062,.065,0],
 sitlady:       [1.087,1.039,1.10,.014, .068,.062,0],
 situncle:      [1.048,1.050,1.07,.015, .057,.044,0],
 sitgranny:     [1.022,1.029,1.02,.014, .068,.071,0],
 sitgirl:       [1.101,1.037,1.08,.012, .061,.064,0],
 sitclerk:      [1.067,1.039,1.07,.016, .064,.067,0]
}
const helmet=[1.057,1.032,1.046,.010,0,0,0],none=[1,1,1,0,0,0,0]
export const townCut=name=>cuts[name]||(/^ride/.test(name)?helmet:none)
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

// Widen the cloth around its own centre line, not the space between
// two shoes. No change to heel height, stride, seat or handlebar.
// The same cut is used for all three distances and for ink seams.
// Fit the packed rest pose before measuring the new sleeve sockets.
const cache=new WeakMap()
export function fitTown(pk){
 if(cache.has(pk))return cache.get(pk)
 const replacement=new Map()
 for(const a of pk.h.a){
  const [,,,,width,depth,trouser]=townCut(a.n)
  if(!width)continue
  const seat=a.n.startsWith('sit')
  const shoulder=a.ja[0]
  for(const m of a.l){
   const p=pk.get(m.p).slice(),g=pk.get(m.g),k=m.sc
   for(let i=0;i<p.length;i+=4){
    const bone=g[i]
    if(bone===5)continue
    const x=p[i]*k,y=p[i+1]*k,z=p[i+2]*k,lateral=Math.abs(x)
    const t=y-shoulder
    if(seat&&t<-.36)continue
    let u=x,v=z
    if(!seat&&y<.84&&(bone===1||bone===2)){
     // Pressed centre crease. The inseam stays clear as the foot
     // passes the other knee. Do not push a boot through an apron.
     const shoe=1-smooth(.082,.185,y)
     const w=trouser+shoe*(.128-trouser)
     const axis=.094+.021*shoe
     const taper=1-smooth(.655,.84,y)
     const crease=smooth(.001,.069,lateral)
     const dx=(lateral-axis)*w*crease
     u+=Math.sign(x)*(dx*taper+width*lateral*(1-taper))
     v+=((z-.019)*w*(1-shoe)*.81)*taper+z*depth*(1-taper)
    }else{
     // Below the shoulder, ease out to a straight seam. At the top
     // of the collar fit the neck inside the jaw, including in profile.
     const fit=seat?smooth(-.36,-.14,t):1
     const roll=1-.37*smooth(.065,.175,t)
     const upper=fit*roll
     const sleeve=bone===3||bone===4
     const hand=sleeve?smooth(.09,.245,shoulder-y)*smooth(.21,.32,Math.abs(z)):0
     // Keep held objects rigid. Along the outside of the sleeve
     // there is a small ease allowance, not a longer arm.
     const wx=Math.min(.208,lateral)*width
     u+=Math.sign(x)*wx*upper*(1-hand)
     v+=Math.sign(z)*Math.min(Math.abs(z),.139)*depth*upper*(1-hand)
    }
    p[i]=Math.round(u/k);p[i+2]=Math.round(v/k)
   }
   replacement.set(m.p,p)
  }
 }
 const fitted={h:pk.h,get:key=>replacement.get(key)||pk.get(key)}
 cache.set(pk,fitted)
 cache.set(fitted,fitted)
 return fitted
}
