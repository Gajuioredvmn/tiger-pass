import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {KIND} from '../js/traffic.js'
import {TrafficView,join} from '../js/traffic-view.js'

// Run the live instance and level-of-detail code without a GPU.
const load=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL('../data/cars/'+f,import.meta.url))).toString('base64')))
// The second pack brings the lorries, the coach and the services.
const data=join(await load('street.png'),await load('street2.png'))
const {h,get}=data
const ctx=new Proxy({},{get(){return ()=>{}}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const view=new TrafficView(data,{},{
 scene:{add(){},remove(){}},cars:[],qn:'low'
})
const cam={position:{x:0,y:1,z:0},fov:60}
const traffic=(kind,x=5,v=10)=>({
 kind,K:KIND[kind],no:1146,v,x,y:0,z:0,psi:0,pit:.04,rol:0,spin:1,steer:.08,
 fade:1,gr:.01,ls:180,ld:2,paint:[.3,.44,.22],flags:0,lamp:15,dents:[],hurt:0
})
const draw=(list,dt=1/60)=>view.draw(list,cam,dt,.9,null,1)
for(const kind in KIND){
 const b=traffic(kind),k=view.parts[kind]
 for(const [i,d] of [5,26,130].entries()){
  b.x=d
  draw([b])
  assert.deepEqual(k.body.map(m=>m.visible),[0,1,2].map(l=>l===i))
  assert.equal(k.body[i].geometry.instanceCount,1)
  for(const glass of k.glass)if(i===2)assert(!glass.visible)
  assert([...view.data].every(Number.isFinite),kind)
  assert(Math.abs(view.data[11]-.01)<1e-5,'suspension pitch moved the ground shadow')
 }
 if(b.K.two){
  const p=h.cars[kind].parts
  for(const [j,up] of p.legs_up.entries()){
   const down=p.legs_down[j]
   assert.equal(up.sc,down.sc)
   assert.deepEqual(get(up.i),get(down.i))
   const a=get(up.p),z=get(down.p)
   assert.equal(a.length,z.length)
   let floor=10,step=10
   for(let i=0;i<z.length;i+=4){
    assert.equal(a[i+3],z[i+3])
    step=Math.min(step,a[i+1]*up.sc)
    floor=Math.min(floor,z[i+1]*down.sc)
   }
   assert(floor>=-.002&&floor<.017&&step>.29&&step<.33)
  }
  for(const hz of [24,30,60,90,120]){
   const a=traffic(kind),step=v=>{
    const old=a.footPose??0
    a.v=v
    draw([a],1/hz)
    assert(Math.abs(old-a.footPose)<=3.61/hz)
    assert(Math.abs(k.legs[0].geometry.attributes.aStep.getX(0)-a.footPose)<1e-6)
   }
   step(5)
   for(let i=0;i<hz;i++)step((i%2)?1.6:.4)
   assert.equal(a.footPose,1)
   for(let i=0;i<hz;i++)step((i%2)?1.1:3)
   assert.equal(a.footPose,0)
  }
 }
}
const list=Array.from({length:29},(_,i)=>traffic(Object.keys(KIND)[i%11],3+i))
draw(list)
assert.equal(view.st.near,1)
assert.equal(view.st.mid,28)
assert.equal(view.st.far,0)
draw([])
assert.equal(view.g.children.filter(x=>x.visible).length,0)
view.dispose()
console.log('11 road vehicles, all distance levels and 24–120 Hz rider starts and stops passed')
