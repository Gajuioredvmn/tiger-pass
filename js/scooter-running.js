// Lower chassis shared by the step-through family. Select small or large
// wheels and size the front disc before laying out the forks and fender.
import {turn,slide,fade,paint,shade,seam,trim,boot,black,rim,brushed,chrome,gold,tyre,disk,amber} from './scooter-frame.js'

export function running(f,b){
 const {skin,cap,quad,tube,lathe,bead,loft,near,far}=f
 const {front,rear,fr,rr,small,sport,classic,tour,box,commute}=b
 const N=near?24:far?8:10
 function wheel(z,r,w,lead){
  const hub=small?.127:.1524
  const ring=(x,R)=>Array.from({length:N},(_,j)=>{
   const t=turn*j/N
   return [x,r+R*Math.cos(t),z+R*Math.sin(t)]
  })
  if(!near){
   skin((far?[[-1,.992],[1,.992]]:[[-1,.90],[0,1],[1,.90]]).map(([x,y])=>ring(x*w,y*r)),boot,true)
   for(const s of [-1,1]){
    const face=ring(w*s,r*(far?.992:.90))
    cap(s<0?face.reverse():face,[60,62,66,0,.50,35],v=>[.5+.5*(v[1]-r)/r,.5+.5*(v[2]-z)/r])
   }
   return
  }
  const tread=[[-.84,hub],[-.994,hub+.03],[-.77,r-.014],[-.33,r],[.33,r],[.77,r-.014],[.994,hub+.03],[.84,hub]]
  // Duplicate the tread seam once for continuous grooves around the tyre.
  const band=tread.map(([x,r])=>{const p=ring(w*x,r);return [...p,p[0]]})
  skin(band,tyre,false,(_,j,k)=>[j/N,k/(band.length-1)])
  const edge=tour?fade(rim,1.34):classic?fade(brushed,1.28):sport?fade(rim,.67):rim
  skin([ring(-w*.9,hub+.006),ring(-w*.9,hub-.01),ring(w*.9,hub-.01),ring(w*.9,hub+.006)],edge,true)
  const spokes=classic?6:sport?5:tour?9:box?5:6
  const arm=classic?.024:sport?.013:tour?.009:box?.017:.012
  const finish=classic?fade(brushed,1.24):tour?rim:box?trim:sport?fade(rim,.84):rim
  // Folded spokes, with the split out at the rim on the sport wheel.
  for(let k=0;k<spokes;k++){
   const t=turn*k/spokes+.25
   const strip=(a,l,x,width)=>[-1,1].map(s=>[x,r+l*Math.cos(a)-s*width*Math.sin(a),z+l*Math.sin(a)+s*width*Math.cos(a)])
   const lower=strip(t,.027,.014,arm*1.27)
   const shoulder=strip(t+(classic?.02:.09),.071,classic?.027:.017,arm)
   const outer=strip(t+(classic?.02:.25),hub-.005,.027,arm*(classic?.87:.63))
   skin([lower,shoulder,outer],finish)
   skin([lower,shoulder,outer].map(row=>row.map(v=>[-v[0],v[1],v[2]])),finish)
   if(!classic)for(let a=0;a<=1;a++){
    const row=[lower[a],shoulder[a],outer[a]]
    skin([row,row.map(v=>[-v[0],v[1],v[2]])],trim)
   }
   if(sport){
    const fork=strip(t-.16,hub-.005,.027,.008)
    skin([shoulder,fork],brushed)
    skin([shoulder,fork].map(row=>row.map(v=>[-v[0],v[1],v[2]])),rim)
   }
  }
  tube([-.079,r,z],[.079,r,z],.043,trim,8,.043,3)
  if(lead||sport){
   const d=lead?b.disc:.110
   const uv=v=>[.5+.5*(v[1]-r)/d,.5+.5*(v[2]-z)/d]
   // The track is an open annulus. Narrow offset carriers sit
   // inboard of it; never cap the space between the hub and the ring.
   const delta=lead?.052:-.066
   const outside=ring(delta,d),inside=ring(delta,d*.731)
   skin([outside,inside],disk,true,uv)
   const carriers=sport||tour?6:4
   for(let k=0;k<carriers;k++){
    const t=turn*k/carriers+.17
    const tab=(a,radius,w,x)=>[-w,w].map(e=>[x,r+radius*Math.cos(a+e),z+radius*Math.sin(a+e)])
    skin([tab(t,.041,.21,delta*.84),tab(t+.15,d*.607,.132,delta*.92),tab(t+.21,d*.775,.174,delta*.99)],sport?gold:brushed)
   }
   // Return a cast bridge around the disc edge. Its two pads face the
   // braking track and its crown clears the entire swept annulus. The
   // inboard jaw also stays outside the radius of the rotating spokes.
   const pad=lead&&sport?[169,45,29,0,.33,38]:lead&&tour?gold:rim
   const towards=lead?1:-1
   const seat=lead?-.92:-.53
   const part=(i,off,radial)=>{
    const a=seat+i
    return [delta+off*towards,r+radial*Math.cos(a),z+radial*Math.sin(a)]
   }
   const channel=[[-.017,-.016],[-.004,-.016],[-.004,.007],[.004,.007],
    [.004,-.017],[.027,-.017],[.027,.014],[-.017,.014]]
   const line=t=>channel.map(([off,dr])=>part(t,off,d+dr))
   const band=[line(-.346),line(0),line(.346)]
   skin(band,pad,true)
   // The cross-section is concave. Close each end with the two jaws
   // and their connecting web, leaving the rotor slot open.
   for(const edge of [band[0],band[2]]){
    for(const [a,b,c,e] of [[0,1,2,7],[2,3,6,7],[3,4,5,6]])
     quad(edge[a],edge[b],edge[c],edge[e],pad)
   }
   if(!lead)return
   bead([part(.27,.021,d+.011),[.088,r+.147,z-.083],[.096,r+.23,z-.101],[.073,box?.527:.57,z-.16]],.005,seam,4)
  }
 }
 if(!b.traffic){
  const section=box?.05:classic?.045:commute?.04445:.06
  wheel(rear,rr,section,false)
  f.fork=f.vertices()
  wheel(front,fr,small?section:.055,true)
 }
 if(far)return
 // The steering head sits BEHIND the front axle. A cast lower slider
 // overlaps the stanchion above the boot. The foot well clears the tyre.
 for(const s of [-1,1]){
  const x=.083*s,base=[x,fr-.025,front+.006],top=[x,b.traffic?.677:box?.541:.594,front-(b.traffic?.156:box?.15:.139)]
  const joint=slide(base,top,.47)
  lathe(base,joint,near?[[0,.016],[.15,.025],[.91,.023],[1,.026]]:[[0,.019],[1,.024]],classic||tour?rim:boot,near?7:4,1)
  tube(joint,top,.016,brushed)
  if(near){
   tube(slide(base,top,.44),slide(base,top,.52),.025,seam,7,.021)
   tube([s*.08,fr,front],[s*.112,fr,front],.015,brushed,6,.011,2)
   if(classic||box||tour||commute){
    const y=fr+.115,z=front-.042
    tube([x,y,z],[s*.107,y,z],.023,black,8,.024,2)
    tube([s*.107,y,z],[s*.111,y,z],.019,amber,8,.019,2)
   }
  }
 }
 // The commuter uses a fixed lower apron; the other bikes have a
 // fork-mounted wheel cover rolled over the crown of the tyre.
 const edge=commute?.087:sport?.089:.094
 const guard=(near?[-1,-.72,0,.72,1]:[-1,0,1]).map(x=>{
  const bulge=b.traffic?(sport?.060:.081):commute?.064:sport?.067:classic?.095:tour?.085:.091
  const r=fr+bulge-(b.traffic?.039:commute?.039:sport?.036:.048)*x*x
  const count=near?11:5
  return Array.from({length:count},(_,j)=>{
   const extent=b.traffic?1.94:commute?1.996:sport?1.979:box?2.032:classic?2.063:2.035
   const t=-1.21+extent*(j/(count-1))-.05*x*x
   return [x*edge,fr+r*Math.cos(t)+(sport?.018:.011)*Math.sin(2*t),front+r*Math.sin(t)-.014*Math.max(t,0)]
  })
 })
 skin(guard,commute?trim:paint)
 // Turned-down sides of the stamped mudguard wrap the tyre and
 // terminate at the fork slider. A cutout on each side shows the bolt.
 const skirt=(line,k)=>{
  const u=k/(line.length-1)
  const lip=classic||tour||box?.087:sport?.044:.053
  const [x,y,z]=line[k]
  return [x*.893,y-.011-lip*Math.sin(Math.PI*(u**1.4)),z-.016+.02*u]
 }
 if(!b.traffic&&!near)for(const line of [guard[0],guard.at(-1)]){
  skin([line,line.map((p,k)=>skirt(line,k))],commute?trim:shade)
 }
 if(near)for(const side of [-1,1]){
  // The fork brace carries each rolled edge, with a ridge over the bolt.
  const p=(x,y,z)=>[side*x,fr+y,front+z]
  const mount=[p(.079,.119,-.036),p(.083,.167,-.033),p(edge,.221,-.049)]
  skin([mount,[p(.086,.131,-.068),p(.094,.181,-.096),p(edge,.22,-.113)]],commute?boot:shade)
  if(sport||classic||tour){
   const flank=guard[side<0?0:guard.length-1].slice(4)
   skin([flank,flank.map(([x,y,z])=>[x*.985,y+.008,z])],sport?rim:chrome)
  }
 }
 if(near){
  const start=guard.map(a=>a.at(-1))
  skin([start,start.map(([x,y,z])=>[x,y-.009,z-.003])],commute?black:shade)
  for(const line of [guard[0],guard.at(-1)]){
   const rim=b.traffic?line.map(([x,y,z],j)=>[x*.84,y-(j<4?.046:.023),z-.006]):line.map((v,j)=>skirt(line,j))
   skin([line,rim],commute?boot:shade)
   if(!b.traffic)skin([rim,rim.map(([x,y,z])=>[x*.84,y-.001,z-.001])],commute?trim:boot)
  }
 }
 if(b.traffic){
  // The disc is centred 50 mm to the rider's right, with an
  // 81–113 mm friction track. The caliper straddles the edge rather
  // than running a solid tube through it. A carrier bridges both pads.
  const pad=sport?[169,45,29,0,.33,38]:gold
  const jaw=(x,h)=>[x,fr+.065+h,front-.084+h*.79]
  tube(jaw(.067,-.031),jaw(.067,.031),.013,pad,near?7:4,.014,3)
  if(near){
   tube(jaw(.039,-.026),jaw(.039,.027),.008,trim,6,.008,3)
   tube([.037,fr+.075,front-.096],[.067,fr+.075,front-.096],.008,pad,6,.008,3)
   tube([.067,fr+.067,front-.078],[.084,fr+.104,front-.031],.014,rim,5,.009)
   bead([[.067,fr+.088,front-.063],[.092,.368,front-.079],[.096,.468,front-.101],[.078,.609,front-.119]],.005,seam,4)
  }
  f.forkEnd()
 }else f.forkEnd=f.vertices()
 // Parked bikes face +Z, so the rider's right is -X. The road
 // pack swaps X and Z. Use rider-right as positive in the powertrain
 // only. The instrument scales and number plate keep their original UVs.
 if(b.traffic)drive(f,b)
 else f.reflected(()=>drive(f,b))
}
function drive(f,b){
 const {skin,quad,tube,lathe,bead,loft,near}=f
 const {rear,rr,sport,classic,tour,box,commute}=b
 // Tyre hugger, suspension and crankcase. The belt housing on the left
 // is a wide, oblong casting. The separate muffler is on the right.
 // Radius plus chord tolerance: the wide rear tyre must still have
 // room INSIDE the return between ribs, not only at a sampled point.
 loft([-.18,-.041,.125].map(delta=>{
  const y=rr+Math.sqrt((rr+.033)**2-delta**2)
  return [rear+delta,y,y+.021,.073]
 }),black,.58,near?6:4,0)
 // Left-hand transmission, with an airbox above the swing arm.
 const a=[-.117,rr+.012,rear-.083],d=[-.119,rr+.053,rear+.392]
 const belt=[
  [a[2]-.012,a[1]-.027,a[1]+.024,.018,-.123],
  [a[2]+.027,a[1]-.087,a[1]+.080,.051,-.122],
  [rear+.145,rr-.062,rr+.061,.041,-.113],
  [rear+.291,rr-.078,rr+.106,.059,-.114],
  [rear+.373,rr-.053,rr+.106,.054,-.108],
  [d[2],d[1]-.057,d[1]+.011,.031,-.111]
 ]
 loft(near?belt:[belt[1],belt[3],belt[5]],trim,.7,near?8:5)
 loft([[rear+rr+.016,rr-.042,rr+.078,.086],[rear+.31,rr-.101,rr+.156,.137],[rear+.479,rr-.064,rr+.106,.128]],boot,.57,near?8:5)
 if(near){
  const y=rr+.022,z=rear+.307
  for(const s of [-1,1]){
   tube([s*.131,y,z],[s*.18,y,z],.094,trim,10,.081,2)
   tube([s*.18,y,z],[s*.184,y,z],.066,black,8,.066,2)
   for(let j=0;j<7;j++){
    const t=j*turn/7
    const q=(a,r)=>[s*.1845,y+Math.cos(a)*r,z+Math.sin(a)*r]
    quad(q(t,.03),q(t+.23,.03),q(t+.41,.062),q(t+.27,.062),rim)
   }
  }
  const path=[[-.178,rr-.032,rear-.022],[-.174,rr-.015,rear+.022],[-.174,rr+.02,rear+.19]]
  bead(path,.01,rim,5)
  const p=rear+.136
  loft([[p-.225,rr+.104,rr+.137,.029,-.13],[p-.155,rr+.073,rr+.164,.052,-.133],
   [p+.107,rr+.061,rr+.182,.052,-.125],[p+.17,rr+.115,rr+.187,.048,-.131]],trim,.53,6)
  for(let k=0;k<4;k++)tube([-.179,rr+.100+k*.020,rear+.033],[-.183,rr+.100+k*.020,rear+.161],.005,rim,4)
 }
 // Single-shock town bikes carry the spring on the transmission side.
 // The right-hand hanger is a dark folded casting behind the exhaust.
 for(const s of [-1,1]){
  if(s===1&&!b.traffic&&!sport&&!box){
   if(near){
    const ridge=[[.097,rr+.046,rear+.01],[.141,rr+.122,rear+.085],[.15,rr+.142,rear+.263]]
    const inner=ridge.map(([x,y,z])=>[x-.038,y+.026,z])
    const lower=[[.094,rr-.048,rear-.033],[.124,rr-.05,rear+.104],[.128,rr+.011,rear+.307]]
    skin([lower,ridge,inner],trim)
    skin([inner,lower],boot)
    tube([.075,rr,rear],[.135,rr,rear],.038,rim,8,.03,2)
    tube([.136,rr,rear],[.145,rr,rear],.018,black,6,.014,2)
    bead([[.132,rr+.06,rear+.027],[.158,rr+.113,rear+.10],[.161,rr+.126,rear+.186]],.008,rim,4)
   }
   continue
  }
  const A=[s*.114,rr-.009,rear],B=[s*.13,sport?.635:.605,rear+(sport?.161:box?.104:.118)]
  tube(A,B,.022,brushed)
  if(near){
   const coils=classic?20:28
   const p=Array.from({length:coils+1},(_,k)=>{
    const [x,y,z]=slide(A,B,.19+.62*k/coils)
    return [x+.026*Math.cos(k*turn/4),y,z+.026*Math.sin(k*turn/4)]
   })
   bead(p,.008,sport&&s===1?[149,47,36,0,.48,30]:fade(trim,.66),3)
   if(!b.traffic){
    tube(A,slide(A,B,.21),.025,boot,6,.033)
    tube(slide(A,B,.18),slide(A,B,.215),.037,brushed,6,.035)
   }
  }
 }
 if(!b.traffic&&near){
  const x=sport?.166:.131
  const z=rear+.219
  const heat=[[z-.178,rr+.077,rr+.138,.033,-x+.005],
   [z-.114,rr+.072,rr+.186,.053,-x],
   [z+.087,rr+.056,rr+(sport?.239:.166),.059,-x],[z+.152,rr+.084,rr+.155,.034,-x]]
  if(sport||box||commute)loft(heat,boot,.59,6,1)
  if(sport||box||commute)for(let k=0;k<3;k++){
   const h=rr+.104+k*.023
   const p=[-x-.052,h,z-.086+k*.009],q=[-x-.059,h+.007,z+.034]
   bead([p,q],.005,trim,4)
  }
 }
 // Silencer and shield have separate profiles. Measure the offsets
 // perpendicular to the pipe; the sport exhaust climbs steeply.
 const h=sport?.427:box?.339:commute?.326:classic?.278:.296
 const first=[.148,rr-(sport?.058:.042),rear+(commute?.327:.303)],end=[.173,h,rear-(box?.162:classic?.109:sport?.194:.145)]
 const pt=t=>slide(first,end,t)
 const barrel=sport?[[0,.03],[.26,.061],[.87,.094],[1,.079]]:
  classic?[[0,.027],[.19,.071],[.88,.077],[1,.062]]:
  box?[[0,.043],[.25,.079],[.76,.079],[1,.056]]:
  commute?[[0,.03],[.18,.061],[.72,.083],[1,.058]]:
   [[0,.038],[.24,.068],[.86,.078],[1,.065]]
 lathe(first,end,near?barrel:[[0,.048],[1,barrel[3][1]]],boot,near?10:5,1)
 const tip=barrel[3][1]
 if(!near){
  tube(pt(.98),pt(1.04),tip,seam,6,.046,2)
  return
 }
 const dz=first[2]-end[2],dy=end[1]-first[1],len=Math.hypot(dz,dy)
 const at=(t,u,X)=>{
  const [x,y,z]=pt(t)
  return [x+X,y+u*dz/len,z+u*dy/len]
 }
 // Stamp each cover with its own silhouette, ridge and fixings. The
 // upper/lower contours are measured relative to the can, not its AABB.
 const shell=classic?
  [[.11,-.008,.006,.051],[.217,-.037,.045,.079],[.486,-.046,.065,.087],[.78,-.044,.062,.088],[.915,-.027,.04,.084],[.958,-.006,.009,.071]]:
  sport?[[.192,-.012,.004,.059],[.378,-.032,.055,.082],[.56,-.047,.026,.089],[.648,-.079,.011,.096],[.903,-.035,.055,.104],[.97,.011,.024,.1]]:
  box?[[.136,-.017,.009,.059],[.272,-.043,.056,.087],[.771,-.051,.062,.09],[.91,-.018,.042,.082],[.943,-.01,.013,.068]]:
  commute?[[.058,-.021,-.012,.035],[.278,-.035,.054,.079],[.651,-.014,.069,.094],[.878,-.041,.054,.091],[.938,-.036,-.003,.077]]:
  [[.086,.014,.02,.046],[.228,-.051,.035,.077],[.48,-.052,.065,.086],[.788,-.044,.058,.092],[.926,-.026,.035,.08],[.956,-.007,.013,.067]]
 const strips=[0,.56,1].map((r,j)=>shell.map(([t,a,b,x])=>
  at(t,a+(b-a)*r,x+(j===1?.012:-.005))))
 const finish=sport?fade(brushed,.58):box?fade(rim,.9):classic?fade(rim,1.28):tour?fade(rim,1.18):fade(brushed,.83)
 skin(strips,finish)
 for(const edge of [strips[0],strips[2]])skin([edge,edge.map(([x,y,z])=>[x-.023,y,z])],seam)
 const band=(curve,r,m)=>{
  const lines=[-1,1].map(q=>curve.map(([t,h,x,k=1])=>at(t,h+q*r*k,x)))
  skin(lines,m)
 }
 if(classic){
  const c=[[.191,.009,.091,.24],[.323,.019,.096],[.712,.02,.102],[.85,.014,.101],[.886,.004,.099,.34]]
  band(c,.017,seam)
  band(c.map(([t,h,x,k])=>[t,h-.009,x+.002,k]),.0038,brushed)
 }else if(tour){
  band([[.246,-.039,.082,.4],[.363,-.019,.089],[.758,-.009,.107],[.912,.012,.096,.12]],.0063,seam)
  band([[.294,.004,.092,.1],[.418,.026,.099],[.651,.024,.104],[.783,.015,.109,.1]],.0035,brushed)
 }else if(sport){
  const c=[[.25,.007,.076,.12],[.374,.03,.095],[.578,-.004,.103],[.69,-.043,.111,.21]]
  band(c,.012,black)
  band(c.map(([t,u,x,k])=>[t,u+.006,x+.004,k]),.0047,brushed)
  band([[.631,-.065,.101,.2],[.774,-.028,.112],[.92,-.024,.114,.1]],.007,seam)
 }else if(box){
  for(const u of [-.024,0,.024])band([[.349,u,.102,.28],[.398,u,.103],[.707,u,.105],[.769,u,.105,.33]],.005,black)
 }else{
  band([[.136,-.018,.064,.1],[.341,-.011,.1],[.654,.001,.109],[.877,-.02,.104,.06]],.013,boot)
  band([[.225,.008,.087,.17],[.33,.031,.096],[.72,.045,.107],[.854,.022,.103,.12]],.004,brushed)
 }
 const fixings=sport?[[.431,.004,.098],[.816,.005,.114]]:
  classic?[[.287,-.016,.092],[.787,-.019,.099]]:
  box?[[.303,.013,.101],[.829,.018,.105]]:
  commute?[[.328,.014,.094],[.798,.019,.106]]:[[.31,-.003,.096],[.791,.036,.101]]
 for(const [t,h,x]of fixings){
  tube(at(t,h,x-.02),at(t,h,x+.003),.012,black,6,.011,2)
  tube(at(t,h,x+.002),at(t,h,x+.006),.0065,brushed,5,.006,2)
 }
 // Recess the dark bore inside the tapered end cap.
 const lip=sport?.035:classic?.021:.027
 tube(pt(.98),pt(1.026),tip+.002,box?trim:rim,10,tip*.84)
 tube(pt(1.026),pt(1.033),tip*.84,boot,10,lip)
 tube(pt(1.033),pt(1.059),lip,classic?brushed:rim,8,lip*.79)
 tube(pt(1.059),pt(1.008),lip*.79,[4,5,6,0,.91,43],8,lip*.62,2)
 if(b.traffic)return
 // Pipe from the exhaust port below the flywheel to the muffler.
 bead([[.118,rr+.011,rear+.376],[.129,rr-.054,rear+.421],
  [.143,rr-.083,rear+.388],[.149,rr-.076,rear+.313],pt(.13)],.018,rim,5)
 // Rubber feet at pavement level. Plane correction is applied by chassis().
 const rest=.0101-.266*Math.tan(b.lean)
 tube([-.143,.24,-.186],[-.266,rest,-.279],.012,rim)
 tube([-.266,rest,-.31],[-.266,rest,-.238],.012,seam,5)
 for(const s of [-1,1]){
  tube([s*.14,.294,-.16],[s*.196,.342,-.288],.018,rim,6)
  tube([s*.18,.327,-.219],[s*.216,.32,-.364],.02,brushed,5,.013,2)
 }
}
