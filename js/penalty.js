// 扣分腳本：山道上的失誤
//
// 分數藏在背後，遊戲畫面任何地方都不顯示。
// 每位駕駛開場 100 分，犯錯就扣。扣了分，「對方」那台車就跑得比平常快：扣得越多、累積越久，兩台車的距離就被拉得越開。
// 犯錯的人自己的車完全不動手腳：馬力、抓地、方向都一樣，不會突然變慢，也不會頓一下。
// 一陣子沒再犯錯，分數會慢慢回來，對方也慢慢恢復原本的速度。已經拉開的距離要靠自己追。
//
// 要調輕重，改下面兩張表的數字就好。這個檔案不碰畫面，也不碰手感，可以單獨測試：node tests/penalty.mjs
const cl=(v,a,b)=>v<a?a:v>b?b:v,PI=Math.PI,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;};

/** 扣分表。base：基本扣分　per：撞擊每重 1 公尺／秒再加幾分　max：一次最多扣幾分　rate：每秒扣幾分 */
export const RULES={
 wall:  {name:'擦撞護欄',      base:4, per:1,  max:16},
 lean:  {name:'貼著護欄磨',    rate:3},
 ram:   {name:'追撞、擠撞對手',base:3, per:1.2,max:12},// 只扣撞人的那一台，被撞的不扣
 spin:  {name:'打滑轉圈',      base:12},
 reset: {name:'被拉回路上',    base:14},
 shift: {name:'手排換錯檔',    base:3},// 太早升檔、降檔沒合轉。自排不扣
 limit: {name:'一直頂著紅線',  base:2},// 手排忘了升檔，每頂 0.8 秒扣一次
 launch:{name:'起跑失敗',      base:3},
};
/** 扣掉的分數怎麼變成距離 */
export const PULL={
 full:30,              // 扣到這麼多分，對方就快到頂
 floor:40,             // 分數最低掉到這裡，不會無底洞
 calm:5, back:1.2,     // 幾秒沒犯錯才開始回分、之後每秒回幾分
 rise:1.2, fall:.5,    // 對方加快和恢復的快慢。數字小，變化就平順
 grip:.15, push:1.6,   // 電腦對手快到頂時：過彎多幾成、出彎多幾公尺／秒平方的推力（整體大約快 7%）
 level:[.65,.75,.85,1.0,1.15,1.35],// 六位對手各吃到幾成。最強的那位本來就快到極限，要多給一點才看得出來
 far:[8,10,12,20,40,99],// 你落後超過幾秒，對手就不再趁機跑更遠（前面幾位留一點面子）
 friend:2.0,           // 雙人對戰：朋友踩油門時多出來的推力（公尺／秒平方）
};

/** 一位駕駛的帳。score 是藏起來的分數，edge 是對方因此多出來的速度（0 到 1） */
export class Penalty{
 constructor(){this.score=100;this.edge=0;this.t=0;this.last=-99;this.hit={wall:[-9,0],ram:[-9,0]};this.lim=0;this.turned=0;this.new=null;this.log=[];/* 關卡彎裡失誤，代價比較大（gates.js） */this.k=1;}
 /** 記一筆 */
 take(kind,pts=RULES[kind].base){if(!(pts>0))return 0;pts*=this.k;const was=this.score;this.score=Math.max(PULL.floor,this.score-pts);this.last=this.t;
  const g=this.log[this.log.length-1];if(g&&g.kind===kind&&this.t-g.t<1.5){g.pts+=pts;g.t=this.t;}else this.log.push({kind,pts,t:this.t});if(this.log.length>60)this.log.shift();
  this.new={kind,pts};return was-this.score;}
 /** 同一次碰撞會連續回報好幾次：一秒多之內只補扣更重的部分，不重複扣 */
 knock(kind,v){const r=RULES[kind],h=this.hit[kind],p=Math.min(r.max,r.base+r.per*Math.max(0,v-1)),run=this.t-h[0]<1.2;const more=run?p-h[1]:p;h[0]=this.t;h[1]=run?Math.max(h[1],p):p;if(more>0)this.take(kind,more);}
 /** 車子自己回報的事 */
 event(e,c){
  if(e.t==='wall')this.knock('wall',e.v);
  else if(e.t==='shift'&&e.manual&&e.q===0&&(e.heel||c.thr>.5))this.take('shift');
  else if(e.t==='limit'&&this.hand&&c.thr>.5){this.lim+=.055;if(this.lim>.8){this.lim=0;this.take('limit');}}
 }
 /** 每一步：磨護欄、轉圈、回分 */
 step(dt,c,road){
  this.t+=dt;
  if(c.scr>0)this.take('lean',RULES.lean.rate*dt);
  const a=Math.abs(wrap(c.psi-road.th_(c.s)));if(a>1.65&&!this.turned){this.turned=1;this.spun=1;this.take('spin');}else if(a<.8)this.turned=0;
  this.lim=Math.max(0,this.lim-dt*.02);
  if(this.t-this.last>PULL.calm)this.score=Math.min(100,this.score+PULL.back*dt);
  this.ease(dt);
 }
 /** 對方的速度平順地跟上分數 */
 ease(dt){const want=Math.pow(cl((100-this.score)/PULL.full,0,1),.7);this.edge+=(want-this.edge)*Math.min(1,dt*(want>this.edge?PULL.rise:PULL.fall));if(this.edge<.002&&!want)this.edge=0;}
}
/** 兩台車碰到了，是誰撞誰。回傳 0（p）、1（r）、-1（各退一步，都不算）
 *  前後碰：後面那台的錯。並排碰：往對方靠過去的那台的錯 */
export function blame(p,r,road){
 const ds=p.s-r.s;if(Math.abs(ds)>.62*(p.sp.L+r.sp.L)/2)return ds<0?0:1;
 const side=c=>{const h=road.th_(c.s);return -c.vx*Math.sin(h)+c.vz*Math.cos(h);},to=Math.sign(r.d-p.d)||1,a=side(p)*to,b=-side(r)*to;
 return a>b+.3?0:b>a+.3?1:-1;
}
/** 踩著油門時，順著車子前進的方向多推一點 */
export function push(c,a,dt){if(!(a>0)||c.thr<.4||c.spd<4||c.shT>0||c.scr>0)return;const k=a*dt*cl((c.thr-.4)*2.5,0,1)/c.spd;c.vx+=c.vx*k;c.vz+=c.vz*k;}
