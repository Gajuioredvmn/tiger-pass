// 方向的格子：越打越密、越重；手抖不會亂響；放開歸零
import {NOTCH,Notches} from '../js/notch.js'
import {travel} from '../js/input.js'
const ok=(c,m)=>{if(!c)throw Error(m)}
for(let i=2;i<NOTCH.length;i++)ok(NOTCH[i]-NOTCH[i-1]<=NOTCH[i-1]-NOTCH[i-2]+.011,'closer together '+i)
ok(NOTCH.at(-1)<1&&NOTCH[0]>.08,'the first is not felt by a thumb at rest, the last is reached')
{const N=new Notches(),E=[];for(let a=0;a<=1.0001;a+=.005){const e=N.step(a);if(e)E.push(e)}ok(E.length===NOTCH.length,'one click for each');for(let i=1;i<E.length;i++)ok(E[i].ms>=E[i-1].ms&&E[i].v>E[i-1].v,'heavier and heavier');ok(E.at(-1).ms>E.at(-2).ms+6,'full lock is felt')
 const B=[];for(let a=1;a>=0;a-=.005){const e=N.step(a);if(e)B.push(e)}ok(B.length===NOTCH.length&&B.every(e=>!e.out),'as many on the way back');ok(B[0].ms<E.at(-1).ms,'and lighter')}
{const N=new Notches();N.step(.27);let c=0;for(let i=0;i<200;i++)if(N.step(.26+.008*Math.sin(i)))c++;ok(c===0,'a trembling thumb makes no noise')}
{const N=new Notches();N.step(.6);const e=N.step(-.3);ok(e&&e.side===-1&&e.n===2,'straight over to the other side')}
ok(travel(-1)===1&&travel(0)===1&&travel(1)<.12&&travel(.5)<.65&&travel(.1)>.9,'the expert’s pedal');console.log('ok notches',NOTCH.length)

for(const dir of [-1,1]){
 const N=new Notches()
 ok(N.step(.56*dir)?.n===4,'four lit')
 const zero=N.step(-.05*dir)
 ok(zero?.n===0&&!zero.out&&zero.side===-dir,'clear stale notches on reversal')
 ok(!N.step(.03*dir),'no chatter at centre')
 const e=N.step(-.56*dir),back=N.step(.56*dir)
 ok(e?.n===4&&back?.n===4&&back.side===dir&&back.out,'mirror detents on a direct reversal')
}
