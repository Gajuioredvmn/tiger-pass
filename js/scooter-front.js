import {turn,slide,fade,paint,shade,ivory,seam,trim,boot,black,rim,brushed,chrome,reflector,red,amber,mirror,lens,clocks} from './scooter-frame.js'
// Flush glass with a small proud lip. The same perimeter defines the
// rubber gasket, the bevel, and the lens. Points travel all the way
// around the optic, including under the painted cowl.
function oval(n,p=.95){
 const pow=x=>Math.sign(x)*Math.pow(Math.abs(x),p)
 return Array.from({length:n},(_,i)=>[pow(Math.cos(turn*i/n)),pow(Math.sin(turn*i/n))])
}
const steps=[[-1,.43],[-.83,.86],[-.55,1],[.55,1],[.83,.86],[1,.43],[.69,-.57],[.42,-.96],[-.42,-.96],[-.69,-.57]]
export function optic(f,x,y,z,w,h,col,shape,options={}){
 const {skin,cap,near}=f
 const {dir=1,rake=0,sweep=0,tilt=0,metal=brushed,depth=.04,crown=.003}=options
 const xy=(a,b,d)=>[x+w*a,y+h*b+tilt*a,z+dir*(d-sweep*a)+rake*b]
 const ring=(r,d)=>shape.map(([a,b])=>xy(a*r,b*r,d))
 const lip=ring(1.12,-.004),face=ring(1,crown)
 if(near){
  skin([ring(1.11,-depth),lip],seam,true)
  skin([lip,ring(1.045,.004),face],metal,true)
 }else skin([ring(1.095,-depth),face],trim,true)
 cap(face,col,v=>[.5+.5*(v[0]-x)/w*(options.rider?-1:1),.5+.5*(v[1]-y-(v[0]-x)*tilt/w)/h])
}
function head(f,b){
 const {skin,volume,panel,tube,bead,lathe,near}=f
 const {h,bar,sport,box,classic,tour,commute}=b
 const n=near?12:6
 const wide=sport?.204:commute?.192:.171
 // The shell tapers behind the lamp to a separate switch pod.
 if(box){
  volume([[h-.06,bar,.085,.072],[h+.026,bar,.098,.068],[h+.074,bar+.014,.086,.063]],trim,.48,8)
 }else{
  volume([[h-.101,bar+.041,.092,.064],[h-.029,bar+.043,wide,.095],
   [h+.034,bar+.04,wide,.094],[h+(sport?.081:.08),bar+.038,.118,.071]],sport?black:paint,classic?.872:sport?.43:.58,n)
  if(near){
   const edge=classic?.82:.56
   volume([[h-.09,bar+.018,.094,.061],[h-.035,bar+.015,wide,.084],
    [h+.023,bar+.015,wide+.002,.079],[h+.059,bar+.022,.13,.062]],boot,edge,10)
  }
 }
 if(classic||tour){
  const p=classic?oval(near?18:8):oval(near?14:8,.63)
  optic(f,0,h+(classic?.038:.006),bar+(classic?.158:.148),classic?.093:.091,classic?.085:.076,classic?lens:[167,184,192,0,.19,44],p,{metal:chrome,rake:-.006,depth:.063})
  if(classic)volume([[h-.06,bar+.091,.08,.065],[h+.048,bar+.061,.115,.091],
   [h+.117,bar+.069,.088,.07]],paint,.73,near?12:6)
  if(near){
   const path=p.map(([x,y])=>[.126*x,h+(classic?.038:.006)+.1*y,bar+(classic?.136:.126)-.022*Math.abs(x)-.006*y])
   bead([...path,path[0]],.0038,tour?rim:shade,4)
  }
 }else if(commute){
  optic(f,0,h+.006,bar+.139,.113,.069,[142,163,177,0,.25,46],steps,{metal:chrome,rake:-.012,depth:.044})
  if(near){
   for(const s of [-1,1]){
    const q=(x,y,z)=>[s*x,h+y,bar+z]
    skin([[q(.071,.078,.103),q(.131,.051,.102),q(.18,.041,.086)],
     [q(.095,.062,.145),q(.135,.043,.12),q(.166,.016,.106)]],shade)
   }
  }
 }else if(sport){
  const p=(x,y,z)=>[x,h+y,bar+z]
  skin([[-.174,0,.174].map(x=>p(x,-.034+.20*Math.abs(x),.156-.24*Math.abs(x))),
   [-.111,0,.111].map(x=>p(x,.112-.39*Math.abs(x),.081-.18*Math.abs(x)))],rim)
 }
 if(near){
  // The barrel behind the lever seat fills the gap between the grip
  // and the console. The cap and centre crease sit in front of the stem.
  if(sport){
   const trimPath=[[-.115,h+.037,bar+.128],[0,h+.006,bar+.141],[.115,h+.037,bar+.128]]
   bead(trimPath,.0046,brushed,4)
  }
  // Inclined rider-facing console. The surround and glass use the
  // same section, so the lip stays clear of the dial at grazing angles.
  const frame=box?[[-1,.19],[-.91,.65],[-.65,.96],[.82,.96],[1,.58],[1,-.39],[.86,-.59],[.05,-.59],[-.14,-.96],[-.62,-.96],[-.9,-.64]]:
   sport?[[-1,.26],[-.86,.74],[-.48,1],[.48,1],[.86,.74],[1,.26],[.87,-.47],[.51,-.94],[-.51,-.94],[-.87,-.47]]:
   commute?[[-1,.21],[-.91,.74],[-.51,.93],[-.24,1],[.34,.87],[.92,.68],[1,.22],[.86,-.44],[.26,-.83],[-.28,-1],[-.69,-.82],[-.91,-.46]]:
   tour?steps:oval(14,.82)
  const w=sport?.120:commute?.105:box?.103:tour?.095:.083
  const height=classic?.035:sport?.043:.041
  const depth=box?.110:classic?.090:.102
  const dial=commute?1:box?2:classic?3:tour?4:5
  const glass=[...clocks]
  glass[0]=dial*32
  volume([[h-.023,bar-.032,w*.97,.041],[h+.025,bar-.036,w*1.14,.049,.012],
   [h+.079,bar-.008,w*.96,.035,.009]],boot,classic?.79:.52,8)
  optic(f,0,h+.054,bar-depth,w,height,glass,frame.map(([x,y])=>[-x,y]),
   {rider:true,rake:height*1.06,dir:-1,depth:.061,metal:classic?chrome:tour?brushed:rim})
  // Taper the rear of the pressed console into the switch housing.
  // The watch face is tilted towards the rider. Its lower edge sits
  // further back than the handlebar clamps.
  const rear=frame.map(([x,y])=>[-x*w*1.097,h+.054+y*height*1.097,bar-depth+.060+y*height*1.164])
  skin([rear,rear.map(([x,y,z])=>[x*.82,h+.014+(y-h)*.45,bar+.008])],boot,true)
  if(sport||box)for(const s of [-1,1]){
   const x=box?-.051+.021*s:.014*s
   panel(x,h+.021,bar-depth-.021,.024,.009,black,1.06,-1)
  }
 }
 const high=box?.21:tour?.191:classic?.195:sport?.187:.164
 const width=box?.3514:classic?.3389:tour?.3414:commute?.3439:.3339
 for(const s of [-1,1]){
  const q=(x,y,z)=>[s*x,h+y,bar+z]
  if(box||near)tube(q(.072,-.013,.012),q(.202,0,0),.014,box?rim:chrome)
  const p=q(.145,.009,0),end=q(width,-.018,-.051)
  tube(p,end,.019,black,near?8:5,.018,2)
  const stem=classic||tour?chrome:black
  if(near){
   lathe(q(.154,.002,-.001),q(.233,-.005,-.022),[[0,.029],[.21,.038],[.81,.034],[1,.024]],boot,7,3)
   tube(q(.232,-.006,-.024),q(.24,-.008,-.025),.021,rim,6)
   tube(q(width-.021,-.017,-.046),q(width+.002,-.019,-.052),.021,trim,7,.016,2)
   bead([q(.169,-.006,.02),q(.217,-.018,.088),q(.318,-.028,.053),q(width-.006,-.034,.056)],.006,classic||tour?chrome:rim,4,2)
   tube(q(.196,.013,-.023),q(.203,.01,-.044),.012,s>0?red:brushed,5,.012,2)
   tube(q(.174,.008,.015),q(.178,.057,.023),.014,trim,6,.01)
  }
  const span=box?.302:classic?.289:tour?.294:sport?.262:.272
  const arm=[q(.178,.025,.02),q(.187,.099,.011),q(span,high-.025,-.032)]
  if(near)bead(arm,.007,stem,5)
  else tube(arm[0],arm[2],.008,stem,4)
  const rounded=classic||tour||box
  const shell=!near?oval(5,rounded?.92:.61):rounded?oval(14):[[-1,.11],[-.94,.41],[-.53,.71],[.49,.92],[.77,.9],[.92,.74],[1,.48],[.965,.24],[.77,-.51],[.48,-.65],[-.15,-.77],[-.79,-.65],[-.93,-.45]]
  const at=(sc,z)=>shell.map(([x,y])=>q(span+sc*x*(rounded?.052:.078),high+sc*((rounded?.052:.047)*y+(rounded?.008:.026)*x),-.041+z-.024*x*sc))
  const back=at(1,-.022)
  skin(near?[at(.48,.018),at(1,.005),back]:[at(1,.014),back],tour?brushed:classic?rim:trim,true,null,near?0:1)
  if(near){
   const pad=at(.48,.018)
   const center=at(.14,.038)
   skin([pad,center],tour?brushed:classic?rim:trim,true,null,2)
  }
  const pane=at(.89,-.023)
  if(near)skin([back,pane],seam,true)
  let index=0
  f.cap(pane,mirror,()=>{
   const [x,y]=shell[index++]
   return [.5+.5*x*s,.5+.5*y]
  })
 }
}
// Heights, outer half widths and the z positions of the ridge, flank,
// rear lip. A dark inner shield returns to the footboard at each side.
const commuter=[
 [.334,.145,.31,.318,.328,.247],[.487,.206,.435,.432,.475,.259],
 [.553,.213,.795,.739,.595,.27],[.628,.222,.716,.666,.562,.267],
 [.788,.198,.555,.513,.439,.261],[.893,.151,.408,.384,.306,.2],
 [.924,.116,.356,.327,.286,.204]]
const round=[
 [.313,.159,.298,.309,.327,.231],[.475,.19,.371,.392,.426,.285],
 [.59,.203,.664,.604,.523,.299],[.663,.216,.605,.574,.52,.281],
 [.798,.207,.528,.512,.445,.242],[.901,.175,.435,.398,.321,.205],
 [.946,.121,.354,.316,.273,.208]]
const delivery=[
 [.307,.166,.361,.37,.38,.241],[.478,.18,.399,.401,.435,.273],
 [.617,.218,.69,.663,.545,.289],[.744,.214,.666,.635,.556,.279],
 [.818,.209,.616,.59,.487,.239],[.925,.179,.476,.463,.397,.235],
 [.953,.129,.428,.414,.354,.233]]
const racer=[
 [.313,.155,.325,.339,.344,.216],[.508,.192,.457,.457,.474,.245],
 [.623,.237,.713,.682,.641,.278],[.702,.246,.704,.686,.605,.293],
 [.807,.22,.629,.605,.493,.24],[.894,.186,.493,.464,.381,.222],
 [.938,.149,.38,.329,.294,.208]]
export function apron(f,b,shape=null){
 const {skin,volume,tube,bead,panel,near,far}=f
 const {h,bar,commute,sport,box,classic,tour}=b
 const rows=shape||(sport?racer:box?delivery:commute?commuter:round)
 if(far){
  volume([rows[0],rows[2],rows[5]].map(([y,w,z,a,d,l])=>[y,(z+l)*.5,w,(z-l)*.5]),paint,.52,5)
  volume([[h-.082,bar,.118,.059],[h+.059,bar+.031,.18,.108]],sport?boot:paint,.55,5)
  panel(0,box||sport?.696:h,box||sport?.701:bar+.148,.19,.086,reflector)
  for(const s of [-1,1])tube([.15*s,h,bar],[.268*s,h+.206,bar-.04],.014,black,3,.032)
  return
 }
 // Piecewise bilinear coordinates. Lines and indicator lenses use the
 // exact same surface as the apron, even on the undercut of the small bike.
 const half=rows.map(([y,w,z,a,d,l],j)=>{
  const drop=(commute||sport)?[0,.004,.071,.057,.047,.008,0][j]:[0,0,0,0,.014,.006,0][j]
  return [[0,y,z],[w*.56,y+drop*.62,a],[w*.914,y+drop,d],[w,y+drop*.83,d*.57+l*.43],
   [w*.947,y+drop*.56,l+.014],[0,y,l]]
 })
 for(const s of [-1,1]){
  const pos=(t,u,off=0)=>{
   const k=Math.min(half.length-2,Math.floor(t)),j=Math.min(4,Math.floor(u))
   const sample=row=>slide(row[j],row[j+1],u-j)
   const [x,y,z]=slide(sample(half[k]),sample(half[k+1]),t-k)
   return [s*(x+off*Math.min(1,u*.42)),y,z+off*(u<=2?1:0)]
  }
  const part=(bottom,top,start,end,m,offset=0)=>{
   const v=[start,...Array.from({length:6},(_,j)=>j).filter(j=>j>start&&j<end),end]
   const k=[bottom,...Array.from({length:7},(_,j)=>j).filter(j=>j>bottom&&j<top),top]
   const r=k.map(t=>v.map(u=>pos(t,u,offset)))
   skin(r,m)
   return r
  }
  // Close the top edge over the neck and radius the front lip of the
  // commuter. A steerable fork occupies the space below this return.
  if(near||b.traffic){
   f.cap(half[6].map(([x,y,z])=>[s*x,y,z]),classic||tour?shade:trim)
   if(commute){
    const a=[0,1,2,3].map(v=>pos(2,v,.001))
    const roll=a.map(([x,y,z],k)=>[x,y-[.014,.012,.009,.004][k],z+[.025,.019,.013,0][k]])
    const sill=roll.map(([x,y,z],k)=>[x,y-[.025,.022,.019,.009][k],z-[.026,.024,.022,.013][k]])
    skin([a,roll],paint)
    skin([roll,sill, [0,1,2,3].map(v=>pos(1.45,v,-.006))],trim)
   }
  }
  const start=commute?2:1,flank=commute?2:sport?2:3
  if(near){
   // Side lip wraps from the undercut to the rider's shin. Follow the
   // outer fold on each flank, leaving the central section uninterrupted.
   if(commute||sport){
    const path=[pos(2,2,.001),pos(2.64,2.13,.003),pos(3.01,2.41,.002),pos(4.28,2.36,.001),pos(5.76,2.15,.001)]
    const ridge=path.map(([x,y,z],j)=>[x+s*[.002,.022,.026,.014,.002][j],y-.002,z+.005])
    const lip=[pos(1.65,2.27,.001),pos(1.91,2.53,.001),pos(2.18,2.88,.001),pos(3.79,2.94,.001),pos(5.61,2.28,.001)]
    skin([path,ridge],sport?shade:fade(trim,1.39))
    skin([ridge,lip],sport?trim:boot)
    bead(ridge,.0038,seam,3)
    for(let j=0;j<4;j++){
     const a=.1+j*.183
     const low=slide(pos(.57,3.47,.005),pos(1.38,3.41,.005),a)
     const mid=slide(pos(1.27,2.9,.005),pos(2.26,2.91,.005),a)
     bead([low,mid],.0041,trim,3)
    }
   }else{
    const lip=[pos(1,2.12,.002),pos(1.83,2.6,.002),pos(3,2.68,.002),pos(4.1,2.57,.002),pos(5.62,2.69,.002)]
    const edge=lip.map(([x,y,z],j)=>[x+s*[.001,.009,.012,.011,.001][j],y+.01,z-.014])
    skin([lip,edge],box?trim:shade)
    skin([edge,edge.map(([x,y,z])=>[x-s*.018,y+.009,z-.024])],box?black:shade)
    if(tour||box){
     const points=box?[pos(2.54,1.95,.009),pos(2.31,2.43,.008),pos(3.51,2.33,.01),pos(3.87,1.99,.009)]:
      [pos(1.48,2.12,.009),pos(1.74,2.32,.012),pos(2.58,2.23,.013),pos(3.88,2.28,.007)]
     if(box)f.cap(points,black)
     else bead(points,.005,chrome,4)
    }
   }
  }
  part(0,start,0,4,classic||tour||box?shade:boot)
  part(start,6,0,flank,paint)
  if(flank<4)part(start,6,flank,4,classic||tour||box?shade:boot)
  part(0,6,4,5,trim)
  if(commute||sport){
   part(start,start+.16,0,flank,black,.005)
   if(sport)part(4.05,5.8,0,.53,boot,.006)
  }else{
   part(2,5.99,0,classic?.085:.185,classic?chrome:rim,.006)
  }
  if(near){
   const line=(u,d,m,r)=>{
    const a=[]
    for(let j=Math.max(1,start);j<=6;j++)a.push(pos(j,u,d))
    bead(a,r,m,4)
   }
   line(flank,.002,commute?seam:classic||tour?chrome:black,.004)
   if(!sport&&!box){
    line(commute?.44:.19,.002,commute?shade:tour?chrome:shade,.003)
   }
   if(commute){
    part(4.25,5.88,0,.41,rim,.005)
    const strip=[[4.23,.038],[4.23,.369],[4.84,.311],[5.102,.073]]
    const vent=strip.map(([t,u])=>pos(t,u,.014))
    f.cap(vent,seam)
    bead([pos(4.33,.08,.023),pos(4.51,.28,.016)],.006,brushed,4)
   }
   if(sport)part(4.22,5.19,1.62,1.79,[186,52,40,0,.33,30],.004)
  }
  if(b.traffic)continue // Different lamps and contact points on the rider rig.
  if(sport){
   const slant=[[.015,.659,.738],[.116,.702,.712],[.177,.746,.667],[.209,.793,.564]]
   const border=(d,z)=>slant.map(([x,y,t])=>[x*s,y+d,t+z])
   skin([border(-.059,-.018),border(-.029,.019),border(.049,.017)],seam)
   skin([border(-.029,.025),border(.016,.026)],[155,168,186,0,.23,48],false,(_,i,j)=>[i/3,j])
   if(near){
    skin([border(.025,.024),border(.036,.023)],chrome)
    skin([border(-.044,.013),border(-.035,.016)],rim)
    bead(border(.046,.014),.007,black,5)
    // A deep divider socket closes the outer corner of each cluster.
    const corners=[border(-.051,-.017).at(-1),border(.045,.017).at(-1),pos(4.55,2.43,.005),pos(3.65,2.39,.004)]
    f.cap(corners,boot)
    skin([border(-.059,-.018),[pos(1.71,.14,.005),pos(1.91,1.06,.005),pos(2.33,1.66,.005),pos(2.88,2.021,.005)]],trim)
    skin([border(.049,.017),border(.061,-.016)],boot)
    f.cap([border(.047,.016)[0],border(-.059,-.018)[0],pos(1.72,.036,.008)],trim)
   }
  }else{
   const t=box?2.865:commute?3.49:tour?3.03:3.21,u=box?1.58:commute?1.39:tour?1.69:1.57
   const dt=box?.56:commute?.78:tour?.56:.612,du=box?.23:commute?.414:tour?.25:.24
   // Vertical lens recessed in the sloped leg shield. Split each band
   // where the crease changes slope so the bezel cannot cut the body.
   const inset=(w,h,d,m)=>{
    const rows=[]
    for(const dy of (near?[-1,-.72,0,.69,1]:[-1,0,1])){
     const a=dy*dy*.43,mid=u+dy*(commute?.201:.097)
     const row=(near?[-1,0,1]:[-1,1]).map(j=>pos(t+dy*h*dt,mid+j*du*w*(1-a),d))
     rows.push(row)
    }
    skin(rows,m,false,(_,a,b)=>[a/(rows[0].length-1),b/(rows.length-1)])
   }
   if(near)inset(1.21,1.092,.009,black)
   inset(1,1,.014,near?reflector:amber)
   if(near)inset(.50,.641,.02,amber)
  }
 }
 if(box){
  volume([[.595,.636,.119,.051],[.625,.646,.14,.052],[.769,.612,.133,.063]],boot,.48,8)
  optic(f,0,.666,.704,.097,.097,[148,172,184,0,.24,47],oval(near?16:8),{depth:.103,metal:brushed})
 }else if(classic||tour){
  if(near)for(let k=0;k<5;k++){
   const z=.594+.0058*k
   panel(0,.702-.014*k,z,.035,.006,black,-.49)
  }
  if(classic)tube([0,.848,.46],[0,.848,.504],.018,chrome,8,.015,2)
 }
 // Inner surfaces seen from the rider's side: cubby, ignition switch,
 // tether hook and matte knee pads. Top cap meets the steering column.
 volume([[.84,.312,.099,.092],[.922,bar+.054,.107,.083],[h,bar+.02,.081,.063]],black,.69,near?8:5)
 if(near)volume([[.876,.315,.131,.098],[.922,bar+.066,.118,.079]],tour||classic?paint:boot,.68,8)
 if(near){
  if(b.traffic){
   // Slim cubby. A wide box at knee height would occupy the rider's shin.
   volume([[.523,.306,.107,.038],[.655,.298,.138,.052]],boot,.55,8)
   panel(0,.663,.259,.208,.013,seam,1.74,-1)
  }else{
   // Moulded pocket. The upper rim has a real hollow lip with
   // a dark inner wall instead of a floating black cover.
   const y=box?.668:commute?.632:.647
   const z=sport?.248:classic?.251:.242
   const color=tour?shade:boot
   const lo=volume([[y-.158,z+.074,.141,.043],[y-.032,z+.01,.154,.05],
    [y,z,.161,.058]],color,.52,8,1)
   const inside=lo[2].map(([x,v,u])=>[x*.907,v+.003,z+(u-z)*.79])
   skin([lo[2],inside],trim,true)
   skin([inside,inside.map(([x,v,u])=>[x*.83,v-.05,u+.024])],seam,true,null,2)
  }
  tube([.086,.793,.33],[.086,.793,.226],.035,brushed,10,.031,2)
  tube([.086,.793,.226],[.086,.793,.215],.019,black,7,.020,2)
  bead([[0,.805,.282],[0,.784,.226],[0,.768,.209],[0,.795,.197]],.008,trim,5,3)
 }
 if(classic)basket(f)
 if(!b.traffic){
  f.bars=f.vertices()
  head(f,b)
  f.barsEnd=f.vertices()
 }
}


// Tapered market basket. One opened shell and two rolled edges, with
// actual see-through diamond mesh cut in the shader. The lower stay
// fastens to the stationary shield, clear of the rotating front mudguard.
function basket(f){
 const {tube,skin,bead,cap,near}=f
 const ring=(y,w,back,front)=>[
  [-w*.76,y,back],[-w,y,back+.028],[-w,y,front-.037],[-w*.8,y,front],
  [w*.8,y,front],[w,y,front-.037],[w,y,back+.028],[w*.76,y,back]]
 const lower=ring(.591,.149,.629,.819)
 const upper=ring(.821,.183,.547,.85)
 const frame=[43,44,48,0,.56,45]
 for(const row of [lower,upper])bead([...row,row[0]],row===upper?.008:.0056,trim,near?4:3)
 cap(lower,boot)
 const along=[0,.051,.223,.278,.571,.626,.811,.86,1]
 skin([[...lower,lower[0]],[...upper,upper[0]]],frame,false,(_,j,k)=>[along[j],k])
 for(const s of [-1,1]){
  tube([s*.099,.574,.57],[s*.1,.596,.79],.009,rim,4)
  tube([s*.101,.765,.485],[s*.1,.813,.561],.011,black,3)
 }
 if(near){
  for(const k of [1,3,4,6])tube(lower[k],upper[k],.0047,rim,3)
  const wrap=lower.map((p,k)=>slide(p,upper[k],.178))
  skin([lower,wrap],trim,true)
  const p=(x,y)=>[x,y,.847+(y-.77)*.132]
  f.quad(p(-.061,.721),p(.061,.721),p(.06,.774),p(-.06,.774),rim)
  for(let j=0;j<3;j++){
   const x=-.037+j*.022
   tube([x,.736,.845],[x+.025,.763,.851],.0037,j===1?amber:brushed,4)
  }
 }
}
