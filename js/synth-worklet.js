// Real-time car audio. Three stereo outputs: 0 = player's car, 1 = rival, 2 = tyres / road / wind.
const TAU=Math.PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v;
// tread patches: relative pitch and weight, overall level
const RT=[1,1.0145,.9907,1.035],WT=[1,.8,.7,.45],TG=2,RG=.17;
class Noise{constructor(s){this.s=s|0||1;}n(){let x=this.s;x^=x<<13;x^=x>>>17;x^=x<<5;this.s=x;return x*4.656612873e-10;}}
class SVF{constructor(){this.a=0;this.b=0;}set(f,q){this.g=Math.tan(Math.PI*Math.min(.45,f/sampleRate));this.k=1/q;this.h=1/(1+this.g*(this.g+this.k));}run(x){const v3=x-this.b,v1=this.h*(this.a+this.g*v3),v2=this.b+this.g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;this.bp=v1;this.lp=v2;return v1;}}
class Car{
 constructor(seed){this.tailDC=this.tailLP=0;this.nz=new Noise(seed);this.ph=0;this.bank=null;this.t={rpm:900,lo:0,vol:0,pan:0,mx:.3,boost:0,thr:0,spd:0,wr:0,tyrePan:0,tail:0,gear:0,windPan:0,pane:0,panePan:0,rear:0,skf:0,skr:0,sv:0,dop:1,air:1,whine:.2,hook:0,road:0,cut:0,brt:1,lim:0,pipe:0};this.pb=new SVF();this.pl=0;this.c={...this.t};this.pops=[];this.bov=[];this.tur=0;this.tph=0;this.g1=0;this.g2=0;this.g3=0;this.f1=new SVF();this.f2=new SVF();this.f3=new SVF();this.f4=new SVF();this.sq=[0,.33,.71,.13];this.wf=[0,0,0,0];this.wa=[.5,.8,.3,1];this.vf=[1,1,1,1];this.va=[1,1,1,1];this.SA=0;this.SF=0;this.sb=[new SVF(),new SVF(),new SVF()];this.sl=0;this.sh=0;this.sg=0;this.jt=0;this.cl=0;this.clT=0;this.rd=new SVF();this.r2=new SVF();this.rw=0;this.rm=1;this.ry=0;this.gut=0;this.gs=new SVF();this.dc=0;this.dx=0;this.warb=0;this.y1=0;this.run=1;this.st=null;this.jr=1;this.jx=0;this.jy=0;}
 rd8(L,cy){const n=L.n,x=(cy-Math.floor(cy/L.c)*L.c)/L.c*n;const i=x|0,f=x-i,d=L.d;const a=d[i===0?n-1:i-1],b=d[i],c=d[i+1>=n?i+1-n:i+1],e=d[i+2>=n?i+2-n:i+2];const c1=.5*(c-a),c2=a-2.5*b+2*c-.5*e,c3=.5*(e-a)+1.5*(b-c);return((c3*f+c2)*f+c1)*f+b;}
 engine(){this.tailSample=0;const c=this.c,B=this.bank;if(!B)return 0;let g=1,y0=0;const S=this.st;if(S){if(S.w>0){S.w--;return 0;}const j=S.p|0,f=S.p-j,d=S.d;if(j>=d.length-2)this.st=null;else{y0=(d[j]+(d[j+1]-d[j])*f)*(1.15-.45*c.mx);S.p+=S.r*c.dop;if(j<S.tx)return y0;if(!S.on){S.on=1;this.ph=S.ph;}g=(j-S.tx)/(d.length-2-S.tx);y0*=Math.sqrt(1-g);g=Math.sqrt(g);}}else if(!this.run)return 0;const r=cl(c.rpm,B[0].r,B[B.length-1].r*1.06);let i=0;while(i<B.length-2&&r>B[i+1].r)i++;const a=B[i],b=B[i+1];let w=cl((r-a.r)/(b.r-a.r),0,1);w=w*w*(3-2*w);this.ph+=c.rpm/120/sampleRate*c.dop*this.jr;if(this.ph>5040)this.ph-=5040;const p=this.ph;const lo=cl(c.lo,0,1),of=1-lo;let e=0,k=0;const u=1-w;const me=1-.72*c.mx,mi=.28+.95*c.mx;
  if(lo>.01){e+=lo*(u*this.rd8(a.e1,p)+w*this.rd8(b.e1,p));k+=lo*(u*this.rd8(a.i1,p)+w*this.rd8(b.i1,p));}if(of>.01){e+=of*(u*this.rd8(a.e0,p)+w*this.rd8(b.e0,p));k+=of*(u*this.rd8(a.i0,p)+w*this.rd8(b.i0,p));}
  this.tailSample=e*me*1.15*g;return k*mi*g+y0;}
}
// Air at the driver window is independent of the wind over the roof.
// A narrow gap hisses. A larger one admits slower, irregular pressure
// pulses. Both use a separate noise stream so opening a window cannot
// perturb a tyre, exhaust or roadside sound. No per-sample allocations.
class SideWind{
 constructor(){
  this.noise=new Noise(319883);
  this.pressure=new SVF();this.body=new SVF();this.lip=new SVF();
  this.gust=this.level=this.wash=this.balance=0;
 }
 mix(L,R,n,sr,c){
  const gap=cl(c.pane||0,0,1),v=cl((c.spd-1.5)/42,0,1.5);
  const power=Math.min(1.25,1.22*Math.pow(v,.95));
  const level=.244*power*Math.pow(gap,.41);
  if(level<.00004&&this.level<.00004){this.level=0;return;}
  const step=(level-this.level)/n;
  const pan=.795*c.panePan,dp=(pan-this.balance)/n;
  const decay=Math.exp(-TAU*(1.9+v*2.7)*n/sr);
  this.gust=this.gust*decay+this.noise.n()*Math.sqrt(3*(1-decay*decay));
  const shift=cl(.18*this.gust,-.42,.42);
  const flow=1+shift,drift=1-Math.exp(-64/sr);
  this.pressure.set((76+41*v+34*gap)*(1+.13*shift),.84);
  this.body.set((310+380*v)*(1+.11*shift),.67);
  this.lip.set(1220+720*v+1100*(1-gap),.79);
  const low=.67+1.22*gap,high=.62-.37*gap;
  for(let i=0;i<n;i++){
   this.wash+=(flow-this.wash)*drift;this.level+=step;this.balance+=dp;
   const a=this.pressure.run(this.noise.n())*low;
   const b=this.body.run(this.noise.n())*.76;
   const h=this.lip.run(this.noise.n())*high;
   const amp=this.wash*this.level;
   const direct=(a+b+h)*amp;
   // Bass wraps past the head more readily than the window-edge hiss.
   const side=(.56*a+.83*b+h)*amp*this.balance;
   L[i]+=direct-side;R[i]+=direct+side;
  }
 }
}
class Synth extends AudioWorkletProcessor{
 constructor(){super();this.cars=[new Car(12345),new Car(98765)];this.nz=new Noise(424242);this.w1=new SVF();this.w2=new SVF();this.w3=new SVF();this.sideWind=new SideWind();this.k=0;this.on=1;this.by=null;this.bp=[0,1].map(()=>({a:0,ph:0,j:1,f:new SVF(),g:new SVF()}));this.port.onmessage=e=>this.msg(e.data);}
 msg(m){if(m.t==='bank'){const c=this.cars[m.i];c.bank=m.b;c.turbo=m.turbo;c.cyl=m.cyl;c.red=m.red;c.ign=m.ign||null;}else if(m.t==='start'){const c=this.cars[m.i],q=c.ign;c.run=1;c.st=q?{d:q.d,tx:q.tx,ph:q.ph,p:0,r:32000/sampleRate,w:0}:null;c.pops.length=c.bov.length=0;c.clA=0;}else if(m.t==='run'){const c=this.cars[m.i];c.run=m.v;c.st=null;}else if(m.t==='p'){this.ear=m.ear||0;for(let i=0;i<2;i++)if(m.c[i])Object.assign(this.cars[i].t,m.c[i]);if(m.k)this.k=Math.min(4800,m.k*sampleRate);this.by=m.by||null;}else if(m.t==='pop'){const c=this.cars[m.i];for(let j=0;j<m.n;j++)c.pops.push({d:Math.floor((m.w||0)*sampleRate+j*sampleRate*(.035+.05*Math.random())),a:m.a*(.6+.5*Math.random()),e:0,k:.9985-.0008*Math.random(),f:0});}else if(m.t==='bov')this.cars[m.i].bov.push({t:0,a:m.a,fl:m.fl||0,ph:0});else if(m.t==='clack'){const c=this.cars[m.i];c.clT=0;c.clA=m.a;c.clK=m.k||1;}else if(m.t==='mute')this.on=m.v;}
 process(_,out){const n=out[0][0].length,sr=sampleRate;const oL=[out[0][0],out[1][0]],oR=[out[0][1]||out[0][0],out[1][1]||out[1][0]];const mL=out[2][0],mR=out[2][1]||out[2][0];const s1=1-Math.exp(-n/sr/.012),s2=1-Math.exp(-n/sr/.030);
  for(let q=0;q<2;q++){const C=this.cars[q],c=C.c,t=C.t,L=oL[q],R=oR[q],nz=C.nz;const r0=c.rpm;
   // glide toward the latest state; rpm interpolates linearly across the block
   const rT=c.rpm+(t.rpm-c.rpm)*s1;const dr=(rT-r0)/n;const l0=c.lo,dl=(c.lo+(t.lo-c.lo)*(t.lo<c.lo?s1*1.4:s1)-l0)/n;const v0=c.vol,dv=(t.vol-v0)*s2/n,p0=c.pan,dp=(t.pan-p0)*s2/n;for(const k of['mx','boost','thr','spd','wr','tyrePan','tail','gear','windPan','pane','panePan','rear','skf','skr','sv','dop','air','whine','hook','road','brt','pipe'])c[k]+=(t[k]-c[k])*s2;
   if(!C.bank||(v0<.0005&&t.vol<.0005)){L.fill(0);R.fill(0);c.vol=t.vol;c.rpm=t.rpm;C.pops.length=C.bov.length=0;C.clA=0;continue;}
   const sp=c.spd;C.tur+=(Math.sqrt(Math.max(0,c.boost))-C.tur)*(1-Math.exp(-n/sr/.10));const tf=(2300+8200*C.tur)*c.dop,ta=C.turbo?(.004+.040*C.tur*(.25+.75*c.thr))*(.35+c.mx*.9):0;const gA=c.whine*(.25+.75*Math.abs(c.lo-.35))*cl(sp/14,0,1);const gf=c.wr/TAU*41*c.dop,gf2=c.rpm/60*23*c.dop;
   {/* no two revolutions take quite the same time */const q=Math.exp(-TAU*26*n/sr);C.jx=C.jx*q+nz.n()*Math.sqrt(1-q*q)*1.73;C.jy+=(C.jx-C.jy)*.05;C.jr=1+(C.jx-C.jy)*(.002+.0022*cl((c.rpm-1100)/2500,0,1));}C.f1.set(cl(tf*.9,300,9000),2.5);C.f2.set(420,1.1);C.f3.set(150+c.rpm*.012,1.4);
   // tyres: rubber that sticks and lets go about a thousand times a second, four patches close in pitch, each wandering and swelling on its own
   {const f=c.skf*.85,r=c.skr,m=Math.max(f,r);C.SA+=(m-C.SA)*s2;C.SF+=((f>r?1:0)-C.SF)*s2;const q1=Math.exp(-TAU*6.9*n/sr),r1=Math.sqrt(1-q1*q1)*1.73,q2=Math.exp(-TAU*6*n/sr),r2=Math.sqrt(1-q2*q2)*1.73;for(let k=0;k<4;k++){C.wf[k]=C.wf[k]*q1+nz.n()*r1;C.wa[k]=C.wa[k]*q2+nz.n()*r2;}C.sb[0].set(500,1.6);C.sb[1].set(1600,2);C.sb[2].set(1214,2.5);}
   C.rd.set(105+sp*1.1,.55);C.r2.set(870,2);{const q=Math.exp(-TAU*18*n/sr);C.rw=C.rw*q+nz.n()*Math.sqrt(1-q*q)*1.73;}const rmT=.81+.19*Math.abs(C.rw);C.gs.set(900,1.2);const roadA=cl(sp/50,0,1.2)*RG,hk=c.hook;
   const px=c.pipe,boom=px<=1?.95*px:.95-.45*(px-1),rasp=px<=1?.10*px:.10+.95*(px-1);if(px>.01)C.pb.set(cl(92+c.rpm*.008,90,170)*c.dop,1.3);
   const gearAngle=(c.gear+1)*.78539816,gl=Math.cos(gearAngle),gr=Math.sin(gearAngle);
   const tailAngle=(c.tail+1)*.78539816,tl=Math.cos(tailAngle),tr=Math.sin(tailAngle);
   const tyreAngle=cl((c.tyrePan+1)*.78539816,0,1.5707963);
   for(let i=0;i<n;i++){c.rpm=r0+dr*i;c.lo=l0+dl*i;const vol=v0+dv*i,pan=p0+dp*i;let y=C.engine();
    // overrun crackle and backfire
    if(C.pops.length){for(let j=C.pops.length-1;j>=0;j--){const P=C.pops[j];if(P.d>0){P.d--;continue;}if(P.e===0){P.e=1;P.s=0;}P.s++;P.e*=P.k;const z=nz.n()*P.e*P.a;const thump=Math.sin(P.s*TAU*(95+260*P.e)/sr)*P.e*P.e*P.a*.8;C.tailSample+=(z*(.25+.75*P.e)+thump)*.85;if(P.e<.002)C.pops.splice(j,1);}}
    if(ta>.0005){C.tph+=tf/sr;if(C.tph>1)C.tph-=1;const nn=nz.n();y+=ta*(Math.sin(C.tph*TAU)*.55+Math.sin(C.tph*TAU*1.62)*.18+C.f1.run(nn)*1.5*C.tur);}
    if(C.bov.length){for(let j=C.bov.length-1;j>=0;j--){const b=C.bov[j];const s=b.t/sr;b.t++;const env=Math.min(1,s*90)*Math.exp(-s*(b.fl?5.5:7.5));if((b.t&31)===1)C.f4.set(2300+3600*Math.exp(-s*6),1.15);let am=1;if(b.fl){b.ph+=(24-20*s)/sr;am=.35+.65*Math.max(0,Math.sin(b.ph*TAU));}y+=C.f4.run(nz.n())*env*am*b.a*.95;if(s>.8)C.bov.splice(j,1);}}
    let box=0;
    if(gA>.001){C.g1+=gf/sr;C.g2+=gf2/sr;if(C.g1>1)C.g1-=1;if(C.g2>1)C.g2-=1;box+=gA*.030*(Math.sin(C.g1*TAU)+.5*Math.sin(C.g1*TAU*2+.7)+.45*Math.sin(C.g2*TAU));}
    if(C.clA>0){C.clT++;const s=C.clT/sr;const e1=Math.exp(-s*120),e2=Math.exp(-s*55);box+=C.clA*(Math.sin(s*TAU*1250*C.clK)*e1*.5+Math.sin(s*TAU*2740*C.clK)*e1*.32+Math.sin(s*TAU*190)*e2*.6+nz.n()*Math.exp(-s*420)*.5)*(c.mx*.8+.25);if(s>.12)C.clA=0;}
    // another tail pipe: the big can (1) booms, the straight pipe (2) is loud and tears at the edges
    let tail=C.tailSample;
    if(px>.01){tail*=1+px*.15;tail+=C.pb.run(tail)*boom;C.pl+=(tail-C.pl)*.20;tail+=(tail-C.pl)*rasp;}
    // soft saturation keeps the peaks together and adds the last bit of edge
    y*=2.35;y=y/(1+Math.abs(y)*.55);C.dc+=(y-C.dc)*.0009;y-=C.dc;const air=c.air*(1-.34*c.rear);
    C.y1+=(y-C.y1)*air;y=C.y1;
    tail*=2.35;tail/=1+Math.abs(tail)*.55;C.tailDC+=(tail-C.tailDC)*.0009;
    C.tailLP+=(tail-C.tailDC-C.tailLP)*air;
    const a=(pan+1)*.78539816;
    box=2.35*box*air/(1+1.29*Math.abs(box));
    L[i]=(y*Math.cos(a)+C.tailLP*tl+box*gl)*vol*1.2;
    R[i]=(y*Math.sin(a)+C.tailLP*tr+box*gr)*vol*1.2;
    // tyres and road
    let z=0;const A=C.SA;if(A>.004){let q=0;const u=i/n,w=nz.n(),jt=1+.03*nz.n(),fb=985*(1+.062*(Math.min(15,c.sv)-8)/8)*(1-.12*C.SF)*c.dop/sr*jt;for(let k=0;k<4;k++){const vf=1+.0714*C.wf[k],va=Math.min(2.5,.18+.82*Math.abs(C.wa[k]));C.vf[k]+=(vf-C.vf[k])*.008;C.va[k]+=(va-C.va[k])*.008;let p=C.sq[k]+fb*RT[k]*Math.max(.3,C.vf[k]);if(p>1)p-=1;C.sq[k]=p;q+=(p<.76?p/.38-1:1-(p-.76)/.12)*C.va[k]*WT[k];}
     q=Math.tanh(q*.39);C.sb[0].run(q);C.sb[1].run(q);C.sb[2].run(w);let y2=q*.055+C.sb[0].bp*.386+C.sb[1].bp*.159+C.sb[2].bp*.166*(.34+.66*Math.abs(q));C.sg+=(w-C.sg)*.054;y2+=C.sg*.078;C.sl+=(y2-C.sl)*.556;C.sh+=(C.sl-C.sh)*.0285;z=(C.sl-C.sh)*A*TG;}
    // the road itself: a low drone and the roar of the tread near 900 Hz
    if(roadA>1e-4){const w=nz.n();C.rm+=(rmT-C.rm)*.006;const y3=(C.rd.run(w)*4+C.r2.run(w)*.43*(1-.6*c.road))*roadA*C.rm*(1+2.2*c.road);C.ry+=(y3-C.ry)*.24;z+=C.ry;}
if(hk>.02){C.gut+=sp/(.62*sr);if(C.gut>1){C.gut-=1;C.gk=1;}C.gk=(C.gk||0)*.9982;z+=(C.gs.run(nz.n())*.20+Math.sin(C.gut*TAU*7)*C.gk*.32+nz.n()*C.gk*C.gk*.30)*hk;}
    const zv=z*vol*c.air**.5;
    mL[i]+=zv*Math.cos(tyreAngle)*1.3;mR[i]+=zv*Math.sin(tyreAngle)*1.3;}
   c.vol=v0+dv*n;c.pan=p0+dp*n;c.rpm=rT;c.lo=l0+dl*n;}
  // things going by: every post of a barrier, every tree trunk is a short breath of air on its own side
  {const g=this.by;if(g){const v=this.cars[this.ear||0].c.spd;for(let q=0;q<2;q++){const B=this.bp[q];B.a+=((g.n[q]||0)*cl((v-11)/34,0,1.25)-B.a)*s2;if(B.a<.003)continue;B.f.set(cl(620+v*30,300,5200),.75);B.g.set(210+v*4,.8);const f=v/Math.max(.8,g.p[q]||4)/sr,o=q?mR:mL,o2=q?mL:mR;for(let i=0;i<n;i++){B.ph+=f;if(B.ph>1){B.ph-=1;B.j=.6+.4*Math.abs(this.nz.n());}const d=B.ph<.5?B.ph*2:2-B.ph*2,e=(.16+.84*d*d*d*d)*B.j,x=this.nz.n();const y=(B.f.run(x)*.85+B.g.run(x)*.9*d)*e*B.a;o[i]+=y;o2[i]+=y*.22;}}}}
  // wind around the camera: low buffeting in slow gusts, only a little air on top as the speed climbs
  const ear=this.cars[this.ear||0],width=.37*ear.c.windPan,sp=ear.c.spd,cam=ear.t.wind??1,u=cl(sp/40,0,1.5);const wa=Math.pow(u,1.8)*.085*cam;if(wa>.0004){const q=Math.exp(-TAU*2.2*n/sr);this.gx=(this.gx||0)*q+this.nz.n()*Math.sqrt(1-q*q)*1.73;const gt=.72+.34*Math.abs(this.gx);this.w1.set(100+100*u,.8);this.w2.set(1150+320*u,.7);const hi=.10+.34*cl(u-.45,0,1);for(let i=0;i<n;i++){this.ga=(this.ga||0)+(gt-(this.ga||0))*.0008;const a=this.nz.n(),b=this.nz.n();const g=(this.w1.run(a)*1.5+this.w2.run(b)*hi)*this.ga*wa;mL[i]+=g*(1-width);mR[i]+=(1+width)*(this.w1.bp*1.1+this.w1.lp*.25+this.w2.bp*hi*.6+this.w2.lp*hi*.25)*this.ga*wa;}}
  this.sideWind.mix(mL,mR,n,sr,ear.c);
  return true;}
}
registerProcessor('touge-synth',Synth);
