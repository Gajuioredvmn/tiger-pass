// Hand-drawn details for the close walk-up mesh. Each pattern unwraps
// around the leg in its bind pose, so the ink cannot slide on a turning
// knee. Draw the two sides separately. Never generate a texture for a
// racing torso, a mirror or the crowd.
import {WHO} from './wardrobe.js'
import {BufferAttribute,BufferGeometry,CanvasTexture,MathUtils} from '../lib/three.module.min.js'

// Hem, top of the shoe, width at the ankle and strength of the wash.
const cuts={
 tsubame:[.121,.181,.066,1.11],
 shihu:  [.131,.181,.065,.84],
 kitsune:[.082,.181,.057,.78],
 mikado: [.080,.181,.066,.83],
 rusa:   [.163,.233,.076,.96],
 okami:  [.233,.303,.067,1.07]
}
const {clamp,lerp,smoothstep}=MathUtils
// Trousers and shoes may come from two other people (wardrobe.js). The
// drawing goes with the piece, not with whoever wears it.
const owners=({id,costume:c})=>[WHO[c?.[1]]||id,WHO[c?.[2]]||id]

// Only the full figure can bend all the way over the door sill. Keep
// the lighter in-car mesh and all of the original joint pivots intact.
export function tailored(actor){
 const {body,h,joints,id}=actor
 if(!h.body.spans?.legs||!h.body.spans.chest)return body
 const fit=new BufferGeometry()
 for(const [name,attr] of Object.entries(body.attributes)){
  const copy=name==='bones'||name==='weights'||name==='position'
  fit.setAttribute(name,copy?attr.clone():attr)
 }
 fit.setIndex(body.index)
 fit.setDrawRange(body.drawRange.start,body.drawRange.count)
 const {position:p,paint,bones,weights}=fit.attributes
 const hip=joints[0][0].y
 // The jacket shares a continuous surface with the sleeves. Its lower
 // ring and the separate waist trim must follow exactly the same arc.
 for(const [top,m] of [h.body.spans.chest,h.body.spans.arms])for(let i=top;i<top+m;i++){
  const dy=p.getY(i)/16000-hip
  if(dy>.215||bones.getX(i)>2||paint.getW(i)>=2)continue
  const tee=paint.getX(i)>paint.getZ(i)
  // The ribbing stays at the waistband while the shoulders turn.
  // Under the arm the cloth also follows the sleeve: that share stays.
  let sleeve=0,arm=0,loin=0
  for(const k of ['X','Y','Z']){
   const b=bones['get'+k](i),w=weights['get'+k](i)
   if(b===8||b===14){sleeve+=w;arm=b}else if(b===0&&w)loin+=w
   else if(b===1&&w)loin=NaN
  }
  if(loin===loin&&(bones.getX(i)===2||sleeve)){
   const t=smoothstep(dy,-.06,.215),cloth=255-sleeve
   const w=Math.min(cloth-loin,Math.round(cloth*(.11+.89*t)))
   if(sleeve){
    const s=[[2,w],[0,cloth-w],[arm,sleeve]].sort((a,b)=>b[1]-a[1])
    bones.setXYZ(i,s[0][0],s[1][0],s[2][0]);weights.setXYZ(i,s[0][1],s[1][1],s[2][1])
   }else{bones.setXYZ(i,2,0,0);weights.setXYZ(i,w,255-w,0)}
  }
  if(tee&&(id==='kitsune'||id==='tsubame'||id==='mikado')){
   const hem=1-smoothstep(dy,-.021,.062)
   const tuck=id==='kitsune'?.16:.103
   p.setXYZ(i,Math.round(p.getX(i)*(1-tuck*hem)),p.getY(i)+Math.round(92*hem),
    Math.round(p.getZ(i)*(1-.51*tuck*hem)))
  }
 }
 // Blend the seat across both thighs. A separate, abrupt switch at
 // each inside seam produced two points when one knee lifted.
 const [start,n]=h.body.spans.legs
 for(let i=start;i<start+n;i++){
  const dy=hip-p.getY(i)/16000,back=-p.getX(i)/16000
  if(dy<-.071||dy>.208||back<-.012)continue
  const z=p.getZ(i)/16000
  const t=smoothstep(back,-.012,.074)*(1-smoothstep(dy,.139,.208))
  if(t<=0)continue
  const x=bones.getX(i)
  if(x!==0&&x!==5&&x!==11)continue
  const f=smoothstep(dy,-.036,.172),right=smoothstep(z,-.068,.068)
  const w=k=>(x===k?weights.getX(i):0)+(bones.getY(i)===k?weights.getY(i):0)+(bones.getZ(i)===k?weights.getZ(i):0)
  const l=Math.round(lerp(w(5),255*f*(1-right),t))
  const r=Math.min(255-l,Math.round(lerp(w(11),255*f*right,t)))
  if(l+r>=128){
   bones.setXYZ(i,l>r?5:11,0,l>r?11:5)
   weights.setXYZ(i,Math.max(l,r),255-l-r,Math.min(l,r))
  }else{
   bones.setXYZ(i,0,5,11)
   weights.setXYZ(i,255-l-r,l,r)
  }
 }
 return fit
}

export function cutPanels(actor){
 const {body,joints,h,id}=actor
 const {legs,shoes}=h.body.spans
 const {position,paint}=body.attributes
 const a=new Int16Array(4*position.count)
 const [breeches,sole]=owners(actor)
 let [hem]=cuts[breeches]
 const [,boot,width]=cuts[sole]
 if(breeches!==id||sole!==id){
  // A cuff sits higher on a boot than on a running shoe.
  let y=1e9
  for(let i=legs[0];i<legs[0]+legs[1];i++)y=Math.min(y,position.getY(i))
  hem=y/16000
 }
 for(const span of [legs,shoes]){
  const [start,n]=span
  for(let i=start;i<start+n;i++){
   if(paint.getW(i)===3)continue
   const x=position.getX(i)/16000,y=position.getY(i)/16000,z=position.getZ(i)/16000
   const side=z<0?-1:1,k=z<0?5:11
   const [hip,knee]=joints[k],ankle=joints[k+2][0]
   // Keep the seam between the legs. Interpolate in Cartesian space,
   // not polar angles that wrap at the inside seam.
   let u,v,t
   if(span===legs){
    const top=y>knee.y,other=top?hip:ankle
    const f=clamp((y-knee.y)/(other.y-knee.y),0,1)
    u=x-lerp(knee.x,other.x,f)
    v=side*(z-lerp(knee.z,other.z,f))
    t=top?440-358*(y-knee.y)/(hip.y-knee.y):440+302*(knee.y-y)/(knee.y-hem)
    t=clamp(t,4,742)
   }else{
    const heel=width*.79*(1-MathUtils.smoothstep(y,.048,.139))
    u=(x-heel)*(.98-.43*heel/(width*.79))
    v=side*(z-ankle.z)
    t=1018-248*clamp(y/boot,0,1)
   }
   a[i*4]=Math.round(16000*u)
   a[i*4+1]=Math.round(16000*v)
   a[i*4+2]=Math.round(t*16)
   a[i*4+3]=side
  }
 }
 body.setAttribute('panel',new BufferAttribute(a,4))
}

// Pattern coordinates for one leg: front 128, outside 256, back 384.
// Red is value, green is the second drawing exposed by a bent knee,
// and blue is the character's thread, reflective tape or a brass eyelet.
export const threadColor={
 tsubame:[.7,.426,.088],shihu:[.58,.124,.062],kitsune:[.47,.32,.58],
 mikado:[.095,.41,.374],rusa:[.57,.31,.081],okami:[.35,.178,.058]
}
function drawLeg(g,id,right){
 const [,boot,,wash]=cuts[id]
 const navy=id==='tsubame',cook=id==='shihu',denim=id==='kitsune'
 const pressed=id==='mikado',ranger=id==='rusa',rubber=id==='okami'
 g.save()
 if(right)g.translate(512,0)
 g.beginPath();g.rect(0,3,512,1018);g.clip()
 const color=(val,bend=128,glint=0)=>'rgb('+val+','+bend+','+glint+')'
 const fill=(d,v,b,c)=>{g.fillStyle=color(v,b,c);g.fill(new Path2D(d))}
 function line(d,v,w=2.5,dash=[],b,c){
  g.setLineDash(dash)
  g.lineWidth=w;g.strokeStyle=color(v,b,c);g.stroke(new Path2D(d))
 }
 function shade(d,v=80){fill(d,Math.round(128+(v-128)*wash))}
 function hatch(x,y,w,h,count,step,v=48){
  for(let i=0;i<count;i++){
   const s=.47+.53*Math.sin(Math.PI*(i+.38)/count)
   const dx=w*s,dy=h*s
   fill('M'+(x+i*step)+' '+(y+Math.sin(i*1.6)*2)+'l'+dx+' '+dy+'l'+(-dx+2.1)+' '+(-dy+1)+'z',v)
  }
 }
 g.lineCap='round';g.lineJoin='round'
 const direction=right?1:-1
 g.save()
 g.beginPath();g.rect(0,0,512,746);g.clip()
 // The inside plane is in shadow. The long breaks in the outside
 // stripe follow the two changes of direction at the knee and ankle.
 shade('M0 49 Q55 97 86 265 L57 237 77 382 Q28 499 74 652 L44 633 78 747H0Z',62)
 shade('M512 21 Q454 136 466 225 L445 207 477 404 421 502 443 492 466 633 426 754H512Z',64)
 shade('M28 162 Q91 214 168 192 L74 176 51 134Z',91)
 shade('M52 191 Q88 245 132 253 Q94 247 75 261Z',166)
 shade('M27 258 L94 301 60 296 109 405 78 392 54 424Z',84)
 shade('M113 197 Q158 211 183 183 L168 261 158 236 150 372 126 398 139 274Z',164)
 shade('M169 94 Q191 124 220 138 Q190 132 174 118L143 168Z',194)
 shade('M147 103 L87 155 170 113Z',54)
 shade('M308 138 Q322 217 372 342 L361 259 406 212 370 298 404 425 326 401Z',157)
 shade('M339 198 L409 209 453 178 420 226Z',77)
 shade('M414 228 L368 250 434 230Z',47)
 shade('M313 236 Q315 383 368 408 L323 389 304 437 282 363Z',90)
 // Hip pocket, waistband, bartacks and broken vertical topstitching.
 const thread=navy?197:167
 line('M18 77 Q143 96 256 89 T499 87',49,4)
 line('M49 86 Q148 104 260 95 T480 97',thread,2.1,[5,4])
 shade('M159 110 Q178 151 248 217 L217 204 Q170 160 159 110Z',57)
 line('M161 107 Q185 164 244 204',36,3.4)
 line('M171 111 Q195 163 243 197',thread,2,[5,5])
 line('M228 191l9 -5 M174 126l7 -5',41,4)
 // The raised welt ends just before the inside seam. Keep the opening
 // and the tapered bottom on the same leg when the hips turn.
 shade('M309 85 L372 109 427 87 400 106 443 102 398 122 338 113Z',94)
 line('M309 118 Q373 128 423 117',54,4.2)
 line('M321 112 Q368 119 415 112',thread,2.6,[5,4])
 if(pressed||cook){
  line('M321 123 Q367 130 419 121',188,3.4)
  shade('M328 126 L409 125 386 134 357 129 328 139Z',70)
  if(pressed)line('M367 127h6',24,6)
 }else{
  const bag=denim?'M316 121 L321 179 367 192 414 172 419 121':
    'M316 122 L319 180 362 187 411 179 418 122'
  shade('M311 129 L317 178 381 193 407 182 386 198 307 181Z',72)
  line(bag,42,4)
  line('M321 132 L326 174 366 182 407 171 412 130',thread,2.65,[4,4])
  hatch(381,170,15,-17,8,4,67)
  shade('M325 137 Q373 156 404 132 L392 145 369 156 348 151 354 160Z',167)
  if(denim){
   line('M330 130 L357 149 393 133',47,3.8)
   line('M332 129 L358 145 392 131',196,2.5,[],128,99)
  }
  if(ranger)line('M321 126 L327 145 358 153 410 146 413 128',51,4.4)
 }
 if(right){
  // Folded end of the woven pocket tab.
  line('M309 117l16 1',32,12)
  line('M310 116l13 1',140,8,[],128,181)
  line('M310 119l12 1',64,2.7)
 }
 // A break in the light below the seat and hatching under the flap.
 shade('M295 182 L337 202 416 198 387 205 408 212 370 217 353 208 312 203Z',74)
 shade('M312 209 Q344 218 388 216 L340 232Z',182)
 hatch(386,206,18,-13,10,3.7,65)
 hatch(297,254,-10,26,6,4.2,80)
 g.save()
 g.translate(0,right?7:-3)
 const seam=pressed?'M264 97 Q242 320 271 445 T248 725':
  'M265 84 Q237 220 253 381 L270 438 Q251 585 272 624 L264 727'
 line(seam,54,6)
 g.translate(6,0);line(seam,192,2.9)
 g.translate(-13,0);line(seam,44,1.8,[6,3]);g.restore()
 // Worn stripe down the grain. It narrows above the turn of the shin.
 shade('M156 225 Q186 249 178 327 L174 292 164 364 151 381 164 307 151 326Z',196)
 shade('M172 491 Q184 551 168 603 L170 560 153 594 162 512Z',183)
 shade('M331 237 L352 266 374 388 350 356 356 382 324 332 345 339Z',177)
 line('M332 336 L349 348 350 340',194,5)
 if(pressed){
  // A pressed crease on his chinos; the front and back break
  // at different heights.
  shade('M118 161 L138 152 129 379 115 423Z',85)
  shade('M132 186 L151 179 138 370 123 401Z',179)
  line('M126 214L121 362 M142 486L118 636 M398 215L388 395',57,2)
 }else if(!cook){
  // The raised cargo flap already exists in the mesh. Concentrate
  // the shadow along its lower edge rather than flattening it.
  const offset=rubber?6:ranger?-6:0
  g.save();g.translate(0,offset)
  shade('M215 203 L255 209 307 200 296 221 239 225Z',53)
  line('M219 202 Q263 211 301 200',37,3.1)
  line('M220 195 Q264 203 299 193',thread,2.3,[5,3])
  shade('M209 218 L222 219 225 301 236 284 260 318 211 317Z',92)
  shade('M287 219 L302 218 298 311 282 318 290 265Z',169)
  line('M215 222 L218 315 Q266 327 300 313 L302 220',60,2.5)
  line('M224 222 L226 306 292 307',thread,2,[5,3])
  hatch(247,313,12,-12,6,5,84)
  if(right===navy){
   line('M286 236l22 -1',24,18)
   line('M288 234l17 -1',159,12,[],128,222)
   line('M290 236l6 -4',38,2)
  }
  if(navy){
   line('M223 223l56 -2',33,12)
   line('M227 222l47 -2',193,5.5,[],128,81)
   line('M237 220l-3 19',40,6)
  }
  g.restore()
 }
 // The resting knee has a faint highlight across the cap. Folds on
 // the back and outside bunch up progressively on the loaded leg.
 g.save()
 g.translate(0,9*direction)
 g.transform(1,.034*direction,0,1,0,-7*direction)
 shade('M72 401 Q133 376 180 400 L198 448 153 427 101 435 78 477 57 448Z',159)
 shade('M26 384 L81 419 111 467 72 438 15 431Z',75)
 shade('M210 392 L153 422 202 409 225 384 260 437 291 407 249 467 205 449 170 474Z',67)
 shade('M195 447 L247 435 219 466 163 478Z',175)
 line('M24 413 Q67 425 94 443 M169 428 Q198 411 237 401',52,2.8)
 hatch(198,437,12,-17,6,5)
 if(ranger){
  line('M45 411 Q51 368 123 358 Q188 365 202 408 L197 463 Q164 499 69 481 L44 449Z',52,4)
  line('M54 412 Q67 371 121 367 Q181 375 193 409 M190 453 Q168 487 71 474',189,2,[6,5])
  hatch(88,383,-15,23,9,6,84)
  shade('M60 432 Q122 439 177 411 L157 442 130 436 100 459Z',175)
 }else{
  shade('M65 465 Q131 496 192 450 L147 491 109 488 78 510Z',70)
  shade('M136 485 L197 458 233 469 187 469Z',194)
  line('M108 482 Q146 488 182 463',49,2.5)
 }
 // In a bend the front stretches flat and the back compresses.
 fill('M284 386 Q341 419 460 404 L405 426 367 416 320 419Z',95,59)
 fill('M284 436 L331 416 380 440 437 425 477 458 412 447 352 469Z',94,23)
 fill('M285 444 Q385 472 441 422 L409 455 371 478Z',157,217)
 fill('M281 491 L355 459 391 465 445 440 416 477 380 478 327 514Z',112,36)
 fill('M170 481 L217 461 266 470 300 447 245 507 226 483Z',101,32)
 line('M312 421 Q373 454 449 423 M312 477 L372 464',70,3,[],34)
 hatch(327,437,16,-14,9,5,83)
 g.restore()
 // Different stacks of cloth above the shoes. Keep the edge of a
 // short cuff readable even when the ankle is only a few pixels high.
 if(!pressed){
  shade('M98 513 L119 585 110 575 127 645 95 621 79 554Z',161)
  shade('M190 512 L242 485 222 567 244 554 215 645 183 652 207 581Z',84)
  shade('M361 513 Q389 560 362 637 L324 656 352 587 337 599Z',163)
 }
 // A bent calf has a longer, simpler contour than the compressed
 // folds above the heel. Vary the weight of the nib along that edge.
 shade('M281 481 Q305 548 286 600 L309 574 311 595 332 571 316 611 336 626 280 612Z',84)
 line('M305 491 Q321 542 303 580 M310 604l-16 19',47,3.6)
 shade('M307 493 Q345 533 311 561 L316 544 309 550 323 519Z',185)
 shade('M410 513 L397 552 422 544 378 589 391 577 397 608 443 599 416 594 439 583Z',83)
 hatch(355,622,27,-32,9,5.3,67)
 line('M405 569 L430 551 M380 621l24 -18 M126 602l7 16',59,2.9)
 if(denim){
  shade('M96 281 L108 395 153 376 127 389 86 377Z',173)
  hatch(62,462,19,-24,9,5.7,90)
  line('M241 503 Q234 577 253 633',193,6)
 }
 if(ranger)line('M73 612 Q198 638 302 611 T483 613',46,4.2)
 if(cook||pressed){
  // Skillet oil spatters on the apron-side cuff, or the narrow
  // contrasting selvage on the DJ's turned-up chinos.
  if(cook&&!right){
   shade('M235 567 Q239 590 226 584 Q222 577 235 567M209 611l7 -13 9 16Z',58)
   hatch(166,622,10,-24,6,6,68)
  }
  if(pressed){
   line('M216 703 Q255 709 318 692',36,13)
   line('M216 699 Q255 706 318 689',144,7,[],128,129)
  }
 }
 const edge=navy||cook?691:rubber?686:719
 g.translate(0,edge-704)
 shade('M11 606 L88 634 73 617 147 663 199 624 173 654 237 622 204 669 136 671 121 659 42 647Z',74)
 shade('M125 665 L187 662 216 638 172 685 132 684 65 652Z',192)
 shade('M230 642 L268 629 338 653 304 625 397 659 450 623 433 659 494 637 388 688 310 662 246 681Z',83)
 shade('M278 659 Q312 656 357 681 L298 685 256 699Z',180)
 shade('M2 692 L66 660 154 697 214 666 201 699 297 675 388 702 441 673 511 682 512 721 0 722Z',63)
 line('M38 640 L102 657 M82 686 L125 696 M246 652 L298 645 M338 680 L395 690',32,3.2)
 line('M18 703 Q165 710 245 701 T506 704',28,4)
 line('M27 712 Q188 717 256 709 T477 714',thread,2.8,[6,4])
 if(pressed){
  shade('M246 687 L309 660 267 686 273 706 230 697Z',64)
  line('M70 713 Q182 719 256 710 T453 715',186,4.5)
 }
 if(navy||cook)for(let x=8;x<509;x+=7)line('M'+x+' 717l2 28',83,2.3)
 hatch(231,693,11,-19,8,5,36)
 g.restore()

 // Shoe: follow the sidewall, welt and toe box, in physical heights.
 g.save()
 g.translate(0,1018);g.scale(1,-.248/boot)
 const welt=ranger?32:cook?17:24
 shade('M0 0 H512 V13 L451 9 421 14 370 8 310 14 267 10 121 15 91 10 32 12 0 16Z',64)
 line('M0 '+welt+' H512',37,2.8)
 line('M18 '+(welt+4)+' H489',thread,2,[4,4])
 line('M38 44 Q125 52 198 42 M52 54 Q122 66 174 55',42,2.7)
 shade('M47 46 Q113 39 177 53 L193 39 120 44 79 38Z',79)
 shade('M66 55 Q118 74 175 56 L146 75 119 70 98 78Z',202)
 line('M210 31 Q225 85 268 105 M322 37 L332 80 364 119',43,2.5)
 line('M215 30 Q232 83 271 99',201,2.3,[5,4])
 hatch(177,38,13,16,7,5,58)
 if(rubber){
  shade('M193 133 L234 86 208 182 213 257 183 252 187 185Z',205)
  shade('M197 90 L241 127 312 125 270 100 307 79 244 100Z',70)
  line('M8 203 Q96 212 246 202 T502 203',202,7)
  line('M8 194 Q96 202 246 194 T502 194',48,3.2)
 }else if(!cook){
  shade('M243 38 L326 66 313 33 271 42Z',79)
  line('M225 51 L255 63 284 59',209,3.5,[],128,ranger?146:35)
  line('M358 37 Q399 66 423 33',183,3)
  if(ranger){
   hatch(290,139,-15,-12,11,5,69)
   for(let i=0;i<5;i++)line('M'+(213+6*i)+' '+(77+i*17)+'l3 -1',78,6,[],128,202)
  }
  if(denim||navy){
   line('M281 37 L313 81 349 64',57,5.5)
   line('M286 34 L314 75 342 62',182,3.4,[],128,101)
  }
 }else{
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
   g.beginPath();g.ellipse(45+29*i,62+9*j,4.7,2.9,0,0,Math.PI*2)
   g.fillStyle=color(28);g.fill()
  }
 }
 g.restore()
 g.restore()
}

const swatches=new Map()
export function garment(actor){
 if(!cuts[actor.id]||!actor.h.body.spans?.shoes||!actor.h.body.spans.legs)return
 if(typeof Path2D==='undefined'||typeof document==='undefined')return
 if(!actor.body.attributes.panel)cutPanels(actor)
 const [breeches,sole]=owners(actor),key=breeches+sole
 if(!swatches.has(key)){
  // One local 512-square swatch per driver; the GPU supplies the
  // smaller filtered drawings used as the camera moves back.
  const cloth=document.createElement('canvas')
  cloth.width=cloth.height=512
  const g=cloth.getContext('2d')
  if(!g)return
  g.fillStyle='rgb(128,128,0)';g.fillRect(0,0,512,512)
  g.scale(.5,.5)
  for(const[who,y,h]of breeches===sole?[[sole,0,1024]]:[[breeches,0,756],[sole,756,268]]){
   g.save();g.beginPath();g.rect(0,y,1024,h);g.clip()
   drawLeg(g,who,false)
   drawLeg(g,who,true)
   g.restore()
  }
  const texture=new CanvasTexture(cloth)
  texture.flipY=false
  swatches.set(key,texture)
 }
 return swatches.get(key)
}

export const garmentVS=`
 in vec4 panel;
 out vec4 grain;
 void cutCloth(){
  // The leg vectors use the existing blended bone rotations. abs
  // makes this insensitive to the sign of either quaternion.
  float c=panel.w<0.?abs(dot(qr[5],qr[6])):abs(dot(qr[11],qr[12]));
  grain=vec4(panel.xy,panel.z/16384.,panel.w*(1.+smoothstep(.025,.355,1.-c)));
 }`
export const garmentFS=`
 in vec4 grain;
 uniform highp sampler2D swatch;
 uniform vec3 threadColor;
 vec3 folds(vec3 cloth){
  if(abs(grain.w)<.25)return cloth;
  float a=.5+atan(-grain.x,abs(grain.y)<.01?.01:grain.y)*.15915494;
  vec2 uv=vec2(.5*(clamp(a,.006,.994)+step(0.,grain.w)),grain.z);
  vec3 v=texture(swatch,uv).rgb;
  float light=(v.r-.50196)+max(0.,abs(grain.w)-1.)*(v.g-.50196);
  vec3 dye=cloth*max(.153,1.+min(0.,light)*2.55);
  dye+=max(0.,light)*(cloth*1.18+vec3(.159,.172,.188));
  return dye+v.b*threadColor;
 }`
