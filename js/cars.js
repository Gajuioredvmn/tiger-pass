// Car data. Dimensions, masses, gearing and engine curves follow real cars of the same class (1:1 scale); the cars themselves are original.
// Front, tail, flank and mirror extents measured from the rendered meshes.
// Widen the hull only near the mirrors so bumpers can still run close.
export const bodyBounds={
 tsubame:[2.11,2.27,.845,.968],
 kitsune:[2.28,2.35,.886,.999],
 okami:[2.30,2.43,.908,1.018],
 shihu:[2.15,2.06,.866,.997],
 mikado:[2.24,2.25,.893,.989],
 rusa:[2.20,2.28,.893,1.015],
 dumper:[3.92,4.36,1.25,1.25]
};
const P=(...a)=>a;
export const CARS={
 tsubame:{id:'tsubame',name:'藍鵲 MAGPIE RS16',cls:'FR・自然進氣 1.6',blurb:'945 公斤的輕量後驅。直線最慢，但最聽話，煞車最短，新手和高手都開得快。',
  L:4.215,W:1.655,H:1.300,wb:2.405,tf:1.400,tr:1.395,m:1010,front:.525,hcg:.46,Rw:.293,tw:.195,cda:.60,cl:.05,drive:'RWD',lock:40,
  eng:{type:'na4',idle:950,red:8200,lim:8600,inertia:.105,rpm:P(800,2000,3000,4000,5000,5800,6500,7200,7900,8400,8800),nm:P(92,118,132,146,160,169,168,163,153,140,118),fric:P(14,.0032),turbo:0},
  gears:[3.587,2.022,1.460,1.130,.920],fd:4.78,ps:172,nm:169,mu:1.215,brk:1.0,kf:31000,kr:27000,arbf:14500,arbr:9500,bias:.655,lsd:.45,sound:'na4'},
 kitsune:{id:'kitsune',name:'雲豹 YUNBAO 20T',cls:'FR・渦輪 2.0',blurb:'渦輪後驅。滑起來一開油門，車尾就繼續往外掃，角度最大也最難收。',
  L:4.520,W:1.755,H:1.265,wb:2.525,tf:1.505,tr:1.500,m:1290,front:.545,hcg:.455,Rw:.312,tw:.225,cda:.62,cl:.10,drive:'RWD',lock:42,
  eng:{type:'t4',idle:900,red:7300,lim:7600,inertia:.150,rpm:P(800,2000,3000,3800,4400,5200,6000,6600,7200,7600),nm:P(120,165,185,196,202,202,196,186,168,146),fric:P(18,.0038),turbo:.80,spool:3200,lag:.42},
  gears:[3.321,1.902,1.308,1.000,.759],fd:4.083,ps:295,nm:364,mu:1.20,brk:1.03,kf:41000,kr:35000,arbf:19000,arbr:12500,bias:.665,lsd:.55,sound:'t4',
  hd:{nose:.93,grip:.995,lag:1.08,kick:1.1,wide:.11,hold:.9,holdT:.5,cost:.95,power:.75,stop:.94}},
 okami:{id:'okami',name:'黑熊 BLACKBEAR GT-4',cls:'四驅・雙渦輪直六 2.6',blurb:'四驅直六。車頭重，方向慢半拍，煞車要早；一對準出口，四輪一起把你推出去。',
  L:4.600,W:1.795,H:1.345,wb:2.615,tf:1.500,tr:1.505,m:1540,front:.570,hcg:.485,Rw:.320,tw:.245,cda:.68,cl:.12,drive:'AWD',split:.32,lock:36,
  eng:{type:'t6',idle:900,red:7800,lim:8100,inertia:.175,rpm:P(800,2000,3000,4000,4600,5400,6200,6800,7600,8100),nm:P(135,180,205,222,228,228,222,212,190,165),fric:P(24,.0044),turbo:.74,spool:3300,lag:.50},
  gears:[3.214,1.925,1.302,1.000,.752],fd:4.111,ps:345,nm:396,mu:1.20,brk:1.02,kf:50000,kr:42000,arbf:23000,arbr:16500,bias:.675,lsd:.50,sound:'t6',
  hd:{nose:.62,turn:.95,grip:.98,lag:1.25,kick:.75,wide:-.1,hold:1.6,holdT:3.2,swing:.7,power:-.8,stop:.88,out:1.5,pull:1.5}},
 shihu:{id:'shihu',name:'石虎 SHIHU 16R',cls:'FF・自然進氣 1.6 高轉',blurb:'前輪驅動的掀背。車頭最靈。彎裡踩著油門車子會自己拉直，放開油門車尾才跟著甩；過了六千轉一路拉到九千。',
  L:4.060,W:1.690,H:1.345,wb:2.570,tf:1.475,tr:1.468,m:1100,front:.610,hcg:.455,Rw:.300,tw:.205,cda:.58,cl:.05,drive:'FWD',lock:38,
  eng:{type:'vt4',idle:950,red:8800,lim:9200,inertia:.098,rpm:P(800,2000,3000,4000,5000,5700,6200,7000,7800,8500,9100),nm:P(90,120,133,141,148,151,170,176,172,163,142),fric:P(14,.0031),turbo:0},
  gears:[3.230,2.105,1.458,1.107,.848],fd:4.785,ps:200,nm:176,mu:1.222,brk:1.0,kf:35000,kr:30500,arbf:13500,arbr:13500,bias:.665,lsd:.42,sound:'vt4',
  hd:{nose:1.5,turn:1.06,grip:1.025,lag:.8,kick:.8,wide:-.08,hold:.7,holdT:7,power:-2,lift:.6,out:.85,pull:.4,swing:1.1}},
 mikado:{id:'mikado',name:'帝雉 MIKADO RE13',cls:'FR・轉子雙渦輪 1.3',blurb:'轉子引擎藏在前軸後面，前後五五分、重心全車最低。左邊甩到右邊只要一瞬間，連續彎最拿手。',
  L:4.285,W:1.760,H:1.230,wb:2.425,tf:1.470,tr:1.492,m:1325,front:.505,hcg:.435,Rw:.312,tw:.235,cda:.58,cl:.09,drive:'RWD',lock:41,
  eng:{type:'re2',idle:850,red:8000,lim:8400,inertia:.100,rpm:P(800,2000,3000,4000,4800,5600,6500,7200,8000,8500),nm:P(104,148,174,184,185,187,187,179,160,136),fric:P(13,.0031),turbo:.70,spool:2900,lag:.34},
  gears:[3.483,2.015,1.391,1.000,.762],fd:4.100,ps:295,nm:318,mu:1.212,brk:1.03,kf:43000,kr:37500,arbf:19500,arbr:13500,bias:.650,lsd:.52,sound:'re2',
  hd:{nose:1.25,turn:1.02,grip:1.01,lag:.85,kick:1.05,wide:.03,holdT:.9,swing:1.8}},
 rusa:{id:'rusa',name:'水鹿 RUSA 20R',cls:'四驅・水平對臥渦輪 2.0',blurb:'拉力賽車的底子，四輪一起滑，橫著也不太掉速，還在滑就能踩油門。車頭偏重，入彎要早。',
  L:4.380,W:1.745,H:1.410,wb:2.525,tf:1.480,tr:1.486,m:1355,front:.585,hcg:.475,Rw:.318,tw:.225,cda:.68,cl:.13,drive:'AWD',split:.40,lock:37,
  eng:{type:'b4t',idle:850,red:7700,lim:8000,inertia:.150,rpm:P(800,2000,3000,3600,4200,5000,5800,6500,7200,7800),nm:P(115,158,186,200,204,200,190,178,160,138),fric:P(19,.0039),turbo:.78,spool:3100,lag:.46},
  gears:[3.166,1.882,1.296,.972,.738],fd:4.444,ps:293,nm:363,mu:1.205,brk:1.02,kf:46500,kr:40000,arbf:20000,arbr:15500,bias:.668,lsd:.52,sound:'b4t',
  hd:{nose:.8,turn:.98,grip:.985,lag:1.12,wide:.05,hold:.7,holdT:1.1,cost:.55,stop:.95,out:1.2,pull:2,swing:.95}},
};
/** the lorries of the story (tools/car/haul.py). Nobody can choose them; voice: whose engine they borrow */
export const HAUL={
 truck:{id:'truck',name:'小貨車',voice:'tsubame',L:4.300,W:1.660,H:1.980,wb:2.500,tf:1.400,tr:1.400,m:1480,front:.50,hcg:.56,Rw:.285,tw:.175,cda:.80,cl:.0,drive:'RWD',lock:36,
  eng:{type:'na4',idle:900,red:7400,lim:7800,inertia:.140,rpm:P(800,2000,3000,4000,5000,5800,6500,7200,7800),nm:P(150,196,214,226,236,238,226,204,170),fric:P(16,.0034),turbo:0},
  gears:[3.750,2.180,1.480,1.110,.880],fd:4.90,ps:220,nm:238,mu:1.150,brk:1.0,kf:42000,kr:44000,arbf:22000,arbr:15000,bias:.640,lsd:.45,sound:'na4',hd:{nose:.85,lag:1.1,cost:.8}},
 /* ten wheels, twenty-one tons with its load. It is not driven by sim.js: heavy.js rolls it along the road */
 dumper:{id:'dumper',name:'砂石車',voice:'okami',L:8.200,W:2.490,H:2.980,wb:4.900,tf:2.050,tr:1.840,m:21000,front:.36,hcg:1.10,Rw:.520,tw:.285,cda:4.2,cl:.0,drive:'RWD',lock:40,
  eng:{type:'t6',idle:620,red:2600,lim:2800,inertia:2.4,rpm:P(500,900,1300,1700,2100,2500,2800),nm:P(900,1500,1900,1900,1700,1400,900),fric:P(90,.05),turbo:.4,spool:1100,lag:.6},
  gears:[6.800,4.200,2.700,1.800,1.250,.900],fd:5.2,ps:400,nm:1900,mu:.90,brk:.8,kf:420000,kr:900000,arbf:90000,arbr:160000,bias:.45,lsd:.45,sound:'t6'},
};
/* the snow plough of the highway office: the same lorry, a blade in front, salt behind */
HAUL.plow={...HAUL.dumper,id:'plow',name:'鏟雪車',L:9.1,W:2.60};
export const spec0=id=>CARS[id]||HAUL[id];export const voiceOf=id=>HAUL[id]?HAUL[id].voice:id;
/** each car in one line, for the selection page. The bars beside it are measured (bench.js); what makes the cars differ is hd above, explained in drive.js */
export const SAY={tsubame:'最聽話，煞車最短，下坡誰都追不到',kitsune:'車尾最野，油門一開就往外掃',okami:'車頭重、要早點煞，出彎像被人推',shihu:'踩油門拉直，放油門車尾就跑',mikado:'左右換邊最快，連續彎跳著過',rusa:'四輪一起滑，滑著也不太掉速'};
// ---- mountain-road tuning: every part is a trade-off, not a straight upgrade. What a part does to the spec is in buildSpec, what it does to the
// ---- feel (the numbers of drive.js) in FEEL; tests/parts.mjs drives every one of them and checks that it does what is written here ----------------------
export const TUNE={
 engine:{n:'引擎',o:[['標準','原廠設定，哪個轉速都有一點力'],['高角凸輪','轉速拉高才有力，馬力多一成五，紅線多 400 轉。低轉變空'],['低扭晶片','一踩就有力，出彎快。拉到高轉先沒氣']]},
 pipe:{n:'排氣管',o:[['原廠尾管','安靜'],['砲管尾段','高轉多一點馬力，聲音變厚'],['全段直通','馬力多最多，收油會噴火。低轉沒力，整座山都聽得到']]},
 final:{n:'終傳比',o:[['標準','原廠齒比'],['加速型','出彎衝得快，換檔變忙，長直線先到頂'],['極速型','檔位拉長，長直線最快，出彎慢半拍']]},
 susp:{n:'避震器',o:[['街道','軟。車身慢半拍才跟上，路爛也不怕'],['山路','車高降一點，反應剛好'],['硬派','方向一打車就到。水溝蓋和爛路會跳，抓地少一點']]},
 brake:{n:'煞車平衡',o:[['偏前','煞得最短，車尾很穩，要甩比較難'],['均衡','標準'],['偏後','點一下車尾就飛出去，角度大。煞車變長']]},
 tire:{n:'輪胎',o:[['街胎','什麼都還可以，不怕熱'],['半熱熔','抓地最好，煞車也短。一甩就吃速度，甩太久會過熱'],['甩尾胎','滑得又久又遠，也不太掉速。抓地最差']]},
 diff:{n:'LSD 限滑',o:[['1 Way','入彎最順，油門一收車尾就回來'],['1.5 Way','標準'],['2 Way','滑起來停不下來，出彎推得猛。入彎會推頭']]},
 weight:{n:'輕量化',o:[['保留內裝','舒服，重'],['拆後座','輕 35 公斤'],['碳纖蓋＋拆光','輕 70 公斤，換邊快。車尾變輕，比較會跑']]},
 aero:{n:'空力',o:[['無','長直線最快'],['小尾翼','高速彎穩一點'],['GT 尾翼','高速彎抓得很緊，車尾也穩。長直線變慢']]},
 kit:{n:'車身套件',o:[['原廠','窄，好閃'],['側裙下巴包','底下的風變順，長直線快一點'],['寬體','輪子外推，彎裡抓得更牢。車寬了八公分，窄路會擠，換邊也慢']]},
};
export const TUNE_DEF={engine:0,pipe:0,final:0,susp:1,brake:1,tire:0,diff:1,weight:0,aero:0,kit:0};
/** what each choice does to the feel of the car, on top of its own character. Factors multiply; wide, power and lift add up. The standard part has none */
export const FEEL={
 engine:[0,{low:.93,high:1.03,out:.9},{low:1.05,high:.97,out:1.12,pull:1.1}],
 pipe:[0,0,{low:.94}],
 final:[0,{low:1.10,high:.96,out:1.15},{low:.93,high:1.06,out:.85}],
 susp:[{nose:.78,lag:1.22,swing:.80,bump:.4},0,{nose:1.25,lag:.80,swing:1.22,bump:1.7}],
 brake:[{kick:.72,wide:-.05,hold:1.35,stop:1.06},0,{kick:1.20,wide:.07,lift:.18,stop:.93}],
 tire:[0,{wide:-.06,hold:1.4,holdT:1.35,cost:1.45,stop:1.05},{wide:.09,hold:.7,holdT:.55,cost:.70,grip:.975,stop:.95}],
 diff:[{turn:1.05,hold:1.5,holdT:1.45,out:.9},0,{turn:.94,hold:.55,holdT:.55,out:1.15,pull:1.25}],
 weight:[0,{nose:1.03,swing:1.07,stop:1.015},{nose:1.07,swing:1.16,stop:1.03,kick:1.08,hold:.86}],
 aero:[0,{high:.985,hold:1.1},{high:.93,wide:-.03,hold:1.2,swing:.94}],
 kit:[0,{high:1.035},{high:.98,grip:1.035,nose:.94,swing:.88,stop:1.01}],
};
const PLUS={wide:1,power:1,lift:1};
export const PAINTS=[['珍珠白','#dfe1df',.28,.0],['消光槍灰','#4c5157',.55,.25],['朱紅','#b3170f',.24,.0],['山吹黃','#e39a0c',.26,.0],['夜藍','#10275e',.22,.35],['墨黑','#0b0c0e',.18,.1],['抹茶','#5b7a3a',.30,.05],['紫電','#4a1f6e',.22,.4],['帝雉藍','#0e1046',.17,.55],['拉力藍','#0e45bd',.22,.25]];
export const WHEELS=['八爪','網狀','五幅深唇','六幅','條碼盤'];
export const AR={mu:1.32,turn:1.16,push:1.42,brake:1.34,stiff:1.45,show:1.2};// show = what the speedometer adds, as arcade cabinets do
export function buildSpec(id,tune={}){const b=spec0(id),t={...TUNE_DEF,...tune};const c=JSON.parse(JSON.stringify(b));c.tune=t;const e=c.eng;
 const push=f=>{e.nm=e.nm.map((v,i)=>v*f(e.rpm[i]/e.red));};
 if(t.pipe===1){push(r=>r<.45?.98:r<.62?1:1.035);c.m-=6;}
 if(t.pipe===2){push(r=>r<.45?.90:r<.62?.98:1.08);c.m-=14;if(e.turbo)e.lag*=.85;}
 if(t.engine===1){push(r=>r<.50?.80:r<.70?.90:r<.80?1.03:1.13);e.red+=400;e.lim+=400;e.rpm=e.rpm.map((r,i)=>i>=e.rpm.length-2?r+400:r);if(e.turbo)e.lag*=1.25;}
 if(t.engine===2){push(r=>r<.70?1.15:r<.84?1.03:.90);if(e.turbo){e.spool-=400;e.lag*=.82;}}
 c.fd*=[1,1.13,.88][t.final];
 const s=[[.82,.8,.0],[1.12,1.15,-.018],[1.55,1.6,-.034]][t.susp];c.kf*=s[0];c.kr*=s[0];c.arbf*=s[1];c.arbr*=s[1];c.drop=s[2];c.hcg+=s[2]*.8;
 c.bias+=[.035,0,-.045][t.brake];
 c.muF=c.mu*[.985,1.035,.985][t.tire];c.muR=c.mu*[1,1.05,.955][t.tire];c.heatK=[.7,1.45,1.0][t.tire];
 c.lsd=[c.lsd*.75,c.lsd,c.lsd*1.35][t.diff];c.lsdC=[.05,.55,1.0][t.diff];
 const w=[0,35,70][t.weight];c.m-=w;c.front+=[0,.008,.012][t.weight];
 c.cda+=[0,.03,.13][t.aero]+[0,-.045,.06][t.kit];c.cl+=[0,.24,.52][t.aero]+[0,.04,.05][t.kit];c.clR=[.5,.62,.72][t.aero];
 if(t.kit===1)c.m+=5;if(t.kit===2){c.m+=16;c.W+=.08;c.tf+=.09;c.tr+=.09;c.tw+=.02;}
 // the mountain is driven at arcade pace: more push, more grip, stronger brakes for everybody. The differences between the cars stay as they are
 c.mu*=AR.mu;c.muF*=AR.mu;c.muR*=AR.mu;c.aM=(c.muF+c.muR)/2*AR.turn;e.nm=e.nm.map(v=>v*AR.push);c.nm*=AR.push;c.brk*=AR.brake;for(const k of['kf','kr','arbf','arbr'])c[k]*=AR.stiff;c.cda*=.9;
 for(const k in FEEL){const f=FEEL[k][t[k]];if(!f)continue;const h=c.hd||(c.hd={});for(const q in f)h[q]=PLUS[q]?(h[q]||0)+f[q]:(h[q]??1)*f[q];}return c;}
export function stats(sp){let pk=0;const e=sp.eng;for(let r=2000;r<=e.lim;r+=100){const q=curve(e,r)*(1+(e.turbo||0))*r*2*Math.PI/60;if(q>pk)pk=q;}pk/=AR.push;return{ps:Math.round(pk/735.5),kg:Math.round(sp.m-65),pw:(sp.m-65)/(pk/735.5)};}
export function curve(e,r){const x=e.rpm,y=e.nm;if(r<=x[0])return y[0];for(let i=1;i<x.length;i++)if(r<x[i]){const t=(r-x[i-1])/(x[i]-x[i-1]);return y[i-1]+(y[i]-y[i-1])*t;}return Math.max(0,y[y.length-1]*(1-(r-x[x.length-1])/900));}
