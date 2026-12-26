// Removable packet and cup, attached to the passenger edge of the console.
import * as T from '../lib/three.module.min.js';
import {BETEL} from './routine.js';
import {VCOM,FCOM} from './glsl.js';

// A roll of leaf with a hollow cut end, overlapping lip, fruit and stem.
// The middle cross-section stays on the 13 x 11 mm pinch pads.
export function betelNut(n=36){
 const xyz=[],uv=[],indices=[];
 const rings=[[-12,.06,0],[-15,.55,0],[-16,.72,1],[-15,.82,1],[-13,.85,1],
  [-9,.91,1],[-4,.98,1],[0,1,1],[4,.98,1],[7,.94,1],[7,.85,2],
  [6,.76,2],[9,.73,3],[12,.63,3],[15,.45,3],[16,.23,4],[17,.15,4],[17,0,4]];
 for(let i=0;i<rings.length;i++)for(let j=0;j<=n;j++){
  const [z,r,part]=rings[i],a=j/n*2*Math.PI;
  const curl=i>=8&&i<=11?Math.sin(a+.45)*3.7:i<5?.9*Math.cos(a*2):0;
  const rad=r*(1+(part===3?.044*Math.sin(5*a):.012*Math.sin(3*a)));
  xyz.push(.013*rad*Math.cos(a),.011*rad*Math.sin(a),.001*(z+curl));
  uv.push(j/n,i);
  if(i&&j){
   const k=i*(n+1)+j;
   indices.push(k-n-2,k-n-1,k,k,k-1,k-n-2);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(indices);geo.computeVertexNormals();
 return geo;
}
export const nutPaint=`
 float turn=st.x*6.28319, row=st.y;
 float grain=vns(st*vec2(65.,7.));
 float vein=abs(fract(st.x*5.+.28*row+.12*sin(turn))-.5);
 float seam=abs(fract(st.x*2.-row*.125)-.5);
 vec3 c=mix(vec3(.096,.19,.062),vec3(.42,.57,.26),smoothstep(1.4,5.,row));
 c*=.78+.32*grain-.24*(1.-smoothstep(.01,.06,vein));
 c*=.51+.49*smoothstep(.0,.05,seam);
 c+=vec3(.23,.25,.1)*(1.-smoothstep(.01,.05,abs(seam-.07)));
 if(row<1.9)c*=.32;
 if(row>9.4)c=vec3(.18,.047,.025)*(.5+grain);
 if(row>11.35+.45*cos(turn*5.))c=mix(vec3(.19,.33,.045),vec3(.59,.71,.13),.3*grain+.7*smoothstep(11.,15.,row));
 if(row>14.85)c=vec3(.94,.73,.42)*(.62+.51*grain);
 oC=vec4(c*light+vec3(.12*pow(max(n.y,0.),16.)),-1./vZ);`;

// Fibres follow the long axis of an irregular wad. Merge them into one draw.
function pulp(count=1){
 const xyz=[],colors=[],idx=[];
 for(let m=0;m<count;m++)for(let i=0;i<72;i++){
  const a=i*2.4,r=Math.sqrt(i/72),y=Math.sin(a)*r,z=Math.cos(a)*r;
  const h=.013-.005*r+.002*Math.sin(i*81);
  const c=new T.Color([0x873513,0xb85726,0x6a270d,0xd47936][i%4]);
  for(let j=0;j<=5;j++){
   const x=j*.4-1,k=xyz.length/3;
   const f=.008*Math.sqrt(1-.88*x*x);
   const w=(1.25-.78*r)*.001;
   for(const s of [-1,1]){
    let u=x*h,v=f*y+.0016*Math.sin(i+4*x)+s*w,b=f*z+.0013*Math.sin(a-4*x)+s*w*Math.cos(a);
    if(count>1){
     const a=2.39996*m,c=Math.cos(a),sin=Math.sin(a);
     const r=.018+.72*b;
     v=v*.84+.055-.002+.0013*(m%3);
     b=sin*r-c*u*.78;u=c*r+sin*u*.78;
    }
    xyz.push(u,v,b);
    colors.push(c.r,c.g,c.b);
   }
   if(j)idx.push(k-2,k-1,k,k,k-1,k+1);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(idx);geo.computeVertexNormals();return geo;
}
export const cupSeat=new T.Vector3(.278,-.492,-.220);

// The cup is inclined towards the mouth. Include the tilt in the
// trajectory so the droplets descend in world space, clearing the rim.
export const cupTilt=.19;
export function spitPath(f){
 const run=(1-f)**1.28;
 return new T.Vector3(-.108*run,.19+.017*f-.151*f*f,.204*run-.012);
}

// Exposed roll on the near end of the open pack, beside the cup.
const tray=new T.Vector3(.304,-.492,-.184);
export const topRoll=tray.clone().add(new T.Vector3(.046,.082,.056));

// The same local displacement is applied to the flexible cup wall,
// liquid boundary and pads. The rigid rim and base retain their shape.
export const squeezeCup=`
 vec3 squeezed(vec3 pos,float force){
  float height=smoothstep(.013,.037,pos.y)*(1.-smoothstep(.077,.102,pos.y));
  vec2 axis=vec2(.54,.842);
  vec2 v=pos.xz;
  vec2 across=axis*dot(v,axis);
  float dent=force*height;
  pos.xz+=dent*(.018*(v-across)-.041*across);
  return pos;
 }`;

export function packet(cab){
 const xyz=[],colors=[],normal=[],index=[];
 function part(geo,at,paint,angle=0){
  const offset=xyz.length/3,c=new T.Color();
  geo.rotateY(angle).translate(...at);
  const {position:p,normal:n}=geo.attributes;
  for(let i=0;i<p.count;i++){
   xyz.push(p.getX(i),p.getY(i),p.getZ(i));
   normal.push(n.getX(i),n.getY(i),n.getZ(i));
   c.set(typeof paint==="function"?paint(geo.attributes.uv.getY(i)):paint);
   colors.push(c.r,c.g,c.b);
  }
  for(const v of geo.index.array)index.push(v+offset);
  geo.dispose();
 }
 const box=(x,y,z,w,h,l,c)=>part(new T.BoxGeometry(w,h,l),[x,y,z],c);
 const cup=(top,bottom,h,y,c)=>part(new T.CylinderGeometry(top,bottom,h,40),[-.026,y,-.036],c);
 const rim=(r,t,y,c)=>part(new T.TorusGeometry(r,t,6,44).rotateX(Math.PI/2),[-.026,y,-.036],c);
 box(.003,-.012,-.008,.15,.026,.173,0x151619);
 cup(.041,.039,.024,.01,0x1c1d20);
 rim(.04,.003,.022,0x39383a);
 const paper=0xefe4c5;
 box(.044,.012,0,.051,.004,.128,0xb18e60);
 for(const s of [-1,1]){
  box(.044+.025*s,.037,0,.002,.053,.13,paper);
  box(.044,.034,s*.063,.05,.049,.002,0xe1c999);
 }
 box(.069,.04,0,.003,.037,.129,0x1d6945);
 box(.044,.04,.064,.048,.026,.001,0x276a43);
 box(.044,.048,.065,.029,.003,.001,paper);
 const inventory=[index.length];
 for(let i=0;i<BETEL.rolls;i++){
  const a=i*2.4,x=.044+.005*Math.sin(a),z=-.049+(i<4?i:7-i)*.032,y=i<4?.029:.056;
  part(betelNut(12).rotateY(Math.PI/2),[x,y,z],row=>row<2?0x304521:row<10?0x90ae69:row<12?0x7b3822:row<15?0xb2c541:0xeeddaa,a*.04);
  inventory.push(index.length);
 }
 // Local free surface y = level + slope dot xz. Only the liquid and
 // floating pulp receive this deformation, never the cup or fingers.
 const surface={value:new T.Vector3()},squeeze={value:0};
 const make=(geo,frag,glass=false,fluid=false)=>{
  const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{uCab:cab.U.uCab,uNight:cab.U.uNight||{value:0},hit:{value:-1},surface,squeeze},
   side:T.DoubleSide,transparent:glass,depthWrite:!glass,
   ...(glass?{blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}:{}),
   vertexShader:VCOM+`
    ${squeezeCup}
    uniform float squeeze;
    uniform mat4 uCab;uniform vec3 surface;in vec3 position,normal${glass?'':',color'};out vec3 N,paint,p;
    void main(){
     p=position;N=mat3(uCab*modelMatrix)*normal;paint=${glass?'vec3(1.)':'color'};
     ${fluid?`
     float top=smoothstep(.01,.046,p.y);
     float dy=dot(surface.xy,p.xz)+surface.z;
     p.y+=top*dy;
     p.xz*=1.+2.55*top*dy;
     if(normal.y>.85)N=mat3(uCab*modelMatrix)*normalize(vec3(-surface.x,1.,-surface.y));
     `:''}
     ${glass||fluid?'p=squeezed(p,squeeze);':''}
     place((uCab*modelMatrix*vec4(p,1.)).xyz);
    }`,
   fragmentShader:FCOM+`
    uniform float hit;in vec3 N,paint,p;
    void main(){vec3 n=normalize(N);
     float light=(.43+.35*n.y)*(1.-.71*uNight);
     ${frag}
    }`});
  const mesh=new T.Mesh(geo,m);
  mesh.frustumCulled=false;mesh.renderOrder=glass?7:-4;
  return mesh;
 };
 const g=new T.BufferGeometry();
 for(const [key,a] of [['position',xyz],['normal',normal],['color',colors]])
  g.setAttribute(key,new T.Float32BufferAttribute(a,3));
 g.setIndex(index);
 const group=new T.Group();
 function add(g,frag,glass=false,fluid=false){
  const mesh=make(g,frag,glass,fluid);
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;
  group.add(mesh);return mesh;
 }
 function solid(g,paint){
  const color=new T.Color(paint),a=[];
  for(let i=0;i<g.attributes.position.count;i++)a.push(color.r,color.g,color.b);
  g.setAttribute('color',new T.Float32BufferAttribute(a,3));
  return g;
 }
 const lit='oC=vec4(paint*light,-1./vZ);';
 const base=add(g,lit);
 cab.set(base,new T.Matrix4().setPosition(tray));
 const lip=add(solid(new T.TorusGeometry(.039,.0019,7,48).rotateX(Math.PI/2).translate(0,.106,0),0xe3e5dd),lit);
 const wall=add(new T.CylinderGeometry(.039,.030,.098,44,12,true).translate(0,.057,0),`
  float f=1.-abs(dot(n,normalize(cameraPosition-vW)));
  float stain=(1.-smoothstep(.055,.081,p.y+.019*vns(p.xz*105.)))*.6;
  oC=vec4(mix(vec3(.76,.88,.97),vec3(.46,.085,.018),stain)*light,.1+.48*pow(f,3.)+stain*.55);`,true);
 const juice=add(solid(new T.CylinderGeometry(.034,.030,.046,40).translate(0,.032,0),0x872e17),`
  float ring=length(p.xz);
  float ripple=sin(ring*590.-hit*58.)*exp(-abs(ring-.085*hit)*185.)*step(0.,hit);
  float glint=pow(max(0.,dot(n,normalize(vec3(.1,1.,.12)))),32.);
  oC=vec4(paint*light*(.85+.25*vns(p.xz*210.))+glint*(.03+.09*ripple),-1./vZ);`,false,true);
 const wad=add(pulp(),lit);

 // Vary the release time, length and width so there is never a solid
 // arc from the mouth to the cup. Batch the drops into a single draw.
 const drops=new T.BufferGeometry(),verts=[],faces=[];
 const starts=[BETEL.juice,.974,.989,1.001,1.009,1.031,1.044,1.061,1.081,1.102];
 for(let i=0;i<starts.length;i++)for(let j=0;j<=5;j++)for(let k=0;k<6;k++){
  const n=verts.length/3;
  verts.push(0,0,0);
  const next=k===5?n-5:n+1;
  if(j)faces.push(n-6,next-6,next,next,n,n-6);
 }
 drops.setIndex(faces);
 const points=new T.Float32BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage);
 drops.setAttribute('position',points);drops.computeVertexNormals();
 const jet=add(solid(drops,0x993a19),`
  float highlight=pow(abs(dot(n,normalize(vec3(.2,.9,.4)))),12.);
  oC=vec4(paint*light+vec3(.19,.11,.05)*highlight,-1./vZ);`);
 const settled=add(pulp(BETEL.rolls),lit,false,true);
 group.contents=(car,posture,t)=>{
  // The grid pickup has its own prop. In the race it is already gone.
  const grid=!car?.roadGesture&&t>0;
  const rolls=BETEL.rolls-1-(grid?0:(car?.bites||0)+(t>0&&t<BETEL.bite?1:0));
  g.setDrawRange(0,inventory[Math.max(0,rolls)]);
  const total=Math.min(BETEL.rolls,car?.spits||0);
  const visible=Math.max(0,total-(t<=-BETEL.release?1:0));
  settled.visible=visible>0;
  settled.geometry.setDrawRange(0,visible*settled.geometry.index.count/BETEL.rolls);
  const held=Math.min(1,Math.max(0,(-t-.41)/.53),Math.max(0,(1.78+t)/.42));
  surface.value.set((posture?.sloshX||0)-.094*held,
    (posture?.sloshZ||0)+cupTilt*held,total*.0026);
  if(settled.visible)cab.set(settled,lip.matrix);
 };
 function flow(t){
  for(let i=0;i<starts.length;i++){
   const f=(t-starts[i])/.18;
   const size=f<=0||f>=1?0:.00148+.00079*Math.sin(i*7.4);
   for(let j=0;j<=5;j++){
    const u=j/5,r=size*Math.sin(u*Math.PI);
    const pos=spitPath(Math.min(1,Math.max(0,f+(u-.5)*size*48)));
    pos.x+=.004*Math.sin(i*17);
    for(let k=0;k<6;k++)points.setXYZ(i*36+j*6+k,pos.x+r*Math.cos(k*Math.PI/3),
     pos.y+r*Math.sin(k*Math.PI/3),pos.z-r*Math.sin(k*Math.PI/3));
   }
  }
  points.needsUpdate=true;drops.computeVertexNormals();
 }
 // The liquid, rim and grip all use the same local cup frame.
 group.moveCup=(pose,t,exit,grip=0)=>{
  squeeze.value=grip;
  const fall=Math.min(1,Math.max(0,(t-BETEL.release+exit*.24)/(BETEL.land-BETEL.release)));
  for(const m of [lip,wall,juice,settled])cab.set(m,pose);
  juice.material.uniforms.hit.value=t-BETEL.land;
  wad.visible=t>=BETEL.release;
  if(wad.visible){
   const pos=spitPath(fall),s=surface.value;
   pos.y+=fall*fall*(s.z+s.x*pos.x+s.y*pos.z);
   cab.set(wad,pose.clone().multiply(new T.Matrix4().setPosition(pos))
    .multiply(new T.Matrix4().makeRotationZ(-.4+fall*3.7)));
  }
  jet.visible=t>.94&&t<1.29&&!exit;
  if(jet.visible){
   flow(t);
   cab.set(jet,pose);
  }
 };
 // The side camera sees the vessel and its contents travel together.
 // Leave the open packet on the centre console.
 group.held=[lip,wall,juice,settled,wad,jet];
 group.moveCup(new T.Matrix4().setPosition(cupSeat),0,0);
 group.contents(null,null,0);
 cab.g.add(group);
 return group;
}
