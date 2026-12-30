// Road coordinates in metres, clock in race seconds, shared with replay.
// Showers move uphill while the preceding band leaves a wet surface.
const sat=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)
export function shower(s,time){
 return ease(sat(.79+.99*Math.cos(.005*s+.052*time)+.19*Math.sin(.013*s-.07*time)))
}
export function waterLevel(s,time){
 // Finite rain history keeps seeking in a replay deterministic.
 const rain=shower(s,time)
 const history=.45*shower(s,time-5)+.35*shower(s,time-12)+.20*shower(s,time-23)
 return rain+(1-rain)*(.06+.88*history)
}
export function crosswind(s,time){
 return 1.85*Math.sin(.009*s+.79*time)+.75*Math.sin(.027*s-.33*time)
}
export function puddle(s,d,level){
 const basin=Math.sin(.41*s+.84*d)+.61*Math.sin(.173*s-1.74*d)
 return level*ease(sat((basin-1.12+.42*level)/(.33+.17*level)))
}
export function hydroplane(depth,speed,load){
 if(load<150)return 0
 return ease(sat((speed-21)/19))*ease(sat((depth-.30)/.62))*Math.min(1,load/1200)
}
// Side metadata marks the actual bridge spans, including track variants.
export function bridgeSpans(t){
 const spans=[]
 let start=-1
 for(let i=0;i<=t.n;i++){
  const bridge=i<t.n&&(t.types[t.tl[i]]==='bridge'||t.types[t.tr[i]]==='bridge')
  if(bridge&&start<0)start=i
  if(!bridge&&start>=0){spans.push([start,i]);start=-1}
 }
 return spans
}
// A long viaduct is continuous across several piers. Only movement
// joints cross the whole lane. The road material uses this same pitch.
export const JOINT_WIDTH=.44
export const jointPitch=(a,b)=>b-a>=182?104:26
export function fitting(s,d,edge,spans,contact){
 for(const [a,b] of spans){
  if(s<a||s>=b)continue
  const phase=(s-a)%jointPitch(a,b)
  if(phase>=JOINT_WIDTH)return ''
  if(contact){
   contact.seam=Math.round(s-phase)
   // Flush rubber nosing rather than an abrupt raised metal strip.
   const f=phase/JOINT_WIDTH
   contact.dip=.0025*16*f*f*(1-f)*(1-f)
  }
  return 'joint'
 }
 if(Math.abs(edge+.28)<.24&&Math.abs(s%47-19)<.42)return 'grate'
 const lateral=Math.floor(s/113)%2?1.14:-1.14
 if((s%113-52)**2+(d-lateral)**2<.34**2)return 'cover'
 return ''
}
// The same smooth bands and basin profile evaluated in the road shader.
export const roadWater=`
float shower(float s,float t){
 return smoothstep(0.,1.,.79+.99*cos(.005*s+.052*t)+.19*sin(.013*s-.07*t));
}
float waterLevel(float s,float t){
 float rain=shower(s,t);
 float history=.45*shower(s,t-5.)+.35*shower(s,t-12.)+.20*shower(s,t-23.);
 return rain+(1.-rain)*(.06+.88*history);
}
float puddle(float s,float d,float level){
 float basin=sin(.41*s+.84*d)+.61*sin(.173*s-1.74*d);
 return level*smoothstep(1.12-.42*level,1.45-.25*level,basin);
}`

// A tyre striking a basin launches one packet. Keep it in track space
// during flight so changing lanes before it arrives can dodge the sheet.
export class Splash {
 reset(){
  this.packet=this.hit=null
  this.cool=0
  this.last=null
 }
 constructor(){this.reset()}
 step(dt,clock,driver,lead,wet,tunnel){
  if(!wet||!lead||!driver||!lead.w||!Number.isFinite(clock)){this.reset();return}
  if(this.last!=null&&(clock<this.last||clock-this.last>.35||Math.abs(lead.s-this.s)>18||Math.abs(driver.s-this.ds)>18))this.reset()
  this.last=clock;this.s=lead.s;this.ds=driver.s
  if(this.hit&&(this.hit.age+=dt)>.84)this.hit=null
  this.cool-=dt
  const p=this.packet
  if(p&&(p.delay-=dt)<=0){
   this.packet=null;this.cool=1.35
   const offset=(p.d-driver.d)/p.width
   const power=p.power*ease(sat(1-offset*offset))
   if(power>.12)this.hit={power,pan:offset,age:0,sheet:true}
  }
  const gap=lead.s-driver.s
  if(this.cool>0||gap<3||gap>24||lead.spd<14||driver.spd<6||
    (tunnel&&lead.s>=tunnel[0]&&lead.s<=tunnel[1]))return
  let peak=0,side=0
  for(let i=0;i<4;i++){
   const w=lead.w[i]
   if(w.Fz<150)continue
   const s=w.s||lead.s+(i<2?1.25:-1.25),d=w.d??lead.d+(i%2?.76:-.76)
   const depth=w.pool??puddle(s,d,waterLevel(s,clock))
   if(depth>peak){peak=depth;side=d-lead.d}
  }
  const power=ease(sat((peak-.48)/.4))*ease(sat((lead.spd-14)/16))*ease(sat((24-gap)/15))
  if(power<.25)return
  // Allow the pulse to build over the leading edge of the puddle.
  if(this.packet){
   this.packet.power=Math.max(this.packet.power,power)
   return
  }
  this.packet={power,d:lead.d+.28*side+crosswind(lead.s,clock)*(gap-2)/(driver.spd+10)*.48,width:2.18+.042*gap,delay:(gap-2)/(driver.spd+10)+.04}
 }
}

// Solid double-yellow intervals from row 1, green channel of each fx.png.
// Each texel covers two metres. Elsewhere use the four-metre white dash.
const yellow={
 'data/by/':[0,60,184,1330,1486,2586,2708,4030,4198,4630,4740,5296],
 'data/':[0,60,238,1436,1588,3984,4168,4500],
 'data/hh/':[0,80,166,1098,1214,1302,1440,1624,1696,1780,1884,2078,2162,2252,2360,2864,2956,3122,3190,3382,3466,3630,3774,4008,4080,4280,4480,4492,4576,4582],
 'data/mn/':[0,80,162,620,692,1666,1758,1840,1920,3050,3136,3392,3526,3898,3974,4186,4406,4418,4502,4508],
 'data/sh/':[0,80,174,424,490,902,1008,1446,1518,1864,1948,2598,2678,2942,3026,3580,3654,4194,4338,4456,4680,4692,4776,4784],
 'data/al/':[0,80,162,822,902,1126,1206,1598,1664,1974,2050,2486,2586,2770,2862,3066,3150,3762,3868,3988,4064,4174,4376,4388,4472,4478],
 'data/bh/':[0,80,192,416,492,568,672,748,828,906,1020,1294,1360,1372,1576,1670,1742,2146,2246,2688,2762,3012,3092,3370,3466,3740,3840,4096,4306,4318,4402,4408],
}
export function slippery(s,d,edge,part,dir='data/'){
 if(part)return part==='joint'?.11:.23
 if(Math.abs(edge+.27)<.095)return .14
 if(Math.abs(d)>.18)return 0
 const cuts=yellow[dir]||[]
 for(let i=0;i<cuts.length;i+=2){
  if(s>=cuts[i]&&s<cuts[i+1])return Math.abs(Math.abs(d)-.105)<.09?.14:0
 }
 return Math.abs(d)<.09&&Math.abs(s%10-5)<2?.14:0
}
