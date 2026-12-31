// 跨年煙火這一場本身：天上放到哪裡、欄杆邊的人在做什麼、聽到什麼。你靠著車、到處走、坐進車裡、開下山，都是同一場，不會停也不會重來
// The New Year show as something that happens in the world. It belongs to nobody: whoever leans, walks, sits at the wheel or drives away is under the same sky.
import * as T from '../lib/three.module.min.js'
import {Show,LENGTH,SITES} from './fireshow.js'
import {EveCrowd} from './eve-crowd.js'
/** the middle of the show, in metres of the cliff road's world */
const MID=SITES[3]
export class Fest{
 /** eye: x, z of whoever it is turned to; at: seconds after midnight; event(name, place, what) */
 constructor(view,eye,event,{at=-20,year=2027}={}){this.view=view;this.event=event;this.fw=view.blaze(true);this.lag=0;this.part=null
  const V=(x,y,z)=>new T.Vector3(x,y,z),F=view.folk
  /* nobody goes home tonight */if(F){F.h_=(view.kit.hear||{})[view.todN]||view.todN;F.hour('eve')}
  this.show=new Show(this.fw,eye,{at,year});this.fw.ears.push((what,s,p)=>this.event('fire',V(...p),{what,shell:s}))
  /* the others at the railing (eve-crowd.js) */if(F&&F.C&&view.kit.guests&&view.kit.guests.eve)this.crowd=new EveCrowd(view,this.fw,(k,p,v,late=0)=>this.event('folk',V(p.x,p.y,p.z),{k,v,late}))}
 get t(){return this.show.t}
 get year(){return this.show.year}
 get over(){return this.show.t>=LENGTH}
 /** from any moment on */
 seek(t){this.show.seek(t);this.part=null}
 /** me: {x, z}, whoever the others have to make room for */
 step(dt,me){const S=this.show,t0=S.t;/* lag: how far the radio is ahead (eve-ui.js) */S.step(Math.max(0,dt+(this.lag||0)));this.lag=0;const t=S.t
  for(let n=10;n>0;n--)if(t0<-n&&t>=-n)this.event('count',null,n)
  if(t0<0&&t>=0)this.event('zero')
  const p=S.part;if(p!==this.part){this.part=p;if(p)this.event('part',null,p)}
  if(t0<LENGTH&&t>=LENGTH)this.event('end')
  if(this.crowd)this.crowd.step(dt,t,me)}
 /** where one looks: at what bursts, at what climbs, else at the middle of it all. e: the eye. Writes x, y, z */
 aim(e,out){const F=this.fw,L=F.lights[0]||F.lights[1],s=L&&(F.now-L.t0-L.climb<L.life*.8)?L:F.S.find(s=>s&&F.now-s.t0-s.climb<0&&s.climb>1)
  if(!s){out.x=MID[0];out.y=170;out.z=MID[1];out.k=0;return out}
  const k=Math.max(0,Math.min(1,(F.now-s.t0)/Math.max(.1,s.climb))),q=1-Math.pow(1-k,1.75)
  if(s.K.low){out.x=(s.from[0]+s.at[0])/2;out.y=s.at[1]+40;out.z=(s.from[2]+s.at[2])/2}
  else{out.x=s.from[0]+(s.at[0]-s.from[0])*k;out.y=s.from[1]+(s.at[1]-s.from[1])*q;out.z=s.from[2]+(s.at[2]-s.from[2])*k}
  out.k=1;return out}
 stop(){const F=this.view.folk;if(this.crowd){this.crowd.dispose();this.crowd=null}if(F&&F.h_)F.hour(F.h_);this.view.blaze(false)}
}
