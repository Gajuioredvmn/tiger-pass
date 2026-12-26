// From the game root, run await (await import('./tests/prop-contacts.js')).contacts().
// Distances are in mm on the final GPU vertex positions, after grip correction.
import {Cabin,loadGrips} from '../js/cabin.js'
import {fetchBuf,parsePack} from '../js/pack.js'
import {feedback} from './grip.js'

const range=(a,b,x)=>Math.min(b,Math.max(a,x))
const pack=async name=>parsePack(await fetchBuf(new URL('../data/'+name+'.png',import.meta.url).href))
const nearCylinder=(x,y,z,start,end)=>Math.hypot(x-range(start,end,x),y,z)
const cutlery=(x,y,z)=>Math.min(
 nearCylinder(x,y,z,-50.5,84.5)-4,
 (Math.hypot((x+6)/36,y/8.6,z/9.5)-1)*9
)
export async function contacts(){
 const gl=document.createElement('canvas').getContext('webgl2')
 const k=new Cabin({},await pack('cabin'),{})
 await loadGrips()
 let result=[],habit,car
 async function driver(id){
  const pk=await pack('cab/'+id)
  habit=id
  car={sp:{id},gear:3,spd:22,brk:0,r:0,steerA:0,beta:0}
  k.dress({id,pk,h:pk.h})
 }
 function group(mesh,obj,kind,frames){
  let low=Infinity,high=-Infinity,spread=0,sampler
  const right=mesh==='right'
  for(const [activity,actTime,steer=0] of frames){
   const event=activity==='light'?{gesture:actTime}:{activity,actTime}
   const pose={dt:1/60,driveTime:6,car,habit,ax:0,ay:0,steer,a:0,b:0,road:0,reach:0,actExit:0,...event}
   k.pose({...pose,resetHands:true})
   k.pose(pose)
   const hand=right?k.p.handR:k.props[mesh]
   const item=k.snacks?.[obj]||k.props?.[obj]
   if(!hand?.visible||!item?.visible||hand.material.uniforms.hiddenHand?.value)throw Error('missing '+[habit,activity,actTime,mesh,obj])
   if(!sampler){
    gl.bindVertexArray(gl.createVertexArray())
    sampler=feedback(gl,hand)
   }
   const {count,data,attrs,capture}=sampler
   capture(hand,count,data)
   const m=item.matrix.clone().invert().elements
   const pads=[Infinity,Infinity],along=[0,0]
   for(let i=0;i<count;i++){
    let finger
    if(right){
     const y=attrs.aP3.getY(i)*k.h.parts.hand.sc
     const z=attrs.aP3.getZ(i)*k.h.parts.hand.sc
     if(z>0)continue
     finger=y>.04?5:y>.012?1:y>-.013?2:0
    }else{
     finger=Math.round(attrs.joint.getZ(i))
     if(attrs.joint.getX(i)<.44)continue
    }
    const id=finger===1?0:finger===(kind==='filter'?2:5)?1:-1
    if(id<0)continue
    const at=j=>1000*(m[j]*data[3*i]+m[j+4]*data[3*i+1]+m[j+8]*data[3*i+2]+m[12+j])
    const x=at(0),y=at(1),z=at(2)
    const d=kind==='spoon'?cutlery(x,y,z):kind==='paper'?Math.hypot(x,y,z)-14.5:
      kind==='filter'?nearCylinder(x,y,z,-24,68)-4.17:nearCylinder(x,y,z,-21,43)-1.72
    if(d<pads[id]){pads[id]=d;along[id]=x}
   }
   if(pads.some(d=>!Number.isFinite(d)||d<-.62||d>.48))
    throw Error('contact '+[habit,activity,actTime,mesh,obj,steer,pads])
   spread=Math.max(spread,Math.abs(along[0]-along[1]))
   if(kind==='stem'&&spread>10)throw Error('stem grip too wide '+spread)
   low=Math.min(low,...pads)
   high=Math.max(high,...pads)
  }
  result.push({habit,mesh,obj,count:frames.length,low,high,spread})
 }
 for(const id of ['tsubame','kitsune']){
  await driver(id)
  group('leaf','sweet','stem',[.42,.63,.88,1.09,6.18,6.47,6.75].map(t=>['pop',t]))
  group('right','film','paper',[1.34,1.41,1.5,1.64,1.78,1.95,2.09].map(t=>['unwrap',t]))
 }
 const receiving=(at)=>[
  ...[.56,.65,.74,.88,1.03,1.13].flatMap(t=>[['offer',at+t],['retrieve',1.14-t]]),
  ...[-.86,-.52,-.21,0,.23,.51,.87].map(turn=>['drink',1.31,turn])
 ]
 group('right','sweet','stem',receiving(1.86))
 await driver('okami')
 group('right','stick','filter',receiving(1.12))
 group('smoker','stick','filter',[.6,.75,.97,2.65,2.8].map(t=>['light',t]))
 await driver('shihu')
 group('leaf','spoon','spoon',[.5,.6,.94,1.12,1.35,1.73,2.07].map(t=>['meal',t]))
 if(gl.getError())throw Error('GL feedback error')
 return result
}
