// Printed and engraved inserts are rasterised once when a car is dressed.
// One small surface per active car; no map tiles, web fonts or data requests.
export function printTrim(canvas,id){
 const d=canvas.getContext('2d',{alpha:false})
 canvas.width=512;canvas.height=256
 const rect=(x,y,w,h,c)=>{d.fillStyle=c;d.fillRect(x,y,w,h)}
 function line(c,w,...a){
  d.lineWidth=w;d.strokeStyle=c;d.beginPath()
  for(let i=0;i<a.length;i+=2)d.lineTo(a[i],a[i+1])
  d.stroke()
 }
 function text(s,x,y,k,c,weight=700,align='left'){
  d.font=weight+' '+k+'px Arial,"Noto Sans TC","PingFang TC",sans-serif'
  d.textAlign=align;d.fillStyle=c;d.fillText(s,x,y)
 }
 const box=(x,y,w,h,c)=>{d.strokeStyle=c;d.lineWidth=3;d.strokeRect(x,y,w,h)}
 const circle=(x,y,r,w,c)=>{d.beginPath();d.arc(x,y,r,0,Math.PI*2);d.strokeStyle=c;d.lineWidth=w;d.stroke()}
 if(id==='tsubame'){
  // The delivery sheet, folded at the next round. Ink offsets and
  // pencil ticks are part of the print, the clip and pen are separate.
  const navy='#1e3756',red='#af473d'
  rect(0,0,512,256,'#ede2bf')
  for(let y=1;y<255;y+=6)rect(0,y,512,1,'#51432b10')
  rect(15,14,126,41,navy)
  text('早  班',78,46,31,'#fff3c9',800,'center')
  text('送報路單',155,48,37,navy)
  text('B  /  07',485,49,31,red,800,'right')
  for(const [i,name]of ['車 站 前','市     場','中 山 路','巷 口 店'].entries()){
   const y=67+i*43
   if(i%2===0)rect(15,y,482,43,'#07496115')
   rect(15,y,482,2,'#587581')
   box(34,y+10,22,22,navy)
   if(i<2)line(red,6,29,y+18,43,y+32,67,y+3)
   text(name,91,y+33,29,navy,500)
   text(['05:10','05:18','05:34','05:47'][i],260,y+33,28,navy)
   text(['21','08','16','05'][i],459,y+33,28,navy,600,'right')
  }
  for(const x of [73,234,371])rect(x,67,2,172,'#587581')
  rect(15,238,482,2,'#587581')
  d.translate(405,183);d.rotate(-.17);circle(0,0,42,5,red)
  text('早',0,16,48,red,800,'center')
 }else if(id==='shihu'){
  rect(0,0,512,256,'#211c1b')
  for(let j=0;j<6;j++)for(let i=0;i<15;i++){
   const x=33*i+21,y=43*j+21,r=8+(i*19+j*13)%7
   circle(x,y,r,5,'#46322b')
  }
  rect(9,14,494,228,'#281b18b5');box(14,18,484,220,'#ba8463')
  text('地 瓜 球',192,112,79,'#ffe5b0',900,'center')
  d.save();d.translate(422,80);d.rotate(-.19)
  circle(0,0,47,5,'#e55c45')
  text('芬',0,23,61,'#ec7656',800,'center')
  d.restore()
  rect(45,138,419,4,'#eda371')
  text('小 30',61,208,51,'#fff3cd')
  text('大 50',448,208,51,'#fac091',700,'right')
 }else if(id==='kitsune'){
  // A dedicated low-luminance night range rather than a bright day dial.
  rect(0,0,512,256,'#181c29')
  const cool='#c1d2fa'
  for(let i=0;i<=30;i++){
   const h=i%5?15:35
   rect(45+14*i,163,4,h,i<12?cool:'#4e586f')
  }
  text('NIGHT',38,97,69,cool,600)
  text('DIM',39,142,27,'#979cb7')
  line(cool,6,42,156,470,156)
  d.beginPath();d.arc(416,83,49,0,Math.PI*2);d.fillStyle=cool;d.fill()
  d.beginPath();d.arc(440,62,45,0,Math.PI*2);d.fillStyle='#181c29';d.fill()
  line('#aeb6d4',4,29,219,484,219)
 }else if(id==='mikado'){
  rect(0,0,512,256,'#15151a')
  rect(0,0,512,138,'#d8bc8a')
  rect(0,101,512,8,'#994337')
  rect(0,111,512,14,'#c4764b')
  text('A',18,80,72,'#522c27',800)
  text('夜 路 廣 播',113,75,44,'#4c2827')
  text('60',488,76,52,'#4c2827',800,'right')
  rect(100,154,310,76,'#716353')
  rect(151,159,207,65,'#342923')
  for(const x of [104,408]){
   circle(x,192,41,8,'#1a1916');circle(x,192,29,13,'#a69577');circle(x,192,14,9,'#d8c5a4')
  }
 }else if(id==='rusa'){
  // Folded field contour sheet. Each contour closes onto the same ridge.
  rect(0,0,512,256,'#e8dcb3')
  d.save();d.translate(154,150);d.rotate(-.4);d.scale(1.48,.84)
  for(let j=0;j<21;j++){
   const a=[]
   for(let i=0;i<=112;i++){
    const u=i*Math.PI/56,r=(20+j*12)*(1+.13*Math.cos(u*3)+.061*Math.sin(7*u))
    a.push(r*Math.cos(u),r*Math.sin(u))
   }
   line(j%5?'#a1a46b':'#738155',j%5?2:4,...a)
  }
  d.restore()
  const r=[-2,194,43,188,99,195,161,152,132,118,189,91,256,89,239,139,283,150,337,111,371,54,441,65,526,20]
  line('#f5e0b5',15,...r);line('#b96147',7,...r)
  for(const x of [121,256,394]){rect(x-6,0,6,256,'#ffffff49');rect(x,0,11,256,'#60512d3f')}
  rect(24,15,192,58,'#325342');text('林 道 圖',120,60,43,'#f2ebcb',700,'center')
  text('N',459,156,35,'#24322b',700,'center')
  line('#24322b',7,436,210,459,173,481,210,459,197,436,210)
 }
}
