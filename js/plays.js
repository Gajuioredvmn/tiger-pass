// 每一章不一樣的追法。hunt.js 是底，這裡只寫「這一章哪裡不同」。只有規則，不碰畫面
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** 被擠開的那台車：往旁邊滑 u 公尺／秒，慢慢停；滑到山壁或護欄就撞上去 */
export const SHOVE={base:1.25,k:.72,max:4.6,fade:1.20,lean:3.1,min:.95,again:.70};
/** 撞牆一次傷多少。u：撞上去有多快 */
export const slamBite=u=>cl(.060+.034*u,.09,.235);
export const PLAY={
 /** 第二章　顆星：車尾焊了鐵架，撞不壞。並排、把他往山壁擠，撞一次牆掉一兩個桶子，最後翻車 */
 cushion:{
  init(H){H.cargo=8;H.u=0;H.ud=1;H.slamT=-9;H.sway=0;H.swayV=0;H.lay=0;H.stat.slam=0;H.told=0;},
  /** 並排的時候他不加速也不煞車，兩台車才擠得起來 */
  pace(H,g,gap){const p=H.R.p,r=H.R.r;return Math.abs(gap)<5&&p.spd>8?g*cl(p.spd/Math.max(r.spd,5),.90,1.10):g;},
  /** 碰到了。撞車尾：鏗一聲，自己痛。撞側面：把他推出去 */
  contact(H,h,fresh){const R=H.R,p=R.p,r=R.r,th=R.t.th_(r.s),side=h.nx===undefined?0:-h.nx*Math.sin(th)+h.nz*Math.cos(th);
   if(Math.abs(side)>.60||Math.abs(p.s-r.s)<2.7&&h.nx===undefined){const dir=Math.sign(side||(r.d-p.d))||1;H.shoveBy((fresh?SHOVE.base+SHOVE.k*h.v:.10*h.v)*(H.d>0?1.35:1),dir);return fresh?.008+.10*cl(h.v*.02,0,.12):0;}
   if(fresh&&r.s>p.s){H.stat.clang=(H.stat.clang||0)+1;H.crush(p,h,cl(h.v*.05,.02,.25));H.emit('clang',{v:h.v,x:h.x,z:h.z,n:H.stat.clang});}return fresh?.01:0;},
  /** 每一步：推力、撞牆、車身搖晃 */
  step(H,dt,touching){const R=H.R,r=R.r,p=R.p,T=R.t;
   // 貼著他一直壓，也推得動
   if(H.on&&touching&&Math.abs(p.s-r.s)<3.4){const dir=Math.sign(r.d-p.d)||1;H.shoveBy(SHOVE.lean*dt,dir);}
   if(H.u>0){const right=H.ud>0,th=T.th_(r.s),q=H.u*dt*H.ud;r.x-=Math.sin(th)*q;r.z+=Math.cos(th)*q;H.u-=H.u*SHOVE.fade*dt;if(H.u<.12)H.u=0;
    const room=T.lim(r.s,right)-(r.d*H.ud+r.sp.W/2+Math.abs(Math.sin(r.psi-th))*r.sp.L*.42);
    if(room<.06&&H.u>SHOVE.min&&H.t-H.slamT>SHOVE.again){PLAY.cushion.slam(H,H.u+.22*Math.max(0,Math.abs(r.spd*Math.sin(r.psi-th))),right);}}
   // 他想擠你卻撲空，自己去撞牆
   const M=H.mv;if(H.on&&M.k==='swipe'&&M.wait<=0&&M.t<.10&&!M.done&&H.t-H.touch>.7){M.done=1;const right=M.to>0,room=T.lim(r.s,right)-(r.d*M.to+r.sp.W/2);if(room<.8&&Math.abs(r.s-p.s)>4){H.emit('own',{});PLAY.cushion.slam(H,2.6,right);}}if(M.k!=='swipe')M.done=0;
   // 車高、貨又重：一碰就晃
   H.swayV+=(-H.sway*62-H.swayV*3.4)*dt+(cl(r.ay||0,-9,9)*.010)*dt*60*.05;H.sway=cl(H.sway+H.swayV*dt,-.26,.26);},
  slam(H,u,right){const R=H.R,r=R.r,T=R.t,s=r.s,d=(right?1:-1)*T.lim(s,right),o=T.pos(s,d,0,{});H.slamT=H.t;H.stat.slam++;H.stat.wall++;const v=Math.min(6.5,u);H.u=.7;H.ud=right?-1:1;H.swayV+=(right?1:-1)*(.9+.42*v);const k=1-cl(.018*v,.03,.10);r.vx*=k;r.vz*=k;H.emit('slam',{v,x:o.x,z:o.z,y:o.y,right,ty:T.typeAt(s,right),n:H.stat.slam});
   if(H.on){const n=Math.min(H.cargo,v>3.1?2:1);if(n){H.cargo-=n;H.spill(n,right);}H.hurt(slamBite(v)/H.o.tough,{v:Math.max(2.5,v),x:o.x,z:o.z,wall:1});}},
  /** 剩下的桶子全部滾下來，車子側翻，躺著滑出去 */
  end(H){const n=H.cargo;H.cargo=0;if(n)H.toss({k:'drum',n,at:0});},
  tip:1,
 },
};
