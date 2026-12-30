import {slide,fade,paint,shade,ivory,seam,trim,boot,black,rim,brushed,chrome,gold,red,amber,plate,leather,tan} from './scooter-frame.js'
import {optic} from './scooter-front.js'

// Rear cowls deliberately have different profiles. Each longitudinal
// rib is [fore/aft, lower return, upper shoulder, widest point].
// The finest details follow strips of the loft, not free-floating signs.
const bodies={
 city:[[-.874,.621,.716,.083],[-.786,.573,.747,.169],[-.637,.518,.723,.209],[-.337,.413,.671,.203],[-.167,.403,.636,.172],[-.074,.472,.603,.106]],
 sport:[[-.866,.741,.831,.073],[-.803,.692,.826,.148],[-.551,.604,.739,.199],[-.323,.498,.635,.211],[-.143,.429,.59,.159],[-.052,.481,.574,.107]],
 tour:[[-.916,.571,.675,.05],[-.818,.495,.717,.15],[-.635,.503,.728,.223],[-.449,.465,.669,.226],[-.215,.488,.632,.175],[-.074,.562,.607,.129]],
 classic:[[-.872,.469,.545,.082],[-.802,.449,.606,.166],[-.619,.441,.686,.218],[-.416,.388,.649,.207],[-.235,.396,.603,.17],[-.156,.501,.58,.113]],
 van:[[-.905,.496,.584,.138],[-.793,.49,.625,.186],[-.511,.464,.626,.194],[-.419,.403,.627,.212],[-.243,.373,.621,.202],[-.117,.425,.601,.132]]
}
// [z, lower seam, top pad, half width]. A saddle has a long narrow
// nose over the storage bucket. The step-through in front is reserved
// for the feet and must stay clear of the projecting lower cubby.
const saddles={
 city:[[-.81,.727,.783,.092],[-.733,.687,.822,.151],[-.55,.661,.795,.177],[-.36,.633,.755,.165],[-.152,.623,.766,.145],[-.037,.613,.741,.113],[.013,.609,.653,.067]],
 sport:[[-.8,.836,.862,.07],[-.73,.787,.905,.142],[-.545,.715,.861,.174],[-.39,.629,.795,.18],[-.205,.582,.794,.159],[-.088,.568,.77,.129],[.008,.557,.615,.066]],
 tour:[[-.754,.723,.791,.095],[-.686,.707,.842,.146],[-.49,.658,.803,.173],[-.302,.619,.779,.173],[-.157,.61,.789,.151],[-.047,.601,.76,.119],[.012,.589,.647,.068]],
 classic:[[-.75,.686,.747,.089],[-.673,.651,.804,.148],[-.544,.633,.792,.171],[-.282,.589,.772,.162],[-.146,.57,.778,.147],[-.064,.563,.752,.115],[.009,.56,.618,.061]],
 van:[[-.503,.643,.749,.106],[-.451,.624,.79,.154],[-.334,.607,.78,.181],[-.244,.591,.763,.176],[-.167,.59,.769,.157],[-.099,.589,.751,.111],[-.036,.583,.636,.07]]
}
export function deck(f,b){
 const {loft,skin,quad,near,far}=f
 const {box,classic,tour,sport,commute}=b
 const low=b.traffic?.352:box?.327:classic?.307:tour?.328:sport?.355:.315
 const wide=box?.225:sport?.185:.194
 if(far){
  loft([[-.36,.179,.343,.143],[.373,.228,.387,.162]],boot,.54,5)
  return
 }
 const deck=[[b.traffic?-.397:b.rear+b.rr+.024,.267,.37,.119],[-.282,.177,.3,.145],[-.152,.162,low-.021,wide*.945],
  [.196,.164,low-.023,wide],[.271,.18,.314,wide*.978],[b.traffic?.395:box?.369:.307,.292,.394,.146]]
 loft(deck,sport?boot:classic||box?shade:trim,.34,near?8:6,0)
 const mid=box?-.46:-.38
 loft([[mid,.219,.292,.099],[-.201,.157,.223,.156],[.206,.158,.211,.149],[.337,.193,.279,.134]],black,.51,near?8:6)
 // The floor turns up into the inner leg shield. Mat and lower
 // kick moulding occupy separate physical layers.
 const z=b.traffic?.292:commute?.247:.27
 const mat=[[-.222,low+.032,.163],[-.133,low-.007,wide*.943],[.185,low-.009,wide*.946],
  [z,low+(b.traffic?-.007:.019),.19],[.34,.488,.181],[.314,.521,.169]]
 const rows=mat.map(([z,y,w])=>[-1,1].map(s=>[s*w,y,z]))
 const lips=rows.map(q=>q.map(([x,y,z])=>[x,y-.029,z+.006]))
 skin(rows,[41,43,47,0,.77,42])
 skin(lips,trim)
 for(const j of [0,1]){
  skin([rows.map(q=>q[j]),lips.map(q=>q[j])],black)
  if(near){
   const s=j?1:-1
   const lower=rows.map(([a,[x,y,z]],i)=>[s*x*1.025,y-(i<4?.081:.06),z+(i>=3?.063:.002)])
   skin([lips.map(q=>q[j]),lower],classic?paint:sport?shade:boot)
   if(!b.traffic){
    const a=[lower[0],lower[1],lower[2],lower[3],lower[4]]
    const strip=a.map(([x,y,z],i)=>[x*1.004,y-(i===4?.01:.033),z+.011])
    const c=strip.map(([x,y,z],i)=>[x*.86,y-.01,z-.004])
    skin([a,strip],box||tour||commute?shade:boot)
    skin([strip,c],trim)
   }
   if(sport||classic||tour)skin([lower,lower.map(([x,y,z])=>[x,y-.012,z])],sport?[194,55,42,0,.37,30]:brushed)
   for(let k=0;k<4;k++){
    const x=s*(.07+.026*k)
    const tread=b.traffic?.008:.005
    quad([x,low-tread,-.123],[x+.008,low-tread,-.123],[x+.008,low-tread-.002,.173],[x,low-tread-.002,.173],black)
   }
  }
 }
}
function seat(f,b){
 const {loft,skin,near,far,bead}=f
 const {box,name,classic,tour,sport}=b
 const fabric=classic?tan:sport?fade(leather,.76):tour?fade(tan,.79):leather
 // Uneven profile: the rider sits in a pocket and the passenger sits
 // over the axle. Keep a narrow shadow below the seat on all five bikes.
 const p=saddles[name]
 const welt=classic||tour?fade(ivory,.82):sport?[158,45,33,0,.57,31]:rim
 // Round both bolsters. Keep the sitting pocket and the top of
 // the pillion in place rather than smoothing away the saddle step.
 const rows=near?[p[0],slide(p[0],p[1],.45),...p.slice(1,6),slide(p[5],p[6],.5),p[6]]:[p[0],p[2],p[4],p[6]]
 if(near){
  rows[1][2]+=.012
  rows[7][2]+=.028
  rows[7][3]+=.008
 }
 loft(rows,fabric,.90,near?10:6,3,(v,j,k)=>[k/(rows.length-1),Math.max(0,Math.min(1,(v[1]-rows[k][1])/(rows[k][2]-rows[k][1])))])
 if(far)return
 loft((near?p:rows).map(([z,y,t,w])=>[z,y-(sport?.057:.061),y+.019,w*.97]),black,.52,6,0)
 if(near){
  const path=s=>rows.map(([z,y,t,w])=>[s*w*.836,y+(t-y)*.198,z])
  const nose=p.at(-1)
  bead([...path(-1),[0,nose[1]+.009,nose[0]+.002],...path(1).reverse()],.0039,welt,4)
 }
 if(box)loft([[-.87,.638,.73,.133],[-.78,.634,.761,.174],[-.59,.626,.752,.171],[-.505,.624,.706,.152]],fabric,.59,near?10:6)
}
export function side(f,b,ribs=bodies[b.name]){
 const {loft,skin,near,bead}=f
 const {box,classic,sport,commute,tour}=b
 // Underseat bucket. The front rises out of the floor instead of a
 // single barrel connecting the saddle to the rear wheel.
 const foot=box?-.373:sport?-.357:commute?-.314:-.32
 loft([[foot-.093,.533,.644,.136],[foot,.357,.641,.153],[-.235,.271,.623,.148],
  [-.12,.287,.615,.143],[-.082,.403,.57,.126]],boot,.54,near?8:6)
 const t=box?-.067:classic?-.023:-.017
 if(near){
  // Close the front of the bucket with a rounded knee panel, a short
  // transverse hinge and recessed seam above the foot board.
  loft([[-.215,.34,.611,.149],[t-.043,.32,.615,.141],[t-.003,.345,.632,.122],
   [t+.024,.40,.598,.107],[t+.031,.468,.548,.081]],boot,.5,10)
  f.volume([[.53,t+.008,.073,.017],[.545,t+.01,.086,.02]],black,.53,6,0)
  f.tube([-.05,.538,t+.029],[.05,.538,t+.029],.006,rim,5)
  for(const s of [-1,1]){
   bead([[s*.153,.601,-.11],[s*.125,.579,t-.016],[s*.105,.495,t+.018],[s*.101,.369,t-.004]],.005,trim,4)
  }
 }
 if(sport&&!b.traffic){
  // The deep forward glove compartment and the airbox fill the space
  // immediately ahead of the rear wheel. The shock stays exposed.
  loft([[-.64,.492,.622,.103],[-.52,.465,.661,.156],[-.413,.37,.651,.169],
   [-.318,.312,.574,.173],[-.229,.333,.487,.141]],black,.62,near?8:5)
  if(near)for(const s of [-1,1]){
   const r=(k,y,z)=>[s*k,y,z]
   skin([[r(.162,.438,-.505),r(.186,.394,-.361),r(.164,.352,-.189)],
    [r(.18,.521,-.463),r(.211,.465,-.341),r(.169,.403,-.195)]],shade)
   bead([r(.165,.436,-.496),r(.192,.394,-.361),r(.165,.349,-.195)],.008,rim,4)
  }
 }
 if(near)loft(ribs.map(([z,l,h,w])=>[z,l-.019,h,w*.925]),black,.76,6,0)
 else loft([ribs[0],ribs[3],ribs[5]].map(([z,l,h,w])=>[z,l-.016,h,w*.895]),black,.76,4,0)
 for(const s of [-1,1]){
  const section=ribs.map(([z,l,h,w],j)=>{
   const v=(a,k)=>[s*w*k,l+(h-l)*a,z]
   const flat=box||(sport&&j>=3)
   return [v(-.032,.68),v(.111,flat?.965:.898),v(.38,1.035),v(.76,flat?1.02:1.009),v(1,.915),v(1.09,0)]
  })
  const host=(t,u,d=0)=>{
   const j=Math.min(4,Math.floor(t)),k=Math.min(4,Math.floor(u))
   const seg=row=>slide(row[k],row[k+1],u-k)
   const [x,y,z]=slide(seg(section[j]),seg(section[j+1]),t-j)
   return [x+d*s,y,z]
  }
  const band=(a,b,m)=>skin(section.map(q=>q.slice(a,b+1)),m)
  band(0,1,classic?shade:boot)
  if(sport){
   band(1,2,rim);band(2,4,paint);band(4,5,trim)
  }else if(box){
   skin(section.slice(0,3).map(q=>q.slice(1)),paint)
   skin(section.slice(2).map(q=>q.slice(1)),shade)
  }else band(1,5,paint)
  const run=(pts,r,m,d=.004)=>bead(pts.map(([x,y])=>host(x,y,d)),r,m,4)
  const stripe=(heights,start,w,m,off=.005)=>{
   const d1=[],d2=[]
   for(let j=0;j<heights.length;j++){
    const y=heights[j],x=start+j
    d1.push(host(x,y,off))
    d2.push(host(x,y+w*(j===0||j===heights.length-1?.16:1),off))
   }
   skin([d1,d2],m)
  }
  if(sport){
   stripe([3.61,3.15,2.61,2.23,2.25],0,.53,black)
   stripe([3.71,3.26,2.69,2.30,2.25],0,.071,[216,56,40,0,.28,30],.007)
  }
  if(!near)continue
  if(classic){
   run([[4,2.03],[3.67,1.51],[3,1.43],[2,1.47],[1.34,1.69],[1.14,2.28],[1.34,2.93],[2,3.54],[3,3.66],[3.69,3.17],[4,2.58],[4,2.03]],.006,chrome,.007)
   run([[1.65,1.96],[2,1.955],[2.37,1.89]],.005,gold)
  }else if(tour){
   run([[0,1.16],[1,1.089],[2,1.13],[3,1.24],[4,1.472],[5,2.94]],.007,chrome)
   stripe([1.41,1.33,1.29,1.37,1.73],0,.13,rim)
  }else if(box){
   run([[2,1.3],[2,2.0],[2,3],[2,4],[2,4.82]],.006,rim)
   stripe([2,2.18,2.15],0,.38,ivory)
  }else if(commute){
   stripe([3.54,3.22,2.94,2.52,2.39],0,.32,[42,50,63,0,.36,30])
   stripe([3.42,3.13,2.83,2.363,2.33],0,.072,ivory,.006)
   run([[0,1.13],[1,1.193],[2,1.292],[3,1.174],[4,1.037]],.0039,trim)
  }else run([[1,3.94],[2,3.86],[3,3.963],[4,3.801]],.004,chrome)
  // Stamped badge and textured kick guards on the return to the footboard.
  if(!sport&&!box)for(let j=0;j<3;j++){
   const t=1.76+j*.126
   const a=host(t,2.25,.006),d=host(t+.063,2.69-j*.051,.006)
   f.tube(a,d,.0056,classic?gold:brushed,4,.0046)
  }
  const z=box?-.262:-.196
  for(let k=0;k<3;k++)f.tube([s*.174,.361+.016*k,z-.029],[s*.153,.353+.018*k,z+.081],.004,black,4)
 }
}
function tail(f,b){
 const {volume,tube,panel,skin,bead,near,far}=f
 const {rear,rr,commute,classic,sport,tour,box}=b
 const z=bodies[b.name][0][0]
 const h=box?.557:classic?.533:sport?.788:tour?.624:.641
 // Mud flap and plate are raked as a unit. The bracket tucks under
 // the lamp so the underside is attached even in direct side view.
 const end=rear-(sport?.233:tour?.276:box?.249:classic?.241:.273)
 const y=box?.368:classic?.344:sport?.446:tour?.389:.399
 const slope=sport?.456:.387
 const at=a=>end+slope*(a-y)
 const corners=[[.069,y-.151],[.104,y-.078],[.095,y+.075],[.083,h-.012],[.103,h+.028]]
 const flap=corners.map(([width,height],i)=>{
  const back=at(height)+.013+(i>2?.010:0)
  const returnZ=i<2?back+.02:i===2?back+.053:rear+.037
  return [[-width,height,back],[width,height,back],[width*.92,height,returnZ],[-width*.92,height,returnZ]]
 })
 skin(flap,black,true,null,1)
 if(far){
  panel(0,h,z-.02,.222,.103,red,.24,-1)
 }else{
  const oval=[[-1,.084],[-.879,.63],[-.501,.935],[0,1],[.501,.935],[.879,.63],[1,.084],[.867,-.559],[.46,-.92],[-.54,-.92],[-.866,-.55]]
  const slim=[[-1,.65],[-.77,.98],[.82,.98],[1,.63],[.93,-.514],[.432,-.995],[-.63,-.98],[-1,-.44]]
  const kite=[[-1,.63],[-.44,.976],[.43,.982],[1,.654],[.675,-.678],[.214,-1],[-.258,-1],[-.71,-.73]]
  // Round chrome bezel on the little retro; the larger shell carries
  // a narrow vertical lamp in a painted bridge above the mudguard.
  const tint=classic||box||tour?paint:boot
  const w=sport?.112:box?.177:tour?.103:classic?.127:.14
  const body=sport?[[h-.06,z+.09,.069,.082],[h+.01,z+.062,.121,.067],[h+.044,z+.083,.114,.071]]:
   [[h-.069,z+.079,w*.71,.07],[h-.025,z+.059,w,.072],[h+.058,z+.082,w*.94,.083]]
  volume(body,tint,box?.51:.74,near?10:6)
  if(sport){
   const y0=h+.005
   for(const a of [-1,1]){
    const rear=(x,y,k=0)=>[x*a,y0+y,z+.47*x-.024+k]
    const path=[rear(.006,-.023),rear(.039,-.017),rear(.081,.006),rear(.147,.037),rear(.16,.043,.019)]
    const row=b=>path.map(([x,y,z],i)=>[x,y+b*[.47,1,1,.55,.13][i],z+Math.abs(b)*.19])
    skin([row(-.024),row(.021)],black)
    skin([row(-.013),row(.015)],red, false,(_,i,k)=>[i*.25,k])
    if(near){
     bead(row(.007).map(([x,y,z])=>[x,y,z-.002]),.003,[246,99,65,0,.26,34])
     skin([row(-.027),row(-.035)],brushed)
    }
   }
  }else if(commute){
   // Tall split tail, separate lower red light bar and amber eyes.
   optic(f,0,h+.034,z-.019,.064,.038,red,kite,{dir:-1,rake:.009,metal:rim,depth:.051})
   optic(f,0,h-.024,z-.014,.087,.012,red,slim,{dir:-1,rake:.004,metal:rim,depth:.061})
  }else if(box){
   optic(f,0,h-.007,z-.023,.067,.049,red,slim,{dir:-1,rake:.003,metal:black,depth:.053})
   if(near)panel(0,h+.003,z-.031,.083,.007,[255,104,68,0,.41,34],0,-1)
  }else if(classic){
   optic(f,0,h-.009,z-.024,.071,.059,red,kite,{dir:-1,metal:chrome,rake:.012,depth:.072})
  }else{
   optic(f,0,h+.005,z-.019,.057,.065,red,kite,{dir:-1,metal:chrome,rake:.014,depth:.071})
   if(near)for(const x of [-.015,0,.015])panel(x,h+.006,z-.025,.007,.067,[248,68,42,0,.31,34],.211,-1)
  }
  for(const sign of [-1,1]){
   const x=commute?.128:sport?.101:tour?.125:box?.127:.122
   const shift=box?.00:classic?.018:commute?.017:tour?.063:.038
   const cy=h+(commute?-.022:classic?.008:tour?-.039:sport?-.061:-.004)
   const W=commute?.033:box?.031:classic?.027:.024
   const H=sport?.013:tour?.032:box?.039:.032
   const rake=box?.001:.012
   const sweep=sign*(box?.003:tour?.037:commute?.009:.023)
   if(commute)tube([.083*sign,cy,z+.083],[x*sign,cy,z+shift],.045,rim,near?9:5,.041)
   optic(f,x*sign,cy,z+shift,W,H,amber,near?(commute||sport?oval:slim):[[-1,.01],[0,1],[1,-.01],[0,-1]],
    {dir:-1,sweep,tilt:sign*(box||commute?0:.016),rake,depth:box?.044:.076,metal:classic||tour?chrome:rim})
  }
  // Rear grab or parcel rail rises with the passenger pad.
  if(!box)for(const s of [-1,1]){
   const path=classic?[[.162,.631,-.5],[.177,.675,-.64],[.159,.709,-.746],[.114,.76,-.784],[.074,.787,-.805],[0,.792,-.81]]:
    sport?[[.169,.712,-.539],[.178,.794,-.693],[.134,.878,-.873]]:
    [[.175,.703,-.55],[.181,.754,-.697],[.163,commute?.778:.761,-.771],[.105,commute?.801:.769,-.848],[0,commute?.805:.774,-.858]]
   bead((near?path:path.filter((v,k)=>k===0||k===1||k===path.length-1)).map(([x,y,z])=>[s*x,y,z]),sport?.017:classic?.011:.015,classic?chrome:rim,near?6:4,sport?2:0)
  }
  panel(0,y-.118,at(y-.118)-.005,.104,.019,red,slope,-1)
  for(const sign of [-1,1]){
   const t=y+.053,t2=y-.066
   const line=(a,d)=>[sign*.123,a,at(a)+d]
   f.quad(line(t,-.004),line(t2,-.004),line(t2,.016),line(t,.029),seam)
   if(near)f.quad(line(t,.027),line(t2,.012),[sign*.076,t2,at(t2)+.026],[sign*.081,t,at(t)+.046],boot)
  }
  if(near){
   const mid=at(y+.096)
   volume([[y+.07,mid,.113,.048],[y+.099,mid+.008,.082,.034]],trim,.44,6)
   for(const s of [-1,1]){
    tube([s*.07,h,z+.069],[s*.07,y+.05,at(y+.05)+.043],.013,trim,5)
    panel(s*.097,y+.052,at(y+.052)-.016,.01,.01,brushed,slope,-1)
   }
  }
 }
 panel(0,y,end-.005,.266,.146,seam,slope,-1)
 panel(0,y,end-.009,.253,.131,plate,slope,-1)
}
function cargo(f){
 const {volume,tube,near,far,panel}=f
 const a=far?4:near?8:6
 volume([[.734,-.693,.184,.176],[.778,-.698,.221,.193]],rim,.38,a)
 volume([[.765,-.694,.217,.191],[1.066,-.69,.228,.207],[1.124,-.69,.219,.196]],boot,.25,a)
 if(far)return
 volume([[1.031,-.694,.239,.212],[1.061,-.694,.24,.213]],rim,.3,a,0)
 volume([[1.07,-.691,.241,.218],[1.109,-.691,.238,.217],[1.131,-.69,.217,.195]],trim,.28,a)
 panel(0,1.01,-.902,.39,.041,red,0,-1)
 panel(0,1.028,-.913,.057,.102,brushed,0,-1)
 panel(0,1.008,-.916,.036,.045,black,0,-1)
 if(near)tube([-.088,1.142,-.715],[.088,1.142,-.715],.011,black,5)
 for(const s of [-1,1]){
  if(near)tube([s*.079,1.106,-.715],[s*.079,1.147,-.715],.011,black,5)
  tube([s*.216,1.002,-.528],[s*.225,1.002,-.873],.015,red,4)
  if(!near)continue
  tube([s*.165,.646,-.51],[s*.204,.766,-.59],.017,black,5)
  tube([s*.154,.631,-.825],[s*.204,.766,-.84],.017,black,5)
  for(let k=0;k<3;k++)tube([s*.224,.808,-.817+k*.118],[s*.229,.956,-.817+k*.118],.006,trim,4)
  // Two reflective chevrons recessed in the rear of the cargo case.
  for(let j=0;j<2;j++){
   const a=.836+.042*j
   const p=(x,y)=>[s*x,y,-.904-.005*j]
   f.quad(p(.015,a),p(.076,a+.04),p(.121,a+.04),p(.068,a),fade(ivory,.86))
  }
  panel(s*.146,.888,-.901,.039,.112,ivory,0,-1)
  panel(s*.146,.888,-.903,.025,.082,red,0,-1)
 }
}
export function rearBody(f,b){
 if(f.far){
  const row=bodies[b.name]
  f.loft([row[0],row[2],row[4],row[5]],paint,.56,5)
  f.loft([[-.39,.24,.641,.163],[-.141,.24,.602,.125]],trim,.45,5)
 }else side(f,b)
 seat(f,b)
 tail(f,b)
 if(b.box)cargo(f)
}
