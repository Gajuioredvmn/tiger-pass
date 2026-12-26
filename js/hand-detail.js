import * as T from '../lib/three.module.min.js'

// Split each edge just once, with the same indices in the closed,
// shifting and spread poses. Sample the endpoint tangent planes so a
// fingertip stays curved even when it is close to the driver's eye.
export function refineWheelHand(g,sc){
 const edges=new Map(),pairs=[],tri=[],ix=g.index.array
 const count=g.attributes.position.count
 function split(i,j){
  const key=Math.min(i,j)*count+Math.max(i,j)
  if(!edges.has(key)){
   edges.set(key,count+pairs.length)
   pairs.push([i,j])
  }
  return edges.get(key)
 }
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i],b=ix[i+1],c=ix[i+2],u=split(a,b),v=split(b,c),w=split(c,a)
  tri.push(a,u,w,u,b,v,w,v,c,u,v,w)
 }
 const attrs={...g.attributes}
 const nkeys={position:'aN',aP2:'aN2',aP3:'aN3'}
 const d=new T.Vector3(),na=d.clone(),nb=d.clone(),r=d.clone()
 for(const [key,attr] of Object.entries(attrs)){
  const {itemSize:size,array}=attr
  const out=new array.constructor(size*(count+pairs.length))
  out.set(array)
  const normals=attrs[nkeys[key]]
  for(let k=0;k<pairs.length;k++){
   const [i,j]=pairs[k],dest=size*(k+count)
   r.setScalar(0)
   if(normals){
    d.fromBufferAttribute(attr,j).sub(na.fromBufferAttribute(attr,i))
    na.fromBufferAttribute(normals,i);nb.fromBufferAttribute(normals,j)
    r.addScaledVector(na,-.125*na.dot(d)).addScaledVector(nb,.125*nb.dot(d))
    r.clampLength(0,.00064/sc)
   }
   for(let t=0;t<size;t++)
    out[dest+t]=Math.round(.5*(array[i*size+t]+array[j*size+t])+(t<3?r.getComponent(t):0))
  }
  g.setAttribute(key,new T.BufferAttribute(out,size,attr.normalized))
 }
 g.setIndex(tri)
}

// The spread-space coordinates are constant through flexion. Dimensions
// in millimetres, ordered from the thumb to the little finger.
export const fingerSpace=`
vec4 digitFrame(vec2 mm){
 float y=mm.x,z=mm.y;
 if(y>39.)return vec4((y-56.+.39*(z+20.))/6.7,(z+20.5)/6.55,2.,16.);
 if(y>11.)return vec4((y-28.+.064*(z+78.))/5.25,(z+79.)/6.,-5.,15.);
 if(y> -17.)return vec4((y+2.5-.025*(z+84.))/5.45,(z+84.)/6.55,-4.,16.);
 if(y> -42.)return vec4((y+34.-.15*(z+65.))/4.95,(z+65.)/5.65,1.,14.);
 return vec4((y+51.-.18*(z+43.))/4.,(z+43.)/4.85,6.,11.);
}
float plateEdge(vec2 uv){
 // Curved base, softly squared free edge and rounded sidewalls.
 vec2 b=vec2(.57,uv.y<0.?.57:.43);
 vec2 d=abs(uv)-b;
 return length(max(vec2(0.),d))+min(max(d.x,d.y),0.)-.43;
}
float dome(float x){return exp(-x*x);}
`
export const relief=`
float contourSkin(vec2 mm,float dorsal,float load){
 vec4 digit=digitFrame(mm);
 float side=digit.x,along=mm.y,tip=digit.y*6.;
 float pip=tip-digit.w,dip=pip-digit.w*.96;
 float head=(along-digit.z)*.12;
 float knuckle=dome(head)*dome(side*.70);
 float tendon=dome(side*1.68)*smoothstep(-3.,13.,along)*(1.-smoothstep(32.,68.,along));
 float joint=(.60*dome(pip*.21)+.70*dome(dip*.15))*dome(side*.59);
 float nail=.49*(1.-smoothstep(-.34,.10,plateEdge(digit.xy)));
 return .001*dorsal*(knuckle*(.84+.55*load)+tendon*(.45+.42*load)+joint+nail);
}
`
export const skinDetail=`
vec3 skinNormal(vec3 n,vec3 point,float height){
 // Surface gradient in physical units, independent of UV stretching.
 vec3 x=dFdx(point),y=dFdy(point);
 vec3 r=cross(y,n),s=cross(n,x);
 float det=dot(x,r);
 vec3 slope=(r*dFdx(height)+s*dFdy(height))*sign(det)/max(1e-11,abs(det));
 return normalize(n-slope/max(1.,length(slope)*2.25));
}
// The deep arcs stop at the pads. Branches fade before the outer
// perimeter and soften when a crease is narrower than a pixel.
float palmFolds(vec2 mm,float line,float crease2){
 float width=max(.43,.48*fwidth(mm.y));
 float inner=mm.x-13.+.014*(mm.y-29.)*(mm.y-29.);
 float branch=mm.y-26.-.32*mm.x+.008*mm.x*mm.x;
 float fan=dome(inner/width)*smoothstep(-8.,14.,mm.y);
 float head=dome(branch/width)*dome((mm.x+8.)*.042);
 float edge=(1.-smoothstep(26.,44.,abs(mm.x)))*(1.-smoothstep(45.,68.,mm.y));
 return (.43/width)*edge*(dome(line/width)+.75*dome(crease2/width)+1.2*fan+.68*head);
}
void nailFinish(inout vec3 a,inout vec3 sp,inout float ro,vec2 uv,float plate,vec3 skin){
 float rim=smoothstep(.59,.91,-uv.y+.18*uv.x*uv.x);
 float moon=dome((uv.y-.83)*4.5)*dome(uv.x*1.68);
 vec3 keratin=skin*vec3(1.16,1.28,1.41)+vec3(.05,.05,.04);
 keratin=mix(keratin,vec3(.78,.62,.48),.54*rim+.35*moon);
 float cuticle=dome((uv.y-.87)*9.)*dome(uv.x*1.42);
 keratin*=1.-vec3(.07,.13,.12)*cuticle;
 keratin+=vec3(.018,.018,.017)*dome((uv.x-.23)*4.8)*(1.-rim);
 a=mix(a,keratin,plate);
 sp=mix(sp,vec3(.064,.057,.05),plate);
 ro=mix(ro,.32,plate);
}
float nailRelief(vec2 uv,float dorsal){
 float d=plateEdge(uv);
 return dorsal*((1.-smoothstep(-.14,.015,d))*(.32-.13*uv.x*uv.x+.055*dome((uv.y+.78)*7.))-.12*dome((d-.06)*9.));
}
`
