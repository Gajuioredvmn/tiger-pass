// 同一個人，兩種開法。在街上他是個普通人：單手扶著方向盤、早早換檔、煞車轉彎都輕輕的；上了山路，或是他自己認真起來，就換成另一個人
// One driver, two ways of driving, and he decides himself which. calm: 1 in the street, 0 on the pass; everything in between is him changing his mind. Read by drive.js (feet), ai.js (gears), cabin.js and posture.js (hands, back), cam.js (the lens), main.js (music)
const cl=(v,a,b)=>v<a?a:v>b?b:v
/** ease 在街上多放鬆（1 最放鬆）　fuse 油門踩到底幾秒他就認真起來　cool 慢下來幾秒又放鬆　up 在街上轉到紅線的幾成就換檔　back 放鬆時背往後靠多少（公尺） */
export const MANNER={
 tsubame:{ease:.94,fuse:2.2,cool:2.4,up:.46,back:.010}, // 送報的，巷子比誰都熟
 shihu:  {ease:.86,fuse:1.6,cool:1.9,up:.52,back:.004}, // 急性子，趕著擺攤
 kitsune:{ease:1,  fuse:3.4,cool:2.2,up:.43,back:.012}, // 剛下大夜班，穩穩開
 mikado: {ease:.96,fuse:2.6,cool:3.2,up:.45,back:.020}, // 邊開邊跟聽眾聊天
 rusa:   {ease:.96,fuse:2.8,cool:2.8,up:.42,back:.014}, // 巡山的，路人先過
 okami:  {ease:1,  fuse:3.6,cool:2.2,up:.42,back:.016}, // 種茶的，什麼都不急
}
/** how much of a street a place is. K.manners: [[from, to, how much], …] where it is not simply town */
export function streetly(K,s){if(!K||!(K.open||K.city||K.town))return 0;for(const[a,b,v]of K.manners||[])if(s>=a&&s<b)return v;return 1}
export class Mood{
 constructor(id){this.m=MANNER[id]||MANNER.tsubame;this.k=null;this.heat=0;this.slow=0;this.wild=false;this.turned=0}
 /** c: his car; place: streetly(); I: the pedals, his own if left out. Sets c.calm; returns 1 when he gets serious, -1 when he lets it go */
 step(dt,c,place,I){const m=this.m,v=c.spd||0,thr=I?I.thr:c.thr,hb=I?I.hb:c.hb||0,brisk=place>.85?12.5:23;let was=this.wild
  if(place<=0){this.wild=false;this.heat=0;this.slow=0}
  else if(!this.wild){this.heat=cl(this.heat+dt*(thr>.88&&v>brisk||v>(place>.85?31:brisk*1.9)?1/m.fuse:thr>.88&&v>brisk*.7?0:-.6),0,1);if(this.heat>=1||hb>.3&&v>6){this.wild=true;this.heat=1;this.slow=0}}
  else{/* slow for a while, or simply rolling along again */const at=thr>.88||hb>.3||c.kd>.2?-2:v<brisk*.92?1:v<brisk*1.55&&thr<.7?.4:-1;this.slow=Math.max(0,this.slow+dt*at);if(this.slow>m.cool){this.wild=false;this.heat=0;this.slow=0}}
  const to=this.wild?0:place*m.ease;if(this.k===null)this.k=to;/* waking up takes a moment, settling down takes longer */const d=to-this.k;this.k+=cl(d,-dt*2.6,dt*.8);c.calm=this.k<.004?0:this.k;c.easeUp=m.up;c.easeBack=m.back;this.turned=place<=0||was===this.wild?0:this.wild?1:-1;return this.turned}
}

// The gear selector and a hand about to leave the rim must agree
// about the next shift, even before the driver's posture changes.
const rise=(a,b,x)=>{const u=cl((x-a)/(b-a),0,1);return u*u*(3-2*u)}
export function shiftCalm(c,thr){
 const calm=c.calm||0
 if(!calm||!c.streetDrive)return calm
 const demand=c.pullTime>0?rise(.22,.67,thr):rise(.57,.94,thr)
 return calm*(1-demand)
}
