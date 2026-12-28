// The points of a figure where the vertex shader puts them (driver-model.js, hand-signs.js): the same dual quaternions, the same fingers.
export function skinned(f,body=f.skin.geometry){const A=body.attributes,P=A.position,B=A.bones,W=A.weights,G=A.grip,C=A.arc,D=A.digit,U=f.U,n=17,R=[],E=[]
 for(let i=0;i<n;i++){const e=f.m[i].elements,q=quat(e),[x,y,z,w]=q,a=.5*e[12],b=.5*e[13],c=.5*e[14];R.push(q);E.push([a*w+b*z-c*y,b*w+c*x-a*z,c*w+a*y-b*x,-a*x-b*y-c*z])}
 const bend=[U.handBend.value.x,U.handBend.value.y],dig=U.digits?.value,sp=U.splay?[U.splay.value.x,U.splay.value.y]:[0,0],fold=[U.foldL.value.toArray(),U.foldR.value.toArray()],raw=W.normalized?1:255
 return(i,out=[0,0,0])=>{const j=B.getX(i),k=B.getY(i),l=B.getZ(i),hand=j===10?0:j===16?1:-1;let f=hand<0?0:bend[hand];const d=D&&hand>=0?D.getX(i):0;if(d&&dig&&dig[d+6*hand]>-5)f=dig[d+6*hand]
  let x=P.getX(i)/16000,y=P.getY(i)/16000,z=P.getZ(i)/16000;if(hand>=0&&(d===2||d===3)&&sp[hand]){const o=U.handRo.value[hand],al=U.handAl.value[hand],th=U.handTh.value[hand],a=((x-o.x)*al.x+(y-o.y)*al.y+(z-o.z)*al.z)/o.w-.1,s=Math.max(a,0)*o.w*(d===2?1:-1)*sp[hand];x+=th.x*s;y+=th.y*s;z+=th.z*s}
  if(f){const h=f*.001,c=f*(1-f)*4/3000;x+=G.getX(i)*h+C.getX(i)*c;y+=G.getY(i)*h+C.getY(i)*c;z+=G.getZ(i)*h+C.getZ(i)*c}
  let w0=W.getX(i)/raw,w1=W.getY(i)/raw,w2=W.getZ(i)/raw;const a0=w0,a1=w1,r0=R[j],r1=R[k],r2=R[l],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(dot(r0,r1)<0)w1=-w1;if(dot(r0,r2)<0)w2=-w2
  let qx=w0*r0[0]+w1*r1[0]+w2*r2[0],qy=w0*r0[1]+w1*r1[1]+w2*r2[1],qz=w0*r0[2]+w1*r1[2]+w2*r2[2],qw=w0*r0[3]+w1*r1[3]+w2*r2[3];const s=1/Math.hypot(qx,qy,qz,qw),e0=E[j],e1=E[k],e2=E[l];qx*=s;qy*=s;qz*=s;qw*=s
  const dx=(w0*e0[0]+w1*e1[0]+w2*e2[0])*s,dy=(w0*e0[1]+w1*e1[1]+w2*e2[1])*s,dz=(w0*e0[2]+w1*e1[2]+w2*e2[2])*s,dw=(w0*e0[3]+w1*e1[3]+w2*e2[3])*s
  const cx=qy*z-qz*y+qw*x,cy=qz*x-qx*z+qw*y,cz=qx*y-qy*x+qw*z;out[0]=x+2*(qy*cz-qz*cy)+2*(qw*dx-dw*qx+qy*dz-qz*dy);out[1]=y+2*(qz*cx-qx*cz)+2*(qw*dy-dw*qy+qz*dx-qx*dz);out[2]=z+2*(qx*cy-qy*cx)+2*(qw*dz-dw*qz+qx*dy-qy*dx)
  const g=(j===8&&k===9||j===9&&k===8)?0:(j===14&&k===15||j===15&&k===14)?1:-1;if(g>=0){const t=a0*a1*4;out[0]+=fold[g][0]*t;out[1]+=fold[g][1]*t;out[2]+=fold[g][2]*t}
  return out}}
function quat(e){const a=e[0],b=e[4],c=e[8],d=e[1],f=e[5],g=e[9],h=e[2],k=e[6],l=e[10],t=a+f+l;let x,y,z,w;if(t>0){const s=.5/Math.sqrt(t+1);w=.25/s;x=(k-g)*s;y=(c-h)*s;z=(d-b)*s}else if(a>f&&a>l){const s=2*Math.sqrt(1+a-f-l);w=(k-g)/s;x=.25*s;y=(b+d)/s;z=(c+h)/s}else if(f>l){const s=2*Math.sqrt(1+f-a-l);w=(c-h)/s;x=(b+d)/s;y=.25*s;z=(g+k)/s}else{const s=2*Math.sqrt(1+l-a-f);w=(d-b)/s;x=(c+h)/s;y=(g+k)/s;z=.25*s}return[x,y,z,w]}
