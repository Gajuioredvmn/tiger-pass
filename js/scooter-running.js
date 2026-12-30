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
   tube([s*.18,y,z],[s*.184,y,z],.066,black,10,.066,2)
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
 for(const s of [-1,1]){
  const A=[s*.114,rr-.009,rear],B=[s*.13,.605,rear+(sport?.161:box?.104:.118)]
  tube(A,B,.022,brushed)
  if(near){
   const coils=classic?20:28
   const p=Array.from({length:coils+1},(_,k)=>{
    const [x,y,z]=slide(A,B,.218+.61*k/coils)
    return [x+.026*Math.cos(k*turn/4),y,z+.026*Math.sin(k*turn/4)]
   })
   bead(p,.008,sport&&s===1?[135,45,34,0,.48,30]:fade(trim,.81),3)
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
 const h=sport?.419:box?.302:commute?.288:classic?.271:.275
 const first=[.148,rr-(sport?.058:.042),rear+(commute?.327:.303)],end=[.173,h,rear-(box?.162:classic?.109:sport?.194:.145)]
 const pt=t=>slide(first,end,t)
 lathe(first,end,near?[[0,.038],[.22,.083],[.82,.086],[1,.069]]:[[0,.048],[1,.08]],boot,near?10:5,1)
 const finish=classic?fade(brushed,1.05):sport?fade(brushed,.62):box?rim:tour?fade(brushed,.69):fade(brushed,.87)
 if(!near){
  tube(pt(.98),pt(1.04),.061,seam,6,.046,2)
  return
 }
 // Stamped, stepped heat shield following the outside of the exhaust.
 const shield=[[.119,.074,.004],[.238,.089,.044],[.69,.089,.049],[.877,.086,.037],[.933,.078,.014]]
 const strips=[-1,0,1].map(s=>shield.map(([t,x,w])=>{
  const [xx,y,z]=pt(t)
  return [xx+x+.012-.014*s*s,y+w*s,z+.014*s]
 }))
 skin(strips,finish)
 const slat=(z,w)=>[.353,.388,.66,.706].map((t,k)=>{
  const [x,y,a]=pt(t)
  return [x+.103,y+z+(k===0||k===3?.45*w:w),a]
 })
 skin([slat(.007,.001),slat(.007,.014)],black)
 skin([slat(-.004,-.002),slat(-.004,-.011)],trim)
 skin([strips[0],strips[0].map(([x,y,z])=>[x-.017,y,z])],seam)
 for(const t of [.31,.76]){
  const [x,y,z]=pt(t)
  tube([x+.093,y,z],[x+.106,y,z],.011,black,6,.01,2)
  tube([x+.104,y,z],[x+.109,y,z],.007,chrome,6,.006,2)
 }
 tube(pt(.98),pt(1.036),.071,rim,10,.053)
 tube(pt(1.036),pt(1.042),.053,trim,10,.029)
 tube(pt(1.042),pt(1.051),.029,brushed,9,.020)
 tube(pt(1.051),pt(1),.02,[4,5,6,0,.91,43],9,.019,2)
 if(b.traffic)return
 // Pipe from the exhaust port below the flywheel to the muffler.
 if(!classic){
  bead([[.118,rr+.011,rear+.376],[.129,rr-.054,rear+.421],
   [.143,rr-.083,rear+.388],[.149,rr-.076,rear+.313],pt(.13)],.018,rim,5)
 }
 // Rubber feet at pavement level. Plane correction is applied by chassis().
 const rest=.0101+.266*Math.tan(b.lean)
 tube([-.143,.24,-.186],[-.266,rest,-.279],.012,rim)
 tube([-.266,rest,-.31],[-.266,rest,-.238],.012,seam,5)
 for(const s of [-1,1]){
  tube([s*.14,.294,-.16],[s*.196,.342,-.288],.018,rim,6)
  tube([s*.18,.327,-.219],[s*.216,.32,-.364],.02,brushed,5,.013,2)
 }
}
