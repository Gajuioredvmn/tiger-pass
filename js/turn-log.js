// An opt-in, local snapshot of the last few seconds of a drive. Timestamps
// are the intervals between actual presentations, not the 240 Hz physics
// clock. A slow picture therefore takes more room on the ruler.
const ink='#203d43',blue='#134d98',red='#b93720',gold='#ec992a',sea='#006e60',paper='#f3ead3'
const axisLeft=.021,axisWidth=.66
const clamp=(t,l,h)=>Math.min(h,Math.max(l,t))
const finite=Number.isFinite
const rad=Math.PI/180
export function turnLabel(x,u){
 if(!finite(x))return '—'
 const value=Math.abs(x).toFixed(u==='°'?1:0)
 const side=+value?(x<0?'左 ':'右 '):''
 return side+value+u
}


export function turnHistory(log){
 if(!log?.detail||log.count<5)return null
 const rows=log.samples()
 let duration=0,peak=0,seen=0
 for(const q of rows){
  q.time=duration+=q.ms
  if(finite(q.wheel)){
   peak=Math.max(peak,Math.abs(q.wheel))
   seen++
  }
 }
 if(seen<5)return null
 const start=rows[0].time,end=duration,span=end-start
 if(!(span>0))return null
 return {rows,start,end,span,scale:Math.max(15,Math.ceil(peak/15)*15),stats:log.stats()}
}
export function closestFrame(history,t){
 const rows=history.rows
 let l=0,h=rows.length-1
 while(l<h){
  const m=(l+h)>>1
  if(rows[m].time<t)l=m+1
  else h=m
 }
 return l&&t-rows[l-1].time<rows[l].time-t?l-1:l
}

export function gripState(q){
 if(!finite(q.wheel))return '無手位紀錄'
 if(q.grab>.28)return '回抓'
 if(q.glide>.28||q.unwind)return '滑回'
 // Resting on the shifter and actually changing gear both move
 // the right wrist to the lever. Identify the hand, not a shift
 // inferred from the gearbox, which the game can operate earlier.
 if(q.lap>.075)return '右手擱腿'
 if(q.lever>.075)return '右手往排檔桿'
 if(q.button>.075)return '左手按車窗'
 if(q.hook)return (q.hook<0?'左手':'右手')+(Math.abs(q.hook)>1?'翻掌':'反握')
 if(q.transfer){
  if(!finite(q.left)||q.leftOpen>.45)return '左手換位'
  if(!finite(q.right)||q.rightOpen>.45)return '右手換位'
  return '雙手接穩'
 }
 return '手位'
}
function drawTurn(c,W,H,h,i){
 const {rows,start,end,span,scale}=h,q=rows[i]
 const x=t=>W*(axisLeft+(t-start)/span*axisWidth)
 const fs=Math.min(W*.0335,H*.085),cx=W*.852,cy=H*.485,r=Math.min(W*.105,H*.25)
 function text(value,left,top,size=1,color=ink,align='left'){
  c.textAlign=align;c.fillStyle=color;c.font='800 '+fs*size+'px Got, GB, sans-serif'
  c.fillText(value,left,top)
 }
 function line(x1,y1,x2,y2,color,width=1){
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 function spot(x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill()
 }
 c.textBaseline='middle';c.lineJoin='round';c.lineCap='round'
 const left=x(start),right=x(end),cursor=x(q.time)
 c.fillStyle='#fff9ee96';c.fillRect(0,0,W*.702,H)
 for(let j=0;j<=4;j++){
  const s=x(start+j*span/4)
  line(s,.17*H,s,.844*H,'#19464820')
 }
 const lane=(cy,key,title,color,limit,value)=>{
  const y=n=>H*(cy+.136*clamp(n/limit,-1,1))
  line(left,y(0),right,y(0),'#21485050')
  text(title,left,H*(cy-.21),1,color)
  text(value,right,H*(cy-.21),1,color,'right')
  c.beginPath()
  let pen=false
  for(const p of rows){
   if(!finite(p[key])){pen=false;continue}
   if(pen)c.lineTo(x(p.time),y(p[key]))
   else c.moveTo(x(p.time),y(p[key]))
   pen=true
  }
  c.strokeStyle=color;c.lineWidth=fs*.165;c.stroke()
  if(finite(q[key])){
   spot(cursor,y(q[key]),fs*.39,paper)
   spot(cursor,y(q[key]),fs*.265,color)
  }
 }
 line(cursor,H*.178,cursor,H*.85,'#19323bc0',1.5)
 lane(.293,'input',q.held?'操控・按住':q.input?'操控・回正':'操控・放開',blue,1,turnLabel(q.input*100,'%'))
 const view=['','・車內','・車外','・車頭'][q.view]||''
 lane(.715,'wheel','方向盤'+view,red,scale,turnLabel(q.wheel,'°'))
 text((span/1000).toFixed(1)+' 秒前',left,H*.936,.84)
 text('拖動查看',.5*(left+right),H*.936,.85,sea,'center')
 text('現在',right,H*.936,.84,ink,'right')
 // Read both positions directly from the palm pivots in the fixed
 // wheel plane. A missing pivot is a hand away from the rim. Never
 // infer one by rotating the wheel or mirroring the other hand.
 const rightText=(s,ty,tone=ink)=>text(s,cx,H*ty,.95,tone,'center')
 if(!finite(q.wheel)){
  rightText('未在駕駛',.45)
  rightText('無手位紀錄',.59)
  return
 }
 const state=gripState(q)
 rightText(state,.09,state==='手位'?ink:sea)
 const point=(a,d)=>[cx+d*Math.cos(a*rad),cy-d*Math.sin(a*rad)]
 const top=90-q.wheel
 spot(cx,cy,r,ink);spot(cx,cy,r*.85,paper)
 for(const turn of [90,-90,180])line(cx,cy,...point(top+turn,r*.90),ink,r*.106)
 spot(cx,cy,r*.248,ink)
 line(...point(top,r*.84),...point(top,r*1.023),gold,r*.112)
 for(const [a,title,tone]of [[q.left,'左',blue],[q.right,'右',red]]){
  if(!finite(a))continue
  const [px,py]=point(a,r*.952)
  spot(px,py,fs*.755,paper);spot(px,py,fs*.645,tone)
  text(title,px,py,.84,'#fff','center')
 }
 // The reference stripe is under a hand for part of a full turn.
 // Leave a marker just inside the wheel so the angle stays readable.
 line(...point(top,r*.55),...point(top,r*.67),gold,r*.119)
 rightText('重心 '+turnLabel(q.lean,' mm'),.926)
}

export class Notebook{
 constructor(pause){
  this.pause=pause
  const box=this.box=pause.querySelector('.box')
  this.stepper=pause.querySelector('.turn-step')
  const [prev,next]=this.stepper.querySelectorAll('button')
  this.prev=prev;this.next=next
  this.counter=this.stepper.querySelector('output')
  prev.addEventListener('click',()=>this.select(this.index-1))
  next.addEventListener('click',()=>this.select(this.index+1))
  this.tabs=pause.querySelector('.turn-tabs')
  this.tabs.querySelectorAll('button').forEach((b,i)=>b.addEventListener('click',()=>this.page(i===1)))
  this.header=box.querySelector('h3')
  this.note=box.querySelector('p')
  const canvas=this.canvas=box.querySelector('canvas')
  const scrub=e=>{
   const h=this.history
   if(!h||!this.showing)return
   const r=canvas.getBoundingClientRect()
   const u=canvas.closest('.rot')?(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width
   this.select(closestFrame(h,h.start+h.span*(u-axisLeft)/axisWidth))
  }
  canvas.addEventListener('pointerdown',e=>{
   if(!this.showing||!e.isPrimary||e.button!==0)return
   e.preventDefault()
   canvas.setPointerCapture(e.pointerId)
   scrub(e)
  })
  canvas.addEventListener('pointermove',e=>{
   if(canvas.hasPointerCapture(e.pointerId))scrub(e)
  })
  canvas.addEventListener('keydown',e=>{
   if(!this.showing||this.pause.classList.contains('pal'))return
   const n=this.index,to={ArrowLeft:n-1,ArrowRight:n+1,Home:0,End:this.history.rows.length-1}[e.key]
   if(!finite(to))return
   e.preventDefault()
   e.stopPropagation()
   this.select(to)
  })
 }
 show(book,info,log){
  this.book=book;this.info=info
  this.history=turnHistory(log)
  this.tabs.hidden=!this.history
  this.pause.classList.toggle('with-turns',!!this.history)
  this.index=this.history?this.history.rows.length-1:0
  this.page(!!this.history)
 }
 page(detail){
  this.showing=detail&&!!this.history
  const {note,canvas,header,showing,history}=this
  this.tabs.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===+showing)))
  this.stepper.hidden=!showing
  note.classList.toggle('turn-note',showing)
  this.box.style.visibility=this.book.n>4||showing?'':'hidden'
  if(showing){
   const {stats,rows}=history
   header.innerHTML='轉向詳情　<small></small>'
   header.lastChild.textContent=Math.round(stats.fps)+' FPS  ·  P95 '+stats.p95.toFixed(1)+' ms'
   note.innerHTML='<span></span><span></span><b></b>'
   canvas.tabIndex=0
   canvas.setAttribute('role','slider')
   canvas.setAttribute('aria-label','逐格查看轉向和手位')
   canvas.setAttribute('aria-valuemin','1')
   canvas.setAttribute('aria-valuemax',rows.length)
  }else{
   header.innerHTML='行車紀錄　剛才 <i></i> 秒'
   header.querySelector('i').textContent=Math.round(this.book.secs)
   note.textContent=this.info
   for(const k of ['tabindex','role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])canvas.removeAttribute(k)
  }
  this.resize()
 }
 resize(){
  const {canvas,book}=this
  if(!book||!canvas.clientWidth||!canvas.clientHeight)return
  const k=Math.min(3,devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight
  if(!this.showing)return book.draw(canvas,w,h,k)
  canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)
  this.select(this.index,true)
 }
 select(n,refresh=false){
  if(!this.showing)return
  const {canvas,history,note}=this
  n=clamp(n,0,history.rows.length-1)
  if(this.index===n&&!refresh)return
  this.index=n
  this.counter.value=(n+1)+' / '+history.rows.length
  this.prev.disabled=n===0
  this.next.disabled=n===history.rows.length-1
  const q=history.rows[n],c=canvas.getContext('2d')
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  c.clearRect(0,0,w,h)
  drawTurn(c,w,h,history,n)
  note.firstChild.textContent=n===history.rows.length-1?'暫停前最後一幀':((history.end-q.time)/1000).toFixed(2)+' 秒前'
  note.children[1].textContent='前輪 '+turnLabel(q.front,'°')
  note.lastChild.textContent='畫格間隔 '+q.ms.toFixed(1)+' ms'
  canvas.setAttribute('aria-valuenow',String(n+1))
  canvas.setAttribute('aria-valuetext',[...note.children].map(e=>e.textContent).join('，')+(q.held?'，持續操控 ':'，已放開 ')+turnLabel(q.input*100,'%')+'，方向盤 '+turnLabel(q.wheel,'°')+'，'+gripState(q)+'，重心 '+turnLabel(q.lean,' mm'))
 }
}
