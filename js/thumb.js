// 方向盤上的拇指：從虎口開始是三節真的關節，沿著方向盤往上貼著皮，指腹剛好碰到，指甲朝著自己。形狀從頭到尾是張開手時的那根拇指，不再被壓平
// The thumb on the wheel. It is a chain of three bones with the shape it has in the open hand: turned up along the rim at its root and at its knuckle, bent a little at the last joint. How far each of them turns is worked out here, once per hand and frame, so that the pad lies on the front of the leather whichever way the hand is rolled. Nothing is pushed flat against a plane any more.
// Everything is in metres, in the frame of the open hand (cabin.js, aP3): x to the back of the hand, y to the side of the thumb, z to the wrist.
const C=[.0114,.0513,-.0118],D=[-.4870,.2990,-.8200],U=[.8737,.1679,-.4576],N=[0,.9393,.3431]
/** the joints: last, knuckle, root */
const on=(s,x=0,y=0,z=0)=>[C[0]+D[0]*s+x,C[1]+D[1]*s+y,C[2]+D[2]*s+z],IP=on(-.008),MCP=on(-.034,.0025,-.0015),CMC=[.040,.034,.040]
/** SHIFT: from the open hand to the hand closed round the rim (the palm of the two stored shapes, and GRIP_OFFSET of cabin.js) */
/** what brings it upright: at the knuckle, at the root */
const UP=[.58,.38],REST=[.42,.10,.05],SHIFT=[-.0160,.0032,.0141],BIG=1.095
/** the same five turns for a hand that has let go, for the hand on the knob (fitted to the stored shape) and for one that lies open on the lap. A thumb goes from one to the other in its joints: halfway between two stored shapes the skin would cave in */
const FREE=[-.12,-.26,.28,.06,.12],KNOB=[-.473,.005,.057,-.017,.181],KNOB_SHIFT=[-.0016,-.0036,-.0010],LAP=[-.06,-.14,.14,.05,.10]
const g=a=>'vec3('+a.map(v=>v.toFixed(5)).join(',')+')',v2=a=>'vec2('+a.slice(0,2).map(v=>v.toFixed(3)).join(',')+')'
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
export const thumbGLSL=`
uniform vec3 thumbSet;/* lean over the rim, bend of the knuckle, bend of the last joint */
const vec3 thumbC=${g(C)},thumbD=${g(D)},thumbU=${g(U)},thumbN=${g(N)};
vec3 around(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
// s: metres along the thumb, 0 near its last joint, the tip at +.021
// free: 1 when the hand has let go of the rim; way: how far it is on its way to the lever, and to the open hand (m2 of cabin.js)
void turnThumb(inout vec3 q,inout vec3 m,float s,float free,vec2 way){
 float knob=smoothstep(.10,.74,way.x);
 vec2 up=mix(mix(mix(${v2(UP)},${v2(FREE)},free),${v2(KNOB)},knob),${v2(LAP)},way.y);
 vec3 set=mix(mix(mix(thumbSet,${g(FREE.slice(2))},free),${g(KNOB.slice(2))},knob),${g(LAP.slice(2))},way.y);
 const vec3 ip=${g(IP)},mcp=${g(MCP)},cmc=${g(CMC)};
 float c=smoothstep(-.019,.002,s),b=smoothstep(-.050,-.019,s),a=smoothstep(-.072,-.040,s);
 q=ip+around(q-ip,thumbU,-set.z*c);m=around(m,thumbU,-set.z*c);
 q=mcp+around(q-mcp,thumbU,-set.y*b);m=around(m,thumbU,-set.y*b);
 q=mcp+around(q-mcp,vec3(1.,0.,0.),up.x*b);m=around(m,vec3(1.,0.,0.),up.x*b);
 q=mcp+around(q-mcp,vec3(0.,0.,1.),.5*set.x*b);m=around(m,vec3(0.,0.,1.),.5*set.x*b);
 q=cmc+around(q-cmc,vec3(1.,0.,0.),up.y*a);m=around(m,vec3(1.,0.,0.),up.y*a);
 q=cmc+around(q-cmc,vec3(0.,0.,1.),.5*set.x*a);m=around(m,vec3(0.,0.,1.),.5*set.x*a);
 q+=mix(${g(SHIFT)},${g(KNOB_SHIFT)},way.x)*(1.-way.y);/* with the palm */
}
// Nail, moons and creases are painted by where a finger points in the open hand, with the back of the hand up (hand-detail.js). The thumb
// lies on its side there: its nail looks along the hand's own y. mm: across and along, up: how much this bit of skin is its back
void thumbSkin(vec3 q,vec3 m,float s,inout vec2 mm,inout float up){
 vec3 d=q-thumbC;float k=smoothstep(-.030,-.016,s)*smoothstep(-.017,-.011,dot(d,thumbN))*(1.-smoothstep(.016,.020,abs(dot(d,thumbU))));if(k<=0.)return;
 // its nail is as long as it is wide; the folds of the joint stay where the joint is
 float t=s*1000.,v=t>-1.?(8.6-t)/8.9:t>-10.5?1.079-.1675*(t+1.):2.671-.1252*(t+10.5),z=-20.5+6.55*v;
 mm=mix(mm,vec2(56.-.39*(z+20.)+dot(d,thumbU)*860.,z),k);up=mix(up,dot(m,thumbN),k);
}`
const turn=(v,o,k,a,out)=>{const c=Math.cos(a),s=Math.sin(a),x=v[0]-o[0],y=v[1]-o[1],z=v[2]-o[2],d=(k[0]*x+k[1]*y+k[2]*z)*(1-c);out[0]=o[0]+x*c+(k[1]*z-k[2]*y)*s+k[0]*d;out[1]=o[1]+y*c+(k[2]*x-k[0]*z)*s+k[1]*d;out[2]=o[2]+z*c+(k[0]*y-k[1]*x)*s+k[2]*d;return out}
const X=[1,0,0],Z=[0,0,1],p_=[0,0,0]
/** where a point on the middle line of the thumb (s metres along it) comes to lie, in the frame of the hand on the rim */
export function thumbPoint(s,set,o=p_){o[0]=C[0]+D[0]*s;o[1]=C[1]+D[1]*s;o[2]=C[2]+D[2]*s;turn(o,IP,U,-set[2]*sm(-.019,.002,s),o);const b=sm(-.050,-.019,s),a=sm(-.072,-.040,s);turn(o,MCP,U,-set[1]*b,o);turn(o,MCP,X,UP[0]*b,o);turn(o,MCP,Z,.5*set[0]*b,o);turn(o,CMC,X,UP[1]*a,o);turn(o,CMC,Z,.5*set[0]*a,o);for(let i=0;i<3;i++)o[i]=(o[i]+SHIFT[i])*BIG;return o}
/** base: the grip in the frame of the wheel; u, t, v: which way its x, y and z point there; R: radius of the rim, skin: the middle of the rim to its leather, set: the three angles (kept from the last frame, changed) */
export function seatThumb(set,base,u,t,v,R,skin){
 // The thickest part of the pad rests just outside the crown of the rim, the tip comes down behind it because it is thinner. A hand that rolls far over the rim takes that place along: the thumb then lies on the side of the rim, it is not wrung round to the front
 const B=Math.hypot(base[0],base[1])||1,roll=Math.atan2(u[2],(u[0]*base[0]+u[1]*base[1])/B),over=roll-cl(roll,-.52,.35),co=Math.cos(over),si=Math.sin(over)
 const at=(s,q)=>{const o=thumbPoint(s,q),x=base[0]+u[0]*o[0]+t[0]*o[1]+v[0]*o[2],y=base[1]+u[1]*o[0]+t[1]*o[1]+v[1]*o[2],z=base[2]+u[2]*o[0]+t[2]*o[1]+v[2]*o[2];const e=Math.hypot(x,y)-R;return[e*co+z*si,z*co-e*si]}
 const T_=skin+.0106,off=.0040,P=.001,E_=.0165,want=Math.sqrt(T_*T_-off*off),e=1e-3,q=[set[0],set[1],set[2]]
 for(let n=0;n<4;n++){const a=at(P,q),b=at(P,[q[0]+e,q[1],q[2]]),c=at(P,[q[0],q[1]+e,q[2]]),A=(b[0]-a[0])/e,B=(c[0]-a[0])/e,E=(b[1]-a[1])/e,F=(c[1]-a[1])/e,d=A*F-B*E;if(Math.abs(d)<1e-7)break;const r=off-a[0],w=want-a[1];q[0]=cl(q[0]+cl((r*F-B*w)/d,-.4,.4),-.75,.95);q[1]=cl(q[1]+cl((A*w-E*r)/d,-.4,.4),-.45,.75)
  const f=at(E_,q),h=at(E_,[q[0],q[1],q[2]+e]),k=(h[1]-f[1])/e;if(Math.abs(k)>1e-5)q[2]=cl(q[2]+cl((skin+.0072-f[1])/k,-.3,.3),-.12,.55)}
 set[0]=q[0];set[1]=q[1];set[2]=q[2];return set}
export const thumbRest=()=>REST.slice()
