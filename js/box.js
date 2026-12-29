// The car's own notebook: the last twelve seconds of hands, feet and speed, drawn on the pause sheet. One screenshot of it says what a player felt.
const HZ=20,LEN=12,N=HZ*LEN,F=7;
export class Box{
 constructor(){this.a=new Float32Array(N*F);this.n=0;this.t=0;this.ms=0;}
 clear(){this.n=0;this.t=0;this.ms=0;}
 /** c = the player's car, I = what the hands and feet do, ms = how long the last picture took */
 push(dt,c,I,ms,show){
  if(!(dt>0&&Number.isFinite(dt)))return;
  this.ms=Math.max(this.ms,ms);
  // Retain the time scale even when a mobile frame crosses two
  // sample boundaries. Hold the last measured state in both slots,
  // including the long-frame marker. The detail tab records it once.
  this.t+=Math.min(LEN,dt);
  if(this.t+1e-10<1/HZ)return;
  const a=this.a;
  do{
   this.t=Math.max(0,this.t-1/HZ);
   const o=(this.n++%N)*F;
   a[o]=c.spd*3.6*show;a[o+1]=I.st;a[o+2]=I.brk;a[o+3]=I.thr;
   a[o+4]=-c.beta*57.3;a[o+5]=c.lamp||0;a[o+6]=this.ms;
  }while(this.t+1e-10>=1/HZ);
  this.ms=0;
 }
 get secs(){return Math.min(this.n,N)/HZ;}
 draw(cv,W,H,k){cv.width=W*k;cv.height=H*k;const x=cv.getContext('2d');x.scale(k,k);x.clearRect(0,0,W,H);const n=Math.min(this.n,N),L=W*.13,R=W-2,w=R-L,X=i=>L+w*(N-n+i)/(N-1),g=(i,j)=>this.a[((this.n-n+i)%N)*F+j];const fs=H*.052;x.textBaseline='middle';x.lineJoin='round';
  // lanes: speed, wheel and slide, the two pedals, the picture
  const Y={v:[.04,.40],s:[.46,.74],b:[.78,.84],t:[.86,.92],f:[.95,.995]},y=(q,u)=>H*(Y[q][1]+(Y[q][0]-Y[q][1])*u);
  x.font=`800 ${fs}px Got,GB`;x.fillStyle='#23424b';x.textAlign='left';for(const[q,t]of[['v','時速'],['s','方向'],['b','煞車'],['t','油門'],['f','畫面']])x.fillText(t,0,H*(Y[q][0]+Y[q][1])/2);
  x.strokeStyle='rgba(125,154,160,.55)';x.lineWidth=1;x.beginPath();for(let s=0;s<=LEN;s+=2){const q=L+w*s/LEN;x.moveTo(q,H*.03);x.lineTo(q,H*.995);}x.moveTo(L,y('s',.5));x.lineTo(R,y('s',.5));x.stroke();if(n<2)return;
  let top=60;for(let i=0;i<n;i++)top=Math.max(top,g(i,0));top=Math.ceil(top/20)*20;
  // the slide behind the wheel's line: how far the car lies across, on the side it points to
  x.fillStyle='rgba(242,104,28,.38)';x.beginPath();x.moveTo(X(0),y('s',.5));for(let i=0;i<n;i++)x.lineTo(X(i),y('s',.5-Math.max(-1,Math.min(1,g(i,4)/60))*.5));x.lineTo(X(n-1),y('s',.5));x.fill();
  const line=(q,f,c,lw)=>{x.strokeStyle=c;x.lineWidth=lw;x.beginPath();for(let i=0;i<n;i++)i?x.lineTo(X(i),y(q,f(i))):x.moveTo(X(i),y(q,f(i)));x.stroke();};line('v',i=>g(i,0)/top,'#15171d',2.4);line('s',i=>.5-g(i,1)*.5,'#0c4a9e',2.2);
  const bar=(q,j,c)=>{x.fillStyle=c;for(let i=0;i<n;i++){const v=g(i,j);if(v>.02){const h=H*(Y[q][1]-Y[q][0])*Math.min(1,v);x.fillRect(X(i),H*Y[q][1]-h,w/(N-1)+.6,h);}}};bar('b',2,'#cf2318');bar('t',3,'#0c6b3f');
  for(let i=0;i<n;i++){const m=g(i,6);x.fillStyle=m>90?'#cf2318':m>38?'#f2681c':'#7d9aa0';const h=H*.045*Math.min(1,m/100);x.fillRect(X(i),H*.995-h,w/(N-1)+.6,h);}
  // the numbers that matter: the highest, the lowest and the last speed
  let hi=0,lo=0;for(let i=1;i<n;i++){if(g(i,0)>g(hi,0))hi=i;if(g(i,0)<g(lo,0))lo=i;}x.font=`700 ${fs*1.15}px Num`;for(const[i,dy]of[[hi,-1],[lo,1],[n-1,-1]]){x.fillStyle='#cf2318';x.beginPath();x.arc(X(i),y('v',g(i,0)/top),3,0,7);x.fill();x.fillStyle='#15171d';x.textAlign=X(i)>R-W*.08?'right':X(i)<L+W*.05?'left':'center';x.fillText(Math.round(g(i,0)),X(i),Math.max(fs*.7,Math.min(H*.42,y('v',g(i,0)/top)+dy*fs*.95)));}}
}
