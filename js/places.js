// The places between the mountain roads (tools3/r_tp.py …). They are roads like the others, with a town around them; the page where you choose a duel does not list them until they are finished
export const PLACES={
 tp:{id:'tp',n:'台北',sh:['p','2乙'],ac:'#ff5a8a',tag:'高架、水門、老城門，一路鑽進夜市',turns:12,route:'台北市區',km:4.6,drop:0,say:'從工業區進城，穿過水門到河濱，上高架，繞過老城門，鑽進夜市。',views:[[3700,3640,40,22,3740,0,4,50]],lines:['招牌比星星多。','過了城門，就是老台北。','夜市還沒收，車先過。'],
  dir:'data/tp/',city:true,folk:true,nolx:true,bare:true,signs:'data/tp/signs.webp',files:[],tun:[4656,4760],tuns:[[-9,88],[4656,4760]],fxL:4750,lmH:1136,pace:[150,140,135,134,133,132],sec:[1100,2200,3200,4100],climax:4250,rise:2700,land:'tp',sf:1400,rf:1400,amb:'town',gates:[],surf:null,tight:null,gale:null,
  title:{s:3700,az:3.3,sw:.08,R:9.2,h:1.5,ay:.4,tx:2.0,fov:46},tips:{easy:[],normal:[],expert:[]},keytips:{easy:[],normal:[],expert:[]},
  todn:{day:['白天','騎樓底下最涼'],dusk:['黃昏','招牌一盞一盞亮起來'],night:['夜晚','整條街都是燈']},hp:'三個直角',ln:'先別發動，前面還在擺攤',
  tod:{
   day:{az:118,el:52,air:.7,haze:12,sunI:8.8,shK:2.9,skyK:.96,exp:1.12,fog:[.00012,120,220,.000030],fA:[.50,.56,.64],fB:[.36,.46,.60],fS:[.36,.32,.24],sea:[-900,60,0,.03]},
   dusk:{az:196,el:11,air:.8,haze:8,sun:[1.0,.52,.25],sunI:8.4,shK:1.35,lamp:.16,exp:1.12,fog:[.00022,120,220,.000040],fA:[.60,.40,.33],fB:[.34,.36,.48],fS:[1.2,.56,.22],sea:[-900,60,0,.03],shift:5},
   night:{az:150,el:40,air:.8,sunI:.16,shK:1.5,skyK:.85,lamp:.25,exp:1.30,fog:[.00030,120,220,.000050],fA:[.085,.060,.058],fB:[.030,.030,.045],fS:[.05,.04,.05],sea:[-900,60,0,.03],bloom:.10}}}};
/** put them where every other part of the game looks for a road, but out of every list */
export function settle(TRACKS){for(const k in PLACES)Object.defineProperty(TRACKS,k,{value:PLACES[k],enumerable:false});return TRACKS;}
