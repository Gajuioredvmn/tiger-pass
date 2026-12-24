// The comic layer has two very different jobs.
//  play  while somebody is driving the game comes first: thumb-size panels in places that hide nothing, no slow motion, each picture
//        shown at the moment the car really does it, on the beat of the music.
//  film  intro, finish and replay: nobody has to steer, so shots take the whole page, time stretches, lettering is big.
import * as T from '../lib/three.module.min.js';
import {HEAD} from './glsl.js';import {local} from './cam.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};const eo=t=>1-Math.pow(1-cl(t,0,1),3);const back=t=>{t=cl(t,0,1)-1;return 1+2.2*t*t*t+1.2*t*t;};
const W_={brake:0,stomp:1,click:2,gear:3,boom:4,roar:5,squeal:6,whoosh:7,pops:8,crash:9,drop:10,snap:11,rev:12,howl:13,slide:14,chase:15,match:16,pass:17,hook:18,win:19};
// --- close-up shots: pose over local time t, camera p -> q ----------------------------------------------------------------
const FT={
 // One continuous clutch stroke. Keep the ball of the right foot on
 // the brake during a downshift and blip with its outside edge.
 pedals:{set:'feet',D:(t,o)=>{
  const u=t/o.duration;
  const roll=o.down?sm(.25,.43,u)*(1-sm(.45,.62,u)):0;
  return {lf:sm(0,.18,u)*(1-sm(.8,1,u)),clu:sm(.13,.32,u)*(1-sm(.62,.82,u)),
   rf:o.down?sm(.68,.87,u):1,brk:o.down?sm(0,.15,u)*(1-sm(.6,.78,u)):0,
   roll,gas:o.down?roll*.96+sm(.85,1,u):1-sm(.01,.17,u)+sm(.68,.96,u)};
 },c:u=>({p:[-.09+.17*u,.32,.33],q:[-.016+.05*u,.13,-.1],fov:47,L:[.4,.85,.22]}),bg:[1,.5,.48,0]},
 selector:{set:'hand',D:(t,o)=>{
  const u=t/o.duration;
  return {a:o.a0*(1-sm(.07,.32,u))+o.a1*back((u-.54)/.37),b:mix(o.b0,o.b1,sm(.31,.56,u))};
 },c:u=>({p:[-.44+.04*u,.4,.13-.21*u],q:[.005,.222,.006],fov:39,roll:.05*Math.sin(u*5),L:[-.46,.8,.12]}),bg:[2,.5,.48,-.11]},

 brake:{set:'feet',D:t=>({brk:.25+.75*back(t/.10),lf:sm(.02,.16,t),clu:0,rf:0,roll:0}),c:(u)=>({p:[.42-.03*u,.31-.01*u,.17],q:[.05,.14,-.13],fov:33,L:[.6,.8,.5]}),bg:[1,.45,.5,0]},
 toe:{set:'feet',D:t=>({brk:.92,lf:1,clu:1,rf:0,roll:back(t/.12),gas:back((t-.02)/.12)*.95}),c:(u)=>({p:[.44-.03*u,.33-.01*u,.01],q:[.095,.145,-.155],fov:29,L:[.6,.8,.3]}),bg:[1,.5,.5,0]},
 clutch:{set:'feet',D:t=>({brk:.9,lf:1,clu:back(t/.09),rf:0,roll:0}),c:(u)=>({p:[-.52+.03*u,.27-.01*u,.11],q:[-.09,.14,-.13],fov:32,L:[-.5,.8,.4]}),bg:[1,.5,.55,0]},
 clutch2:{set:'feet',D:t=>({brk:.9,lf:1,clu:t<.09?1-sm(0,.07,t):back((t-.09)/.08),rf:0,roll:.6*(1-t*3)}),c:(u)=>({p:[-.60+.03*u,.19,-.20],q:[-.080,.130,-.13],fov:29,L:[-.4,.9,-.1]}),bg:[1,.5,.55,0]},
 gas:{set:'feet',D:t=>({brk:0,lf:1-sm(0,.2,t),clu:0,rf:sm(0,.08,t),gas:back((t-.05)/.10)}),c:(u)=>({p:[.60-.03*u,.17,-.14],q:[.10,.125,-.14],fov:29,L:[.6,.8,-.1]}),bg:[2,.5,.5,.25]},
 yank:{set:'hand',D:(t,o)=>({a:mix(o.a0,0,back(t/.08)),b:o.b0}),c:(u)=>({p:[-.36+.02*u,.47-.01*u,.12],q:[.01,.215,.012],fov:30,L:[-.45,.85,.25]}),bg:[1,.55,.55,0]},
 slam:{set:'hand',D:(t,o)=>({a:mix(0,o.a1,back((t-.045)/.15)),b:mix(o.b0,o.b1,sm(0,.076,t))}),c:(u)=>({p:[-.40+.02*u,.37-.01*u,-.10],q:[.0,.240,.010],fov:28,L:[-.5,.8,.05]}),bg:[1,.45,.55,0]}};
// how far a lens at P would stand inside whatever closes the road there (rock, barrier); below zero: on the road side of it
const inRock=(g,c,P)=>{const o=g.t.locate(P.x,P.z,c.s,{});return Math.abs(o.d)-g.t.lim(o.s,o.d>0);};
/** the wheel that dropped into the gutter on side s, seen from wherever there is room for a lens: ahead of it, behind it, or from under the car's nose or tail */
const WHEEL=(g,c,s)=>{const W=c.w||[],f=s<0?0:1,ig=i=>W[i]&&W[i].sf&&W[i].sf.gut,k=W[f+2]&&!ig(f)&&ig(f+2)?f+2:f,x=W[k]?.x??(k<2?1.1:-1.2),z=Math.abs(W[k]?.y??.74)*s;let best=null,bo=9;
 for(const[dx,y,dz]of[[1.6,.10,.76],[-1.7,.13,.62],[1.8,.15,-.35],[-1.9,.15,-.35]]){const q=inRock(g,c,local(c,x+dx,y,z+dz*s));if(q<bo){bo=q;best={x:x+dx,y,z:z+dz*s,tx:x,ty:.17,tz:z,fov:38,lx:.5*s};}if(q<-.12)break;}return best;};
/** any other lens beside a car: over to the other side when it would stand in the rock */
const ROOM=(g,c,C)=>inRock(g,c,local(c,C.x,C.y,C.z))>-.12?{...C,z:-C.z,lx:-(C.lx||0)}:C;
const LINES=HEAD+`in vec2 vU;out vec4 o;uniform vec4 k;/* strength, seed, cx, cy */ uniform float asp;float h1(float x){return fract(sin(x*127.1)*43758.5453);}
void main(){vec2 q=(vU-k.zw)*vec2(asp,1.);float an=atan(q.y,q.x),r=length(q);float n=120.,x=an/6.28318*n+31.,i=floor(x),f=fract(x);float w=h1(i+k.y*7.)*.42+.04,s0=mix(1.15,.52,k.x)+.45*h1(i*3.1+k.y);float t=smoothstep(s0,s0+.5,r);float aa=.012/max(r,.1)*n/20.;float l=smoothstep(w*t+aa,w*t-aa,abs(f-.5))*step(s0,r);float wh=step(.62,h1(i*5.7+k.y));o=vec4(vec3(wh),l*mix(.92,.75,wh));}`;
// Brush silhouettes in local coordinates. Broken tips, pooled corners and
// split tails stay attached to each stroke as the individual letters lean.
const mouth='M-6 20Q1 22 6 27Q36 5 36 22Q36 32 26 55L36 54Q32 65 14 69Q13 80 8 79Q2 73 2 53Q1 30 -6 20Z M9 36Q13 46 13 60Q22 52 23 26Z ';
const marks={
 '嘎':mouth+'M25 9C42 16 81 -8 99 4L87 7 101 5Q96 11 66 15 59 22 90 16 85 49 44 56 39 24 49 25 52 17 35 22Z M50 29L51 33 76 28 77 25Z M51 38L52 41 75 37 76 33Z M52 46L53 50 74 46 75 43Z M28 64Q37 66 54 60L48 51 61 51 66 58Q97 44 103 54L88 61 69 67 76 75 86 61 94 68 82 81Q100 93 119 64L108 85 119 77Q105 116 70 88Q54 100 21 101L44 93 12 98Q47 90 63 80L57 70Q31 86 28 64Z',
 '吱':mouth+'M29 22L57 16Q57 6 49 -5Q76 -5 70 12Q93 1 104 9L92 14 99 13 68 25 64 36Q102 18 96 40L75 72Q94 84 132 72L105 85 120 83Q96 99 66 81Q43 101 11 102Q43 90 57 74L40 55Q50 49 65 65L80 43Q39 67 34 42L54 39 56 28Q34 41 29 22Z',
 '咻':mouth+'M19 59Q45 19 39 -5Q64 -4 46 27L50 29Q50 85 36 103L36 85 31 97 36 47Z M48 29L70 24Q70 4 61 -6Q88 -5 81 22Q103 10 111 19L82 34Q97 70 146 71L115 75 132 78Q95 83 79 50Q79 99 66 106L66 90 62 100 68 53Q57 77 34 89Q51 68 61 38Q45 50 48 29Z',
 '喀':mouth+'M53 0L70 5 66 12 100 5 89 30 86 19 45 27 36 39 35 14 45 17 57 14Z M35 52L54 24 65 25 61 31 84 24 89 32 74 50 107 60 96 63 108 68 88 69 66 56 31 74 39 66 29 68 56 50 51 44Z M59 39L66 44 73 35Z M43 71L89 63 84 94 56 96 51 104Z M55 79L57 87 75 84 77 75Z',
 '砰':'M-4 18L44 5 40 18 28 22 20 43 41 33 35 79 16 84 12 93 9 56 -5 65 15 23 3 31Z M19 54L18 73 26 69 30 48Z M42 11L106 -3 96 10 77 14 75 49 107 40 99 54 74 61 68 105 65 96 61 102 61 64 38 71 41 56 63 51 64 17 48 23Z M40 27L57 30 56 50Z M79 46L90 15 103 21Z',
 '吼':mouth+'M30 10L62 3 65 13 52 36 56 47 71 39 58 57 58 85 51 101 30 82 46 86 47 63 28 76 31 60 45 53 39 36 52 18 36 25Z M69 -2L85 3 76 76 91 74 106 44 101 90 68 96 63 80Z',
 '—':'M-8 42C4 53 53 14 121 29L92 30 111 33Q51 33 7 64Q-3 68 -8 42Z M17 62Q51 39 106 36Q63 40 17 62Z',
 '！':'M14 72Q11 43 25 6Q27 -7 64 -6Q37 21 14 72Z M1 90Q3 78 25 77Q29 94 7 103Q-6 103 1 90Z'
};
const blast=[['！',624,59,1.52,.22]];
const lettering={
 skid:[['嘎',83,70,1.88,-.28],['吱',304,32,1.4,.19],['—',436,72,1.26,-.08],...blast],
 rush:[['咻',95,75,1.8,-.32],['—',323,74,2.28,-.15],['！',661,29,1.65,.18]],
 brake:[['嘎',84,69,1.88,-.25],['—',321,18,2.38,.12],...blast],
 gear:[['喀',95,73,1.84,-.31],['喀',330,28,1.49,.21],['！',524,65,1.54,-.12],['！',650,37,1.34,.23]],
 click:[['喀',113,30,1.86,.13],['—',303,68,2.34,-.13],...blast],
 stomp:[['砰',124,68,1.86,-.25],['！',407,42,1.84,.1],['！',577,20,1.48,.31]],
 roar:[['吼',86,70,1.84,-.25],['—',311,50,2.5,-.04],...blast]
};
function brushWord(key){
 const canvas=document.createElement('canvas');const scale=key==='skid'||key==='rush'?2:1;
 canvas.width=768*scale;canvas.height=256*scale;
 const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
 const layout=lettering[key],skid=key==='skid';
 let seed=skid?29:47;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const wedge=(x,y,dx,dy,w,color)=>{
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.lineTo(x+1,y+w);ctx.fill();
 };
 const ink='#09080c',paper='#fffdf4';
 for(let i=0;i<67;i++){
  const x=rand()*770,y=rand()*243,dx=(x<360?-1:1)*(25+rand()*191);
  const dy=dx*(skid?(x-380)*.00087:-.18)+(rand()-.5)*18;
  wedge(x,y,dx,dy,1+rand()**4*6,i%4?ink:paper);
 }
 const path=new Path2D(),letters=[];
 for(const [key,x,y,size,angle] of layout){
  const m=new DOMMatrix().translate(x,y).rotate(angle*57.296).scale(size).skewX(-13).translate(-10,0);
  const glyph=new Path2D();glyph.addPath(new Path2D(marks[key]),m);
  letters.push(glyph);path.addPath(glyph);
 }
 ctx.lineJoin='round';
 for(const glyph of letters)for(const [dx,dy,width,color] of [[4,9,17,ink],[0,0,18,paper],[0,0,2,ink]]){
  ctx.save();ctx.translate(dx,dy);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(glyph);if(color===ink){ctx.fillStyle=ink;ctx.fill(glyph,'evenodd');}ctx.restore();
 }
 // Solid black on the road, reversed ink for the high-contrast replay panels.

 ctx.save();ctx.clip(path,'evenodd');
 for(let i=0;i<500;i++){
  const x=rand()*704,y=rand()*256;
  wedge(x,y,5+rand()**4*76,-rand()*14,.6+rand()**3*3.6,paper);
 }
 ctx.restore();
 // Spatter follows the flick of the brush, with a few large pooled drops.
 for(let i=0;i<148;i++){
  const x=30+rand()*680,y=25+rand()*205;
  ctx.beginPath();ctx.ellipse(x,y,1+rand()**4*8,.6+rand()*2.3,-.48,0,Math.PI*2);
  ctx.fillStyle=ink;ctx.fill();
 }
 const tex=new T.CanvasTexture(canvas);tex.flipY=false;return tex;
}
const SV_=HEAD+`in vec3 position;in vec2 uv;uniform vec2 scr;out vec2 vU;void main(){vU=uv;gl_Position=vec4(position.x/scr.x*2.-1.,1.-position.y/scr.y*2.,0.,1.);}`;
// Fit the rotated, animated texture, including the full brush tails.
// Reserve the replay controls along the bottom of the screen.
export function fitReplayWord(x,y,width,height,cs,sn,w,h){
 const rx=(Math.abs(cs)*width+Math.abs(sn)*height)*.5;
 const ry=(Math.abs(sn)*width+Math.abs(cs)*height)*.5;
 const scale=Math.min(1,.48*w/rx,.44*h/ry);
 return [cl(x,.02*w+rx*scale,.98*w-rx*scale),
  cl(y,.02*h+ry*scale,.90*h-ry*scale),width*scale,height*scale];
}
export class Panels{
 constructor(v,M,tex){this.v=v;this.M=M;this.on=2;this.seq=[];this.fx=[];this.cool=0;this.heel=null;this.free=[0,1,2,3,4,5,6,7,8];this.k=0;this.rushTime=0;this.burst=0;this.line=0;this.t=0;this.side=-1;this.last='';this.q=[];this.n=0;this.room=[.02,.98];this.tk=1;this.top=0;
  const r=v.r;this.sfxT=tex.sfx;this.eyeT=tex.eyes;const mat=(fs,u)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:HEAD+`in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:fs,uniforms:u,transparent:true,depthTest:false,depthWrite:false});
  this.lm=mat(LINES,{k:{value:new T.Vector4()},asp:{value:2}});const g=M.q.geometry;this.lq=new T.Mesh(g,this.lm);this.lq.frustumCulled=false;this.ls=new T.Scene();this.ls.add(this.lq);
  this.inkWords=Object.fromEntries(Object.keys(lettering).map(k=>[k,brushWord(k)]));
  this.ss=new T.Scene();this.sq=[];for(let i=0;i<8;i++){const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));b.setAttribute('uv',new T.BufferAttribute(new Float32Array(8),2));b.setIndex([0,1,2,0,2,3]);const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:SV_,fragmentShader:HEAD+`in vec2 vU;out vec4 o;uniform sampler2D t;uniform float a,impact;uniform vec2 sweep;
   void main(){
    if(sweep.x!=0.){
     float x=vU.x;
     vec2 uv=vU;
     uv.y+=.033*sin(15.*x-25.*sweep.y)*(1.-sweep.y);
     vec4 ink=texture(t,uv);
     float reveal=1.-smoothstep(sweep.y*6.,sweep.y*6.+.11,x);
     float fade=smoothstep(0.,.045,min(min(x,1.-x),min(uv.y,1.-uv.y)));
     if(sweep.x<0.)ink.rgb=1.-ink.rgb;
     o=vec4(ink.rgb,ink.a*reveal*fade*a);return;
    }
    vec4 c=texture(t,vU);
    if(impact!=0.){
     vec2 stepUV=vec2(sign(impact)*.003,.006);
     // The drop shadow must never borrow ink from the neighbouring caption.
     vec2 cell=fract(vU*vec2(4.,5.));
     float margin=min(cell.y,impact>0.?cell.x:1.-cell.x);
     float edge=texture(t,vU-stepUV).a*step(.032,margin);
     float shadow=texture(t,vU-stepUV*2.).a*step(.063,margin);
     vec3 ink=mix(vec3(.025,.012,.04),vec3(1.,.09,.025),edge);
     c.rgb=mix(ink,c.rgb,c.a);
     c.a=max(c.a,max(edge,shadow));
    }
    o=vec4(c.rgb,c.a*a);
   }`,uniforms:{t:{value:this.sfxT},impact:{value:0},sweep:{value:new T.Vector2()},a:{value:1},scr:{value:new T.Vector2(1,1)}},transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide});const q=new T.Mesh(b,m);q.frustumCulled=false;q.visible=false;q.renderOrder=i;this.ss.add(q);this.sq.push(q);}
  this.pmat=mat(HEAD+`in vec2 vU;out vec4 o;uniform float a;void main(){float n=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);o=vec4(vec3(.965,.955,.93)-n*.02,a);}`,{a:{value:1}});this.pq=new T.Mesh(g,this.pmat);this.pq.frustumCulled=false;this.pps=new T.Scene();this.pps.add(this.pq);this.paper=0;this.pages=0;
  // copies a still (eyes) into a tile
  this.cp=mat(HEAD+`in vec2 vU;out vec4 o;uniform sampler2D t;uniform vec4 rc;void main(){o=vec4(texture(t,rc.xy+vec2(vU.x,1.-vU.y)*rc.zw).rgb,1.);}`,{t:{value:this.eyeT},rc:{value:new T.Vector4()}});this.cp.transparent=false;this.cq=new T.Mesh(g,this.cp);this.cq.frustumCulled=false;this.cs=new T.Scene();this.cs.add(this.cq);
  this.pc=new T.PerspectiveCamera(40,1.375,.08,400);this.pc.layers.set(2);}
 /** draw everything once while loading so nothing has to compile in the middle of a corner */
 warm(){const M=this.M,r=this.v.r;for(const k of['brake','slam']){const S=FT[k];Object.assign(M.D,S.D(.1,{a0:-1,a1:1,b0:0,b1:0}));M.shoot(S.set,S.c(0));M.tile(0);}this.cp.uniforms.rc.value.set(0,0,1,1/3);r.setRenderTarget(M.atlas);r.render(this.cs,M.qc);this.lm.uniforms.k.value.set(.5,0,.5,.5);r.setRenderTarget(null);r.render(this.ls,M.qc);M.draw([{tile:0,poly:[0,0,9,0,9,9,0,9]},{tile:0,poly:[0,0,9,0,9,9,0,9],dial:{rpm:3000,max:9000,red:1,tgt:5000},tail:[40,30]}],100,60);const q=this.sq[0];q.visible=true;r.setRenderTarget(null);r.render(this.ss,M.qc);q.visible=false;}
 /** leave no trace: panels gone, and the car gets its lever back */
 clear(){const H=this.heel;if(H&&H.c){H.c.wait=0;if(H.c.hs){if(H.c.hs.auto)H.c.hs=null;else H.c.hs.go=1;}}this.heel=null;this.pend=null;this.q=[];this.seq.length=0;this.fx.length=0;this.free=[0,1,2,3,4,5,6,7,8];this.rushTime=0;this.burst=0;this.line=0;this.busy=false;this.tk=1;this.top=0;this.cool=0;this.slideTime=0;this.cornerTime=0;this.preview=null;this.brakeCool=0;this.braking=false;this.sq_=0;this.bk=0;}
 word(k,x,y,s,rot=0,o={}){this.fx.push({c:W_[k],key:k,x,y,s,rot,impact:o.impact||0,travel:o.travel,film:o.film,t:-(o.delay||0),life:o.life||.62,keep:o.keep,f:o.f,at:o.at});}
 add(o){if(!this.free.length)return null;const p={t:-(o.delay||0),life:9,live:.16,seed:(this.k++*37)%101,tile:o.big?0:this.free.shift(),shot:0,flash:.7,...o};this.seq.push(p);return p;}
 drop(){for(const p of this.seq)if(!p.big)this.free.push(p.tile);this.seq.length=0;this.fx=this.fx.filter(q=>q.keep);this.top=this.left=0;}
 at(t,f){this.q.push([this.t+t,f]);this.q.sort((x,y)=>x[0]-y[0]);}
 // ---- the music's pulse: everything lands on it ------------------------------------------------------------------------------
 /** [seconds to the first full beat at least min away, half-beat length] */
 beat(min){const c=this.g&&this.g.clock&&this.g.clock();const h=c?c.h:.1923;let t=c?c.t:.3846;while(t<min)t+=2*h;while(t-2*h>=min)t-=2*h;return[t,h];}
 half(min){const[b,h]=this.beat(0);let t=b%h;while(t<min)t+=h;return[t,h];}
 // ---- places -----------------------------------------------------------------------------------------------------------------
 proj(P){const c=this.v.cam,v=this._pv||(this._pv=new T.Vector4());v.set(P.x,P.y,P.z,1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);return v.w>.02?[v.x/v.w*.5+.5,.5-v.y/v.w*.5]:null;}
 cab(q){const e=this.v.cabin.U.uCab.value.elements;return this.proj({x:e[0]*q[0]+e[4]*q[1]+e[8]*q[2]+e[12],y:e[1]*q[0]+e[5]*q[1]+e[9]*q[2]+e[13],z:e[2]*q[0]+e[6]*q[1]+e[10]*q[2]+e[14]});}
 car(c,x,y,z){return this.proj(local(c,x,y,z));}
 cx(p){return[(p[0]+p[2]+p[4]+p[6])/4,(p[1]+p[3]+p[5]+p[7])/4];}
 /** the four corners of the mirror glass on screen: the rival's eyes look out of it */
 glass(){const m=this._gm||(this._gm=[[-.110,.0245],[.110,.0245],[.110,-.0245],[-.110,-.0245]].map(([x,y])=>new T.Vector3(x,y,.002).applyEuler(new T.Euler(7*Math.PI/180,-19*Math.PI/180,0,'YXZ')).add(new T.Vector3(.300,.128,-.560))));const P=m.map(q=>this.cab([q.x,q.y,q.z]));return P.every(q=>q&&q[0]>-.05&&q[0]<1.05)?P.flat():null;}
 // Reserve the centre for the real gauges, and the bottom for speed and pedals.
 // The short inward edges keep the panel clear of the wheel even on entry.
 nook(g,part){
  const side=part==='R'?1:-1,as=this.asp||2.16;
  // Keep the pedal edges parallel and the cut-ins below the windscreen.
  if(g.cam.mode==='cockpit'&&part!=='dial'){
   const right=Math.min(.808,this.room[1]-.006);
   const poly=side<0?
    [.137,.792, .287,.628, .287,1.035, .137,.947]:
    [.637,.578, right,.675, right-.004,.951, .570,1.025];
   const [x,y]=this.cx(poly);
   return{poly,grow:[x+side*.022,y+.13]};
  }
  const [lo,hi]=this.room,hw=Math.min(.044,.101/as),hh=Math.min(.108,hw*as);
  const x=side<0?Math.max(.145,lo+hw+.005):Math.min(.855,hi-hw-.005);
  // Speed is low on the left. On the right sit three high auxiliary gauges.
  const y=g.cam.mode==='cockpit'?(side>0?.815:.685):.54;
  const poly=[];
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   if(part==='dial')poly.push(x+hw*u,y+hh*v);
   else poly.push(x+hw*(u-side*.075*v),y+hh*(v*(u===side?1:.80)+side*.09*u));
  }
  return{poly,grow:[x,y+.095],round:part==='dial'};
 }
 /** Live cut-ins share the same two positions as the paired shift panels. */
 flash(part,o,w){const g=this.g;this.drop();const p=this.add({...o,...this.nook(g,part)});if(!p)return null;g.emit('ev',{t:'cut',k:o.snd||(w?w[0]:o.kind),w:0});if(w)this.punch(p,w[0],part==='R'?1:-1,.02);return p;}
 // ---- heel and toe while driving ----------------------------------------------------------------------------------------------------
 // It runs in real time, spread over the braking zone, because that is where a driver does it:
 //   brake . . | clutch | neutral | blip , needle . . | clutch | GEAR . . |  the road  | throttle . .
 // The gearbox (or the player's own hand) does each step when its picture is shown, so picture, sound and car are one thing.
 S(part,fn,w,x){
  const hand=FT[fn].set==='hand';
  const p=this.flash(hand?'R':'L',{kind:'set',fn,o:this.heel?this.heel.o:{},snd:w?.[0],...x});
  if(p&&w){
   if(hand&&this.g.cam.mode==='cockpit')p.caption=w[0];
   else this.punch(p,w[0],hand?1:-1,.04);
  }
 }
 punch(p,key,side,delay=0){
  const [x,y]=this.cx(p.poly),size=Math.min(.228,.48/(this.asp||2.16));
  const tall=p.poly[7]>.95||p.poly[5]>.95;
  this.word(key,x+side*.023,tall?(side>0?.49:.561):y-.13,size,-.265*side,{delay,impact:side,life:.38});

 }
 // The tyre noise judders across the outside of the turn. A passing car
 // sweeps the lettering out toward the side occupied by the rival.
 actionWord(g,action,film=false){
  const slide=action==='slide',side=Math.sign(slide?g.src[film?g.rf||0:0].beta:g.src[1].d-g.src[0].d)||1;
  const key=slide?'squeal':'whoosh';
  const travel=slide?'skid':'rush';
  if(!film){
   if(!slide)this.rushTime=.88;
   this.fx=this.fx.filter(w=>!w.travel);
   const car=g.src[0],other=g.src[1];
   const close=other&&Math.abs(car.d-other.d)<3.6;
   if(car.spd>12&&(slide?Math.abs(car.beta)>.32:close)){
    this.burst=.34;
    this.line=.93;
    this.lseed=this.k;
   }
  }
  this.word(key,film?(side>0?.796:.204):.5+side*.278,film?.788:.325,
   film?.325:Math.min(.372,.81/(this.asp||2.16)),side*(slide?-.214:-.155),
   {film,travel,impact:side,keep:!film,delay:film?(slide?.31:.72):.035,life:slide?(film?.93:.71):.45});
  if(action==='pass'){
   this.word('pass',film?(side>0?.18:.82):.5+side*.277,film?.72:.38,film?.28:.171,-side*.19,
    {travel:'stamp',impact:side,keep:!film,delay:film?1.17:.485,life:film?.50:.34});
  }
 }
 gripShift(g,e){
  if(!e.heel&&this.on===2&&g.src[0].spd>9)this.spread(g,'shift',e);
 }
 gate(a,b){const A=q=>q%2?-1:1,B=q=>q<=2?-1:q<=4?0:1;return{a0:A(a),b0:B(a),a1:A(b),b1:B(b)};}
 /** a real braking zone ahead? */
 big(g,c){if(!(c.brk>.25)||c.spd<17||c.gear<3||c.hs||c.shT>0||!g.race.autoGear)return false;const V=g.race.vSafe,L=g.t;let m=99;for(let q=14;q<96;q+=8)m=Math.min(m,L.at(V,c.s+q));return m<c.spd*.68&&m<18.5;}
 /** automatic box: the pictures follow the car, never the other way round. The brake goes down, and from then on every gear the box really drops
  *  brings the next picture: the hand, the toe that blips, the hand again. The engine stays on song and answers the throttle at any moment */
 auto(g,c){this.drop();this.q.length=0;this.heel={c,auto:1,ph:0,t:0,from:c.gear,n:0,qt:0,hand:0,o:this.gate(c.gear,c.gear-1)};this.busy=true;this.n=0;this.S('M','brake',['brake',.22,.33,.150,-.06]);this.cool=11;c.ev.push({t:'hold',from:c.gear,to:c.gear-1,rpm:c.rpm,auto:1});}
 step_(g,e){const H=this.heel;if(!H.n){/* the replay tells this one at length: it looks for the marked gear change */const E=g.rec.ev;for(let i=E.length-1;i>=0&&i>E.length-14;i--)if(E[i].t==='shift'&&!E[i].w){E[i].heel=1;break;}}H.n++;H.qt=0;H.hand=1;H.o=this.gate(e.from??H.c.gear+1,e.to??H.c.gear);if(H.n&1)this.S('R','slam',['gear',-.10,.33,.150,-.05],{live:.2});else this.S('M','toe',['boom',.30,.32,.122,.05],{live:.3});}
 /** the player's own: hold the lever, watch the needle, let go */
 hold(g,e,full){const c=g.src[0];this.drop();this.q.length=0;const H=this.heel={c,hold:1,ph:0,t:0,short:!full,o:this.gate(e.from,e.to)};this.busy=true;this.n=0;const on=f=>()=>{if(this.heel===H&&H.ph===0)f();};const fp=g.cam.mode==='cockpit';const go=()=>{H.go=1;H.gt=0;if(c.hs)c.hs.go=1;};H.hand=1;
  if(!full){H.neu=1;go();if(fp)this.needle(g,1);else this.S('R','yank',['click',-.30,.32,.108,-.08]);}
  else{const[t,h]=this.half(.16);this.S('L','clutch',['stomp',-.30,.32,.112,-.07]);this.at(t,on(()=>{H.neu=1;this.S('R','yank',['click',-.30,.32,.108,-.08]);}));this.at(t+h,on(()=>{go();if(fp)this.needle(g,1);else this.S('M','toe',['boom',.30,.32,.122,.05],{live:.3});}));}// the needle is up from the first revolution: there has to be time to read it
  this.cool=Math.max(this.cool,full?6:3);}
 needle(g,w){const p=this.flash('dial',{kind:'dial',live:9,snd:w?'boom':'needle'},w?['boom']:null);if(p)p.stick=()=>this.nook(g,'dial').poly;}
 /** let go: clutch, and the gear goes home on the next half beat */
 release(g,e){const H=this.heel;if(!H||H.ph)return;H.q=e.q;if(H.short){this.slam(g);return;}H.ph=1;this.q.length=0;const[t]=this.half(.13);this.S('L','clutch2',['stomp',-.30,.32,.116,-.07]);this.at(t,()=>{if(this.heel===H)this.slam(g);});}
 slam(g,own){const H=this.heel,c=H.c;H.ph=1;this.q.length=0;if(own&&c.hs)c.heel(false);c.wait=own?.8:0;this.S('R','slam',['gear',-.10,.33,.158,-.05],{live:.2});if(H.q===2){const fp=g.cam.mode==='cockpit';this.shout('match',.17,fp?{x:.24,y:.39}:{y:.945});}const[,h]=this.beat(0);const[t]=this.half(h*1.6);this.at(t,()=>{if(this.heel!==H)return;H.ph=2;H.wait=2.2;this.drop();});}
 gas(g){const H=this.heel;if(!H||H.ph===3)return;H.ph=3;const c=H.c;this.S('M','gas',['roar',.10,.33,.168,-.05]);if(g.cam.mode!=='cockpit')this.word('roar',.5,.93,.170,-.04,{life:.7,keep:1,at:()=>{const p=this.car(c,-2.35,.10,-.25);return p&&[p[0],Math.min(.935,p[1]+.055)];}});this.line=.42;this.lseed=this.k;const[t]=this.half(.34);this.at(t,()=>{if(this.heel===H)this.heel=null;this.drop();});}
 /** a short caption low in the picture: under the car, or on the dash */
 shout(k,s,o={}){const fp=this.g.cam.mode==='cockpit';this.word(k,o.x??(fp||this.room[1]>.9?.5:.425),o.y??(fp?.90:.905),s*(2.164/(this.asp||2.164)),-.03,{life:.95,delay:.04,keep:1,...o});}
 quit(){const H=this.heel;if(H&&H.auto&&!H.neu)this.cool=.6;if(H&&H.c){const c=H.c;c.wait=0;if(c.hs){if(c.hs.auto){c.hs.go=1;c.heel&&c.heel(false);}else c.hs.go=1;}}this.heel=null;this.pend=null;this.q.length=0;this.drop();this.busy=false;}
 /** eyes: a narrow strip where the gap reading is, or, once he is behind you, in your mirror */
 eyes(g,row,sec,mirror){if(this.busy)return;this.drop();const G=mirror&&g.cam.mode==='cockpit'?this.glass():null;const p=this.add({kind:'eyes',row,poly:G||[.372,.016,.632,.010,.628,.128,.376,.134]});if(!p)return;p.thin=1;this.top=G?0:1;const[t]=this.beat(sec);this.at(t,()=>this.drop());}
 // Each cut keeps the preceding tile as a held drawing. New panels
 // enter from the bleed and peel away in reverse order.
 spread(g,action,e={}){
  const film=g.state==='replay',pass=action==='pass'||action==='passed';
  const f=pass?Number(action==='passed'):film?g.rf||0:0,c=g.src[f],other=g.src[1-f];
  if(action==='shift'&&!film&&this.seq.length===1&&(this.seq[0].fn==='brake'||this.seq[0].leadFoot)&&!this.heel)this.drop();
  if(action==='finish'&&film&&!this.heel)this.clear();
  if(this.busy||this.heel||this.pend||this.seq.length||this.q.length)return false;
  if(action!=='finish'&&!(pass&&film)&&this.cool>0)return false;
  const shift=action==='shift',slide=action==='slide',finish=action==='finish';
  const corner=action==='corner';
  const s=corner?Math.sign(c.ay)||1:slide?Math.sign(c.beta)||1:Math.sign(other.d-c.d)||1;
  const eye={kind:'eyes',row:f?1:2};
  const wheel=!film&&{kind:'car',on:f,cam:WHEEL(g,c,s),live:.18};
  const clutch={kind:'set',fn:'pedals',o:{duration:film?.58:.38,down:e.dir<0},live:film?.58:.38};
  const stick={kind:'set',fn:'selector',o:{...this.gate(e.from||2,e.to||3),duration:film?.49:.45},live:film?.58:.51};
  const front=!film&&{kind:'car',on:f,cam:ROOM(g,c,{x:3.25,y:.43,z:1.12*s,tx:1.85,ty:.54,tz:.34*s,fov:31,roll:.09*s}),live:.24};
  const main={kind:'car',on:f,frame:true,dual:pass,drift:slide};
  // Signed sweep distinguishes curved skid marks from straight pass lines.
  if(slide||corner||pass)main.sweep=s*(pass?2:1);
  const seated=shift&&!film&&g.cam.mode==='cockpit';
  const life=film?(corner?1.12:shift?1.42:pass?1.81:1.53):seated?.45:.82;

  const put=(o,poly,dx,dy,delay,ink)=>this.add({...o,poly,delay,ink,entry:[dx,dy],end:life-delay*1.32});
  if(film){
   if(shift){
    const foot=put(clutch,[-.02,.05,.69,.01,.55,.92,-.02,1],-.55,0,0,-1);
    foot.end=.56;
    this.word(e.dir<0?'brake':'stomp',.32,.68,.26,.13,{impact:-1,delay:.09,life:.43});
    this.at(.56,()=>{
     if(!this.seq.includes(foot))return;
     this.drop();
     const hand=put(stick,[.37,.02,1.02,.02,1.02,.86,.26,.99],.77,0,0,1);
     hand.end=life-.56;
     put(eye,[-.01,.72,.405,.58,.35,.96,-.01,1],0,.48,.12,1);
     this.word('gear',.68,.72,.32,-.095,{impact:1,delay:.37,life:.44});
    });
   }else{
    // The main frame and the inset share the exact replay exposure and pose.
    put(main,[0,0,1,0,1,1,0,1],0,0,0,0);
    const detail={kind:'car',on:f,frame:true,detail:true};
    if(((slide||corner)&&s<0)||(pass&&s>0)){
     put(detail,[-.01,.01,.32,-.02,.27,.29,-.01,.35],-.4,0,.12,0);
     put(eye,[.67,.01,1.01,-.02,1.01,.20,.62,.26],0,-.32,.23,1);
    }else{
     put(detail,[.68,-.02,1.01,.01,1.01,.35,.73,.29],.4,0,.12,0);
     put(eye,[-.01,-.02,.33,.01,.38,.26,-.01,.20],0,-.32,.23,-1);
    }
   }
   this.tk=corner?.73:pass?.76:shift?.54:.34;
   this.busy=true;
  }else{
   // Keep the road centre, touch pedals and steering buttons unobstructed.
   const left=this.nook(g,'L').poly,right=this.nook(g,'R').poly;
   if(shift){
    if(seated){
     const hand=put(stick,right,0,.105,0,1);
     hand.caption='gear';
    }else{
     const foot=put(clutch,left,0,.14,0,-1);
     foot.end=.32;
     this.punch(foot,e.dir<0?'brake':'stomp',-1,.035);
     this.at(.32,()=>{
      if(!this.seq.includes(foot))return;
      this.drop();
      const hand=put(stick,right,0,.105,0,1);
      hand.end=life-.32;
      this.punch(hand,'gear',1,.27);
     });
    }
   }else put(slide?wheel:front,s>0?right:left,0,.14,0,s);
   if(!shift&&this.on===2)put(eye,[.174,.012,.408,.012,.388,.134,.155,.16],0,-.20,.1,-1);
  }
  if(slide||pass)this.actionWord(g,action,film);
  else if(finish)this.word('win',.68,.72,.32,-.095,{delay:.31,life:life-.24});
  this.line=film?.96:Math.max(this.line,.62);this.lseed=this.k;
  this.cool=film?(shift?4:6):3.5;
  this.at(life,()=>{if(this.seq.some(p=>p.entry))this.drop();if(film){this.busy=false;this.tk=1;}});
  return true;
 }
 evPlay(e,g){const c=g.src[0],H=this.heel;if((e.t==='pass'||e.t==='passed')&&this.spread(g,e.t))return;
  if(!e.w&&e.t==='shift'&&!e.heel&&this.on===2&&c.spd>9){
   if(g.cam.mode!=='cockpit')this.gripShift(g,e);
   else if(!this.busy&&!H&&!this.pend&&this.cool<=0&&!this.seq.length&&!this.q.length){
    // The foot moves while the hand is reaching. gripShift removes this
    // inset and its lettering on contact, even after a delayed regrip.
    const foot=this.add({kind:'set',fn:'pedals',o:{duration:.32,down:e.dir<0},
     ...this.nook(g,'L'),live:.32,leadFoot:true,entry:[0,.08],ink:-1,end:.48});
    this.punch(foot,e.dir<0?'brake':'stomp',-1,.025);
   }
  }
  if(e.t==='pass'||e.t==='passed'){
   this.actionWord(g,e.t);this.line=Math.max(this.line,.55);this.lseed=this.k;
   if(!this.seq.length)this.eyes(g,e.t==='pass'?2:1,.85,e.t==='pass');
   return;
  }
  if(e.t==='crack'){this.eyes(g,2,.8);return;}if(e.w)return;
  if(e.t==='hold'){e.mute=1;if(H&&H.auto&&H.ph===0)return;if(H)this.quit();const full=this.cool<=0;if(c.hs&&full)c.hs.go=0;this.pend={from:e.from,to:e.to,t:0,full};}
  else if(e.t==='shift'&&e.dir<0&&H&&H.auto){if(H.ph===0)this.step_(g,{from:c.shFrom,to:c.shTo});}
  else if(e.t==='shift'&&e.dir<0){this.pend=null;if(H&&H.ph<2){e.mute=1;if(H.hold&&H.ph===0){if(!e.heel)H.short=1;this.release(g,e);}}}
  else if(e.t==='engage'){if(H&&H.ph<2)e.mute=1;}
  else if(e.t==='follow'){if(H)H.gas=1;}
  else if(e.t==='wall'&&e.v>2.5){if(H)this.quit();}
  else if(e.t==='gutin'&&c.spd>12&&this.hk<=0){this.hk=9;const s=c.hookSide||-1;if(!this.busy&&(s<0||g.cam.mode==='cockpit')){this.flash(s<0?'L':'R',{kind:'car',on:0,cam:WHEEL(g,c,s),live:.24},['drop',.0,.33,.150,.05]);const[t]=this.half(.5);this.at(t,()=>{if(!this.heel)this.drop();});}else this.word('drop',.5,.8,.15,.05,{life:.6,keep:1,at:()=>this.car(c,1.2,.1,.95*s)});}}
 stepPlay(dt,g){const c=g.src[0];this.hk=Math.max(0,(this.hk||0)-dt);this.sq_=Math.max(0,(this.sq_||0)-dt);
  this.bk=c.brk>.25&&c.thr<.1?(this.bk||0)+dt:0;if(this.on===2&&this.bk>.05&&!this.heel&&!this.pend&&this.cool<=0&&this.big(g,c))this.auto(g,c);
  // Short, independent brake inset. Yield immediately to a shift or a full sequence.
  this.brakeCool=Math.max(0,(this.brakeCool||0)-dt);
  if(c.brk<.28)this.braking=false;
  if(this.on===2&&!this.braking&&c.brk>.58&&c.spd>9&&!this.brakeCool&&!this.heel&&!this.pend&&!this.seq.length&&!this.q.length){
   this.braking=true;this.brakeCool=3;
   const p=this.add({kind:'set',fn:'brake',...this.nook(g,'L'),live:.22,entry:[0,.14],ink:-1,end:.55});
   this.punch(p,'brake',-1,.07);
  }
  if(c.driftT>.24&&Math.abs(c.beta)>.26&&c.spd>9&&this.sq_<=0){
   this.sq_=4;
   if(!this.spread(g,'slide'))this.actionWord(g,'slide');
  }
  // he is right on your bumper: his eyes are in the mirror for a moment
  {const r=g.src[1],gap=c.s-r.s;this.nr=gap>2.5&&gap<9?(this.nr||0)+dt:0;this.mrT=Math.max(0,(this.mrT||0)-dt);if(this.nr>1.4&&this.mrT<=0&&g.cam.mode==='cockpit'&&!this.busy&&!this.seq.length&&this.glass()){this.mrT=22;this.eyes(g,1,.7,1);}}
  if(this.pend){const P=this.pend;P.t+=dt;if(!c.hs)this.pend=null;else if(P.t>.11){this.pend=null;c.hs.go=0;c.hs.tb=0;this.hold(g,P,P.full);}}
  const H=this.heel;if(!H)return;H.t+=dt;if(H.go)H.gt=(H.gt||0)+dt;
  if(H.ph===0){if(H.hold&&!c.hs&&H.t>.12&&!(c.shT>0))this.release(g,{q:1});
   // back on the power early: nobody waits for a comic
   if(H.auto){H.qt+=dt;if(c.thr>.35&&c.brk<.08){if(H.n)this.gas(g);else this.quit();}else if(H.qt>(H.n?.55:.95)){if(this.seq.length)this.drop();H.hand=0;this.busy=false;if(H.qt>3.4)this.heel=null;}}}
  else if(H.ph===2){H.wait-=dt;if(H.gas||c.thr>.3&&c.brk<.1)this.gas(g);else if(H.wait<0)this.heel=null;}}
 // ===== film: intro, finish, replay. Nobody is steering, so here the page may take the whole screen =======================================
 static PAGE=[-.03,-.04,1.03,-.04,1.03,1.04,-.03,1.04];
 page(o,w){const g=this.g;this.drop();const p=this.add({...o,poly:o.poly||Panels.PAGE,big:o.poly?0:1});g.emit('ev',{t:'cut',k:o.snd||(w?w[0]:o.kind),w:0});if(w)this.word(w[0],w[1],w[2],w[3],w[4]||0,{life:9,delay:.02});return p;}
 F(fn,w,x){return this.page({kind:'set',live:.38,fn,o:this.heel?this.heel.o:{},...x},w);}
 filmHeel(g,e){const f=g.rf||0,c=g.src[f];if(this.busy||this.cool>0)return false;let t1=0;const R=g.pl.R.ev;for(let i=g.pl.ei;i<R.length;i++)if(R[i].t==='shift'&&(R[i].w||0)===f&&R[i].heel){t1=R[i].f/60;this.dt_=R[i].rpm/(1+(R[i].err||0));break;}if(!t1)return false;
  this.drop();this.q.length=0;this.busy=true;const H=this.heel={c,rep:1,ph:0,t:0,t1,o:this.gate(e.from,e.to)};this.tk=.03;const on=k=>()=>{if(this.heel===H&&H.ph===0)k();};const[b,h]=this.beat(.34);
  this.F('brake',['brake',.66,.74,.46,-.06]);this.at(b,on(()=>this.F('clutch',['stomp',.24,.72,.36,-.07])));this.at(b+2*h,on(()=>this.F('yank',['click',.26,.70,.32,-.08])));this.at(b+4*h,on(()=>{H.go=1;this.F('toe',['boom',.76,.70,.36,.05]);}));
  this.at(b+5*h,on(()=>{const as=this.asp||2.16;this.page({kind:'dial',live:9,snd:'needle',poly:Panels.PAGE.slice(),page:1});this.word('rev',.20,.78,.30,-.10,{life:9,f:()=>{const u=cl(c.rpm/Math.max(1000,this.dt_||6000),0,1.1);return .4+.8*u*u+.03*u*Math.sin(this.t*90);}});}));H.end=this.t+b+8*h;this.at(b+8*h+.6,on(()=>this.filmSlam(g,{q:1})));this.cool=13;return true;}
 filmSlam(g,e){const H=this.heel;if(!H||H.ph)return;H.ph=1;this.q.length=0;this.tk=.10;const[b,h]=this.beat(.30);this.F('clutch2',['stomp',.24,.72,.38,-.07],{live:.5});if(b-h>.10)this.at(b-h,()=>{const p=this.seq[0];if(p){p.lt=.03;p.t=.03;p.flash=.5;for(const w of this.fx)if(!w.keep)w.t=0;g.emit('ev',{t:'cut',k:'stomp',w:0});}});
  this.at(b,()=>{this.F('slam',['gear',.36,.74,.50,-.05],{live:.22});if(e.q===2)this.word('match',.70,.24,.34,-.03,{life:1.2,delay:.10,keep:1});});this.at(b+3*h,()=>{H.ph=2;H.wait=2.6;this.tk=1;this.drop();this.line=.7;this.lseed=this.k;});}
 filmGas(g){const H=this.heel;if(!H||H.ph===3)return;H.ph=3;this.tk=.25;this.F('gas',['roar',.60,.74,.54,-.05]);const[b]=this.beat(.40);this.at(b,()=>{this.drop();this.tk=1;this.word('roar',.5,.24,.46,-.03,{life:.9,keep:1});this.heel=null;this.busy=false;this.line=.9;this.lseed=this.k;});}
 filmShot(g,steps,cool){if(this.busy||this.cool>0)return;this.drop();this.q.length=0;this.busy=true;this.tk=.22;const[b,h]=this.beat(.3);let t=0;steps.forEach(([k,f],i)=>{if(i)this.at(t,f);else f();t+=i?k*h:b+(k-2)*h;});this.at(t,()=>{this.drop();this.busy=false;this.tk=1;this.line=.7;this.lseed=this.k;});this.cool=cool;return t;}
 /** both cars from low in front: the lens stands ahead of whoever leads */
 band(row,y=.26){return this.page({kind:'eyes',row,poly:[-.02,y,1.02,y-.06,1.02,y+.46,-.02,y+.52]});}
 evFilm(e,g){const f=g.rf||0,c=g.src[f],o=1-f,H=this.heel;if(!c)return;
  if(e.t==='pass'||e.t==='passed'||e.t==='finish'){
   if(e!==this.preview)this.spread(g,e.t);
   this.preview=null;return;
  }
  if((e.w||0)===f&&e.t==='shift'&&!e.heel&&c.spd>9)this.spread(g,'shift',e);
  if(e.t==='crack'){this.filmShot(g,[[4,()=>this.band(2)]],7);return;}
  if((e.w||0)!==f)return;if(e.t==='hold')this.filmHeel(g,e)&&(e.mute=1);else if(e.t==='shift'&&e.heel){if(H&&H.ph===0){e.mute=1;this.filmSlam(g,e);}}else if(e.t==='engage'){if(H&&H.ph<2)e.mute=1;}else if(e.t==='follow'){if(H)H.gas=1;}
  else if(e.t==='gutin'&&c.spd>12)this.filmShot(g,[[5,()=>this.page({kind:'car',on:f,frame:true,poly:Panels.PAGE.slice()},['drop',.70,.74,.42,.05])]],12);}
 stepFilm(dt,g){const q=g.src[g.rf||0];// Replays record slip angle, not the simulation's drift timer.
  // Start while the overtaking car is still behind. The event is recorded
  // after the lead has already been held for 180 ms.
  if(!this.busy&&g.pl&&!this.heel){
   const {ei,R,t}=g.pl;
   for(let i=ei;i<R.ev.length&&R.ev[i].f/60-t<.63;i++){
    const e=R.ev[i];
    if(e.t!=='pass'&&e.t!=='passed')continue;
    if(e!==this.preview&&this.spread(g,e.t))this.preview=e;
    break;
   }
  }
  // A gripped bend also deserves a drawing. Require sustained lateral
  // acceleration and steering, and leave the next cut free for a pass.
  const turn=q.spd>10&&Math.abs(q.ay)>4.8&&Math.abs(q.steerA)>.035&&Math.abs(q.beta)<.20;
  this.cornerTime=turn?(this.cornerTime||0)+dt:0;
  if(this.cornerTime>.32&&!this.busy&&this.cool<=0){
   const pl=g.pl;
   let imminent=false;
   if(pl)for(let i=pl.ei;i<pl.R.ev.length&&pl.R.ev[i].f/60-pl.t<1.55;i++){
    if(['pass','passed','finish'].includes(pl.R.ev[i].t)){imminent=true;break;}
   }
   if(!imminent&&this.spread(g,'corner'))this.cornerTime=0;
  }
  this.slideTime=Math.abs(q.beta)>.26&&q.spd>9?(this.slideTime||0)+dt:0;
  if(this.slideTime>.22&&this.spread(g,'slide'))this.slideTime=0;
  const H=this.heel;if(!H)return;H.t+=dt;if(H.ph===0&&H.go)this.tk=cl(Math.max(.004,H.t1-g.pl.t)/Math.max(.02,H.end-this.t),.04,1.7);if(H.ph===2){H.wait-=dt;if((H.gas||q.thr>.3&&q.brk<.1)&&!H.due){H.due=1;const[t]=this.half(.02);this.at(t,()=>this.filmGas(g));}else if(H.wait<0&&!H.due){this.heel=null;this.busy=false;}}}
 /** eye to eye before the lights go out: first theirs, then yours */
 vs(g){
  this.g=g;if(this.on<0)return;this.clear();
  // Opposing glances meet on the diagonal before the cut to the grid.
  const left=[-.04,.18,.59,.10,.45,.87,-.04,.94];
  const right=[.59,.10,1.04,.04,1.04,.80,.45,.87];
  this.add({kind:'eyes',row:1,duel:-1,poly:left});
  g.emit('ev',{t:'cut',k:'whoosh',w:0});
  this.at(.46,()=>{
   this.add({kind:'eyes',row:0,duel:1,poly:right});
   g.emit('ev',{t:'cut',k:'boom',w:0});
   this.line=.66;this.lseed=this.k;
  });
  this.at(1.72,()=>this.drop());
 }
 finish(g){this.g=g;this.clear();if(this.on>=0)this.word('win',.75,.27,.36,-.05,{life:1.6,delay:.1,keep:1});}
 /** on: 2 every big braking zone, 1 only what the player does himself, 0 films only, -1 off */
 ev(e,g){this.g=g;if(g.state==='race'){if(this.on>0)this.evPlay(e,g);}else if(g.state==='replay'&&this.on>=0)this.evFilm(e,g);}
 step(dt,g){this.g=g;this.t+=dt;this.cool-=dt;if(!g.src[0])return;if(g.state==='race'){if(this.on>0)this.stepPlay(dt,g);}else if(g.state==='replay'&&this.on>=0)this.stepFilm(dt,g);
  if(this.seq.length===1&&(this.seq[0].fn==='brake'||this.seq[0].leadFoot)&&this.seq[0].t>=this.seq[0].end)this.drop();
  while(this.q.length&&this.q[0][0]<=this.t){const w=this.q.shift();w[1]();}
  for(const p of this.seq){p.t+=dt;p.lt=(p.lt??(-(p.delay||0)))+dt;p.flash*=Math.exp(-dt*26);}for(const w of this.fx)w.t+=dt;this.fx=this.fx.filter(w=>w.t<w.life+.1);this.rushTime=Math.max(0,this.rushTime-dt);this.burst=Math.max(0,this.burst-dt);this.line=Math.max(0,this.line-dt*1.15);if(!this.seq.length&&!this.q.length&&!this.heel)this.busy=false;}
 /** the clock. Driving runs in real time; only the player's own rev match gets a little room to read the needle. */
 time(g){if(g.state==='replay')return this.on>=0?this.tk??1:1;if(g.state!=='race'||this.on<1)return 1;const H=this.heel;return H&&H.hold&&H.ph===0&&H.go&&(H.gt||0)<1.5?(g.S.mode==='expert'?.70:.50):1;}
 covers(){return this.seq.some(p=>p.poly===Panels.PAGE||p.page);}
 // Project the inside of the bend in the current replay lens, so reverse
 // and aerial shots put the long brush trails on the correct side.
 bendInk(g,main,aspect){
  const car=g.src[main.on],road=g.t;
  if(Math.abs(main.sweep)!==1||!road?.pos||!road.th_)return null;
  const delta=road.th_(car.s+9)-road.th_(car.s-3);
  const side=Math.abs(delta)>.02?Math.sign(delta):Math.sign(car.ay)||main.sweep;
  const lens=this.v.cam;
  const a=(this.arcA??=new T.Vector3()).set(car.x,car.y,car.z).project(lens);
  const inner=road.pos(car.s,car.d+side,car.zcg,this.arcRoad??={});
  const b=(this.arcB??=new T.Vector3()).copy(inner).project(lens);
  const dx=(b.x-a.x)*aspect,dy=b.y-a.y;
  const len=Math.hypot(dx,dy);
  const visible=!g.rin&&len>.001&&Math.abs(a.z)<1&&Math.abs(a.x)<1&&Math.abs(a.y)<1;
  const radius=cl(1.15-Math.abs(delta)*1.5,.56,1.10);
  const x=visible?a.x*.5*aspect+dx/len*radius:side*.92;
  const y=visible?a.y*.5+dy/len*radius:.16;
  return (this.arc??=new T.Vector4()).set(x,y,radius,main.t*(.45+cl(car.spd/48,0,1)));
 }
 // The view just rendered the world into post.rt. Ink it once per frame,
 // before post-processing and the HUD. Never freeze it on a camera cut.
 replayFrame(g){
  const main=this.seq.find(p=>p.frame&&!p.detail&&p.t>=0);
  if(!main)return;
  const {rt,U}=this.v.post;
  main.arc=this.bendInk(g,main,rt.width/rt.height);
  // Project the direction of travel into this lens for side-on passes.
  const c=g.src[main.on],heading=c.vh??c.psi;
  const dir=(this.travelAxis??=new T.Vector3()).set(Math.cos(heading),0,Math.sin(heading)).transformDirection(this.v.cam.matrixWorldInverse);
  const n=Math.hypot(dir.x,dir.y);
  const power=main.sweep&&g.o?.mb!==0?sm(0,.10,main.t)*(1-sm(main.end-.18,main.end,main.t))*(main.dual||main.drift?1:.55):0;
  main.flow=(this.flow??=new T.Vector4()).set(n>.18?dir.x/n:1,n>.18?dir.y/n:0,power,main.t);
  this.M.tile(main.tile,{scene:true,exp:U.expo.value,line:1,arc:main.arc,flow:main.flow},rt);
  main.shot++;
  main.aspect=rt.width/rt.height;
  const inset=this.seq.find(p=>p.detail&&p.t>=0);
  if(!inset)return;
  inset.hidden=true;
  for(const i of [inset.on,1-inset.on]){
   const c=g.src[i];
   if(!c||c.vis===false||(g.rin&&i===(g.rf||0)))continue;
   const pt=(this.projected??=new T.Vector3()).set(c.x,c.y+.14,c.z).project(this.v.cam);
   if(!Number.isFinite(pt.x+pt.y+pt.z)||Math.abs(pt.x)>.98||Math.abs(pt.y)>.96||Math.abs(pt.z)>1)continue;
   // Keep the crop on the projected body, with more road around close shots.
   const depth=-(this.depthPoint??=new T.Vector3()).set(c.x,c.y,c.z).applyMatrix4(this.v.cam.matrixWorldInverse).z;
   inset.zoom=cl(depth*.18,1.85,3.6);
   const limit=.5-.5/inset.zoom;
   inset.source=main.tile;
   inset.aspect=main.aspect;
   inset.pan=[cl(pt.x*.5,-limit,limit),cl(pt.y*.5,-limit,limit)];
   inset.hidden=false;
   inset.shot++;
   break;
  }
 }
 tiles(g){if(g.state==='replay')this.replayFrame(g);
  let best=null,bs=-1;for(const p of this.seq){if(p.frame||p.t<0||p.kind==='dial')continue;const hand=g.state==='race'&&g.cam.mode==='cockpit'&&FT[p.fn]?.set==='hand';
   p.hidden=hand&&this.v.cabin.reach<.93;
   if(p.hidden)continue;
   if(hand&&p.caption&&(p.fn==='yank'||g.lev[0].move?.time>=.162)){
    this.punch(p,p.caption,1);p.caption=null;p.hit=p.t;
   }
   const need=hand||!p.shot||(p.lt<p.live+.02);if(!need)continue;const s=p.hit===p.t?200:p.shot?this.t-p.updated:100-p.t;if(s>bs){bs=s;best=p;}}if(!best)return;const p=best,M=this.M;p.updated=this.t;p.shot++;
  if(p.kind==='set'){const S=FT[p.fn];Object.assign(M.D,{brk:0,clu:0,gas:0,roll:0,rf:0,lf:0,a:0,b:0},S.D(Math.max(p.lt,.001),p.o||{}));if(S.set==='hand'&&g.state==='race'&&g.cam.mode==='cockpit'){
    M.D.a=g.lev[0].a;M.D.b=g.lev[0].b;
   }
   const c0=S.c(cl(p.lt/p.live,0,1));
   // A portrait crop needs a wider shot to keep the hand and lever together.
   if(S.set==='hand'){
    // Left-hand drive. Look down and right from behind the lever.
    // The arm enters from below. Keep the gate stationary as the hand moves.
    c0.p=[-.365,.625,.38];
    c0.q=[-.033,.181,-.012];
    c0.L=[-.48,.84,.27];
    c0.roll=0;
    c0.fov=36;
   }else if(g.state==='race'&&g.cam.mode==='cockpit')c0.fov*=1.27;
   const ink={exp:S.set==='feet'?1.3:1.15};if(p.big){c0.fov*=.86;M.shoot(S.set,c0,{big:1});M.page(ink);}else{M.shoot(S.set,c0);M.tile(p.tile,ink);}p.bg=S.bg;}
  else if(p.kind==='car'){const v=this.v,c=g.src[p.on||0],C=p.cam,k=this.pc;
   const P=local(c,C.x,C.y,C.z),Q=local(c,C.tx,C.ty,C.tz);k.position.set(P.x,P.y-c.zcg*0,P.z);k.up.set(0,1,0);k.lookAt(Q.x,Q.y,Q.z);if(C.roll)k.rotateZ(C.roll);k.fov=C.fov*(g.state==='race'&&g.cam.mode==='cockpit'?1.65:1);const rt=p.big?M.bigRT():M.rt;k.aspect=rt.width/rt.height;k.updateProjectionMatrix();k.updateMatrixWorld();k.matrixWorldInverse.copy(k.matrixWorld).invert();const r=v.r,sh=v.sh;// studio light, whatever the hour: ink needs a clear lit side and a clear dark side
   const S=this.sv||(this.sv={d:new T.Vector3(),c:new T.Vector3(),h:Array.from({length:9},()=>new T.Vector3())});S.d.copy(sh.uSunDir.value);S.c.copy(sh.uSunCol.value);S.n=sh.uNight.value;sh.uSH.value.forEach((q,i)=>S.h[i].copy(q));const e=k.matrixWorld.elements,sd=C.lx||.55;sh.uSunDir.value.set(e[0]*sd+e[8]*.45,.95,e[2]*sd+e[10]*.45).normalize();sh.uSunCol.value.set(3.4,3.4,3.4);sh.uNight.value=0;sh.uSH.value.forEach((q,i)=>q.setScalar(i===0?1.5:i===1?.55:0));const w=v.cars.map(q=>{const o=q.u.uOpt.value.w;q.u.uOpt.value.w=1;return o;});
   r.setRenderTarget(rt);r.setClearColor(0,1/9000);r.clear(true,true,false);r.render(v.scene,k);
   sh.uSunDir.value.copy(S.d);sh.uSunCol.value.copy(S.c);sh.uNight.value=S.n;sh.uSH.value.forEach((q,i)=>q.copy(S.h[i]));v.cars.forEach((q,i)=>q.u.uOpt.value.w=w[i]);if(p.big)M.page({exp:.62,line:1.2,dot:6});else M.tile(p.tile,{exp:g.state==='race'?1.15:.62,line:1.1,dot:5});p.bg=p.bg||[2,.5,.5,.08];}
  else if(p.kind==='eyes'){const r=this.v.r;this.cp.uniforms.rc.value.set(0,p.row/3,1,1/3);M.atlas.viewport.set((p.tile%3)*704,Math.floor(p.tile/3)*512,704,512);M.atlas.scissor.copy(M.atlas.viewport);M.atlas.scissorTest=true;r.setRenderTarget(M.atlas);r.render(this.cs,M.qc);p.wide=1;p.lt=99;p.shot=1;}}
 draw(g,w,h){const r=this.v.r,M=this.M;this.asp=w/h;if(this.line>.02){this.lm.uniforms.k.value.set(cl(this.line,0,1),(this.lseed||0)+Math.floor(this.t*14),.5,.52);this.lm.uniforms.asp.value=w/h;r.setRenderTarget(null);const lb=(g.post&&g.post.lb||0)*h;if(lb>1){r.setScissorTest(true);r.setScissor(0,lb,w,h-2*lb);}r.render(this.ls,M.qc);if(lb>1)r.setScissorTest(false);}
  const L=[];const c=g.src[g.state==='replay'?g.rf||0:0];const u=h/390;for(const p of this.seq){if(p.hidden||p.t<0||(!p.shot&&p.kind!=='dial'))continue;if(p.stick)p.poly=p.stick();const q=eo(p.t/.09);const P=p.poly,[cx,cy]=this.cx(P);const ox=0,oy=0;const gr=p.grow,z=(gr?.45+.55*back(p.t/.13):1+.16*(1-q))+.018*Math.min(1,p.t/.5);const e1=gr?1-q:0,mx=cx+(gr?(gr[0]-cx)*e1:0),my=cy+(gr?(gr[1]-cy)*e1:0);const poly=P.map((v,i)=>i&1?((v-cy)*z+my)*h:((v-cx)*z+mx)*w);
   const it={sweep:p.arc||p.flow?.z?0:p.sweep,age:p.t,tile:p.tile,big:p.big,round:p.round,poly,bg:p.bg,seed:p.seed+Math.floor(this.t*12)%3*(p.lt<p.live?1:0),flash:cl(p.flash*.9,0,1),zoom:p.wide?1:1+.05*cl(p.t,0,1),wide:p.wide};if(p.wide){
     const start=p.duel?(p.row===1?.72:.41):p.entry?.255:.31;
     const age=p.t-start;
     it.row=p.row;
     it.blink=p.end<start+.29?0:sm(0,.064,age)*(1-sm(.10,.205,age));
     const punch=1-Math.exp(-p.t*12);
     const dir=p.duel||(p.row===1?-1:1);
     it.zoom=1.02+.15*punch+.12*cl(p.t,0,1);
     it.pan=[dir*(p.duel?.16:.045)*punch,-.032*punch];
     it.accent=dir;
     if(p.duel){
       const slide=(1-eo(p.t/.21))*dir;
       it.poly=poly.map((v,i)=>i%2?v:v+slide*w*.63);
       it.fr=4*u;
     }
   }else if(!p.round&&!p.big&&!p.stick){
     it.zoom+=.13*Math.exp(-p.t*14);
     it.pan=[.045*Math.exp(-p.t*10),0];
   }
   if(p.entry){
    const travel=1-eo(p.t/.18)+sm(p.end-.14,p.end,p.t);
    it.poly=poly.map((v,i)=>v+travel*(i%2?h*p.entry[1]:w*p.entry[0]));
    it.fr=3.2*u;it.gut=4*u;it.accent=g.state==='race'&&p.ink>0?0:p.ink;
    it.zoom+=.11*sm(0,p.end,p.t);
   }
   if(p.frame){
    it.aspect=p.aspect;
    it.tile=p.source??p.tile;
    it.zoom=p.zoom||1;
    it.pan=p.pan||[0,0];
    it.alpha=sm(0,.085,p.t)*(p.end?1-sm(p.end-.14,p.end,p.t):1);
    it.flash=0;
    if(!p.detail)it.poly=[0,0,w,0,w,h,0,h];
   }
   if(p.fn==='selector'){
    const hit=Math.max(0,p.t-(p.hit??p.o.duration*.77));
    it.pan[1]+=.038*Math.sin(hit*92)*Math.exp(-hit*28);
   }
   if(p.tail){const q3=p.tail();if(q3)it.tail=[q3[0]*w,q3[1]*h];}if(p.kind==='dial'){const s=c.sp.eng;it.dial={rpm:c.rpm,max:Math.ceil((s.lim+400)/1000)*1000,red:s.red,tgt:c.hs?c.hs.tg:this.heel?this.dt_||0:0};if(c.hs&&c.hs.tg)this.dt_=c.hs.tg;}L.push(it);}
  if(L.length){r.setRenderTarget(null);const s=this.seq[0]&&(this.seq[0].big||g.state!=='race')?1:.62;M.draw(L,w,h,2.6*u*s,3.2*u*s);}
  let i=0;for(const f of this.fx){if(f.t<0||f.t>f.life||i>=8)continue;const q=this.sq[i++];q.visible=true;if(f.at){const P=f.at();if(P){f.x=P[0];f.y=P[1];}}const hit=f.impact,decay=Math.exp(-f.t*14),wave=Math.sin(61*f.t)*decay;
   q.material.uniforms.impact.value=hit;
   const skid=f.travel==='skid',rush=f.travel==='rush',u=f.t/f.life;
   const shake=skid?Math.sin(f.t*93)*(1-u):0;
   const brush=this.inkWords[f.travel||f.key];
   q.material.uniforms.t.value=brush||this.sfxT;
   q.material.uniforms.sweep.value.set(brush?(f.film?-1:1):0,skid||rush?u:1);
   const stretch=rush?1+.105*Math.sin(Math.PI*u):1+.08*shake;
   const k=hit?1+(f.travel?.32:.17)*decay+.15*wave:
    f.t<.08?1.75-.75*(f.t/.08):1+.02*Math.sin(f.t*70)*Math.exp(-f.t*5);
   let S=f.s*w*k*(f.f?f.f():1)*stretch,Hh=S/stretch*(brush?(f.film?.385:.346):.5)*(hit?1+.24*wave:1);
   const a=f.rot+.053*shake+(hit?hit*.14*wave:(f.t<.08?.12*(1-f.t/.08):0)),cs=Math.cos(a),sn=Math.sin(a);const A=q.geometry.attributes.position.array,V=q.geometry.attributes.uv.array;
   let x=(f.x+hit*((f.travel?.014:.006)*wave+(rush?.082*eo(u)-.053:0)))*w,y=(f.y+.013*shake+(rush?.056*(u-.5):0)+Math.abs(hit)*.026*wave)*h;
   if(g.state==='replay')[x,y,S,Hh]=fitReplayWord(x,y,S,Hh,cs,sn,w,h);
   [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].forEach(([e,d],j)=>{const px=e*S,py=d*Hh;A[j*3]=x+px*cs-py*sn;A[j*3+1]=y+px*sn+py*cs;V[j*2]=brush?e+.5:((f.c%4)+(e+.5))/4;V[j*2+1]=brush?d+.5:(Math.floor(f.c/4)+(d+.5))/5;});q.geometry.attributes.position.needsUpdate=true;q.geometry.attributes.uv.needsUpdate=true;q.material.uniforms.scr.value.set(w,h);q.material.uniforms.a.value=f.t>f.life-.10?cl((f.life-f.t)/.10,0,1):1;}
  for(let j=i;j<8;j++)this.sq[j].visible=false;if(i){r.setRenderTarget(null);r.render(this.ss,M.qc);}}
}
