import assert from 'node:assert/strict'
// With --walk [driver] also follow the route past the two noodle stands
// checking every sleeve, finger and clothing triangle at each step.
// Add --follow for a rolling start, correcting the stick with the
// camera as it turns. --hz=24 (or 20/30/60) changes the sample rate.
import {packed,ids,streetView,joint,doorContact} from './foot-scene.js'
import {contactProbe,shopSlice} from './mesh-contact.js'
import {OnFoot} from '../js/onfoot.js'
import {buildFolk} from '../js/folk.js'
import {streetFloor,laneHeight} from '../js/street-floor.js'
import {sharedUniforms} from '../js/env.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Feet,streetGap} from '../js/feet.js'
const cp=await packed('data/crowd.png')
let standing=0,walking=0,moved=0,onBridge=0,contacts=0,diners=0,settings=0,seated=0,askew=0
for(const key of ['tp','nfa']){
 const K=TRACKS[key],wp=await packed(K.dir+'world.png'),t=trackFromPack(wp)
 const gp=await packed(K.dir+'ground.png')
 t.dress(K,false);lie(t,new Ground(gp))
 const ground=t.land.feet=new Feet(gp,t.land)
 // The crowd can change shifts while a driver stays on this corner.
 // Check the sub-cell distances near walls, including the signed depth
 // used to compare two marks underneath an awning.
 const centre=t.pos(key==='tp'?4433:921,0)
 ground.sd(centre.x,centre.z)
 const clip=x=>Math.min(.315,Math.max(-.315,x))
 let edges=0
 for(let a=-54;a<=54;a++)for(let c=-54;c<=54;c++){
  const x=centre.x+.177*a,z=centre.z+.179*c
  const exact=ground.sd(x,z)
  assert.equal(clip(streetGap(ground,x,z)),clip(exact))
  assert.equal(Math.min(.315,streetGap(ground,x,z,true)),Math.min(.315,exact))
  if(Math.abs(exact)<.18)edges++
 }
 assert.ok(edges>45,key+' missing obstacle samples')
 const sh=sharedUniforms()
 const fp=await packed(K.dir+'folk.png')
 const f=buildFolk(fp,sh,{U:sh,mat:{fragmentShader:''}},cp)
 const pr=await packed(K.dir+'props.png')
 const geo=(pk,p,n,i)=>({attributes:{position:{array:pk.get(p)},aN:{array:pk.get(n)}},index:{array:pk.get(i)}})
 const world={g:{strip:{children:[]},terrain:{children:[]}}}
 for(const [k,o,sc,,p,n,,i,r] of wp.h.meshes){
  if(world.g[k])world.g[k].children.push({userData:{o,r,g:[geo(wp,p,n,i)]},matrix:{elements:[sc]}})
 }
 const props={group:{children:pr.h.m.map(m=>({userData:m,geometry:geo(pr,m.p,m.n,m.i)}))}}
 f.tidy(t,ground)
 const s=f.street,b=s.base,old=b.slice()
 streetFloor(s,world,props)
 // Planning in another district must never rebuild the 32 m walking
 // window under the player. A new crowd can still use the same space.
 const load=ground.body.load
 ground.body.load=()=>assert.fail(key+' replaced the player window at shift change')
 for(const hour of ['dusk','night','dawn','day'])f.hour(hour)
 ground.body.load=load
 const img=f.U.uLaneY.value.image
 assert.equal(img.data,s.laneY)
 assert.ok(img.width<=2048)
 const {abs,floor}=Math
 const near=(a,b,e=.00004)=>assert.ok(abs(a-b)<e,key+' '+a+' vs '+b)
 // Simulate the normalized, linearly filtered texture lookup in stand().
 function sample(i,phase){
  const u=((i&127)*15+.5+7*(1+phase))/img.width
  const v=((i>>7)+.5)/img.height
  const x=u*img.width-.5,o=floor(v*img.height)*img.width+floor(x)
  const w=x-floor(x)
  return .003*((img.data[o]-128)*(1-w)+(img.data[o+1]-128)*w)
 }
 let crossings=0,shared=0
 const tables=new Set();let level=0,crooked=0
 const matchSetting=(i,x,z,rise)=>{
  const theta=b[i*8+3],sn=Math.sin(theta),c=Math.cos(theta)
  const {a,m}=s.tables
  for(let k=a;k<a+m;k++){
   const j=k*8,dx=b[j]-x,dz=b[j+2]-z
   if(abs(dx*sn+dz*c-.52)>.012||abs(dx*c-dz*sn)>.48)continue
   if(abs(old[j+1]-old[i*8+1])>.008||abs(Math.sin(theta-b[j+3]))>.012)continue
   near(b[j+1]-old[j+1],rise)
   tables.add(k);diners++
   return
  }
  assert.fail('Raised a diner without their stool')
 }
 for(const {a,m,kind} of s.groups)for(let i=a;i<a+m;i++){
  const j=i*8,x=b[j],y=b[j+1],z=b[j+2],r=b[j+4]
  for(const k of [0,2,3,4,5,6,7])assert.equal(b[j+k],old[j+k])
  assert.equal(s.pa[j+1],y)
  const rise=y-old[j+1]
  if(kind===4||kind===5){
   assert.ok(rise>=0&&rise<=.341)
   if(rise)matchSetting(i,x,z,rise)
   // V170: the tools set the tables on the real floor (tools3/sweep.py); the game has hardly any left to lift.
   // Its own map of heights is coarser than a step at a shop door, so only a table in the wrong place is caught here
   else if(!s.off[i]){level++;if(abs(y-ground.y(x,z))>.32)crooked++}
   if(key==='tp'&&Math.hypot(x-2286.31,z-977.49)<.8){
    near(rise,.15,.02);shared++
   }
   continue
  }
  if(kind>=6||s.off[i]===2){assert.equal(y,old[j+1]);continue}
  assert.ok(rise>=0&&rise<.561)
  if(rise>.04)moved++
  if(old[j+1]>ground.y(x,z)+5){onBridge++;assert.ok(rise<.04)}
  // Same pavement as the lead on the bend between the two food stalls.
  if(key==='tp'&&Math.hypot(x-2281.24,z-974.626)<4&&old[j+1]<20.17){
   const h=ground.y(x,z)
   if(h>20.25&&h<20.48){
    near(y,h,.044)
    crossings++
   }
  }
  if(r<=.1){standing++;continue}
  walking++
  // The 15 ground samples also trace the whole lane, including the
  // two turns. A wheel in the middle can leave both ends unobstructed.
  for(let a=-7;a<=7;a++){
   const u=x+Math.sin(b[j+3])*r*a/7,v=z+Math.cos(b[j+3])*r*a/7
   const ix=floor((u-ground.x0)/ground.bc),iz=floor((v-ground.z0)/ground.bc)
   assert.equal(ground.body.parked(ix,iz),0,key+' walking through a parked vehicle '+i)
  }
  let prev
  for(let q=-80;q<=80;q++){
   const u=q/80,d=sample(i,u)
   near(laneHeight(s.laneY,i,u),d)
   assert.ok(rise+d>-.002)
   if(q>-80)assert.ok(abs(d-prev)<.0081)
   prev=d
  }
  if(s.off[i])continue
  // As the player approaches, leave the lane, take a step to one
  // side, then restore the instance without a frame of vertical pop.
  let count=0
  for(let t of [.04,2.21,5.95,8.66]){
   sh.uTime.value=t
   s.visit(x,y,z,(id,X,Y,Z,yaw,k,u)=>{
    if(id!==i)return
    const d=((X-x)*Math.sin(b[j+3])+(Z-z)*Math.cos(b[j+3]))/r
    near(Y,y+sample(i,d))
    s.paint({key:id,x:X,y:Y,z:Z,facing:yaw,phase:u,turn:0,nod:0,look:0,motionCode:k,floorDelta:.021})
    near(s.pa[j+1],Y+.021)
    count++
   },null,r+1)
   s.restore()
   for(let k=0;k<8;k++)assert.equal(s.pa[j+k],b[j+k])
  }
  assert.equal(count,4);contacts+=count
 }
 // V167: the arcade floors lie level with the pavement before them; nobody on this bend has to be lifted out of it any more
 if(key==='tp')assert.equal(crossings,0)
 assert.ok(tables.size+level>50,key+' '+tables.size+' '+level)
 assert.ok(crooked<=level*.03,key+' guests beside the floor '+crooked+' of '+level)
 seated+=level;askew+=crooked
 settings+=tables.size
 for(let i=fp.h.r[6][0];i<fp.h.n;i++){
  if(!tables.has(i))assert.equal(b[i*8+1],old[i*8+1])
 }
 const first=b.slice()
 f.tidy(t,ground,world,props);f.hour('night')
 assert.deepEqual(b,first)
 assert.equal(s.laneY,img.data)
 if(key==='tp'){
  // V167: the houses round this bend stand on wedge-shaped lots and their floors are level with the pavement, so the
  // places are looked for instead of being written down: shutters, folding menus, pillars, the canopy, the drip line.
  // Everything is counted from the kerb: V174 made this street a metre and a half wider on both sides.
  const out=t.at(t.hl,4432)-5.5
  let shutters=0,pillars=0,menus=[]
  for(let u=4420;u<=4444;u+=.1)for(let d=-7;d>=-12.4;d-=.1){
   const {x,z}=t.pos(u,d-out),y=ground.y(x,z)
   if(ground.sd(x,z)<-.3&&d>-9.6&&ground.blind(x,z)){pillars++;continue}
   if(d<-9.6&&ground.sd(x,z)>0){const e=s.fronts(x,y,z,.7);if(e>.24&&e<.42)shutters++}
   if(s.boards(x,y,z,1)<.008&&!menus.some(m=>Math.hypot(m[0]-x,m[1]-z)<1)){menus.push([x,z]);assert.equal(s.boards(x,y+4,z,1),1,'menu must not block an upper storey')}
  }
  assert.ok(shutters>40,'missing shutters at the market '+shutters)
  assert.ok(pillars>20,'missing arcade pillars '+pillars)
  assert.ok(menus.length>=2,'missed the sloping menu panels '+menus.length)
  // A full-depth shop partition used to seal the covered sidewalk.
  // Check the mesh and both distance fields in the fast test, too.
  for(let i=0;i<=170;i++){
   const u=4424.75+i*.1
   let gap=0
   for(let j=0;j<44;j++){
    const {x,z}=t.pos(u,-11-out+j*.055)
    gap=Math.max(gap,Math.min(ground.sd(x,z),ground.lens.sd(x,z),s.fronts(x,ground.y(x,z),z,1)))
   }
   assert.ok(gap>.43,'covered sidewalk closed at '+u+', gap '+gap)
  }
  // The underside of the arcade holds the lens down; a second level above it and a low view below it are unaffected.
  // Under the roof the rain leaves the sleeves alone, on the kerb it does not.
  const map=s.arcade
  let under=0
  for(let u=4420;u<=4444;u+=2){
   const {x,z}=t.pos(u,-9.4-out),y=ground.y(x,z),h=s.headroom(x,y,z,y+4.5)-y
   assert.ok(h>1.9&&h<3.6,'no roof over the walk at '+u+' '+h)
   near(s.headroom(x,y,z,y+1.8),y+1.8);near(s.headroom(x,y+3.6,z,y+4.8),y+4.8)
   if(map.shoulder(x,y,z)>.96)under++
   const o=t.pos(u,-6.4-out);assert.ok(map.shoulder(o.x,ground.y(o.x,o.z),o.z)<.05,'open kerb '+u)
  }
  assert.ok(under>=11,'sleeves under shop roof '+under)
  if(process.argv.includes('--walk'))await market(t,f,sh,props)
 }
 f.dispose()
}
assert.ok(standing>1650&&walking>390&&moved<60/* since V170 they are set on the ground when the town is built */&&contacts>1200&&onBridge>0)
console.log('Street shoes, lane continuity and overpass separation',{standing,walking,moved,onBridge,contacts,diners,settings,seated,askew})

async function market(t,folk,sh,props){
 const selected=process.argv.slice(2).filter(x=>!x.startsWith('--'))
 const follow=process.argv.includes('--follow')
 const hz=Number(process.argv.find(x=>x.startsWith('--hz='))?.slice(5)??30)
 assert.ok(Number.isFinite(hz)&&hz>=20&&hz<=120)
 const s=4420,d=-6.15,psi=t.th_(s),o=t.pos(s,d)
 const start=4424.75,{x,z}=t.pos(start,-11.05),dt=1/hz
 for(const id of selected.length?selected:ids){
  const {view,car,actor,cv}=await streetView(id)
  const player={...car,x:o.x,y:o.y+.5,z:o.z,psi,vx:0,vz:0,spd:0,r:0}
  view.track=t
  cv.pose({x:o.x,y:player.y,z:o.z,psi,th:psi,s,d,hcg:.5,gx:0,gy:1,gz:0,
   pit:0,rol:0,w:[0,1,2,3].map(()=>({sp:0,st:0,z:0,rot:0,y:0})),st:0,steerIn:0},0)
  cv.g.updateMatrixWorld(true)
  for(const tod of ['day','night']){
   folk.hour(tod)
   if(id==='tsubame'&&tod==='day'){
    for(const [spot,d,lift] of [[4427.66,-10.95,false],[4431.52,-10.19,true]]){
     const w=new OnFoot(view,actor,()=>{},{car:player,folk})
     // The open line moved behind the stall. Check both
     // the old mark with no obstruction and the occupied sightline.
     const at=t.pos(spot,d),a=t.th_(spot),l=w.local(at.x,at.z,{})
     assert.ok(w.stood([l.x,l.z,w.psi-a]))
     Object.assign(w,{cy:a+.026,cp:-.152,follow:1,cd:3.05})
     sh.uTime.value=.682
     const cam={}
     for(let i=0;i<46;i++){
      w.move(0,0,0);w.step(1/60);sh.uTime.value+=1/60
      w.people.present();folk.street.life.tick(sh.uTime.value)
      w.draw(cam,1/60)
      assert.ok(cam.p.y<23.18,'lens passed through market canopy')
     }
     if(lift)assert.ok(w.above>.4,'clear a market customer behind the driver')
     else assert.ok(w.above<.1,'no lift needed at the open shutter')
     w.dispose()
    }
   }
   sh.uTime.value=.72
   const w=new OnFoot(view,actor,()=>{},{car:player,folk})
   const pos=w.local(x,z,{})
   assert.ok(w.stood([pos.x,pos.z,w.psi-t.th_(start)]))
   // Include both rows. All the transparent shop windows on this
   // block are on the opposite side of the road from the shutter.
   const shops=shopSlice(w,props,t.pos(4433,0),17)
   assert.ok(shops.tags.some(q=>q.material===21)&&shops.tags.some(q=>q.glass))
   const probe=contactProbe(w,shops),name=id+' market '+tod
   const palms=[10,16].map(bone=>({bone,surface:doorContact(actor,bone)}))
   let gap=Infinity,hands=Infinity,frames=0,peak=0,end=start,wall=1,stuck=0,board=1
   function advance(press,a,delta){
    w.move(press*Math.cos(a),press*Math.sin(a),0)
    w.step(delta)
    sh.uTime.value+=delta
    w.people.present()
    folk.street.life.tick(sh.uTime.value)
    w.draw({},delta)
   }
   if(follow)for(let i=0;i<34;i++){
    advance(0,0,1/60)
    assert.equal(probe(),null,name+' at rest '+i)
   }
   // Same destination for everyone. Allow the old tea grower's shorter
   // stride and slower pace, but fail on a stall before the last cart.
   for(let i=0;i<20/dt&&end<4441;i++){
    const b=w.body
    const k=follow?Math.min(1,Math.max(0,(24*i/hz-8)/7)):1
    // Steering is camera-relative, including the standing start.
    const a=t.th_(t.locateFull(b.x,b.z,{}).s)-w.cy
    advance(.89*k*k*(3-2*k),a,dt)
    const last=end
    end=t.locateFull(b.x,b.z,{}).s
    stuck=k>.98&&end-last<.17*dt?stuck+dt:0
    assert.ok(stuck<.68,name+' failed to round an obstacle at '+end)
    board=Math.min(board,folk.street.boards(b.x,b.y,b.z,1))
    wall=Math.min(wall,folk.street.fronts(b.x,b.y,b.z,1))
    peak=Math.max(peak,w.acting.squeeze)
    for(const p of w.people.close){
     const d=Math.hypot(b.x-p.x,b.z-p.z)-p.room
     gap=Math.min(gap,d)
     if(p.counter){
      // Collision centre lies closer to the stove. The painted boots
      // must not move when a nearby customer catches the cook's eye.
      assert.equal(folk.street.pa[8*p.key],folk.street.base[8*p.key])
      assert.equal(folk.street.pa[8*p.key+2],folk.street.base[8*p.key+2])
     }
     if(d>.35)continue
     for(const {bone,surface} of palms){
      const v=joint(w,bone).applyMatrix4(w.space)
      if(Math.hypot(v.x-p.x,v.z-p.z)>p.radius+.24)continue
      const room=surface(w,finger=>{
       finger.applyMatrix4(w.space)
       return Math.hypot(finger.x-p.x,finger.z-p.z)-p.radius
      },false)
      assert.ok(room>=-.002,name+' finger '+bone+' near '+p.key+' at '+i+' clearance '+room)
      hands=Math.min(hands,room)
     }
    }
    frames++
    const hit=probe()
    assert.equal(hit,null,name+' frame '+i+' at '+end.toFixed(2)+' '+JSON.stringify(hit))
   }
   assert.ok(end>=4441&&peak>.2&&gap>=-.002&&gap<.32,name+' '+[end,peak,gap])
   assert.ok(board>.34&&board<.56,name+' menu board clearance '+board)
   assert.ok(wall>.42&&wall<.64,name+' shutter clearance '+wall)
   console.log(name,frames,'frames, closest clearance (m)',gap.toFixed(3),'fingers',hands.toFixed(3),'fronts',wall.toFixed(3))
   w.dispose()
  }
 }
}
