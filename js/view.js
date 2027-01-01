import {lampsIn,near} from './passing.js';
import {StaticSpans} from './static-spans.js';
import {drawAhead} from './sim.js';
import {ReflectionDetail} from './reflection-detail.js'
import {seatTrim} from './cabin-visibility.js'
import {prepareCrowdHair} from './town-hair.js'
import {skyChange,trackSky} from './daylight.js'
import {DayShadow} from './day-shadow.js'
import{TrafficView,join}from'./traffic-view.js';import {Cafe} from './cafe.js';import {guests} from './guests.js';import {placeOf} from './onfoot.js';import {Feet} from './feet.js';import {Signals} from './signals.js';import {Railway} from './railway.js';import {Planes} from './planes.js';import {Roof} from './roof.js';import {Hide,around} from './hide.js';import {prepareSeat,showSeat} from './seated-driver.js';
import {DriverReflection,loadHead} from './mirror-driver.js';
// Everything on screen: asset loading, the shared scene, lighting rig, effects, post, and quality scaling
import * as T from '../lib/three.module.min.js';
import {parsePack,fetchBuf,assetURL} from './pack.js';import {bitmap,texArray,buildWorld,LAYERS} from './world.js';import {bend,seen} from './eyelens.js';import {riverOf} from './river.js';import {Fit} from './fit.js';import {frontAngle,steeringAngle} from './steering.js';import {legsFor} from './legs.js';import {Bore,LINK,linksOf} from './through.js';import {Vista,graft} from './vista.js';import {Fireworks} from './fireworks.js';import {buildVeg} from './veg.js';import {buildProps,finishStreet} from './props.js';import {buildFolk} from './folk.js';import {lookoutParking} from './lookout-parking.js';import {Bends} from './gatefx.js';import {KIND} from './traffic.js';import {Storm} from './storm.js';import {Air} from './air.js';import {Ground,lie} from './open.js';import {carMaterials,CarView,GEO,placeHub} from './carview.js';import {Rig} from './light.js';import {makeSky,TOD} from './sky.js';import {Post} from './post.js';import {sharedUniforms,applyTOD} from './env.js';import {FX,makeWipers,wiperMotion} from './fx.js';import {trackFromPack} from './track.js';import {TRACKS} from './tracks.js';import {buildPlain} from './plain.js';import {buildLand} from './land.js';import {Belt} from './belt.js';import {Train} from './train.js';import {Wood} from './wood.js';import {Gorge} from './gorge.js';import {setLayers} from './world.js';import {Manga} from './manga.js';import {Panels} from './panels.js';import {Cabin} from './cabin.js';import {kitFiles,openKit,trimArray,putCloth,TRIM} from './cabins.js';import {EYE,SEAT} from './cam.js';import {PAINTS} from './cars.js';import {Shop} from './shop.js';
export const QUAL={high:{px:2.15e6,ms:4,far:1300,cube:128,smoke:1,fade:[46,60,96,140],prop:780,lod:0,near2:1,storm:.9},mid:{px:1.35e6,ms:4,far:1000,cube:96,smoke:.8,fade:[36,48,80,118],prop:600,lod:1,near2:1,storm:.7},low:{px:.62e6,ms:2,far:700,cube:64,smoke:.55,fade:[24,32,56,84],prop:450,lod:1,near2:0,storm:.45}};
const cl=(v,a,b)=>v<a?a:v>b?b:v;
/** the picture of crushed stone belongs to 北橫; other roads with a slide on them borrow it */
const SCREE=['data/bh/lx0_a.webp','data/bh/lx0_n.webp'],needScree=K=>K.land!=='bh'&&(K.surf||[]).some(q=>q[2]==='gravel');
export const carFile=id=>`data/cars/${id}.png`;
/** the triangles of a street lie in the order of how thick the things are that they belong to (tools2/bysize.py). lv: how many it takes for everything of this thickness and more */
const THICK=[1.28,.64,.32,.16,.08,.04,.02];
/** draw only what is at least t metres thick */
const part=(m,t)=>{let j=0;while(j<7&&THICK[j]>t)j++;m.geometry.setDrawRange(0,j<7?m.userData.lv[j]:Infinity);};
/** what stands in front is painted first and the ground under everything last, so that points nobody sees are not painted */
const rank=(g,k)=>g.traverse(m=>{if(m.isMesh&&!m.renderOrder&&!m.material.transparent)m.renderOrder=k;});
/** how far a point is from a box */
const reach=(b,p)=>{const x=Math.max(b[0]-p.x,0,p.x-b[3]),y=Math.max(b[1]-p.y,0,p.y-b[4]),z=Math.max(b[2]-p.z,0,p.z-b[5]);return Math.sqrt(x*x+y*y+z*z);};
export class View{
 constructor(canvas,o={}){this.cv=canvas;this.q=QUAL[o.q||'high'];this.qn=o.q||'high';const r=this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false,depth:false,preserveDrawingBuffer:!!o.keep,alpha:false});r.outputColorSpace=T.LinearSRGBColorSpace;r.autoClear=false;r.info.autoReset=false;r.sortObjects=true;this.sh=sharedUniforms();this.post=new Post(r,this.q.ms,this.qn!=='low');this.scene=new T.Scene();this.scene.matrixWorldAutoUpdate=false;this.cam=new T.PerspectiveCamera(60,2,.12,9000);this.cars=[null,null];this.sized=new Fit(o.scale);this.pPV=new T.Matrix4();this.cut=true;this.time=0;this.sv=new T.Vector4();this.belt=new Belt(this);}
 async load(prog,road='tiger'){const K=TRACKS[road]||TRACKS.tiger;
  const base=[...new Set([this.first||'tsubame',this.second||'kitsune'])].map(carFile).concat(LAYERS.flatMap(n=>[`tex/${n}_a.webp`,`tex/${n}_n.webp`]),...(this.qn==='low'?[]:['tex/height.webp']),'tex/cloud.webp','tex/sky_day.webp','tex/sky_dusk.webp','tex/sky_night.webp','tex/leaf.webp','tex/leaf_n.webp','tex/imp.webp','tex/imp_n.webp','data/sets.png','tex/shoe.webp','tex/sfx.webp','tex/eyes.webp','tex/decals.webp','tex/gates.webp','data/cabin.png',TRIM,...kitFiles(this.first||'tsubame'));
  await this.fetchAll([...base,...this.roadFiles(K)],p=>prog&&prog(p*.86));
  const{bm,tx,pk}=this.io(),step=async p=>{prog&&prog(p);await new Promise(r=>setTimeout(r,0));};
  const ren=this.r,sh=this.sh,scene=this.scene;await step(.87);
  const ia=[],ib=[];for(const n of LAYERS){ia.push(await bm(`tex/${n}_a.webp`));ib.push(await bm(`tex/${n}_n.webp`));}const A=texArray(ren,ia,1024,true,this.qn==='low'?4:8),N=texArray(ren,ib,512,false,4);ia.concat(ib).forEach(b=>b.close());await step(.91);
  sh.uSeaT.value=await tx('tex/cloud.webp',0,1,T.RepeatWrapping);sh.uSeaT.value.wrapT=T.RepeatWrapping;this.rig=new Rig(ren,sh,this.q.cube);
  const sky=this.sky=makeSky(sh);scene.add(sky.mesh);sky.mesh.layers.enable(1);this.info=await(await fetch('data/sky.json')).json();const texs=this.texs={lm:null};for(const k of['day','dusk','night'])texs[k]=await tx(`tex/sky_${k}.webp`,1,0,T.RepeatWrapping);
  const vt=this.vt={arrA:A,arrN:N};vt.leaf=await tx('tex/leaf.webp',1,1,0,4);vt.leafN=await tx('tex/leaf_n.webp',0,1);vt.imp=await tx('tex/imp.webp',1,1,0,2);vt.impN=await tx('tex/imp_n.webp',0,1);this.sg={value:null};if(this.qn!=='low')vt.hgt=await tx('tex/height.webp',0,1,T.RepeatWrapping,4),vt.hgt.wrapT=T.RepeatWrapping;this.gt={value:await tx('tex/gates.webp',1,1,0,8)};/* the signs beside the bends that have to be conquered, one sheet for all roads */
  await this.lay(K);await step(.96);
  this.cpk=new Map();this.due=new Map();for(const id of new Set([this.first||'tsubame',this.second||'kitsune']))this.cpk.set(id,pk(carFile(id)));this.gauge=new Gauge();this.cm=carMaterials(sh,{sg:this.sg,gauge:this.gauge.t,decal:await tx('tex/decals.webp',1,1,0,4)});this.fx=new FX(sh,vt.leaf,this.q.smoke);this.fx.litter(K);scene.add(this.fx.g);this.rouse(K);this.st0={spd:0};this.fx.g.traverse(m=>m.layers.enable(2));
  this.manga=new Manga(ren);this.manga.load(pk('data/sets.png'),await tx('tex/shoe.webp',0,1,0,4));this.panels=new Panels(this,this.manga,{sfx:await tx('tex/sfx.webp',0,1),eyes:await tx('tex/eyes.webp',0,1)});
  this.reflection=new DriverReflection();this.mrt=new T.WebGLRenderTarget(512,116,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:true,samples:this.q.ms>2?4:0});this.trim=await trimArray(ren,this.fl.get(TRIM));this.fl.delete(TRIM);const cabinPack=pk('data/cabin.png');
  this.seats=[0,1].map(()=>new Cabin(sh,cabinPack,{face:null,mirror:this.mrt.texture,trim:this.trim}));
  this.cabin=this.seats[0];this.kits=new Map();await this.dressCabin(this.first||'tsubame');this.seats.forEach(seat=>scene.add(seat.g));sky.mesh.layers.enable(3);this.panels.warm();await step(.98);}
 /** the inside of the car you drive: fetched the first time you pick it, kept afterwards */
 kitFor(id){loadHead(id);let k=this.kits.get(id);if(!k){k=(async()=>{const f=kitFiles(id),miss=f.filter(u=>!(this.fl||new Map()).has(u));if(miss.length)await this.fetchAll(miss);return openKit(id,u=>{const b=this.fl.get(u);this.fl.delete(u);return b;});})();this.kits.set(id,k);k.catch(()=>this.kits.delete(id));}
  return k;}
 async dressCabin(id){
  this.want=id;
  const seat=this.cabin,k=await this.kitFor(id);
  if(this.want!==id||seat!==this.cabin)return;
  await this.cloth(k);
  if(this.want!==id||seat!==this.cabin)return;
  putCloth(this.r,this.trim,k);seat.dress(k);
 }
 prepareRival(id){
  // Story vehicles such as the lorry only have an exterior model.
  if(!EYE[id]){this.rivalFit=null;return;}
  const seat=this.seats[1];
  const p=this.kitFor(id).then(k=>{
   if(this.wish[1]!==id)return;
   seat.dress(k);seat.tune(this.cars[1]?.cfg?.tune);
  }).catch(e=>console.warn('rival kit',e)).finally(()=>{
   if(this.rivalFit===p)this.rivalFit=null;
  });
  this.rivalFit=p;
  return p;
 }
 /** the two cloths of a car share a place in the stack, so they are put back when you come back to it */
 async cloth(k){if(!k.cloth&&this.clothOf!==k.id){const u=kitFiles(k.id)[2];if(!this.fl.has(u))await this.fetchAll([u]);const b=this.fl.get(u);this.fl.delete(u);k.cloth=await Promise.all([0,1].map(i=>createImageBitmap(new Blob([b],{type:'image/webp'}),0,i*512,512,512,{premultiplyAlpha:'none',colorSpaceConversion:'none'})));}this.clothOf=k.id;return k;}
 roadFiles(K){const d=K.dir;return[...['world.png','veg.png','props.png','lm_day.webp','lm_dusk.webp','lm_night.webp','lm_ao.webp','lm2.webp','fx.png',...(K.bare?[]:['gates.png']),...(K.folk?['folk.png']:[]),...(K.open?['ground.png']:[]),...(K.loop?['ring.png','ring.webp']:[])].map(f=>d+f),...(K.folk||K.guests?['data/crowd.png','data/crowd_faces.webp']:[]),...(K.air?[d+'air.json','data/air/flags.webp']:[]),...(K.rail?[d+'rail.json']:[]),...(K.hill?[d+'train.png']:[]),K.signs,...K.files,...(K.plain?['plain.png','plain.webp','glow.webp'].map(f=>d+f):[]),...(K.train?[d+'train.png']:[]),...(K.vista?['vista.png','vista_g.webp','vista_s.webp','vista_l.webp','vista_sg.webp'].map(f=>d+f):[]),...(K.gorge?[d+'river.png']:[]),...(K.cafe?['data/cafe.png','tex/cafe.webp']:[]),...linksOf(K.id),...(needScree(K)?SCREE:[]),...(K.under?['tex/under_a.webp','tex/under_n.webp']:[]),...(K.shops?['tex/shops.webp','tex/shopz.webp']:[]),...(K.land?['land.png','nd.webp','gm.webp','fn.webp','fc.webp',...(K.nolx?[]:[0,1,2].flatMap(i=>[`lx${i}_a.webp`,`lx${i}_n.webp`])),...(K.leaf?['leaf.webp','leaf_n.webp','imp.webp','imp_n.webp']:[]),...(K.skies||[]).map(s=>`sky_${s}.webp`),...(K.sea?['shore.webp','wave.webp']:[])].map(f=>d+f):[]),.../* the stones of another road */(K.lx?[0,1,2].flatMap(i=>[`${K.lx}lx${i}_a.webp`,`${K.lx}lx${i}_n.webp`]):[])];}
 async fetchAll(list,prog){const files=this.fl||(this.fl=new Map());this.sz=this.sz||await fetch(assetURL('data/sizes.json')).then(r=>r.json()).catch(()=>({}));const total=list.reduce((a,k)=>a+(this.sz[k]||2e5),0);let got=0;const q=[...list];const work=async()=>{while(q.length){const u=q.shift();const b=await fetchBuf(u,n=>{got+=n;prog&&prog(Math.min(1,got/total));});files.set(u,b);if(u==='data/crowd.png')this.cuts=prepareCrowdHair(b);}};await Promise.all([1,2,3,4,5,6].map(work));}
 io(){const files=this.fl;const take=u=>{const b=files.get(u);files.delete(u);return b;};const bm=async u=>createImageBitmap(new Blob([take(u)],{type:u.endsWith('.png')?'image/png':'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
  const tx=async(u,srgb,mip=true,wrap,an=1)=>{const b=await bm(u);const t=new T.Texture(b);t.flipY=false;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.generateMipmaps=!!mip;/* three.js looks for true and nothing else: with a 1 here no picture ever had its small copies, and everything far away glittered */t.minFilter=mip?T.LinearMipmapLinearFilter:T.LinearFilter;t.wrapS=wrap||T.ClampToEdgeWrapping;t.anisotropy=an;t.needsUpdate=true;t.onUpdate=()=>{b.close();t.onUpdate=null;};return t;};return{bm,tx,pk:u=>parsePack(take(u))};}
 /** lay one road into the scene; its files must be here already */
 async lay(K){this.sized.place();const{tx,pk,bm}=this.io(),ren=this.r,sh=this.sh,scene=this.scene,d=K.dir,vt=this.vt,sky=this.sky;const own=this.own=[],t2=async(...a)=>{const t=await tx(...a);own.push(t);return t;};this.kit=K;/* no leaves over a street: shade has hard edges there */sh.uDap.value=K.city?(this.flat_||(this.flat_=Object.assign(new T.DataTexture(new Uint8Array([128,128,128,255]),1,1),{needsUpdate:true}))):this.rig.dap;
  const wp=this.pack=pk(d+'world.png');this.track=trackFromPack(wp).dress(K);this.lots=null;this.hide=null;this.roof?.map.dispose();this.roof=null;if(K.open){const gp=pk(d+'ground.png');lie(this.track,new Ground(gp));if(gp.h.B)this.track.land.feet=new Feet(gp,this.track.land);if(gp.h.V)this.hide=new Hide(gp);if(gp.h.Ri!=null)this.roof=this.track.land.canopy=new Roof(gp,this.track.land);}if(this.signals){this.signals.dispose();this.signals=null;}if(this.track.info.sig)this.signals=new Signals(this.track.info,sh,this.scene);sh.uTk.value.set(K.tun?K.tun[0]:1e6,K.tun?K.tun[1]:1e6+99,1/K.fxL,1/K.lmH);sh.uTs.value.set(this.track.start,this.track.finish,K.files.includes('data/tea.png')?1:0,sh.uTs.value.w);
  const lm=this.texs.lm={day:await t2(d+'lm_day.webp',0,0,0,4),dusk:await t2(d+'lm_dusk.webp',0,0,0,4),night:await t2(d+'lm_night.webp',0,0,0,4)};sh.uLMa.value=await t2(d+'lm_ao.webp',0,0,0,4);this.lamps=await this.readLamps(this.fl.get(d+'lm2.webp'));sh.uLM2.value=await t2(d+'lm2.webp',0,0);sh.uLMs.value=lm.day;const fx=await t2(d+'fx.png',0,false),tea=K.files.includes('data/tea.png')?await t2('data/tea.png',0,false):null;this.sg.value=await t2(K.signs,1,1,0,4);if(K.shops){/* what one sees through the panes: the pictures, and how deep they are */const S=this.goods||(this.goods={tex:{value:null},z:{value:null},deep:{value:0}});S.tex.value=await t2('tex/shops.webp',1,1,0,4);S.z.value=await t2('tex/shopz.webp',0,true);S.deep.value=this.qn==='low'?0:1;}
  const pt=K.plain?{map:await t2(d+'plain.webp',1,1,0,8),glow:await t2(d+'glow.webp',0,1),sky:sky.U,arrA:vt.arrA,arrN:vt.arrN}:null,pp=K.plain?pk(d+'plain.png'):null;if(pt)pt.f0=pp.h.f0;
  // open land: pictures of the terrain, three ground textures of its own, skies of its own
  this.texs.own=null;let ld=null,lp=null;if(K.land){lp=pk(d+'land.png');if(!K.nolx||K.lx)for(const[t,k]of[[vt.arrA,'a'],[vt.arrN,'n']]){const im=[];for(const i of[0,1,2])im.push(await bm((K.lx||d)+`lx${i}_${k}.webp`));setLayers(ren,t,13,im);im.forEach(b=>b.close());}ld={kind:K.land,nd:await t2(d+'nd.webp',0,1,0,8),gm:await t2(d+'gm.webp',0,1,0,4),fn:await t2(d+'fn.webp',0,1,0,4),fc:await t2(d+'fc.webp',0,1,0,4),nr:lp.h.nr,flood:lp.h.flood,arrA:vt.arrA,arrN:vt.arrN,sky:sky.U};if(K.sea){ld.shore=await t2(d+'shore.webp',0,1);ld.wave=await t2(d+'wave.webp',0,1,T.RepeatWrapping,8);ld.wave.wrapT=T.RepeatWrapping;ld.boats=K.sea;ld.quiet=!!K.harbour;}if(K.skies){this.texs.own={};for(const s of K.skies)this.texs.own[s]=await t2(d+`sky_${s}.webp`,1,0,T.RepeatWrapping);}}
  if(K.under)for(const[t,k]of[[vt.arrA,'a'],[vt.arrN,'n']]){const b=await bm(`tex/under_${k}.webp`);setLayers(ren,t,15,[b]);b.close();}
  if(needScree(K))for(const[t,u]of[[vt.arrA,SCREE[0]],[vt.arrN,SCREE[1]]]){const b=await bm(u);setLayers(ren,t,16,[b]);b.close();}
  sh.uRange.value.set(this.q.prop,this.q.far,K.rf||950,K.sf||950);
  const rest=this.rest_||(()=>{});await rest();
  const world=this.world=buildWorld(ren,wp,sh,vt.arrA,vt.arrN,{hgt:vt.hgt,taipei:K.id==='tp',surf:K.surf,scree:needScree(K)?16:13,bridges:this.track.bridges,s:sh.uLMs,a:sh.uLMa,l:sh.uLM2,tea,sg:this.sg,pl:pt,ld,wide:K.city?2:1},fx);Object.values(world.g).forEach(g=>scene.add(g));
  await rest();
  const vv=K.leaf?{...vt,leaf:await t2(d+'leaf.webp',1,1,0,4),leafN:await t2(d+'leaf_n.webp',0,1),imp:await t2(d+'imp.webp',1,1,0,2),impN:await t2(d+'imp_n.webp',0,1)}:vt;/* the town below (vista.js) */const vp=K.vista?pk(d+'vista.png'):null,vg=pk(d+'veg.png');this.vista=null;const veg=this.veg=buildVeg(ren,vp?graft(vg,vp):vg,sh,vp?{...vv,vis:vg.h.count-vp.h.trees.n}:vv);veg.nk=K.leaf?2.6:1;veg.U.uDry.value=K.dry||0;veg.U.uMoss.value=K.moss||0;scene.add(veg.group);veg.U.uFade.value.fromArray(this.q.fade);if(K.tree){veg.U.uFade.value.x*=K.tree;veg.U.uFade.value.y*=K.tree;}// Allow time for trees to crossfade even on the fastest downhill sections.
  const fade=veg.U.uFade.value;
  fade.y=Math.max(fade.y,fade.x+23);fade.w=Math.max(fade.w,fade.z+22);
  if(!this.q.near2)veg.group.children.forEach(m=>{if(m.renderOrder===11)m.visible=false;});
  await rest();
  const pr=pk(d+'props.png');this.lampsAt=pr.h.lamps;const props=this.props=buildProps(pr,sh,{sg:this.sg,...(K.shops?{shop:this.goods.tex,shopZ:this.goods.z,deep:this.goods.deep}:{}),arrA:vt.arrA,arrN:vt.arrN,sky:sky.U,city:K.city});if(K.files.includes('data/outpost.bin'))props.group.add(finishStreet(this.track,sh,pk('data/outpost.bin'),props.group));let gx={};if(!K.bare){const gp=pk(d+'gates.png'),g=buildProps(gp,sh,{scr:needScree(K)?16:13,sg:this.gt,arrA:vt.arrA,arrN:vt.arrN,sky:sky.U});for(const m of[...g.group.children])props.group.add(m);gx=gp.h;}this.ground_=null;if(K.cafe){const f=placeOf(this.track),gr=this.ground_=(x,z)=>{const t=this.track,o=t.locateFull(x,z,{}),e=o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s);return Math.abs(o.d)<=e+.02?t.pos(o.s,o.d,0,{}).y:f.y(x,z)},c=this.cafe=new Cafe(pk('data/cafe.png'),await t2('tex/cafe.webp',1,1,0,8),sh,sky.U,this.track,K.cafe,gr);own.push(c);props.group.add(c.g,...c.solids());}else this.cafe=null;scene.add(props.group);if(pr.h.shine&&this.plain&&this.plain.sea&&this.plain.sea.group.userData.shine){const m=this.plain.sea.group.userData.shine(pr.h.shine);if(m)this.plain.group.add(m);}/* the streets are closed for a race: barriers, boards, arrows, flags, the arch over the line. With their own small sheet of pictures */this.fair=null;if(K.loop){const own={...props,U:{...props.U,uSg:{value:await t2(d+'ring.webp',1,1,0,8)}}};this.fair=buildFolk(pk(d+'ring.png'),sh,own);scene.add(this.fair.group);}this.folk=null;
  if(K.folk||K.guests)await this.cuts;
  this.parking=lookoutParking(K.id,props,this.rig,world)
  if(this.parking)scene.add(this.parking.group)
  if(K.folk){this.folk=buildFolk(pk(d+'folk.png'),sh,props,pk('data/crowd.png'),await t2('data/crowd_faces.webp',0,1,0,4),this.rig);scene.add(this.folk.group);}else if(K.guests){this.folk=buildFolk(guests(this.track,this.cafe,K,this.ground_),sh,props,pk('data/crowd.png'),await t2('data/crowd_faces.webp',0,1,0,4));scene.add(this.folk.group);}
  await rest();
  if(vp){const V=this.vista=new Vista(vp,sh,{sg:{value:await t2(d+'vista_sg.webp',1,1,0,4)},g:await t2(d+'vista_g.webp',0,1,0,8),s:await t2(d+'vista_s.webp',0,1,0,4),l:await t2(d+'vista_l.webp',0,1),arrA:vt.arrA,arrN:vt.arrN,sky:sky.U});scene.add(V.group);}
  this.tv?.town();
  if(this.folk)this.folk.tidy(this.track,placeOf(this.track),K.folk?world:null,props);this.airL=null;if(K.air){this.airL=[JSON.parse(new TextDecoder().decode(this.fl.get(d+'air.json'))),await tx('data/air/flags.webp',1,1,0,4)];this.fl.delete(d+'air.json');if(this.folk)this.folk.beasts(this.airL[0],this.track);}
  this.railway=null;if(K.rail){this.railway=new Railway(JSON.parse(new TextDecoder().decode(this.fl.get(d+'rail.json'))),sh,K.hill?{pk:pk(d+'train.png'),sh,tex:{sg:this.sg,arrA:vt.arrA,arrN:vt.arrN,sky:sky.U}}:null);this.fl.delete(d+'rail.json');this.railway.closed=!!K.loop&&!K.trains;scene.add(this.railway.g);}this.planes=null;if(K.field){this.planes=new Planes(K.field,sh);scene.add(this.planes.g);}
  this.train=this.wood=null;if(K.train){const lp=pk(d+'train.png');this.train=new Train(lp,sh,{sg:this.sg,arrA:vt.arrA,arrN:vt.arrN,sky:sky.U});this.wood=new Wood(lp,sh,this.lampsAt);scene.add(this.train.g,this.wood.g);}this.gx=gx;if(this.fx)this.rouse(K);this.gorge=null;if(K.gorge){this.gorge=new Gorge(pk(d+'river.png'),sh,{sky:sky.U});scene.add(this.gorge.g);this.gorge.g.children.forEach(m=>{m.layers.enable(1);m.layers.enable(3);});}if(this.fx)this.fx.litter(K);
  await rest();
  this.plain=null;if(ld){const pl=this.plain=buildLand(lp,sh,ld,K.land);if(K.river)pl.group.add(riverOf(sh,sky.U,K.river));scene.add(pl.group);pl.group.children.forEach(m=>{if(!m.userData.lite){m.layers.enable(1);m.layers.enable(3);}});}if(pt){const pl=this.plain=buildPlain(ren,pp,sh,pt);scene.add(pl.group);pl.group.children.forEach(m=>{if(!m.userData.lite){m.layers.enable(1);m.layers.enable(3);}});}
  for(const g of[...Object.values(world.g),props.group])g.traverse(m=>{if(!m.userData.thin)m.layers.enable(1);m.layers.enable(3);});for(const g of[world.g.road,world.g.strip])g.traverse(m=>m.layers.enable(2));rank(props.group,-2);rank(world.g.strip,-1);rank(world.g.terrain,1);this._cl=null;this.join(K,pk);if(!this.laying)this.cut=true;}
 /** the sea, the wind and all that still falls at the bends of this road */
 rouse(K){this.bends=new Bends(K,this.track,this.sh,this.fx,this.gx);this.scene.add(this.bends.g);}
 /** take the old road up, fetch and lay another */
 async road(id,prog){const K=TRACKS[id];await this.fetchAll(this.roadFiles(K),p=>prog&&prog(p*.9));this.unlay();await new Promise(r=>setTimeout(r,0));await this.lay(K);this.rig.first=true;this.skyDirty=true;prog&&prog(1);}
 /** the road that lay there is cleared away */
 unlay(){this.dayShadow?.dispose();this.dayShadow=null;const old=[...Object.values(this.world.g),this.veg.group,this.props.group,...(this.plain?[this.plain.group]:[])];for(const g of old){this.scene.remove(g);g.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.userData&&m.userData.g)for(const q of m.userData.g)q&&q.dispose();if(m.material)(Array.isArray(m.material)?m.material:[m.material]).forEach(q=>q.dispose());});}for(const k of['uPos','uLt'])this.veg.U[k].value.dispose();if(this.parking){this.scene.remove(this.parking.group);this.parking.dispose();this.parking=null;}if(this.fair){this.scene.remove(this.fair.group);this.fair.dispose();this.fair=null;}if(this.folk){this.scene.remove(this.folk.group);this.folk.dispose();this.folk=null;}if(this.air){this.scene.remove(this.air.g);this.air.dispose();this.air=null;}if(this.plain)this.plain.dispose();if(this.train){this.scene.remove(this.train.g,this.wood.g);this.train.dispose();this.wood.dispose();this.train=this.wood=null;}if(this.railway){this.scene.remove(this.railway.g);this.railway.dispose();this.railway=null;}if(this.planes){this.scene.remove(this.planes.g);this.planes.dispose();this.planes=null;}if(this.gorge){this.scene.remove(this.gorge.g);this.gorge.dispose();this.gorge=null;}if(this.bends){this.scene.remove(this.bends.g);this.bends.dispose();this.bends=null;}if(this.vista){this.scene.remove(this.vista.group);this.vista.dispose();this.vista=null;}for(const t of this.own)t.dispose();this.pack=null;}
 /** the next road, laid while somebody drives in the tunnel that leads to it (passage.js): in small steps, unseen, everything on the graphics chip before it is wanted. What comes back makes it visible */
 async thread(id){const K=TRACKS[id],sc=this.scene,fresh=[],rest=this.rest_=async()=>{await new Promise(r=>setTimeout(r,this.pause??14));};
  await this.fetchAll(this.roadFiles(K));this.laying=1;this.unlay();await rest();
  sc.add=function(...o){for(const q of o)if(q.visible){q.visible=false;fresh.push(q);}return Object.getPrototypeOf(this).add.apply(this,o);};
  try{await this.lay(K);}finally{delete sc.add;this.rest_=null;}await this.warm(fresh);
  return()=>{for(const q of fresh)q.visible=true;this.laying=0;this.out=true;this.rig.first=true;this.skyDirty=true;};}
 /** deep in the tunnel nothing outside needs drawing */
 outside(on){if((this.out??true)===on)return;this.out=on;for(const g of[...Object.values(this.world.g),this.veg.group,this.props.group,this.plain?.group,this.folk?.group,this.fair?.group,this.parking?.group,this.air?.g,this.train?.g,this.railway?.g,this.planes?.g,this.wood?.g,this.gorge?.g,this.bends?.g,this.vista?.group])if(g){if(on)g.visible=g.userData.was??true;else{g.userData.was=g.visible;g.visible=false;}}}
 /** textures, meshes and programs go to the graphics chip a few at a time: drawn once each into a picture of four by four points */
 async warm(list){const r=this.r,rt=this.wrt||(this.wrt=new T.WebGLRenderTarget(4,4)),cam=this.cam,rest=async()=>{if(performance.now()-t>(this.slice??4)){await new Promise(q=>setTimeout(q,this.pause??10));t=performance.now();}};let t=performance.now();
  for(const q of this.own){try{r.initTexture(q);}catch(e){}await rest();}const M=[];for(const g of list){try{await r.compileAsync(g,cam,this.scene);}catch(e){}g.traverse(m=>{if((m.isMesh||m.isPoints||m.isLine)&&m.geometry&&m.material)M.push(m);});}
  for(const m of M){const f=m.frustumCulled,s=m.visible,k=m.children;m.frustumCulled=false;m.visible=true;m.children=[];const o=r.getRenderTarget();try{r.setRenderTarget(rt);r.render(m,cam);}catch(e){}finally{r.setRenderTarget(o);m.frustumCulled=f;m.visible=s;m.children=k;}await rest();}}
 /** the tunnel at the end of this road (through.js); it stays when the road changes, for it belongs to both */
 join(K,pk){const l=LINK[K.id],n=l&&Object.values(l)[0],f=n&&`data/thru/${n}.png`;if(this.bore&&this.bore.id!==n){this.scene.remove(this.bore.g);this.bore.dispose();this.bore=null;}if(!n)return;if(!this.bore){this.bore=new Bore(pk(f),this.sh,this.vt);this.scene.add(this.bore.g);}else this.fl.delete(f);if(K.id===this.bore.a)this.bore.extend(this.track);if(!this.laying)this.bore.frame(K.id===this.bore.a?'a':'b');}
 /** everything moves by the same distance, the eye too: nothing on the screen changes */
 carry(d){this.cam.position.x+=d.x;this.cam.position.y+=d.y;this.cam.position.z+=d.z;this.pPV.multiply(new T.Matrix4().makeTranslation(-d.x,-d.y,-d.z));if(this._w){this._w.p.x+=d.x;this._w.p.y+=d.y;this._w.p.z+=d.z;}this.fx.clear();}
 /** 煙火（fireworks.js）：要放的時候才準備，放完收掉 */
 blaze(on,o){if(on&&!this.fw){this.sh.uEve.value=1;this.fw=new Fireworks(this.sh,{n:{high:240,mid:190,low:130}[this.qn],...o});this.scene.add(this.fw.g);this.rig.slots(3);this.light();this.skyDirty=true;}else if(!on&&this.fw){this.fw.dispose();this.fw=null;this.sh.uEve.value=0;this.sh.uFwS.value.x=0;this.rig.slots(2);this.light();this.skyDirty=true;}return this.fw;}
 /** 放煙火的夜要夠黑：天暗下來，鎮上的燈和火花才會亮 */
 midnight(){const sh=this.sh,U=this.sky.U,V=this.post.U,P=this.P;for(const v of sh.uSH.value)v.multiplyScalar(.50);sh.uSunCol.value.multiplyScalar(.25);for(const k of['uFogA','uFogB','uFogS'])sh[k].value.multiplyScalar(.30);U.uKA.value*=.27;U.uSkyK.value*=.27;V.bl.value=.17;P.grade={...P.grade,sat:P.grade.sat*1.14};V.sat.value=P.grade.sat;}
 /** the cabin belongs to whichever driver you ride with */
 wear(i){const c=this.cars[i];if(!c||!this.cabin)return;if(this.worn!==i)this.mt=1;this.worn=i;this.cabin=this.seats[i];const q=new T.Color(PAINTS[c.cfg.paint??0][1]);this.cabin.U.uPaint.value.set(q.r,q.g,q.b);this.cabin.tune(c.cfg.tune);if(this.want!==c.id||this.cabin.kit?.id!==c.id){const f=this.fitting=this.dressCabin(c.id).catch(e=>{console.warn('cabin',c.id,e);if(this.want===c.id)this.want=null;}).then(()=>{if(this.fitting===f)this.fitting=null;});}}
 /** null, or a promise that settles when the inside of the chosen car is in place (after eight seconds at the latest, whatever the network does) */
 fit(){
  const p=[this.fitting,this.rivalFit,...this.due.values()].filter(Boolean);
  for(const id of new Set(this.wish)){
   const head=loadHead(id,true);
   if(head?.then)p.push(head);
  }
  return p.length?Promise.race([Promise.all(p),new Promise(r=>setTimeout(r,8000))]):null;
 }
 /** the body of a car, fetched when it is first wanted; the others come in quietly behind the title */
 body(id){if(this.cpk.has(id))return null;let p=this.due.get(id);if(!p){p=fetchBuf(carFile(id)).then(b=>{this.cpk.set(id,parsePack(b));}).finally(()=>this.due.delete(id));this.due.set(id,p);}return p;}
 /** the cars other people drive (traffic-view.js): fetched the first time somebody goes for a drive */
 /** those who move about by themselves: on the scooters, over the crossings */
 moving(W,F,cam,people){
  const C=W.C,p=cam.position,rows=this.tv.data,cars=this.tv.O
  C.fresh()
  let j=0
  // The very same transforms the chassis shader received this frame,
  // including the front/rear contact correction and local road bank.
  for(let i=0;i<cars.length;i++){
   const r=i*32
   if(!(rows[r+10]&128))continue
   const b=cars[i],o=b.rd||(b.rd={})
   o.id=b.no%5<2?'rideW':'rideM'
   o.seed=b.no;o.x=rows[r];o.y=rows[r+1];o.z=rows[r+2]
   o.yaw=Math.PI/2-rows[r+3];o.pitch=-rows[r+4];o.roll=rows[r+5]
   o.speed=b.v;o.load=b.rideLoad
   o.foot=b.footPose;o.steer=rows[r+30];o.s=b.ls;o.d=b.ld;o.q=(b.x-p.x)**2+(b.z-p.z)**2
   W.free(j++,o,b)
  }
  const T_=F&&F.walk;if(T_&&!W.away_)for(const g of T_.G){if(g.far>130)continue;for(const q of g.P){if(j>=40)break;const o=q.rd||(q.rd={id:q.who,seed:q.seed,step:1});o.x=q.x;o.y=q.y;o.z=q.z;o.yaw=q.yaw;o.roll=2*Math.round(q.stride*1000)+q.k;o.pitch=q.u%(Math.PI*2)+8*Math.round(1024*q.turn);o.k=q.k_;o.s=this.track.raw(g.s+q.off);o.d=q.d;o.q=(q.x-p.x)**2+(q.z-p.z)**2;o.passing=0;people?.draw(q,o);W.free(j++,o,q)}}
  if(F&&F.err)for(const q of F.err.P){if(j>=40)break;const o=q.rd||(q.rd={id:q.id,seed:q.seed,step:1});o.x=q.x;o.y=q.y+(q.up||0);o.z=q.z;o.yaw=q.yaw;o.c=q.c;o.lean=q.lean;o.roll=q.c>.002?q.lift:q.k;o.pitch=q.u%(Math.PI*2);o.k=q.k_;const a=this.track.locateFull(q.x,q.z,this.lq||(this.lq={}));o.s=this.track.raw?this.track.raw(a.s):a.s;o.d=a.d;o.q=(q.x-p.x)**2+(q.z-p.z)**2;o.passing=0;people?.draw(q,o);W.free(j++,o,q)}
  C.late();if(j){W.U.uPos.value.needsUpdate=true;W.U.uDat.value.needsUpdate=true}}
 street(){return this.tvp||(this.tvp=(async()=>{const[b,b2]=await Promise.all(['street','street2'].map(f=>fetchBuf(`data/cars/${f}.png`)));const q=new TrafficView(join(parsePack(b),parsePack(b2)),this.sh,this);q.ready=0;while(q.carve())await new Promise(k=>setTimeout(k,0));q.town();try{await this.r.compileAsync(q.g,this.cam,this.scene);}catch(e){}return this.tv=q;})().catch(e=>{console.warn('traffic',e);this.tvp=null;return null;}));}
 async rest(ids){for(const id of ids)try{await this.body(id);}catch(e){return;}}
 /** the eyes that look at you in the cuts are those of the one you race. null: a friend, whom nobody has drawn */
 async faceOf(id){const P=this.panels;if(!P||this.eyed===id)return;this.eyed=id;P.face(null);if(!id)return;const u=`tex/eyes_${id}.webp`;try{await this.fetchAll([u]);const t=await this.io().tx(u,0,1);if(this.eyed!==id){t.dispose();return;}this.r.initTexture(t);P.face(t,id);}catch(e){if(this.eyed===id)this.eyed=undefined;console.warn('eyes',id,e);}}
 setCar(i,id,cfg){let c=this.cars[i];(this.wish||(this.wish=[]))[i]=id;
  if(!this.cpk.has(id)){const p=this.body(id);p.then(()=>{if(this.wish[i]!==id||this.cars[i]?.id===id)return;const v=this.cars[i]?.g.visible;const n=this.setCar(i,id,cfg);if(v===false)n.g.visible=false;this.cut=true;}).catch(e=>console.warn('car',id,e));if(c)return c;}
  if(!c||c.id!==id){if(c){c.roadSeat?.dispose();this.scene.remove(c.g);}c=this.cars[i]=new CarView(id,this.cpk.get(id),this.cm,i);this.scene.add(c.g);}c.config(cfg||{});c.g.traverse(m=>{m.layers.enable(2);m.layers.enable(3);});rank(c.g,-3);c.cfg=cfg||{};if(i===0)this.wear(0);else if(i===1)this.prepareRival(id);c.u.uEnv.value=this.rig.cube.texture;c.u.uMip.value=this.rig.mips;return c;}
 /** a third vehicle on the road, for as long as a chapter needs it. null: it is gone */
 extra(id,cfg){if(!id){if(this.cars[2]){this.scene.remove(this.cars[2].g);this.third=this.cars[2];this.cars.length=2;this.rig.slots(2);}return null;}this.rig.slots(3);if(!this.cars[2]&&this.third&&this.third.id===id){this.cars[2]=this.third;this.scene.add(this.third.g);}return this.setCar(2,id,cfg);}
 /** rain: the hour under a closed sky. Its photograph is fetched the first time it rains; until then the clouds are drawn */
 tod(n,rain=false,sun=null){
  this.sun=this.dirtSun=sun
  this.todN=sun?(sun.weight<.5?sun.from:sun.to):n
  this.cast=rain===true?1:+rain||0;this.wet=this.cast>.5
  if(this.cast>0&&!this.texs.rain)this.shut()
  this.light()
  this.rig.first=this.skyDirty=true;this.dirtK=this.cast
 }
 light(){
  const k=this.cast,sun=this.sun,blend=sun?.weight>0&&sun.weight<1
  this.P=applyTOD(this.todN,this.sh,this.sky,this.post,this.info,this.texs,this.kit,k,sun)
  if(blend&&this.texs.lm){
   const a=this.texs.lm[sun.from==='eve'?'dusk':sun.from]
   const b=this.texs.lm[sun.to==='eve'?'dusk':sun.to]
   if(a&&b&&a!==b){
    this.dayShadow??=new DayShadow()
    this.sh.uLMs.value=this.dayShadow.at(this.r,a,b,sun.weight)
   }
  }
  if((k>.002&&k<.998&&this.texs.rain)||(blend&&k<.998))this.sky.melt(this.r)
  if(this.fw)this.midnight()
  this.tl={sat:this.P.grade.sat,con:this.P.grade.con,expo:this.P.exp}
  this.belt.set(this.P)
 }
 // Cloud front, sunset and reflection probes have different budgets.
 mood(k,sun=null){
  if(k>.002&&!this.texs.rain)this.shut()
  if(k<.002)k=0
  else if(k>.998)k=1
  const q=Math.abs(k-this.cast)
  if(q<.005&&(q===0||k>0&&k<1)&&!skyChange(this.sun,sun,.003)){
   if(sun)trackSky(this.sky.U,sun,k)
   return false
  }
  this.sun=sun
  if(sun)this.todN=sun.weight<.5?sun.from:sun.to
  this.cast=k;this.wet=k>.5
  this.light()
  if(Math.abs(k-this.dirtK)>.11||(k===0||k===1)&&this.dirtK!==k||skyChange(this.dirtSun,sun,.065)){
   this.dirtK=k;this.dirtSun=sun;this.skyDirty=true
  }
  return true
 }
 shut(){return this._sh||(this._sh=(async()=>{const u='tex/sky_rain.webp';try{await this.fetchAll([u]);const t=await this.io().tx(u,1,0,T.RepeatWrapping);this.r.initTexture(t);this.texs.rain=t;if(this.cast>0&&!(this.shop&&this.shop.on))this.tod(this.todN,this.cast,this.sun);}catch(e){this._sh=null;console.warn('sky',e);}})());}
 /** css size + device pixel ratio; the drawing buffer follows the pixel budget */
 resize(w,h,dpr){
  this.cw=w;this.ch=h;this.dpr=dpr;
  const want=w*h*dpr*dpr;
  // Work from the buffer actually in use. On a compact display the
  // preset budget can exceed the native pixel count by a factor of two.
  // Reducing that unused surplus buys no time at all.
  const full=Math.min(this.q.px,want);
  const budget=Math.max(Math.min(full,192000),full*this.sized.scale);
  const k=Math.sqrt(budget/want);
  const pw=Math.max(320,Math.round(w*dpr*k/2)*2),ph=Math.max(180,Math.round(h*dpr*k/2)*2);
  const aspect=w/h;
  if(this.cam.aspect!==aspect){this.cam.aspect=aspect;this.cam.updateProjectionMatrix();}
  if(pw===this.pw&&ph===this.ph){
   if(this.drawScale===this.sized.scale||!this.bowed)return;
  }else{
   this.pw=pw;this.ph=ph;
   this.empty=true;this.r.setSize(pw,ph,false);
  }
  this.drawScale=this.sized.scale;
  this.post.size(...this.points());
 }
 /** keep the frame rate by trading resolution (fit.js). Only decided here; frame() carries it out */
 adapt(ms,busy){return this.sized.frame(ms,busy);}
 cull(){const fine=1.2*Math.tan(this.cam.fov*Math.PI/360)/this.post.h/* metres that .6 of a point covers, a metre away */;const hd=this.hide&&this.hide.on?this.hide:null;if(hd)hd.at(this.cam.position);const p=this.cam.position,G=this.world.g,a=this._cl||(this._cl=[...G.road.children.map(m=>[m,m.userData.o,m.userData.r,this.kit.rf||950,215]),...G.strip.children.map(m=>[m,m.userData.o,m.userData.r,this.kit.sf||950,150]),...G.terrain.children.map(m=>[m,m.userData.o,m.userData.r,9e3,95]),...this.props.group.children.filter(m=>m.userData.r).map(m=>[m,m.userData.o,m.userData.r,m.userData.f||this.q.prop,0])]);for(const[m,o,r,f,l]of a){const x=o[0]-p.x,y=o[1]-p.y,z=o[2]-p.z,q=f+r,d=x*x+y*y+z*z;m.visible=d<q*q;if(hd&&m.visible&&hd.box(m.userData.bx||(m.userData.bx=around(m))))m.visible=false;if(m.visible&&m.userData.lv)part(m,fine*reach(m.userData.bx,p));if(l){const levels=m.userData.g;
   const threshold=l+r+(m.geometry===levels[0]?12:0);
   m.geometry=levels[d>threshold*threshold?1:0];}}}
 /** from the driver's seat the flat picture is bent (eyelens.js), and drawn with a few more points. Gives back the lens the flat picture needs */
 bow(on,fov){const U=this.post.U,o=this.bend_||(this.bend_={});if(on){bend(o,fov);if(o.a>.9999&&o.g<1e-6)on=false/* a straight lens: no second pass, every point of the picture stays as sharp as it was drawn */}if(on!==this.bowed){this.bowed=on;this.post.size(...this.points());}U.bow.value=on?1:0;if(!on)return fov;bend(o,fov);U.lens.value.set(o.a,o.y,o.g,o.c);return o.fov;}
 /** where a projected point is really seen */
 onScreen(p){const q=seen(this.bend_,p.x,p.y);p.x=q.x;p.y=q.y;return p;}
 points(){const k=this.bowed?1.03+.12*cl((this.sized.scale-.32)/.68,0,1):1;return[Math.round(this.pw*k/2)*2,Math.round(this.ph*k/2)*2];}
 look(p,t,fov,roll=0,span=1,up=null){
  const c=this.cam;
  c.position.set(p.x,p.y,p.z);if(up)c.up.set(up.x,up.y,up.z);else c.up.set(0,1,0);c.lookAt(t.x,t.y,t.z);
  if(roll)c.rotateZ(roll);
  c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld();
  this.seatCam=c;
  this.post.U.roadSpan.value=span;
  if(span>1){
   // Keep world projection, culling, HUD anchors and motion vectors in
   // agreement. Only objects travelling with this seat use the old lens.
   this.seatCam=(this._seatCam??=new T.PerspectiveCamera()).copy(c,false);
   c.fov=360/Math.PI*Math.atan(span*Math.tan(fov*Math.PI/360));
   c.updateProjectionMatrix();
  }
 }
 drawScene(ck,car){
  const r=this.r,cam=this.cam;
  if(!ck||!this.seatCam||this.seatCam===cam){
   r.render(this.scene,cam);
   return;
  }
  // Keep a single render list and MSAA resolve. The dash writes depth
  // before the road; transparent glass and smoke must come after it.
  // Layers 1–3 belong to reflections, cut-ins and the rear camera.
  const solid=this.seatCam;
  const glass=this.glassCam??=new T.PerspectiveCamera();
  glass.copy(solid,false);
  solid.layers.set(4);glass.layers.set(5);
  const views=this.views??=new T.ArrayCamera([solid,cam,glass]);
  views.copy(cam,false);
  views.layers.enable(4);views.layers.enable(5);
  const saved=this.seatLayers??=new Map();
  const route=obj=>{
   if(!obj.material||!obj.layers.test(cam.layers))return;
   saved.set(obj,obj.layers.mask);
   obj.layers.set(obj.material.transparent?5:4);
  };
  try{
   ck.g.traverseVisible(route);
   car.g.traverseVisible(route);
   r.render(this.scene,views);
  }finally{
   for(const [obj,mask] of saved)obj.layers.mask=mask;
   saved.clear();
   solid.layers.mask=cam.layers.mask;
  }
 }
 enterCar(ck,cv,w){
  const r=this.r,cam=this.cam
  const panel=w.panelMix<1?w.doorKit()?.carry(w):null
  try{
   r.render(this.scene,cam)
  }finally{
   panel?.putBack()
   ck.g.visible=false
   if(cv._w)cv.nose(false)
  }
 }
 renderRear(cam){
  const detail=this.qn==='high'?null:(this.reflectionDetail??=new ReflectionDetail())
  try{
   detail?.begin(this._cl,cam,false,this.qn==='low')
   this.tv?.rear(cam)
   this.r.render(this.scene,cam)
  }finally{
   detail?.end()
   this.tv?.front()
  }
 }
 /** where the lamps of this road hang (passing.js), read from its picture of light */
 async readLamps(buf){if(!buf)return[];try{const b=await createImageBitmap(new Blob([buf],{type:'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(b.width,b.height):Object.assign(document.createElement('canvas'),{width:b.width,height:b.height}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);b.close();const L=lampsIn(x.getImageData(0,0,c.width,c.height).data,c.width,c.height);c.width=c.height=1;return L}catch(e){return[]}}
 /** the three that shine into the cabin at this moment, and the two arms that stand in their way */
 passing(U,K,u){const P=U.uLpP.value,C=U.uLpC.value,T1=u.uTrk.value,T2=u.uTrk2.value,tk=this.sh.uTk.value,lk=this.sh.uLampK.value,tn=8.1,n=(this.sh.uFwK.value>0?0:1);const way=T2.x*K.fwd.x+T2.y*K.fwd.z>=0?1:-1,Q=n&&this.lamps?.length?near(this.lamps,T1.w,T2.z,way,[tk.x,tk.y]):[];
  for(let i=0;i<3;i++){const q=Q[i],g=q?q.tun?tn:lk.x:0;if(!q||g*q.k<.02){C[i].set(0,0,0,0);P[i].w=i?P[i].w:Q.length?1:0;continue}const ds=q.p.s-T1.w,dd=q.p.d-T2.z,e=g*q.k*q.h*q.h*(q.tun?1.6:4.2);P[i].set(T1.x+T2.x*ds-T2.y*dd,T1.y+q.h,T1.z+T2.y*ds+T2.x*dd,1);C[i].set(q.p.c[0]*e,q.p.c[1]*e,q.p.c[2]*e,1)}
  const A=U.uArmL.value;[K.p.slL,K.p.slR].forEach((m,i)=>{const j=m&&m.visible?m.material.uniforms.pickupArm.value.elements:null;if(j){A[i*2].fromArray(j,0);A[i*2+1].fromArray(j,3)}else{A[i*2].set(0,-9,-.01);A[i*2+1].set(0,-9.3,-.01)}})}
 /** first-person cabin: pose it, light it, and refresh the mirror every other frame */
 inside(k,cv,s,dt){const K=this.cabin,b=cv.body.matrixWorld.elements;const X=new T.Vector3(b[0],b[1],b[2]).normalize(),Y=new T.Vector3(b[4],b[5],b[6]).normalize(),Z=new T.Vector3(b[8],b[9],b[10]).normalize();
  // Register the detailed first-person wheel to the exterior column.
  // Neither the camera nor any driver's arm span enters this transform.
  const m=locateCabin(this._cm??=new T.Matrix4(),cv,K.h,X,Y,Z);
  const p=this._origin??=new T.Vector3();
  p.setFromMatrixPosition(m);
  K.place(m);K.pose({...k,eye:this.seatCam??k.eye,dt});{const L=k.habit===cv.id&&K.p.handL.visible&&k.car?legsFor(K,cv.id,this.sh,this.manga,g=>this.r.compile(g,this.cam)):null;if(K.legs)K.legs.g.visible=!!L;if(L)L.frame(m,k.car,k.handDt??dt,k.boarding)}cv.u.uWindow.value=K.U.uWindow.value;const U=K.U,u=cv.u;U.uEnv.value=this.rig.cube.texture;U.uMip.value=this.rig.mips;U.uTrk.value.copy(u.uTrk.value);U.uTrk2.value.copy(u.uTrk2.value);K.fwd=X;this.passing(U,K,u);const n=this.sh.uNight.value;U.uK.value.set(1,1,n*.9,s.brake*n);this.cabin.live.step(k.car,this.time,this.sh.uNight.value);K.p.wiper.visible=!(this.post.U.motor.value.y>0);/* in the rain the moving blades belong to the wet glass */
  this.reflection.draw(this.r,K,k);
  this.mt=(this.mt||0)+1;if(this.mt%2&&!this.cut&&K.U.uMir.value)return;const c=K.mcam;c.position.copy(p).addScaledVector(X,-.55).addScaledVector(Y,.08).addScaledVector(Z,-SEAT);c.up.copy(Y);c.lookAt(c.position.x-X.x*10+Y.x*-.35,c.position.y-X.y*10+Y.y*-.35,c.position.z-X.z*10+Y.z*-.35);c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();const r=this.r;cv.g.visible=false;const all=this.world.g;r.setRenderTarget(this.mrt);r.setClearColor(0,1);r.clear(true,true,false);this.renderRear(c);cv.g.visible=true;K.U.uMir.value=this.post.wetMirror(this.mrt);}
 /** what the mirror would show, for the lens outside the car. Every other picture, like the one in the cabin */
 behind(cv){if(!cv)return;this.mt=(this.mt||0)+1;if(this.mt%2&&!this.cut&&this.mirOk)return;const c=this.rcam||(this.rcam=(()=>{const q=new T.PerspectiveCamera(20,4.4,.3,260);q.layers.set(3);return q;})()),b=cv.body.matrixWorld.elements,X=this._mx||(this._mx=new T.Vector3()),Y=this._my||(this._my=new T.Vector3());X.set(b[0],b[1],b[2]).normalize();Y.set(b[4],b[5],b[6]).normalize();c.position.set(b[12],b[13],b[14]).addScaledVector(X,-1.2).addScaledVector(Y,1.42);c.up.copy(Y);c.lookAt(c.position.x-X.x*10+Y.x*.30,c.position.y-X.y*10+Y.y*.30,c.position.z-X.z*10+Y.z*.30);c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();const r=this.r,was=cv.g.visible;cv.g.visible=false;r.setRenderTarget(this.mrt);r.setClearColor(0,1);r.clear(true,true,false);this.renderRear(c);r.setRenderTarget(this.post.rt);cv.g.visible=was;this.mirOk=true;}
 /** hang that picture on the screen. R: left, top, width, height as shares of the screen */
 pane(R){const q=this.mq||(this.mq=(()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,transparent:true,uniforms:{t:{value:null},k:{value:1},a:{value:4.4}},vertexShader:`in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`precision highp float;uniform sampler2D t;uniform float k,a;in vec2 v;out vec4 o;void main(){vec2 q=(abs(v-.5)-.5)*vec2(a,1.)+.24;float d=length(max(q,0.))-.24;float m=smoothstep(.02,-.01,d);if(m<=0.)discard;vec2 u=vec2(1.-v.x,v.y);u=(u-.5)*(1.-.035*dot(v-.5,v-.5))+.5;vec3 c=texture(t,u).rgb*k;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c*=vec3(.93,.97,1.)*(1.-.30*smoothstep(-.20,.02,d));o=vec4(c,m);}`});const s=new T.Scene(),e=new T.Mesh(g,m);e.frustumCulled=false;s.add(e);return{s,m,c:new T.Camera()};})()),r=this.r,W=this.pw,H=this.ph,x=Math.round(R[0]*W),w=Math.round(R[2]*W),h=Math.round(R[3]*H),y=Math.round(H-(R[1]*H+h));q.m.uniforms.t.value=this.mrt.texture;q.m.uniforms.k.value=this.post.U.expo.value*.92;q.m.uniforms.a.value=w/Math.max(1,h);r.setRenderTarget(null);r.setViewport(x,y,w,h);r.render(q.s,q.c);r.setViewport(0,0,W,H);}
 /** into the workshop; built when somebody first drives in */
 async drive(tod,prog){const S=this.shop||(this.shop=new Shop(this));await S.load(prog);S.enter(tod);return S;}
 /** one picture of the workshop with your car in it. The road stays where it is, unseen */
 room(s,dt){this.empty=false;const S=this.shop,cv=this.cars[0],sh=this.sh,rig=this.rig,post=this.post,U=post.U,cam=this.cam,D=S.den;this.r.info.reset();this.time+=dt;sh.uTime.value=this.time;
  cv.g.visible=true;cv.pose(s,dt);cv.setLod(0);cv.shLod=1;rig.head(0,cv,s.head>.3,s.head);rig.tail(0,cv,(s.tail*.32+s.brake*1.5)*.5);rig.blob(0,cv);sh.uBlob.value[1].y=-999;sh.uTailK.value.y=0;sh.uHC.value[1].w=0;rig.shadows([cv,null]);
  cv.u.uEnv.value=S.cube.texture;cv.u.uMip.value=S.mips;cv.u.uOpt.value.w=2;this.fx.update(dt);this.fx.U.uBoxK.value=0;if(this.cabin)this.cabin.g.visible=false;
  const par=[cv.g.parent,this.fx.g.parent];D.children=[S.g,cv.g,this.fx.g];this.r.setRenderTarget(post.rt);this.r.setClearColor(0,1/300);this.r.clear(true,true,false);this.r.render(D,cam);D.children=[];[cv.g.parent,this.fx.g.parent]=par;
  const PV=this._pv||(this._pv=new T.Matrix4());PV.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(this.cut){this.pPV.copy(PV);this.cut=false;}U.iPV.value.copy(PV).invert();U.pPV.value.copy(this.pPV);U.cam.value.copy(cam.position);cam.getWorldDirection(U.camF.value);
  U.mb.value=.18;U.sunS.value.z=0;U.inside.value=0;U.weather.value.set(0,0,0,0);U.motor.value.set(0,0,0,0);U.surge.value.set(0,0,9,0);U.brine.value.set(0,0);U.sprayHit.value.set(0,0,9);U.plume.value=U.roadWet.value=U.exposure.value=U.lightning.value=0;U.tm.value=(this.time*60)%997;post.render(null);this.pPV.copy(PV);}
 /** cs: [{car state for CarView.pose, vis, headOn, tailK, ...}] */
 frame(cs,dt,o={}){
  if(this.quiet){
   // A comic shot seeks to a point just before the panel. Wind both
   // drivers forward too, so neither starts with a cold wrist solver.
   const focus=o.cabin?(o.focus??0):-1;
   cs.forEach((q,i)=>{
    const cv=this.cars[i],seat=this.seats?.[i],input=o.drivers?.[i];
    if(!cv)return;
    if(input&&seat?.kit?.id===cv.id&&i!==focus){
     prepareSeat(cv,seat,input,this.sh,false);
     if(q)q.steerIn=seat.st;
    }
    if(q)cv.pose(q,dt);
   });
   this.time+=dt;
   this.fx.update(dt);
   if(o.cabin&&this.cabin){
    if(this.worn!==focus)this.wear(focus);
    this.cabin.pose({...o.cabin,eye:this.cam,dt});
   }
   this.pPV.multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse);
   return;
  }
  // before anything is drawn: a canvas that is given another size is empty until the next picture
  if(this.sized.take())this.resize(this.cw,this.ch,this.dpr);this.empty=false;
  this.r.info.reset();const sh=this.sh,rig=this.rig,C=this.cars,cam=this.cam,post=this.post,U=post.U;this.time+=dt;
  // a comic page covers the whole screen: nothing behind it needs drawing
  if(o.game&&this.panels&&this.panels.covers()){cs.forEach((s,i)=>{if(C[i]&&s)C[i].pose(s,dt);});this.fx.update(dt);this.panels.tiles(o.game);this.r.setRenderTarget(null);this.r.setClearColor(0,1);this.r.clear(true,true,false);this.panels.draw(o.game,this.pw,this.ph);this.cut=true;return;}
sh.uTime.value=this.time;if(this.fw)this.fw.step(dt,cam,this.ph);const night=sh.uNight.value;if(this.belt.step(cam.position.y))this.skyDirty=true;
  const watched=o.cabin?(o.focus??0):-1;
  const walk=C[0]?.boarder
  const parked=walk?.parkedView?.(cam,this.qn)
  if(this.seats&&this.worn!==(watched>0?1:0))this.wear(watched>0?1:0);
  cs.forEach((s,i)=>{const cv=C[i];if(!cv)return;
   const seat=this.seats?.[i],input=o.drivers?.[i];
   // Exclude last frame's pose from depth-only car geometry and
   // reflection probes. The real driver returns in the colour pass.
   showSeat(cv,seat,false);
   if(!i&&o.hideDrv&&cv.parts.driver)cv.parts.driver.visible=false;
   if(input&&seat&&seat.kit?.id===cv.id){
    prepareSeat(cv,seat,input,sh,i===watched);
    if(i!==watched)s.steerIn=seat.st;
   }else cv.u.uWindow.value=0;
   cv.g.visible=!!s&&s.vis!==false;const two=i<2;/* a third one (extra) has neither lamps that light the road nor wind */if(!s||!cv.g.visible){sh.uBlob.value[i].y=-999;if(two){rig.head(i,cv,false);sh.uTailK.value.setComponent(i,0);this.veg.wind(i,{x:0,y:-999,z:0},0);}return;}
   cv.pose(s,dt);
   const dx=s.x-cam.position.x,dz=s.z-cam.position.z,dd=Math.hypot(dx,dz)*Math.tan(cam.fov*.00873)/.55;
   const parkedLod=i===0?parked?.lod:null;
   cv.setLod(parkedLod??o.lod??(dd<(cv.lod===0?19:16)?this.q.lod:dd<(cv.lod===2?48:55)?1:2));
   cv.shLod=parkedLod??o.shLod??(dd<16?1:2);
   rig.blob(i,cv);if(!two)return;rig.head(i,cv,s.head>.3,s.head);rig.tail(i,cv,(s.tail*.32+s.brake*1.5)*Math.pow(this.wet?Math.max(night,.5):night,2.6));/* on a wet road the lamps show by day as well */this.veg.wind(i,{x:s.x,y:s.y,z:s.z},s.spd||0);});
  const main=C[o.focus??0]&&C[o.focus??0].g.visible?(o.focus??0):C.findIndex(c=>c&&c.g.visible);
  if(this.cafe&&!o.noShadow)this.cafe.shade(this.r,cam.position);
  if(main>=0){
   this.veg.ring(C[main].g.position);
   if(!o.noShadow){
    const shadow=parked?.shadow;
    rig.shadows(C.map((c,i)=>c?.g.visible&&((!i&&shadow)||c.g.position.distanceTo(cam.position)<120)?c:null),shadow);
    if(this.fw){
     const car=C[main],runner=main===0&&walk?.eve?shadow:null
     rig.blaze(runner||car.g.position.distanceTo(cam.position)<60?car:null,runner)
    }
   }
   if(this.skyDirty){rig.skyCube(this.sky,C[main].g.position);this.skyDirty=false;}// Refresh one cube face between mirror frames, even in the cockpit.
   const reuseParked=parked?.hold&&!rig.first&&!o.fullReflect;
   const reuseCabin=o.cabin&&this.mt%(this.qn==='low'?4:2)!==0;
   if(o.noReflect||(!o.cut&&(reuseParked||reuseCabin)))C.forEach(c=>c&&(c.u.uEnv.value=rig.cube.texture));
   else{// its six pictures are small and blurred: from a few metres off, thin things leave no trace in them
    const p=C[main].g.position,k=4/this.q.cube;for(const m of this.props.group.children)if(m.visible&&m.userData.lv)part(m,k*reach(m.userData.bx,p));
    const detail=this.qn==='high'||o.fullReflect?null:(this.reflectionDetail??=new ReflectionDetail())
    rig.reflect(this.scene,C[main],C[1-main],o.fullReflect,C[2],detail,this._cl,this.qn==='low')
   }
  }
  for(let i=0;i<C.length;i++){
   const cv=C[i],seat=this.seats?.[i];
   if(!cv?.g.visible||!cv.roadSeat||i===watched||!i&&o.hideDrv||o.drivers?.[i]?.habit!==cv.id||seat?.kit?.id!==cv.id)continue;
   const distance=cam.position.distanceTo(cv.g.position)*Math.tan(cam.fov*.00873);
   if(cv.lod<2&&distance<(this.qn==='low'?8:13)){const e=cv.body.matrixWorld.elements,ahead=(cv.g.position.x-cam.position.x)*e[0]+(cv.g.position.z-cam.position.z)*e[2];showSeat(cv,seat,true,rig,cs[i],distance>2.4&&ahead>.86*cam.position.distanceTo(cv.g.position)?2:distance>5?1:0);}
  }
  if(this.reflection)this.reflection.active=null;
  this.fx.update(dt);this.cull();if(this.signals){const F=o.game&&o.game.tf;this.signals.draw(F?F.time:this.time,cam.position,night);}if(this.railway){const F=o.game&&o.game.tf;this.railway.draw(F?F.time:this.time,cam.position,night,this.belt?this.belt.murk:0);}if(this.planes)this.planes.draw(this.time,cam.position,night);if(this.folk){const h=(this.kit.hear||{})[this.todN]||this.todN;if(this.folk.h_!==h){this.folk.h_=h;this.folk.hour(h);}if(this.track&&this.track.land)this.folk.shy(o.solo?[cs[0]]:cs,dt,this.track.land,this.folk.U.uTime?.value||0);o.game?.foot?.people.present();this.folk.update(cam,this.cut,this.q.folk||1,this.hide&&this.hide.on?this.hide:null);}if(this.parking)this.parking.update(cam,this.cut,this.q.folk||1,this.hide&&this.hide.on?this.hide:null);if(this.fair)this.fair.update(cam,this.cut,this.q.folk||1,this.hide&&this.hide.on?this.hide:null);if(this.vista)this.vista.update(cam,dt,this.ph);if(this.bore)this.bore.near(cam.position,this.bore.in);if(this.tv){const F=o.game&&o.game.tf;const W=this.folk;if(W){W.still=this.tv.kinds||(this.tv.kinds=KIND);const m=sh.uLmSel.value;for(const b of W.stand)b.sun=b.L4[0]*m.x+b.L4[1]*m.y+b.L4[2]*m.z+b.L4[3]*m.w}if(this.lots&&this.lots.on)this.lots.hour(sh.uLMs.value===this.texs.lm.night?2:sh.uLMs.value===this.texs.lm.dusk?1:0);this.tv.men=!!W?.C;this.tv.draw(F?F.L:[],cam,dt,night,this.hide,this.time,this.lots&&this.lots.on?this.lots.L:W?W.stand:null);if(W&&W.C)this.moving(W,F,cam,o.game?.foot?.people);}if(this.airL&&!this.air){this.air=new Air(this.airL[0],sh,this.airL[1],{q:this.qn==='low'?.5:1,U:this.fx.U});this.scene.add(this.air.g);}if(this.air){const X=o.game&&o.game.now;this.air.update(cam,{dt,cars:cs,night,wet:this.wet?1:0,calm:X&&X.g>.45?1:0});}if(this.train){const W=this.wood,c=cs[o.focus??0]||cs[0],own=o.cabin?o.focus??0:-1;W.begin();this.train.draw(cam,night,this.belt.murk,this.time,W);W.frame(cam,{tod:this.todN,wet:this.wet,murk:this.belt.murk,dt,fx:this.fx,at:c||{x:0,y:0,z:0,s:0},cars:cs.map((s,i)=>s&&C[i]&&C[i].g.visible?{cv:C[i],head:s.head||0,tail:s.tail||0,brake:s.brake||0,own:i===own}:null).filter(Boolean)});this.fx.pink=W.pink;}if(this.gorge){const c=cs[o.focus??0]||cs[0];this.gorge.update(cam,dt,{s:c?c.s:0,fx:this.fx,wet:this.wet});}{/* 颱風：第一次真的吹起來才準備 */const X=o.game&&o.game.now,i=o.focus??0;if(X&&X.g>.01&&!this.storm){this.storm=new Storm(this);this.scene.add(this.storm.g);}if(this.storm)this.storm.update(cam,dt,X&&cs[i]?{q:X,t:o.game.nowT,now:this.clock??0,car:cs[i],cars:cs.filter((c,j)=>c&&C[j]&&C[j].g.visible),surge:o.game.race.surge,track:o.game.t,cut:o.cut||this.cut}:{q:X});else{const W=sh.uWind.value,r=X?.10*X.r:0;W.z+=(r-W.z)*Math.min(1,dt);W.w+=dt*(.5+W.z);}if(this.folk)this.folk.calm(!!(X&&o.game.race.wx&&o.game.race.wx.mode==='gale'));}
  // Populate traffic for this instant before either mirror samples it.
  let cab=0;if(this.cabin){const K=this.cabin;K.g.visible=false;if(o.cabin){const i=cab=o.focus&&C[o.focus]?o.focus:0;if(this.worn!==i)this.wear(i);this.inside(o.cabin,C[i],cs[i],dt);for(const k of['handR','handL','slR','slL'])K.p[k].visible=o.hands!==false;if(K.watch&&o.hands===false)K.watch.visible=false;}}
  if(this.bends){const i=o.focus??0;this.bends.update(cam,dt,{clock:this.clock??this.time,car:cs[i]||cs[0],other:cs[i]&&cs[1-i]&&cs[1-i].vis!==false?cs[1-i]:null,wet:this.wet,cut:o.cut||this.cut});}this.plain&&this.plain.update(cam,this.time,this.q,post.h);this.veg.update(cam,this.q.far,o.cut,this.hide&&this.hide.on&&this.hide.x<1e8?this.hide:null);const rc=this.r.info.render;this.pre={c:rc.calls,t:rc.triangles};this.r.info.reset();this.r.setRenderTarget(post.rt);this.r.setClearColor(0,1/300);this.r.clear(true,true,false);const ck=o.cabin&&this.cabin;this.fx.U.uBoxK.value=ck?1:0;if(ck){this.fx.U.uBox.value.copy(ck.U.uCab.value).invert();ck.g.visible=true;C[cab].nose(true);}
  /* the lens stands inside a lorry: it still throws its shadow and fills the mirror, but it is not in the way */if(this.mirR&&!ck)this.behind(C[0]);cs.forEach((s,i)=>{const cv=C[i];if(cv){cv.ghost=!!(s&&s.ghost);if(cv.ghost)cv.g.visible=false;}});
  const owner=o.game?.src?.[0];
  if(ck&&!cab&&walk?.inSeat&&walk.seatMix<1){
   this.enterCar(ck,C[0],walk)
  }else{
   const open=!ck&&walk?.reveal(rig,owner,this.time);
   try{
    if(open){
     if(!this.mirR)this.behind(C[0]);
     open.cab.U.uMir.value=this.mrt.texture;
    }
    const behind=parked?.behind&&C[0].g.visible
    if(behind)C[0].g.visible=false
    const trim=ck&&seatTrim(ck,this.seatCam)
    const spans=this.staticSpans??=new StaticSpans()
    try{
     spans.begin(this._cl,cam)
     this.drawScene(ck,C[cab])
    }finally{
     spans.end()
     if(trim)trim.setDrawRange(0,Infinity)
     if(behind)C[0].g.visible=true
    }
   }
   finally{if(open)open.hide();if(ck){ck.g.visible=false;C[cab].nose(false);}}
  }
  if(ck&&U.motor.value.y>0){
   U.wiper.value.fromArray(wiperMotion(U.motor.value.x/.79));
   this.drawWipers??=makeWipers();
   this.drawWipers(this.r,this.seatCam??cam,ck.U.uCab.value,U.wiper.value,night);
  }
  const PV=this._pv||(this._pv=new T.Matrix4());PV.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const cutNow=this.cut||o.cut;if(cutNow){if(!o.ink)this.pPV.copy(PV);this.cut=false;}U.iPV.value.copy(PV).invert();U.pPV.value.copy(this.pPV);U.cam.value.copy(cam.position);cam.getWorldDirection(U.camF.value);this.props.wire.uniforms.uPx.value=2*Math.tan(cam.fov*Math.PI/360)/post.h;U.mb.value=(o.mb??.55)*cl(.0167/Math.max(dt,.004),.3,1.6);
  // sun shafts
  const sd=this.sky.U.uSolar.value,sv=this.sv.set(cam.position.x+sd.x*4000,cam.position.y+sd.y*4000,cam.position.z+sd.z*4000,1).applyMatrix4(PV);if(sv.w>0&&this.todN!=='night'&&this.sky.U.uDisc.value.w>0){const x=sv.x/sv.w*.5+.5,y=sv.y/sv.w*.5+.5;const e=Math.max(Math.abs(x-.5),Math.abs(y-.5));U.sunS.value.set(x,y,cl((1.05-e)/.45,0,1)*(this.P.shaft??(this.todN==='dusk'?.55:.14)),0);const sc=sh.uSunCol.value;U.sunC.value.set(sc.x,sc.y,sc.z).multiplyScalar(.16);}else U.sunS.value.z=0;
  U.inside.value=ck?1:0;
  if(U.weather.value.x>0||U.motor.value.w>0){
   U.windowDrop.value=ck?.U.uWindow.value||0;
   U.shell0.value.copy(C[0].body.matrixWorld).invert();
   U.shell1.value.copy((C[1]?.g.visible?C[1]:C[0]).body.matrixWorld).invert();
  }
  if(ck)U.cabInv.value.copy(ck.U.uCab.value).invert();
  {// rain or snow as the lens meets it: its own fall less the speed of the lens
   const w=this._w||(this._w={p:cam.position.clone(),v:new T.Vector3(),q:new T.Vector3()}),snow=this.wet&&this.P.snow?1:0;
   if(cutNow||w.p.distanceToSquared(cam.position)>25)w.v.set(0,0,0);else if(dt>.002)w.v.lerp(w.q.copy(cam.position).sub(w.p).divideScalar(dt),.3);w.p.copy(cam.position);
   const g=Math.sin(this.time*.7)+.5*Math.sin(this.time*1.9),W=sh.uWind.value,h=Math.max(0,W.z-.10)*19,q=w.q.set(1.3+.8*g+W.x*h,snow?-1.7:-8.8,.7-.5*g+W.y*h).sub(w.v),n=q.length();U.fall.value.set(q.x/n,q.y/n,q.z/n,n);
   U.fell.value.set((U.fell.value.x+n*dt)%4096,U.weather.value.x*(snow?.62:.56)+(U.weather.value.x>0?.09:0),snow);
   // under an arcade, an awning, the high road it stays dry; what one hears of it there is the rain on the roof
   const R=U.weather.value.x>0?this.roof:null
   if(R){
    U.roofMap.value=R.map
    R.window(cam.position,U.roofAt.value)
   }
   const dry=R&&R.dry(cam.position.x,cam.position.y,cam.position.z)?1:0
   this.shelter=cutNow?dry:(this.shelter||0)+(dry-(this.shelter||0))*(1-Math.exp(-dt*5))
  }
  if(o.ink){o.ink.drawn(this);this.pPV.copy(PV);return;}
  const pn=this.panels;if(pn&&o.game)pn.tiles(o.game);U.tm.value=(this.time*60)%997;post.render(null);if(pn&&o.game)pn.draw(o.game,this.pw,this.ph);if(this.mirR&&!ck)this.pane(this.mirR);this.pPV.copy(PV);}
}
// the little instrument cluster inside the cars
class Gauge{constructor(){const c=this.c=document.createElement('canvas');c.width=256;c.height=96;this.x=c.getContext('2d');this.t=new T.CanvasTexture(c);this.t.flipY=false;this.t.colorSpace=T.SRGBColorSpace;this.n=0;this.draw(1000,0,8000,1,0);}
 draw(rpm,kmh,red,gear,boost,lamp=0,q=0){if(this.n++%2)return;const x=this.x;x.fillStyle='#07080a';x.fillRect(0,0,256,96);const D=(cx,cy,r,f,a,rf)=>{x.lineWidth=2;x.strokeStyle='#c9c3b2';x.beginPath();x.arc(cx,cy,r,2.36,7.07);x.stroke();if(rf){x.strokeStyle='#ff3b20';x.lineWidth=5;x.beginPath();x.arc(cx,cy,r-3,2.36+4.71*rf,7.07);x.stroke();}for(let i=0;i<=a;i++){const q=2.36+4.71*i/a;x.strokeStyle='#e8e2cf';x.lineWidth=2;x.beginPath();x.moveTo(cx+Math.cos(q)*r,cy+Math.sin(q)*r);x.lineTo(cx+Math.cos(q)*(r-6),cy+Math.sin(q)*(r-6));x.stroke();}const q=2.36+4.71*Math.min(1.03,f);x.strokeStyle='#ff6a28';x.lineWidth=3;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(q)*(r-4),cy+Math.sin(q)*(r-4));x.stroke();x.fillStyle='#222';x.beginPath();x.arc(cx,cy,5,0,7);x.fill();};
  D(128,50,42,rpm/(red*1.1),9,1/1.1);D(44,54,34,kmh/200,10);D(212,54,34,Math.max(0,boost),5);x.fillStyle='#ffd9a0';x.font='bold 16px sans-serif';x.textAlign='center';x.fillText(gear<0?'R':gear<1?'N':gear,128,86);if(lamp){x.lineWidth=7;x.strokeStyle=lamp>1?'#ffc61a':this.n%8<5?'#39d3e6':'#1a6f7c';x.beginPath();x.arc(128,50,46,2.36,2.36+4.71*(lamp>1?1:Math.max(.12,q)));x.stroke();}this.t.needsUpdate=true;}}
// Spring samples are taken at the physical mass offset. Place the
// rendered tyres on the road below their visible axles at display time,
// including the fraction of the last tick. Do not use an adjacent road
// on a crossing, or follow a gutter below the shoulder.
const hubBody=new T.Object3D(),hubPoint=new T.Vector3(),hubLoc={};
// The bottom of the arch extends beyond the contact patch, especially
// at the trailing mudflap. A corner can just graze a sloping driveway
// even with all four suspension samples on the road. Local metres at
// the outer arch, measured on the same bodies as the wheel pivots.
//                         rear x, half width, lip y, front x, width, lip y
const archEdges={
 tsubame:[-1.4956,0.7875,0.1398,1.4956,0.7875,0.1398],
 shihu:[-1.5851,0.805,0.1411,1.5851,0.805,0.1411],
 kitsune:[-1.574,0.8375,0.1478,1.574,0.8375,0.1478],
 mikado:[-1.5214,0.84,0.1492,1.5214,0.84,0.1492],
 rusa:[-1.6195,0.857,0.08,1.5802,0.8325,0.1505],
 okami:[-1.6575,0.88,0.08,1.6269,0.8575,0.1515]
};
function archContact(st,t,cos,sin,edge,side){
 let rise=0;
 for(let j=0;j<6;j+=3){
  const h=hubPoint.set(edge[j],edge[j+2],side*edge[j+1]).applyQuaternion(hubBody.quaternion).add(hubBody.position);
  const x=st.x+cos*h.x-sin*h.z,z=st.z+sin*h.x+cos*h.z;
  const {s,d}=t.locate(x,z,st.s,hubLoc);
  const beyond=Math.abs(d)-t.at(d<0?t.hl:t.hr,s);
  if(beyond<=0||!t.free(s,d>0)||t.deck?.[s|0])continue;
  const y=t.pos(s,d,0,hubLoc).y;
  const pavement=y+(t.land.y(x,z)-y)*T.MathUtils.smoothstep(beyond,0,.9);
  const extra=pavement-(st.y-st.hcg+h.y)+.014;
  // A retaining wall beside the arch is not a ramp.
  if(extra>0)rise=Math.max(rise,extra*(1-T.MathUtils.smoothstep(extra,.052,.12)));
 }
 return rise;
}

function tyreContacts(st,c){
 const geo=GEO[c.sp.id],t=c.tr.root||c.tr;
 if(!geo||geo.axles||c.low||!t.y||!t.e||!t.locate)return;
 hubBody.position.y=st.drop;
 hubBody.rotation.set(-st.rol,0,st.pit,'YZX');
 const cos=Math.cos(st.psi),sin=Math.sin(st.psi);
 const offset=c.sp.tune?.kit===2?.044:0;
 let bottom=0,left=false,right=false;
 for(let i=0;i<4;i++){
  const a=c.w[i];
  const h=placeHub(hubPoint,hubBody,geo,i,undefined,offset);
  const x=st.x+cos*h.x-sin*h.z,z=st.z+sin*h.x+cos*h.z;
  const {s,d}=t.locate(x,z,st.s,hubLoc);
  const w=t.at(d<0?t.hl:t.hr,s);
  const edge=Math.abs(d)-w;
  if(edge>-.65&&t.land&&t.free&&t.pos){
   if(i%2)right=true;else left=true;
  }
  if(edge>0&&a.sf?.gut)continue;
  let height=t.at(t.y,s)-t.at(t.e,s)*cl(d,-w-.3,w+.3);
  // The axle can straddle the road and an apron while the physical
  // contact patch is already on the far side. Match the same blend as
  // open.surf at the visible tyre, never a deck or the grass below it.
  const apron=edge>0&&t.land&&t.free?.(s,d>0)&&!t.deck?.[s|0];
  if(apron){
   const delta=t.land.y(x,z)-height;
   if(edge>.9)height+=delta;
   else height+=delta*T.MathUtils.smoothstep(edge,0,.9);
  }else if(edge>1.08||edge>.12&&a.sf?.off&&c.offR)continue;
  const rel=height-(st.y-st.hcg);
  if(Math.abs(rel-st.w[i].y)<.28){
   if(edge<=0||apron){
    st.w[i].y=rel;
    // If an axle meets the compression stop on a steep crossfall,
    // let the sprung shell take the last few millimetres of travel.
    // Keep this in the pose so neither replay nor a frame interpolation
    // feeds the correction back into the next physics step.
    bottom=Math.max(bottom,geo.R+rel-h.y-.070);
   }else st.w[i].y=Math.max(st.w[i].y,rel);
  }
 }
 // Compression and arch clearance share one bound, including the
 // partial frame just before a landing. A lowered shell may need
 // its static drop plus a few more millimetres on a banked road.
 let rise=bottom;
 const arch=archEdges[c.sp.id];
 if(arch&&(left||right)){
  const near=Math.max(left?archContact(st,t,cos,sin,arch,-1):0,right?archContact(st,t,cos,sin,arch,1):0);
  rise=Math.max(rise,near);
 }
 st.drop+=Math.min(.036,rise);
}

export function poseOf(c,ex=0,L={},near){
 ex=drawAhead(c,ex,near);
 const w=c.w,y=c.y+c.vy*ex;
 const st={ex,damage:c.damage,hurt:c.hurt,rpm:c.rpm,rearHeat:c.brkT?.[1],
  x:c.x+c.vx*ex,y,z:c.z+c.vz*ex,hcg:c.zcg,psi:c.psi+c.r*ex,
  pit:c.pit+(c.swP||0),rol:c.rol+(c.swR||0),steer:frontAngle(c),steerIn:steeringAngle(c),
  s:c.s,d:c.d,th:c.tr.th_(c.s),spd:c.spd,drop:(c.sp.drop||0)+(c.swUp||0),
  camber:.03+(c.sp.tune?.susp||0)*.014,
  w:w.map(q=>({y:(q.yr??(y-c.zcg))-(c.y-c.zcg),load:q.Fz,spin:q.spin,om:q.om})),
  shiftA:0,tilt:c.tilt,gate:c.gate_,load:c.load_,...L};
 tyreContacts(st,c);
 return st;
}

// Local cockpit axes are right, up, back. Car axes are forward, up, right.
// The exterior rim is tilted 22 degrees and the close-up rim is tilted WT.
const tipColumn=new T.Matrix4(),ringCentre=new T.Vector3();
export function locateCabin(m,cv,{WC,WT},forward,up,right){
 const col=cv.parts.steer.position;
 const e=cv.body.matrixWorld.elements;
 m.makeBasis(right,up,ringCentre.copy(forward).negate());
 m.multiply(tipColumn.makeRotationX((-22-WT)*Math.PI/180));
 ringCentre.set(WC[0],WC[1]+.044,WC[2]).applyMatrix4(m).negate();
 ringCentre.addScaledVector(forward,col.x).addScaledVector(up,col.y).addScaledVector(right,col.z);
 ringCentre.x+=e[12];ringCentre.y+=e[13];ringCentre.z+=e[14];
 return m.setPosition(ringCentre);
}
