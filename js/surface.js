// What a road is made of. Most of it is tarmac; every road has a few bends that are not, and each kind of ground drives differently.
// A road writes down its pieces once (tracks.js: surf). Both cars, both phones, the picture and the sound read the same list.
// Pure logic (also runs in Node). s = metres along the road, d = metres right of the centre line.
const cl=(v,a,b)=>v<a?a:v>b?b:v,ease=x=>x*x*(3-2*x),mix=(a,b,k)=>a+(b-a)*k
/** 想調手感，改這張表就好
 *  n 名字　k 編號（畫面用）
 *  g 乾的時候抓得住幾成　w 下雨時再乘多少（1＝跟柏油一樣變滑，大於 1＝雨天反而好抓）
 *  b 煞車咬多緊　loose 鬆不鬆：車尾自己會飄、滑起來不花力氣、收得慢（0 到 1）
 *  drag 拖住車子（每秒掉幾公尺）　deep 有水或爛泥：越快拖越多　buzz 方向盤抖多少　soak 會不會把輪胎弄濕弄髒
 *  rut 車子掃乾淨的那一線裡，抓地是旁邊的幾倍　skin 薄薄一層，底下的柏油、人孔蓋還在　hard 鋪出來的，邊緣是直的
 *  lift 路面起伏，車子會變輕　tide 海浪一陣一陣打上來 */
export const SURFACE={
 tar:   {k:0, n:'柏油',       g:1,   w:1,   b:1,   loose:0,  drag:0,  deep:0,  buzz:0,  soak:0},
 ring:  {k:1, n:'止滑圈水泥', g:.975,w:1.13,b:.98, loose:0,  drag:0,  deep:0,  buzz:.34,soak:0,hard:1},
 red:   {k:2, n:'紅色防滑鋪面',g:1.15,w:1.08,b:1.20,loose:0,  drag:0,  deep:0,  buzz:.10,soak:0,hard:1,skin:1},
 gravel:{k:3, n:'碎石',       g:.62, w:1.02,b:.58, loose:1,  drag:.9, deep:0,  buzz:.62,soak:0},
 steel: {k:4, n:'鋼便橋',     g:.84, w:.78, b:.82, loose:.25,drag:0,  deep:0,  buzz:.45,soak:0,hard:1},
 ford:  {k:5, n:'過水路面',   g:.74, w:1,   b:.70, loose:.30,drag:.5, deep:1,  buzz:.20,soak:1,hard:1},
 slab:  {k:6, n:'老石板',     g:.88, w:.80, b:.80, loose:.20,drag:0,  deep:0,  buzz:.36,soak:0,hard:1},
 rail:  {k:7, n:'平交道',     g:.66, w:.74, b:.60, loose:.25,drag:0,  deep:0,  buzz:.50,soak:0,hard:1},
 moss:  {k:8, n:'青苔',       g:.48, w:.84, b:.38, loose:.15,drag:0,  deep:0,  buzz:0,  soak:0,skin:1},
 heave: {k:9, n:'龜裂起伏',   g:.90, w:1,   b:.88, loose:.20,drag:0,  deep:0,  buzz:.46,soak:0,lift:1},
 mud:   {k:10,n:'泥流',       g:.52, w:.86, b:.45, loose:.80,drag:1.2,deep:.35,buzz:.12,soak:1,rut:1.16},
 dust:  {k:11,n:'粉塵',       g:.66, w:.74, b:.60, loose:.90,drag:.25,deep:0,  buzz:.10,soak:0},
 hail:  {k:12,n:'冰雹',       g:.42, w:1,   b:.36, loose:.30,drag:.30,deep:0,  buzz:.34,soak:0,rut:2.05},
 seep:  {k:13,n:'山泉',       g:.72, w:1,   b:.62, loose:.15,drag:.1, deep:.28,buzz:.04,soak:1,skin:1},
 ice:   {k:14,n:'暗冰',       g:.30, w:1,   b:.22, loose:.15,drag:0,  deep:0,  buzz:0,  soak:0},
 bars:  {k:15,n:'跳動標線',   g:.86, w:.74, b:.78, loose:.30,drag:0,  deep:0,  buzz:1,  soak:0,hard:1,skin:1},
 leaves:{k:16,n:'落葉',       g:.47, w:.80, b:.40, loose:.25,drag:0,  deep:0,  buzz:.05,soak:0,rut:2.05},
 sand:  {k:17,n:'砂',         g:.56, w:1.06,b:.50, loose:.95,drag:.5, deep:0,  buzz:.16,soak:0},
 oil:   {k:18,n:'油',         g:.36, w:.86, b:.28, loose:.10,drag:0,  deep:0,  buzz:0,  soak:1,skin:1},
 bleed: {k:19,n:'泛油路面',   g:.78, w:.70, b:.70, loose:.10,drag:0,  deep:0,  buzz:0,  soak:0,hard:1,skin:1},
 wave:  {k:20,n:'浪打得到的路',g:1,  w:1,   b:1,   loose:0,  drag:0,  deep:0,  buzz:0,  soak:0,skin:1,tide:1},
 fruit: {k:21,n:'踩爛的甜柿', g:.56, w:.90, b:.46, loose:.25,drag:.2, deep:0,  buzz:.14,soak:0,skin:1},
 frost: {k:23,n:'夜裡結的冰', g:.36, w:1,   b:.28, loose:.12,drag:0,  deep:0,  buzz:0,  soak:0},/* only on the one night of the story */
 worn:  {k:22,n:'磨亮的石板', g:.54, w:.78, b:.42, loose:.10,drag:0,  deep:0,  buzz:.05,soak:0,skin:1},
}
export const KINDS=Object.keys(SURFACE).sort((a,b)=>SURFACE[a].k-SURFACE[b].k)
/** wet tyres hold this much less, and take this long to dry (s) */
export const SOAK={loss:.13,dry:2.3}
/** length of one deck panel of the steel bridge, of one slab of the concrete, and of one row of old paving stones (m) */
export const PANEL=3.05,SLAB=5.2,ROW=.62
/** a piece that covers only a part of the road tapers toward both ends as if the edge of the road lay here (m) */
export const RW=5.6
/** 車子來來去去掃乾淨的那一條（落葉、冰雹堆在中線和兩邊）：離路中央幾公尺、半寬 */
export const RUT={m:1.82,w:1.28}
/** 760 公釐軌距：兩條鐵軌離中線多遠（公尺） */
export const GAUGE=.381
/** 海浪：每隔幾秒一道、第一道什麼時候來、水花幾秒後落在路面、路面多久才退乾、濕的時候少抓多少、被水打到往山壁推多少 */
export const SEA={every:6.6,first:2.4,land:1.35,dry:2.5,loss:.42,push:4.6}
/** 風口的側風：每秒每秒幾公尺 */
export const GALE=3.7
const frac=x=>x-Math.floor(x)
/** the wave that is under way t seconds after the start: which one, how long ago it struck the rocks, how big it is. The same for both cars, both phones and the film afterwards */
export function swell(t,o={}){const q=(t-SEA.first)/SEA.every,n=Math.floor(q);o.n=n;o.age=(q-n)*SEA.every;o.size=n<0?0:.72+.28*frac(Math.sin(n*12.9898+4.1)*43758.5453);return o}
const W0={};
/** how much water it has left on the road, 0..1 */
export function tideAt(t){const w=swell(t,W0),a=w.age-SEA.land,p=frac(Math.sin((w.n-1)*12.9898+4.1)*43758.5453)*.28+.72;return cl((a>0?w.size*Math.exp(-a/SEA.dry):0)+(w.n>0?p*Math.exp(-(w.age+SEA.every-SEA.land)/SEA.dry):0),0,1)}
/** the wind in the gap: never still, 0.2..1.2 */
export const gust=t=>.68+.34*Math.sin(t*1.7+.4)+.18*Math.sin(t*4.3+1.9)
/** lay the pieces into a track. [from, to, kind, left edge, right edge, slant] — without edges a piece covers the whole road, 9 means "as far as the road goes".
 *  Instead of the edges a trail can be given: {on:[[s,d],...],w} lies along those points, {off:[[s,d],...],w} covers everything but a lane along them.
 *  Later pieces lie on top of earlier ones. cold: springs that run over the road are frozen */
export function pave(t,list,cold,frost){
 if(list&&!frost)list=list.filter(p=>p[2]!=='frost');if(list&&!list.length)list=null;t.frosty=!!frost;
 t.surfs=list||null;t.pcs=t.pa=t.gripD=t.gripW=t.dusty=null
 if(!list)return t
 const n=t.n,P=t.pcs=list.map(([a,b,kind,lo,hi,sl])=>{const name=cold&&kind==='seep'?'ice':kind,q=SURFACE[name],o=lo&&typeof lo==='object'?lo:null;return{a,b,name,q,k:q.k,on:o&&o.on||null,off:o&&o.off||null,w:o?o.w:0,part:!!(o&&o.on)||!o&&lo!==undefined&&lo!==null,lo:o?-9:lo??-9,hi:o?9:hi??9,soft:!q.hard,sl:sl||0,m:(a+b)/2}})
 const A=t.pa=new Array(n).fill(null);for(const p of P){const e=Math.abs(p.sl)*7;for(let i=Math.max(0,Math.ceil(p.a-e)-1);i<Math.min(n,p.b+e);i++)(A[i]||(A[i]=[])).push(p)}
 {const D=P.filter(p=>p.k===11||p.k===17&&!p.part);t.dusty=D.length?D:null}
 // behind a ford or a spill the tyres are still wet
 const D=t.gripD=new Float32Array(n).fill(1),W=t.gripW=new Float32Array(n).fill(1)
 for(const p of P)if(p.q.soak&&!p.part)for(let i=Math.floor(p.b),u=0;i<n&&u<75;i++,u++){const k=1-SOAK.loss*Math.exp(-u/(17*SOAK.dry));D[i]*=k;W[i]*=.5+.5*k}
 return t
}
/** where a trail runs at s. world.js writes the same sum into the shader */
export const trail=(P,s)=>{let c=P[0][1];for(let i=1;i<P.length;i++)c+=(P[i][1]-P[i-1][1])*ease(cl((s-P[i-1][0])/(P[i][0]-P[i-1][0]),0,1));return c}
/** the part of the road a piece covers at s: left edge, right edge */
const E=[0,0];
export function span(p,s,o=E){let lo=p.lo,hi=p.hi;if(p.on){const c=trail(p.on,s),x=(s-p.m)/((p.b-p.a)/2),w=p.w*Math.sqrt(Math.max(0,1-x*x*x*x));lo=c-w;hi=c+w}else if(p.part&&p.soft){const x=(s-p.m)/((p.b-p.a)/2),w=Math.sqrt(Math.max(0,1-x*x*x*x));if(lo<=-9)hi=-RW+(hi+RW)*w;else if(hi>=9)lo=RW-(RW-lo)*w;else{const c=(lo+hi)/2,h=(hi-lo)/2*w;lo=c-h;hi=c+h}}o[0]=lo;o[1]=hi;return o}
const covers=(p,s,d)=>{const q=s-p.sl*d;if(q<p.a||q>=p.b)return false;if(!p.part)return true;span(p,q);return d>E[0]&&d<E[1]}
/** the piece that lies on top at (s,d), or null */
export function patchAt(t,s,d=0){const L=t.pa&&t.pa[cl(s|0,0,t.n-1)];if(L)for(let j=L.length-1;j>=0;j--)if(covers(L[j],s,d))return L[j];return null}
export const kindAt=(t,s,d)=>{const p=patchAt(t,s,d);return p?p.k:0}
export const nameAt=(t,s,d)=>KINDS[kindAt(t,s,d)]
/** inside the lane the traffic has swept? */
export const swept=(p,s,d)=>p.off?Math.abs(d-trail(p.off,s))<p.w:!!p.q.rut&&!p.part&&Math.abs(Math.abs(d)-RUT.m)<RUT.w
const hold=(p,s,d,rain)=>{const q=p.q;let g=q.g*(rain?q.w:1);if(q.rut&&swept(p,s,d))g=Math.min(rain?.96:1,g*q.rut);if(q.tide)g=1-SEA.loss*.42;return g}
/** share of the grip of tarmac at s for a car whose middle runs at d, for whoever plans ahead */
export function gripAt(t,s,rain,d){if(!t.pa)return 1;const i=cl(s|0,0,t.n-1),q=rain?t.gripW[i]:t.gripD[i];if(!t.pa[i])return q;let g=0;for(let j=0;j<4;j++){const e=d===undefined?[-2.6,-1.05,1.05,2.6][j]:d+(j&1?.77:-.77)*(j>1?.94:1),p=patchAt(t,s,e);g+=p?hold(p,s,e,rain):1}return g*.25*q}
/** what is under the four wheels of a car. C.sg grip, C.sb brakes, C.ls how loose, C.sd what holds it back (m/s2), C.bz how much the wheel shakes, C.soak how wet the tyres are, C.on the kind under the nose; each wheel: w.on */
export function feel(C,dt,spd){
 const t=C.tr;if(!t.pa)return
 if(C.lt===undefined)C.lt=1
 const A=t.pa[cl(C.s|0,0,t.n-1)];if(!A&&!C.far&&!C.on&&!C.soak&&C.sg===1){for(let i=0;i<4;i++)C.w[i].on=null;return}
 const rain=C.rainTime!=null?1:0;let g=0,b=0,l=0,d=0,z=0,w=0,hv=0,sea=0,any=0
 for(let i=0;i<4;i++){const o=C.w[i],p=o.on=patchAt(t,o.s,o.d);if(!p){g+=1;b+=1;continue}any=1;const q=p.q,r=q.rut&&swept(p,o.s,o.d);g+=r?Math.min(rain?.96:1,q.g*(rain?q.w:1)*q.rut):q.g*(rain?q.w:1);b+=r?Math.min(1,q.b*q.rut):q.b;l+=q.loose*(r?.35:1);z+=q.buzz;w+=q.soak;hv+=q.lift||0;sea+=q.tide||0;d+=(q.drag+q.deep*cl(spd/24,0,1.5)**2*3.4)*(r?.6:1)}
 C.far=any
 const k=1-Math.exp(-dt*22);C.soak=w>1?Math.min(1,C.soak+dt*6):Math.max(0,C.soak-dt/SOAK.dry)
 let dry=1-SOAK.loss*(w>1?0:ease(C.soak))*(rain?.5:1)
 // on broken ground the car leaves its springs at every crest: no weight on the tyres, no grip
 if(hv){let F=0;for(const o of C.w)F+=o.Fz;C.lt+=(cl(F/(C.sp.m*9.81),.30,1.18)-C.lt)*Math.min(1,dt*30);dry*=mix(1,.30+.70*C.lt,hv/4)}else C.lt=1
 // the sea
 if(sea){const T=C.clock||0,W=tideAt(T),v=swell(T,W0),x=v.age-SEA.land;dry*=1-SEA.loss*W*sea/4;d+=W*sea*.7;l+=W*sea*.5;
  if(x>-.16&&x<.34&&v.size>0&&spd>4){/* green water comes down: it shoves the car over to the rock face */const q=SEA.push*v.size*(1-Math.abs(x-.09)/.25)*dt*sea/4,a=t.th_(C.s);if(q>0){C.vx+=Math.sin(a)*q;C.vz-=Math.cos(a)*q}if(C.surf!==v.n){C.surf=v.n;C.ev.push({t:'surf',v:v.size,spd})}}}
 C.sg+=(g*.25*dry-C.sg)*k;C.sb+=(b*.25-C.sb)*k;C.ls+=(l*.25-C.ls)*k;C.sd+=(d*.25-C.sd)*k;C.bz+=(z*.25*cl(spd/14,0,1)-C.bz)*k
 if(!any&&Math.abs(C.sg-1)<.002&&C.soak<=0){C.sg=C.sb=1;C.ls=C.sd=C.bz=0}
 const f=C.w[0].on||C.w[1].on,on=f?f.k:0;if(on!==C.on){C.ev.push({t:'onto',k:on,from:C.on,v:spd});C.on=on}
 // plates and joints
 if(on===4||on===1){const L=on===4?PANEL:SLAB,p=Math.floor(C.w[0].s/L);if(p!==C.pl){if(C.pl!=null&&Math.abs(p-C.pl)===1&&spd>3)C.ev.push({t:'plate',k:on,v:spd});C.pl=p}}else C.pl=null
 // rails: each axle knocks over each of them, and a front wheel that is turned gets caught and thrown along the steel
 for(let i=0;i<4;i+=2)for(let j=0;j<2;j++){const o=C.w[i+j],p=o.on,x=p&&p.k===7?o.s-p.sl*o.d-p.m:null;if(x!==null&&o.rx!=null&&spd>2)for(const e of[-GAUGE,GAUGE])if((o.rx-e)*(x-e)<=0&&o.rx!==x){if(!j)C.ev.push({t:'plate',k:7,v:spd,w4:i});if(!i&&C.asst.lim>0){const q=cl(Math.abs(C.beta||0)*1.5+Math.abs(C.steerA)*2.4+(C.brk>.12?.35:0)-.22,0,1);C.yk+=(p.sl>0?-1:1)*q*.55*cl(spd/16,.3,1.3)}}o.rx=x}
}
/** the wind in a gap in the ridge pushes everything that passes. t.gale=[from, to, way it blows: 1 right, -1 left] */
export function blow(C,dt){const W=C.tr.gale;if(!W||C.s<W[0]-14||C.s>W[1]+14)return C.wind=0;const e=cl((C.s-W[0]+14)/18,0,1)*cl((W[1]+14-C.s)/18,0,1),a=GALE*e*gust(C.clock||0)*W[2],h=C.tr.th_(C.s);C.wind=a;if(C.spd>3){C.vx-=Math.sin(h)*a*dt;C.vz+=Math.cos(h)*a*dt}return a}
export function feelReset(C){C.sg=C.sb=C.lt=1;C.ls=C.sd=C.bz=C.soak=C.wind=0;C.surf=null;C.far=0;C.on=C.tr&&C.tr.pa?kindAt(C.tr,C.s||0,C.d||0):0;C.pl=null;for(const o of C.w)o.on=o.rx=null;if(C.tr&&C.tr.pa)C.sg=gripAt(C.tr,C.s||0,C.rainTime!=null,C.d||0)}
/** how thick the dust of the car in front still hangs where the other one drives now, 0..1: whoever goes through first sees the road, the other one does not. gatefx.js draws it, ai.js lifts for it. M: an empty list that this keeps for itself */
export function follow(t,c,o,M,now){
 if(!t.dusty)return 0
 // when did he pass each stretch of ten metres? The list forgets by itself when time runs backwards (a film, a new start)
 if(M.now>now+.01||now-(M.now??now)>1.5){M.length=0;M.at=-1}
 M.now=now;const i=o.s/10|0;if(M.at!==i){M.at=i;M[i]=now}
 if(o.s<c.s+2)return 0
 const up=(a,b,x)=>ease(cl((x-a)/(b-a),0,1))
 for(const p of t.dusty)if(c.s>p.a-14&&c.s<p.b+6&&o.s>p.a){const a=now-(M[(c.s+14)/10|0]??now);return a<0||a>4.5?0:Math.exp(-a/1.7)*up(3,11,o.spd||0)*up(p.a-14,p.a+12,c.s)}
 return 0
}
/** how much the ground lifts one tyre there (m), on top of what the road does by itself. p: the piece it stands on */
export function rough(p,s,d,spd){const k=p.k
 if(k===3){const f=cl(spd/9,0,1);return f*(.0125*Math.sin(s*1.31+d*1.7)+.0095*Math.sin(s*2.87-d*2.9)+.0060*Math.sin(s*5.3+d*4.1)-.012*Math.exp(-(((Math.abs(d)-1.35)/.42)**2)))}
 if(k===4){const u=((s%PANEL)+PANEL)%PANEL;return .0045*Math.sin(u/PANEL*Math.PI)-(u<.09||u>PANEL-.09?.006:0)}
 if(k===1){const u=((s%SLAB)+SLAB)%SLAB;return u<.07?-.007:.0012*Math.sin(s*9.7)}
 if(k===5)return .006*Math.sin(s*1.9+d*1.3)
 if(k===6){const u=frac(s/ROW)*ROW;return .0042*Math.sin(Math.floor(s/ROW)*2.4+Math.floor(d/.86)*5.1)-(u<.05?.007:0)}
 if(k===7){const x=(s-p.sl*d-p.m)/Math.hypot(1,p.sl),e=Math.abs(Math.abs(x)-GAUGE);return e<.036?.011:Math.abs(x)<GAUGE&&e<.095?-.020:.002*Math.sin(s*7+d*5)}
 if(k===9){const e=ease(cl(Math.min(s-p.a,p.b-s)/9,0,1));return e*heave(s,d)}
 if(k===10)return .009*Math.sin(s*1.13+d*.9)+.006*Math.sin(s*2.7-d*2.2)
 if(k===12)return .0030*Math.sin(s*9.1+d*7.3)
 if(k===15)return frac(s/.30)<.36?.006:0
 if(k===17)return .009*Math.sin(s*2.1+d*1.3)+.005*Math.sin(s*4.9-d*2.7)
 return 0
}
/** the swell of a road whose bed has moved (m). world.js shades the same waves */
export const heave=(s,d)=>.040*Math.sin(s*.86+d*.32+.6)+.024*Math.sin(s*1.57-d*.55)+.010*Math.sin(s*3.3+d*1.2)
