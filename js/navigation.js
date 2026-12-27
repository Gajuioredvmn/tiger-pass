import {Chart} from './chart.js'
// Instrument navigation. A Track's sample order is the travel direction,
// including the return run. No tile downloads, independent clock or GPS.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const directions=new WeakMap()

// Join parts of a bend separated by a short easing in its radius. Never
// join the two parts of an S. Sampled headings in Track are unwrapped.
export function routeBends(tr){
 if(directions.has(tr))return directions.get(tr)
 const all=[]
 let bend=null
 for(let s=Math.max(0,Math.floor(tr.start));s<tr.finish;s++){
  const a=tr.th_(s+5)-tr.th_(s-5)
  if(Math.abs(a)<.024)continue
  const sign=Math.sign(a)
  if(!bend||bend.sign!==sign||s-bend.end>13){
   bend={start:s,end:s,sign,peak:0}
   all.push(bend)
  }
  bend.end=s
  bend.peak=Math.max(bend.peak,Math.abs(a)*.1)
 }
 const cues=[]
 for(const b of all){
  const sweep=Math.abs(tr.th_(b.end)-tr.th_(b.start))
  if(sweep<.25)continue
  b.hairpin=sweep>1.96&&b.peak>.016
  // Announce the following bend on the way out of this one.
  b.until=Math.max(b.start+1,b.end-Math.min(21,(b.end-b.start)*.34))
  cues.push(b)
 }
 directions.set(tr,cues)
 return cues
}

export function guide(tr,s){
 const cues=routeBends(tr)
 let i=0
 while(i<cues.length&&s>=cues[i].until)i++
 const b=cues[i],left=Math.max(0,tr.finish-s)
 return {side:b?.sign||0,hairpin:!!b?.hairpin,
  distance:b?Math.max(0,b.start-s):left,left,finished:s>=tr.finish}
}

const colors={
 tsubame:['#51c6fc','#163a63'],shihu:['#ffc06b','#602a27'],
 kitsune:['#c0b6ff','#382d59'],mikado:['#60efc0','#125048'],
 rusa:['#ffce66','#4f5133'],okami:['#78d8ed','#244156']
}

function label(d,s,x,y,size,c,align='center'){
 d.font='bold '+size+'px Arial, sans-serif'
 d.textAlign=align
 d.textBaseline='middle'
 d.fillStyle=c
 d.fillText(s,x,y)
}
function moveArrow(d,x,y,size,side,u){
 d.save()
 d.translate(x,y)
 d.scale((side||1)*size/100,size/100)
 d.strokeStyle=d.fillStyle='#faffff'
 d.lineWidth=16
 d.lineJoin='round'
 d.beginPath()
 if(!side){d.moveTo(0,39);d.lineTo(0,-15)}
 else if(u){d.moveTo(-29,40);d.lineTo(-29,-13);d.bezierCurveTo(-29,-48,26,-48,26,-13);d.lineTo(26,6)}
 else {d.moveTo(-24,40);d.lineTo(-24,4);d.quadraticCurveTo(-24,-23,4,-23);d.lineTo(19,-23)}
 d.stroke()
 if(side){
  if(u){d.translate(26,2);d.rotate(Math.PI)}
  else {d.translate(6,-23);d.rotate(Math.PI/2)}
 }else d.translate(0,-8)
 d.beginPath()
 d.moveTo(-25,0);d.lineTo(0,-39);d.lineTo(25,0)
 d.fill()
 d.restore()
}
function finish(d,x,y,w){
 for(let i=0;i<6;i++)for(let j=0;j<4;j++){
  d.fillStyle=(i+j)%2?'#112333':'#f8fbff'
  d.fillRect(x+(i-3)*w,y+(j-2)*w,w+.5,w+.5)
 }
}
function distance(n){
 return n>=999.5?(n/1000).toFixed(1)+' km':Math.ceil(n)+' m'
}

// Trace the actual road relative to the smoothed road tangent. Yawing
// the car in a drift rotates the pointer, not the entire map.
function trace(d,tr,s,c,x,y,w,h,ink,phone){
 const a=(tr.th_(s-6)+tr.th_(s)+tr.th_(s+6))/3
 const co=Math.cos(a),si=Math.sin(a),scale=h/(phone?205:174)
 const X=tr.at(tr.x,s),Z=tr.at(tr.z,s)
 const origin=x+w*.5,base=y+h*(phone?.595:.74)
 d.save()
 d.beginPath()
 d.rect(x,y,w,h);d.clip()
 d.lineJoin='round';d.lineCap='round'
 const end=Math.min(s+325,tr.finish)
 let px=0,py=0
 for(let k=0;k<2;k++){
  const lo=k?s:Math.max(tr.start,s-99),hi=k?end:s
  if(hi<=lo)continue
  d.beginPath()
  for(let t=lo;;t=Math.min(hi,t+4)){
   const dx=tr.at(tr.x,t)-X,dz=tr.at(tr.z,t)-Z
   px=origin+scale*(co*dz-si*dx)
   py=base-scale*(co*dx+si*dz)
   d.lineTo(px,py)
   if(t===hi)break
  }
  d.strokeStyle='#0d1920';d.lineWidth=24;d.stroke()
  d.strokeStyle=k?ink:'#69818c';d.lineWidth=17;d.stroke()
  d.strokeStyle=k?'#ffffff85':'#d3e4ef50';d.lineWidth=4;d.stroke()
 }
 if(end===tr.finish&&s<end)finish(d,px,py,7)
 d.translate(origin+scale*clamp(c.d||0,-12,12),base)
 d.rotate((c.psi??a)-a)
 d.beginPath()
 d.moveTo(0,-28);d.lineTo(22,20);d.lineTo(0,11);d.lineTo(-22,20);d.closePath()
 d.lineWidth=10;d.strokeStyle='#142630';d.stroke()
 d.lineWidth=5;d.strokeStyle='#f7ffff';d.stroke()
 d.fillStyle='#ff6046';d.fill()
 d.restore()
}

// One small texture shared by the dressed car's instrument mesh. Backwards
// replay seeks, changing road or car, and the finish all bypass throttling.
export class Navigator {
 constructor(canvas){
  this.canvas=canvas
  this.d=canvas.getContext('2d',{alpha:false})
  this.last=-Infinity
 }
 mount(id,portrait){
  this.id=id
  this.portrait=portrait
  this.canvas.width=portrait?176:336
  this.canvas.height=portrait?336:192
  this.tr=null
  this.standby()
 }
 standby(){
  const {canvas:{width:w,height:h},d}=this
  d.fillStyle='#0e1b27';d.fillRect(0,0,w,h)
  moveArrow(d,w*.5,h*.5,55,0,false)
 }
 // Open driving has no finish. Draw side streets, shore and the player's
 // actual map position, even when its nearest road sample has not changed.
 explore(c,time){
  const t=c.tr.root,land=t.land
  const {x,z,psi:heading}=c
  const reverse=!!c.rev
  const fresh=this.tr!==c.tr||time<this.last
  let dt=fresh?0:time-this.last
  const delta=Math.atan2(Math.sin(heading-this.yaw),Math.cos(heading-this.yaw))
  const speed=Math.max(0,c.spd||0)
  const radius=clamp(62+speed*3.4,62,201)
  const jump=Math.hypot(x-this.x,z-this.z)
  if(!fresh&&reverse===this.rev&&jump<14&&
   (dt<.095||(jump<.35&&Math.abs(delta)<.03&&Math.abs(radius-this.zoom)<2)))return false
  if(this.chart?.g!==land)this.chart=new Chart(t)
  this.tr=c.tr;this.last=time;this.rev=reverse;this.x=x;this.z=z
  const cut=fresh||jump>20||dt>.6
  this.yaw=cut?heading:this.yaw+delta*(1-Math.exp(-dt*9))
  this.zoom=cut?radius:this.zoom+(radius-this.zoom)*(1-Math.exp(-dt*2.3))
  const {d,portrait,canvas:{width:w,height:h},chart}=this
  const [color,shade]=colors[this.id]
  const X=x-land.x0,Z=z-land.z0,ox=w/2,oy=h*(reverse?.36:.64)
  const k=Math.min(w,h)*.55/this.zoom
  const range=Math.ceil(Math.max(w,h)*.95/k)
  const a=Math.max(0,Math.floor(X)-range),b=Math.max(0,Math.floor(Z)-range)
  const r=Math.min(chart.c.width,Math.ceil(X)+range),f=Math.min(chart.c.height,Math.ceil(Z)+range)
  d.fillStyle='#263b34';d.fillRect(0,0,w,h)
  d.save()
  d.translate(ox,oy);d.scale(k,k);d.rotate(-this.yaw-Math.PI/2)
  d.translate(-X,-Z)
  if(a<r&&b<f)d.drawImage(chart.c,a,b,r-a,f-b,a,b,r-a,f-b)
  d.lineCap='round';d.lineJoin='round'
  for(const [way,width,ink] of [[chart.small,10,'#11222d'],[chart.big,16,'#11222d'],
    [chart.small,6,'#dfe7e1'],[chart.big,12,color]]){
   d.lineWidth=width/k;d.strokeStyle=ink;d.stroke(way)
  }
  d.restore()
  d.save()
  d.translate(ox,oy)
  d.rotate(heading-this.yaw)
  d.beginPath()
  d.moveTo(0,-22);d.lineTo(16,15);d.lineTo(0,9);d.lineTo(-16,15);d.closePath()
  d.lineWidth=10;d.strokeStyle='#142630';d.stroke()
  d.lineWidth=4;d.strokeStyle='#fff';d.stroke()
  d.fillStyle='#ff634a';d.fill()
  d.restore()
  d.save()
  d.translate(w-30,31);d.fillStyle='#0d1929ce'
  d.beginPath();d.arc(0,0,26,0,Math.PI*2);d.fill()
  d.rotate(-Math.PI/2-this.yaw)
  d.beginPath();d.moveTo(0,-21);d.lineTo(-10,5);d.lineTo(10,5);d.closePath()
  d.fillStyle='#ff754d';d.fill()
  d.beginPath();d.moveTo(0,21);d.lineTo(-10,5);d.lineTo(10,5);d.closePath()
  d.fillStyle='#faf6ef';d.fill()
  d.restore()
  // Scale line is always the actual announced metre distance.
  const scale=this.zoom<105?50:100
  const sw=scale*k
  d.fillStyle='#0b1726de';d.fillRect(0,h-46,Math.max(sw+17,108),46)
  label(d,scale+' m',9,h-29,25,'white','left')
  d.fillStyle=color;d.fillRect(9,h-13,sw,4)
  if(reverse){
   d.fillStyle='#b34124';d.fillRect(0,0,47,43);label(d,'R',24,23,34,'white')
  }else if(!portrait&&this.id==='rusa'){
   const grade=Math.round(100*c.tr.at(c.tr.g,c.s))
   d.fillStyle=shade;d.fillRect(0,0,102,41)
   label(d,(grade>0?'+':'')+grade+'%',51,22,29,'white')
  }
  return true
 }

 update(c,time){
  const tr=c?.tr
  if(!tr?.th_||!Number.isFinite(c.s)){
   if(!this.tr)return false
   this.tr=null;this.standby();return true
  }
  if(tr.root?.land&&[c.x,c.z,c.psi].every(Number.isFinite))return this.explore(c,time)
  this.chart=null
  const s=clamp(c.s,0,tr.L),yaw=c.psi||0
  const moved=tr!==this.tr||time<this.last||Math.abs(s-this.s)>14||
   (s>=tr.finish)!==(this.s>=tr.finish)
  if(!moved&&(time-this.last<.095||(Math.abs(s-this.s)<.48&&
    Math.abs(yaw-this.yaw)<.06&&Math.abs((c.d||0)-this.drift)<.55)))return false
  this.s=s;this.drift=c.d||0;this.yaw=yaw;this.last=time;this.tr=tr
  const {d,portrait:p,canvas:{width:w,height:h}}=this
  const q=guide(tr,s),[color,shade]=colors[this.id]
  const tw=p?w:136,th=p?126:h
  d.fillStyle='#192838';d.fillRect(0,0,w,h)
  // A high grip crosses the bottom of a windscreen-mounted phone.
  // Keep both readouts above the hand and the pointer in the same spot.
  const band=p?th:h-34
  trace(d,tr,s,c,p?0:tw,p?th+34:0,p?w:w-tw,p?h-th-34:h-34,color,p)
  d.fillStyle=q.hairpin&&q.distance<100?'#a03429':shade
  d.fillRect(0,0,tw,th)
  if(q.finished||(!q.side&&q.left<=180))finish(d,tw*.5,p?39:56,p?15:18)
  else moveArrow(d,tw*.5,p?40:56,p?78:102,q.side,q.hairpin)
  // Distance is to the entry. Once inside, keep the turn visible until
  // the exit cue instead of counting down to a persistent zero metres.
  const n=q.finished?'FINISH':q.side&&q.distance===0?'彎中':distance(q.distance)
  label(d,n,tw*.5,p?99:139,n.length>5?(p?37:32):(p?45:41),'#fff')
  d.fillStyle='#0a151e'
  d.fillRect(p?0:tw,band,p?w:w-tw,34)
  if(this.id==='rusa'){
   // Signed gradient at the axle, not an accelerometer during braking.
   const grade=Math.round(100*tr.at(tr.g,s))
   label(d,(grade>0?'+':'')+grade+'%',tw*.5,178,28,color)
  }
  finish(d,p?22:tw+22,band+17,5)
  label(d,distance(q.left),w-10,band+19,29,color,'right')
  return true
 }
}
