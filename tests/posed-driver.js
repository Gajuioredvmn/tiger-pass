// CPU counterpart of the on-foot paths in driver-model.js. Use the
// actual uploaded dual quaternions, sleeve folds and finger curl.
// Seated palm wrapping is tested with the production shader in grip.js.
import * as T from '../lib/three.module.min.js'
const {sin,cos,min,max,hypot}=Math
const {smoothstep,clamp}=T.MathUtils
export function walkingSkin(w){
 const f=w.figure,u=f.U,g=f.skin.geometry
 const spans=f.actor.h.body.spans
 const {position,bones,weights,arc,grip,paint,digit}=g.attributes
 const [first,count]=spans.arms
 const points=new Float32Array(position.count*3)
 const inv=new T.Matrix4(),pt=new T.Vector3()
 function pose(){
  f.skin.onBeforeRender()
  inv.copy(f.m[0]).invert()
  const qr=u.qr.value,qd=u.qd.value
  for(let i=spans.chest[0];i<first+count;i++){
   const a=bones.getX(i),b=bones.getY(i),c=bones.getZ(i)
   const tag=paint.getW(i),apron=w.car.id==='shihu'&&tag===2
   const finger=digit.getX(i)
   const bend=finger?u.digits.value[finger+(a===16?6:0)]:-9
   const r=bend>-5?bend:a===10?u.handBend.value.x:a===16?u.handBend.value.y:0
   let x=position.getX(i)/16000,y=position.getY(i)/16000,z=position.getZ(i)/16000
   if((finger===2||finger===3)&&u.splay.value.getComponent(+(a===16))){
    const side=+(a===16),base=u.handRo.value[side],axis=u.handAl.value[side],v=u.handTh.value[side]
    const distance=(x-base.x)*axis.x+(y-base.y)*axis.y+(z-base.z)*axis.z-.1*base.w
    const amount=max(0,distance)*(finger===2?1:-1)*u.splay.value.getComponent(side)
    x+=v.x*amount;y+=v.y*amount;z+=v.z*amount
   }
   if(r){
    const k=4*r*(1-r)/3000
    x+=grip.getX(i)*r/1000+arc.getX(i)*k
    y+=grip.getY(i)*r/1000+arc.getY(i)*k
    z+=grip.getZ(i)*r/1000+arc.getZ(i)*k
   }
   if(apron){
    const d=u.drape.value,side=smoothstep(z,-.14,.14)
    const l=d.x+(d.y-d.x)*side,curl=d.z+(d.w-d.z)*side
    const k=4*l*(1-l)*smoothstep((.9665-y)/.432,.12,1)
    x+=(grip.getX(i)*256+arc.getX(i))*l/16000+.076*k
    y+=(grip.getY(i)*256+arc.getY(i))*l/16000-.043*k+l*curl*smoothstep((.9665-y)/.432,.25,1)
    z+=(grip.getZ(i)*256+arc.getZ(i))*l/16000
   }
   // The moving pouch and the slack in the strap have different pivots.
   if(u.satchel&&(tag===4||tag===5)){
    const bag=u.satchel.value,x0=x,y0=y
    const turn=bag*(tag===5?1-smoothstep(y,.867,1.3):1)
    const c=cos(1.26*turn),s=sin(1.26*turn),l=cos(.963*turn),m=sin(.963*turn)
    const dx=x-.031,dy=y-.804,dz=z-.205,t=c*dx+s*dz
    x=t*l-dy*m+c*.031+s*.205
    y=t*m+dy*l+.804+.343*turn
    z=c*dz-s*dx+c*.205-s*.031
    if(tag===5){
     const d=bag*smoothstep(y0,.85,.957)*(1-smoothstep(y0,1.197,1.307))
     if(x0<0){
      const f=1/max(.42,hypot((x-.014)/.128,z/.184))
      x+=(x-.014)*(f-1)*d;z+=z*(f-1)*d
     }else{
      x+=max(0,.142-x)*d;y-=.149*d;z+=.084*d
     }
    }
   }
   const q=qr[a],t=qd[a],wa=weights.getX(i)
   let X=q.x,Y=q.y,Z=q.z,W=q.w,D=t.x,E=t.y,F=t.z,G=t.w
   if(wa!==255){
    const wb=weights.getY(i)*(q.dot(qr[b])<0?-1:1)
    const wc=weights.getZ(i)*(q.dot(qr[c])<0?-1:1)
    X=X*wa+qr[b].x*wb+qr[c].x*wc;Y=Y*wa+qr[b].y*wb+qr[c].y*wc
    Z=Z*wa+qr[b].z*wb+qr[c].z*wc;W=W*wa+qr[b].w*wb+qr[c].w*wc
    const m=1/Math.sqrt(X*X+Y*Y+Z*Z+W*W)
    X*=m;Y*=m;Z*=m;W*=m
    D=m*(D*wa+qd[b].x*wb+qd[c].x*wc);E=m*(E*wa+qd[b].y*wb+qd[c].y*wc)
    F=m*(F*wa+qd[b].z*wb+qd[c].z*wc);G=m*(G*wa+qd[b].w*wb+qd[c].w*wc)
   }
   const tx=Y*z-Z*y+W*x+D,ty=Z*x-X*z+W*y+E,tz=X*y-Y*x+W*z+F
   x+=2*(Y*tz-Z*ty+W*D-G*X)
   y+=2*(Z*tx-X*tz+W*E-G*Y)
   z+=2*(X*ty-Y*tx+W*F-G*Z)
   if(apron){
    pt.set(x,y,z).applyMatrix4(inv)
    for(const side of [-1,1]){
     const axis=(side<0?u.thighL:u.thighR).value
     const dx=pt.x,dy=pt.y-.76871,dz=pt.z-side*.10352
     const t=clamp(dx*axis.x+dy*axis.y+dz*axis.z,0,.357)
     const a=dx-t*axis.x,b=dy-t*axis.y,c=dz-t*axis.z
     const scale=max(0,(.153-.049*smoothstep(t,.008,.354))/max(.0001,hypot(a,b,c))-1)
     pt.x+=scale*a;pt.y+=scale*b;pt.z+=scale*c
    }
    pt.applyMatrix4(f.m[0])
    x=pt.x;y=pt.y;z=pt.z
   }
   if((a===8&&b===9)||(a===9&&b===8)||(a===14&&b===15)||(a===15&&b===14)){
    const fold=(a>=14?u.foldR:u.foldL).value,k=wa*weights.getY(i)*4/65025
    x+=fold.x*k;y+=fold.y*k;z+=fold.z*k
   }
   points[i*3]=x;points[i*3+1]=y;points[i*3+2]=z
  }
 }
 return {points,pose}
}
