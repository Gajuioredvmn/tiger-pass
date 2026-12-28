// Acting notes shared by the portrait, the walk-up and the two seats.
// Half-closed eyes, raised brows and the corners of the mouth are
// independent deformations in these six rigs. Gaze leads every turn.
const profiles={
 //                    beat rush  sway pitch cant  look   lid   brow  lip   effort reply
 tsubame:['阿明', .94,1.17,.84,-.035, .022,-.31, .14, -.11, -.12, 1.04, .92],
 shihu:  ['阿芬',1.06, .95,1.16,.044, .015, .23, .11,  .05,    0, 1.16,1.29],
 kitsune:['小雪',1.13, .82, .71,.005,-.038,-.28, .16, -.16, -.16,  .59, .56],
 mikado: ['阿律', .98,1.07,1.04,.018, .051, .33, .07,  .08,  .27,  .88,1.14],
 rusa:   ['阿樹',1.15, .90, .87,.001,-.012, .29, .06, -.17, -.07,  .72, .82],
 okami:  ['老陳',1.26, .79, .83,-.046,-.021,.26, .21,  .04, -.04,  .93, .79]
}
export const roles=Object.fromEntries(Object.entries(profiles).map(([id,p],i)=>{
 const [name,beat,rush,sway,pitch,cant,look,lid,brow,lip,effort,reply]=p
 return [id,{i,id,name,beat,rush,sway,pitch,cant,look,lid,brow,lip,effort,reply}]
}))
export const limit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export function rise(a,b,x){
 const y=limit((x-a)/(b-a))
 return y*y*(3-2*y)
}
export const mix=(a,b,t)=>a+(b-a)*t
const drift=(age,p)=>Math.sin(age*2.017/p.beat+p.i*.73)
export function eyelid(age,r){
 // Spacing follows the driver, not the animation loop.
 const t=age/r.beat+.53*r.i
 const blink=(a,l,w)=>rise(a,a+.066,l)*(1-rise(a+.095,a+w,l))
 const u=t%12.41
 return Math.max(blink(.75,u,.204),blink(4.16,u,.25),blink(8.65,u,.192),
   r.id==='tsubame'||r.id==='mikado'?blink(8.973,u,.176):0)
}
export function onFoot(id,age,k,run,automatic,gap){
 const r=roles[id],b=drift(age,r)
 const find=automatic?1-rise(.68,2.75,gap):0
 const breath=.5-.5*Math.cos((4.55+.23*r.rush)*age)
 return {blink:Math.max(eyelid(age,r),r.lid*(1-.75*k)),
  brow:r.brow-.12*run+.15*find,gaze:mix(.21*b+r.look*(1-.6*k),.37,find),
  down:.21*k+.32*find,attention:.14*k+.11*run+.24*find,
  smile:r.lip-.17*run, jaw:(.045+.219*breath)*run*r.effort}
}
export function gettingIn(id,age,t,run){
 const r=roles[id],z=(a,b,c,d)=>rise(a,b,t)*(1-rise(c,d,t))
 const latch=z(-.4,.04,.44,.81),panel=z(.69,.94,1.41,1.77)
 const seat=z(1.29,1.74,2.68,3.11),drop=z(2.37,2.83,2.96,3.45)
 const legs=z(2.57,2.8,3.23,3.53),pull=z(3.244,3.474,3.86,4.13)
 const settle=rise(4.039,4.72,t),shut=z(4.04,4.146,4.189,4.28)
 const effort=(.63*seat+.36*drop+.21*pull)*r.effort
 const gasp=+!!run*(1-rise(0,1.33,t))*(.49-.44*Math.cos(4.55*age))
 const blink=Math.max(eyelid(age,r),z(2.84,2.923,2.969,3.09),shut)
 const ready=[-.04,.30,.035,.185,.017,.09][r.i]
 return {blink:Math.max(blink,r.lid+.094*effort-.101*latch),
   gaze:limit(.35*latch+.56*panel-.51*seat+.38*legs+.61*pull-.60*settle+.082*drift(age,r),-1,1),
   down:limit(.54*latch+.19*panel+.43*seat+.41*legs+.21*pull),brow:r.brow+.13*latch+.13*panel-.32*effort+.176*settle,
   attention:limit(.33*latch+.17*seat+.22*pull+.33*settle)*(1-blink),smile:r.lip-.28*effort+ready*settle,
   jaw:limit(.248*gasp+.084*seat+.135*drop+.096*settle*z(4.17,4.36,4.52,4.873))*r.effort}
}

// A check over the near shoulder before opening, then a glance down
// to find the kerb. Effort peaks at lift-off from the cushion.
export function gettingOut(id,age,t){
 const r=roles[id],p=(a,b,c,d)=>rise(a,b,t)*(1-rise(c,d,t))
 const check=p(.007,.397,.671,1.12),step=p(.78,1.393,2.138,2.725)
 const stand=p(2.046,2.526,2.93,3.5)*r.effort
 const shut=p(3.23,3.93,4.705,5.236)
 const free=rise(4.75,5.46,t)
 return {blink:Math.max(eyelid(age,r),r.lid,p(4.771,4.845,4.877,4.993)),
  gaze:mix(limit(.16*drift(age,r)-.68*check+.49*shut-.11*stand,-1,1),.21*drift(age,r)+r.look,free),
  down:.62*step+.32*stand+.25*shut,brow:r.brow+.23*check-.26*stand,
  attention:.32*check+.19*step+.18*shut,smile:r.lip-.14*stand,
  jaw:.106*stand+.035*step}
}
