// The road packs have separate hubs, a seated rider and a brake-light rig.
// Fit the same family of pressed panels to their shorter (1190 mm) chassis.
// All dimensions here are metres. As in scooter-frame, +Z is forward.
import {chassis,turn,paint,black,trim,chrome,brushed,rim,seam,boot,red,mirror} from './scooter-frame.js'
import {running} from './scooter-running.js'
import {apron,optic} from './scooter-front.js'
import {side,deck} from './scooter-rear.js'

// Six cross sections meet the packed saddle, passenger grab rail and
// taillight. Leave the area around the folded passenger pegs clear.
const flared=[
 [-.944,.654,.762,.091],[-.803,.578,.804,.143],[-.605,.533,.804,.184],
 [-.396,.486,.748,.18],[-.202,.414,.719,.148],[-.064,.489,.685,.101]]
const swept=[
 [-.948,.676,.781,.085],[-.801,.643,.815,.141],[-.637,.557,.816,.182],
 [-.423,.509,.775,.169],[-.234,.423,.718,.154],[-.062,.492,.694,.106]]
// The leg shields bend away from the wheel and meet the existing
// steering bearing, rather than moving the grips out of the rider's hands.
const arc=[
 [.336,.163,.391,.378,.355,.286],[.495,.176,.458,.452,.431,.305],
 [.596,.207,.648,.607,.521,.318],[.7,.211,.606,.579,.506,.3],
 [.793,.207,.556,.531,.461,.285],[.888,.181,.501,.476,.38,.28],
 [.939,.119,.464,.437,.35,.29]]
const wedge=[
 [.332,.165,.392,.378,.34,.285],[.498,.191,.479,.469,.442,.296],
 [.614,.214,.659,.638,.59,.296],[.715,.224,.602,.574,.54,.302],
 [.788,.215,.57,.537,.497,.284],[.891,.174,.496,.479,.432,.267],
 [.939,.126,.446,.416,.376,.275]]

// Map the common geometry to the traffic paint / lighting atlas. Keep
// independent signal lenses. Rear lighting remains original to the pack.
function finish(m,c,r,g,b,round){
 if(m===4)return 'mirror'
 if(m===39)return round?'scope':'gauge'
 if(m===40)return 'film'
 if(m===30)return c?'paint':r>g?'red':'white'
 if(m===33)return 'turnf'
 if(m===34)return g<75?'red':'reflr'
 if(m===38)return r>g*1.5?'red':r>g?'yellow':r>160?'chromed':r>102?'alloy':'caliper'
 if(m===42)return 'rubber'
 return b<24?'gap':b<37?'black':b<48?'mirh':'fins'
}
function roadPanels(near,round){
 const f=chassis(0,near?0:1)
 const b={traffic:true,front:.645,rear:-.545,fr:.225,rr:.225,
  small:false,sport:!round,tour:round,bar:.356,h:.938}
 let limit
 f.forkEnd=()=>{limit=f.vertices()}
 running(f,b)
 steeringHead(f,round)
 deck(f,b)
 side(f,b,round?flared:swept)
 apron(f,b,round?arc:wedge)
 // The sockets tuck into the leg shield along the local body slope.
 const indicator=[227,138,31,0,.3,33]
 const shape=Array.from({length:near?10:6},(_,j)=>{
  const a=j*turn/(near?10:6)
  return [Math.cos(a),Math.sin(a)]
 })
 for(const s of [-1,1]){
  if(round){
   optic(f,s*.149,.79,.551,.032,.056,indicator,shape,{metal:chrome,rake:-.021,tilt:s*.012,sweep:s*.019,depth:.066})
   if(near)f.bead([[s*.029,.862,.513],[s*.041,.774,.572],[s*.044,.695,.619],[s*.015,.629,.654]],.004,brushed,4)
  }else{
   optic(f,s*.184,.782,.553,.021,.035,indicator,shape,{metal:black,rake:-.008,tilt:s*.01,sweep:s*.01,depth:.054})
   if(near){
    const a=[[.019,.703,.625],[.078,.734,.607],[.123,.766,.593]]
    f.bead(a.map(([x,y,z])=>[s*x,y,z]),.007,seam,4)
   }
  }
  if(near){
   f.tube([s*.14,.415,-.302],[s*.188,.391,-.375],.018,trim,6,.016,2)
   f.tube([s*.184,.38,-.403],[s*.185,.39,-.284],.015,brushed,6,.01,3)
   // The black undertray bridges the lamp harness and rear spoiler.
   f.bead([[s*.106,.626,-.941],[s*.134,.604,-.835],[s*.146,.568,-.716]],.012,rim,5)
  }
 }
 // Bridge the low front of the original seat to the under-seat bin.
 f.loft([[-.403,.638,.755,.132],[-.235,.589,.737,.116],[-.117,.57,.704,.109],[-.048,.621,.694,.065]],trim,.55,near?10:5)
 f.volume([[.913,.371,.097,.067],[.9439,.395,.082,.071]],black,.61,near?8:5)
 // Top yoke is part of the moving stem. Leave no untagged interpolation
 // between the steering bearing and the fixed upper shield.
 f.volume([[.9441,.395,.071,.064],[.983,.398,.075,.063]],black,.61,near?8:5)
 f.volume([[.622,-.901,.117,.044],[.676,-.923,.131,.038],[.725,-.927,.087,.042]],trim,.69,near?8:5)
 // Wrap the plate light and complete the raked rear mudflap.
 f.loft([[-.966,.553,.67,.063],[-.893,.558,.659,.088],[-.786,.551,.636,.068]],boot,.53,near?8:4)
 f.panel(0,.474,-.991,.273,.153,seam,.193,-1)
 if(near){
  f.tube([-.098,.765,-.921],[.098,.765,-.921],.016,paint,7,.016,3)
  f.tube([-.108,.641,-.928],[.108,.641,-.928],.009,chrome,6,.009,3)
  f.panel(0,.544,-.999,.068,.009,chrome,.193,-1)
  for(const s of [-1,1]){
   f.tube([s*.106,.528,-.97],[s*.106,.528,-.994],.006,brushed,5,.006,2)
   f.tube([s*.094,.603,-.842],[s*.061,.527,-.978],.011,black,5)
  }
 }
 // The rear cover has a separate tail lip below the pillion. The
 // short rails tuck under the luggage base on the round-light version.
 for(const s of [-1,1]){
  f.tube([s*.123,.746,-.59],[s*.132,.822,-.767],.017,rim,near?7:4)
 }
 if(round)caseShell(f)
 else{
  // Split passenger rails angled away from the raised pillion.
  for(const s of [-1,1]){
   const rail=[[s*.124,.782,-.589],[s*.149,.826,-.73],[s*.135,.841,-.87],[s*.098,.863,-.946]]
   f.bead(rail,.018,trim,near?7:4,3)
   f.tube([s*.103,.769,-.853],rail[2],.018,seam,near?6:3)
   if(near)f.bead(rail.slice(1).map(([x,y,z])=>[x+s*.016,y+.006,z]),.005,brushed,4)
  }
 }
 return {...f.finalize(),limit}
}

// A curved case with a rain lip and a wraparound reflector. The lid is
// body-coloured but the recessed base and latch are not painted.
function caseShell(f){
 const {volume,tube,panel,near,bead}=f
 const n=near?16:8
 volume([[.834,-.796,.142,.148],[.876,-.789,.193,.187]],black,.48,near?8:6)
 volume([[.869,-.778,.167,.155],[.898,-.776,.202,.187],
  [1.005,-.771,.222,.193],[1.036,-.771,.218,.192]],trim,.54,n)
 const wrap=(y,w,d)=>[y,-.773,w,d]
 volume([wrap(.988,.222,.193),wrap(1.009,.224,.197),wrap(1.036,.222,.196)],red,.53,n,0)
 volume([wrap(1.036,.224,.197),wrap(1.053,.224,.196)],black,.53,n,0)
 volume([wrap(1.053,.222,.195),wrap(1.104,.203,.179),wrap(1.133,.134,.127)],paint,.54,n)
 panel(0,1.023,-.971,.069,.092,black,0,-1)
 if(near){
  panel(0,1.022,-.973,.054,.071,brushed,0,-1)
  panel(0,1.024,-.976,.046,.043,trim,0,-1)
  panel(0,1.025,-.978,.023,.008,seam,0,-1)
  bead([[-.121,1.103,-.887],[-.069,1.129,-.879],[.069,1.129,-.879],[.121,1.103,-.887]],.009,trim,5)
  for(const s of [-1,1]){
   tube([s*.101,.789,-.887],[s*.152,.867,-.852],.014,brushed,5)
   tube([s*.118,.759,-.669],[s*.143,.863,-.685],.014,rim,5)
   tube([s*.047,1.022,-.965],[s*.139,1.022,-.948],.005,chrome,4)
  }
 }
}

// A round light grows out of the delivery bike's pressed housing.
// The street bike has a shallow nose and a curved smoked deflector.
// Both steer about the original bearing, carrying the two hand controls.
// Keep every vertex above the rigid yoke split in the traffic shader.
function steeringHead(f,round){
 const {volume,lathe,bead,cap,near,tube,skin}=f
 const lip=[81,88,89,0,.23,39],smoked=[53,59,63,0,.12,40]
 const n=near?12:7
 if(round){
  volume([[.953,.397,.08,.069],[.998,.404,.168,.093],[1.053,.404,.18,.095],
   [1.097,.416,.111,.071]],paint,.65,n)
  // Return the top of the lamp seat to a narrower throat under the bezel.
  f.loft([[.413,.961,1.101,.072],[.467,.95,1.119,.095],[.503,.959,1.111,.079]],paint,.92,n,0)
 }else{
  volume([[.952,.384,.084,.056],[.997,.369,.16,.061],[1.04,.367,.187,.061],
   [1.075,.352,.145,.044]],black,.52,n)
  // Front cowl folds over the yoke. The screen supports meet the
  // screen at a common sampled contour so neither end sticks out.
  const belt=(l,y,z,slope,curve)=>[-1,-.65,0,.65,1].map(i=>[l*i,y+Math.abs(i)*slope,z-curve*Math.abs(i)**1.65])
  const bottom=belt(.088,.955,.451,.011,.044)
  const nose=belt(.179,1.005,.503,.023,.088)
  const shoulder=belt(.159,1.067,.468,-.011,.059)
  const rear=row=>row.map(([x,y,z])=>[x*.97,y-.003,z-.041])
  skin([bottom,nose,shoulder],paint)
  skin([rear(bottom),bottom],black)
  skin([shoulder,rear(shoulder)],trim)
  for(const i of [0,4]){
   const side=[bottom[i],nose[i],shoulder[i]]
   skin([side,rear(side)],paint)
  }
  const screen=[belt(.126,1.044,.491,.003,.051),belt(.139,1.097,.463,-.015,.05),
    belt(.128,1.156,.402,-.022,.045)]
  skin(screen,smoked)
  if(near){
   bead([screen[0][0],screen[1][0],...screen[2],screen[1][4],screen[0][4]],.004,black,4)
   bead([[-.117,1.027,.468],[0,1.006,.508],[.117,1.027,.468]],.004,brushed,5)
   for(const i of [1,3]){
    const anchor=screen[1][i]
    const [x,y,z]=anchor
    tube([x,1.019,.416],[x,y,z-.004],.009,trim,5)
    tube([x,y,z-.01],[x,y,z+.008],.008,brushed,6,.006,2)
   }
  }
 }
 const w=round?.09:.117
 volume([[.991,.339,w*.89,.04],[1.051,.335,w*1.16,.046,.009],
  [1.102,.357,w,.037,.007]],boot,round?.76:.51,near?10:5)
 if(near){
  const frame=Array.from({length:round?12:10},(_,i)=>{
   const t=turn*i/(round?12:10),e=round?.82:.54
   return [Math.sign(Math.cos(t))*Math.pow(Math.abs(Math.cos(t)),e),
    Math.sign(Math.sin(t))*Math.pow(Math.abs(Math.sin(t)),e)]
  })
  optic(f,0,1.067,.281,w,.041,lip,frame,{dir:-1,rake:.022,depth:.049,metal:round?brushed:trim})
 }
 for(const s of [-1,1]){
  const at=(x,y,z)=>[s*x,y,z]
  if(near){
   lathe(at(.135,1.032,.357),at(.224,1.046,.334),
    [[0,.032],[.51,.036],[.89,.033],[1,.025]],boot,7)
   tube(at(.189,1.052,.313),at(.19,1.053,.304),.012,s<0?red:brushed,6,.01,2)
   tube(at(.216,1.047,.336),at(.223,1.048,.334),.032,trim,6)
  }
  const lensY=round?1.244:1.236,span=round?.287:.283
  const path=[at(.17,1.047,.354),at(.184,1.129,.367),at(span-.019,lensY-.028,.33)]
  if(near){
   tube(path[0],at(.178,1.099,.362),.017,trim,6,.011)
   bead(path,.0075,round?brushed:black,5)
  }else tube(path[0],path[2],.008,round?brushed:black,4)
  // A continuous lip follows the tilt of the mirror. The glass sits
  // inside it and is slightly toed in, not perpendicular to the road.
  const contour=round||!near?Array.from({length:near?12:6},(_,i)=>{
   const a=turn*i/(near?12:6)
   return [Math.cos(a),Math.sin(a)]
  }):[[-1,.17],[-.77,.56],[-.13,.81],[.66,.88],[.95,.74],[1,.43],[.83,-.39],[.59,-.64],[-.17,-.83],[-.8,-.52]]
  const face=(r,d)=>contour.map(([x,y])=>at(span+(round?.055:.076)*x*r,
   lensY+((round?.055:.052)*y+(round?.005:.022)*x)*r,.323+d-.019*x*r))
  const back=face(1,-.016),glass=face(.86,-.017)
  skin(near?[face(.085,.034),face(.64,.026),face(1,.001),back]:
   [face(.71,.016),back],round?brushed:boot,true,null,1)
  skin([back,glass],black,true)
  cap(s<0?glass.reverse():glass,mirror)
 }
}

// Keep the grips, lever seats, instrument switches and brake blades,
// along with the original seat, rear bulbs and license plate. Replace
// the cast cowl and the old mirror assemblies as complete components.
function keep(mat,x,y,z){
 if(mat==='plate'||mat==='leather'||mat==='taill'||mat==='turnr')return true
 if(mat==='paint'||mat==='mirror'||mat==='chrome'||mat==='turnf'||mat==='headp'||mat==='film')return false
 if(x>0)return y>.944&&y<1.08&&z>.09&&x<.39
 if(mat==='black')return x<-.922&&y>.401&&y<.70&&(z<.056||y>.49)
 if(mat==='metal')return x<-.91
 if(mat==='rubber')return x<-.75&&y>.54
 if(mat==='mirh')return x<-.764&&y>.50&&y<.705||x<-.91&&y<.532
 return x<-.95&&y<.572
}

// Hand the new panels to the chassis compiler. The packed atlas has
// +X forward, +Z to the right. Swapping X/Z also reverses winding.
// Bit 8 is the unsprung fork. Bit 7 is reserved for steering columns.
export function roadShell(round,near,point,tri){
 const {p,c,n,i,limit}=roadPanels(near,round)
 let first
 for(let k=0;k<p.length;k+=4){
  const mat=finish(p[k+3],c[k+3],c[k],c[k+1],c[k+2],round)
  const v=point([p[k+2]*.0001,p[k+1]*.0001,p[k]*.0001],
   [n[k+2],n[k+1],n[k]],mat,p[k+3]===30&&c[k]<200?98:122,k<limit*4?256:0)
  if(!k)first=v
 }
 for(let j=0;j<i.length;j+=3)tri.push(first+i[j],first+i[j+2],first+i[j+1])
}
export function chassisCut(g,mats,l){
 const p=g.attributes.position,a=g.index.array,cut=[]
 for(let k=0;k<l.frame;k+=3){
  const i=a[k],j=a[k+1],h=a[k+2]
  const x=(p.getX(i)+p.getX(j)+p.getX(h))*l.sc/3,y=(p.getY(i)+p.getY(j)+p.getY(h))*l.sc/3
  const z=Math.abs(p.getZ(i)+p.getZ(j)+p.getZ(h))*l.sc/3
  if(keep(mats[p.getW(i)],x,y,z))cut.push(i,j,h)
 }
 return cut
}
