// Removable packet and cup, attached to the passenger edge of the console.
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';

export function packet(cab){
 const xyz=[],colors=[],normal=[],index=[];
 function part(geo,at,paint,angle=0){
  const offset=xyz.length/3,c=new T.Color(paint);
  geo.rotateY(angle).translate(...at);
  const {position:p,normal:n}=geo.attributes;
  for(let i=0;i<p.count;i++){
   xyz.push(p.getX(i),p.getY(i),p.getZ(i));
   normal.push(n.getX(i),n.getY(i),n.getZ(i));
   colors.push(c.r,c.g,c.b);
  }
  for(const v of geo.index.array)index.push(v+offset);
  geo.dispose();
 }
 const box=(x,y,z,w,h,l,c)=>part(new T.BoxGeometry(w,h,l),[x,y,z],c);
 const cup=(top,bottom,h,y,c)=>part(new T.CylinderGeometry(top,bottom,h,40),[-.026,y,0],c);
 const rim=(r,t,y,c)=>part(new T.TorusGeometry(r,t,6,44).rotateX(Math.PI/2),[-.026,y,0],c);
 box(.003,-.012,0,.15,.026,.153,0x151619);
 cup(.041,.039,.024,.01,0x1c1d20);
 rim(.04,.003,.022,0x39383a);
 // Tapered sides, rolled rim, and a dark liquid meniscus.
 cup(.032,.030,.034,.027,0x84322a);
 cup(.0325,.0325,.002,.044,0x66241f);
 rim(.031,.001,.045,0xaa452f);
 rim(.039,.0019,.106,0xe3e5dd);
 const paper=0xefe4c5;
 box(.044,.012,0,.051,.004,.128,0xb18e60);
 for(const s of [-1,1]){
  box(.044+.025*s,.037,0,.002,.053,.13,paper);
  box(.044,.034,s*.063,.05,.049,.002,0xe1c999);
 }
 box(.069,.04,0,.003,.037,.129,0x1d6945);
 box(.044,.04,.064,.048,.026,.001,0x276a43);
 box(.044,.048,.065,.029,.003,.001,paper);
 for(let i=0;i<6;i++){
  const a=i*2.4,x=.044+.005*Math.sin(a),z=-.049+(i%4)*.032,y=i<4?.029:.054;
  part(new T.SphereGeometry(1,14,9).scale(.018,.012,.013),[x,y,z],i%2?0x618932:0x87a440,a*.1);
  part(new T.SphereGeometry(1,12,8).scale(.007,.006,.009),[x-.013,y+.005,z],0xeeddaf);
 }
 const make=(geo,frag,glass=false)=>{
  const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{uCab:cab.U.uCab,uNight:cab.U.uNight},
   side:T.DoubleSide,transparent:glass,depthWrite:!glass,
   ...(glass?{blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}:{}),
   vertexShader:VCOM+`
    uniform mat4 uCab;in vec3 position,normal${glass?'':',color'};out vec3 N,paint;
    void main(){
     N=mat3(uCab)*normal;paint=${glass?'vec3(1.)':'color'};
     place((uCab*vec4(position+vec3(.304,-.492,-.184),1.)).xyz);
    }`,
   fragmentShader:FCOM+`
    in vec3 N,paint;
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
 group.add(make(g,'oC=vec4(paint*light,-1./vZ);'));
 group.add(make(new T.CylinderGeometry(.039,.030,.098,44,1,true).translate(-.026,.057,0),
  'float f=1.-abs(dot(n,normalize(cameraPosition-vW)));oC=vec4(vec3(.76,.88,.97)*light,.09+.53*pow(f,3.));',true));
 cab.g.add(group);
 return group;
}
