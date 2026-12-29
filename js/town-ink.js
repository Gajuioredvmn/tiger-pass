// A single drawing shared by the town. Like the driver's trousers,
// the grain is attached in rest space, before the knee and elbow move.
// Neutral is 128. Dark wash, tapering highlights, stitches, hatch marks.
// No per-person canvas, animation, image download or extra draw.
import {CanvasTexture,RedFormat} from '../lib/three.module.min.js'

export function townInk(){
 if(typeof document==='undefined'||typeof Path2D==='undefined')return null
 const swatch=document.createElement('canvas')
 swatch.width=swatch.height=1024
 const c=swatch.getContext('2d',{alpha:false})
 if(!c)return null
 c.fillStyle='#808080'
 c.fillRect(0,0,1024,1024)
 c.lineJoin='round';c.lineCap='round'
 const ink=v=>'rgb('+v+','+v+','+v+')'
 function wash(d,v=97){
  c.fillStyle=ink(v);c.fill(new Path2D(d))
 }
 function pen(d,v=60,w=2,dash=[]){
  c.lineWidth=w;c.strokeStyle=ink(v);c.setLineDash(dash)
  c.stroke(new Path2D(d))
 }
 function hatch(x,y,dx,dy,n=6,spacing=5){
  for(let k=0;k<n;k++){
   const l=.50+.5*Math.sin(2.9*k/n)
   pen('M'+(x+k*spacing)+' '+(y+k*.91)+'l'+(dx*l)+' '+(dy*l),80,1.3)
  }
 }
 function panel(x,y,w,draw){
  c.save()
  c.beginPath();c.rect(x+3,y+3,w-6,506);c.clip();c.translate(x,y)
  draw();c.restore()
 }
 function pocket(x,y,w,h){
  c.save();c.translate(x,y);c.scale(w/90,h/100)
  wash('M-3 7 L90 5 L97 94 L47 108 L-2 95Z',78)
  wash('M1 1 L89 0 L91 90 L47 100 L0 92Z',139)
  wash('M1 6 L83 4 L47 22 L17 28 L28 21 L0 23Z',111)
  wash('M9 19 Q26 23 51 19 L65 21 L5 24Z',161)
  pen('M0 0L2 92L47 100L91 89L89 0M0 14Q43 17 89 12',60,2.5)
  pen('M5 22L6 86L46 94L85 85L84 20',75,2,[4,3])
  pen('M4 5Q42 7 85 3',201,2)
  hatch(61,79,9,-9,4)
  c.restore()
 }

 // One whole leg unwraps at the inseam. Broad wash follows the pull
 // under the seat. Use short, doubled lines round the compressed knee.
 panel(0,0,256,()=>{
  wash('M0 0L80 0L108 48L56 30L79 53L104 142L87 165L115 221L66 247L94 274L68 307L40 293L0 343Z',97)
  wash('M12 37L43 55L23 159L48 83L61 172L91 211L38 178Z',145)
  wash('M118 24Q152 36 178 15L224 35L168 52L198 47L162 70L167 55L127 74Z',115)
  wash('M152 65L168 48L161 143L178 191L159 162L176 210L145 192L154 146Z',151)
  wash('M224 48Q206 132 249 185L207 168L230 175L196 116Z',95)
  wash('M119 91Q138 161 116 195L151 207L106 218L113 191Z',111)
  pen('M129 87Q131 119 124 146M194 59L187 75M30 30Q75 40 93 18',88,1.6)
  wash('M4 172L35 203L79 197L46 214L16 213L80 237L7 228Z',78)
  wash('M45 213L83 207L74 222L19 216Z',170)
  wash('M70 195Q86 213 146 214L112 223L140 222L106 229L80 220Z',85)
  wash('M83 231L116 236L152 230L117 244Z',154)
  wash('M179 182L232 210L153 214L189 205L204 205Z',92)
  wash('M108 257L147 247L179 227L169 255L200 259L156 267L174 256L140 265Z',105)
  wash('M105 260Q123 269 168 258L146 273L111 267Z',162)
  pen('M15 184Q53 214 87 195M53 185L69 192M72 198Q104 224 144 215M187 184Q198 203 223 209M101 254L122 251',63,1.75)
  hatch(24,227,13,-16,7);hatch(166,258,6,-13)
  wash('M4 280L38 276L63 316L48 314L43 411L72 416L14 438Z',104)
  wash('M83 257L136 293L111 289L132 337L102 314L112 371L93 391L81 370Z',98)
  wash('M124 297L161 271L159 314L145 371L154 381L134 397L132 365L141 326Z',152)
  wash('M196 279L252 261L231 317L214 383L228 406L194 388Z',94)
  pen('M85 274Q112 287 123 293M163 280L177 269M152 321L144 378M55 293L28 275',77,1.5)
  for(const j of [0,1]){
   c.save();c.translate(0,390+j*46)
   if(j){c.translate(256,0);c.scale(-1,1)}
   wash('M0 2L71 13L121 36L69 29L133 45L172 39L112 55L62 34L15 51Z',83)
   wash('M201 2Q222 15 256 17L210 26L134 24L177 18L201 20Z',94)
   wash('M57 9L123 25L144 23L118 32Z M167 44L231 32L191 47Z',173)
   pen('M34 12L110 37M157 32Q205 23 226 8',75,1.8)
   hatch(49,29,12,12,4)
   c.restore()
  }
  wash('M1 468L89 477L139 490L249 471V512H0Z',97)
  pen('M4 489Q145 503 253 486',51,3.1)
  pen('M7 482Q135 496 251 479',173,1.9,[5,3])
  pen('M66 0C47 137 73 178 64 232S81 398 57 495',69,2.3)
  pen('M72 0C53 137 79 178 70 232S87 398 63 495',151,1.8,[4,4])
  pocket(14,39,50,65)
 })

 panel(256,0,256,()=>{
  wash('M0 0L72 0L97 125L73 115L96 161L76 252L12 304Z',101)
  wash('M17 21L62 44L52 148L83 161L4 184Z',143)
  wash('M120 41L237 20L210 103L175 125L196 68L138 86Z',104)
  wash('M115 106L178 79L139 143L153 146L112 165Z',151)
  wash('M71 173L170 141L105 190L136 187L116 205Z',103)
  wash('M202 103L245 136L217 216L244 259L192 240Z',95)
  wash('M115 249L146 284L122 313L158 418L103 381Z',153)
  wash('M99 212L75 268L91 313L87 407L121 439L64 422L56 242Z',100)
  wash('M189 306L226 284L214 434L146 451L181 421L163 414Z',103)
  pen('M146 110L116 130M74 140L116 112M179 148L215 119M58 29Q62 182 51 332L63 476',67,2)
  pen('M64 25Q68 188 57 332L69 476',150,2,[4,4])
  pocket(29,156,62,117)
  pen('M97 245L123 223M164 389L186 399M85 388L102 421',71,2)
  hatch(43,310,12,-22)
  wash('M0 442L78 461L211 449L256 460V505H0Z',108)
  pen('M0 465 Q138 482 256 460',59,4)
  pen('M0 475 Q138 492 256 470',163,2,[4,4])
 })

 // Torso. Each side of the shirt has different tension at the
 // shoulder, back yoke, placket and waistband.
 panel(512,0,512,()=>{
  wash('M112 31L241 57Q221 94 159 126L196 115L115 184L96 230L86 115Z',106)
  wash('M256 66L425 10L426 149L382 172L336 150L367 152L331 116L359 125Z',107)
  wash('M143 142L192 100L164 150L198 124L170 173Z',151)
  wash('M305 106L365 168L323 149L295 138Z',153)
  wash('M0 70L46 128L84 156L89 185L31 142L51 178L0 164Z',101)
  wash('M492 49L434 128L468 119L413 169L443 171L497 134L471 161L512 158Z',100)
  wash('M2 89Q44 122 94 128L8 111Z M419 122Q463 105 512 96V111Z',158)
  pen('M0 102Q72 98 114 149M400 143Q446 109 506 102',75,2.6)
  pen('M0 108Q65 104 111 155M406 147Q452 114 506 108',174,1.8,[4,3])
  for(let side=0;side<2;side++){
   c.save();if(side){c.translate(512,18);c.scale(-1,1)}
   wash('M74 159L116 185L161 221L197 215L151 241L173 246L161 284L116 250L94 332L76 253Z',96)
   wash('M99 180L157 217L136 215L168 234L121 220Z',71)
   wash('M131 229L154 250L211 263L174 261L150 265Z',162)
   wash('M146 271Q176 303 219 302L168 306L189 310L168 315Z',108)
   pen('M76 174Q127 225 154 219M153 271L183 286M81 282L99 246',76,1.9)
   wash('M48 261L76 301L107 332L165 353L210 341L158 367L121 359L142 377L91 356L112 371L72 366Z',106)
   wash('M59 331L139 351L83 348Z M118 369L168 382L197 364L168 388Z',160)
   wash('M73 366L103 385Q167 421 207 412L145 428L96 401L110 443L36 410Z',100)
   pen('M79 318L110 345L152 354M82 376L122 391M119 403Q153 421 180 421',82,2.1)
   hatch(112,236,8,-17,6);hatch(86,392,9,13,6)
   c.restore()
  }
  wash('M0 428Q110 460 205 439L135 455L61 443L89 458L0 481Z M310 457L412 443L460 410L457 431L512 416V442Z',104)
  pen('M5 474Q175 489 264 478T509 475',67,2.7)
  pen('M5 481Q175 496 264 485T509 482',182,2,[4,4])
 })

 // Work boot upper, rolled edge, creased vamp and rubber sole.
 panel(0,512,256,()=>{
  wash('M0 9H256V61Q192 50 115 62L0 49Z',82)
  pen('M0 39Q138 64 255 39',175,5)
  pen('M0 53Q138 78 255 53',56,4)
  wash('M11 83Q45 137 44 219L22 302L4 307Z',94)
  wash('M60 69L104 85L96 206L115 276L91 270L79 247L67 266Z',159)
  wash('M140 81L185 90L172 202L191 253L146 209L157 222Z',113)
  wash('M174 93L198 69L208 238L194 189Z',171)
  wash('M32 296L63 281L133 311L197 266L243 301L173 288L141 327L104 316Z',91)
  wash('M42 316L89 332L155 323L121 340L64 335Z',163)
  pen('M18 80L14 280M45 292L123 317L189 287M40 56L45 219Q61 312 31 382',72,3)
  pen('M110 346Q169 323 193 314M66 356Q117 372 149 361',64,2.4)
  hatch(38,298,11,18,7,7)
  wash('M0 391L93 444L176 428L220 394L256 416V494H0Z',88)
  pen('M0 432L56 448L108 426L203 443L256 422',171,3)
  pen('M0 452H256M0 489H256',50,5)
  pen('M0 473H256',61,13,[8,6])
 })

 // Shoes, top view. Keep left and right crosses independent of the
 // camera. The same patch also holds a separate cuff strip.
 panel(256,512,256,()=>{
  wash('M34 60Q133 3 225 60L214 127L181 80L65 80L32 115Z',109)
  wash('M53 61Q109 1 183 48Q116 27 62 88Z',174)
  pen('M27 101Q109 24 221 101',52,4)
  pen('M30 110Q123 36 218 111',184,3,[7,5])
  wash('M55 143L104 92L205 118L217 319H35Z',94)
  wash('M16 153L48 121L52 294L12 270Z M216 106L248 127L228 269L210 302Z',158)
  for(let j=0;j<4;j++){
   const d='M61 '+(109+j*46)+'l126 43 M192 '+(111+j*46)+'l-126 45'
   pen(d,42,18)
   pen(d,184,10)
   pen(d,232,3)
  }
  pen('M45 115L32 296M204 115L229 300',64,3,[7,5])
  wash('M4 359Q98 372 162 348L252 363V508H4Z',113)
  wash('M12 357L95 399L210 373L161 411L120 412L144 421L61 396Z',80)
  wash('M44 407L101 421L70 420L143 445L71 434Z',162)
  pen('M4 448Q138 459 250 445',49,4)
  pen('M4 457Q138 468 250 454',163,2.5,[6,5])
  hatch(130,418,17,-18,8,7)
 })

 // A pressed skirt has long parallel folds, not a knee.
 panel(512,512,256,()=>{
  for(let j=0;j<12;j++){
   c.save()
   c.translate(8+j*21,j%3*8)
   c.transform(1,.04,.012*Math.sin(j*3.1),1,0,0)
   wash('M1 19L14 89L8 129L14 121L17 485L7 468L9 182Z',j%2?83:97)
   wash('M14 97L20 264L17 437L13 164Z',155)
   pen('M3 93Q11 219 8 440',77,1.2)
   c.restore()
  }
  pen('M3 480L252 480',61,2.8)
  pen('M3 471L252 471',180,1.7,[4,4])
 })

 // Bib and patch pocket, a little worn along the top edge.
 panel(768,512,256,()=>{
  wash('M5 38Q102 67 250 44L223 58L17 64Z',90)
  pen('M5 44Q139 63 250 49M5 186Q115 169 249 186',74,2)
  pen('M5 49Q139 68 250 54',161,1.4,[4,3])
  wash('M3 31L107 109L55 91L91 130L17 95Z M210 90L245 40L242 152L209 110L127 144Z',101)
  wash('M46 77L116 115L67 101Z M207 110L124 148L150 149Z',151)
  pen('M105 163Q188 165 235 152M11 96Q59 115 81 111',86,2)
  wash('M24 208L76 265L65 401L88 471L36 434Z M151 222L224 211L200 319L209 430L185 368Z',107)
  wash('M106 201L122 282L109 378L119 410L85 341Z',153)
  pocket(78,220,107,94)
  pen('M136 221L136 311M19 476L242 476',64,2)
  pen('M140 221L140 311M18 483L242 483',174,1.7,[4,3])
 })
 const map=new CanvasTexture(swatch)
 // Only the grey value is sampled. Upload directly as R8, including its
 // mip chain. This also avoids a synchronous canvas readback at load time.
 map.format=RedFormat
 map.flipY=false
 return map
}

export const clothPaint=`
uniform highp sampler2D uFabric;
uniform vec4 uCut;
float turnAt(vec2 p){
 return .5+atan(p.x,abs(p.y)<.00001?.00001:p.y)*.15915494;
}
// Use the unbent surface. A fold cannot swim when someone turns,
// lifts an arm or moves a leg. Leave straps, fingers, phone and
// carried goods on their original materials.
vec3 overprint(vec3 a,vec3 p,float px){
 float detail=1.-smoothstep(.007,.028,px);
 if(uCut.z==0.||detail<=0.)return a;
 float d=abs(p.x),hem=uCut.y,shoe=abs(uCut.z)-1.;
 bool front=p.x*uCut.z>0.;
 float strength=.83;
 vec2 uv;
 vec2 panel=vec2(0.);
 float width=1.;
 if(vM==3){
  float outer=smoothstep(.145,.225,d);
  if(d>.182&&uCut.x>0.&&p.y<uCut.x+.105){
   float around=turnAt(vec2(p.z,.9*(d-.227)));
   uv=vec2(around,.655+clamp((.096+uCut.x-p.y)*3.,0.,.29));
   panel=vec2(1.,1.);
   strength=.90*smoothstep(.182,.225,d)*smoothstep(-.099,-.042,uCut.x-p.y);
  }else{
   uv=vec2(turnAt(p.xz),1.-(p.y-abs(uCut.w))/(1.433-abs(uCut.w))-.062);
   panel.x=2.;width=2.;
   strength=(.74-.17*outer)*smoothstep(.0,.06,p.y-abs(uCut.w))*(1.-smoothstep(1.29,1.39,p.y));
  }
 }else if(vM==4){
  float aHem=clamp((p.y-hem)/(.92-hem),0.,1.);
  if(hem>.4){
   panel=vec2(2.,1.);
   uv=vec2(turnAt(p.xz),1.-aHem);
  }else{
   float level=smoothstep(.112,.73,p.y);
   float x=d-mix(front?.129:.095,.093,level);
   float z=p.z-mix(front?.05:-.012,.019,level);
   uv=vec2(turnAt(vec2(-x,z)),1.-aHem);
   if(hem>.27)panel.x=1.;
   if(hem<.27&&hem>.09&&p.y>.35)uv.y=1.-(p.y-.065)/.855;
  }
  strength*=smoothstep(.003,.05,d)*(1.-smoothstep(abs(uCut.w)-.05,abs(uCut.w)+.01,p.y));
 }else if(vM==5){
  float x=d-(front?.129:.096);
  float z=p.z-(front?.048:.002);
  panel.y=1.;
  if(shoe==2.){
   uv=vec2(turnAt(vec2(x,z)),1.-p.y/.344);
  }else{
   panel.x=1.;
   uv=vec2(.5+7.95*x,.91-5.26*z);
   float tip=smoothstep(.042,.073,p.y);
   strength=(shoe==1.?.33:.87)*tip*smoothstep(.055,.082,z);
   uv.y=min(.597,uv.y);
  }
 }else if(vM==7&&shoe==2.&&p.z>.105&&p.y<1.245){
  panel=vec2(3.,1.);
  uv=vec2(.5+p.x*2.43,(1.247-p.y)/.741);
  strength*=smoothstep(.105,.151,p.z);
 }else return a;
 float v=texture(uFabric,(panel+clamp(uv,.018,.982)*vec2(width,1.))*vec2(.25,.5)).r;
 float wet=(v-.50196)*detail*strength;
 return a*max(.22,1.+min(0.,wet)*2.78)+max(0.,wet)*(a*1.15+vec3(.12,.113,.105));
}`
