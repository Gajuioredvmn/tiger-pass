// How a town is painted: tiled walls, windows with a room behind them, iron cages, boxes of light, shutters, paving. All of it worked out at the pixel, so nothing blurs when you stop next to it and nothing has to be downloaded
/** placed in front of main() */
export const TOWNH=`
flat in vec2 vH;flat in float vP;
float ed(float x,float f){return sat(x/f+.5);}
/* bars at a steady distance; far away they melt into an even tone instead of flickering */
float per(float x,float P,float w,float f){float d=abs(fract(x/P+.5)-.5)*P,c=2.*w/P;float s=sat((w-d)/max(f,1e-4)+.5)*min(1.,2.4*w/max(f,1e-4));return mix(s,c,sat(f/P*1.7-.3));}
vec3 lampC(float r){return r<.50?vec3(1.,.72,.42):r<.78?vec3(1.,.90,.74):vec3(.78,.91,1.);}
/* what a pane or a shiny tile sees in a street: the houses across, and the sky only above their roofs */
vec3 streetR(vec3 R,vec3 P,float far){float h=length(R.xz)+1e-3,e=R.y/h;float k=smoothstep(.75,1.25,e+.25*(vns(vec2(atan(R.z,R.x)*9.,P.y*.1))-.5));vec3 s=skyR(R);vec2 q=vec2(atan(R.z,R.x)*7.+P.x*.13,e*4.+P.z*.11);float w=vns(q*2.3);vec3 b=shI(vec3(-R.x/h,.25,-R.z/h))*(.10+.10*w);
 if(uNight>.02||uEmis>.05){float g=vns(q*1.7+4.);vec3 c=mix(vec3(1.,.16,.07),mix(vec3(1.,.72,.24),vec3(.25,.85,1.),smoothstep(.45,.75,vns(q*.9+9.))),smoothstep(.35,.6,vns(q*1.1+2.)));b+=c*smoothstep(.62,.90,g)*exp(-max(e,0.)*2.2)*uEmis*uEmis*mix(.95,.10,far);}
 return mix(b,s,k);}
`;
/** one more family of surfaces for the painter of props (props.js) */
export const TOWN=`else if(vM==19){// walls. vP: 0 long tiles in bond, 1 upright tiles, 2 mosaic, 3 brick, 4 slabs, 5 washed pebble, 6 plaster, 7 raw concrete
     int st=int(vP+.5);bool ivy=st>7;st&=7;vec2 u=vU;float st_=vns(vec2(u.x*2.3+vW.x*.31,u.y*.16+3.)),s2=vns(vec2(u.x*7.1+vW.z*.2,u.y*.5));
     if(st<5){vec2 sz=st==0?vec2(.235,.066):st==1?vec2(.105,.205):st==2?vec2(.052):st==3?vec2(.225,.068):vec2(.60,.30);vec2 q=u/sz;if(st==0||st==3)q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),f=.5-abs(fract(q)-.5),w=fw/sz+1e-4,j=vec2(st==3?.0052:.0040)/sz;float k=1.-sat(max(w.x,w.y)*1.25-.25);
      float jo=1.-min(sat((f.x-j.x)/w.x+.5),sat((f.y-j.y)/w.y+.5));jo=mix(min(1.,2.*(j.x+j.y)),jo,k);float r=h21(id+floor(vW.y*.01)),r2=h21(id*1.7+9.);
      a*=1.+(r-.5)*(st==3?.62:st==0?.30:.15)*k;if(st==3)a=mix(a,a*vec3(.62,.60,.66),step(.82,r2)*k*.8);
      vec3 jc=st==2?a*1.22+.02:st==3?vec3(.26,.245,.215):a*(st==4?.44:.58);a=mix(a,jc,jo*(st==2?.45:.80));ro=st==3?.86:mix(.26,.9,jo);N=normalize(N+(tu*(r-.5)+tv*(r2-.5))*(st==3?.10:.045)*k);}
     else if(st==5){float g=vns(u*61.),g2=vns(u*133.);float k=1.-sat(max(fw.x,fw.y)*60.-.4);a*=1.+k*((g-.5)*.55+(g2-.5)*.4);vec2 f=.5-abs(fract(u/vec2(1.24,1.04))-.5);a*=1.-.45*sat(1.-min(f.x*1.24,f.y*1.04)/(.008+max(fw.x,fw.y)));ro=.95;}
     else if(st==6){a*=.92+.16*vns(u*.9);a*=1.-.10*smoothstep(.55,.8,vns(u*3.3+5.));ro=.93;}
     else{a*=.86+.24*vns(u*1.3);vec2 f=.5-abs(fract(u/vec2(1.8,.92))-.5);a*=1.-.22*sat(1.-min(f.x*1.8,f.y*.92)/(.006+max(fw.x,fw.y)));ro=.93;}
     // thirty years of rain: streaks from every sill, soot, green where it never dries
     float da=smoothstep(.46,.86,st_*.72+s2*.28);a*=1.-(st<5?.30:.46)*da;a=mix(a,a*vec3(.60,.66,.50),smoothstep(.60,.88,n1*.55+st_*.5)*(st<5?.28:.62));a*=.90+.16*n1;ro=mix(ro,.9,da*.5);
     // ivy: it climbs in tongues, thick at the foot, single runners at the top; some of it has turned
     if(ivy){vec2 g=u+vec2(vW.x+vW.z,0.)*.37;float tp_=3.2+7.5*vns(vec2(g.x*.42,3.))+1.6*vns(vec2(g.x*1.9,7.)),k=(tp_-u.y)*.55+(vns(g*vec2(2.6,1.3))-.5)*2.2+(vns(g*7.)-.5)*.9,lv=smoothstep(-.10,.10,k);if(lv>.01){vec3 l=mix(texture(uA,vec3(g/1.7,15.)).rgb,texture(uA,vec3(g.yx/4.3+.3,15.)).rgb,.35),q=texture(uN,vec3(g/1.7,15.)).rgb;l*=mix(vec3(.95,1.02,.80),vec3(1.9,.72,.42),smoothstep(.62,.84,vns(g*.55+4.))*.75)*(1.05+.35*n1);a=mix(a*mix(1.,.55,smoothstep(-.6,.0,k)),l,lv);N=normalize(N+(tu*(q.x-.5)+tv*(q.y-.5))*1.5*lv);ro=mix(ro,.8,lv);}}}
    else if(vM==20){// a window. vP: bits 0-1 kind of frame, 2 iron cage, 3 somebody is at home, 4-5 metal, 6-7 curtain, blind, bare, drawn
     int st=int(vP+.5);bool cage=(st&4)!=0,on=(st&8)!=0;int ty=st&3,fr=(st>>4)&3,bl=(st>>6)&3;vec3 vt=vec3(dot(V,tu),dot(V,tv),max(dot(V,N),.10));vec2 sh=vt.xy/vt.z;float D=cage?.36:.15;vec2 fq=fw+1e-4,p=vU,h=cage?vH-vec2(.07,.17):vH-vec2(.03,.04),q=p-sh*D;
     vec3 fc=fr==0?vec3(.50,.52,.53):fr==1?vec3(.050,.040,.034):fr==2?vec3(.62,.62,.58):vec3(.07,.16,.11);float sd=h21(floor(vC.xy*255.+.5)*.13+floor(vC.z*255.+.5)*.71+floor(vH*37.+.5));/* one number for every window: no two curtains have quite the same dye */vec2 e=h-abs(q);float inn=min(ed(e.x,fq.x),ed(e.y,fq.y));
     float fl=1.-min(ed(e.x-.05,fq.x),ed(e.y-.05,fq.y));if(ty!=2)fl=max(fl,ed(.034-abs(q.x),fq.x));if(ty==0)fl=max(fl,ed(.018-abs(abs(q.x)-h.x*.5),fq.x)*step(1.6,h.x));if(ty==1)fl=max(fl,ed(.028-abs(q.y-h.y*.36),fq.y));if(ty==2){fl=max(fl,ed(.024-abs(abs(q.x)-h.x*.5),fq.x));fl=max(fl,ed(.022-abs(q.x),fq.x));}if(ty==3)fl=max(fl,ed(.05-abs(q.y+h.y*.34),fq.y));
     vec3 lc=lampC(sd),cu=a,rm;float gl=uEmis*uEmis;vec2 r=q-sh*.10,b=q-sh*(1.9+sd);
     // the room: seen from the street you look up at its ceiling and the tube on it
     float cd=(h.y+.55-q.y)/max(-sh.y,1e-3);float rl;if(sh.y<0.&&cd<2.1+sd){float cx=q.x-sh.x*cd;rl=.62*exp(-cd*.16)+5.5*sat((.07-abs(cd-1.15))*9.+.2)*sat((.55-abs(cx))*7.);}else{rl=.34+.16*step(.5,fract(b.x*.7+sd*3.))-.20*step(abs(b.x-(sd-.5)*2.),.5)*step(b.y,.9);}
     float cv=0.;vec3 cc=cu;if(bl==0){float g=h.x*(.12+.75*sd);cv=ed(abs(r.x-(sd-.5)*.4*h.x)-g,fq.x+.01);cc*=.70+.34*sin(r.x*(32.+18.*sd)+2.*sin(r.x*6.));}else if(bl==1){cv=ed(r.y+h.y*(1.-1.9*fract(sd*7.)),fq.y);cc=mix(cc,vec3(.62),.5)*mix(.55+.6*abs(fract(r.y/.05)-.5)*2.,.85,sat(fq.y*22.));}else if(bl==3){cv=1.;cc*=.72+.34*sin(r.x*(30.+18.*sd)+2.*sin(r.x*5.));}
     a=mix(vec3(.018,.021,.024)*(1.+rl),cc*.46,cv);if(on)em+=lc*gl*mix(vec3(rl)*.62,cc*(.55+.35*sd)+.05,cv);else em+=lc*gl*.010;ro=.055;f0=.055;a*=.78+.3*n1;
     a=mix(a,fc*(.8+.3*n1),fl);em*=1.-fl;ro=mix(ro,.42,fl);
     if(cage){a=mix(vec3(.075,.072,.066),a,inn);em*=inn;ro=mix(.9,ro,inn);float bb=per(p.x,.115,.0070,fq.x);for(int i=0;i<4;i++){float y=(float(i)/3.*2.-1.)*(vH.y-.02);bb=max(bb,sat((.0105-abs(p.y-y))/fq.y+.5)*min(1.,.030/fq.y));}bb=max(bb,1.-ed(vH.x-abs(p.x)-.022,fq.x));vec3 mt=mix(vec3(.50,.52,.53),vec3(.28,.17,.10),smoothstep(.55,.8,n1*.6+n2*.4)*.7);a=mix(a,mt*(.75+.4*n2),bb);em*=1.-bb;ro=mix(ro,.45,bb);}
     else{/* it sits back in the wall: the reveal, dark above, pale on the sill, and the shadow its edge throws on the glass */vec2 o=abs(q)-h;bool lo=o.y>o.x;vec3 rv=vec3(.40,.375,.335)*(lo?(q.y>0.?.42:1.25):.78);a=mix(rv,a,inn);em*=inn;ro=mix(.9,ro,inn);float lz=dot(uSunDir,N);if(lz>.03&&uSunDir.y>0.){vec2 so=vec2(dot(uSunDir,tu),dot(uSunDir,tv))*(D/lz),r2=abs(q+so)-h;a*=mix(1.,.50,smoothstep(-.03,.03,max(r2.x,r2.y))*inn);}ao*=mix(.80,1.,inn);}}
    else if(vM==21){// a sign. vP 0: a painted board, 1: a box with tubes in it, 2: a wall of diodes
     vec3 t=texture(uSg,vU,-.6).rgb;/* from behind it is a bare board, not the same words the wrong way round */bool bk=dot(vN.xyz,V)<0.;if(bk)t=vec3(.27,.26,.245);a=t*.78;ro=.30;f0=.045;if(vP>.5&&!bk){float fk=vP>1.5?1.35:1.;em+=t*mix(.045,1.55*fk,uEmis*uEmis);}a*=.90+.14*n1;if(vP<.5)a*=1.-.35*smoothstep(.5,.85,vns(vec2((vW.x+vW.z)*3.,vW.y*.4)));}
    else if(vM==22||vM==29){// inside a shop. The room is real; how bright every corner of it is was worked out from its own tubes when it was built (tools3/arcade.py). vP: how far behind the street, 5 cm a step; 255: a lamp. 22 takes its pictures from the sheet of the shops, 29 from the signs
     vec3 t=vec3(1.);if(vU.x>=0.){vec4 q;if(vM==29)q=texture(uSg,vU,-.6);else{/* a shelf is as deep as it is: the ray goes on behind the picture until it meets something (shopz.webp: how far in everything stands). vL: the four edges of the picture, 16 px a step; vE: how deep it is, pixels to a metre, does the same picture follow beside it */
      vec2 gx=dFdx(vU)*.7,gy=dFdy(vU)*.7,u=vU;float D=vE.x*1.275*uDeep*smoothstep(30.,19.,vZ)*smoothstep(.06,.34,abs(dot(V,N)));if(D>.02){const vec2 S=vec2(4096.,2048.);vec4 c=floor(vL*255.+.5)*16./S.xyxy;vec2 e=1.2/S,w=c.zw-c.xy,d=-vec2(dot(V,tu),dot(V,tv))/max(dot(V,N),.24)*floor(vE.y*255.+.5)/S*D;bool wr=vE.z>.5;
       #define HERE(z) (wr?vec2(c.x+mod(u.x+d.x*(z)-c.x,w.x),clamp(u.y+d.y*(z),c.y+e.y,c.w-e.y)):clamp(u+d*(z),c.xy+e,c.zw-e))
       /* always the same twelve steps: when their number followed the view, whole shelves jumped as one drove past */const float st=1./12.;float z=0.,a0=0.;for(int i=0;i<12;i++){a0=z;z+=st;if(z>=1.||textureGrad(uShopZ,HERE(z),gx,gy).r<=z)break;}float b0=min(z,1.);for(int i=0;i<4;i++){float m=(a0+b0)*.5;if(textureGrad(uShopZ,HERE(m),gx,gy).r<=m)b0=m;else a0=m;}u=HERE(b0);}
      q=textureGrad(uShop,u,gx,gy);}
      if(q.a<.5)discard;t=q.rgb*mix(q.rgb,vec3(.85),.42);}bool lp=vP>254.5;vec3 L=lp?vec3(mix(1.3,5.,uEmis)):vec3(mix(.62,1.42,uEmis))+(1.-uEmis)*vec3(.95,1.,1.08)*exp(-vP*.05*.9)*.55;fin(a*t*1.8*L,vW);return;}
    else if(vM==28){// a photographed thing or a sheet of paper out in the street
     vec4 q=texture(uShop,vU,-.6);if(q.a<.5)discard;a*=q.rgb*mix(q.rgb,vec3(1.),.45)*1.05;ro=.62;f0=.035;em+=q.rgb*q.rgb*.05*uEmis;a*=.93+.10*n1;}
    else if(vM==23){// a building nobody comes near: its whole face is worked out here. vP: 0-3 the grid of its windows, +4 bands, +8 fins
     int st=int(vP+.5),k=st&3,v=st>>2;vec2 sz=k==0?vec2(2.7,3.3):k==1?vec2(1.55,3.3):k==2?vec2(3.5,3.3):vec2(5.2,3.3),hw=k==0?vec2(.86,.72):k==1?vec2(.70,1.30):k==2?vec2(1.35,.78):vec2(2.40,.86);bool cur=v==4;/* 4: a skin of coated glass, pane against pane, the floors behind it no more than a band */if(cur)hw=sz*.5-vec2(.04,.05);vec2 g=vU/sz,id=floor(g),f=(fract(g)-.5)*sz,w=fw+1e-4;float far=sat(max(w.x/sz.x,w.y/sz.y)*2.2-.5),nr=1.-far;
     vec3 vt=vec3(dot(V,tu),dot(V,tv),max(dot(V,N),.12));vec2 sh=vt.xy/vt.z;float tone=floor(vC.xy*97.).x*3.1+floor(vC.y*97.)*1.7;
     // some columns of a block of flats are balconies: a dark room without a front, a wall to lean on, a pipe along the top
     float cr=h21(vec2(id.x,tone+7.)),bal=(k==0||k==2)&&v==0?step(cr,.42):0.;if(bal>.5)hw=vec2(sz.x*.5-.13,1.34);
     float D=bal>.5?1.15:v==1?.42:cur?.04:.26,r=h21(id+tone),lt=mix(step(r,.36),.36,far);
     /* the pane sits back in the wall */vec2 q=mix(f-sh*D,f,far);float hole=mix(min(ed(hw.x-abs(f.x),w.x),ed(hw.y-abs(f.y),w.y)),4.*hw.x*hw.y/(sz.x*sz.y),far),in_=hole*mix(min(ed(hw.x-abs(q.x),w.x),ed(hw.y-abs(q.y),w.y)),1.,far);
     vec3 wc=a*(.84+.24*n1);if(v==1)wc*=mix(1.,.72,ed(.30-abs(f.y+1.3),w.y)*nr);if(v==2)wc*=mix(1.,1.18,ed(.22-abs(abs(f.x)-sz.x*.5),w.x)*nr);wc*=1.-.34*smoothstep(.5,.86,vns(vec2(vU.x*.7,vU.y*.06)));
     /* every floor ends in a slab that stands out a hand: light on its edge, its shadow on the wall below */float upw=sz.y*.5-abs(f.y),edge=f.y>0.?sz.y*.5-f.y:9.;wc*=1.+nr*(.16*ed(.10-upw,w.y)-.42*(1.-sat((edge-.10)/.34))*step(.10,edge)*sat(uSunDir.y*3.));
     vec2 o_=abs(q)-hw;bool lo=o_.y>o_.x;vec3 rv=wc*(lo?(q.y>0.?.34:1.12):.62);
     float mu=ed(.035-abs(q.x),w.x)*nr;vec3 lc=lampC(fract(r*13.));float r3=fract(r*57.),r4=fract(r*91.);
     vec3 glz=mix(vec3(.030,.036,.044),vec3(.40),mu);
     /* close by: rooms behind the panes, blinds at different heights, every pane set a little crooked so that the sky breaks in it */vec2 b=q-sh*2.2;float cd=(hw.y+.35-q.y)/max(-sh.y,1e-3),up=step(sh.y,0.)*step(cd,3.4),li=up*(.45+4.*sat((.10-abs(fract(cd/1.3)-.5))*9.))+(1.-up)*(.42+.18*step(.5,fract(b.x*.6+r*3.)));float bl=ed(q.y-hw.y*(1.-1.7*r3*step(.45,r4)),w.y)*step(.45,r4)*(1.-bal);li=mix(li,.62+.25*step(.5,fract(q.y/.07)),bl);li=mix(1.,li,nr);
     glz=mix(glz,mix(vec3(.030,.036,.044)*(1.+.5*li),vec3(.26,.25,.23),bl*nr),(1.-mu)*nr);if(bal>.5)glz=mix(glz,wc*.36,nr*step(.30,abs(q.x/hw.x))*.8);
     /* the shadow the edge of the wall throws on the glass */float lz=dot(uSunDir,N);if(lz>.03&&uSunDir.y>0.){vec2 r2=abs(q+vec2(dot(uSunDir,tu),dot(uSunDir,tv))*(D/lz))-hw;glz*=mix(1.,.45,smoothstep(-.03,.03,max(r2.x,r2.y))*nr);}
     a=mix(wc,mix(rv,glz,mix(min(in_/max(hole,.01),1.),1.,far)),hole);
     float gz=in_*(1.-mu);if(cur){float sp=ed(-sz.y*.5+.95-f.y,w.y);a=mix(wc*.55,vC*vC*mix(vec3(.10),vec3(.17),sp)*(.8+.4*r3),max(in_,far*.92));gz=max(in_,far*.92);lt*=1.-.85*sp;}
     if(bal>.5){/* in front of it, flush with the wall */float par=ed(-hw.y+1.02-f.y,w.y)*ed(f.y+hw.y,w.y)*ed(hw.x-abs(f.x),w.x)*nr,rail=ed(.030-abs(f.y+hw.y-1.12),w.y)*ed(hw.x-abs(f.x),w.x)*nr;vec3 pc=mix(wc*1.04,vec3(h21(vec2(id.x,3.+tone)),.42,.45)*.55,.30);a=mix(a,pc*(1.-.22*step(.5,fract(f.x/.24))),par);a=mix(a,vec3(.44),rail);gz*=(1.-par)*(1.-rail);}
     em+=gz*lt*lc*uEmis*uEmis*(.20+.45*fract(r*31.))*li;N=normalize(N+(tu*(r3-.5)+tv*(r4-.5))*.050*gz*nr);ro=mix(.86,.07,gz*(1.-far*.7));f0=.06;if(cur){ro=mix(.5,.045,gz);f0=mix(.10,.36,gz);}ao*=mix(.62,1.,smoothstep(-1.,16.,vU.y))*mix(1.,.8,gz*nr);}
    else if(vM==24){// metal in strips. vP 0: roll-down shutter, 1: a cage seen from the side, 2: the face of an air conditioner
     int st=int(vP+.5);if(st==2){float d=length(vU-vec2(-.10,0.));float g=per(d,.028,.0045,max(fw.x,fw.y));float in_=ed(.225-d,max(fw.x,fw.y));a=mix(a,mix(vec3(.022),vec3(.36),g),in_);a=mix(a,vec3(.05),ed(.05-d,fw.x));a*=1.-.3*ed(.006-abs(vU.x-.20),fw.x);ro=.6;}
     else if(st==1){float g=max(per(vU.x,.115,.007,fw.x),per(vU.y-.02,.56,.010,fw.y));a=mix(vec3(.05,.048,.044),vec3(.48),g);ro=.6;}else{float g=fract(vU.y/.078);a*=.80+.30*g;N=normalize(N+tv*(g-.5)*.7*(1.-sat(fw.y*20.)));ro=.5;}a*=.85+.25*n1;}
    else if(vM==25){float k=1.;
     /* the tall tower: light climbs its slots, gold most of the evening, then jade, then rose; its lantern breathes */if(vP>39.5&&vP<40.5){float h=(vW.y-20.)/370.,c=fract(uTime/96.),j=smoothstep(.60,.64,c)*(1.-smoothstep(.78,.82,c)),o=smoothstep(.80,.84,c)*(1.-smoothstep(.96,1.,c));k=.50+.75*pow(.5+.5*sin(h*11.-uTime*.62),2.);a*=mix(mix(vec3(1.),vec3(.34,1.25,1.55),j),vec3(1.05,.52,1.10),o);k=mix(1.,k,uEmis);}else if(vP>40.5&&vP<41.5)k=.92+.10*sin(uTime*.8+vW.y*.05)+.05*vns(vec2(uTime*2.3,3.));
     em+=a*k*mix(.25,3.4,uEmis*uEmis);a*=.3;ro=.4;}
    else if(vM==26){// paving. vP 0: grey slabs, 1: red tiles laid square, 2: long grey stones as in the market street, 3: a lawn
     int st=int(vP+.5);if(st==3){vec2 p=vW.xz;vec3 g=mix(texture(uA,vec3(p/1.9,3.)).rgb,texture(uA,vec3(p.yx/6.1+.37,3.)).rgb,.4),q=texture(uN,vec3(p/1.9,3.)).rgb;float w=vns(p*.31),dr=smoothstep(.62,.9,vns(p*.9+4.));a=vec3(dot(g,vec3(.33)))*mix(vec3(.62,1.12,.26),vec3(.92,1.34,.36),w)*(.85+.45*n1);a=mix(a,a*vec3(1.35,1.06,.9),dr*.4);N=normalize(N+vec3(q.x*2.-1.,0.,1.-q.y*2.)*.55);ro=.95;}else{vec2 sz=st==0?vec2(.30):st==1?vec2(.20):vec2(.60,.30),q=vU/sz;if(st==2)q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),f=.5-abs(fract(q)-.5),w=fw/sz+1e-4,j=vec2(.0045)/sz;float k=1.-sat(max(w.x,w.y)*1.25-.25),jo=mix(min(1.,2.*(j.x+j.y)),1.-min(sat((f.x-j.x)/w.x+.5),sat((f.y-j.y)/w.y+.5)),k),r=h21(id);a*=1.+(r-.5)*.34*k;a=mix(a,a*.42,jo*.8);a*=.72+.5*vns(vU*.8);a=mix(a,a*.55,smoothstep(.58,.84,vns(vU*2.1+7.)));/* what fell on it and was trodden in */float gm=smoothstep(.80,.86,vns(vU*9.3));a=mix(a,vec3(.05),gm*.5*k);ro=mix(.62,.9,jo);}}
    else if(vM==27){// tarmac of the side streets: the same stone as the road itself
     vec2 p=vW.xz;vec3 t=texture(uA,vec3(p/2.6,8.)).rgb,q=texture(uN,vec3(p/2.6,8.)).rgb;float mg=texture(uA,vec3(p/11.+.3,9.)).g*9.;a=t*mix(.72,1.32,sat(mg))*(.86+.28*n1);ro=mix(.86,q.z,.45);N=normalize(N+vec3(q.x*2.-1.,0.,1.-q.y*2.)*.35);}
    `;
