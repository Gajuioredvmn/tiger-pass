// The places between the mountain roads (tools3/r_tp.py …). They are roads like the others, with a town around them; the page where you choose a duel does not list them until they are finished
export const PLACES={
 tp:{id:'tp',n:'台北',sh:['p','2乙'],ac:'#ff5a8a',tag:'高架、水門、老城門，一路鑽進夜市',turns:12,route:'台北市區',km:4.6,drop:0,say:'從工業區進城，穿過水門到河濱，上高架，繞過老城門，鑽進夜市。',views:[[3700,3640,40,22,3740,0,4,50]],lines:['招牌比星星多。','過了城門，就是老台北。','夜市還沒收，車先過。'],
  dir:'data/tp/',city:true,folk:true,nolx:true,bare:true,signs:'data/tp/signs.webp',files:[],tun:[4656,4760],tuns:[[-9,88],[4656,4760]],fxL:4750,lmH:1136,pace:[150,140,135,134,133,132],sec:[1100,2200,3200,4100],climax:4250,rise:2700,land:'tp',sf:1400,rf:1400,amb:'town',gates:[],surf:null,tight:null,gale:null,flood:[1225,2906,3760,4300],
  title:{s:3700,az:3.3,sw:.08,R:9.2,h:1.5,ay:.4,tx:2.0,fov:46},tips:{easy:[],normal:[],expert:[]},keytips:{easy:[],normal:[],expert:[]},
  todn:{day:['白天','騎樓底下最涼'],dusk:['黃昏','招牌一盞一盞亮起來'],night:['夜晚','整條街都是燈']},hp:'三個直角',ln:'先別發動，前面還在擺攤',
  tod:{
   day:{az:118,el:52,air:.7,haze:12,sunI:8.8,shK:2.9,skyK:.96,exp:1.12,fog:[.00012,120,220,.000030],fA:[.50,.56,.64],fB:[.36,.46,.60],fS:[.36,.32,.24],sea:[-900,60,0,.03]},
   dusk:{az:196,el:11,air:.8,haze:8,sun:[1.0,.52,.25],sunI:8.4,shK:1.35,lamp:.16,exp:1.12,fog:[.00022,120,220,.000040],fA:[.60,.40,.33],fB:[.34,.36,.48],fS:[1.2,.56,.22],sea:[-900,60,0,.03],shift:5},
   night:{az:150,el:40,air:.8,sunI:.16,shK:1.5,skyK:.85,lamp:.25,exp:1.30,fog:[.00030,120,220,.000050],fA:[.085,.060,.058],fB:[.030,.030,.045],fS:[.05,.04,.05],sea:[-900,60,0,.03],bloom:.10}}},
 nfa:{id:'nfa',n:'南方澳',sh:['p','2戊'],ac:'#19b5d8',tag:'漁船、大廟、跨港大橋，最後看見整個港',turns:16,route:'蘇澳港 南方澳漁港',km:4.8,drop:84,say:'貼著蘇澳港進漁村，大廟前左轉沿漁港走，繞過魚市場、穿過街市上跨港大橋，沿著內埤海灘再爬上觀景台。',views:[[1100,1060,30,16,1160,6,3,50]],lines:['船都回來了，魚還是活的。','鯖魚比人還多。','上了橋，整個港都在底下。'],
  dir:'data/nfa/',open:true,decks:[[1872,2700]],shut:[[1790,1940,-1],[1790,1940,1],[2650,2790,-1],[2650,2790,1]],city:true,folk:true,nolx:true,lx:'data/sh/',bare:true,harbour:true,signs:'data/nfa/signs.webp',files:[],tun:[-9,96],fxL:10190,lmH:2264,pace:[150,140,135,134,133,132],sec:[1100,2200,3200,4100],climax:4300,rise:2700,land:'nfa',sf:2200,rf:2200,amb:'town',gates:[],surf:null,tight:null,gale:null,
  /* 海打得到的地方：[從, 到, 哪一邊（1 右）, 牆離路邊幾公尺, 牆比海高幾公尺]。calm：港裡，只拍碼頭，不上路 */coast:[[960,1310,1,14,3,{calm:1}],[3100,3640,-1,4.2,3.4]],flood:[738,1772,2822],
  sea:[[1500,760,-.5,1.2,.4],[1750,1300,2.5,1.0,1.3],[2300,980,-.62,1.4,2.1],[2900,250,-.7,.9,3.2],[1640,60,2.4,1.1,3.9],[3300,1900,-.4,1.3,4.3],[5200,1400,-.9,3.2,5.1],[7600,-900,2.2,2.6,5.7]],
  title:{s:1100,az:3.3,sw:.08,R:9.2,h:1.5,ay:.4,tx:2.0,fov:46},tips:{easy:[],normal:[],expert:[]},keytips:{easy:[],normal:[],expert:[]},
  todn:{day:['白天','船剛卸完魚'],dusk:['日出','太陽從港口外面升起來'],night:['夜晚','碼頭的燈都落在水裡']},hp:'港邊直角',ln:'先別發動，船還在卸魚',
  tod:{
   day:{az:118,el:52,air:.6,haze:7,sunI:9.0,shK:2.8,skyK:.96,exp:1.08,fog:[.00006,120,120,.000014],fA:[.46,.58,.72],fB:[.26,.42,.64],fS:[.32,.29,.22],sea:[-900,60,0,.03]},
   dusk:{az:82,el:9,air:.7,haze:5,sun:[1.0,.55,.27],sunI:8.8,shK:1.25,lamp:.14,exp:1.06,fog:[.00009,120,120,.000018],fA:[.58,.39,.32],fB:[.28,.33,.45],fS:[1.2,.56,.22],sea:[-900,60,0,.03],shift:5},
   night:{az:150,el:40,air:.7,sunI:.18,shK:1.4,skyK:.85,lamp:.25,exp:1.30,fog:[.00012,120,160,.000022],fA:[.060,.050,.056],fB:[.024,.027,.044],fS:[.05,.04,.05],sea:[-900,60,0,.03],bloom:.10}}}};
/** put them where every other part of the game looks for a road, but out of every list */
export function settle(TRACKS){for(const k in PLACES)Object.defineProperty(TRACKS,k,{value:PLACES[k],enumerable:false});return TRACKS;}
