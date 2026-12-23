// Real-time car audio. Three stereo outputs: 0 = player's car, 1 = rival, 2 = tyres / road / wind.
const TAU=Math.PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v;
class Noise{constructor(s){this.s=s|0||1;}n(){let x=this.s;x^=x<<13;x^=x>>>17;x^=x<<5;this.s=x;return x*4.656612873e-10;}}
class SVF{constructor(){this.a=0;this.b=0;}set(f,q){this.g=Math.tan(Math.PI*Math.min(.45,f/sampleRate));this.k=1/q;this.h=1/(1+this.g*(this.g+this.k));}run(x){const v3=x-this.b,v1=this.h*(this.a+this.g*v3),v2=this.b+this.g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;this.bp=v1;this.lp=v2;return v1;}}
class Car{
 constructor(seed){this.nz=new Noise(seed);this.ph=0;this.bank=null;this.t={rpm:900,lo:0,vol:0,pan:0,mx:.3,boost:0,thr:0,spd:0,wr:0,skf:0,skr:0,sv:0,dop:1,air:1,whine:.2,hook:0,road:0,cut:0,brt:1,lim:0};this.c={...this.t};this.pops=[];this.bov=[];this.tur=0;this.tph=0;this.g1=0;this.g2=0;this.g3=0;this.f1=new SVF();this.f2=new SVF();this.f3=new SVF();this.f4=new SVF();this.sq=[0,.33,.71,.13];this.sf=[1,1,1,1];this.sa=[0,0,0,0];this.sb=[new SVF(),new SVF(),new SVF(),new SVF()];this.sn=[new SVF(),new SVF()];this.am=1;this.amt=1;this.cl=0;this.clT=0;this.rd=new SVF();this.gut=0;this.gs=new SVF();this.dc=0;this.dx=0;this.warb=0;this.y1=0;}
 rd8(L,cy){const n=L.n,x=(cy-Math.floor(cy/L.c)*L.c)/L.c*n;const i=x|0,f=x-i,d=L.d;const a=d[i===0?n-1:i-1],b=d[i],c=d[i+1>=n?i+1-n:i+1],e=d[i+2>=n?i+2-n:i+2];const c1=.5*(c-a),c2=a-2.5*b+2*c-.5*e,c3=.5*(e-a)+1.5*(b-c);return((c3*f+c2)*f+c1)*f+b;}
 engine(){const c=this.c,B=this.bank;if(!B)return 0;const r=cl(c.rpm,B[0].r,B[B.length-1].r*1.06);let i=0;while(i<B.length-2&&r>B[i+1].r)i++;const a=B[i],b=B[i+1];let w=cl((r-a.r)/(b.r-a.r),0,1);w=w*w*(3-2*w);this.ph+=c.rpm/120/sampleRate*c.dop;if(this.ph>5040)this.ph-=5040;const p=this.ph;const lo=cl(c.lo,0,1),of=1-lo;let e=0,k=0;const u=1-w;const me=1-.72*c.mx,mi=.28+.95*c.mx;
  if(lo>.01){e+=lo*(u*this.rd8(a.e1,p)+w*this.rd8(b.e1,p));k+=lo*(u*this.rd8(a.i1,p)+w*this.rd8(b.i1,p));}if(of>.01){e+=of*(u*this.rd8(a.e0,p)+w*this.rd8(b.e0,p));k+=of*(u*this.rd8(a.i0,p)+w*this.rd8(b.i0,p));}
  return e*me*1.15+k*mi;}
}
class Synth extends AudioWorkletProcessor{
 constructor(){super();this.cars=[new Car(12345),new Car(98765)];this.nz=new Noise(424242);this.w1=new SVF();this.w2=new SVF();this.w3=new SVF();this.k=0;this.on=1;this.by=null;this.bp=[0,1].map(()=>({a:0,ph:0,j:1,f:new SVF(),g:new SVF()}));this.port.onmessage=e=>this.msg(e.data);}
 msg(m){if(m.t==='bank'){const c=this.cars[m.i];c.bank=m.b;c.turbo=m.turbo;c.cyl=m.cyl;c.red=m.red;}else if(m.t==='p'){for(let i=0;i<2;i++)if(m.c[i])Object.assign(this.cars[i].t,m.c[i]);if(m.k)this.k=Math.min(4800,m.k*sampleRate);this.by=m.by||null;}else if(m.t==='pop'){const c=this.cars[m.i];for(let j=0;j<m.n;j++)c.pops.push({d:Math.floor((m.w||0)*sampleRate+j*sampleRate*(.035+.05*Math.random())),a:m.a*(.6+.5*Math.random()),e:0,k:.9985-.0008*Math.random(),f:0});}else if(m.t==='bov')this.cars[m.i].bov.push({t:0,a:m.a,fl:m.fl||0,ph:0});else if(m.t==='clack'){const c=this.cars[m.i];c.clT=0;c.clA=m.a;c.clK=m.k||1;}else if(m.t==='mute')this.on=m.v;}
 process(_,out){const n=out[0][0].length,sr=sampleRate;const oL=[out[0][0],out[1][0]],oR=[out[0][1]||out[0][0],out[1][1]||out[1][0]];const mL=out[2][0],mR=out[2][1]||out[2][0];const s1=1-Math.exp(-n/sr/.012),s2=1-Math.exp(-n/sr/.030);
  for(let q=0;q<2;q++){const C=this.cars[q],c=C.c,t=C.t,L=oL[q],R=oR[q],nz=C.nz;const r0=c.rpm;
   // glide toward the latest state; rpm interpolates linearly across the block
   const rT=c.rpm+(t.rpm-c.rpm)*s1;const dr=(rT-r0)/n;const l0=c.lo,dl=(c.lo+(t.lo-c.lo)*(t.lo<c.lo?s1*1.4:s1)-l0)/n;const v0=c.vol,dv=(t.vol-v0)*s2/n,p0=c.pan,dp=(t.pan-p0)*s2/n;for(const k of['mx','boost','thr','spd','wr','skf','skr','sv','dop','air','whine','hook','road','brt'])c[k]+=(t[k]-c[k])*s2;
   if(!C.bank||(v0<.0005&&t.vol<.0005)){L.fill(0);R.fill(0);c.vol=t.vol;c.rpm=t.rpm;continue;}
   const sp=c.spd;C.tur+=(Math.sqrt(Math.max(0,c.boost))-C.tur)*(1-Math.exp(-n/sr/.10));const tf=(2300+8200*C.tur)*c.dop,ta=C.turbo?(.004+.040*C.tur*(.25+.75*c.thr))*(.35+c.mx*.9):0;const gA=c.whine*(.25+.75*Math.abs(c.lo-.35))*cl(sp/14,0,1);const gf=c.wr/TAU*41*c.dop,gf2=c.rpm/60*23*c.dop;
   C.f1.set(cl(tf*.9,300,9000),2.5);C.f2.set(420,1.1);C.f3.set(150+c.rpm*.012,1.4);
   // tyres: a few stick-slip voices plus scrub noise
   const sk=[c.skf*.8,c.skf*.7,c.skr,c.skr*.9];const bf=470+26*Math.min(15,c.sv);for(let k=0;k<4;k++){C.sa[k]+=(sk[k]-C.sa[k])*s2;C.sb[k].set(cl(bf*(1.55+.32*k),200,5000),1.7);}C.sn[0].set(1500+60*c.sv,.8);C.sn[1].set(3600,.7);if((C.warb-=n)<0){C.warb=sr*(.05+.09*Math.abs(nz.n()));C.amt=.55+.45*Math.abs(nz.n());for(let k=0;k<4;k++)C.sf[k]=1+.055*nz.n();}
   C.rd.set(230+sp*7,.6);C.gs.set(900,1.2);const roadA=cl(sp/50,0,1.2)*.085,hk=c.hook;
   for(let i=0;i<n;i++){c.rpm=r0+dr*i;c.lo=l0+dl*i;const vol=v0+dv*i,pan=p0+dp*i;let y=C.engine();
    // overrun crackle and backfire
    if(C.pops.length){for(let j=C.pops.length-1;j>=0;j--){const P=C.pops[j];if(P.d>0){P.d--;continue;}if(P.e===0){P.e=1;P.s=0;}P.s++;P.e*=P.k;const z=nz.n()*P.e*P.a;const thump=Math.sin(P.s*TAU*(95+260*P.e)/sr)*P.e*P.e*P.a*.8;y+=(z*(.25+.75*P.e)+thump)*.85;if(P.e<.002)C.pops.splice(j,1);}}
    if(ta>.0005){C.tph+=tf/sr;if(C.tph>1)C.tph-=1;const nn=nz.n();y+=ta*(Math.sin(C.tph*TAU)*.55+Math.sin(C.tph*TAU*1.62)*.18+C.f1.run(nn)*1.5*C.tur);}
    if(C.bov.length){for(let j=C.bov.length-1;j>=0;j--){const b=C.bov[j];const s=b.t/sr;b.t++;const env=Math.min(1,s*90)*Math.exp(-s*(b.fl?5.5:7.5));if((b.t&31)===1)C.f4.set(2300+3600*Math.exp(-s*6),1.15);let am=1;if(b.fl){b.ph+=(24-20*s)/sr;am=.35+.65*Math.max(0,Math.sin(b.ph*TAU));}y+=C.f4.run(nz.n())*env*am*b.a*.95;if(s>.8)C.bov.splice(j,1);}}
    if(gA>.001){C.g1+=gf/sr;C.g2+=gf2/sr;if(C.g1>1)C.g1-=1;if(C.g2>1)C.g2-=1;y+=gA*.030*(Math.sin(C.g1*TAU)+.5*Math.sin(C.g1*TAU*2+.7)+.45*Math.sin(C.g2*TAU));}
    if(C.clA>0){C.clT++;const s=C.clT/sr;const e1=Math.exp(-s*120),e2=Math.exp(-s*55);y+=C.clA*(Math.sin(s*TAU*1250*C.clK)*e1*.5+Math.sin(s*TAU*2740*C.clK)*e1*.32+Math.sin(s*TAU*190)*e2*.6+nz.n()*Math.exp(-s*420)*.5)*(c.mx*.8+.25);if(s>.12)C.clA=0;}
    // soft saturation keeps the peaks together and adds the last bit of edge
    y*=2.35;y=y/(1+Math.abs(y)*.55);C.dc+=(y-C.dc)*.0009;y-=C.dc;C.y1+=(y-C.y1)*c.air;y=C.y1;const a=(pan*.5+.5)*1.5707963;L[i]=y*vol*Math.cos(a)*1.25;R[i]=y*vol*Math.sin(a)*1.25;
    // tyres and road
    C.am+=(C.amt-C.am)*.0012;let z=0;const jt=nz.n();for(let k=0;k<4;k++){const A=C.sa[k];if(A<.004)continue;C.sq[k]+=bf*C.sf[k]*(1+.12*k)*(1+jt*.10)/sr*c.dop;if(C.sq[k]>1)C.sq[k]-=1;const s=Math.sin(C.sq[k]*TAU);const x=Math.tanh(3.2*s+1.3*Math.sin(C.sq[k]*TAU*2+.6)+jt*.5);C.sb[k].run(x);z+=C.sb[k].bp*A*(k<2?.16:.20);}
    const skA=C.sa[0]+C.sa[2];if(skA>.004){const w=nz.n();z=z*C.am+(C.sn[0].run(w)*.20+C.sn[1].run(w)*.10)*skA;}
    z+=C.rd.run(nz.n())*roadA*(1+2.2*c.road);if(hk>.02){C.gut+=sp/(.62*sr);if(C.gut>1){C.gut-=1;C.gk=1;}C.gk=(C.gk||0)*.9982;z+=(C.gs.run(nz.n())*.20+Math.sin(C.gut*TAU*7)*C.gk*.32+nz.n()*C.gk*C.gk*.30)*hk;}
    const zv=z*vol*c.air**.5;mL[i]+=zv*Math.cos(a)*1.3;mR[i]+=zv*Math.sin(a)*1.3;}
   c.vol=v0+dv*n;c.pan=p0+dp*n;c.rpm=rT;c.lo=l0+dl*n;}
  // things going by: every post of a barrier, every tree trunk is a short breath of air on its own side
  {const g=this.by;if(g){const v=this.cars[0].c.spd;for(let q=0;q<2;q++){const B=this.bp[q];B.a+=((g.n[q]||0)*cl((v-11)/34,0,1.25)-B.a)*s2;if(B.a<.003)continue;B.f.set(cl(620+v*30,300,5200),.75);B.g.set(210+v*4,.8);const f=v/Math.max(.8,g.p[q]||4)/sr,o=q?mR:mL,o2=q?mL:mR;for(let i=0;i<n;i++){B.ph+=f;if(B.ph>1){B.ph-=1;B.j=.6+.4*Math.abs(this.nz.n());}const d=B.ph<.5?B.ph*2:2-B.ph*2,e=(.16+.84*d*d*d*d)*B.j,x=this.nz.n();const y=(B.f.run(x)*.85+B.g.run(x)*.9*d)*e*B.a;o[i]+=y;o2[i]+=y*.22;}}}}
  // wind around the camera
  const sp=this.cars[0].c.spd,cam=this.cars[0].t.wind??1;const wa=cl(sp/50,0,1.25)**1.8*.30*cam;if(wa>.0004){this.w1.set(330+sp*9,.55);this.w2.set(1300+sp*14,.7);for(let i=0;i<n;i++){const a=this.nz.n(),b=this.nz.n();const g=this.w1.run(a)*1.1+this.w2.run(b)*.35;const h=this.w3.b;mL[i]+=(g+a*.02)*wa;mR[i]+=(g*.7+this.w2.bp*.35)*wa;}}
  return true;}
}
registerProcessor('touge-synth',Synth);
