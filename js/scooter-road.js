// The road packs have separate hubs, a seated rider and a brake-light rig.
// Fit the same family of pressed panels to their shorter (1190 mm) chassis.
// All dimensions here are metres. As in scooter-frame, +Z is forward.
import {chassis,turn,paint,black,trim,chrome,brushed,rim,seam,boot,red} from './scooter-frame.js'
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
 [.942,.119,.464,.437,.35,.29]]
const wedge=[
 [.332,.165,.392,.378,.34,.285],[.498,.191,.479,.469,.442,.296],
 [.614,.214,.659,.638,.59,.296],[.715,.224,.602,.574,.54,.302],
 [.788,.215,.57,.537,.497,.284],[.891,.174,.496,.479,.432,.267],
 [.939,.126,.446,.416,.376,.275]]

// Map the common geometry to the traffic paint / lighting atlas. Keep
// independent signal lenses. Rear lighting remains original to the pack.
function finish(m,c,r,g,b){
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
 f.volume([[.913,.371,.097,.067],[.941,.396,.08,.065]],black,.61,near?8:5)
 // Top yoke is part of the moving stem. Leave no untagged interpolation
 // between the steering bearing and the fixed upper shield.
 f.volume([[.946,.395,.071,.064],[.983,.398,.075,.063]],black,.61,near?8:5)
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
  if(near)for(const s of [-1,1]){
   f.tube([s*.074,.96,.46],[s*.096,1.132,.369],.008,trim,5)
   f.tube([s*.085,1.038,.435],[s*.085,1.039,.451],.009,brushed,6,.008,2)
  }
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

// The packs retain the seat, controls, tinted windscreen, rear bulbs,
// license plate and articulated rider. Each is separate from the new
// panels. Select complete pieces using the pack's material and bounds.
function keep(mat,x,y,z){
 if(mat==='plate'||mat==='leather'||mat==='taill'||mat==='turnr'||
    mat==='film'||mat==='mirror'||mat==='chrome')return true
 if(mat==='turnf'||mat==='headp')return false
 if(mat==='paint')return x>0&&y>.944
 // Old windscreen stays straddled the fork joint. Keep the narrow gauge
 // face and controls. The new windscreen stays pivot with the bars.
 if(x>0)return y>.944&&(mat!=='black'||x<.372||z<.052||z>.138)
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
  const mat=finish(p[k+3],c[k+3],c[k],c[k+1],c[k+2])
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
