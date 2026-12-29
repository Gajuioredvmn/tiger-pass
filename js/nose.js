// Bend the face and its drawn details together in the rest pose.
// The local axes here are across, down, forward, measured in millimetres.
//                      tip y, bridge, dome, width, alar width, fall
const drivers={
 tsubame:[35,4.0,4.2,16,14,15],
 shihu:  [30,4.5,5.2,21,16,17],
 kitsune:[34,5.4,4.8,15,12,15],
 mikado: [34,2.8,3.7,14,14,14],
 rusa:   [28,2.7,3.6,21,19,18],
 okami:  [32,1.9,2.1,16,15,14]
}
const teen=[34,4.4,4,15,13,17]
const young=[34,3.6,3.8,14,13,18]
const wide=[33,3.3,4.6,18,17,17]
const mature=[34,3.7,3.4,16,15,16]
const old=[36,3.2,3.0,16,16,16]
const streets={
 boy:teen,girl:[32,3.5,3,14,11,18],child:[33,2.8,3.9,14,13,17],sitgirl:young,
 lady:young,sitlady:[33,4.3,3.6,15,13,18],auntie:wide,fishwife:wide,
 uncle:mature,situncle:mature,grandpa:old,fisher:old,granny:old,sitgranny:old,
 courier:teen,porter:wide,fishman:wide,tourist:wide,
 clerk:mature,sitclerk:mature,sitman:mature,
 rideM:teen,rideMd:teen,rideW:young,rideWd:young
}
const {abs,max,min,round,hypot}=Math
function ease(a,b,x){
 const t=min(1,max(0,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
function bell(t){
 const f=max(0,1-t*t)
 return f*f
}
function height(style,x,y){
 const [tip,ridge,dome,width,side,drop]=style
 const u=abs(x),t=y-tip
 const bridge=ease(-9,tip-6,y)*(1-ease(1,drop,t))*bell(u/(width+6))
 const bulb=bell(u/width)*bell(t/(t<0?24:drop))
 const wing=bell((u-side)/11)*bell((t-4)/10)
 return ridge*bridge+dome*bulb+dome*.49*wing
}
// Inverse transpose of z' = z + height(x,y). Ink, skin and the
// bandage retain their depth ordering, including at a grazing angle.
function relief(style,x,y,z,n,k,driver){
 if(z<76||y<=-9||y>=style[0]+style[5]||abs(x)>31)return 0
 const dz=height(style,x,y)
 if(dz<.01)return 0
 const across=driver?k+2:k,front=driver?k:k+2
 const a=n[across]-n[front]*(height(style,x+.5,y)-height(style,x-.5,y))
 const b=n[k+1]+n[front]*(height(style,x,y+.5)-height(style,x,y-.5))
 const c=n[front]
 const f=127/(hypot(a,b,c)||1)
 n[across]=round(a*f);n[k+1]=round(b*f);n[front]=round(c*f)
 return dz
}
function wash(style,x,y){
 const u=abs(x),tip=y-style[0]
 const wing=bell((u-style[4]+2)/6)*bell((tip-6)/6)
 const light=bell((u+1)/6)*bell((tip+4)/6)
 return 1+.038*light-.12*wing-.078*bell(u/18)*bell((tip-8)/6)
}
export function driverProfile(id,face){
 const style=drivers[id]
 if(!style)return
 const {position,normal,paint}=face.attributes,p=position.array,c=paint.array
 const end=face.userData.base||position.count
 for(let i=0;i<end;i++){
  const k=3*i,x=p[k+2]/100,y=-p[k+1]/100,z=p[k]/100
  const move=relief(style,x,y,z,normal.array,k,true)
  if(!move)continue
  p[k]+=round(move*100)
  const j=i*4
  if(c[j+3]||c[j]<110||c[j]-c[j+2]<22)continue
  const f=wash(style,x,y)
  for(let a=j;a<j+3;a++)c[a]=min(255,round(c[a]*f))
 }
}
export function streetProfile(actor,p,n,g,sc){
 const style=streets[actor.n]
 if(!style)return
 const [w,h,d]=actor.head,scale=sc*1000
 for(let k=0;k<p.length;k+=4){
  if(g[k]!==5||p[k+3]!==1&&p[k+3]!==11)continue
  const x=p[k]*scale-1000*w,y=h*1000-p[k+1]*scale,z=p[k+2]*scale-d*1000
  const move=relief(style,x,y,z,n,k,false)
  if(!move)continue
  p[k+2]+=round(move/scale)
  if(p[k+3]===1)g[k+3]=min(255,round(g[k+3]*wash(style,x,y)))
 }
}
