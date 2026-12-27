// 開放的地方用的小地圖：車頭永遠朝上，跟著車子轉。水、沙灘、樹林、房子都照地面量出來的樣子畫，路分大小條
// The chart in the corner of an open place. Heading up. Water, sand, wood and houses come from the ground picture (open.js), roads are drawn as lines on top.
const cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
//          空地        鋪面        草地        海灘         草叢        水          土路
const INK=[[58,62,70],[66,70,78],[52,72,60],[138,122,92],[38,58,50],[24,74,96],[84,74,60]],HOUSE=[104,108,116]
// Share the one-metre raster and road paths, never the individual camera state.
const atlases=new WeakMap()
export class Chart{
 constructor(t){const B=t.fwd||t,g=B.land,w=g.w,h=g.hh;this.g=g;this.h=null;this.r=120;this.wd=B.hl[200]+B.hr[200];
  const cached=atlases.get(g)
  if(cached){Object.assign(this,cached);return}
  // one point of the picture is one metre
  const c=this.c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),I=x.createImageData(w,h),D=I.data,K=g.K,S=g.S,sw=g.sw
  for(let j=0,o=0;j<h;j++)for(let i=0;i<w;i++,o+=4){const k=K[j*w+i],q=Math.min(g.sh-1,j*2)*sw+Math.min(sw-1,i*2),b=k!==5&&k!==4&&S[q]<30&&S[q+1]<30?HOUSE:INK[k];D[o]=b[0];D[o+1]=b[1];D[o+2]=b[2];D[o+3]=255}
  x.putImageData(I,0,0)
  // the roads, as lines in metres
  const P=B.P||[[0,B.L]];this.big=new Path2D();this.small=new Path2D()
  P.forEach(([a,b],n)=>{const p=n?this.small:this.big;for(let s=a;;s=Math.min(b,s+7)){const X=B.x[s|0]-g.x0,Z=B.z[s|0]-g.z0;s===a?p.moveTo(X,Z):p.lineTo(X,Z);if(s>=b)break}})
  atlases.set(g,{c:this.c,small:this.small,big:this.big})}
 draw(x,n,car,dt){
  const R=n/2,he=car.spd>2&&car.fwd>0?Math.atan2(car.vz,car.vx):car.psi;if(this.h===null)this.h=he;this.h=wrap(this.h+wrap(he-this.h)*(1-Math.exp(-dt*5)));this.r+=(cl(95+car.spd*3.2,95,210)-this.r)*(1-Math.exp(-dt*1.6))
  const k=(R-5)/this.r,X=car.x-this.g.x0,Z=car.z-this.g.z0;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,n,n)
  x.save();x.beginPath();x.arc(R,R,R-4,0,7);x.clip();x.fillStyle='rgb(38,58,50)';x.fillRect(0,0,n,n)
  // a little of the road ahead is worth more than the road behind
  x.translate(R,R*1.22);x.scale(k,k);x.rotate(-this.h-Math.PI/2);x.translate(-X,-Z);x.imageSmoothingEnabled=true
  const u=this.r*1.75,ax=Math.max(0,X-u|0),az=Math.max(0,Z-u|0),aw=Math.min(this.c.width-ax,2*u|0),ah=Math.min(this.c.height-az,2*u|0);if(aw>0&&ah>0)x.drawImage(this.c,ax,az,aw,ah,ax,az,aw,ah)
  x.lineJoin=x.lineCap='round';const f=1/k
  x.strokeStyle='rgba(14,16,22,.85)';x.lineWidth=Math.max(8,6.2*f);x.stroke(this.small);x.lineWidth=Math.max(13,9.6*f);x.stroke(this.big)
  x.strokeStyle='#c9ccd4';x.lineWidth=Math.max(5,3.4*f);x.stroke(this.small);x.strokeStyle='#fff3d4';x.lineWidth=Math.max(9,6.2*f);x.stroke(this.big)
  x.restore()
  // the car: a paper arrow
  x.save();x.translate(R,R*1.22);x.scale(n/220,n/220);x.rotate(wrap(car.psi-this.h));x.shadowColor='#000a';x.shadowBlur=6;x.fillStyle='#f2681c';x.strokeStyle='#fff';x.lineWidth=2.6;x.lineJoin='round';x.beginPath();x.moveTo(0,-15);x.lineTo(10.5,11);x.lineTo(0,5);x.lineTo(-10.5,11);x.closePath();x.fill();x.shadowBlur=0;x.stroke();x.restore()
  // the ring, and where north is
  x.lineWidth=n*.022;x.strokeStyle='#10131acc';x.beginPath();x.arc(R,R,R-n*.018,0,7);x.stroke();x.lineWidth=n*.008;x.strokeStyle='#fff3d499';x.beginPath();x.arc(R,R,R-n*.036,0,7);x.stroke()
  const a=-this.h-Math.PI,nx=R+Math.cos(a)*(R-n*.055),nz=R+Math.sin(a)*(R-n*.055);x.fillStyle='#10131a';x.beginPath();x.arc(nx,nz,n*.052,0,7);x.fill();x.fillStyle='#fff3d4';x.font=`800 ${n*.075|0}px Got,GB,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText('北',nx,nz+n*.004)}
}
