// Road coordinates in metres, clock in race seconds, shared with replay.
// Showers move uphill while the preceding band leaves a wet surface.
const sat=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)
export function shower(s,time){
 return ease(sat(.79+.99*Math.cos(.005*s+.052*time)+.19*Math.sin(.013*s-.07*time)))
}
export function waterLevel(s,time){
 return .48+.34*shower(s,time)+.18*shower(s,time-14)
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
export function fitting(s,d,edge,spans){
 for(const [a,b] of spans){
  if(s>=a&&s<b)return (s-a)%26<.58?'joint':''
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
 return .48+.34*shower(s,t)+.18*shower(s,t-14.);
}
float puddle(float s,float d,float level){
 float basin=sin(.41*s+.84*d)+.61*sin(.173*s-1.74*d);
 return level*smoothstep(1.12-.42*level,1.45-.25*level,basin);
}`
