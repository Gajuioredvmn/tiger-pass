import * as T from '../lib/three.module.min.js';
import {VCOM,HEAD} from './glsl.js';
import {DRAW,reservedForWindow,bendTime,upshiftWithin} from './routine.js';

const {smoothstep:sm}=T.MathUtils;
export {DRAW};
// During a drink or corner, the right hand takes the filter as the
// left hand returns to the rim. Both directions use the same contact.
export const rightTake=.55;
export function exchangeAtLips(stage){
 return !!stage&&stage.left*DRAW.held>=DRAW.lips&&stage.right<rightTake;
}
// On both the grid and re-entry, let the fingers collect the filter
// and reach the wheel before the long out-breath obscures them.
export const LIGHT_EXHALE=3.16, FADE=3.45;

// Returning from a walk is a fresh pair of empty hands. A camera
// change must never create a cigarette or replay the ignition.
export function emptyGrip(car){
 if(car?.sp?.id!=='okami')return;
 car.relight={wait:0,time:0,abort:0};
 car.handRoutine=car.routine=null;
 car.activity='';
 car.roadGesture=car.roadExit=car.actTime=car.actExit=0;
 car.flick=car.lipDraw=car.exhaleTime=car.burn=car.ashLength=0;
}

// A stationary pickup is the grid animation. Once under way the left
// hand delivers first. Both palms close again at DRAW.held. Only then
// may the other hand pick up the lighter. Curves and shifts can extend
// this stop at the lips for as long as necessary.
export const SPARK=1.51,RETURN=2.62;
// A queue crawling along a straight is different from pulling away
// or backing into a space. Use the same test for lighting and for
// the next draw so the filter cannot get stuck at the lips in traffic.
export function slowCruise(c){
 return !c.rev&&!(c.fwd<0)&&c.spd>=2.4&&c.thr<.34&&Math.abs(c.ax||0)<1.65;
}
function quietRoad(c,s,now,horizon){
 if(now<(s.check||0))return !s.bend;
 s.check=now+.07;
 s.bend=bendTime(c,horizon)<=horizon||
  c.ax>.25&&c.thr>.13&&upshiftWithin(c,horizon);
 return !s.bend;
}
function ignitionDone(c,now,road){
 c.relight=null;
 // On departure the filter is still at the lips. Return via the normal
 // catch so sharp steering can keep both hands on the rim until clear.
 if(road)c.roadGesture=DRAW.wait;
 c.handRoutine={last:now,reset:c.resetId,due:road?now:now+8,check:0,quiet:0};
 if(c.routine)c.routine.due=Math.max(c.routine.due,now+(road?10:6));
}
export function parkedLight(c,now,dt){
 const s=c.relight,stopped=c.spd<.32&&!(c.thr>.03);
 const clear=!(c.rev||c.fwd<-.1||c.scr||c.shT||c.hs||c.activity||c.air||c.passing)&&
  Math.abs(c.steerA)<.062&&Math.abs(c.r||0)<.22&&Math.abs(c.beta||0)<.075&&
  Math.abs(c.ay||0)<5.2&&(stopped||c.brk<.13);
 const available=clear&&!reservedForWindow(c,now)&&!(now<c.response?.handFree||
   now<c.routine?.catching||now<c.routine?.regrip||now<c.routine?.shifted);
 const parked=stopped&&clear&&Math.abs(c.steerA)<.047&&Math.abs(c.r||0)<.15;
 const held=s.rolling&&s.time===DRAW.held;
 if(!s.time||held){
  const roll=held||!parked;
  if(!s.time&&!!s.rolling!==!!roll){s.wait=0;s.rolling=roll;s.check=0;}
  const cruising=c.spd>5.5||slowCruise(c);
  const ready=available&&(parked||cruising&&quietRoad(c,s,now,held?1.94:1.25));
  s.wait=ready?s.wait+dt:0;
  if(s.wait<(held?.26:roll?.69:.86))return;
 }
 if(s.rolling){
  if(s.time<DRAW.held){
   if(!clear&&s.time<DRAW.lips)s.abort=-1;
   if(s.abort<0){
    // The outside hand steers while the other comes back. Run
    // quickly through the wait, not the reach past the camera.
    s.time=Math.max(0,s.time-dt*(1.32+.44*sm(s.time,.46,.78)));
    if(!s.time)s.abort=s.wait=s.check=0;
    return;
   }
   s.time=Math.min(DRAW.held,s.time+dt*(clear?1:1.62));
   if(s.time===DRAW.held)s.wait=s.check=0;
   return;
  }
  const t=s.time-DRAW.held;
  if(!clear&&!s.abort)s.abort=t<=SPARK?-1:1;
  if(s.abort<0){
   s.time=Math.max(DRAW.held,s.time-dt*(1.88+1.10*sm(t,.44,.91)));
   if(s.time===DRAW.held)s.abort=s.wait=s.check=0;
   return;
  }
  s.time+=dt*(s.abort?1.49+.84*(1-sm(t,1.55,2.12)):1.15);
  if(s.time>=DRAW.held+RETURN)ignitionDone(c,now,true);
  return;
 }
 if(!parked&&!s.abort)s.abort=s.time<=SPARK?-1:1;
 if(s.abort<0){
  s.time=Math.max(0,s.time-dt*(1.44+.88*sm(s.time,.74,1.28)));
  if(!s.time)s.wait=s.abort=0;
  return;
 }
 s.time+=dt*(s.abort?1.74+.56*(1-sm(s.time,1.58,2.11)):1);
 if(s.time>LIGHT_EXHALE)c.exhaleTime=s.abort?(c.exhaleTime||0)+dt:s.time-LIGHT_EXHALE;
 if(s.time>=3.36)ignitionDone(c,now,false);
}

// Angles relative to the face, after the camera has already followed
// the driver's head. Lean and eye travel are separately damped by the
// seat solver. Their difference gives a short lag on load reversal.
export function cigaretteTilt(p){
 if(!p)return {yaw:0,pitch:0};
 const side=(p.right||0)-.74*(p.eyeRight||0);
 const dive=(p.forward||0)-.75*(p.eyeForward||0);
 return {
  yaw:.145*Math.tanh(22*side+2.4*(p.twist||0)+.31*(p.sloshX||0)),
  pitch:.105*Math.tanh(-25*dive-6*(p.belt||0)+11*(p.breath||0)+2*(p.roadKick||0)+.34*(p.sloshZ||0))
 };
}

// Tileable turbulence. One small, shared RGBA map with mipmaps keeps
// the finer rolls stable on a phone and through replay camera changes.
let eddies;
function turbulence(){
 if(eddies)return eddies;
 const n=256, data=new Uint8Array(n*n*4), buf=new Float32Array(n*n*4);
 let seed=377;
 const rand=()=>{seed=Math.imul(1664525,seed)+1013904223|0;return seed/4294967296};
 for(let grid=8;grid<=128;grid*=2){
  const lattice=Float32Array.from({length:grid*grid*4},rand);
  const amp=Math.pow(8/grid,.78);
  for(let y=0;y<n;y++){
   const v=y*grid/n,j=Math.floor(v),fy=sm(v-j,0,1);
   for(let x=0;x<n;x++){
    const u=x*grid/n,i=Math.floor(u),fx=sm(u-i,0,1);
    const row=j*grid,next=((j+1)%grid)*grid,k=(i+1)%grid;
    for(let c=0;c<4;c++){
     const lo=(1-fx)*lattice[4*(row+i)+c]+fx*lattice[4*(row+k)+c];
     const hi=(1-fx)*lattice[4*(next+i)+c]+fx*lattice[4*(next+k)+c];
     buf[(y*n+x)*4+c]+=amp*((1-fy)*lo+fy*hi);
    }
   }
  }
 }
 for(let i=0;i<buf.length;i++)data[i]=Math.max(0,Math.min(255,128+buf[i]*175));
 eddies=new T.DataTexture(data,n,n);
 eddies.wrapS=eddies.wrapT=T.RepeatWrapping;
 eddies.generateMipmaps=true;
 eddies.minFilter=T.LinearMipmapLinearFilter;
 eddies.magFilter=T.LinearFilter;
 eddies.needsUpdate=true;
 return eddies;
}

// One instanced draw per visible driver. Packets are sampled analytically
// at replay time, so a camera change doesn't clear or restart the cloud.
const count=18,returnCount=12;
export function makeBreath(parent,night,cabin){
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
 geo.instanceCount=count;
 for(const name of ['cloud','life'])geo.setAttribute(name,
  new T.InstancedBufferAttribute(new Float32Array((count+returnCount)*4),4).setUsage(T.DynamicDrawUsage));
 const mat=new T.RawShaderMaterial({
  glslVersion:T.GLSL3,uniforms:{turbulence:{value:turbulence()},night:night||{value:0},...(cabin?{uCab:cabin}:{})},
  transparent:true,depthWrite:false,blending:T.CustomBlending,
  blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  // The post pass reads signed reciprocal depth from alpha. Composite
  // dense cabin smoke toward the foreground (-1) or the relief filter
  // draws the underlying dash through an opaque plume. Keep real depth
  // outside, where the driver may be far from the camera.
  blendEquationAlpha:cabin?T.ReverseSubtractEquation:T.AddEquation,
  blendSrcAlpha:cabin?T.OneFactor:T.ZeroFactor,
  blendDstAlpha:cabin?T.OneMinusSrcAlphaFactor:T.OneFactor,
  vertexShader:VCOM+`
   uniform mat4 uCab;
   in vec3 position;
   in vec4 cloud,life;
   out vec2 uv,field;
   flat out vec2 state;
   void main(){
    uv=position.xy;
    state=life.xy;
    vec4 world=${cabin?'uCab':'modelMatrix'}*vec4(cloud.xyz,1.);
    vec4 center=viewMatrix*world;
    center.xy+=uv*cloud.w*vec2(1.,.94);
    field=mat2(life.z,life.w,-life.w,life.z)*uv;
    gl_Position=projectionMatrix*center;
   }`,
  fragmentShader:HEAD+`
   uniform float night;
   uniform sampler2D turbulence;
   in vec2 uv,field;
   flat in vec2 state;
   layout(location=0) out vec4 oC;
   void main(){
    // Roll each lobe as it expands and entrain air at its edges.
    vec2 p=field*.245;
    vec2 drift=vec2(.04,-.066)*state.y;
    vec4 low=texture(turbulence,p+drift)-.5;
    vec2 q=p*1.7+.17*low.rg+drift*.74;
    vec4 high=texture(turbulence,q)-.5;
    float r=length(uv);
    float shape=.70-r+.53*low.b+.23*low.a+.24*high.g+.11*high.b;
    float edge=1.-smoothstep(.80,1.,r);
    // Optical thickness saturates the core. Frayed edges transmit
    // the background, pockets under a rising roll remain in shade.
    float density=smoothstep(-.13,.27,shape)*edge;
    float a=1.-exp2(-state.x*density*${cabin?'.10':'1.'});/* seen from inside it is a veil, not a ball of cotton: the dashboard shows through */
    float ridge=texture(turbulence,q+vec2(-.01,.024)).g-.5;
    float sun=sat(.49+.44*uv.y+.69*low.b+.75*(high.g-ridge)+.22*high.r);
    float lit=.045+sun*sun;
    vec3 white=mix(vec3(.207,.245,.30),vec3(2.18,2.22,2.26),lit)*(1.-.79*night)${cabin?'*.54':''};
    oC=vec4(white*a,a);
   }`
 });
 const mesh=new T.Mesh(geo,mat);
 mesh.frustumCulled=mesh.visible=false;
 mesh.renderOrder=6;
 parent.add(mesh);
 return mesh;
}

// Driver space: right, up, forward. The jet first dives towards the
// lap. Once it has spent its momentum, buoyancy takes over. An open
// left window entrains older packets more strongly than fresh ones.
export function poseBreath(mesh,age,lips,air,flow){
 mesh.visible=age>0&&age<FADE;
 if(!mesh.visible)return;
 const {cloud,life}=mesh.geometry.attributes;
 const inside=!!mesh.material.uniforms.uCab;
 const duration=1.14;
 // A thin jet escapes past the window seal. A second, slower current
 // comes back across the lap, warming and rising near the other seat.
 // Measure the displacement of the oldest packet, not just the current
 // opening, so old eddies survive braking and a sudden window closure.
 // Static pose previews and older takes may only have the open pane.
 const travel=flow?.puffAir||age*air;
 const bend=flow?.puffBend||0;
 const mean=travel/age;
 const packets=travel>.001?count+returnCount:count;
 if(packets<mesh.geometry.instanceCount){
  // A backwards replay seek can return to the closed-window take.
  cloud.array.fill(0,count*4);
  life.array.fill(0,count*4);
 }
 mesh.geometry.instanceCount=packets;
 for(let i=0;i<count;i++){
  const delay=i/(count-1);
  const t=Math.max(0,age-delay*duration);
  const jet=1-Math.exp(-5*t),spread=1-Math.exp(-1.9*t);
  const rise=Math.max(0,t-.38);
  const roll=i*2.4+.82*t;
  const x=-.116*jet-.041*t+spread*.052*Math.cos(roll)-mean*.17*t*spread;
  const y=-.128*sm(t,0,.69)+.124*rise*(1-Math.exp(-2.8*rise))+.032*spread*Math.sin(roll);
  const z=.228*jet+.038*t+.024*spread*Math.sin(roll*1.6);
  const radius=(.013+.074*jet+.043*t)*(1+.107*Math.cos(roll*2.3));
  const strength=2.65*sm(t,0,.12)*(1-.61*sm(t,.82,1.97))*
   (1-sm(t,1.19,FADE-duration))*(1-.70*sm(delay,.57,1))*(1-.86*sm(t*mean,.23,1.39));
  const theta=i*2.4+(.38*t+.68*spread)*Math.sin(i*1.7+.8);
  cloud.setXYZW(i,lips.x+(inside?x:z),lips.y+y,lips.z+(inside?-z:x),radius);
  life.setXYZW(i,strength,t+i*.61,Math.cos(theta),Math.sin(theta));
 }
 // Reuse the same noise, depth and draw call. Delay entrainment until
 // the downward jet has left the face. Keep the crossing low, with
 // softer and more widely spaced lobes as the plume reaches the dash.
 for(let i=count;i<mesh.geometry.instanceCount;i++){
  const phase=(i-count)/(returnCount-1);
  const t=Math.max(0,age-duration*phase);
  const swept=mean*t,turn=bend*t/age;
  const catchUp=sm(t,.20,1.16);
  const path=1-Math.exp(-1.42*swept);
  const carry=path*catchUp;
  const curl=phase*8.4+5.3*t+3*swept;
  const jet=1-Math.exp(-5*t);
  const x=-.104*jet+carry*(.94+.056*Math.sin(curl))+.18*turn*catchUp;
  const lift=sm(t,.82,2.14)*sm(x,.06,.52);
  const y=-.136*sm(t,0,.69)+.196*lift+carry*(.052*Math.cos(curl)-.035);
  const z=.237*jet+.052*t+carry*(.085+.056*Math.sin(curl*.78));
  const width=(.044+.06*jet+.024*t)*(1+.13*Math.sin(i*2.4+t*4));
  const opacity=.96*sm(t,.24,.64)*sm(swept,.035,.28)*(1-sm(t,1.13,FADE-duration))*
   (1-.7*sm(phase,.45,1))*(.57+.43*sm(Math.abs(x),.03,.31));
  const theta=i*2.4+Math.sin(i*1.7+.8)*(.84*t+1.53*swept)+turn;
  cloud.setXYZW(i,lips.x+(inside?x:z),lips.y+y,lips.z+(inside?-z:x),width);
  life.setXYZW(i,opacity,t+i*.61,Math.cos(theta),Math.sin(theta));
 }
 cloud.needsUpdate=life.needsUpdate=true;
}
