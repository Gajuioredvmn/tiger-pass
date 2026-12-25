// Driver coordinates in metres: positive right and forward. Ax and ay
// are accelerations in the car's frame, irrespective of camera yaw.
const limit=(x,r)=>r*Math.tanh(x/r);

// Exact critically damped step for a constant target. Keep velocity on
// load reversal, including between braking and the first steering input.
function follow(state,key,target,hz,dt){
 const velocity=key+'V',delta=state[key]-target;
 const slope=(state[velocity]||0)+hz*delta, decay=Math.exp(-hz*dt);
 state[key]=target+(delta+slope*dt)*decay;
 state[velocity]=(slope-hz*slope*dt-hz*delta)*decay;
}

export function seatMotion(car,clock,dt,shift=0){
 let p=car.posture;
 if(!p||p.reset!==car.resetId||clock<p.clock||clock-p.clock>.25){
  p=car.posture={reset:car.resetId,forward:0,right:0,reach:0,brace:0,
   eyeForward:0,eyeRight:0,sloshX:0,sloshZ:0};
 }
 p.clock=clock;
 const ax=car.ax||0,ay=car.ay||0;
 const brake=Math.max(0,-ax),slip=Math.min(1,Math.abs(car.beta||0)*3);
 const step=Math.max(0,Math.min(.1,dt));
 // Seat back arrests acceleration sooner than the belt arrests braking.
 follow(p,'forward',limit(-ax*.0075,ax<0?.083:.034),16,step);
 follow(p,'right',limit(-ay*.0055,.061),12,step);
 follow(p,'reach',shift,24,step);
 follow(p,'brace',limit(brake*.092+Math.abs(ay)*.035+slip*.26,1),19,step);
 // The neck compensates for lateral load so the horizon remains stable.
 follow(p,'eyeForward',p.forward*.88+.013*p.reach,24,step);
 follow(p,'eyeRight',p.right*(.72-.21*slip)+.009*p.reach,21,step);
 // Free surface slope. Liquid rises opposite the acceleration.
 follow(p,'sloshX',limit(-ay/9.81,.39),14,step);
 follow(p,'sloshZ',limit(ax/9.81,.39),14,step);
 return p;
}

// Both first-person sleeves and the outside driver's arms use the
// dimensions of their own mesh. Shoulder glide absorbs excess reach.
export function solveArm(wrist,shoulder,pole,fore,upper){
 const axis=shoulder.clone().sub(wrist);
 const span=axis.length();
 if(span<1e-7)axis.set(0,0,1);else axis.normalize();
 // Let the shoulder blade glide forward on a sudden full-lock input.
 // Ease into full extension so the elbow cannot snap straight or stretch.
 const limit=fore+upper-.085;
 const distance=span>limit?limit+.048*Math.tanh((span-limit)/.048):Math.max(span,Math.abs(fore-upper)+.001);
 shoulder.addScaledVector(axis,distance-span);
 const along=(distance*distance+fore*fore-upper*upper)/(2*distance);
 pole.addScaledVector(axis,-pole.dot(axis));
 if(pole.lengthSq()<1e-9)pole.set(Math.abs(axis.x)<.9?1:0,0,Math.abs(axis.x)<.9?0:1).cross(axis);
 pole.normalize();
 return wrist.clone().addScaledVector(axis,along)
   .addScaledVector(pole,Math.sqrt(Math.max(0,fore*fore-along*along)));
}
