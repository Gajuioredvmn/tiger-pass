// 南方澳跨年煙火的節目單。六分多鐘、八段，照真的煙火大會那樣有起伏：開場、慢板、變化、熱鬧、瀑布、連發、留白、大結尾
// The running order of the New Year show over the harbour, like that of a real one: it opens, slows down, changes its colours, gets loud, lets the bridge pour, fires a hundred in a row, holds its breath, and ends in gold.
// A bar lasts two and a half seconds, and that is also how long the thunder needs from the barges to the lookout: what one hears belongs to the bar before.
export const BAR=2.5,BEAT=BAR/4
const cl=(v,a,b)=>v<a?a:v>b?b:v
/** the plan of the harbour (vista_g.webp, 900 points wide) to metres in the world of the cliff road */
export const spot=(px,py)=>{const u=px/900+.04676211309720213,v=py/900-.5477526626095988,a=.00028539786758241537,b=.0005851523809363898,d=a*a+b*b;return[(u*a-v*b)/d,(u*b+v*a)/d]}
/** where the tubes stand, from the right hand of the lookout to the left: barges in the south channel, the head of the pier, barges in the harbour, one outside the breakwater */
export const SITES=[[400,483],[495,478],[474,398],[452,316],[412,292],[346,286],[432,160]].map(p=>spot(...p))
const line=(a,b)=>[spot(...a),spot(...b)]
/** rows of small tubes: the breakwater north and south of the bridge, the quay in the middle */
export const ROWS={north:line([514,96],[540,322]),south:line([546,372],[580,596]),pier:line([262,344],[452,344]),bridge:line([462,356],[538,360])}
/** how high the ropes hang that the waterfalls pour from: cranes hold them (fireworks.js: hang) */
export const HANG={north:62,south:62,pier:42}
export const rigging=()=>Object.keys(HANG).map(k=>[[ROWS[k][0][0],HANG[k],ROWS[k][0][1]],[ROWS[k][1][0],HANG[k],ROWS[k][1][1]],k==='pier'?2:3])
export const PARTS=[
 {id:'zero',n:'零點',at:0},{id:'white',n:'白菊',at:14},{id:'sea',n:'漁港',at:30},{id:'bees',n:'蜂炮',at:50},{id:'bridge',n:'大橋瀑布',at:68},{id:'hundred',n:'百連發',at:92},{id:'hush',n:'留白',at:112},{id:'crown',n:'金冠',at:118}]
export const LENGTH=388
/** every shell of the evening, by the moment it opens. rnd: the same evening every year */
export function program(seed=2027,text='2027'){
 const L=[];let sd=seed*7919%2147483647;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},pick=a=>a[rnd()*a.length|0]
 /** T: seconds after midnight when it opens; q: which site (a fraction lies between two), h: how high, r: how wide */
 const up=(T,kind,q,h,r,a,b,o={})=>{const i=cl(Math.floor(q),0,5),f=cl(q,0,6)-i,p=SITES[Math.round(cl(q,0,6))],x=SITES[i][0]+(SITES[i+1][0]-SITES[i][0])*f,z=SITES[i][1]+(SITES[i+1][1]-SITES[i][1])*f,c=o.climb??1.9;L.push({T,t:T-c,kind,from:[p[0],3,p[1]],at:o.still?[x,h,z]:[x+(rnd()-.5)*24,h,z+(rnd()-.5)*24],r,a,b,...o,climb:c})}
 /** a row of comets. sweep: seconds from one end to the other, lean: how far they lean, way: 0 fan, 1 crossed, 2 all the same way */
 const row=(T,k,r,a,o={})=>{const[p,q]=ROWS[k];L.push({T,t:T,kind:'row',from:[p[0],5,p[1]],at:[q[0],5,q[1]],r,a,b:o.b||'gold',climb:0,sweep:o.sweep||0,lean:o.lean??.35,way:o.way||0,count:o.count||22,mid:!!o.mid,life:2.1+Math.abs(o.sweep||0)})}
 const both=(T,r,a,o={})=>{row(T,'north',r,a,{...o,b:o.b});row(T+(o.lag||0),'south',r,a,o)}
 const fall=(T,k,life,len,a,o={})=>{const[p,q]=o.line||ROWS[k],y=o.y??19;L.push({T,t:T,kind:'fall',from:[p[0],y,p[1]],at:[q[0],y,q[1]],r:len,a,b:o.b||a,climb:0,life,rainbow:!!o.rainbow,rate:o.rate||.62,gain:o.gain})}
 const dome=(T,x,y,r,a,b)=>{const p=spot(x,y);L.push({T,t:T,kind:'dome',from:[p[0],1,p[1]],at:[p[0],1,p[1]],r,a,b:b||a,climb:0})}
 const shape=(T,what,q,h,r,a,b,o={})=>up(T,'shape',q,h,r,a,b,{what,climb:2.2,...o})
 const bang=(T,q,h)=>up(T,'salute',q,h,46,'silver','silver',{climb:1.2})
 const b=n=>n*BAR
 // ---- 倒數：十支，一秒一支，從堤頭點到橋邊 ------------------------------------------------------------------------------------------------
 for(let i=0;i<10;i++){const[p,q]=i<5?ROWS.north:ROWS.south,f=(i%5+.5)/5,x=p[0]+(q[0]-p[0])*f,z=p[1]+(q[1]-p[1])*f;L.push({T:i-10,t:i-10,kind:'row',from:[x-3,5,z-3],at:[x+3,5,z+3],r:110+8*i,a:i<7?'silver':'red',b:'gold',climb:0,sweep:0,lean:.10,way:0,count:3,life:2.0,count10:10-i})}
 // ---- 一　零點 -----------------------------------------------------------------------------------------------------------------------------
 both(0,250,'gold',{lean:.5,count:26});/* the year has the sky to itself */for(const y of[0,9])shape(.35,text,3.1,500-y,265,y?'gold':'silver','gold',{climb:2.6,gain:1.7,still:true});up(0,'willow',.1,290,135,'gold','gold');up(0,'willow',6,295,140,'gold','gold')
 up(b(1),'mum',0,310,150,'red','gold');up(b(1),'mum',6,310,150,'red','gold');up(b(1.75),'mum',1.2,390,170,'gold','green');up(b(1.75),'mum',5,390,170,'gold','green');up(b(2.25),'peony',2.2,360,170,'aqua','violet');up(b(2.25),'peony',4.2,360,170,'aqua','violet');up(b(2.75),'mum',3.2,460,230,'silver','gold')
 row(b(3),'north',190,'red',{sweep:1.1,way:2,lean:.35});row(b(3.4),'south',190,'red',{sweep:1.1,way:2,lean:.35});row(b(4),'south',190,'lemon',{sweep:-1.1,way:2,lean:-.35});row(b(4.4),'north',190,'lemon',{sweep:-1.1,way:2,lean:-.35});both(b(5),210,'silver',{way:1,lean:.42})
 ;['violet','pink','orange','aqua','lemon','green','red','blue','silver'].forEach((c,i)=>up(b(3.25)+i*BEAT*1.0,i%3===2?'mum':'peony',[1,5,3,0,6,2,4,1.5,5.4][i],330+60*(i%3),140,c,['lemon','silver','red'][i%3]))
 for(let i=0;i<5;i++)up(b(7)+i*BEAT/2,'mum',i*1.4,370+20*(i%2),150,['red','orange','lemon','green','aqua'][i],'silver');for(let i=0;i<5;i++)up(b(9)+i*BEAT/2,'peony',6-i*1.4,370+20*(i%2),150,['violet','blue','aqua','green','lemon'][i],'pink')
 both(b(6),160,'gold',{lean:.3});up(b(6),'many',3,400,190,'red','lemon');both(b(8),160,'aqua',{way:1});up(b(8),'many',1,380,170,'red','lemon');up(b(8),'many',5.2,380,170,'red','lemon')
 for(let i=0;i<10;i++)up(b(10)+i*BEAT,i%2?'mum':'peony',[0,6,1.4,5,3,.6,5.6,2,4,3][i],350+70*((i*3)%4)/3,155,i%2?'gold':'red',i%2?'red':'gold')
 both(b(12.5),230,'red',{lean:.5,count:26});for(let i=0;i<5;i++)up(b(13),'willow',i*1.5,380+26*(i%2),175,'gold','gold',{climb:2.1})
 // ---- 二　白菊：一朵一朵來，每一朵都看清楚 -------------------------------------------------------------------------------------------------------
 up(b(16),'mum',3.4,430,235,'silver','silver',{climb:3.0,tail:1.5});up(b(19),'mum',2.6,440,250,'silver','aqua',{climb:3.0,tail:1.5});up(b(22),'willow',3.2,470,290,'silver','silver',{climb:3.4})
 ;[['violet','pink',5.2],['aqua','silver',1.2],['pink','lemon',4.2],['blue','red',2.2],['lemon','violet',5.8],['green','silver',.6]].forEach(([x,y,q],i)=>up(b(24)+i*BAR*.75,'peony',q,390+24*(i%2),185,x,y,{climb:2.4,life:2.7}))
 up(b(29),'glitter',2,400,170,'silver','silver',{climb:2.4});up(b(29),'glitter',4.6,410,170,'silver','silver',{climb:2.4})
 // ---- 三　漁港：貼著水面開的半球，一群魚，藍色流星雨 ---------------------------------------------------------------------------------------------------
 ;[[300,300],[350,292],[400,298],[446,288]].forEach(([x,y],i)=>dome(b(30)+i*BEAT,x,y,96,['aqua','blue','aqua','silver'][i],['silver','aqua','blue','aqua'][i]))
 for(let i=0;i<8;i++)row(b(31.5)+i*BAR,i%2?'south':'north',132,i%2?'blue':'aqua',{sweep:i%2?-1.6:1.6,way:1,lean:.55,count:24,b:'silver'})
 ;[[0,33,320,286],[1,35,430,300],[2,37,372,290],[3,39,470,474]].forEach(([i,k,x,y])=>{dome(b(k),x,y,104,i%2?'silver':'blue','aqua');dome(b(k)+BEAT/2,x+44,y+6,78,'aqua','silver')})
 shape(b(34),'fish',5.4,330,125,'aqua','silver');shape(b(36),'fish',3.6,360,140,'blue','aqua');shape(b(38),'fish',1.6,390,155,'silver','aqua')
 {const[p]=[spot(380,120)],q=spot(470,520);fall(b(40),'',15,290,'blue',{line:[p,q],y:470,rate:.42,b:'aqua',gain:1.25})}
 for(let i=0;i<5;i++)dome(b(41.5)+i*BAR,[330,420,470,360,440][i],[288,296,476,296,290][i],70,'silver','blue')
 ;[['blue',5],['aqua',1],['silver',3]].forEach(([c,q],i)=>up(b(46)+i*BEAT*2,'ring',q,380+20*i,165,c,'silver'));up(b(48),'cross',1.6,390,170,'silver','aqua');up(b(48),'cross',4.8,390,170,'silver','aqua');both(b(49),170,'silver',{sweep:.5,lean:.4});up(b(49),'glitter',3,430,200,'silver','silver')
 // ---- 四　蜂炮：廟口的熱鬧，碼頭上萬箭齊發 ------------------------------------------------------------------------------------------------------------
 const bees=(T,k,life,a,o={})=>{const[p,q]=ROWS[k];L.push({T,t:T,kind:'bees',from:[p[0],5,p[1]],at:[q[0],5,q[1]],r:o.r||95,a,b:o.b||'gold',climb:0,life})}
 bees(b(50),'pier',19,'gold');bees(b(52),'south',16,'gold',{b:'red'});bees(b(57),'north',15,'red',{b:'silver'});bees(b(60),'pier',14,'silver',{r:120,b:'gold'})
 for(let i=0;i<6;i++)up(b(51)+i*BAR,'many',[1,5,3,0,6,2.4][i],360+30*(i%2),165,'red','lemon');for(let i=0;i<6;i++)up(b(51.5)+i*BAR,'cross',[4,2,5.6,1.4,3.4,4.6][i],350+34*((i+1)%2),145,i%2?'gold':'red',i%2?'red':'gold')
 shape(b(57),'heart',2,390,150,'red','pink');shape(b(59),'smile',4.4,390,150,'lemon','orange');shape(b(61),'taiwan',3.2,430,215,'green','gold',{climb:2.6})
 for(const k of[63,64,65,66])for(let i=0;i<3;i++){up(b(k)+i*BEAT/2,i===2?'mum':'peony',[k%2?1+i:5-i,3,k%2?5-i:1+i][i],340+28*i,140,i===2?'gold':'red',i===2?'red':'lemon',{climb:1.5})}
 for(const k of[63.5,64.5,65.5])bang(b(k),3+Math.sin(k*9)*2,300);both(b(66.5),200,'red',{way:1,lean:.4});for(let i=0;i<4;i++)up(b(67),'many',.6+i*1.7,370+24*(i%2),170,'red','lemon')
 // ---- 五　大橋瀑布，然後三尺玉：上去得很慢，全場安靜 ------------------------------------------------------------------------------------------------
 fall(b(68),'bridge',34,16,'silver',{gain:2.2});fall(b(70),'north',30,HANG.north-9,'silver',{y:HANG.north,gain:1.7});fall(b(72),'south',27,HANG.south-9,'silver',{y:HANG.south,gain:1.7});fall(b(76),'pier',18,HANG.pier-6,'silver',{y:HANG.pier,rainbow:true,gain:1.5})
 ;[[70,4.4],[72,1.4],[74,5.6],[76,2.4],[78,3.6],[78,.4]].forEach(([k,q],i)=>up(b(k),'palm',q,390+20*(i%3),205,'gold',i%2?'orange':'gold',{climb:2.6}))
 up(b(88),'mum',3.2,560,365,'gold','red',{climb:7.0,life:5.6,tail:1.7,big:true,gain:1.25});/* two answer it from the sides, quietly */up(b(90.3),'glitter',.8,350,170,'gold','silver',{climb:2.4});up(b(90.8),'glitter',5.4,350,170,'gold','silver',{climb:2.4})
 // ---- 六　百連發：一種顏色接一種顏色，從這頭打到那頭 --------------------------------------------------------------------------------------------------
 {const C=['red','orange','lemon','green','aqua','blue','violet','pink'];let T=b(92),i=0;while(T<b(111.5)){const f=(T-b(92))/b(19.5),k=Math.min(7,f*8|0),p=Math.abs(((i*(f<.42?.115:.085))%2)-1)*6;up(T,['peony','peony','mum','peony','ring'][i%5],p,340+80*Math.sin(i*.55),128+14*(i%3),C[k],C[(k+1)%8],{climb:1.35,life:1.95});T+=f<.42?BEAT:BEAT/2;i++}
  for(const[k,c]of[[96,'orange'],[100,'green'],[104,'blue'],[108,'violet'],[110,'pink']])both(b(k),200,c,{sweep:.6,lean:.4,b:c})}
 bang(b(111.5),1.5,320);bang(b(111.625),3,340);bang(b(111.75),4.5,320)
 // ---- 七　留白 ------------------------------------------------------------------------------------------------------------------------------
 up(b(114),'willow',4.2,300,120,'gold','gold',{climb:2.6});up(b(116),'glitter',1.2,330,120,'silver','silver',{climb:2.6})
 // ---- 八　金冠：左右呼應、三層一起、最後整片天空掛滿金線 ------------------------------------------------------------------------------------------------
 both(b(118),265,'gold',{lean:.55,count:30});both(b(118.5),220,'red',{sweep:.8,mid:true,lean:.4});up(b(118),'mum',3.2,440,225,'red','gold')
 for(let i=0;i<14;i++){const l=i%2,T=b(119)+i*BEAT*2;up(T,i%3?'mum':'peony',l?5.4:.8,350+30*(i%3),160,i%3?'gold':'red',i%3?'red':'lemon',{climb:1.5});up(T+BEAT/2,'peony',l?6:0,390,140,['orange','lemon','pink'][i%3],'red',{climb:1.5})}
 {const C=['red','lemon','green','aqua','blue','violet','pink','orange'];for(let i=0;i<28;i++)up(b(126)+i*BEAT,i%2?'mum':'peony',[0,5,2,6,3,1,4][i%7],400+40*(i%2),158,C[i%8],C[(i+3)%8],{climb:1.5});for(let i=0;i<7;i++){both(b(126)+i*BAR,150+8*i,i%2?'aqua':'silver',{way:i%3,lean:.42,sweep:i%2?.8:0,b:'silver'});up(b(126.5)+i*BAR,'glitter',[2,4,1,5,3,.5,5.5][i],330,140,'silver','silver',{climb:1.5})}
  for(let i=0;i<36;i++)up(b(133)+i*BEAT/2*1.05,['peony','mum','cross','peony'][i%4],(i*2.6)%6.4,340+100*((i*7)%5)/4,150,C[(i*3)%8],C[(i*3+4)%8],{climb:1.25,life:1.9})}
 both(b(137.7),240,'red',{lean:.5,count:28})
 for(let w=0;w<4;w++){for(let i=0;i<4;i++)up(b(138.4)+w*BAR*1.5,'willow',(w%2?.3:1)+i*1.7,410+34*((i+w)%2)+12*w,205+16*w,'gold','gold',{climb:1.7,life:4.4});both(b(138.4)+w*BAR*1.5,200+10*w,w%2?'silver':'gold',{lean:.5,count:24});if(w)up(b(138.4)+w*BAR*1.5+BEAT*2,'glitter',w%2?1.6:4.6,350,170,'silver','silver',{climb:1.5})}
 for(let i=0;i<7;i++)up(b(147),'willow',i,440+44*(i%2),270+30*(i%3===1),'gold','gold',{climb:3.6,life:7.5,tail:1.35,big:true});both(b(147),280,'gold',{lean:.6,count:30})
 for(let i=0;i<5;i++)bang(b(148.5)+i*BEAT/2,1+i,330+18*(i%2))
 return L.sort((p,q)=>p.t-q.t)}
/** whoever stays: the people of the town have some of their own left */
export function private_(t,rnd=Math.random){const q=[[300,214],[352,210],[402,372],[330,420],[300,520],[560,232],[240,560]][rnd()*7|0],p=spot(q[0]+rnd()*20,q[1]+rnd()*20),k=['peony','mum','peony','glitter','willow'][rnd()*5|0],c=['red','green','gold','lemon','violet','aqua','silver','pink'];return{T:t+1.4,t,kind:k,from:[p[0],8,p[1]],at:[p[0]+rnd()*16-8,72+46*rnd(),p[1]+rnd()*16-8],r:24+18*rnd(),a:k==='willow'?'gold':c[rnd()*8|0],b:c[rnd()*8|0],climb:1.4,small:true}}
/** lets the shells go by the clock. fw: Fireworks, eye: from where it is watched (x, z) */
export class Show{
 constructor(fw,eye,o={}){this.fw=fw;const M=fw.hang&&fw.hang(rigging());if(M&&fw.g.parent)fw.g.parent.add(M);this.eye=eye;this.year=o.year||2027;this.L=program(2027,String(this.year));this.t=o.at??-14;this.i=0;this.own=0;this.seek(this.t)}
 /** which way is right for whoever stands there */
 face(p){const x=p[0]-this.eye[0],z=p[2]-this.eye[1],l=Math.hypot(x,z)||1;return[-z/l,x/l]}
 send(c,late){return this.fw.fire({...c,late,face:this.face(c.at)})}
 /** to any moment: what hangs in the sky then is there */
 seek(t){const F=this.fw;F.clear();this.t=t;this.i=0;for(;this.i<this.L.length&&this.L[this.i].t<=t;this.i++){const c=this.L[this.i];if(c.T+(c.life??F.kinds[c.kind].life)>t)this.send(c,t-c.t)}this.own=Math.max(t,LENGTH+3)}
 /** the part of the evening it is, or null before and after */
 get part(){let p=null;for(const q of PARTS)if(this.t>=q.at*BAR)p=q;return this.t<LENGTH?p:null}
 step(dt){this.t+=dt;for(;this.i<this.L.length&&this.L[this.i].t<=this.t;this.i++)this.send(this.L[this.i],this.t-this.L[this.i].t);if(this.t>this.own){this.own=this.t+1.1+4.2*Math.random();this.send(private_(this.t),0)}}
}
