// 方向的段落感：手指每滑過一格就「喀」一下。前面的格子寬、輕，越靠近打到底越密、越重，打死那一下最實
// The wheel has notches, so the thumb knows without looking how far it is turned. Pure logic; main.js makes the phone buzz and click.
/** how far over (0..1) each notch lies: wide apart at first, closer and closer toward full lock */
export const NOTCH=[.12,.26,.39,.51,.62,.72,.81,.90,.985]
const HYS=.022
export class Notches{
 constructor(){this.n=0;this.s=0}
 /** axis -1..1. returns null, or {n: how many are passed, side, out: further over or back, ms: how long to buzz, v: how loud a click 0..1} */
 step(axis){const s=Math.sign(axis)||this.s,a=Math.abs(axis),was=this.n;if(s!==this.s){this.s=s;this.n=0}let n=this.n;while(n<NOTCH.length&&a>=NOTCH[n])n++;while(n>0&&a<NOTCH[n-1]-HYS)n--;// A fast reversal may land inside the *other* dead zone. The DOM
  // still shows the previous side, even though the accumulator is zero.
  if(n===this.n&&n===was)return null;const out=n>this.n;this.n=n;const k=Math.max(n,1)/NOTCH.length,end=n===NOTCH.length;
  return{n,side:s,out,ms:Math.round((end&&out?26:5+13*k*k)*(out?1:.55)),v:(end&&out?1:.22+.55*k)*(out?1:.5)}}
 off(){this.n=0;this.s=0}
}
