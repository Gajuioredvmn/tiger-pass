// What is different inside each car: its own dashboard, dials, wheel, seats and trim, fetched when you choose the car.
// The needles, figures, bars and lamps are real parts moved in the vertex shader; the printed faces are pictures that never change.
import {printTrim} from './trim-print.js'
import {LevelMeter} from './level-meter.js'
import {Navigator} from './navigation.js';
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';import {parsePack} from './pack.js';import {setLayers,texArray} from './world.js';import {AR} from './cars.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
export const kitFiles=id=>[`data/cab/${id}.png`,`data/cab/${id}.webp`,`data/cab/${id}_t.webp`];
export const TRIM='tex/trim.webp';
/** corners of the windscreen: driver's side foot and head, far side foot and head */
export const WIN={B0:[-.5678,-.225,-1.0954],B1:[-.4204,.235,-.4585],T0:[1.1073,-.225,-1.0954],T1:[.9658,.235,-.4585]};
const crop=(buf,type,rects)=>{const b=new Blob([buf],{type});return Promise.all(rects.map(r=>createImageBitmap(b,...r,{premultiplyAlpha:'none',colorSpaceConversion:'none'})));};
const rows=(a,n)=>Array.from({length:n},(_,i)=>[0,(a+i)*512,512,512]);
/** grain of vinyl, leather, carbon, suede... eight layers for everybody, two that belong to the car */
export async function trimArray(ren,buf){const im=await crop(buf,'image/webp',rows(0,8));const t=texArray(ren,im,512,false,8);im.forEach(b=>b.close());return t;}
/** files of one car -> everything the cabin needs */
export async function openKit(id,get){const pk=parsePack(get(`data/cab/${id}.png`));const face=await createImageBitmap(new Blob([get(`data/cab/${id}.webp`)],{type:'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'});const cloth=await crop(get(`data/cab/${id}_t.webp`),'image/webp',rows(0,2));
 const t=new T.Texture(face);t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;t.needsUpdate=true;t.onUpdate=()=>{face.close();t.onUpdate=null;};return{id,pk,h:pk.h,face:t,cloth};}
export const putCloth=(ren,arr,k)=>{if(k.cloth){setLayers(ren,arr,8,k.cloth);k.cloth.forEach(b=>b.close());k.cloth=null;}};
// ---- what the instruments show ----------------------------------------------------------------------------------------------------------------
const dig=(v,p)=>{v=Math.max(0,Math.floor(v+1e-6));const d=Math.floor(v/p)%10;return v<p&&p>1?10:d;},full=(v,p)=>Math.floor(Math.max(0,v)/p)%10;// 10 = blank, 11 = dash, 12 = N, 13 = R
const V={
 rpm:(c,S)=>c.rpm/S.mx,kmh:(c,S)=>S.kmh/S.vm,fuel:(c,S)=>.66-.00004*(c.s||0),wt:(c,S)=>S.wt,ot:(c,S)=>S.ot,op:(c,S)=>S.op,boost:(c,S)=>S.bst,vac:(c,S)=>S.vac,volt:()=>.62,afr:(c,S)=>S.afr,egt:(c,S)=>S.egt,split:(c,S)=>S.split,
 gear:c=>c.hs?12:c.gear<1?12:Math.min(9,c.gear),k100:(c,S)=>dig(S.kmh,100),k10:(c,S)=>dig(S.kmh,10),k1:(c,S)=>full(S.kmh,1),
 r10k:c=>dig(c.rpm,1e4),r1k:c=>dig(c.rpm,1e3),r100:c=>full(c.rpm,100),r10:c=>full(c.rpm,10),r1:()=>0,
 m1:(c,S)=>full(S.t/60,1),s10:(c,S)=>full(S.t%60,10),s1:(c,S)=>full(S.t%60,1),d1:(c,S)=>full(S.t*10,1),d2:(c,S)=>full(S.t*100,1),
 h10:(c,S)=>S.clk[0]?S.clk[0]:10,h1:(c,S)=>S.clk[1],n10:(c,S)=>S.clk[2],n1:(c,S)=>S.clk[3],
 ot10:(c,S)=>dig(50+S.ot*100,10),ot1:(c,S)=>full(50+S.ot*100,1),ot100:(c,S)=>dig(50+S.ot*100,100),wt10:(c,S)=>dig(40+S.wt*90,10),wt1:(c,S)=>full(40+S.wt*90,1),wt100:(c,S)=>dig(40+S.wt*90,100),
 b1:(c,S)=>full(Math.max(0,S.kg),1),b01:(c,S)=>full(Math.max(0,S.kg)*10,1),b001:(c,S)=>full(Math.max(0,S.kg)*100,1),
 o1000:(c,S)=>full(S.odo,1000),o100:(c,S)=>full(S.odo,100),o10:(c,S)=>full(S.odo,10),o1:(c,S)=>full(S.odo,1),
 red:(c,S)=>c.rpm>S.red*.95?(S.time*12%1<.5?1:.12):0,left:(c,S)=>S.haz,right:(c,S)=>S.haz,beam:(c,S)=>S.night,ill:(c,S)=>S.night,brk:c=>c.brk>.05?1:0,rec:(c,S)=>S.time*.6%1<.55?1:0,on:()=>1,off:()=>0,colon:(c,S)=>S.time%1<.5?1:.15,armed:(c,S)=>.35+.65*(S.time*1.1%1<.5),
 cam:c=>c.rpm>5900&&(c.thr||0)>.25?1:.0,hh:(c,S)=>((S.clk[0]*10+S.clk[1])%12+(S.clk[2]*10+S.clk[3])/60)/12,mm:(c,S)=>(S.clk[2]*10+S.clk[3]+(S.t%60)/60)/60,
 q10:c=>dig((c.s||0)/1e3,10),q1:c=>full((c.s||0)/1e3,1),q01:c=>full((c.s||0)/1e2,1),q001:c=>full((c.s||0)/10,1),thr:c=>c.thr||0,bar:c=>cl((c.rpm-1000)/((c.sp.eng.lim||8000)-1000),0,1),
 launch:(c,S)=>c.hs&&c.hs.tg?c.hs.tg/S.mx:-1,
};
for(let i=0;i<10;i++)V['sh'+i]=(c,S)=>c.rpm/S.red>.70+.030*i?1:0;// shift lamps
for(let i=0;i<8;i++)V['eq'+i]=(c,S)=>S.eq[i];
for(let i=0;i<24;i++)V['hi'+i]=(c,S)=>S.his[i];
/** state behind the instruments: temperatures creep, the boost gauge trembles, the music plays */
class State{constructor(){this.eq=new Float32Array(8);this.his=new Float32Array(24);this.wt=.52;this.ot=.45;this.op=.5;this.bst=.33;this.vac=.4;this.afr=.5;this.egt=.4;this.kmh=0;this.split=.3;this.kg=0;this.odo=386;this.time=0;this.hn=0;this.hist=0;this.clk=[0,0,0,0];this.haz=0;this.night=0;this.t=0;}
 step(c,time,h,night){const d=cl(time-this.time,0,.1);this.time=time;const e=c.sp.eng,k=(v,t)=>1-Math.exp(-d*v)*0-Math.exp(-d*v);this.red=e.red;this.mx=h.sty.mx||9000;this.vm=h.sty.vm||240;this.night=night>.5?1:0;const load=c.thr||0,rq=cl(c.rpm/e.red,0,1.1);
  this.kmh=Math.abs(c.spd||0)*3.6*AR.show;this.t=c.time||0;const ez=(a,b,v)=>a+(b-a)*(1-Math.exp(-d*v));this.wt=ez(this.wt,.50+.10*load*rq,.05);this.ot=ez(this.ot,.40+.34*load*rq,.03);this.op=ez(this.op,.16+.62*Math.min(1,rq*1.25),9);
  const b=c.boost||0,bar=e.turbo?b*(e.turbo*1.2):0,kg=b>.02?bar:-.62*(1-load)*(rq>.12?1:.8);this.kg=ez(this.kg,Math.max(0,bar),12);this.bst=ez(this.bst,(kg+1)/3,14);this.vac=ez(this.vac,load>.5?.92:.30+.4*load,10);this.afr=ez(this.afr,load>.6?.24:.52+.12*Math.sin(time*1.7),7);this.egt=ez(this.egt,.30+.52*load*rq,.7);
  const slip=c.w?cl(((c.w[2]?.om||0)+(c.w[3]?.om||0)-(c.w[0]?.om||0)-(c.w[1]?.om||0))*.02,0,.5):0;this.split=ez(this.split,.10+slip+.30*load,6);this.odo=386+(c.s||0)/1000;
  // spectrum of the car stereo
  const bt=time*2.28,ph=bt%1;for(let i=0;i<8;i++){const n=Math.sin(time*(5.1+i*1.7)+i*2.3)*.5+Math.sin(time*(9.7+i*2.9)+i)*.3,k=i<2?Math.exp(-ph*5)*.75:i<5?Math.exp(-((bt*2)%1)*4)*.42:Math.exp(-((bt*4)%1)*6)*.38;const t=cl(.22+k+.20*n,.05,1);this.eq[i]=t>this.eq[i]?ez(this.eq[i],t,30):ez(this.eq[i],t,6);}
  this.hn+=d;while(this.hn>.09){this.hn-=.09;this.hist=(this.hist+1)%24;this.his.copyWithin(0,1);this.his[23]=e.turbo?cl(b,0,1):load;if(this.hn>1)this.hn=0;}
  const m=this.day?0:0;const q=night>.5?[2,3]:[1,4];const mi=Math.floor((c.time||0)/60)+8+m;this.clk[0]=q[0];this.clk[1]=q[1];this.clk[2]=Math.floor(mi/10)%6;this.clk[3]=mi%10;}}
const LVS=VCOM+`in vec4 position;in vec4 aN;in vec2 aU;in vec4 aC;in vec4 aK;uniform float sc,us;uniform mat4 uCab;uniform float uV[64];uniform vec3 uPc[12],uPa[12];uniform float uW[64],uAux;out vec3 vN,vC,vP;out vec2 vU;flat out int vM;flat out float vV;
vec3 turn(vec3 p,vec3 a,float t){float c=cos(t),s=sin(t);return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);}
void main(){int kind=int(aK.x+.5),i=int(aK.y+.5);vec3 p=position.xyz*sc,n=aN.xyz;vV=uV[i];vU=aU*us;if(kind==0||kind==6){int j=int(aK.z+.5);vec3 o=kind==6?uPa[j]*0.+vec3(.0012,-.0022,0.):vec3(0.);p=uPc[j]+turn(p-uPc[j],uPa[j],vV)+o;n=turn(n,uPa[j],vV);}if(kind==1)vU.x+=uW[i]*vV;vM=kind;vP=p;vN=mat3(uCab)*n;vC=pow(aC.rgb,vec3(2.2));place((uCab*vec4(p,1.)).xyz);if(aK.w>.5&&uAux<.5)gl_Position=vec4(2.,2.,2.,1.);}`;
const LFS=FCOM+`uniform sampler2D uRoute;
uniform sampler2D uInsert;
uniform float uBand[12];
uniform sampler2D uScreen;uniform sampler2D uFace;uniform vec3 uGlow;uniform float uAmb;in vec3 vN,vC,vP;in vec2 vU;flat in int vM;flat in float vV;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(!gl_FrontFacing)N=-N;vec3 am=shI(N)*uAmb*.42+vec3(.05,.06,.075)*(1.-uNight);vec3 c=vec3(0.);float a=1.;
 if(vM==0){c=vC*(am*1.6+.10+1.15*uNight*(.35+uGlow));}
 else if(vM==5){vec3 H=normalize(V+normalize(vec3(.2,1.,.3)));c=vC*am*1.5+pow(max(dot(N,H),0.),26.)*.10*mix(1.,.25,uNight);}
 else if(vM==6){c=vec3(0.);a=.42*(1.-smoothstep(.2,1.,abs(vU.y)))*(1.-smoothstep(.93,1.,abs(vU.x)));}
 else if(vM==1){c=texture(uFace,vU).rgb*mix(1.05,.80,uNight);}
 else if(vM==2){c=vV>=vU.x?vC*mix(1.35,1.,uNight):vC*.055+.004;}
 else if(vM==3){c=vC*(.06*(am+.3)+vV*2.1)+pow(max(dot(N,normalize(V+vec3(.2,1.,.3))),0.),30.)*.12;}
 else if(vM==4){float q=smoothstep(.052,.040,abs(vU.x-vV)/max(vV,.05));if(vV<0.)q=0.;c=vC*q*1.7;a=q;}
 else if(vM==7){float f=texture(uFace,vU).a;c=vC*f*(.035+1.9*vV);a=f;}
 else if(vM==8){
   float glare=pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
   c=texture(uScreen,vU).rgb*mix(.89,.56,uNight);
   c+=vec3(.032,.054,.073)*(glare+.08)*(1.-.7*uNight);
 }
 else if(vM==9){
   vec3 lcd=texture(uRoute,vU).rgb;
   float grazing=1.-clamp(abs(dot(N,V)),0.,1.);
   c=lcd*mix(1.04,.46,uNight)+vec3(.07,.11,.16)*grazing*grazing*(1.-.72*uNight);
 }
 else if(vM==10){
   c=texture(uInsert,vU).rgb*(am*1.65+.03+.06*uNight);
 }else if(vM==11){
   vec2 bar=clamp(vU,.0001,.9999)*vec2(12.,6.);
   vec2 q=abs(fract(bar)-.5);
   float level=uBand[int(bar.x)];
   float led=step(floor(bar.y)+.3,level*6.);
   float pixel=1.-smoothstep(.31,.51,max(q.x,q.y));
   vec3 tint=mix(vec3(.15,.94,.65),vec3(1.,.36,.07),step(4.,bar.y));
   c=vec3(.004,.008,.011)+pixel*tint*mix(.04,1.15-.44*uNight,led);
 }
 oC=vec4(min(c,vec3(20.))*a,a);}`;
// Blackbear's multifunction display. A backlit automotive LCD with a
// signed boost gauge, temperatures, and live fore/aft torque indication.
// Keep its refresh independent of wheel animation and the tachometer.
class GrandTour {
 constructor(){
  this.display=document.createElement('canvas')
  this.display.width=576
  this.display.height=315
  this.ink=this.display.getContext('2d',{alpha:false})
  this.tex=new T.CanvasTexture(this.display)
  this.tex.colorSpace=T.SRGBColorSpace
  this.tex.anisotropy=3
  this.clock=-Infinity
  this.signature=''
  const backdrop=document.createElement('canvas')
  backdrop.width=576;backdrop.height=315
  this.dial=backdrop
  const d=this.ink=backdrop.getContext('2d',{alpha:false})
  const grad=d.createLinearGradient(0,0,39,315)
  grad.addColorStop(0,'#1d3545');grad.addColorStop(.62,'#0b1820');grad.addColorStop(1,'#122331')
  d.fillStyle=grad;d.fillRect(0,0,576,315)
  this.rect(8,8,560,36,'#254d65')
  this.rect(8,8,6,36,'#d6923d')
  this.type('GT-4',24,26,24,'#e7ebeb')
  this.type('MULTI   METER',104,26,19,'#95d6f0')
  this.type('AWD',547,26,21,'#dce8ec','right')
  this.rect(10,47,558,2,'#567487')
  this.rect(272,58,2,235,'#425b69')
  this.rect(291,137,263,2,'#375466')
  this.rect(291,217,263,2,'#375466')
  const x=135,y=186
  d.fillStyle='#081118'
  d.beginPath();d.arc(x,y,112,0,2*Math.PI);d.fill()
  for(let j=0;j<=60;j++){
   const a=this.angle(j/60),co=Math.cos(a),si=Math.sin(a)
   const r=j%10===0?88:j%2?100:94
   const c=j>=48?'#f99461':j<20?'#87bad4':'#e2efea'
   this.line(x+108*co,y+108*si,x+r*co,y+r*si,j%10?3:6,c)
   if(j%10===0){
    const v=j/20-1
    this.type(v.toFixed(v%1?1:0),x+70*co,y+70*si,17,c,'center')
   }
  }
  this.type('BOOST',x,y+56,18,'#83d7ee','center')
  this.type('bar',x,y+83,16,'#b1cad6','center')
  this.type('OIL TEMP',291,82,22,'#8acde3')
  this.type('WATER',291,161,22,'#8acde3')
  this.type('F TORQUE',291,241,22,'#8acde3')
  this.ink=this.display.getContext('2d')
 }
 rect(x,y,w,h,color){const d=this.ink;d.fillStyle=color;d.fillRect(x,y,w,h)}
 line(x,y,r,s,w,c){
  const d=this.ink;d.strokeStyle=c;d.lineWidth=w
  d.beginPath();d.moveTo(x,y);d.lineTo(r,s);d.stroke()
 }
 type(t,x,y,size,color,align='left'){
  const d=this.ink
  d.font='bold '+size+'px "Arial",sans-serif'
  d.textAlign=align;d.textBaseline='middle';d.fillStyle=color
  d.fillText(t,x,y+1)
 }
 angle(v){return Math.PI*(.76+1.48*v)}
 step(S){
  const now=S.time
  if(this.clock<=now&&now-this.clock<1/16)return
  this.clock=now
  const boost=cl(S.bst,0,1)
  const oil=Math.floor(50+S.ot*100),water=Math.floor(40+S.wt*90),split=Math.floor(50*cl(S.split,0,1))
  const last=[Math.round(boost*265),oil,water,split].join('-')
  if(last===this.signature)return
  this.signature=last
  const d=this.ink
  d.drawImage(this.dial,0,0)
  const a=this.angle(boost),co=Math.cos(a),si=Math.sin(a)
  d.strokeStyle='#4eb1dc';d.lineWidth=4
  d.beginPath();d.arc(135,186,113,.76*Math.PI,a);d.stroke()
  d.beginPath()
  d.moveTo(135+85*co,186+85*si)
  d.lineTo(135+112*co+10*si,186+112*si-10*co)
  d.lineTo(135+112*co-10*si,186+112*si+10*co)
  d.fillStyle='#ff714b';d.fill()
  d.strokeStyle='#ff603f';d.lineWidth=1.5;d.stroke()
  let bar=boost*3-1
  this.type(Math.abs(bar)<.05?'0.0':bar.toFixed(1),135,186,40,'#fff5d9','center')
  for(let k=0;k<3;k++){
   const val=[oil,water,split][k],y=82+80*k,step=cl(val/[151,122,50][k],0,1)
   this.type(String(val),510,y+2,43,'#e5f5ed','right')
   this.type(k===2?'%':'°C',524,y+4,21,'#b6dfed')
   for(let j=0;j<26;j++){
    const lit=j<Math.round(26*step),red=j>21&&k<2
    this.rect(292+10*j,y+29,8,13,lit?(red?'#f78f5c':'#69bbdf'):red?'#583e34':'#234053')
   }
  }
  d.fillStyle='rgba(8,15,24,.13)'
  for(let y=2;y<315;y+=3)d.fillRect(0,y,576,1)
  this.tex.needsUpdate=true
 }
}


export class Live{
 constructor(sh,cab){const v=x=>({value:x});this.S=new State();this.meter=new LevelMeter();this.val=new Float32Array(64);this.U={...sh,uCab:cab.U.uCab,sc:v(1),us:v(1),uFace:v(null),uScreen:v(null),uRoute:v(null),uInsert:v(null),uBand:v(this.meter.band),uGlow:cab.U.uGlow,uAmb:v(1),uAux:cab.U.uAux,uV:v(this.val),uW:v(new Float32Array(64)),uPc:v(Array.from({length:12},()=>new T.Vector3())),uPa:v(Array.from({length:12},()=>new T.Vector3(0,0,1)))};
  this.m=new T.Mesh(new T.BufferGeometry(),new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:LVS,fragmentShader:LFS,uniforms:this.U,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}));this.m.frustumCulled=false;this.m.matrixAutoUpdate=false;this.m.matrixWorldAutoUpdate=false;this.m.renderOrder=12;cab.g.add(this.m);this.m.visible=false;this.L=[];}
 dress(kit){const h=this.h=kit.h,p=h.parts.live,g=new T.BufferGeometry(),pk=kit.pk;this.m.geometry.dispose();this.m.geometry=g;this.m.visible=!!p;this.L=h.live||[];if(!p)return;g.setAttribute('position',new T.BufferAttribute(pk.get(p.p),4));g.setAttribute('aN',new T.BufferAttribute(pk.get(p.n),4,true));g.setAttribute('aU',new T.BufferAttribute(pk.get(p.u),2));g.setAttribute('aC',new T.BufferAttribute(pk.get(p.c),4,true));g.setAttribute('aK',new T.BufferAttribute(pk.get(p.k),4));g.setIndex(new T.BufferAttribute(pk.get(p.i),1));this.U.sc.value=p.sc;this.U.us.value=p.us;this.U.uFace.value=kit.face;
  const drawable=typeof document!=='undefined'&&!!document.createElement;
  this.hasDisplay=h.id==='okami'&&drawable;
  if(this.insert)this.insert.dispose()
  this.insert=null
  if(drawable&&h.print){
    const sheet=document.createElement('canvas')
    printTrim(sheet,h.id)
    this.insert=new T.CanvasTexture(sheet)
    this.insert.colorSpace=T.SRGBColorSpace
    this.insert.anisotropy=2
  }
  this.U.uInsert.value=this.insert||kit.face
  if(this.route)this.U.uRoute.value.dispose()
  this.route=null
  this.U.uRoute.value=kit.face
  if(drawable&&h.nav){
    this.route=new Navigator(document.createElement('canvas'))
    this.route.mount(h.id,h.nav==='phone')
    const tex=new T.CanvasTexture(this.route.canvas)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=2
    this.U.uRoute.value=tex
  }
  if(this.hasDisplay){
    this.dials??=new GrandTour();
    this.dials.step(this.S);
    this.U.uScreen.value=this.dials.tex;
  }else this.U.uScreen.value=kit.face;
  let j=0;this.L.forEach((q,i)=>{this.U.uW.value[i]=q.w||0;q.f=V[q.v]||V.off;if(!V[q.v])console.warn('dial without a source',q.v);if(q.c){this.U.uPc.value[j].fromArray(q.c);this.U.uPa.value[j].fromArray(q.a);j++;}});}
 step(c,time,night){if(!this.m.visible)return;this.S.step(c,time,this.h,night);if(this.hasDisplay)this.dials.step(this.S)
  if(this.route?.update(c,time))this.U.uRoute.value.needsUpdate=true
  const S=this.S;this.L.forEach((q,i)=>{const v=q.f(c,S);this.val[i]=q.r?q.r[0]+(q.r[1]-q.r[0])*cl(v,-.02,1.04):v;});}
}
