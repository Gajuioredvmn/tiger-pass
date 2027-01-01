// 關卡彎：每條路都有幾個一定要練過才過得漂亮的彎。數量就是這條路的難度：1、2、3、4、5、6，北橫 10 個。
// 每個關卡彎自己帶著路面（surface.js 的種類）、窄掉的路、側風，還有過法。遊戲、對手、畫面、聲音、選路頁都讀這一份。
// 純邏輯，可以單獨測試：node tests/gates.mjs
import {SURFACE} from './surface.js';
/** 想新增或改一個關卡彎，改這裡就好。
 *  n 名字　a、b 從幾公尺計時到幾公尺　how 過法（一句話）　tip 快到之前提醒的話
 *  surf 路面：[從, 到, 種類, 左邊緣, 右邊緣, 斜度]；左右是離路中央幾公尺，不寫＝整條路，9＝一直到路邊。
 *       也可以寫一條線：{on:[[公尺, 離中央],…],w:半寬} 沿著線灑，{off:…} 除了這條線以外都是
 *  tight 路變窄：[是不是右邊, 從, 到, 那一邊剩幾公尺]　gale 側風：[從, 到, 往哪邊吹（1 右 -1 左）]
 *  要跑多快才算攻克，寫在下面的 TIMES */
export const GATES={
 tiger:[
  {n:'老街石板彎',a:4146,b:4300,surf:[[4178,4500,'slab'],[4174,4272,'worn',{on:[[4174,1.4],[4196,-2.8],[4222,-3.9],[4246,-1.6],[4272,2.4]],w:1.35}]],how:'每台車都切同一條內線，那條石板一百年下來磨得又亮又滑。走旁邊粗的石板。',tip:'老街石板彎：內線磨得又亮又滑，走旁邊'},
 ],
 alishan:[
  {n:'平交道彎',a:716,b:846,surf:[[773.4,776.6,'rail',-9,9,1]],how:'舊鐵軌斜斜切過彎道。過軌那一下方向擺正、不要踩煞車，不然輪子會被鐵軌帶走。',tip:'平交道彎：過鐵軌那一下，方向擺正、別踩煞車'},
  {n:'青苔彎',a:2020,b:2176,surf:[[2044,2150,'moss',.35,9]],how:'躲在霧裡的髮夾彎，內線整片是青苔。走外面，不要貼內線。',tip:'青苔彎：內線全是青苔，走外面'},
 ],
 moon:[
  {n:'龜裂彎',a:826,b:1000,surf:[[846,984,'heave']],how:'泥岩一直在動，路面一高一低，車子會浮起來。方向抓穩，頂點別踩煞車。',tip:'龜裂彎：路面會把車子抬起來，方向抓穩'},
  {n:'泥流彎',a:2934,b:3080,surf:[[2964,3056,'mud',-9,.1]],how:'山上的泥漿流下來，外側整片是泥。貼著內線，出彎不要甩出去。',tip:'泥流彎：外側是爛泥，貼著內線走'},
  {n:'飛灰彎',a:3766,b:3926,surf:[[3790,3902,'dust']],how:'路上積了一層白粉，車尾會自己飄，跟在後面還看不到路。能搶就先搶進去。',tip:'飛灰彎：先進去的人看得到路，後面的看不到'},
 ],
 hehuan:[
  {n:'冰雹彎',a:546,b:700,surf:[[566,676,'hail']],how:'剛下過冰雹，冰珠被車掃到中線和兩邊。守住一線不要跨過去，油門不要猛踩。',tip:'冰雹彎：守住一線，別跨到冰珠上'},
  {n:'山泉彎',a:2340,b:2476,surf:[[2378,2430,'seep']],how:'山泉整面漫過路面，下雪天會結成冰。先慢下來，進去就別再煞。',tip:'山泉彎：煞車在水前面做完，進去只管方向'},
  {n:'碎石坡彎',a:2752,b:2936,surf:[[2836,2912,'gravel',-.5,9]],tight:[[1,2852,2898,3.7]],how:'出彎右半邊是山上滑下來的碎石。早一點把車頭轉過來，從左邊出去。',tip:'碎石坡彎：出彎走左邊，右半邊全是碎石'},
  {n:'小風口',a:4166,b:4310,surf:[],gale:[4190,4292,-1],how:'風從右邊的缺口灌進來，一直把車往外推。先往右靠，留一點方向頂著風。',tip:'小風口：側風很強，先往右靠'},
 ],
 beiyi:[
  {n:'跳動標線彎',a:1160,b:1346,surf:[[1196,1314,'bars']],how:'為了防甩尾鋪的，一格一格的標線會讓車尾跳。動作一次做完，不要一直修方向。',tip:'跳動標線彎：方向一次打好，不要一直修'},
  {n:'落葉彎',a:2010,b:2160,surf:[[2036,2142,'leaves',-9,-1.9],[2034,2140,'leaves',2.7,9]],how:'大樹底下，落葉被風掃到兩邊，厚厚一層很滑。車子留在中間那條，別甩太開。',tip:'落葉彎：落葉堆在兩邊，走中間'},
  {n:'砂石車彎',a:2866,b:3034,surf:[[2884,3006,'sand',.5,9]],tight:[[1,2997,3008,2.5]],how:'砂石車灑了一路砂，車子就停在出口的右邊。走內線，出彎早一點收。',tip:'砂石車彎：外線是砂，出口右邊還停著砂石車'},
  {n:'紅鋪面彎',a:3606,b:3764,surf:[[3634,3734,'bleed',-9,-.1],[3634,3734,'red',-.1,9]],how:'只有內線鋪了新的紅色防滑鋪面，外線曬到泛油。貼著內線，可以晚一點煞。',tip:'紅鋪面彎：內線的紅鋪面特別黏，晚一點煞'},
  {n:'漏油彎',a:5010,b:5160,surf:[[5036,5142,'oil',{on:[[5036,2.2],[5072,3.6],[5108,-1.6],[5142,-3.6]],w:1.35}]],tight:[[0,5143,5151,2.9]],how:'拋錨的貨車漏了一路油，從內線一直拖到外線，車就停在左邊。外面進，裡面出。',tip:'漏油彎：油在內線，外面進、裡面出'},
 ],
 suhua:[
  {n:'白灰彎',a:600,b:748,surf:[[624,724,'dust']],how:'大理石車掉下來的石粉，把整條路染白了。車尾會自己飄，早一點放它出去。',tip:'白灰彎：整條路都是石粉，車尾會自己飄'},
  {n:'落石彎',a:1498,b:1648,surf:[[1528,1620,'gravel',-9,-1.0]],tight:[[0,1558,1590,3.5]],how:'山壁剛崩過，靠山那半邊都是落石。走海那一邊。',tip:'落石彎：靠山壁那邊有落石，走海那一邊'},
  {n:'土石流彎',a:1656,b:1880,surf:[[1682,1736,'gravel'],[1801,1858,'gravel']],tight:[[0,1692,1728,4.3],[0,1812,1848,4.3]],how:'兩個右彎都蓋著碎石，中間橋面是乾淨的。在橋上把車頭擺好再進第二個。',tip:'土石流彎：碎石、橋、碎石，在橋上把車頭擺好'},
  {n:'滴水彎',a:2470,b:2624,surf:[[2508,2592,'seep'],[2500,2600,'moss',-9,-3.4]],how:'山壁一年到頭滲水，靠山那邊還長了青苔。離山壁遠一點，水裡別猛踩。',tip:'滴水彎：路面是濕的，離山壁遠一點'},
  {n:'半邊路彎',a:3166,b:3312,surf:[],tight:[[1,3212,3272,.5]],how:'靠海那一線掉下去了，圍起來只剩一台車寬。誰先進去，誰就贏。',tip:'半邊路彎：只剩一台車寬，先進去的人贏'},
  {n:'瘋狗浪彎',a:3892,b:4030,surf:[[3920,3998,'wave']],how:'浪一陣一陣打上來，會把車往山壁推。看準浪退掉的空檔衝過去。',tip:'瘋狗浪彎：看準浪退掉的空檔衝過去'},
 ],
 beiheng:[
  {n:'止滑圈彎',a:462,b:604,surf:[[470,752,'ring']],how:'水泥上壓了一圈一圈的止滑圈，很抓地。放心甩，輪胎會嗡嗡叫。',tip:'止滑圈彎：水泥很抓地，放心甩'},
  {n:'青苔水泥彎',a:640,b:784,surf:[[668,752,'moss',-9,-1.3]],how:'背陽的髮夾彎，內側長了青苔。留一個車身，不要貼到底。',tip:'青苔水泥彎：內側有青苔，留一個車身'},
  {n:'甜柿彎',a:798,b:940,surf:[[812,1104,'ring'],[834,918,'fruit',-9,-.4]],tight:[[0,909,917,2.8]],how:'果園的小貨車掉了一籃甜柿，滾得外線都是，踩爛了很滑。走內線。',tip:'甜柿彎：外線滾了一地甜柿，走內線'},
  {n:'山泉水泥彎',a:986,b:1130,surf:[[1010,1092,'seep']],how:'山泉漫過最後一個水泥髮夾彎。煞車要在水前面做完。',tip:'山泉水泥彎：煞車在水前面做完'},
  {n:'大橋盡頭彎',a:1552,b:1712,surf:[[1538,1668,'red']],how:'全油門過橋，橋一下來就是急彎。紅色鋪面特別黏，可以比平常晚煞。',tip:'大橋盡頭彎：紅鋪面特別黏，晚一點煞'},
  {n:'半隧道連彎',a:1728,b:2024,surf:[],how:'三個彎連著換邊，頭上和左邊都是石頭。車尾別甩太開，一口氣接過去。',tip:'半隧道連彎：左邊、頭上都是石頭，車尾別甩太開'},
  {n:'崩山彎',a:2222,b:2350,surf:[[2238,2476,'gravel']],tight:[[0,2280,2312,2.4]],how:'整條碎石路，內側還壓著剛崩下來的土石。從外側繞，早一點讓車尾出去。',tip:'崩山彎：內側埋住了，從外側繞過去'},
  {n:'便橋彎',a:2352,b:2556,surf:[[2482,2544,'steel']],how:'碎石彎一出來就是鋼便橋。上橋之前要把車頭擺正。',tip:'便橋彎：上橋前把車頭擺正'},
  {n:'瀑布彎',a:2730,b:2864,surf:[[2784,2808,'ford']],how:'瀑布打在路邊，彎心整片是水。進水前煞完，水裡只管方向。',tip:'瀑布彎：進水前煞完，水裡只管方向'},
  {n:'紅葉彎',a:3818,b:3968,surf:[[3840,3946,'leaves',{off:[[3840,-2.5],[3893,2.7],[3946,-2.3]],w:1.55}]],how:'紅葉蓋滿路，只有大家走的那條線被掃乾淨。那條線就是最快的走法，跟著它外、內、外。',tip:'紅葉彎：掃乾淨的那條線就是最快的走法，跟著它'},
 ],
 /* a circuit: metres of the first lap, the same again on every other one (loop.js) */lantern:[
  {n:'天燈角',a:110,b:196,how:'整條大馬路最快的地方，天燈大樓就在正前方。在斑馬線前煞好，切內側，出彎貼著右邊的騎樓。',tip:'天燈角：看到斑馬線就煞，切左邊內線'},
  {n:'北門圓環',a:372,b:566,how:'先左、再右繞半圈。一口氣繞完，不要在圓環裡面補煞車，車尾讓它滑著過。',tip:'北門圓環：進去之前煞好，裡面不要再踩'},
  {n:'廟口彎',a:648,b:742,how:'大廟前面往左折進廟口街，路從十一公尺縮成九公尺。煞車要早，出來就是騎樓。',tip:'廟口彎：路會變窄，早一點煞車往左折'},
 ],
 fort:[
  {n:'赤崁角',a:246,b:322,how:'西門路一路踩到底，右轉進民族路。切內側那家店的騎樓，出彎讓車子自己滑到左邊，赤崁樓的牆不要碰。',tip:'赤崁角：煞好再切右邊內線，出彎放開'},
  {n:'七路圓環',a:520,b:776,how:'先右一下，再往左繞大半圈。進去之前煞好，裡面輕輕踩住油門讓車尾滑著，看到青年路再把車頭拉回來。',tip:'七路圓環：進去前煞好，裡面輕踩著繞'},
  {n:'東門彎',a:1096,b:1214,how:'過了平交道還在加速就要煞。貼著東門城右轉兩次，出彎路馬上往上爬，油門早一點給。',tip:'東門彎：過平交道就煞，右轉要轉兩次'},
  {n:'小西門圓環',a:1742,b:1826,how:'一圈最後一個彎。往右貼著小圓環切過去，出來就是起跑線，這裡的速度會一路帶到赤崁角。',tip:'小西門圓環：貼右邊切，出來踩到底'},
 ],
}
/** 每個關卡彎要幾秒內過完才算數：[攻克 乾, 雨, 神過彎 乾, 雨]，順序跟上面一樣。
 *  攻克：六台車都做得到，但是要乾淨、要走對地方。神過彎：跟陳茂源一樣快，或更快。改了路面或彎的位置，跑 node tests/gates.mjs 看還過不過得去 */
export const TIMES={
 tiger:[[5.85,7.30,5.55,6.80]],
 alishan:[[3.50,4.00,3.20,3.65],[6.05,6.45,5.60,6.05]],
 moon:[[5.75,6.20,5.25,5.65],[5.65,5.90,5.15,5.40],[5.55,6.90,5.05,6.30]],
 hehuan:[[6.10,6.10,5.55,5.60],[4.00,4.40,3.80,4.20],[7.10,7.35,6.45,6.75],[4.40,4.45,4.00,4.10]],
 beiyi:[[7.00,10.15,6.40,9.25],[6.55,6.95,6.00,6.30],[6.75,7.45,6.15,6.80],[6.15,6.45,5.60,5.90],[7.20,7.60,6.55,6.95]],
 suhua:[[5.15,6.20,4.70,5.65],[4.80,5.10,4.55,4.85],[7.25,7.95,6.60,7.25],[5.80,6.25,5.25,5.70],[4.90,5.30,4.45,4.95],[4.10,4.45,3.65,3.95]],
 beiheng:[[5.55,5.60,5.05,5.10],[6.10,6.15,5.55,5.60],[5.90,6.00,5.40,5.50],[6.30,6.75,5.75,6.15],[4.70,4.85,4.40,4.50],[9.40,10.00,8.55,9.10],[4.05,4.30,3.85,4.10],[6.50,6.75,5.90,6.15],[5.55,5.90,5.05,5.40],[5.05,6.10,4.60,5.55]],
 lantern:[[3.45,3.70,3.05,3.25],[6.70,7.15,6.18,6.40],[4.30,4.50,4.02,4.10]],
 fort:[[3.00,3.25,2.65,2.85],[10.30,10.70,9.50,9.85],[4.75,5.00,4.35,4.60],[3.35,3.60,3.00,3.25]],
}
for(const id in GATES)GATES[id].forEach((g,i)=>{const t=TIMES[id][i];g.t=[t[0],t[1]];g.top=[t[2],t[3]]})
/** the pieces of ground, the narrow places and the wind of one road, gathered from its bends */
export function ground(id){const G=GATES[id]||[];return{surf:G.flatMap(g=>g.surf||[]),tight:G.flatMap(g=>g.tight||[]),gale:(G.find(g=>g.gale)||{}).gale||null}}
export const HARD=id=>(GATES[id]||[]).length
/** inside a bend that has to be conquered a mistake costs this much more */
export const PRICE=1.6
/** how one car gets through the bends. The clock runs from line to line; clean means: no wall, no spin, not pushed the other one, never pulled back onto the road */
export class Trial{
 constructor(list){this.L=list||[];this.i=0;this.in=null;this.got=this.L.map(()=>null)}
 /** once per step, after the car has moved. Returns what happened, or null */
 step(c,time){const g=this.L[this.i];if(!g)return null
  if(!this.in){if(c.s>=g.b){this.i++;return null}if(c.s<g.a)return null;const f=c.spd>1?(c.s-g.a)/c.spd:0;this.in={t:time-Math.max(0,Math.min(.1,f)),bad:0,v:c.spd,lo:c.spd,ang:0};return{st:'in',i:this.i,g}}
  const n=this.in;n.lo=Math.min(n.lo,c.spd);n.ang=Math.max(n.ang,Math.abs(c.beta||0));if(c.scr>.4)n.rub=(n.rub||0)+1
  if(c.s<g.a-30){this.in=null;return null}
  if(c.s<g.b)return null
  const t=time-n.t-(c.spd>1?Math.max(0,Math.min(.1,(c.s-g.b)/c.spd)):0),i=this.i,clean=!n.bad&&!(n.rub>60);this.in=null;this.i++;const r=this.got[i]={t,clean,lo:n.lo,ang:n.ang};return{st:'out',i,g,...r}}
 /** something went wrong */
 spoil(k){if(this.in)this.in.bad|=k}
}
/** what a run through a bend is worth: 3 as fast as the best man on the mountain, 2 conquered, 1 got through clean, 0 not */
export const mark=(g,r,rain)=>{const w=rain?1:0;return!r||!r.clean?0:r.t<=g.top[w]?3:r.t<=g.t[w]?2:1}
// ---- what the player has done so far, kept with everything else he has (S.gate: {road:[{q: best mark, t:[fastest clean time dry, wet]}]}) ----
/** write one run down; true when it earned a better mark than ever before */
export function note(S,id,i,q,t,rain){const A=(S.gate||(S.gate={}))[id]||(S.gate[id]=[]),r=A[i]||(A[i]={q:0,t:[0,0]}),w=rain?1:0,up=q>r.q;if(up)r.q=q;if(q>0&&(!r.t[w]||t<r.t[w]))r.t[w]=+t.toFixed(2);return up}
export const best=(S,id,i)=>S.gate&&S.gate[id]&&S.gate[id][i]||null
/** [conquered, all of them] */
export const tally=(S,id)=>[GATES[id].reduce((n,_,i)=>n+((best(S,id,i)||{}).q>1?1:0),0),GATES[id].length]
/** check the list: used by the tests and by whoever edits it */
export function faults(id,L){const out=[];let p=0;for(const g of GATES[id]||[]){if(!(g.a<g.b)||g.a<p-1)out.push(g.n+' 的位置和前一個重疊');p=g.b;for(const q of g.surf||[])if(!SURFACE[q[2]]||!(q[0]<q[1])||q[1]>L+2)out.push(g.n+' 的路面寫錯了');if(!g.how||!g.tip)out.push(g.n+' 沒寫過法');if(!(g.top[0]<g.t[0]&&g.top[1]<g.t[1]))out.push(g.n+' 的時間寫錯了')}if((TIMES[id]||[]).length!==(GATES[id]||[]).length)out.push(id+' 的時間和彎數對不起來');return out}
