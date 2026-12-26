import {handProfile} from './hand-style.js'
import {RIVALS} from './story.js'

// Actor identity follows the AI slot, not the player's choice of car.
const cast={
 tsubame:{height:.17,tempo:.95,grip:-.08,accent:'#35b1e0'},
 shihu:{height:.34,tempo:1.12,grip:.17,accent:'#fc5041'},
 kitsune:{height:.23,tempo:1.21,grip:.06,accent:'#ad96ff'},
 mikado:{height:.29,tempo:1.03,grip:0,accent:'#56c8bd'},
 rusa:{height:.2,tempo:.92,grip:.08,accent:'#b8ce59'},
 okami:{height:.14,tempo:1.09,grip:.02,accent:'#ffb73d'}
}
for(const {car,n} of RIVALS){
 if(cast[car])Object.assign(cast[car],handProfile(car),{id:car,name:n})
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
 const inside=g.state==='replay'?g.rin:g.state==='grid'&&g.cam?.mode==='cockpit'
 if(inside&&g.v.reflection?.active)return
 if(g.state==='race')return
 const replay=g.state==='replay',pn=g.v.panels
 // Keep the driver's gesture clear of inset art, including mirror matches.
 if(g.rv==='okami'||g.rv==='rusa')return
 if((g.state==='grid'||replay&&!g.rf&&g.pl.t<g.rec.start)&&
    ['okami','rusa'].includes(g.src[0].sp?.id))return
 if(!actor(g)||!pn||pn.on<0||pn.busy||pn.seq.some(p=>!p.hidden&&p.t>=0)||pn.fx.some(p=>p.t>=0))return
 if(!replay&&pn.on<1&&g.state!=='coast')return
 if(!replay&&g.state!=='grid'&&g.state!=='coast'&&g.state!=='race')return
 const t=replay?g.pl.t-g.rec.start:g.state==='grid'?g.stT-3.6:g.race.time
 if(t<0)return t>=-2.8&&t<-.22?['start',(t+2.8)/2.58]:null
 if(g.state==='coast'||replay&&g.rec.end-g.pl.t<2.6){
  const u=(replay?2.6+g.pl.t-g.rec.end:g.stT)/2.4
  return u>=0&&u<1?['end',u]:null
 }
 // The drive itself is a clean film. Drawings of the road belong to the comic (comic.js),
 // where none of them comes twice.
}
const paper='#fffdf3',black='#100f15'
const who=id=>RIVALS.find(r=>r.car===id)
/** A slanted panel with him at the wheel (tex/cast/<id>_d.webp, the approved ink drawing), speed lines behind, his name below. */
export class RivalCut{
 load(id){
  this.hide()
  if(id===this.id)return
  this.id=id
  const r=id&&cast[id]&&who(id)
  this.man=null
  if(!r||typeof Image==='undefined')return
  const man=new Image()
  man.decoding='async'
  man.src='tex/cast/'+r.id+'_d.webp'
  this.man=man
 }
 hide(){if(this.el&&!this.el.hidden)this.el.hidden=true}
 frame(g){
  const pair=cue(g)
  if(!pair||this.id!==g.rv||!this.man?.naturalWidth)return this.hide()
  if(!this.el){
   const canvas=this.el=document.createElement('canvas')
   canvas.width=960;canvas.height=360
   canvas.style.cssText='position:absolute;pointer-events:none;left:calc(2% + var(--sl));height:auto'
   canvas.setAttribute('aria-hidden','true')
   document.getElementById('c').after(canvas)
  }
  const [kind,u]=pair,film=g.state==='replay'||g.state==='coast'
  const fade=Math.min(sat(u*9),sat((1-u)*8))
  const el=this.el
  // Stay in the roof / letterbox strip between the map and speed readout.
  el.hidden=false
  el.style.width=film?'min(20%, 26vmin)':'min(30vmin, calc(50% - var(--sl) - 289px * var(--u)))'
  el.style.top='var(--st)'
  el.style.left=film?'calc(12% + var(--sl))':'calc(128px * var(--u) + var(--sl))'
  el.style.opacity=fade
  el.style.transform='translateX('+(-40*(1-fade)**2)+'%)'
  this.paint(el.getContext('2d'),kind,u)
 }
 paint(c,kind,u){
  const id=this.id,r=who(id),accent=cast[id].accent,W=960,H=360,man=this.man
  const beat=Math.sin(u*Math.PI),sway=Math.sin(u*Math.PI*4)
  const poly=(P,fill,stroke,l=8)=>{
   c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath()
   if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.lineWidth=l;c.strokeStyle=stroke;c.stroke()}
  }
  c.clearRect(0,0,W,H);c.save();c.lineJoin='miter'
  const F=[[52,14],[946,4],[908,330],[14,352]]
  poly(F,paper,black,18);c.save();poly(F);c.clip();c.fillStyle=paper;c.fillRect(0,0,W,H)
  // Speed lines run in from the rim; they redraw themselves thirty times over the life of the panel.
  const tick=Math.floor(u*30),x0=id==='rusa'||id==='okami'?430:500
  c.fillStyle=black
  for(let i=0;i<74;i++){
   const h=n=>{const v=Math.sin(i*127.1+n*311.7+tick*17.3)*43758.5453;return v-Math.floor(v)}
   const a=i/74*Math.PI*2,r0=(210+150*h(1))*(1+.05*beat),w=.004+.013*h(2)
   c.beginPath();c.moveTo(x0+Math.cos(a)*r0*1.5,170+Math.sin(a)*r0*.62)
   c.lineTo(x0+Math.cos(a-w)*1100,170+Math.sin(a-w)*1100);c.lineTo(x0+Math.cos(a+w)*1100,170+Math.sin(a+w)*1100);c.fill()
  }
  const z=(kind==='start'?.80:.74)*(1+.05*beat),h=man.naturalHeight*z,w=man.naturalWidth*z
  c.translate(x0+sway*3,8);c.rotate(-.02+.012*sway)
  c.drawImage(man,-w*.5,-h*.045,w,h)
  c.restore()
  // The plate with his name.
  c.font='400 58px Dela, sans-serif'
  const n=c.measureText(r.n).width
  c.font='800 34px Got, sans-serif'
  const j=c.measureText(r.job).width
  poly([[8,268],[n+j+112,256],[n+j+90,346],[0,356]],black,null)
  poly([[8,268],[34,267],[26,355],[0,356]],accent,null)
  c.save();c.translate(50,331);c.rotate(-.012)
  c.fillStyle=accent;c.fillText(r.job,0,-4)
  c.font='400 58px Dela, sans-serif';c.fillStyle=paper;c.fillText(r.n,j+16,2)
  c.restore();c.restore()
 }
}
