// Taiwanese step-throughs, in metres. +Z faces the shop, the number
// plate faces the road. All trims share the original street instance,
// paint, sun mask, AO, wet reflections and contact shadow. Build once
// per design, not once per parking space.
const TAU=2*Math.PI
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)}
const pow=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p)
const paint=[255,255,255,1,.24],shade=[182,186,197,1,.3],pin=[235,232,218,0,.38]
const ink=[21,23,29,0,.62],rubber=[23,24,28,0,.85],caseGrey=[52,56,62,0,.55]
const alloy=[161,168,170,0,.36,38],steel=[103,110,117,0,.4,38],bright=[209,214,210,0,.22,38]
const red=[218,36,38,0,.21,34],amber=[255,142,40,0,.2,33],glass=[215,229,230,0,.18,33]
const plate=[255,255,255,10,.62,8],mirror=[142,165,183,0,.1,4]
const cache=new Map()
export function parkedScooters(kind){
 if(!/^sc[ABC]$/.test(kind))return null
 if(!cache.has(kind))cache.set(kind,[build(kind,0),build(kind,1),build(kind,2)])
 return cache.get(kind)
}

// The original atlas has eight plate variants. Parked types are batched
// separately, so their instance IDs are unrelated even in the same row.
// Choose the least crowded nearby variant once at load time. A stationary
// prop has no walking phase, leaving that texel free for this index.
export function numberScooters(rows,pa){
 const grid=new Map(),gap=new Float32Array(8);
 const key=(x,z)=>x*65536+z;
 for(const [a,n] of rows)for(let i=a;i<a+n;i++){
  const j=i*8,x=pa[j],z=pa[j+2],u=Math.floor(x/8),v=Math.floor(z/8);
  if(pa[j+4]>.1)continue;
  gap.fill(64);
  for(let m=u-1;m<=u+1;m++)for(let l=v-1;l<=v+1;l++){
   const slots=grid.get(key(m,l));
   if(!slots)continue;
   for(const p of slots){
    const d=(x-pa[p])**2+(z-pa[p+2])**2,k=pa[p+6];
    if(d<gap[k])gap[k]=d;
   }
  }
  let best=(i*5+u+v)&7;
  for(let k=0;k<8;k++)if(gap[k]>gap[best])best=k;
  pa[j+6]=best;
  const cell=key(u,v);
  if(!grid.has(cell))grid.set(cell,[]);
  grid.get(cell).push(j);
 }
}

function build(kind,level){
 const near=level===0,far=level===2,retro=kind==='scB',box=kind==='scC'
 const rings=near?12:far?5:8
 const p=[],n=[],c=[],u=[],i=[]
 // Just off vertical on the side stand. Apply the same rigid roll to
 // the paint and its normals. The stand and contact patches stay down.
 const lean=box?.042:retro?.088:.071,cs=Math.cos(lean),sn=Math.sin(lean)
 const vertex=([x,y,z],[a,b,d],m,s=.5,t=.5)=>{
  const k=p.length/4
  p.push(Math.round((cs*x-sn*y)*10000),Math.max(0,Math.round((sn*x+cs*y)*10000)),Math.round(z*10000),m[5]||30)
  n.push(Math.round((cs*a-sn*b)*127),Math.round((sn*a+cs*b)*127),Math.round(d*127),Math.round(m[4]*127))
  c.push(m[0],m[1],m[2],m[3])
  u.push(Math.round(s*32000),Math.round(t*32000))
  return k
 }
 const face=(a,b,d,e,m)=>{
  const normal=unit(cross(sub(b,a),sub(d,a)))
  const x=vertex(a,normal,m,0,0),y=vertex(b,normal,m,1,0),z=vertex(d,normal,m,1,1),w=vertex(e,normal,m,0,1)
  i.push(x,y,z,x,z,w)
 }
 const cap=(ring,normal,m,flip)=>{
  const start=p.length/4
  for(const v of ring)vertex(v,normal,m)
  for(let j=1;j<ring.length-1;j++)i.push(start,start+j+(flip?1:0),start+j+(flip?0:1))
 }
 const shell=(rows,m,closed=true,ends=false)=>{
  const count=rows[0].length,start=p.length/4,last=rows.length-1
  for(let k=0;k<=last;k++){
   const line=rows[k],front=rows[Math.min(last,k+1)],back=rows[Math.max(0,k-1)]
   for(let j=0;j<count;j++){
    const lo=closed?(j+count-1)%count:Math.max(0,j-1),hi=closed?(j+1)%count:Math.min(count-1,j+1)
    const normal=unit(cross(sub(line[hi],line[lo]),sub(front[j],back[j])))
    const at=vertex(line[j],normal,m,j/(count-1),k/last)
    if(k&&(closed||j)){
     const prev=j?at-1:at+count-1
     i.push(prev-count,at-count,at,prev-count,at,prev)
    }
   }
  }
  if(ends){
   const normal=t=>unit(cross(sub(t[1],t[0]),sub(t[2],t[0])))
   cap(rows[0],normal(rows[0]).map(v=>-v),m,true)
   cap(rows[last],normal(rows[last]),m,false)
  }
  return start
 }
 // Each section is [height, centre z, half width, fore-aft radius].
 function body(sections,m,square=.57,x=0,sides=rings){
  const rows=sections.map(([y,z,w,r])=>Array.from({length:sides},(_,j)=>{
   const t=TAU*(j+(sides%4===0?.5:0))/sides
   return [x+w*pow(Math.cos(t),square),y,z-r*pow(Math.sin(t),square)]
  }))
  shell(rows,m,true,true)
 }
 function tube(a,b,r,m,segments=near?6:4,endRadius=r,seal=false){
  const axis=unit(sub(b,a)),v=unit(cross(axis,Math.abs(axis[0])>.87?[0,1,0]:[1,0,0])),w=cross(axis,v)
  const ring=(centre,radius)=>Array.from({length:segments},(_,k)=>{
   const t=TAU*k/segments
   return centre.map((value,j)=>value+radius*(v[j]*Math.cos(t)+w[j]*Math.sin(t)))
  })
  shell([ring(a,r),ring(b,endRadius)],m,true,seal)
 }
 const panel=(x,y,z,w,h,m,front=true,slope=0)=>{
  const a=front?w*.5:-w*.5,b=h*.5,k=b*slope
  face([x-a,y-b,z-k],[x+a,y-b,z-k],[x+a,y+b,z+k],[x-a,y+b,z+k],m)
 }
 // Inset lamps with a wrapped reflector. The near shell meets the
 // body, widening at the back so the light reads from the side too.
 function lamp(x,y,z,w,h,m,front=true,drop=0,sweep=0,taper=.64){
  const d=front?1:-1
  const shape=(a,b,f)=>{
   const q=(u,v)=>[x+d*u*w*a*.5*(v<0?taper:1),y+v*h*a*.5+drop*u*a,z+d*(f-sweep*u*a)+b*v]
   return [q(-1,-1),q(1,-1),q(1,1),q(-1,1)]
  }
  const rim=shape(1.17,.004,-.004),glass=shape(1,.004,.007)
  const mount=shape(1.08,0,-.09)
  for(let i=0;i<4;i++){
   const k=(i+1)%4
   if(near)face(mount[i],mount[k],rim[k],rim[i],ink)
   face(rim[i],rim[k],glass[k],glass[i],caseGrey)
  }
  face(...glass,m)
 }
 const rim=near?20:far?8:12
 const tyre=retro?.232:.247,back=-.655,front=.618
 function wheel(z){
  // Keep the tyre's rounded crown. Only the middle and distant
  // wheels use the shared street shader's spoke impression.
  const shape=near?[[-.048,.68],[-.054,.84],[-.038,.965],[0,1],[.038,.965],[.054,.84],[.048,.68]]:
   far?[[-.052,1],[.052,1]]:[[-.052,.93],[0,1],[.052,.93]]
  const ring=(x,r)=>Array.from({length:rim},(_,j)=>{
   const a=j*TAU/rim
   return [x,tyre+r*Math.cos(a),z+r*Math.sin(a)]
  })
  shell(shape.map(([x,r])=>ring(x,tyre*r)),rubber)
  for(const s of [-1,1]){
   if(!near){
    const col=[119,182,retro?176:box?96:145,0,.55,35]
    const start=p.length/4
    for(const v of ring(s*.052,tyre*(far?1:.93)))vertex(v,[s,0,0],col,.5+(v[2]-z)/tyre*.5,.5+(v[1]-tyre)/tyre*.5)
    for(let j=1;j<rim-1;j++)i.push(start,start+j+(s<0?1:0),start+j+(s<0?0:1))
    continue
   }
   const r=tyre*.68
   const a=ring(s*.048,r),b=ring(s*.048,r-.016)
   for(let j=0;j<rim;j++){
    const k=(j+1)%rim
    if(s>0)face(a[j],a[k],b[k],b[j],alloy)
    else face(a[k],a[j],b[j],b[k],alloy)
   }
   const spokes=retro?7:5
   for(let k=0;k<spokes;k++){
    const t=k*TAU/spokes+.5
    const q=(a,l)=>[s*.032,tyre+l*Math.cos(a),z+l*Math.sin(a)]
    const V=[q(t-.26,.038),q(t+.14,r-.008),q(t+.31,r-.008),q(t+.35,.038)]
    face(...(s<0?V.reverse():V),retro?alloy:steel)
   }
  }
  if(near){
   tube([-.048,tyre,z],[.048,tyre,z],tyre*.624,steel,rim)
   tube([-.08,tyre,z],[.08,tyre,z],.047,caseGrey,10,.047,true)
   tube([-.081,tyre,z],[.081,tyre,z],.023,alloy,8,.023,true)
   if(z>0){
    tube([.041,tyre,z],[.049,tyre,z],.097,alloy,16,.097,true)
    tube([.058,tyre+.049,z-.088],[.058,tyre+.095,z-.04],.029,[165,69,42,0,.36],6,.029,true)
   }
  }
 }
 wheel(back);wheel(front)
 const seat=retro?[77,55,48,0,.65]:[35,35,40,0,.69]
 const tail=retro?-.912:-.927
 // Raised saddle, underseat storage and the return crease over the belt.
 body(far?[[.32,-.34,.134,.31],[.68,-.481,.212,.405],[.76,-.46,.173,.398]]:
  [[.295,-.308,.128,.256],[.414,-.382,.181,.33],[.552,-.481,.217,.38],
   [.648,-.494,.232,.417],[.705,-.489,.22,.416],[.748,-.452,.197,.39]],paint,retro?.93:box?.47:.65)
 body(far?[[.717,-.463,.205,.418],[.81,-.467,.181,.375]]:
  [[.715,-.465,.199,.407],[.759,-.455,.208,.402],[.819,-.46,.183,.36],[.833,-.462,.151,.322]],seat,.67)
 if(!far){
  // Tapered rear passenger rise and piping at the saddle hem.
  body([[.803,-.653,.184,.211],[.862,-.655,.156,.17],[.873,-.646,.127,.127]],seat,.71)
  body([[.704,-.468,.209,.414],[.727,-.468,.208,.41]],ink,.64)
  body([[.312,-.324,.146,.287],[.41,-.379,.197,.34]],caseGrey,.72)
  body([[.277,.088,.164,.282],[.349,.092,.188,.267]],shade,.47)
  // A second colour follows the crease in the rear cover. Fill the
  // lower return behind the foot peg instead of pin-striping thin air.
  for(const j of [-1,1]){
   const curve=retro?[[.173,.495,-.23],[.216,.51,-.47],[.203,.56,-.681],[.164,.617,-.766]]:
    [[.182,.53,-.18],[.213,.526,-.37],[.226,.574,-.60],[.194,.662,-.80]]
   const pts=curve.map(([a,y,z])=>[a*j,y,z])
   const edge=pts.map(([x,y,z],b)=>[x-j*(b===0?.006:.013),y-[.005,.08,.052,.005][b],z+.022])
   shell(j===1?[pts,edge]:[edge,pts],retro?shade:caseGrey,false)
   if(near){
    const stripe=pts.map(([x,y,z])=>[x+j*.002,y+.013,z-.006])
    shell(j===1?[stripe,pts]:[pts,stripe],retro?bright:pin,false)
    tube([j*.215,.643,-.548],[j*.219,.653,-.416],.006,retro?bright:steel,5)
   }
  }
 }
 body([[.308,.086,.178,.295],[.369,.089,.184,.284]],rubber,.39)
 // Leg shield and footwell, separate from the fork, never a flat slab.
 const shellZ=retro?.434:.449
 body(far?[[.315,.278,.158,.109],[.826,.437,.214,.177],[.89,.412,.14,.116]]:
  [[.304,.288,.141,.106],[.467,.371,.191,.117],[.66,.451,.218,.186],
   [.805,shellZ,retro?.207:.226,.192],[.894,.408,.159,.114]],paint,retro?.77:.54)
 if(!far){
  body([[.375,.26,.177,.032],[.686,.286,.208,.068],[.846,.305,.176,.076]],caseGrey,.57)
  if(near){
   // Opening and hook on the inner apron, rubber foot strips below.
   body([[.525,.23,.12,.042],[.624,.222,.143,.055]],ink,.56,0,8)
   tube([0,.746,.237],[0,.713,.18],.009,steel)
   tube([0,.713,.18],[0,.740,.177],.009,steel)
   for(const j of [-1,1])for(let q=0;q<3;q++){
    const x=j*(.048+.033*q)
    tube([x,.37,.215],[x,.37,-.073],.006,caseGrey,4)
   }
  }
  body([[.782,.397,.127,.106],[1.005,.366,.086,.067]],caseGrey,.66)
  for(const s of [-1,1]){
   tube([s*.079,tyre,front],[s*.079,.505,.54],.026,steel)
   tube([s*.079,.49,.547],[s*.079,.783,.46],.017,bright)
  }
  // Front mudguard follows the tyre far enough to read above the tread.
  const guard=[-.092,0,.092].map(x=>Array.from({length:near?11:6},(_,j)=>{
   const t=-1.17+2.34*j/(near?10:5),r=tyre+.052-.036*Math.abs(x)/.092
   return [x,tyre+r*Math.cos(t),front+r*Math.sin(t)]
  }))
  shell(guard,retro?paint:ink,false)
 }
 // Cowling, headlight and indicators.
 const h=retro?1.048:box?1.036:1.016
 body([[h-.085,.379,.125,.079],[h,.402,box?.223:.198,.114],[h+.078,.381,.133,.078]],paint,retro?.92:.53,0,far?5:8)
 if(far){
  panel(0,retro||box?h:.71,retro||box?.529:.648,retro?.14:.245,.098,glass,true,.03)
 }else if(retro){
  const cnt=near?12:8
  tube([0,h,.448],[0,h,.53],.091,caseGrey,cnt,.095)
  tube([0,h,.53],[0,h,.549],.095,bright,cnt,.086)
  tube([0,h,.549],[0,h,.556],.086,ink,cnt,.077)
  tube([0,h,.556],[0,h,.574],.077,[185,208,212,0,.21,38],cnt,.063,true)
  if(near)for(let i=-2;i<=2;i++){
   const k=.013*i,r=Math.sqrt(.053*.053-k*k)
   tube([-r,h+k,.575],[r,h+k,.575],.0021,glass,4)
  }
 }else if(box){
  lamp(0,h,.539,.247,.091,glass,true,0,0,.85)
  for(let j=-1;j<=1;j++)panel(0,.70+j*.027,.652,.15,.016,ink,true,.06)
 }else{
  for(const j of [-1,1]){
   lamp(j*.072,.727,.651,.119,.080,glass,true,.021*j,.015*j,.73)
   // Raised ridge between the swept lights and the wing of the apron.
   if(near){
    const a=[j*.016,.801,.649],b=[j*.151,.845,.547],c=[j*.127,.805,.622]
    face(a,b,c,[j*.025,.773,.648],shade)
    tube([j*.023,.876,.502],[j*.151,.838,.562],.005,pin,5)
   }
  }
  panel(0,.784,.652,.032,.039,ink,true,-.19)
  if(near)panel(0,.786,.656,.021,.016,bright,true,-.19)
 }
 for(const s of [-1,1]){
  const width=retro?.324:.337
  tube([s*.12,h,.387],[s*width,h-.017,.315],.025,ink,near?8:4,.022,near)
  if(!far){
   tube([s*.156,h+.012,.383],[s*.281,h+.206,.34],.009,steel,5)
   body([[h+.167,.335,.038,.019],[h+.213,.335,.083,.03],[h+.249,.336,.055,.022]],ink,.72,s*.28,near?8:5)
   panel(s*.28,h+.209,.302,.114,.052,mirror,false,.03)
   if(near)lamp(s*.159,retro?.779:.709,retro?.594:.628,.043,.088,amber,true,s*.016,s*.016,.82)
   else panel(s*.159,retro?.779:.709,.618,.045,.085,amber)
   if(near){
    tube([s*.187,h-.019,.41],[s*.311,h-.046,.391],.008,bright,5)
    tube([s*.214,h-.004,.36],[s*.224,h-.006,.355],.029,caseGrey,8)
    tube([s*.186,h+.021,.401],[s*.22,h+.048,.418],.013,caseGrey,5)
    tube([s*.22,h+.048,.418],[s*.302,h+.027,.389],.016,ink,6,.011,true)
    tube([s*.155,.762,-.77],[s*.168,.813,-.902],.016,steel)
    tube([s*.142,.356,.257],[s*.142,.356,-.05],.018,caseGrey)
    // Rear coil, foot peg, side rub strip.
    tube([s*.124,.296,back],[s*.141,.559,-.554],.023,steel)
    for(let k=0;k<4;k++)tube([s*.13,.343+k*.033,back+.018+k*.01],[s*.13,.355+k*.033,back+.022+k*.01],.032,ink,5)
    tube([s*.171,.359,-.161],[s*.218,.345,-.295],.017,steel,6)
   }
  }else{
   tube([s*.158,h,.383],[s*.27,h+.18,.333],.018,ink,3,.033)
  }
 }
 // Belt drive, asymmetric muffler, heat shield and a real exhaust opening.
 if(!far){
  tube([-.112,.272,-.19],[-.112,.253,-.739],.09,caseGrey,near?10:6,.078,true)
  tube([.144,.237,-.401],[.144,.353,-.868],.054,ink,near?12:6,.069,true)
  tube([.179,.253,-.466],[.179,.358,-.837],.045,alloy,near?8:4,.051,true)
  if(near){
   tube([.143,.348,-.859],[.143,.363,-.896],.036,steel,10)
   tube([.143,.36,-.893],[.143,.366,-.898],.024,ink,10,.025,true)
   tube([-.188,.312,-.175],[-.294,.023,-.264],.012,steel)
   tube([-.301,.027,-.295],[-.301,.027,-.208],.011,ink)
   for(let j=0;j<4;j++)tube([-.137,.307-j*.018,-.608],[-.179,.311-j*.018,-.532],.006,steel,4)
   tube([-.172,.808,-.902],[.172,.808,-.902],.016,steel)
   body([[h-.021,.313,.078,.039],[h+.036,.323,.113,.065],[h+.066,.345,.082,.052]],ink,.64,0,8)
   panel(0,h+.029,.253,.154,.059,steel,false,.56)
   panel(0,h+.029,.251,.141,.048,[57,70,82,0,.23],false,.56)
   for(let j=-2;j<=2;j++){
    const z=.244-.005*j*j,y=h+.026-.005*j*j
    panel(.021*j,y,z,.008,.006,j===2?red:pin,false,.55)
   }
   tube([0,h+.004,.227],[.015,h+.036,.244],.003,red,4)
  }
 }
 // Rear lamp assembly and a tilted bracket with a stable, per-space plate.
 const rearZ=tail-.012
 body([[.282,-.934,.066,.026],[.634,-.869,.155,.064]],ink,.62,0,far?4:6)
 if(far){
  panel(0,.65,rearZ,.316,.124,ink,false,.055)
  panel(0,.654,rearZ-.005,.226,.096,red,false,.055)
 }else{
  body([[.573,-.836,.108,.044],[.649,-.858,.192,.052],[.70,-.858,.162,.043]],caseGrey,.48,0,8)
  if(retro)lamp(0,.664,rearZ,.187,.084,red,false,0,0,.896)
  else for(const s of [-1,1])lamp(s*.054,.649,rearZ,.105,.067,red,false,-s*.019,s*.013,.83)
 }
 for(const s of [-1,1]){
  if(near)lamp(s*.143,.673,rearZ+.029,.049,.064,amber,false,-s*.010,s*.017,.82)
  else panel(s*.138,.657,rearZ,.049,.069,amber,false,.055)
 }
 panel(0,.466,-.968,.27,.153,ink,false,.196)
 panel(0,.466,-.972,.26,.14,plate,false,.196)
 if(!far)panel(0,.342,-.967,.093,.028,red,false,.15)
 if(near){
  tube([-.129,.545,-.913],[.129,.545,-.913],.015,caseGrey,6)
  for(const s of [-1,1]){
   tube([s*.101,.51,-.959],[s*.101,.532,-.913],.013,caseGrey,5)
   panel(s*.101,.521,-.964,.012,.011,steel,false)
  }
 }
 if(box){
  body([[.805,-.799,.133,.154],[.869,-.809,.198,.178]],caseGrey,.4,0,far?4:8)
  body([[.87,-.804,.195,.168],[1.068,-.803,.207,.186],[1.15,-.802,.193,.172]],ink,.40,0,far?4:8)
  panel(0,1.061,-.996,.351,.053,red,false)
  if(!far){
   body([[1.072,-.803,.215,.19],[1.088,-.803,.214,.19]],caseGrey,.38,0,8)
   panel(0,1.04,-.998,.066,.067,steel,false)
   panel(0,1.046,-1,.04,.024,ink,false)
  }
 }else if(retro&&!far){
  // Wire basket with an open top. No transparent surfaces or second draw.
  for(const y of [.61,.725,.851]){
   tube([-.186,y,.814],[.186,y,.814],.008,caseGrey,4)
   for(const s of [-1,1])tube([s*.186,y,.561],[s*.186,y,.814],.007,caseGrey,4)
  }
  for(let j=-3;j<=3;j++)tube([j*.06,.60,.77],[j*.061,.858,.814],.006,caseGrey,4)
  if(near)for(const x of [-.186,.186])for(let k=0;k<4;k++)tube([x,.604,.619+k*.047],[x,.858,.619+k*.061],.005,caseGrey,4)
  face([-.19,.6,.575],[-.19,.6,.782],[.19,.6,.782],[.19,.6,.575],ink)
 }
 return {sc:.0001,p:new Int16Array(p),n:new Int8Array(n),c:new Uint8Array(c),u:new Int16Array(u),g:new Uint8Array(p.length),i:new Uint16Array(i)}
}
