// Listener space is +X right, +Y up, -Z ahead as in Web Audio.
// Recompute the basis at each camera cut, including a glance down.
export function project(cam,x,y,z){
 const p=cam?.p,q=cam?.q;
 if(!q||!p)return [0,0,-1];
 const dx=x-p.x,dy=y-p.y,dz=z-p.z;
 const fx=q.x-p.x,fy=q.y-p.y,fz=q.z-p.z;
 const ground=Math.hypot(fx,fz)||1,len=Math.hypot(ground,fy);
 const side=(fx*dz-fz*dx)/ground;
 const up=(dy*ground-fy*(fx*dx+fz*dz)/ground)/len;
 const a=cam.roll||0,c=Math.cos(a),s=Math.sin(a);
 return [side*c-up*s,up*c+side*s,-(dx*fx+dy*fy+dz*fz)/len];
}
export function localSound(cam,car,fwd,side,up,inside){
 const c=Math.cos(car.psi||0),s=Math.sin(car.psi||0);
 const p=inside?cam.p:car;
 return project(cam,p.x+c*fwd-s*side,(p.y||0)+up,p.z+s*fwd+c*side);
}
export function direction(v){
 return Math.max(-.94,Math.min(.94,v[0]/Math.max(.25,Math.hypot(...v))));
}
export function place(node,position,now,fade=0){
 if(!node)return;
 if(node.pan){
  const pan=direction(position);
  if(fade)node.pan.setTargetAtTime(pan,now,fade);else node.pan.value=pan;
  return;
 }
 if(!node.positionX){node.setPosition(...position);return;}
 const axes=[node.positionX,node.positionY,node.positionZ];
 for(let i=0;i<3;i++){
  if(fade)axes[i].setTargetAtTime(position[i],now,fade);
  else axes[i].value=position[i];
 }
}
export function point(ctx,out,v,headphone=true){
 let node;
 if(ctx.createPanner){
  node=ctx.createPanner();
  // Dry level already accounts for distance. Avoid doubling attenuation.
  node.rolloffFactor=0;
  node.panningModel=headphone?'HRTF':'equalpower';
 }else if(ctx.createStereoPanner)node=ctx.createStereoPanner();
 if(node){place(node,v,ctx.currentTime);node.connect(out);}
 return node;
}
