// A lock is a centreline, a normal, a half width and a height, sampled
// at 17 points. Draw the cut once. The street, race and portrait meshes
// sample those same curves. Coordinates are head-local mm, +Z forward.
const {min,max,round,abs,sqrt,hypot,cos,sin,PI}=Math
const mix=(a,b,t)=>a+t*(b-a)
const clip=x=>max(0,min(1,x))
export function ramp(a,b,x){
 const t=clip((x-a)/(b-a))
 return t*t*(3-2*t)
}
const unit=(x,y,z)=>{
 const inv=1/(hypot(x,y,z)||1)
 return [x*inv,y*inv,z*inv]
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const add=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t]
const dir=(a,b)=>unit(b[0]-a[0],b[1]-a[1],b[2]-a[2])
const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]

// Intersect the rest mesh with horizontal slices and cast rays against
// the segments. Sampling the actual forehead matters above the temples,
// where the skin and the edge of a cap differ by several millimetres.
// A small neighbourhood covers decimation seams, never the brow itself.
export function scalpMap(mid,top,bottom,read,ix,count=ix.length){
 const ar=64,d=8,levels=Math.ceil((top-bottom)/d)+1
 const slices=new Float32Array(ar*levels),xs=[],zs=[]
 for(let i=0;i<ar;i++){
  const a=i*(2*PI/ar)
  xs.push(sin(a));zs.push(cos(a))
 }
 function scan(x,z,w,h,row){
  const dx=w-x,dz=h-z
  const num=x*dz-z*dx
  if(abs(num)<.001)return
  const start=row*ar
  for(let i=0;i<ar;i++){
   const det=xs[i]*dz-zs[i]*dx
   if(det*num<=0)continue
   const u=(x*zs[i]-z*xs[i])/det
   if(u<-.001||u>1.001)continue
   slices[start+i]=max(slices[start+i],num/det)
  }
 }
 const cache=[]
 const V=i=>cache[i]??(cache[i]=read(i)||false)
 for(let j=0;j<count;j+=3){
  let a=V(ix[j])
  if(!a)continue
  let b=V(ix[j+1]),c=V(ix[j+2])
  if(!b||!c)continue
  if(a[1]>b[1])[a,b]=[b,a]
  if(b[1]>c[1])[b,c]=[c,b]
  if(a[1]>b[1])[a,b]=[b,a]
  const u=max(0,Math.ceil((a[1]-bottom)/d)),v=min(levels-1,Math.floor((c[1]-bottom)/d))
  if(v<u||c[1]-a[1]<.001)continue
  for(let y=u;y<=v;y++){
   const h=y*d+bottom
   const t=(h-a[1])/(c[1]-a[1])
   const x=h>b[1]?c:a
   const f=(h-b[1])/(x[1]-b[1]||1)
   scan(mix(a[0],c[0],t),mix(a[2],c[2],t)-mid,
    mix(b[0],x[0],f),mix(b[2],x[2],f)-mid,y)
  }
 }
 const soft=new Float32Array(slices.length)
 for(let r=0;r<levels;r++)for(let a=0;a<ar;a++){
  const b=r*ar,i=b+a,c=slices[i]
  const l=slices[b+(a+ar-1)%ar]||c,k=slices[b+(a+1)%ar]||c
  soft[i]=c?max(c-.2,(l+2*c+k)*.25):min(l,k)
 }
 return (angle,y)=>{
  if(y<bottom||y>top)return 0
  const a=((angle/360)%1+1)%1*ar,u=Math.floor(a),v=(u+1)%ar,f=a-u
  const b=(y-bottom)/d,i=min(levels-2,Math.floor(b)),t=b-i,j=i*ar
  const lo=mix(soft[j+u],soft[j+v],f),hi=mix(soft[j+ar+u],soft[j+ar+v],f)
  return mix(lo,hi,t)
 }
}

const full=[[-1,0,-.86,.50],[-.55,.74,-.45,.89],[0,1,0,1],[.55,.74,.45,.89],[1,0,.86,.50],[0,-.40,0,-1]]
const fine=[[-1,0,-.82,.55],[0,1,0,1],[1,0,.82,.55],[0,-.50,0,-1]]
const thin=[[-1,0,-.80,.6],[0,1,0,1],[1,0,.80,.6]]
const cubic=(a,b,c,d,t)=>b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)))
function interpolate(rows,t){
 const q=16*t,k=min(15,Math.floor(q)),f=q-k
 const a=rows[k],b=rows[k+1],prev=rows[k-1]?.p||blend(a.p,b.p,-1),next=rows[k+2]?.p||blend(a.p,b.p,2)
 const p=[0,1,2].map(i=>cubic(prev[i],a.p[i],b.p[i],next[i],f))
 return {p,n:blend(a.n,b.n,f),w:mix(a.w,b.w,f),h:mix(a.h,b.h,f),t}
}
const number=(i,key)=>((Math.imul(i+1,0x9e3779b1)^Math.imul(key+7,0x85ebca6b))>>>0)/4294967296

export class HairSweep{
 constructor(level,centre=[0,28,-14]){
  this.level=level
  this.centre=centre
  this.point=[]
  this.normal=[]
  this.ink=[]
  this.motion=[]
  this.colour=[]
  this.index=[]
  this.guides=[]
  this.wisps=[]
 }
 // The lift, curl and parting are authored in the guide. Shape the
 // point before deriving the secondary strokes, never per-vertex.
 guide(sample,style={}){
  const i=this.guides.length,phase=number(i,style.family||0)
  const rows=[],points=[]
  let length=0,width=0
  for(let j=0;j<=16;j++){
   const t=j/16
   const {p,n,w,h}=sample(t)
   if(j){
    const a=rows[j-1].p
    length+=hypot(a[0]-p[0],a[1]-p[1],a[2]-p[2])
   }
   width=max(width,w)
   rows.push({p,n,w,h})
   points.push(p)
  }
  const e=points[12],origin=this.centre
  const az=Math.atan2(e[0]-origin[0],e[2]-origin[2])
  const group=(round(6*az/PI)+12)%12
  const id=style.group??group
  const g={rows,phase,index:i,length,width,group:id,
   delay:style.delay??phase,hold:style.hold??1,tone:style.tone??.92+.14*phase,
   shade:style.shade??.55,fringe:style.fringe??0,shadeId:style.shadeId??0,
   pull:style.pull??.2,mode:style.mode??0,trail:style.trail??0}
  this.guides.push(g)
  const hero=this.level===0,mid=this.level===2
  const nr=hero?min(style.trail?24:19,max(length<45?3:6,round(length/(style.trail?14:17)))):
   mid?max(2,min(6,round(length/60))):max(4,min(11,round(length/(width<6?23:26))))
  const ring=mid||!hero&&width<6?thin:width>(hero?10:20)?full:fine
  g.first=this.point.length/3;g.steps=nr;g.sides=ring.length
  this.tube(g,ring,nr)
  // Side hairs grow from the edge of their parent's cross-section.
  // Keep them out of the small mesh. They share its root and motion.
  if(!mid){
   const kids=style.kids??(hero?(width>=14?2:width>=8?1:0):width>=14&&i%3===0?1:0)
   for(let j=0;j<kids;j++)this.tube(g,thin,max(4,min(12,nr-1)),j+1)
   if(hero&&style.tip)this.wisps.push(g)
  }
  return g
 }
 frame(g,t){
  const r=interpolate(g.rows,t)
  const i=min(15,round(t*16))
  const axis=dir(g.rows[max(0,i-1)].p,g.rows[min(16,i+1)].p)
  let up=add(r.n,axis,-dot(r.n,axis))
  if(dot(up,up)<.00001)up=cross(axis,abs(axis[1])<.9?[0,1,0]:[1,0,0])
  r.n=unit(...up)
  r.side=cross(axis,r.n)
  return r
 }
 split(g,t,k){
  const seed=number(g.index,k+1),s=(k%2?1:-1)*(g.index%3===0?1:-1)
  const start=.18+.17*seed
  const span=.92+.126*number(g.index+11,k)
  const u=mix(start,span,t),r=this.frame(g,min(1,u))
  const t2=ramp(.07,.97,t)
  const width=min(g.width*.25,1.4+2.0*seed)
  const curve=sin(t*PI)*(1.5+3.2*seed)
  r.p=add(add(r.p,r.side,s*(r.w*(.53+.21*t)+curve+t2*(1+4*seed))),r.n,r.h*.40+.60*curve-.52)
  if(u>1)r.p=add(r.p,dir(g.rows[15].p,g.rows[16].p),g.length*(u-1))
  r.w=width*(.24+.76*ramp(0,.33,t))*(1-t*t)+.09
  r.h=.44*r.w
  return r
 }
 tube(g,sec,steps,child=0){
  const rows=[],m=sec.length,b=this.point.length/3
  for(let i=0;i<=steps;i++)rows.push(child?this.split(g,i/steps,child):interpolate(g.rows,i/steps))
  let old
  for(let i=0;i<=steps;i++){
   const r=rows[i],t=r.t
   const tangent=dir(rows[max(0,i-1)].p,rows[min(i+1,steps)].p)
   let up=add(r.n,tangent,-dot(tangent,r.n))
   if(dot(up,up)<.00001)up=cross(tangent,abs(tangent[1])<.9?[0,1,0]:[1,0,0])
   up=unit(...up)
   if(old&&dot(up,old)<0)up=up.map(y=>-y)
   old=up
   const side=cross(tangent,up)
   const free=ramp(g.pull,1,t)*g.hold
   for(let k=0;k<m;k++){
    const [a,h,sa,sn]=sec[k]
    const v=add(add(r.p,side,a*r.w),up,h*r.h)
    const raw=add(side.map(v=>v*sa),up,sn)
    const out=unit(...blend(raw,up,sn<0?0:g.shade))
    this.point.push(...v)
    this.normal.push(...out)
    this.colour.push(g.tone*(child?.84:1),g.shadeId)
    this.motion.push(clip(free),g.group,g.fringe,g.delay)
    this.ink.push(.5+a*.5,t,g.phase,sn<0?.64:child?.87:1)
    // Only the inside of a combed-down street lock is hidden.
    // Retain a closed section on a lifted tail, even at distance.
    if(i&&!(this.level===2&&!g.trail&&k===m-1)){
     const u=b+(i-1)*m+k,z=b+(i-1)*m+(k+1)%m
     this.index.push(u,z,u+m,z,z+m,u+m)
    }
   }
  }
  if(this.level===2&&!g.trail)return
  for(let j=1;j<m-1;j++){
   this.index.push(b,b+j+1,b+j)
   if(rows[steps].w>.9){
    const e=b+m*steps
    this.index.push(e,e+j,e+j+1)
   }
  }
 }
 // Estimate how deeply one sweep sits beneath another on a 64 x 32
 // polar map. It is a property of the haircut, not the view or wind.
 finish(){
  const [x,y,z]=this.centre,p=this.point,u=this.ink
  const hist=new Float32Array(64*32),where=new Uint16Array(p.length/3)
  const radius=new Float32Array(p.length/3)
  for(let i=0;i<where.length;i++){
   const a=p[i*3]-x,b=p[i*3+1]-y,c=p[i*3+2]-z
   const r=hypot(a,b,c)||1
   if(r>191)continue
   const ix=Math.floor(Math.atan2(a,c)*32/PI+32)&63
   const iy=min(31,Math.floor((Math.asin(b/r)/PI+.5)*32))
   const k=iy*64+ix
   where[i]=k;radius[i]=r;hist[k]=max(hist[k],r)
  }
  const mean=new Float32Array(64*32)
  for(let k=0;k<mean.length;k++){
   let sum=0,n=0
   for(let v=-64;v<=64;v+=64)for(let w=-1;w<=1;w++){
    const a=hist[(k&~63)+v+((k+w)&63)]
    if(a){sum+=a;n++}
   }
   mean[k]=n?sum/n:0
  }
  for(let i=0;i<radius.length;i++)if(radius[i]){
   const dep=mean[where[i]]-radius[i]
   u[i*4+3]*=1-.69*ramp(4,30,dep)
  }
  return this
 }
}

/* Paint in rest space along the sweep. The nib is broad at the
   middle and light on the return stroke. Filter before it can turn
   into a flashing row of black pixels on a phone. */
export const hairInk=`
vec3 lockPaint(vec3 dye,vec4 brush,vec3 n,vec3 view,float key){
 float seed=brush.z,across=mix(brush.x,1.-brush.x,step(.5,seed));
 float t=brush.y,depth=brush.w;
 float footprint=max(fwidth(across)*.59,fwidth(t)*.31);
 float aa=clamp(footprint,.005,.22);
 float clear=1.-smoothstep(.12,.52,footprint);
 float wave=across-.14-.19*seed-(t-.55)*(t-.55)*.89;
 float taper=smoothstep(.06,.44,t)*(1.-smoothstep(.52,.96,t));
 float edge=min(across,1.-across);
 float root=smoothstep(.03,.28,t);
 float wash=1.-smoothstep(-aa,aa,abs(wave)-.217*taper);
 float nib=1.-smoothstep(-aa,aa,abs(wave+.094)-.031*taper);
 float strand=1.-smoothstep(-aa,aa,abs(wave-.405)-.017*taper);
 float gleam=1.-smoothstep(-aa,aa,abs(wave-.094)-.063*taper);
 float broken=1.-smoothstep(.0,.063+aa*.3,abs(t-.38-(seed-.5)*.132-.09*across));
 float ridge=1.-smoothstep(.015,.13+aa,edge);
 float rim=clamp(1.-abs(dot(n,view)),0.,1.);
 float light=smoothstep(.04,.78,.53*key+.46*n.y+.24);
 float flicker=(.49+.51*light)*taper*clear*depth;
 vec3 body=dye*(.73+.27*depth)*(.81+.19*root)*(.97+.10*seed);
 vec3 shade=body*vec3(.56,.53,.61);
 vec3 ink=body*vec3(.35,.30,.42);
 float stroke=clamp(.66*nib+.42*ridge+.41*strand*step(.47,seed),0.,1.);
 body=mix(body,shade,(.42*wash+.45*ridge+.13*(1.-root))*clear);
 body=mix(body,ink,stroke*clear);
 vec3 lift=dye*.67+vec3(.061,.051,.046);
 body+=lift*(.87*gleam+.36*broken*(1.-ridge)+.20*rim)*flicker;
 return body;
}`
