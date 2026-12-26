import * as T from '../lib/three.module.min.js';
import {VCOM,HEAD} from './glsl.js';

const {smoothstep:sm}=T.MathUtils;
// Timings in seconds, shared by both grips, both cameras and the replay.
export const DRAW={lips:.93,held:1.8,wait:2.85,taken:3.7,exhale:4.02,home:4.53,end:6.72};
// During a drink or corner, the right hand takes the filter as the
// left hand returns to the rim. Both directions use the same contact.
export const rightTake=.55;
export function exchangeAtLips(stage){
 return !!stage&&stage.left*DRAW.held>=DRAW.lips&&stage.right<rightTake;
}
export const LIGHT_EXHALE=2.01, FADE=3.45;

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
const count=18;
export function makeBreath(parent,night,cabin){
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
 geo.instanceCount=count;
 for(const name of ['cloud','life'])geo.setAttribute(name,
  new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage));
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
    float a=1.-exp2(-state.x*density);
    float ridge=texture(turbulence,q+vec2(-.01,.024)).g-.5;
    float sun=sat(.49+.44*uv.y+.69*low.b+.75*(high.g-ridge)+.22*high.r);
    float lit=.045+sun*sun;
    vec3 white=mix(vec3(.207,.245,.30),vec3(2.18,2.22,2.26),lit)*(1.-.79*night);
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
export function poseBreath(mesh,age,lips,air){
 mesh.visible=age>0&&age<FADE;
 if(!mesh.visible)return;
 const {cloud,life}=mesh.geometry.attributes;
 const inside=!!mesh.material.uniforms.uCab;
 const duration=1.14;
 for(let i=0;i<count;i++){
  const delay=i/(count-1);
  const t=Math.max(0,age-delay*duration);
  const jet=1-Math.exp(-5*t),spread=1-Math.exp(-1.9*t);
  const rise=Math.max(0,t-.38);
  const roll=i*2.4+.82*t;
  const x=-.116*jet-.041*t+spread*.052*Math.cos(roll)-air*.17*t*spread;
  const y=-.128*sm(t,0,.69)+.124*rise*(1-Math.exp(-2.8*rise))+.032*spread*Math.sin(roll);
  const z=.228*jet+.038*t+.024*spread*Math.sin(roll*1.6);
  const radius=(.013+.074*jet+.043*t)*(1+.107*Math.cos(roll*2.3));
  const strength=2.65*sm(t,0,.12)*(1-.61*sm(t,.82,1.97))*
   (1-sm(t,1.19,FADE-duration))*(1-.70*sm(delay,.57,1))*(1-.86*sm(t*air,.23,1.39));
  const theta=i*2.4+(.38*t+.68*spread)*Math.sin(i*1.7+.8);
  cloud.setXYZW(i,lips.x+(inside?x:z),lips.y+y,lips.z+(inside?-z:x),radius);
  life.setXYZW(i,strength,t+i*.61,Math.cos(theta),Math.sin(theta));
 }
 cloud.needsUpdate=life.needsUpdate=true;
}
