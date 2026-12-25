// Car data. Dimensions, masses, gearing and engine curves follow real cars of the same class (1:1 scale); the cars themselves are original.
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
/** each car in one line, for the selection page. The bars beside it are measured (bench.js); what makes the cars differ is hd above, explained in drive.js */
export const SAY={tsubame:'最聽話，煞車最短，下坡誰都追不到',kitsune:'車尾最野，油門一開就往外掃',okami:'車頭重、要早點煞，出彎像被人推',shihu:'踩油門拉直，放油門車尾就跑',mikado:'左右換邊最快，連續彎跳著過',rusa:'四輪一起滑，滑著也不太掉速'};
// ---- mountain-road tuning: every part is a trade-off, not a straight upgrade -----------------------------------------
export const TUNE={
 engine:{n:'引擎',o:[['標準','轉速與扭力平均'],['高角凸輪','高轉馬力 +9%，低轉變空，紅線 +300'],['低扭晶片','低中轉扭力 +10%，高轉早衰']]},
 final:{n:'終傳比',o:[['標準','原廠齒比'],['加速型','出彎加速快，尾速低、換檔更忙'],['極速型','檔位拉長，直線尾速高、出彎較鈍']]},
 susp:{n:'避震器',o:[['街道','柔軟，方向慢半拍'],['山路','車高降低，反應快'],['硬派','反應最快，但路面不平時抓地少一點']]},
 brake:{n:'煞車平衡',o:[['偏前','穩，不易甩尾'],['均衡','標準'],['偏後','一點煞車車尾就出去，角度更大']]},
 tire:{n:'輪胎',o:[['街胎','滑得早、好控制、不怕熱'],['半熱熔','抓地 +5%，甩太久過熱會掉'],['甩尾胎','角度深、煙大，彎裡慢一點']]},
 diff:{n:'LSD 限滑',o:[['1 Way','收油就回正'],['1.5 Way','標準'],['2 Way','甩尾角度穩，但進彎推頭']]},
 weight:{n:'輕量化',o:[['保留內裝','舒適，重'],['拆後座','-35 kg'],['碳纖引擎蓋＋拆內裝','-70 kg，尾部變輕、更會甩']]},
 aero:{n:'空力',o:[['無','尾速最好'],['山路小尾翼','高速彎穩一點'],['GT 大尾翼','高速彎很穩，直線變慢']]},
};
export const TUNE_DEF={engine:0,final:0,susp:1,brake:1,tire:0,diff:1,weight:0,aero:0};
export const PAINTS=[['珍珠白','#eef0ee',.28,.0],['消光槍灰','#4c5157',.55,.25],['朱紅','#b3170f',.24,.0],['山吹黃','#e39a0c',.26,.0],['夜藍','#10275e',.22,.35],['墨黑','#0b0c0e',.18,.1],['抹茶','#5b7a3a',.30,.05],['紫電','#4a1f6e',.22,.4],['帝雉藍','#0e1046',.17,.55],['拉力藍','#0e45bd',.22,.25]];
export const WHEELS=['八爪','網狀','五幅深唇','六幅','條碼盤'];
export const AR={mu:1.32,turn:1.16,push:1.42,brake:1.34,stiff:1.45,show:1.2};// show = what the speedometer adds, as arcade cabinets do
export function buildSpec(id,tune={}){const b=CARS[id],t={...TUNE_DEF,...tune};const c=JSON.parse(JSON.stringify(b));c.tune=t;const e=c.eng;
 if(t.engine===1){e.nm=e.nm.map((v,i)=>{const r=e.rpm[i]/e.red;return v*(r<.45?.93:r<.7?1.0:1.09);});e.red+=300;e.lim+=300;e.rpm=e.rpm.map((r,i)=>i>=e.rpm.length-2?r+300:r);if(e.turbo)e.lag*=1.18;}
 if(t.engine===2){e.nm=e.nm.map((v,i)=>{const r=e.rpm[i]/e.red;return v*(r<.62?1.10:r<.8?1.02:.92);});if(e.turbo)e.spool-=350;}
 c.fd*=[1,1.075,.93][t.final];
 const s=[[.82,.8,.0],[1.12,1.15,-.018],[1.55,1.6,-.034]][t.susp];c.kf*=s[0];c.kr*=s[0];c.arbf*=s[1];c.arbr*=s[1];c.drop=s[2];c.hcg+=s[2]*.8;
 c.bias+=[.035,0,-.045][t.brake];
 c.muF=c.mu*[.985,1.035,.985][t.tire];c.muR=c.mu*[1,1.05,.955][t.tire];c.heatK=[.7,1.45,1.0][t.tire];
 c.lsd=[c.lsd*.75,c.lsd,c.lsd*1.35][t.diff];c.lsdC=[.05,.55,1.0][t.diff];
 const w=[0,35,70][t.weight];c.m-=w;c.front+=[0,.008,.012][t.weight];
 c.cda+=[0,.02,.055][t.aero];c.cl+=[0,.12,.32][t.aero];c.clR=[.5,.62,.72][t.aero];
 // the mountain is driven at arcade pace: more push, more grip, stronger brakes for everybody. The differences between the cars stay as they are
 c.mu*=AR.mu;c.muF*=AR.mu;c.muR*=AR.mu;c.aM=(c.muF+c.muR)/2*AR.turn;e.nm=e.nm.map(v=>v*AR.push);c.nm*=AR.push;c.brk*=AR.brake;for(const k of['kf','kr','arbf','arbr'])c[k]*=AR.stiff;c.cda*=.9;return c;}
export function stats(sp){let pk=0;const e=sp.eng;for(let r=2000;r<=e.lim;r+=100){const q=curve(e,r)*(1+(e.turbo||0))*r*2*Math.PI/60;if(q>pk)pk=q;}pk/=AR.push;return{ps:Math.round(pk/735.5),kg:Math.round(sp.m-65),pw:(sp.m-65)/(pk/735.5)};}
export function curve(e,r){const x=e.rpm,y=e.nm;if(r<=x[0])return y[0];for(let i=1;i<x.length;i++)if(r<x[i]){const t=(r-x[i-1])/(x[i]-x[i-1]);return y[i-1]+(y[i]-y[i-1])*t;}return Math.max(0,y[y.length-1]*(1-(r-x[x.length-1])/900));}
