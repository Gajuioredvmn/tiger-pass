// HDR pipeline: MSAA scene -> bloom chain -> motion blur / depth of field / grade in one final pass
import {LENS} from './eyelens.js'
import * as T from '../lib/three.module.min.js';
import {HEAD} from './glsl.js';import {WIPE} from './fx.js';
const QV=HEAD+`in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const Q=(fs,u)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:QV,fragmentShader:HEAD+`in vec2 vU;out highp vec4 o;`+fs,uniforms:u,depthTest:false,depthWrite:false});
export class Post{
 constructor(r,samples,shade){this.r=r;this.samples=samples;/* the soft shade between things (occlude) */this.shade=!!shade;this.scene=new T.Scene();this.cam=new T.Camera();const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));this.q=new T.Mesh(g);this.q.frustumCulled=false;this.scene.add(this.q);this.mip=[];
  // What stands close to something else keeps the open sky away from it: the foot of a wall, under an awning, between the leaves, beneath a car.
  // Worked out at half size from the distances in the alpha channel. ry*: the ray through a point of the picture, one metre deep.
  this.aoU={tS:{value:null},px:{value:new T.Vector2()},ry0:{value:new T.Vector3()},ryx:{value:new T.Vector3()},ryy:{value:new T.Vector3()},reach:{value:new T.Vector4(.10,.10,1.9,150)}};
  this.ao=Q(`uniform sampler2D tS;uniform vec2 px;uniform vec3 ry0,ryx,ryy;uniform vec4 reach;
   vec3 at(vec2 u){float a=abs(textureLod(tS,u,0.).a);return(ry0+ryx*u.x+ryy*u.y)/max(a,1.5e-4);}
   void main(){float a0=abs(textureLod(tS,vU,0.).a),z=1./max(a0,1.5e-4);if(z>reach.w){o=vec4(1.,a0,0.,1.);return;}
    vec3 P=at(vU),l=P-at(vU-vec2(px.x,0.)),r=at(vU+vec2(px.x,0.))-P,d=P-at(vU-vec2(0.,px.y)),t=at(vU+vec2(0.,px.y))-P;
    vec3 X=dot(l,l)<dot(r,r)?l:r,Y=dot(d,d)<dot(t,t)?d:t,N=normalize(cross(X,Y));if(dot(N,P)>0.)N=-N;
    float R=clamp(z*reach.x,reach.y,reach.z),turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 e=vec2(R/(z*length(ryx)),R/(z*length(ryy)));float sum=0.;
    for(int i=0;i<10;i++){float q=(float(i)+turn)/10.,g=(float(i)+turn)*2.39996;vec3 v=at(vU+vec2(cos(g),sin(g))*e*q)-P;float dd=dot(v,v)+1e-5,f=max(0.,1.-dd/(R*R*1.6));sum+=max(0.,dot(N,v)*inversesqrt(dd)-.10)*f;}
    o=vec4(max(0.,1.-sum*.235)*1.,a0,0.,1.);}`,this.aoU);
  this.aoB=Q(`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=textureLod(t,vU,0.).rg;float s=0.,w=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 q=textureLod(t,vU+(vec2(float(x),float(y))-1.5)*px,0.).rg;float k=1./(1e-3+min(1.,abs(q.g/max(c.g,1.5e-4)-1.)*7.));s+=q.r*k;w+=k;}o=vec4(s/w,c.g,0.,1.);}`,{t:{value:null},px:{value:new T.Vector2()}});
  this.down=Q(`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 S(vec2 u){vec3 c=min(max(texture(t,u).rgb,0.),vec3(40.));return c;}void main(){vec3 a=S(vU+px*vec2(-1,-1)),b=S(vU+px*vec2(1,-1)),c=S(vU+px*vec2(-1,1)),d=S(vU+px*vec2(1,1)),e=S(vU);
   if(th>0.){vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));vec3 s=(a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1.));float l=max(s.r,max(s.g,s.b));s*=smoothstep(th*.35,th*1.6,l);o=vec4(s,1.);}else o=vec4((a+b+c+d)*.2+e*.2,1.);}`,{t:{value:null},px:{value:new T.Vector2()},th:{value:0}});
  this.up=Q(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=texture(t,vU+px*vec2(-1,0)).rgb*2.+texture(t,vU+px*vec2(1,0)).rgb*2.+texture(t,vU+px*vec2(0,1)).rgb*2.+texture(t,vU+px*vec2(0,-1)).rgb*2.+texture(t,vU+px*vec2(-1,-1)).rgb+texture(t,vU+px*vec2(1,-1)).rgb+texture(t,vU+px*vec2(-1,1)).rgb+texture(t,vU+px*vec2(1,1)).rgb;o=vec4(texture(b,vU).rgb+s/12.*k,1.);}`,{t:{value:null},b:{value:null},px:{value:new T.Vector2()},k:{value:1}});
  this.U={roofMap:{value:null},roofAt:{value:new T.Vector4(0,0,0,0)},lens:{value:new T.Vector4(1,0,0,0)},bow:{value:0},tA:{value:null},aoK:{value:0},peripheral:{value:0},roadSpan:{value:1},fall:{value:new T.Vector4(0,-1,0,8.6)},fell:{value:new T.Vector3()},rainAhead:{value:0},brine:{value:new T.Vector2()},surge:{value:new T.Vector4()},roadWet:{value:0},exposure:{value:0},sprayHit:{value:new T.Vector3()},runoffCars:{value:new T.Vector4()},sideFlow:{value:0},beadMap:{value:null},caps:{value:null},motor:{value:new T.Vector4()},waterMap:{value:null},lightning:{value:0},plume:{value:0},wiper:{value:new T.Vector3()},shell0:{value:new T.Matrix4()},shell1:{value:new T.Matrix4()},windowDrop:{value:0},runoff:{value:0},weather:{value:new T.Vector4()},cabInv:{value:new T.Matrix4()},inside:{value:0},printPass:{value:0},tN:{value:null},ttl:{value:new T.Vector4(0,0,0,0)},tS:{value:null},tB:{value:null},tP:{value:null},px:{value:new T.Vector2()},ink:{value:0},shp:{value:.66},expo:{value:1},bl:{value:.06},iPV:{value:new T.Matrix4()},pPV:{value:new T.Matrix4()},cam:{value:new T.Vector3()},camF:{value:new T.Vector3()},mb:{value:0},dof:{value:new T.Vector4(0,10,.0,0)},tm:{value:0},sat:{value:1},con:{value:1},lift:{value:new T.Vector3()},tint:{value:new T.Vector3(1,1,1)},vig:{value:.18},ca:{value:0},grain:{value:.03},fade:{value:1},lb:{value:0},asp:{value:1.8},zone:{value:0},sunS:{value:new T.Vector4()},sunC:{value:new T.Vector3()},pnl:{value:new T.Vector4(0,0,0,0)},pnlS:{value:0},flash:{value:0}};
  this.fin=Q(`uniform sampler2D tA;uniform float aoK;uniform sampler2D tS,tB,tP;uniform vec2 px;uniform float roadSpan,peripheral,ink,shp,expo,bl,mb,tm,sat,con,vig,ca,grain,fade,lb,asp,zone,pnlS,flash;uniform mat4 iPV,pPV;uniform vec3 cam,camF,lift,tint,sunC;uniform mat4 cabInv,shell0,shell1;uniform vec4 motor;uniform sampler2D waterMap,caps,beadMap;uniform float sideFlow;uniform vec4 runoffCars;uniform float roadWet,exposure;uniform vec3 sprayHit;uniform vec4 surge;uniform vec2 brine;uniform sampler2D roofMap;uniform vec4 roofAt;uniform float rainAhead;uniform float lightning;uniform vec3 wiper;uniform float plume,windowDrop;uniform float runoff,inside,printPass;uniform vec4 weather;uniform vec4 dof,sunS,pnl,ttl;uniform sampler2D tN;uniform vec4 fall;uniform vec3 fell;/* what falls, as the lens meets it: direction, speed; how far it has come, how thick, snow */
   float h2(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
   // Every drop runs down a straight line past the lens. Three sheets of them lie on cylinders round that direction: they hang upright
   // while you stand, and come out of the vanishing point when you drive. Lengths in metres; pa: the angle of one pixel.
   // The camera may be under a roof while looking out at the rain.
   // Reject covered samples, including a dry sleeve, in street space.
   float openSky(vec3 p){
    if(roofAt.z<=0.)return 1.;
    vec2 uv=(p.xz-roofAt.xy)*roofAt.z;
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    if(edge>=.5)return 1.;
    float height=textureLod(roofMap,uv,0.).r*25.5;
    float under=smoothstep(.01,.30,height)*smoothstep(-.02,.11,roofAt.w+height-p.y);
    return 1.-under*(1.-smoothstep(.455,.5,edge));
   }
   float drops(vec3 r,float z,float pa){
    vec3 A=fall.xyz,e1=normalize(cross(A,abs(A.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.))),e2=cross(A,e1);
    float ca=dot(r,A),sa=sqrt(max(1.-ca*ca,1e-5)),ph=atan(dot(r,e2),dot(r,e1))/6.2831853+.5,sum=0.;
    for(int i=0;i<3;i++){
     float f=float(i),R=1.15+f*(1.1+.75*f),N=170.+f*210.,D=R/sa;
     if(D>z||D<inside*1.7)continue;
     float x=ph*N,c=floor(x),j=h2(vec2(c,f*7.+1.)),len=.9+.55*f,y=(R*ca/sa-fell.x)/len+j*37.,cy=floor(y);
     if(h2(vec2(c+f*51.,cy))>fell.y)continue;
     float q=h2(vec2(cy,c+f*13.)),st=clamp(fall.w*mix(.0125,.0075,fell.z),mix(.05,.004,fell.z),.62*len);
     float rad=mix(max(.0009,D*pa*(.55+.35*q)),.0035+.0085*q*q,fell.z);
     float side=(fract(x)-.5-(j-.5)*.56+fell.z*.12*sin(weather.y*1.7+j*40.))*6.2831853*R/N;
     float along=max(abs((fract(y)-.5)*len)-st*.5,0.);
     float d=length(vec2(side,along*mix(.02,1.,fell.z)))/rad;
     // the longer the streak, the thinner its light is spread
     float thin=mix(pow(.11/max(st,.11),.42),pow(2.*rad/(st+2.*rad),.36),fell.z);
     if(d>1.35||abs(fract(y)-.5)*len>st*.5+rad)continue;
     sum+=openSky(cam+r*D)*thin*(1.-smoothstep(mix(.35,.0,fell.z),mix(1.25,1.35,fell.z),d))*mix(1.-.80*abs((fract(y)-.5)*len)/(st*.5+.001),1.,fell.z)*(1.-.26*f)*(1.-smoothstep(3.,mix(11.,17.,fell.z),D))*step(abs(fract(y)-.5)*len,st*.5+rad);
    }
    return clamp(sum,0.,1.);
   }
   float hs(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
   // Separate clocks per patch of glass. The birth time compared to the
   // last blade crossing prevents old beads fading back into a clean pane.
   vec3 saltDrop(vec3 c,vec2 u,vec2 grid,float time,float sinceBlade,float flood){
    vec2 cell=floor(grid);
    vec3 key=fract(cell.xyx*vec3(.1031,.1030,.0973));
    key+=dot(key,key.yzx+33.33);
    vec3 seed=fract((key.xxy+key.yzz)*key.zyx);
    // Fine drops arrive ahead of the lip. A second, sparser shower
    // settles after it. Never put a cleared droplet back on the pane.
    float a=time-.18*seed.x*seed.x-.36*step(.8,seed.z);
    if(a<=0.||a>min(sinceBlade,1.55))return c;
    float size=.066+.149*seed.y*seed.y;
    vec2 p=(fract(grid)-.5+.49*(seed.xz-.5))/size;
    p.y*=.91-.23*exp(-14.*a);
    float r=dot(p,p);
    if(r>1.2)return c;
    float shape=(1.-smoothstep(.55,1.2,r))*(1.-smoothstep(.53,1.55,a));
    vec3 lens=texture(tS,clamp(u+p*vec2(.009,.018),.001,.999)).rgb;
    float spot=1.-smoothstep(.05,.56,length(p-vec2(-.23,.35)));
    vec3 bead=lens*(.50+.32*p.y)+vec3(.65,.81,.92)*(.25*r+1.1*spot+.13);
    return mix(c,bead,shape*brine.y*(.94-.57*flood));
   }
   vec3 impact(vec3 c,vec2 u,vec2 grid,float sinceBlade,float fine){
    vec2 cell=floor(grid);
    vec3 key=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
    key+=dot(key,key.yzx+33.33);
    vec3 rnd=fract((key.xxy+key.yzz)*key.zyx);
    float cycle=mix(.39,1.06,rnd.y);
    float clock=weather.y/cycle+rnd.x;
    float age=fract(clock)*cycle;
    // The repeating noise clock also runs under cover. Reject any
    // drop whose birth preceded the exit, including on side glass.
    if(age>min(sinceBlade,exposure))return c;
    vec3 seed=fract(rnd*vec3(47.1,19.4,71.3)+floor(clock)*vec3(.618,.414,.754));
    vec2 p=fract(grid)-.5+(seed.xy-.5)*.48;
    float size=mix(.085,.204,seed.z*seed.z);
    float wet=weather.x*(1.-smoothstep(.71,1.,fract(clock)));
    // A short flattening impulse, recoil, then surface tension pins the bead.
    float burst=(1.-fine)*(1.-smoothstep(.035,.155,age));
    float radius=size*(1.+.43*burst-.12*exp(-abs(age-.17)*28.));
    float speed=clamp(weather.z/36.,0.,1.);
    p.y*=1.-burst*.23*speed;
    p.x+=p.y*(rnd.z-.5)*.26;
    float dist=length(p);
    if(dist>radius+.028&&burst<.01)return c;
    if(burst>.01){
     // Fragmented rim ejects tiny satellites in the first few frames.
     float a=atan(p.y,p.x+.00001)+rnd.x*6.28;
     float r=size+age*(1.25+.33*sin(5.*a));
     float spray=(1.-smoothstep(.009,.043,abs(dist-r)))*smoothstep(.3,.96,cos(7.*a));
     c+=vec3(.42,.52,.61)*spray*burst*wet;
    }
    vec2 n=p/radius;
    float d=length(n);
    float mask=1.-smoothstep(.72,1.14,d);
    if(mask>0.){
     vec2 bend=n*vec2(.010,.022)*mix(1.,.43,fine);
     vec3 through=texture(tS,clamp(u+bend*(.55+.58*d),.001,.999)).rgb;
     float rim=smoothstep(.42,.93,d);
     vec2 spec=n-vec2(-.31,.47);
     float shine=exp(-13.*dot(spec,spec));
     float caustic=rim*max(0.,-n.y);
     vec3 bead=through*(.88-.65*rim)+vec3(.76,.88,1.)*(.008+1.52*shine+.72*caustic);
     if(weather.w>.25&&fine<.5){
      vec3 light=texture(tB,u-bend*1.6).rgb;
      bead+=min(light,vec3(2.))*weather.w*(.24+.91*rim);
     }
     c=mix(c,bead,mask*wet*mix(.98,.82,fine));
    }
    return c;
   }
   // Wet glass is evaluated where the camera ray crosses the actual
   // sloping windshield. Both blade and clearing use the same polar angle.
   vec3 pane(vec3 c,vec2 u,vec3 rd,float z){
    // Glass, wipers and mirrors remain on the seat projection.
    vec3 glassRay=camF+(rd-camF)/roadSpan;
    vec3 d=mat3(cabInv)*glassRay,p=(cabInv*vec4(cam,1.)).xyz;
    vec3 normal=vec3(0.,.54,-.39);
    float k=dot(normal,vec3(0.,-.225,-1.0954)-p)/max(.001,dot(normal,d));
    vec3 q=p+k*d;
    // Outer laminated surface, crowned at the centre. Match the blade rail.
    float crown=.004+.006*max(0.,1.-pow(abs(q.x-.27)/.84,2.));
    k+=crown*.666/max(.1,dot(normal,d));
    q=p+k*d;
    float h=(q.y+.225)/.46;
    if(k<0.||k>z+.025||abs(q.x-.27)>.8376-.1445*h||h<0.||h>1.){
     if(abs(d.x)<.01)return c;
     float side=((d.x<0.?-.545:1.085)-p.x)/d.x;
     vec3 door=p+d*side;
     float drop=d.x<0.?windowDrop*.415:0.;
     if(side<=0.||side>z+.025||door.y<-.18||door.y>.26-drop||
        door.y+drop>(door.z+1.045)*.988-.18||door.z>.36)return c;
     vec2 glass=vec2(door.z,door.y+drop);
     if(d.x>0.&&brine.y>0.){
      // Wind drives sea water aft along the passenger pane. The top
      // stays pinned a moment longer than the heavy lower fingers.
      float age=brine.x;
      vec2 at=glass-vec2(.33*age,.0);
      float travel=age-.14*(glass.x+.96)+.034*sin(at.y*38.+at.x*20.);
      vec2 shear=vec2(at.x-.61*at.y,at.y+.11*age);
      vec3 br=texture(caps,shear*vec2(1.03,1.63)+.64).rgb;
      vec2 slope=br.xy*2.-1.;
      float rivulet=sin(71.*shear.x+3.6*sin(16.*shear.x+7.*at.y)+.75*sin(95.*at.y));
      float body=1.-smoothstep(.13,.78,travel);
      float foam=(1.-smoothstep(.02,.16,travel))*(.4+.32*br.b);
      float strings=smoothstep(.62,.99,rivulet)*.47+smoothstep(.08,.39,br.b);
      float film=brine.y*smoothstep(-.055,.032,travel)*(1.-smoothstep(.62,3.17,age));
      vec2 lens=vec2(.016*rivulet,.027*sin(84.*at.y+at.x*13.))*body+slope*.023;
      vec3 bent=texture(tS,clamp(u+lens,.001,.999)).rgb;
      vec3 lit=vec3(.61,.79,.85)*(foam+body*.126+.53*max(0.,-slope.y))*(1.-.60*weather.w);
      c=mix(c,bent*(.87-.45*length(slope))+lit,film*min(.97,body+strings));
     }
     // The exterior mirror is viewed through the near side glass.
     c=impact(c,u,glass*66.,3.,1.);
     // The integrated side-flow already follows speed. Larger drops
     // stretch downwind, with their paths deflected by lateral load.
     glass.y+=.024*sin(glass.x*8.+motor.z*12.)+.38*motor.z;
     glass.x-=sideFlow;
     glass.y+=weather.y*.019;
     glass.y+=.016*sin(glass.x*9.);
     return impact(c,u,glass*vec2(mix(32.,13.,smoothstep(4.,38.,weather.z)),38.),3.,0.);
    }
    // Signed foreground depth keeps the rear-view mirror and wiper
    // assembly out of the film even when the lens grazes the pane.
    if(texture(tS,u).a<0.&&z<max(1.09,k+.12))return c;
    // the black enamel round the edge shows no water
    if((.8376-.1445*h-abs(q.x-.27))*.957<.046||(1.-h)*.786<.036)return c;
    if(motor.w<=0.)return c;
    // Focus through the glass. Keep both apexes readable even when the
    // entire pane is saturated by spray just before a sweep.
    vec3 road=c;
    vec2 field=(u-vec2(.5,.555))/vec2(.46,.39);
    float periphery=smoothstep(.29,.87,length(field));
    vec2 uv=vec2(q.x,h*.786);
    float phase=fract(motor.x);
    float angle=wiper.x+wiper.z;
    vec3 water=texelFetch(waterMap,ivec2(255,0),0).rgb;
    float tracks=0.,bank=0.,sinceBlade=3.,wiped=0.,shadow=0.,fling=0.,trace=0.;
    for(int i=0;i<2;i++){
     vec2 r=uv-vec2(${WIPE.x}+${WIPE.gap}*float(i),${WIPE.y});
     float a=atan(r.y,r.x),len=length(r);
     float reach=step(${WIPE.heel},len)*step(len,${WIPE.tip});
     if(reach>.5&&a>=.055&&a<=${WIPE.up}){
      float arc=(a-.055)/(${WIPE.up}-.055);
      vec3 local=texture(waterMap,vec2((arc*254.+.5)/256.,.5)).rgb;
      if(local.g<=water.g){
       // Minute nicks in the rubber leave narrow, concentric traces.
       tracks=smoothstep(.72,.98,sin(len*461.+2.*sin(len*147.))*sin(len*95.));
       water=local;
      }
     }
     float across=(a-angle)*len;
     float ahead=across*wiper.y;
     float ridge=.016+.003*sin(len*121.+weather.y*8.)+.002*sin(len*269.-weather.y*13.);
     bank=max(bank,reach*abs(wiper.y)*(1.-smoothstep(.002,.009,abs(ahead-ridge))));
     shadow=max(shadow,reach*(1.-smoothstep(.005,.024,abs(across-.006))));
     // Water thrown beyond the tip at sweep reversal.
     float turn=mod(phase,.5);
     float sprayAngle=phase<.5?.055:${WIPE.up};
     vec2 jet=vec2(len-${WIPE.tip}+.017-turn*.39,(a-sprayAngle)*len+sign(.5-phase)*turn*.22);
     vec2 speck=jet*139.;
     fling+=step(.73,hs(floor(speck)))*(1.-smoothstep(.12,.41,length(fract(speck)-.5)))*
       (1.-smoothstep(.01,.071,length(jet)))*(1.-smoothstep(.015,.19,turn));
    }
    // Refraction grows as broken films of water re-form behind each blade.
    sinceBlade=water.g*2.;
    wiped=1.-smoothstep(.14,.9,water.r);
    trace=tracks*exp(-sinceBlade*5.)*motor.w;

    vec2 drift=uv-vec2(motor.z* .68,-runoff*.048);
    // Blender microstructure beneath the mobile, coalescing caps.
    vec3 cap=texture(caps,uv*1.23).rgb;
    vec3 mobile=texture(caps,drift*vec2(1.66,1.39)+.37).rgb;
    if(mobile.b>cap.b)cap=mobile;
    vec2 coord=(uv+vec2(.53,0.))/vec2(1.6,.8);
    float height=texture(beadMap,coord).r;
    vec2 slope=cap.rg*2.-1.;
    if(height>.015){
     vec2 dx=vec2(1./512.,0.),dy=vec2(0.,1./256.);
     slope=vec2(texture(beadMap,coord-dx).r-texture(beadMap,coord+dx).r,
                texture(beadMap,coord-dy).r-texture(beadMap,coord+dy).r);
     slope*=inversesqrt(.18+dot(slope,slope));
    }
    float beadWet=motor.w*smoothstep(.10,.55,sinceBlade)*smoothstep(.03,.64,water.r);
    // Show actual impacts first. Let the larger caps fill in from
    // their centres at different times, instead of revealing a full map.
    float threshold=.02+.90*(1.-smoothstep(.18,1.26,exposure));
    float cover=max(smoothstep(.02,.36,height),smoothstep(threshold,threshold+.16,cap.b))*beadWet;
    vec2 waves=drift*vec2(66.,30.);
    vec2 bend=sin(waves+1.9*sin(waves.yx*.72)+sin(waves*2.73));
    float film=smoothstep(.17,.90,water.r)*smoothstep(.28,.69,sinceBlade);
    // A broad wave travels up the pane from the road. Its stored coverage
    // is zero on the freshly swept side of each blade, even mid-burst.
    float front=smoothstep(.15,.35,sinceBlade-.085*h+.027*bend.x);
    float wash=water.b*front*(1.-.44*smoothstep(.64,1.,h));
    float sheet=mix(.22,.77,periphery)*film*(.30+.60*smoothstep(-.67,.83,bend.x+bend.y)+.10*cap.b);
    // A separate impact front expands from the struck tyre. Compare the
    // blade crossing with local arrival, including a mid-sweep splash.
    float age=surge.z;
    float span=abs(uv.x-.27-.48*surge.x);
    float arrival=.012+.185*h+.121*span+.026*bend.x+.018*bend.y;
    // Fresh water rises in two fans from below. A breaker travels
    // obliquely across the pane from the seaward pillar instead.
    if(surge.w<-.5){
     span=abs(abs(uv.x-.27)-.38);
     arrival=.012+.27*h+.37*span+.042*bend.x+.025*bend.y;
    }else if(surge.w>.5){
     span=abs(uv.x-.82);
     arrival=.018+.26*span+.135*abs(h-.57)+.046*bend.x+.021*bend.y;
    }
    // Full, advancing sheet, broken by smaller curls. Disturb the edge
    // in pane space before comparing its arrival to the previous sweep.
    float surf=step(.5,surge.w);
    if(surf>.5){
     float r=uv.y*32.+sin(uv.x*13.);
     arrival=.008+.207*span+.16*abs(h-.49)+.022*sin(r+1.35*bend.y)
       +.014*bend.x+.01*sin(uv.x*126.-r);
    }
    float elapsed=age-arrival;
    float flood=surge.y*smoothstep(0.,.046,elapsed)*(1.-smoothstep(.15,.69,elapsed))
        *smoothstep(0.,.025,sinceBlade-elapsed)*(1.-smoothstep(.48,surge.w>.5?1.65:1.04,span));
    if(surf>.5){
     float impact=smoothstep(-.024,.026,elapsed)*(1.-smoothstep(.14,.79,elapsed));
     // The main sheet is followed by a shorter splash from the scuttle.
     float rim=elapsed-.113-.13*h;
     float bounce=smoothstep(-.028,.021,rim)*(1.-smoothstep(.018,.21,rim))*(1.-smoothstep(.09,.59,h));
     float pass=smoothstep(.001,.022,sinceBlade-max(.0,elapsed));
     flood=surge.y*min(1.,impact*pass+.81*bounce*smoothstep(.001,.03,sinceBlade-max(.0,rim)));
    }
    wash=max(wash,flood);
    float stream=sin(uv.x*172.+sin(h*19.+motor.z*6.)+sin(h*43.+weather.y*2.)*.51);
    float run=smoothstep(.62,.99,stream)*periphery*water.r*(1.-smoothstep(.06,.22,min(h,.84-abs(uv.x-.27))));
    sheet=max(sheet,run*.62);
    if(brine.y>0.){
     // Small streams retreat to the unswept margins. The cleared strip
     // follows the actual rubber, not a fixed screen-space vignette.
     float at=brine.x;
     float trail=smoothstep(.27,.49,at)*(1.-smoothstep(.68,2.68,at))*water.r;
     vec2 runoffUV=vec2(uv.x+.01*sin(uv.y*18.+at*3.5)+motor.z,uv.y+at*.12);
     vec3 beads=texture(caps,runoffUV*vec2(2.42,.91)).rgb;
     float lane=sin(runoffUV.x*123.+1.77*sin(34.*runoffUV.x+uv.y*6.));
     float vein=smoothstep(.69,.989,lane);
     sheet=max(sheet,trail*vein*(.46+.44*beads.b));
     if(beads.b>cap.b&&trail>.03){
      slope=mix(slope,beads.rg*2.-1.,min(trail,1.));
      cover=max(cover,trail*smoothstep(.07,.48,beads.b));
     }
    }
    sheet=max(sheet,wash*(.87+.13*bend.y));
    // Thin rivulets join a continuous refractive film. Spread the light
    // across neighbouring pixels only on the uncleared part of the glass.
    if(sheet>.015){
     vec2 lensUV=clamp(u+vec2(.012,.022)*bend*sheet*(1.+1.8*flood),.001,.999);
     vec2 dx=vec2(.006,.002)*sheet,dy=vec2(-.002,.011)*sheet;
     vec3 through=(texture(tS,lensUV).rgb+texture(tS,lensUV+dx).rgb+
       texture(tS,lensUV-dx).rgb+texture(tS,lensUV+dy).rgb+texture(tS,lensUV-dy).rgb)*.2;
     vec3 glow=texture(tB,lensUV+.017*bend).rgb;
     vec3 scattered=through*.86+vec3(.017,.024,.031)+min(glow,vec3(1.3))*weather.w*.85;
     c=mix(c,scattered,min(.97,sheet*1.08));
    }
    if(wash>.01){
     // Scatter headlight glare through moving fine spray, retaining the
     // road silhouette below the translucent water.
     vec3 mist=texture(caps,drift*vec2(2.52,3.17)+.24*bend*.009).rgb;
     float flecks=smoothstep(.025,.27,mist.b);
     float scatter=.26+.085*bend.x+.06*bend.y+.24*flecks;
     vec3 sheen=vec3(.63,.78,.91)*scatter+min(texture(tB,u).rgb,vec3(1.))*.41;
     c=mix(c,c*.51+sheen,wash);
    }
    float wall=plume*max(roadWet,weather.x)*(1.-smoothstep(.27,.82,h));
    c=mix(c,vec3(.26,.30,.34),wall*(.11+.47*sheet));
    float edge=min(min(h,1.-h),(.8376-.1445*h-abs(q.x-.27))*1.6);
    float fog=(1.-smoothstep(0.,.16,edge))*weather.x;
    c=mix(c,vec3(.22,.26,.29)+texture(tB,u).rgb*.17,fog*.23);
    // Inverted sky caustic and dark leading lip on individual water caps.
    if(cover>.01){
     vec2 delta=slope*vec2(.015,.031);
     vec3 lens=texture(tS,clamp(u+delta,.001,.999)).rgb;
     float lip=smoothstep(.32,.87,length(slope));
     float sky=smoothstep(.34,.82,-slope.y-.24*slope.x);
     vec2 spec=slope-vec2(-.28,.45);
     float glint=exp(-24.*dot(spec,spec));
     vec3 lights=min(vec3(2.),texture(tB,u-delta).rgb);
     if(weather.w>.2){
      vec3 halo=texture(tB,u+delta*(1.34+.43*bend.x)).rgb;
      lights+=min(vec3(1.4),halo)*weather.w*(.28+.56*lip);
     }
     vec3 reflection=vec3(.82,.91,1.)*(sky*.73+glint*1.86)*(1.-weather.w*.39);
     c=mix(c,lens*(.86-.66*lip)+reflection+lights*(.22+.63*lip),cover);
    }

    vec3 dry=c;
    c=impact(c,u,uv*83.+7.9,sinceBlade,1.);
    c=impact(c,u,uv*31.+3.6,sinceBlade,0.);
    if(plume>.05)c=mix(c,impact(c,u,uv*111.+17.,sinceBlade,1.),plume);
    c=mix(dry,c,smoothstep(.04,.23,sinceBlade)*(1.-height));
    // A fan of fine impacts expands up the pane. Never put a burst
    // back on glass already crossed by a blade since the impact.
    if(sprayHit.y>0.&&sprayHit.z<min(.23,sinceBlade)){
     vec2 at=uv-vec2(.27+sprayHit.x*.54,.20+sprayHit.z*.70);
     float fan=1.-smoothstep(.09,.44+sprayHit.z,length(at*vec2(.77,1.22)));
     float pulse=fan*sprayHit.y*(1.-smoothstep(.024,.23,sprayHit.z));
     vec3 spray=impact(c,u,uv*61.+sprayHit.x*17.,sinceBlade,0.);
     c=mix(c,spray+vec3(.12,.16,.19),pulse*.89);
    }
    c+=vec3(.006,.008,.01)*weather.x*(1.-wiped);
    c=mix(c,texture(tS,u+vec2(.003,.006)).rgb*.69+vec3(.16,.21,.24),bank*weather.x*.78);
    // Limit specular flashes in linear HDR before the tone mapper.
    vec3 limit=road*.45+vec3(.105);
    // Hold the clean pass through the first part of the return stroke.
    float refill=max(flood,smoothstep(.09,.44,sinceBlade));
    if(phase>.5)c+=vec3(.054,.071,.084)*motor.w*smoothstep(.48,.98,stream)
       *smoothstep(.015,.06,sinceBlade)*(1.-smoothstep(.06,.24,sinceBlade));
    // Fine arc scratches catch glare briefly even before full refill.
    vec3 streak=vec3(.042,.054,.065)+min(texture(tB,u).rgb,vec3(.6))*.17;
    vec3 glassDelta=(c-road)*refill+fling*.52+trace*streak;
    if(flood>.01){
     // Fine bubbles collect on the advancing rim. Behind it the thick
     // water stretches into translucent fingers before falling away.
     vec2 flow=vec2(uv.x-.27-surge.x*.48,uv.y+.18);
     if(surge.w<-.5)flow.x-=sign(flow.x)*.38;
     if(surge.w>.5)flow=vec2(uv.y-.48,1.09-uv.x);
     flow.x/=flow.y+.56;
     vec3 foam=texture(caps,flow*vec2(1.7,.62)-vec2(0.,age*.91)).rgb;
     float crest=1.-smoothstep(.025,.088,elapsed);
     float ribs=smoothstep(.10,.92,sin(flow.x*49.+bend.y+.9*sin(uv.y*27.-age*13.)));
     float froth=crest*(.19+.42*smoothstep(.02,.36,foam.b))+.13*ribs;
     vec3 streakUV=texture(tS,clamp(u+.024*bend+vec2(.017*ribs,.045*foam.g),.001,.999)).rgb;
     glassDelta=mix(glassDelta,streakUV*.51+vec3(.61,.74,.86)*(.17+froth)-road,flood*.81);
    }
    if(surf>.5&&flood>.001){
     // Snell-like distortion at the leading lip. Keep a dark trough
     // under the specular ridge so thin water reads against a bright sky.
     vec2 p=uv*vec2(1.12,1.77)+vec2(age*1.31,-.27*age);
     vec3 fleck=texture(caps,p+.013*bend).rgb;
     vec2 rip=sin(p*vec2(51.,36.)+1.62*sin(p.yx*31.)+bend);
     vec2 deflect=(fleck.rg*2.-1.)*.36+rip*.53+bend*.36;
     float curl=1.-smoothstep(.019,.096,elapsed);
     float edge=1.-smoothstep(.004,.026,abs(elapsed-.059));
     float glisten=pow(max(0.,dot(normalize(vec3(deflect,.64)),vec3(.32,-.61,.72))),10.);
     vec2 duv=vec2(.028,.043)*deflect*min(1.,flood+.42);
     vec3 scene=texture(tS,clamp(u+duv,.001,.999)).rgb;
     vec3 transmission=scene*vec3(.53,.71,.76)*(.91-.37*edge);
     float foam=curl*(.23+.33*fleck.b+.18*rip.y)+.21*fleck.b+.11;
     vec3 waterLight=vec3(.60,.81,.88)*(foam+.49*glisten+.34*edge)*(1.-.72*weather.w);
     glassDelta=mix(glassDelta,transmission+waterLight-road,.97*flood);
    }
    vec3 focused=road+.39*min(glassDelta,limit);
    // Lift the normal centre attenuation only in a close tyre wake.
    vec3 result=mix(focused,road+.99*glassDelta,periphery);
    result=mix(result,road+.83*glassDelta,wash);
    if(brine.y>0.&&brine.x<2.35){
     float sprayAge=brine.x-.12*abs(uv.x-.83)-.056*abs(h-.5);
     result=saltDrop(result,u,uv*74.+2.3,sprayAge,sinceBlade,flood);
     result=saltDrop(result,u,uv*34.+13.7,sprayAge-.029,sinceBlade,flood);
    }
    return result*(1.-.37*shadow);
   }
   vec3 agx(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
    c=A*c;c=clamp(log2(max(c,1e-10)),-12.47393,4.026069);c=(c+12.47393)/16.5;vec3 x=c,x2=x*x,x4=x2*x2;c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;return B*c;}
   vec3 S(vec2 u){vec3 c=min(max(texture(tS,u).rgb,0.),vec3(30.));return c/(1.+max(c.r,max(c.g,c.b))*.25);}
   ${LENS}
   // Sharpen within one vehicle surface. Do not borrow sky or road colour
   // at the silhouette, or pull foreground trim into the windows.
   vec3 carDetail(vec2 uv,vec3 centre,float depth){
    vec4 tap=texture(tS,uv);
    float weight=1.-smoothstep(.025,.13,abs(tap.a/depth-1.));
    vec3 sampleC=clamp(tap.rgb,0.,30.);
    sampleC/=1.+max(sampleC.r,max(sampleC.g,sampleC.b))*.25;
    return (centre-sampleC)*weight;
   }
   // Reciprocal depth is affine on a flat surface. Opposite samples
   // cancel road pitch and leave creases, wheel wells and contact shadows.
   float recess(vec2 u,vec2 offset,float z){
    float nearA=abs(textureLod(tS,u+offset,0.).a)*z-1.;
    float nearB=abs(textureLod(tS,u-offset,0.).a)*z-1.;
    vec2 d=vec2(nearA,nearB);
    vec2 range=1.-smoothstep(vec2(.075),vec2(.34),abs(d));
    float bend=dot(clamp(d,vec2(-.12),vec2(.12)),range);
    return smoothstep(.003,.055,bend)-.30*smoothstep(.01,.07,-bend);
   }
   float relief(vec2 u,float z){
    vec2 r=px*clamp(.008/px.y,2.,9.);
    float k=recess(u,vec2(r.x,0.),z)+recess(u,vec2(0.,r.y),z);
    k+=recess(u,r*1.39,z)+recess(u,vec2(r.x,-r.y)*1.39,z);
    // A second, wider pair of opposing samples darkens contact areas
    // under rails and around the dashboard. Shrink it with distance.
    float nearWeight=1.-smoothstep(9.,36.,z);
    float soft=0.;
    if(nearWeight>0.){
     vec2 span=r*clamp(4.5/(1.+z*.16),1.5,3.8);
     soft=recess(u,span*vec2(1.,.36),z)+recess(u,span*vec2(-.36,1.),z);
    }
    return 1.-clamp(k*.18+nearWeight*soft*.17,-.065,.53)*(1.-smoothstep(30.,88.,z));
   }
   void main(){vec2 u=bow>.5?bent(vU):vU;vec2 cc=(u-.5);float r2=dot(cc*vec2(asp,1.),cc*vec2(asp,1.));vec4 s0=texture(tS,u);float z=1./max(abs(s0.a),1.5e-4);float n=hs(gl_FragCoord.xy+tm*vec2(5.588,3.17));vec3 c;
    vec2 nd=u*2.-1.;vec4 a=iPV*vec4(nd,1.,1.);vec3 rd=a.xyz/a.w-cam;rd/=dot(rd,camF);vec3 wp=cam+rd*z;vec4 pp=pPV*vec4(wp,1.);vec2 v=(u-(pp.xy/pp.w*.5+.5))*mb;// Negative depth belongs to cars or cockpit geometry. Keep them sharp.
    if(s0.a<0.)v=vec2(0.);
    else{
      float edge=smoothstep(.14,.49,max(abs(cc.x),abs(cc.y)*.80));
      float relative=smoothstep(.002,.036,length(v*vec2(asp,1.)));
      v*=mix(.70,1.20,relative)*(1.-.45*smoothstep(23.,130.,z));
      // Keep the vanishing point steady. Let the actual motion of close
      // pavement and guardrails reach the sides of the windshield sooner.
      float closeRange=1.-smoothstep(6.,36.,z);
      float nearRoad=closeRange*smoothstep(.07,.27,length(cc*vec2(asp,1.)));
      float sides=smoothstep(.11,.38,max(abs(cc.x),abs(cc.y)*.85));
      float flow=mix(.24,1.37,max(sides,.85*nearRoad));
      // Carry the measured displacement farther down the side windows,
      // tapering it off on the far side of a bend. No added blur at rest.
      flow+=peripheral*2.6*max(sides*closeRange,.72*nearRoad);
      v*=mix(.78,1.06,edge)*mix(1.,flow,inside*smoothstep(7.,36.,weather.z));
    }
    float vl=length(v*vec2(asp,1.));float limit=.075;if(vl>limit)v*=limit/vl;
    // A near miss pulls focus up the road. Keep the grip readable, using
    // the signed cockpit depth and the same cut-off as the rain pass.
    float cockpit=s0.a<0.?inside*(1.-smoothstep(1.18,1.65,z)):0.;
    float co=dof.x*(1.-cockpit)*clamp((z-dof.y)/max(z,.3),-1.,1.);
    float ab=abs(co);
    if(vl*float(textureSize(tS,0).x)>1.6||ab>.0012){c=S(u);float w=1.;for(int i=0;i<8;i++){float t=(float(i)+n)/8.-.5;vec2 o2=v*t;if(ab>.0012){float an=(float(i)+n)*2.39996;float rr=sqrt((float(i)+.5)/8.)*ab;o2+=vec2(cos(an)/asp,sin(an))*rr;}vec2 q=u+o2;vec4 k=texture(tS,q);float kz=1./max(abs(k.a),1.5e-4);float ok=(s0.a>=0.&&k.a<0.&&dof.x<=0.)?0.:1.;if(ab>.0012&&kz<z*.8&&dof.x*clamp((kz-dof.y)/max(kz,.3),-1.,1.)<.001)ok=.15;vec3 tap=clamp(k.rgb,0.,30.);c+=tap*(ok/(1.+max(tap.r,max(tap.g,tap.b))*.25));w+=ok;}c/=w;}
    else if(s0.a<0.){
     c=bow>.5?crisp(u):S(u);
     vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
     vec3 detail=.25*(carDetail(u-dx,c,s0.a)+carDetail(u+dx,c,s0.a)
                    +carDetail(u-dy,c,s0.a)+carDetail(u+dy,c,s0.a));
     float gain=shp*(1.+.20*cockpit+.68*smoothstep(.85,1.65,z)*(1.-smoothstep(19.,55.,z)));
     vec3 bound=min(vec3(.135),.018+.42*c);
     c=max(c+clamp(detail*gain,-bound,bound),0.);
    }
    else{c=bow>.5?crisp(u):S(u);vec3 c0=S(u),n4=(S(u+vec2(px.x,0.))+S(u-vec2(px.x,0.))+S(u+vec2(0.,px.y))+S(u-vec2(0.,px.y)))*.25;vec3 hi=c-n4;c=max(c+clamp(hi*shp,-.10,.10),0.);
     // only what the lens moves is added: red and blue stay as sharp as green, or every dark edge turns purple
     if(ca>0.){vec2 d=cc*r2*ca;c.r=max(c.r+(S(u+d).r-c0.r)*.6,0.);c.b=max(c.b+(S(u-d).b-c0.b)*.6,0.);}}
    c=c/max(1.-max(c.r,max(c.g,c.b))*.25,.02);
    if(aoK>0.){if(z<150.){
     // four neighbours of the half-size picture, those of the same surface count
     vec2 h=px;float s=0.,w=0.;for(int i=0;i<4;i++){vec2 q=textureLod(tA,u+h*vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*.75,0.).rg;float k=1./(2e-3+min(1.,abs(q.g*z-1.)*6.));s+=q.r*k;w+=k;}
     float k=mix(1.,s/w,aoK*(1.-smoothstep(70.,150.,z)));{float top=max(c.r,max(c.g,c.b));k=mix(k,1.,max(smoothstep(1.1,3.4,top)*.75,.45*(1.-smoothstep(.010,.055,top))));}
     // shade is lit by the sky: it loses its warm part first
     c*=vec3(k,mix(k,1.,.035),mix(k,1.,.085));}}
    else if(z<88.)c*=relief(u,z);
    c+=texture(tB,u).rgb*bl;
    if(sunS.z>0.){vec2 d=(sunS.xy-u);float vs=0.;vec2 q=u;for(int i=0;i<10;i++){q+=d/14.*(1.+n*.0)*(i==0?n:1.);vs+=step(abs(texture(tS,q).a),3.4e-4)*(1.-float(i)/12.);}float g=exp(-dot(d*vec2(asp,1.),d*vec2(asp,1.))*2.6);float halo=exp(-dot(d,d)*38.);
    c+=sunC*vs*(.145*g+.056*halo)*sunS.z*(1.-weather.x);}
    vec3 surface=cross(dFdx(wp),dFdy(wp));
    if(weather.x>0.&&s0.a<0.&&z<15.&&(inside<.5||z>1.65)){
     // Use the closest car's body coordinates so droplets follow its pitch and yaw.
     vec3 a0=(shell0*vec4(wp,1.)).xyz,a1=(shell1*vec4(wp,1.)).xyz;
     vec3 local=dot(a0,a0)<dot(a1,a1)?a0:a1;
     float up=abs(surface.y)/max(length(surface),.000001);
     vec2 offset=dot(a0,a0)<dot(a1,a1)?runoffCars.xy:runoffCars.zw;
     vec2 film=(local.xz-offset)*vec2(23.,43.);
     float density=hs(floor(film));
     float spot=1.-smoothstep(.04,.23,length(fract(film)-.5));
     float coat=weather.x*openSky(wp)*smoothstep(.52,.92,up)*(1.-smoothstep(6.,15.,z));
     c+=coat*(vec3(.012,.019,.026)+spot*smoothstep(.57,.94,density)*vec3(.23,.28,.31));
    }
    if(max(roadWet,weather.x)>0.&&z>.72){
      // Wet asphalt is shaded in road space. Sampling the scene above a
      // ground pixel here also projected bodywork and UI onto the road.
      // Cool the sky and soften the far mountain behind a curtain of rain.
      float veil=weather.x*smoothstep(13.+inside*42.,104.+inside*80.,z);
      vec3 cloud=mix(vec3(.31,.36,.41)*(1.+.50*fell.z),vec3(.037,.05,.078),weather.w);
      float band=sin(wp.x*.031+weather.y*.31)+.56*sin(wp.z*.048-weather.y*.27);
      float lowFog=weather.x*smoothstep(48.,145.,z)*(1.-smoothstep(13.,58.,abs(wp.y-cam.y-18.)));
      c=mix(c,cloud,.24*lowFog*smoothstep(-.62,.94,band));
      float curtain=rainAhead*smoothstep(75.,214.,z)*smoothstep(.22,1.4,band);
      c=mix(c,cloud,.25*curtain*(1.-smoothstep(320.,650.,z)));
      c=mix(c,cloud,veil*(.24-.10*inside+.22*weather.x*smoothstep(68.,195.,z)));
      if(weather.x>0.){
       // a wet haze close by, then the drops themselves: they carry the light of the sky, of the lamps behind them and of the headlights
       c=mix(c,c*vec3(.80,.86,.92)+cloud*.085,weather.x*smoothstep(.8,6.,z)*(1.-.78*inside));
       vec3 ray=normalize(rd);float pa=.5*(length(dFdx(ray))+length(dFdy(ray)));
       float k=drops(ray,length(rd)*z,pa);
       vec3 shine=cloud*mix(1.30,2.1,fell.z)+min(texture(tB,u).rgb,vec3(1.4))*.55+vec3(.27,.25,.22)*weather.w*smoothstep(.80,.985,dot(ray,camF))*smoothstep(.055,-.03,ray.y);
       c=mix(c,shine,k*mix(.44,.86,fell.z)*(1.-.25*inside));
      }

    }
    if((motor.w>0.||brine.y>0.)&&inside>.5)c=pane(c,u,rd,z);
    if(lightning>0.)c+=lightning*vec3(.42,.52,.72)*smoothstep(1.,35.,z);
    if(weather.w>.5&&s0.a>0.&&z>3.&&z<48.){
      float dust=smoothstep(.978,1.,hs(floor(u*vec2(510.*asp,510.)+weather.y*vec2(11.,-16.))));
      c+=dust*min(c,vec3(.53))*.28;
    }
    c*=expo;c*=1.-vig*smoothstep(.12,1.05,r2);c=max(c*tint+lift*.2,0.);
    float zl=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(zl)*vec3(.72,.92,1.18),zone*.55);
    c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.28);
    // big letters between the car and the view behind it (choosing a car)
    if(ttl.y>0.){vec4 w=texture(tN,vec2(vU.x+ttl.z,vU.y));c=mix(c,w.rgb,w.a*ttl.y*(s0.a<0.?0.:smoothstep(ttl.x,ttl.x+1.1,z)));}
    // Print ink on the outside of the turn for a fraction of a second.
    // Leave the vanishing point and the cockpit instruments in colour.
    float contour=length(vec2(dFdx(l),dFdy(l)));
    if(ink>0.&&s0.a>=0.){
      float edge=smoothstep(.13,.43,abs(cc.x))*.89;
      float line=smoothstep(.055,.26,contour);
      // A coarse 45-degree screen and a torn, stepped brush front.
      vec2 dots=fract(mat2(.71,-.71,.71,.71)*gl_FragCoord.xy/5.)-.5;
      float hatch=1.-smoothstep(.41-.30*l,.55-.30*l,length(dots));
      float paper=smoothstep(.16,.65,l)*(1.-.72*line)*(1.-.66*hatch*(1.-l));
      c=mix(c,mix(vec3(.018,.014,.02),vec3(1.,.99,.95),paper),min(1.,ink*edge*1.38));
    }
    if(printPass>0.&&s0.a>=0.)c=mix(c,vec3(dot(c,vec3(.25,.67,.08))),printPass);
    c+=(n-.5)*grain*(1.-l*.6);c+=flash;
    c*=fade;if(lb>0.){float e=smoothstep(lb-.001,lb+.001,min(u.y,1.-u.y));c*=e;}
    o=vec4(c,1.);}`,this.U);
  this.fin.uniforms.tS=this.U.tS;}
 size(w,h){this.w=w;this.h=h;const o={type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:false,stencilBuffer:false};this.rt?.dispose();this.mip.forEach(m=>{m.d.dispose();m.u?.dispose();});this.mip=[];
  this.rt=new T.WebGLRenderTarget(w,h,{...o,depthBuffer:true,samples:this.samples});this.aoT?.forEach(t=>t.dispose());this.aoT=this.shade?[0,1].map(()=>new T.WebGLRenderTarget(Math.round(w/2),Math.round(h/2),{...o,format:T.RGFormat})):null;let a=Math.max(8,Math.round(w/2)),b=Math.max(8,Math.round(h/2));for(let i=0;i<6;i++){this.mip.push({w:a,h:b,d:new T.WebGLRenderTarget(a,b,o),u:i<5?new T.WebGLRenderTarget(a,b,o):null});a=Math.max(4,a>>1);b=Math.max(4,b>>1);}}
 // Keep the live rear camera separate from the dry mirror texture.
 wetMirror(source){
  if(!this.U.caps.value||this.U.motor.value.w<=0)return source.texture;
  if(!this.mirrorPass){
   this.mirrorTarget=new T.WebGLRenderTarget(source.width,source.height,{type:T.HalfFloatType,depthBuffer:false});
   this.mirrorPass=Q(`uniform sampler2D sceneTex,caps;uniform vec4 motor;uniform float exposure;
    void main(){
     vec2 uv=vU;
     vec3 drop=texture(caps,uv*vec2(.68,.155)+vec2(.08,motor.z*.13)).rgb;
     vec2 tilt=drop.rg*2.-1.;
     float wet=smoothstep(.03,.32,drop.b)*motor.w*smoothstep(.05,1.2,exposure);
     vec3 base=texture(sceneTex,uv).rgb;
     vec3 ray=texture(sceneTex,clamp(uv+tilt*vec2(.011,.044),.003,.997)).rgb;
     float sparkle=pow(max(0.,dot(tilt,vec2(-.45,.84))),6.);
     o=vec4(mix(base,ray*.80+vec3(.65,.80,1.)*sparkle,wet*.78),1.);
    }`,{sceneTex:{value:source.texture},caps:this.U.caps,motor:this.U.motor,exposure:this.U.exposure});
  }
  this.pass(this.mirrorPass,this.mirrorTarget);
  return this.mirrorTarget.texture;
 }
 pass(m,t){this.q.material=m;this.r.setRenderTarget(t);this.r.render(this.scene,this.cam);}
 /** how closed in every point is, half size: worked out, then smoothed over the grain of the sampling */
 occlude(){const A=this.aoU,[a,b]=this.aoT,U=this.U,m=this.m_||(this.m_=[new T.Vector4(),new T.Vector3(),new T.Vector3(),new T.Vector3()]),ray=(x,y,o)=>{const q=m[0].set(x*2-1,y*2-1,1,1).applyMatrix4(U.iPV.value);o.set(q.x/q.w,q.y/q.w,q.z/q.w).sub(U.cam.value);return o.divideScalar(o.dot(U.camF.value));};
  A.ry0.value.copy(ray(0,0,m[1]));A.ryx.value.copy(ray(1,0,m[2])).sub(m[1]);A.ryy.value.copy(ray(0,1,m[3])).sub(m[1]);A.tS.value=this.rt.texture;A.px.value.set(1/a.width,1/a.height);this.pass(this.ao,a);const B=this.aoB.uniforms;B.t.value=a.texture;B.px.value.set(1/a.width,1/a.height);this.pass(this.aoB,b);U.tA.value=b.texture;U.aoK.value=this.shadeK??1;}
 bloom(th){let s=this.rt.texture,pw=this.w,ph=this.h;const D=this.down.uniforms,U=this.up.uniforms;this.mip.forEach((m,i)=>{D.t.value=s;D.px.value.set(1/pw,1/ph);D.th.value=i?0:th;this.pass(this.down,m.d);s=m.d.texture;pw=m.w;ph=m.h;});let t=s;for(let i=this.mip.length-2;i>=0;i--){const m=this.mip[i],n=this.mip[i+1];U.t.value=t;U.b.value=m.d.texture;U.px.value.set(1/n.w,1/n.h);U.k.value=.92;this.pass(this.up,m.u);t=m.u.texture;}this.U.tB.value=t;}
 render(target){
  if(this.U.motor.value.w>0&&this.U.inside.value>.5&&!this.U.caps.value){
   const caps=new T.TextureLoader().load('data/rain-caps.png');
   caps.wrapS=caps.wrapT=T.RepeatWrapping;
   this.U.caps.value=caps;
  }
  this.bloom(1.1);this.U.tS.value=this.rt.texture;this.U.aoK.value=0;if(this.aoT)this.occlude();this.U.px.value.set(1/this.w,1/this.h);this.U.asp.value=this.w/this.h;this.pass(this.fin,target||null);}
}
