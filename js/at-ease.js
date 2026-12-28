// 平路上沒有人一直用兩隻手把著方向盤：每個人有自己的幾種放鬆法，過一陣子就換一種；要轉彎、煞車、換檔之前，手先回到方向盤上
// Nobody keeps both hands up on the wheel all the way. Each of the six has ways of his own to rest his arms and changes from one to the next when it has lasted long enough; before anything has to be done both hands are back.
const sm=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
/** [seconds, left arm, right hand, how much lower than usual the left and the right hand hold the rim (radians)]. The first one is the one he is known by. sill: elbow on the window ledge; knob: palm on the gear lever; lap: hand on his thigh */
export const WAYS={
 tsubame:[[16,'rim','knob',0,0],[7,'rim','rim',0,0],[13,'sill','rim',0,-.24],[12,'rim','lap',-.12,0]], // 送報騎車騎慣了，手閒不住，搭在排檔頭上
 shihu:[[17,'rim','rim',-1.02,-.60],[9,'sill','rim',0,-.22],[6,'rim','rim',0,0],[11,'rim','knob',-.12,0]], // 站一整天的攤，兩手滑到最下面掛著
 kitsune:[[16,'rim','lap',-.06,0],[13,'rim','rim',-.74,-.53],[7,'rim','rim',0,0]], // 剛下大夜班，一隻手放在腿上
 mikado:[[19,'sill','rim',0,.40],[6,'rim','rim',0,0],[12,'sill','rim',0,-.42],[11,'rim','knob',0,0]], // 一隻手開，邊開邊聊
 rusa:[[17,'rim','lap',0,0],[6,'rim','rim',0,0],[13,'sill','rim',0,-.20],[12,'rim','rim',-.88,-.50]], // 巡一整天的山，右手擱腿上，偶爾換手
 okami:[[16,'sill','rim',0,-.34],[9,'rim','lap',-.32,0],[8,'sill','rim',0,-.10],[9,'rim','rim',-.50,-.44]] // 左手夾菸靠著窗，右手握得很低
}
const ALL={};for(const k in WAYS)ALL[k]=WAYS[k].reduce((s,w)=>s+w[0],0)
/** which of them it is now. The clock of the drive decides, so that a replay shows the same */
export function wayAt(id,t){const W=WAYS[id];if(!W)return null;let u=((t-14)%ALL[id]+ALL[id])%ALL[id];for(const w of W){if(u<w[0])return w;u-=w[0]}return W[0]}
/** metres of road ahead without a bend worth both hands */
function open(car,seconds){const{tr,s,spd}=car;if(!tr?.k||!Number.isFinite(s))return true;const far=Math.max(14,spd*seconds),lim=Math.max(.006,Math.min(.016,3.6/Math.max(9,spd*spd)));for(let d=0;d<=far;d+=3)if(Math.abs(tr.at(tr.k,s+d))>lim)return false;return true}
const REST={sill:true,knob:0,lap:0,sag:[0,0]}
/** cab: the hands (cabin.js), o: what the driver is doing. Gives where they would like to be */
export function atEase(cab,o,dt){
 const id=o.habit,c=o.car,g=cab.easing&&cab.easing.id===id&&!cab.cutHands?cab.easing:cab.easing={id,rest:0,hot:0,lap:0,sag:[0,0],sill:true,knob:0}
 if(!WAYS[id]||!c||!(dt>0)){g.rest=g.knob=0;if(!WAYS[id]){g.sill=true;g.lap=0;g.sag[0]=g.sag[1]=0}return g}
 const street=(c.calm||0)>.5,due=c.routine?.due,now=o.driveTime||0
 // how hard he is at it: a pass driven in earnest needs both hands on the straights too
 const work=Math.max((c.thr||0)>.86?1:0,(c.brk||0)*4,Math.abs(c.ay||0)/4.5,Math.abs(c.beta||0)*14,c.shT>0?.9:0);g.hot=Math.max(work,g.hot-dt*.30)
 const free=(street||o.roam&&g.hot<.45)&&!o.activity&&!o.road&&!o.exit&&!Number.isFinite(o.gesture)&&!(c.response?.button>0)&&!cab.press&&!cab.phase&&!cab.pendingShift&&!(o.reach>.02)&&!c.flick&&!c.scr&&
  Math.abs(o.steer||0)<(g.rest>1?.34:.20)&&Math.abs(c.beta||0)<.06&&(c.brk||0)<.10&&Math.abs(c.r||0)<.24&&!(Number.isFinite(due)&&now>=due-1.1)&&(c.response?.hold||0)<.2&&open(c,street?1.1:3.4)
 g.rest=free?Math.min(9,g.rest+dt):0
 const w=wayAt(id,now),on=g.rest>(street?.7:1.6)
 g.sill=w[1]==='sill';g.knob=on&&w[2]==='knob'?1:0
 // off the wheel in his own time, back on it at once
 const lap=on&&w[2]==='lap'&&!(cab.lean>0)&&!(cab.reach>.01)?1:0;g.lap=Math.max(0,Math.min(1,g.lap+dt*(lap?1.25:free?-1.5:-3.6)))
 for(const j of[0,1]){const to=on&&w[3+j]?w[3+j]:0,k=dt*(free||!to?.62:2.4),d=to-g.sag[j];g.sag[j]+=Math.max(-k,Math.min(k,d))}
 return g
}
/** the right hand on its way to his thigh and on it. at: where the grip is now, turn: how it is turned (both are changed), back: which way is clear of the wheel */
export function toLap(T,id,w,at,turn,back){
 const y={tsubame:-.514,shihu:-.470,kitsune:-.493,mikado:-.529,rusa:-.490,okami:-.519}[id]??-.51,V=(x,y,z)=>new T.Vector3(x,y,z),lap=V(.136,y,-.262)
 const out=at.clone().addScaledVector(back,.075);at.lerp(out,sm(0,.34,w)).lerp(lap,sm(.16,1,w))
 const z=V(.262,-.40,.03).sub(lap).normalize(),x=V(.05,1,.16);x.addScaledVector(z,-x.dot(z)).normalize()
 turn.slerp(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z)),sm(.10,.86,w))
}
