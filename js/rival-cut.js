import {RIVALS} from './story.js'

// Actor identity follows the AI slot, not the player's choice of car.
const cast={
 tsubame:{style:1,height:.17,tempo:.95,grip:-.08,skin:[1,.96,.94],cloth:[.016,.045,.115],accent:'#35b1e0'},
 shihu:{style:2,height:.34,tempo:1.12,grip:.17,skin:[1.12,1.21,1.18],cloth:[.30,.018,.022],accent:'#fc5041'},
 kitsune:{style:3,height:.23,tempo:1.21,grip:.06,skin:[1.16,1.36,1.43],cloth:[.014,.013,.022],accent:'#ad96ff'},
 mikado:{style:4,height:.29,tempo:1.03,grip:0,skin:[1,.99,.98],cloth:[.097,.112,.13],accent:'#56c8bd'},
 rusa:{style:5,height:.2,tempo:.92,grip:.08,skin:[.68,.62,.56],cloth:[.044,.086,.045],accent:'#b8ce59'},
 okami:{style:6,height:.14,tempo:1.09,grip:.02,skin:[.82,.78,.72],cloth:[.09,.055,.026],accent:'#ffb73d'}
}
for(const {car,n} of RIVALS){
 if(cast[car])Object.assign(cast[car],{id:car,name:n})
}
export function actor(g){
 return g.pal||g.race?.net?null:cast[g.rv]||null
}
export function mood(g){
 const [a,b]=g.src,lead=b.s-a.s
 const quiet=Math.abs(b.steerA)<.048&&Math.abs(b.beta)<.06&&Math.abs(b.r||0)<.19&&b.brk<.08&&!b.shT&&!b.scr
 const pullingAway=quiet&&lead>4&&b.spd>a.spd+2
 return {quiet,free:quiet&&lead>20&&b.spd>9,pullingAway,
  pressure:!pullingAway&&lead>0&&lead<11?(11-lead)/11:0}
}

const sat=x=>Math.max(0,Math.min(1,x))
// Replay cues depend only on recorded time and position, so seeking and
// switching camera angles cannot randomly restart a gesture.
export function cue(g){
 const replay=g.state==='replay',pn=g.v.panels
 if(!actor(g)||!pn||pn.on<0||pn.busy||pn.seq.some(p=>!p.hidden&&p.t>=0)||pn.fx.some(p=>p.t>=0))return
 if(!replay&&pn.on<1&&g.state!=='coast')return
 if(!replay&&g.state!=='grid'&&g.state!=='coast'&&g.state!=='race')return
 const t=replay?g.pl.t-g.rec.start:g.state==='grid'?g.stT-3.6:g.race.time
 if(t<0)return t>=-2.8&&t<-.22?['start',(t+2.8)/2.58]:null
 if(g.state==='coast'||replay&&g.rec.end-g.pl.t<2.6){
  const u=(replay?2.6+g.pl.t-g.rec.end:g.stT)/2.4
  return u>=0&&u<1?['end',u]:null
 }
 if(t<5)return
 const {pressure,free,quiet,pullingAway}=mood(g)
 const u=((t-5)%(replay?12:24))/(replay?1.65:1.12)
 if(u>=1)return
 if(pressure>.08)return ['chase',u]
 if(free||pullingAway||replay&&quiet)return ['calm',u]
}
const paper='#fffdf3',black='#100f15'
export class RivalCut{
 load(id){
  this.hide()
  if(id===this.id)return
  this.id=id
  if(!cast[id]||typeof Image==='undefined')return
  this.face=new Image()
  this.face.src='data/sel/face_'+id+'.webp'
 }
 hide(){if(this.el&&!this.el.hidden)this.el.hidden=true}
 frame(g){
  const pair=cue(g)
  if(!pair||!this.face?.naturalWidth||this.id!==g.rv)return this.hide()
  if(!this.el){
   const canvas=this.el=document.createElement('canvas')
   canvas.width=720;canvas.height=360
   canvas.style.cssText='position:absolute;pointer-events:none;left:calc(2% + var(--sl));height:auto'
   canvas.setAttribute('aria-hidden','true')
   document.getElementById('c').after(canvas)
  }
  const [kind,u]=pair,film=g.state==='replay'||g.state==='coast',road=g.state==='race'
  const fade=Math.min(sat(u*9),sat((1-u)*8))
  const el=this.el
  el.hidden=false
  el.style.width=film?'min(39%, 78vh)':road?'19%':'29%'
  el.style.top=film?'15%':road?'8%':'30%'
  el.style.left=road?'16%':'calc(2% + var(--sl))'
  el.style.opacity=fade
  el.style.transform='translateX('+(-40*(1-fade)**2)+'%)'
  this.paint(el.getContext('2d'),kind,u)
 }
 paint(c,kind,u){
  const id=this.id,accent=cast[id].accent,start=kind==='start',chase=kind==='chase'
  const t=u*Math.PI,beat=Math.sin(t),swing=Math.sin(2*t),chew=Math.sin(8*t)
  const path=(d,fill,stroke=black,l=5)=>{
   const p=new Path2D(d)
   if(fill){c.fillStyle=fill;c.fill(p)}
   if(stroke){c.lineWidth=l;c.strokeStyle=stroke;c.stroke(p)}
   return p
  }
  const oval=(x,y,w,h,fill,stroke=black,l=4)=>{
   c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2)
   c.fillStyle=fill;c.fill()
   if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}
  }
  const hatch=(x,y,n,dx,dy)=>{
   for(let i=0;i<n;i++)path('M'+(x+7*i)+' '+y+'l'+dx+' '+(dy*(.6+.4*Math.sin(i*.65))),null,black,2)
  }
  const text=(s,x,y,size,color)=>{
   c.font='900 '+size+'px Got, sans-serif';c.fillStyle=color;c.fillText(s,x,y)
  }
  c.clearRect(0,0,720,360);c.save();c.lineJoin='round';c.lineCap='round'
  const shape='M12 50L708 9 643 315 40 351Z'
  path(shape,black,paper,15);c.clip(path(shape,black,black,8))
  // A tight crop of the actual character art over a second, moving insert.
  c.save();c.translate(0,37);c.rotate(-.062)
  const zoom=1.02+beat*(chase?.22:.06)
  c.translate(341+(id==='rusa'?15*swing:0),89);c.scale(zoom,zoom)
  const blink=sat(1-Math.abs(u-(id==='tsubame'&&start?.52:.29))/(id==='tsubame'&&start?.13:.045))
  c.drawImage(this.face,-365,-133,730,256)
  if(blink){
   // Ink lids sweep over the pupils, leaving brows and eyewear intact.
   for(const x of [-148,148]){
    c.save();c.translate(x,24);c.globalAlpha=1
    oval(0,0,84,37,paper,null)
    c.clip()
    c.scale(1,1-.97*blink)
    c.drawImage(this.face,(x+281)*1000/730,120*350/256,168*1000/730,68*350/256,-84,-34,168,68)
    c.restore()
    c.save();c.translate(x,24);c.globalAlpha=blink**2
    path('M-87 -7Q0 19 87 -7Q0 33 -87 -7',black,null)
    c.restore()
   }
  }
  c.restore()
  c.save()
  const insert='M21 240L692 146 650 326 25 361Z'
  c.clip(path(insert,paper,black,15))
  c.fillStyle='#c6c3be';c.fillRect(0,140,720,220)
  if(!this.dots){
   const tile=document.createElement('canvas')
   tile.width=10;tile.height=18
   const d=tile.getContext('2d')
   d.fillStyle=black;d.beginPath();d.arc(2,4,2,0,Math.PI*2);d.moveTo(9,13);d.arc(7,13,2,0,Math.PI*2);d.fill()
   this.dots=c.createPattern(tile,'repeat')
  }
  c.fillStyle=this.dots;c.fillRect(0,140,720,220)
  c.translate(398,268);c.rotate(-.09)
  const fingers=(x,y,angle,glove=false)=>{
   c.save();c.translate(x,y);c.rotate(angle)
   path('M-62 177L-66 35Q-71 -4 -36 -15L36 -15Q80 28 55 148Z',glove?black:paper)
   for(let i=3;i>=0;i--){
    c.save();c.translate(i*30-49,0);c.rotate(.045*(i-1))
    const len=66-(i-1)**2*8+(id==='shihu'?12*Math.sin(8*t-i):0)
    c.scale(1,len/66)
    path('M-15 42L-16 -45Q-14 -71 2 -68Q18 -67 16 -44L14 27',paper)
    path('M-8 -43L-7 -54Q2 -64 10 -53L10 -42Z',id==='shihu'?'#d97e76':'#dedad0',black,2)
    path('M-9 -22l15 2M-8 -17l11 1',null,black,2)
    if(glove)path('M-17 -9L16 -9 15 45 -17 47Z',black,paper,2)
    c.restore()
   }
   path('M-62 82Q-72 41 -95 2Q-106 -25 -84 -21Q-46 -3 -38 32',glove?black:paper)
   hatch(-30,43,6,12,21);c.restore()
  }
  if(chase||id==='mikado'||id==='kitsune'&&start){
   // Knuckles closing on the wheel, or a wrist insert at the start.
   c.rotate(-.22+swing*.13)
   if(chase||id==='mikado'&&!start){
    path('M-380 86Q-70 -147 372 -15',null,black,73)
    path('M-380 86Q-70 -147 372 -15',null,'#555159',43)
    path('M-380 76Q-70 -157 372 -25',null,paper,3)
    fingers(-15,-4-(chase?beat*21:chew*9),.13,id==='kitsune')
    if(chase)hatch(84,-70,8,34,-63)
   }else{
    c.rotate(-.94)
    path('M-86 -240L-58 280 47 268 67 -245Z',id==='kitsune'?black:paper)
    path('M-73 -45L65 -46 60 33 -70 29Z','#88868a')
    if(id==='mikado'){
     for(let k=-60;k<60;k+=10)path('M'+k+' -44v70',null,paper,3)
     oval(-2,-9,47,47,paper);oval(-2,-9,39,39,black)
     for(let j=0;j<12;j++)oval(31*Math.sin(j*Math.PI/6)-2,31*Math.cos(j*Math.PI/6)-9,2,3,paper,null)
     path('M-22 -28L-2 -9 21 -20',null,paper,5)
    }else{
     path('M-54 -38L'+(65+49*beat)+' -38v56H-54Z',black,paper,4)
     path('M-32 -26h78',null,accent,6)
    }
    fingers((id==='kitsune'?73+37*beat:118-33*beat),id==='kitsune'?12:49,-.94,id==='kitsune')
   }
  }else{
   const jaw=id==='shihu'||id==='rusa'?chew*7:0
   c.translate(jaw,4+jaw*.6)
   path('M-197 -175L-157 -9Q-139 44 -25 80Q11 93 46 70L146 -5L181 -172Z',paper)
   path('M-187 -124L-137 1 2 81 -94 44 -159 -1Z',black)
   path('M-20 -105L-39 -49 -14 -39M-1 -44l12 -4',null)
   hatch(-117,-46,7,16,18);hatch(84,-48,6,13,17)
   if(id==='okami')for(let k=-9;k<10;k++)path('M'+(k*9)+' '+(54-Math.abs(k)*3)+'l-4 8',null,black,2)
   if(id==='tsubame'&&start){
    oval(-4,7,37,8+44*beat,black);oval(-5,9+28*beat,21,6,'#a35c5b',null)
    fingers(-62,133-90*beat,-.35)
   }else{
    path('M-66 0Q-22 '+(jaw+9)+' 0 2Q29 '+(jaw-7)+' 55 -7Q-6 21 -66 0',black)
    path('M-29 26q20 7 39 -3',null,black,3)
    if(id==='shihu'&&start)oval(6,6,7+31*beat,5+30*beat,'#efacb3')
    if(id==='rusa'){
     path('M68 -15Q103 2 74 29',null,black,3)
     path('M-29 5q15 16 34 -1',null,'#8c3325',6)
    }
    if(id==='okami'&&start){
     const flick=sat((u-.46)*4)
     // Exhaled smoke drifts towards the open side rather than rising with the hand.
     if(flick>0){
      c.save();c.globalAlpha=beat*.82
      for(let i=0;i<6;i++)path('M16 4q-54 '+(9*i-35)+' -174 -30t-225 '+(-42*flick-i*7),null,'#97979c',3+i)
      c.restore()
     }
     c.translate(24+44*flick,2+21*flick+Math.sin(flick*9)*10)
     c.rotate(.06-.29*flick)
     path('M0 -9H170V8H0Z',paper);path('M0 -9H40V8H0Z','#bd8756')

     if(flick>.38)hatch(160,15+46*flick,3,5,9)
     for(let i=0;i<4;i++){
      const dx=32*Math.sin(i+5*t)
      path('M169 0q'+dx+' -37 7 -51t110 -75',null,'rgba(255,255,249,.82)',5+i*2)
     }
     fingers(48,149-65*sat(u*4),.34)
     path('M42 -8H169V8H42',paper)
     path('M156 -9h16V8h-16Z','#ff5626')
     oval(77,5,13,16,paper,black,3)
    }else if(id==='tsubame')fingers(-124,89-34*beat,-.55)
    else if(id==='kitsune'){
     path('M148 -173Q199 10 128 113L229 122 190 -185Z',black)
     fingers(165+47*beat,76-110*beat,.36,true)
    }else if(id==='shihu')fingers(191,66,.32)
   }
  }
  c.restore()
  path('M18 239L692 145',null,black,9)
  path('M16 247L691 153',null,accent,5)
  c.translate(16,258);c.rotate(-.102)
  path('M0 0H221L194 73H0Z',black)
  path('M13 8H26V65H13Z',accent,null)
  text(cast[id].name,34,53,38,paper)
  c.restore()
 }
}
