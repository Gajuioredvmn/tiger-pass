// Foot traffic at the Suhua lookout. The cafe tables and the people
// leaning on the rail stay in place throughout the performance.
import {roomFor} from './street-motion.js'
const {hypot,cos,sin,max,min,abs}=Math
// Lots replaces the cars baked into the scenery on arrival. Keep
// parked vehicles in the very same test used to shorten an A* path
// and when looking ahead through an aisle under manual control.
function parkedRoom(w,x,z){
 const lots=w.view.lots
 let space=Infinity
 if(lots?.on)for(const b of lots.L){
  const u=x-b.x,v=z-b.z
  if(b.gone||u*u+v*v>36)continue
  const c=cos(b.psi),s=sin(b.psi)
  space=min(space,max(abs(u*c+v*s)-b.sp.L*.5,abs(v*c-u*s)-b.sp.W*.5))
 }
 return space
}
const turn=[0,.17,-.17,.34,-.34,.5,-.5,.68,-.68,.87,-.87,1.06,-1.06,1.24,-1.24]
const rays=turn.map(a=>({a,c:cos(a),s:sin(a)}))

// Look along a step, not just at its endpoint. A near miss at a chair
// can leave the foot facing the next chair in the same group. See the
// whole group while there is still time to choose a side.
function clearRun(p,x,z,c,s,ahead){
 const land=p.w.land
 let d=ahead
 for(const q of p.near){
  if(!q.fixed)continue
  const u=q.x-x,v=q.z-z,t=u*c+v*s,b=v*c-u*s,r=q.room+.093
  if(t<=0||t>d+r||abs(b)>=r)continue
  d=min(d,max(0,t-Math.sqrt(r*r-b*b)))
 }
 const field=land.S
 // A grazing start may already be inside the comfort margin. Do not
 // call that an obstruction when the player is stepping away.
 const limit=min(.412,field.sd(x,z)-.005,parkedRoom(p.w,x,z)-.005)
 for(let m=.10;m<d;m+=.16){
  const X=x+c*m,Z=z+s*m
  if(field.sd(X,Z)<limit||land.edge(X,Z)<.28||parkedRoom(p.w,X,Z)<limit)return m-.084
 }
 return d
}

// Only the player's current thumb direction matters here. Release or
// reverse and there is no saved destination or move left to play out.
export function terracePass(p,x,z,c,s){
 const w=p.w,land=w.land,b=w.body
 const D=w.view.track.kit?.deck
 const last=p.terrace
 p.terrace=null
 if(!D||!land.S||w.go||w.enter||w.auto||w.input.lengthSq()<=.0144)return
 const mark=land.at(x,z)
 if(mark.d<D.kerb[0]-.64||mark.s>D.s[1]+.1||mark.s<D.s[0])return
 const h=w.view.track.th_(mark.s),along=c*cos(h)+s*sin(h),out=s*cos(h)-c*sin(h)
 // A deliberate push towards a railing or a service window ends at
 // the front of it. Don't skate sideways along a stationary queue.
 const front=abs(along)<.44&&(out>0&&mark.d>D.e-3.7||
  out<0&&mark.d<D.d+2.1&&w.view.track.kit.cafe?.some(q=>q.f===1&&!q.m&&abs(q.s-mark.s)<2.85))
 if(front){
  const room=clearRun(p,x,z,c,s,1.06)
  if(room<1||p.close.some(q=>{
   const u=q.x-x,v=q.z-z,d=u*c+v*s
   return d>0&&d<q.room+1&&abs(v*c-u*s)<q.room+.05
  }))return {aim:0,room,halt:true}
  return
 }
 if(out>.67&&mark.d>D.e-2.3||abs(along)>.65&&
    (along<0?mark.s-D.s[0]:D.s[1]-mark.s)<2.6)return
 // Follow the aisle around posts and benches. When walking across
 // it towards the view, intervene only in a group of spectators.
 const cluster=abs(along)>.58||mark.d>D.d-1.6&&abs(along)>.25||p.near.some(q=>q.fixed&&(q.x-x)*c+(q.z-z)*s>0&&
    abs((q.z-z)*c-(q.x-x)*s)<q.room+.56)
 if(!cluster)return
 if(last&&c*last.c+s*last.s>.998&&w.age<last.until)return p.terrace=last
 const len=(abs(along)>.58?3.65:2.22)+.38*min(1,b.spd/2)
 const straight=clearRun(p,x,z,c,s,len)
 if(straight>=len)return
 let score=-1e6,aim=0,room=straight
 const bias=last&&last.c*c+last.s*s>.88?last.aim:0
 for(const r of rays){
  const {a}=r
  const run=a?clearRun(p,x,z,c*r.c-s*r.s,s*r.c+c*r.s,len):straight
  // Once a turn is in progress, avoid rocking between two equally
  // good detours. A deliberate change of bearing cancels that bias.
  const merit=run*(.53+.47*r.c)-.15*abs(a)-.24*abs(a-bias)
  if(merit>score+.006){aim=a;room=run;score=merit}
 }
 if(!aim||room<.23)return
 return p.terrace={c,s,aim,room,until:w.age+min(.059,.063/max(1,b.spd))}
}


// Reserve places that will still be occupied when we get there. Guests
// crossing the boards are handled by FootTraffic while we are walking.
function seats(w){
 const points=[]
 for(const e of w.crowd?.L||[]){
  const at=e.home||e,a=w.local(at.x,at.z,{})
  const r=e.sit?.59*e.sc:roomFor(e.name,e.sc)
  a.r=w.people.radius+r+.052
  points.push(a)
 }
 return points
}

// Pick a free section *and its approach*. Keep the walking body inside
// the deck. Only the last lean brings the sleeves up against the rail.
export function railSpot(w,reach){
 const t=w.view.track,D=t.kit?.deck
 if(!D)return
 const a=w.world(w.pos.x,w.pos.z,{}),o=t.locateFull(a.x,a.z,{})
 const lo=D.s[0]+1.2,hi=D.s[1]-1.2,base=min(hi,max(lo,o.s))
 const occupied=seats(w),rail=D.rail||D.e+.3
 const d=min(D.e-.385,rail-reach)
 for(let j=0;j<=(hi-lo)*8+2;j++){
  const s=base+(j%2?-1:1)*Math.ceil(j/2)*.25
  if(s<lo||s>hi)continue
  const q=t.pos(s,d,0,{}),m=w.local(q.x,q.z,{})
  let clear=true
  for(const z of [rail-reach,d-.4,d-.84,d-1.26]){
   const c=t.pos(s,z,0,{}),f=w.local(c.x,c.z,{})
   if(w.land.S?.sd(c.x,c.z)<(z===rail-reach?.229:.407)||occupied.some(p=>(p.x-f.x)**2+(p.z-f.z)**2<(p.r+.12)**2)){
    clear=false;break
   }
  }
  if(clear){
   const b=t.pos(s,rail-reach,0,{})
   return {...m,s,at:w.local(b.x,b.z,{}),reach,top:D.top||1.145}
  }
 }
}

// The regular street return map spans 48 m. This is a long, narrow
// terrace. Search only the strip needed for a tap on 'rail' or 'home'.
// Use car coordinates so the parking bay stays aligned with the grid.
const cell=.32
const steps=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
export function terraceRoute(w,end){
 const {pos:a,hull:h,land}=w,D=w.view.track.kit?.deck
 if(!land.S||!D)return null
 const x0=Math.floor(min(a.x,end.x,h.x0)-5),z0=Math.floor(min(a.z,end.z,-4)-2)
 const dx=Math.ceil((max(a.x,end.x,h.x1)+5-x0)/cell)
 const dz=Math.ceil((max(a.z,end.z,D.e-D.kerb[0]+4)+2-z0)/cell)
 if(dx*dz>42000)return null
 const n=dx*dz,room=new Float32Array(n).fill(Infinity)
 const ix=x=>Math.round((x-x0)/cell),iz=z=>Math.round((z-z0)/cell)
 const X=i=>x0+i*cell,Z=j=>z0+j*cell
 const at=k=>({x:X(k%dx),z:Z(k/dx|0)})
 const crowd=seats(w)
 for(const p of crowd){
  const c=ix(p.x),d=iz(p.z),r=Math.ceil((p.r+.5)/cell)
  for(let j=max(0,d-r);j<=min(dz-1,d+r);j++)for(let i=max(0,c-r);i<=min(dx-1,c+r);i++){
   const k=j*dx+i
   room[k]=min(room[k],hypot(X(i)-p.x,Z(j)-p.z)-p.r)
  }
 }
 const u={}
 function clearance(x,z){
  const t=w.world(x,z,u)
  return min(land.sd(t.x,t.z)-.323,parkedRoom(w,t.x,t.z)-.40,max(h.x0-x,x-h.x1,abs(z)-h.w)-.324)
 }
 const g=new Float32Array(n).fill(Infinity),parent=new Int32Array(n)
 const state=new Uint8Array(n),f=new Float32Array(n)
 const queue=[],ei=ix(end.x),ej=iz(end.z),start=iz(a.z)*dx+ix(a.x),goal=ej*dx+ei
 const offer=(k,i,j,d,prev)=>{
  if(!state[k]){queue.push(k);state[k]=1}
  parent[k]=prev;g[k]=d
  const x=abs(ei-i),z=abs(ej-j)
  f[k]=d+1.08*(max(x,z)+.414*min(x,z))
 }
 offer(start,start%dx,start/dx|0,0,-1)
 while(queue.length){
  let b=0
  for(let i=1;i<queue.length;i++)if(f[queue[i]]<f[queue[b]])b=i
  const k=queue[b]
  queue[b]=queue[queue.length-1];queue.pop()
  state[k]=2
  if(k===goal)break
  const x=k%dx,z=k/dx|0
  for(const [di,dj] of steps){
   const i=x+di,j=z+dj,m=j*dx+i
   if(i<0||j<0||i>=dx||j>=dz||state[m]===2)continue
   if(!state[m])room[m]=min(room[m],clearance(X(i),Z(j)))
   const space=room[m]
   if(space<0&&m!==goal){state[m]=2;continue}
   const d=g[k]+(di&&dj?Math.SQRT2:1)*(1+max(0,.38-space)*2.45)
   if(d<g[m]-.0001)offer(m,i,j,d,k)
  }
 }
 if(!state[goal])return null
 const nodes=[end]
 for(let k=parent[goal];k>=0&&k!==start;k=parent[k])nodes.push(at(k))
 // Remove grid corners, retaining a shoulder-width margin in bends.
 function clear(a,b){
  const x=b.x-a.x,z=b.z-a.z,d=hypot(x,z),n=Math.ceil(d/.113)
  for(const p of crowd){
   const u=max(0,min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(d*d||1)))
   if(u>0&&hypot(p.x-a.x-u*x,p.z-a.z-u*z)<p.r+.106)return false
  }
  for(let i=1;i<n;i++){
   const t=i/n
   if(clearance(a.x+t*x,a.z+t*z)<min(.14,.44*d*t,.37*d*(1-t)))return false
  }
  return true
 }
 const route=[]
 let last=a
 for(let k=nodes.length-1;k>0;){
  if(clear(last,end))break
  let i=0,j=k
  while(i+1<j){
   const m=(i+j)>>1
   if(clear(last,nodes[m]))j=m
   else i=m
  }
  if(!j)break
  last=nodes[j];route.push(last);k=j-1
 }
 return route
}
