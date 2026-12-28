// 四根手指也用真的指節張開和握起來：以前是把握著和張開兩個形狀直接混在一起，混到一半指尖只剩三分之一厚，看起來像被壓扁
// The four fingers open and close in their joints. Mixing the skin of the closed and of the open hand draws every point along a straight line, and halfway there a fingertip is left with a third of its thickness. Here each finger is a chain: knuckle, middle joint, last joint. What the chain does not catch of the stored shapes (about a millimetre) is mixed in, so that the hand closed round the rim, the hand on the knob and the open hand stay exactly what they are.
// Metres, in the frame of the open hand (cabin.js, aP3): x to the back of the hand, y to the side of the thumb, z to the wrist. way: along the finger to its tip, axis: across it, joints: knuckle, middle, last; rim and knob: how far each of them is bent in the two stored shapes, grip: how far it really bends to lie round the leather (worked out so that the middle of the finger runs 24 mm from the middle of the rim); base: how far its root sits from where the palm would carry it in the closed hand, line: where the finger lies, y = a + b z.
export const FINGERS=[ // index, middle, ring, little finger
 {way:[-0.5028,0.0497,-0.863],axis:[-0.0139,0.9978,0.0655],joints:[[0.05642,0.02414,-0.01231],[0.03756,0.026,-0.04468],[0.02572,0.02717,-0.06501]],rim:[0.267,1.509,0.828],knob:[0.735,0.495,0.351],grip:[0.351,1.633,0.214],base:[-0.003,-0.0009,-0.0023],line:[0.02343,-0.0576]},
 {way:[-0.5326,-0.0595,-0.8443],axis:[0.0343,0.9952,-0.0918],joints:[[0.05967,0.00154,-0.01504],[0.03866,-0.00081,-0.04834],[0.02409,-0.00243,-0.07143]],rim:[0.214,1.394,0.751],knob:[0.564,0.503,0.302],grip:[0.289,1.615,0.17],base:[-0.0026,0.0,-0.0014],line:[0.0026,0.0705]},
 {way:[-0.7011,-0.1399,-0.6992],axis:[0.1263,0.9407,-0.3149],joints:[[0.06331,-0.02278,-0.00951],[0.03672,-0.02808,-0.03602],[0.0176,-0.0319,-0.05509]],rim:[0.172,1.045,0.75],knob:[0.507,0.42,0.3],grip:[0.199,1.199,0.374],base:[-0.0009,0.0027,-0.0049],line:[-0.02088,0.2001]},
 {way:[-0.8628,-0.1658,-0.4776],axis:[0.0993,0.8707,-0.4816],joints:[[0.05902,-0.04023,-0.0079],[0.03043,-0.04573,-0.02372],[0.01494,-0.0487,-0.03229]],rim:[0.308,0.58,0.516],knob:[0.78,0.224,0.261],grip:[0.327,0.401,0.496],base:[0.0016,0.0013,-0.0109],line:[-0.03749,0.3472]},
];
const f=v=>v.toFixed(5),v3=a=>'vec3('+a.map(f).join(',')+')',col=k=>'mat4x3('+FINGERS.map(q=>v3(k(q))).join(',')+')',v4=k=>'vec4('+FINGERS.map(q=>f(k(q))).join(',')+')'
/** the palm of the closed hand and of the hand on the knob, as seen from the open one */
export const PALM=[.0030,.0032,-.0089],PALM_KNOB=[-.0016,-.0036,-.0010]
export const fingerJoints=`
struct Digit{vec3 way,axis,a,b,c,rim,grip,knob,on;vec4 whose;float mine;};
Digit digitAt(vec3 q){
 // between two fingers their joints run into one another, in the web of the hand
 vec4 side=${v4(q=>q.line[0])}+${v4(q=>q.line[1])}*q.z;
 float soft=mix(.0025,.0100,smoothstep(-.042,-.012,q.z));
 vec3 cut=smoothstep(-soft,soft,vec3(q.y)-.5*(side.xyz+side.yzw));
 vec4 w=vec4(cut.x,cut.y*(1.-cut.x),cut.z*(1.-cut.y),1.-cut.z);
 Digit d;d.whose=w;
 d.way=normalize(${col(q=>q.way)}*w);d.axis=normalize(${col(q=>q.axis)}*w);
 d.a=${col(q=>q.joints[0])}*w;d.b=${col(q=>q.joints[1])}*w;d.c=${col(q=>q.joints[2])}*w;
 d.rim=${col(q=>q.rim)}*w;d.grip=${col(q=>q.grip)}*w;d.knob=${col(q=>q.knob)}*w;
 d.mine=1.-smoothstep(.0105,.0150,q.y-side.x);/* the thumb has joints of its own (thumb.js) */
 d.on=d.mine*vec3(smoothstep(-.013,.013,dot(q-d.a,d.way)),smoothstep(-.008,.008,dot(q-d.b,d.way)),smoothstep(-.006,.006,dot(q-d.c,d.way)));
 return d;
}
vec3 aboutAxis(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
void bendDigit(Digit d,vec3 bend,inout vec3 q,inout vec3 m){
 vec3 t=bend*d.on;
 q=d.c+aboutAxis(q-d.c,d.axis,t.z);q=d.b+aboutAxis(q-d.b,d.axis,t.y);q=d.a+aboutAxis(q-d.a,d.axis,t.x);
 m=aboutAxis(m,d.axis,t.x+t.y+t.z);
}
// open: how far each joint has opened, skin: how far the skin here has, hold: 1 with the hand closed round the rim, way: to the lever, to the open hand (m2 of cabin.js)
void openDigits(vec3 spread,vec3 sn,vec3 rim,vec3 rn,vec3 knob,vec3 kn,vec3 open,float skin,float hold,vec2 way,out vec3 p,out vec3 n){
 Digit d=digitAt(spread);
 vec3 a=spread,an=sn,b=spread,bn=sn;
 float past=dot(tipOpen,d.whose);/* straightened as far as it takes to stay behind a spoke */
 bendDigit(d,mix(mix(d.rim,d.grip,hold),d.knob,way.x)*(1.-open)*vec3(1.,1.-past,1.-past)+vec3(dot(tipClose,d.whose),0.,0.),a,an);
 bendDigit(d,d.rim,b,bn);
 digitPush=(tipPush[0]*d.whose.x+tipPush[1]*d.whose.y+tipPush[2]*d.whose.z+tipPush[3]*d.whose.w)*d.mine*smoothstep(.002,.022,dot(spread-d.b,d.way));
 vec3 palm=${v3(PALM)},rest=rim-b,turn=rn-bn;
 if(way.x>0.){vec3 c=spread,cn=sn;bendDigit(d,d.knob,c,cn);rest=mix(rest,knob-c,way.x);turn=mix(turn,kn-cn,way.x);palm=mix(palm,${v3(PALM_KNOB)},way.x);}
 // the fingers stay with the palm, which keeps its closed shape until the whole hand opens
 palm*=d.mine;
 p=a+palm*(1.-way.y)+(rest-palm)*(1.-skin);
 n=normalize(an+turn*(1.-skin));
}`
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const about=(p,o,k,a)=>{const c=Math.cos(a),s=Math.sin(a),x=p[0]-o[0],y=p[1]-o[1],z=p[2]-o[2],d=(k[0]*x+k[1]*y+k[2]*z)*(1-c);p[0]=o[0]+x*c+(k[1]*z-k[2]*y)*s+k[0]*d;p[1]=o[1]+y*c+(k[2]*x-k[0]*z)*s+k[1]*d;p[2]=o[2]+z*c+(k[0]*y-k[1]*x)*s+k[2]*d}
/** half the thickness of the fingertip and of the finger behind it, how far the middle of the tip lies beyond the last joint (metres) */
export const TIP=[.0070,.0072,.0068,.0065],SHANK=[.0084,.0086,.0080,.0072],BEYOND=[.0145,.0155,.0152,.0135]
const LONG=FINGERS.map(q=>[0,1].map(i=>q.joints[2].reduce((s,v,k)=>s+(v-q.joints[i][k])*q.way[k],0)))
/** where the middle line of a finger runs with the hand on the rim. j: 0 index … 3 little finger, b: how far beyond the last joint (metres, before it: negative), open: how far the three joints have opened, hold: 1 closed round the rim, past: how far the two outer joints are straightened, more: how much further the knuckle is bent. In the frame of the open hand */
export function digitPoint(j,b,open,hold,past,more,out){const q=FINGERS[j],t=i=>(q.rim[i]+(q.grip[i]-q.rim[i])*hold)*(1-open[i])*(i?1-past:1)+(i?0:more);for(let i=0;i<3;i++)out[i]=q.joints[2][i]+q.way[i]*b
 about(out,q.joints[2],q.axis,t(2)*sm(-.006,.006,b));about(out,q.joints[1],q.axis,t(1)*sm(-.008,.008,b+LONG[j][1]));about(out,q.joints[0],q.axis,t(0)*sm(-.013,.013,b+LONG[j][0]));for(let i=0;i<3;i++)out[i]+=PALM[i]+q.base[i]*(1-open[2]);return out}
/** how far the three joints of a finger have opened: flex on the rim, release: 1 when the hand has let go (the same numbers as in the shader of cabin.js) */
export function digitOpen(j,flex,release,out){const far=[.65,.58,.58,.71][j],lag=[.082,.15,.227,.307][j];for(let i=0;i<3;i++)out[i]=flex+(far-flex)*sm(lag+.0355*i,lag+.0355*i+.62,release);return out}
