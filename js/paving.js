// How each kind of ground looks. world.js pours this into the road's shader; only the kinds that a road really has are written out.
// The pieces themselves (where, how wide, along which trail) come from surface.js, so the picture and the tyres always agree.
import {SURFACE,PANEL,SLAB,ROW,RW,RUT,GAUGE} from './surface.js';
const F=x=>{const t=(+x).toFixed(4).replace(/0+$/,'');return t;};
/** the sum in surface.js: trail */
const trailGL=P=>'('+F(P[0][1])+P.slice(1).map((q,i)=>`+(${F(q[1]-P[i][1])})*smoothstep(${F(P[i][0])},${F(q[0])},s)`).join('')+')';
const BASE=new Set([1,2,4,5,6,7,9,15,19]);// these are the road itself; everything else lies on top of it
/** shared by all */
const HEAD=`
float ring(vec2 p,float w,out float far){// rings pressed into wet concrete: 11 cm across, 19 cm apart, every second row shifted. A picture you know from every steep lane in the hills
 vec2 g=p/.19;g.x+=.5*mod(floor(g.y),2.);vec2 f=(fract(g)-.5)*.19;float e=abs(length(f)-.044)-.0085;far=smoothstep(.012,.050,w);return (1.-smoothstep(-w*.6,w*.6+.001,e))*(1.-far);}
float cov(float e,float n,float f){return smoothstep(-f,f,e+n);}
`;
/** the road itself. a colour, ro roughness, q the small bumps of the texture, grain how strong they are, relie height (m), paint how much of the lines is left, tilt: slope of the ground (across, along) */
const BASES={
1:`{// concrete, cast in slabs, rings pressed in for grip
   vec3 cc=texture(uA,vec3(p/2.3,0.)).rgb,c2=texture(uA,vec3(p/9.7+.4,0.)).rgb;q=texture(uN,vec3(p/2.3,0.)).rgb;a=mix(cc,c2,.35)*mix(vec3(.80,.785,.74),vec3(1.0,.975,.91),n1)*(.80+.30*n2);
   float fr_,w=max(dv.x,dv.y),rg=ring(p,w,fr_)*step(ad,hw-.10)*(1.-lay)*(kd==5?.35:1.);a*=1.-.62*rg-.11*fr_*(1.-lay);relie-=.0050*rg;
   float jw=max(dv.y,.012),jt=1.-smoothstep(jw*.6,jw*1.5,abs(mod(s+${(SLAB/2).toFixed(2)},${SLAB.toFixed(2)})-${(SLAB/2).toFixed(2)}));float lj=1.-smoothstep(max(dv.x,.010)*.6,max(dv.x,.010)*1.5,abs(d));a*=1.-.72*max(jt,lj*.8)*(1.-smoothstep(.05,.30,w));relie-=.004*max(jt,lj);
   float ck=smoothstep(.028,.010,abs(vns(vec2(s*.31+d*.2,floor(s/${SLAB.toFixed(2)})*7.))*6.-3.-d))*step(.55,h21(vec2(floor(s/${SLAB.toFixed(2)}),3.)));a*=1.-.6*ck*(1.-lay);
   a*=1.-.24*wt;a=mix(a,vec3(.040,.040,.038),sk*.55);a=mix(a,mix(vec3(.052,.062,.028),vec3(.10,.092,.066),n2),smoothstep(.48,.86,n1*.55+n2*.30+.34*smoothstep(hw-1.3,hw,ad))*.62);ro=.90-.08*wt;grain=.62;paint=kd==5?0.:.55;}`,
2:`if(ad<hw-.36&&SIDE){// red anti-skid: bauxite in resin, a skin three millimetres thick with a clean edge
   float g1=vns(p*61.),g2=vns(p*23.);vec3 rd=mix(vec3(.118,.0245,.0165),vec3(.196,.044,.0275),n1*.45+g1*.35*closeUp+.18)*(.80+.34*n2);rd=mix(rd,vec3(.085,.046,.038),sat(wt*.50+sk*.75)*(.55+.45*n3));rd=mix(rd,a,smoothstep(.74,.93,n2*.62+n3*.42)*.75);a=rd;ro=.93;grain=1.45;relie+=.0026*smoothstep(0.,.05,kw)*smoothstep(hw-.36,hw-.41,ad)+.0011*(g2-.5);}`,
4:`{// steel plates with a raised tread, bolted down; rust wherever no tyre goes
   vec2 t=vec2(p.x+p.y,p.x-p.y)*.7071/.052;vec2 c=floor(t),f=fract(t)-.5;float od=mod(c.x+c.y,2.);vec2 e=od>.5?f:f.yx;float w=max(dv.x,dv.y),far=smoothstep(.008,.034,w);float bar=(1.-smoothstep(.10,.17,abs(e.x)))*(1.-smoothstep(.30,.42,abs(e.y)))*(1.-far);
   float ru=smoothstep(.42,.74,n1*.45+n2*.35+.30*(1.-wt)-.06+.2*n3);a=mix(vec3(.120,.125,.130),vec3(.112,.066,.040),ru*.80)*(.78+.36*n2);a=mix(a,vec3(.26,.265,.27),wt*.50);a*=1.+.30*bar;relie+=.0030*bar;ro=mix(.40,.86,ru)-.10*wt;
   float pn_=${PANEL.toFixed(2)},u=mod(s,pn_),jw=max(dv.y,.014),jt=1.-smoothstep(jw*.7,jw*1.6,min(u,pn_-u));float sm=1.-smoothstep(max(dv.x,.010)*.7,max(dv.x,.010)*1.6,min(abs(ad-1.02),abs(ad-2.06)));a*=1.-.86*max(jt,sm*.8);relie-=.006*max(jt,sm);
   vec2 bo=vec2(abs(ad-1.54)-.34,min(u,pn_-u)-.11);float bl=1.-smoothstep(.020,.032+w,length(bo));a=mix(a,vec3(.20),bl*.8*(1.-far));q=vec3(.5,.5,.6);grain=.4;paint=0.;}`,
6:`{// granite slabs laid a hundred years ago: rows across the street, no two stones the same length, corners worn round, moss in the joints
   float r_=floor(s/${F(ROW)}),fy=s-(r_+.5)*${F(ROW)},x=(d+9.)/.86+h21(vec2(r_,1.7)),k=floor(x+.5),jo=(h21(vec2(k,r_))-.5)*.42,dx=(x-k-jo)*.86;float id=dx>0.?k:k-1.,t0=h21(vec2(id,r_*1.31+3.)),t1=h21(vec2(id*2.3+1.,r_)),t2=h21(vec2(id+7.,r_*.71));
   float ex=abs(dx),ey=${F(ROW/2)}-abs(fy),e=min(ex,ey)-.006*vns(p*13.),w=max(dv.x,dv.y);float jt=1.-smoothstep(.008,.017+w*.9,e),rd=1.-smoothstep(.0,.055,e);jt*=1.-smoothstep(.10,.55,w);
   vec3 cc=texture(uA,vec3(p/1.7+t0*3.,0.)).rgb;q=texture(uN,vec3(p/1.7+t0*3.,0.)).rgb;float sp=vns(p*83.)*closeUp;
   a=mix(cc,vec3(dot(cc,vec3(.33))),.55)*mix(vec3(.60,.605,.61),vec3(.98,.93,.84),t0)*(.62+.52*t1)*(.86+.28*n2)*(1.+.34*(sp-.4*closeUp));a=mix(a,a*vec3(.72,.70,.66),wt*.42);a*=1.-.30*sk;
   a=mix(a,mix(vec3(.018,.019,.016),vec3(.040,.060,.016),smoothstep(.35,.7,n1*.6+n3*.4)),jt*.92);float mo=smoothstep(.62,.95,smoothstep(hw-1.2,hw,ad)*.8+n2*.42)*(1.-lay);a=mix(a,vec3(.050,.070,.022)*(.7+.6*n3),mo*.6);
   relie-=.007*max(jt,rd*.55);tilt+=(vec2(t1,t2)-.5)*.062*(1.-smoothstep(30.,80.,vZ));ro=mix(.60,.72,t2)-.17*wt+.22*jt;grain=.55;paint=0.;}`,
7:`{// two rails that cross the road at a slant, planks between and beside them, each rail with its dark groove
   float ln=length(vec2(1.,SLNT)),x=(s-SLNT*d-MIDS)/ln,y=(d+SLNT*s)/ln,ax=abs(x),w=max(dv.x,dv.y);float in_=smoothstep(1.32,1.29-w,ax);
   float pk=floor((x+4.)/.205),py=y+h21(vec2(pk,2.))*2.4,pe=min(fract((x+4.)/.205),1.-fract((x+4.)/.205))*.205,pb=min(mod(py,2.4),2.4-mod(py,2.4));float g1=vns(vec2(x*46.,y*2.1+pk*7.)),g2=vns(vec2(x*15.,y*.8+pk*3.)),tn=h21(vec2(pk,floor(py/2.4)));
   vec3 wd=mix(vec3(.052,.041,.033),vec3(.135,.112,.090),g2*.5+g1*.32+.16*tn)*(.72+.45*tn);wd*=1.-.75*(1.-smoothstep(.004,.012+w*.7,min(pe,pb)));vec2 bo=vec2(abs(pe-.10),abs(mod(py,1.2)-.6));wd=mix(wd,vec3(.16,.085,.045),(1.-smoothstep(.012,.018+w,length(bo)))*(1.-smoothstep(.02,.05,w)));
   float ra=abs(ax-${F(GAUGE)}),st=1.-smoothstep(.030,.034+w*.6,ra),gv=(1.-smoothstep(.024,.030+w*.6,abs(ax-${F(GAUGE-.064)})))*(1.-st);
   a=mix(a*.82,wd,in_);a=mix(a,vec3(.008),gv);a=mix(a,mix(vec3(.17,.10,.062),vec3(.40,.395,.39),smoothstep(.026,.012,ra)),st);ro=mix(ro,mix(.80,.34,st),in_);q=mix(q,vec3(.5,.5,.6),in_);grain=mix(1.,.5,in_);relie+=.010*st-.020*gv;paint=1.-in_;}`,
9:`{// the hill under it is always moving: the tarmac lies in waves, torn across, patched, pale mudstone showing in the cracks
   float en=smoothstep(0.,9.,kw);float h_=.040*sin(s*.86+d*.32+.6)+.024*sin(s*1.57-d*.55)+.010*sin(s*3.3+d*1.2);vec2 g_=vec2(.0128*cos(s*.86+d*.32+.6)-.0132*cos(s*1.57-d*.55)+.012*cos(s*3.3+d*1.2),.0344*cos(s*.86+d*.32+.6)+.0377*cos(s*1.57-d*.55)+.033*cos(s*3.3+d*1.2));
   tilt+=g_*en*1.9;float w=max(dv.x,dv.y);vec2 cp=p*1.9+vec2(vns(p*2.7),vns(p*2.7+9.))*.8;vec2 ci=floor(cp);float m1=9.,m2=9.;for(int j=0;j<9;j++){vec2 o=vec2(float(j%3)-1.,float(j/3)-1.),c=ci+o;vec2 k=c+vec2(h21(c),h21(c+17.3));float r=dot(cp-k,cp-k);if(r<m1){m2=m1;m1=r;}else if(r<m2)m2=r;}
   float ek=(sqrt(m2)-sqrt(m1))/1.9,net=(1.-smoothstep(.006,.020+w*.7,ek))*smoothstep(.34,.60,n1*.62+.38*vns(p*.43+4.)+.10*en)*(1.-smoothstep(.03,.14,w));
   float tx=s+.34*sin(d*1.3+2.)+.55*(vns(vec2(d*.8,floor(s/5.7)))-.5),tr=abs(mod(tx+1.9,5.7)-2.85),big=(1.-smoothstep(.018,.045+w,tr-.030*n3))*step(.30,h21(vec2(floor((tx+1.9)/5.7),5.)));
   vec3 mud=vec3(.335,.318,.276)*(.72+.45*n2);a*=mix(1.,.78+.40*smoothstep(-.05,.05,h_),en);a=mix(a,mud,sat(smoothstep(-.012,-.062,h_)*.52*(.5+.8*n2)*en));float cr=max(net*.85,big)*en;a=mix(a,mix(vec3(.012),mud*.62,smoothstep(.35,.75,n3)),cr*.94);a=mix(a,vec3(.020,.020,.021),smoothstep(.10,.055,abs(tr-.17))*.55*step(.45,h21(vec2(floor((tx+1.9)/5.7),8.)))*en);
   relie-=.012*cr;ro=mix(ro,.90,.6*en);grain=1.15;paint=1.-.55*en*smoothstep(.3,.6,n2)-cr*.4;}`,
15:`{// raised white bars, meant to shake the drifters awake: eight in a row, then a breath
   float u=mod(s,3.6),b=fract(s/.30)*.30,bw=max(dv.y,.004),far=smoothstep(.05,.24,dv.y);float in_=step(u,2.40)*smoothstep(hw-.50,hw-.55,ad)*smoothstep(.27,.31,ad);float br=mix(smoothstep(-bw,bw,b-.004)*smoothstep(bw,-bw,b-.108),.36,far)*in_;
   float we=smoothstep(.20,.42,.55*n2+.45*n3+.18-.24*wt*n1);vec3 wp=vec3(.60,.60,.575)*(.74+.34*n3)*(1.-.42*wt)*(1.-.62*sk);a=mix(a,wp,br*we*.95);ro=mix(ro,.56,br*we);relie+=.0062*br*(1.-far);grain=1.-.5*br;}`,
19:`{// the summer has boiled the tar out: black, smooth, blind in the wheel tracks
   float k=smoothstep(.22,.62,.42*n1+.34*n2+.42*wt+.05);a=mix(a,vec3(.0125,.0130,.0145)*(.7+.6*n2),k*.88);ro=mix(ro,.36+.10*n3,k);grain=1.-.72*k;paint=1.-.5*k;}`,
};
BASES[5]=BASES[1];
/** what lies on top. k: how much of it lies here, 0..1; PIECE: the piece's own number, for the colours */
const COVERS={
3:`{// crushed stone on the fresh debris: two pressed tracks, loose stones between them and along the edges
   vec2 p2=vec2(p.x*.80-p.y*.60,p.x*.60+p.y*.80);vec3 g0=texture(uA,vec3(p/2.1,SCREE)).rgb,g1=texture(uA,vec3(p2/6.7+.3,SCREE)).rgb;vec3 qg=mix(texture(uN,vec3(p/2.1,SCREE)).rgb,texture(uN,vec3(p2/6.7+.3,SCREE)).rgb,.30);float tr=(exp(-pow((ad-1.35)/.46,2.))+.55*exp(-pow((ad-3.4)/.55,2.)))*(1.-lay)*TRK;tr*=.62+.5*n1;
   vec3 b=mix(g0,g1,.34)*mix(vec3(.50,.485,.455),vec3(.74,.70,.62),n1);vec3 du=vec3(.150,.132,.104)*(.80+.34*n2)*(.88+.26*vns(p*31.));b=mix(b,du,sat(tr*.88+.16*n2));b*=1.-.34*smoothstep(.50,.80,n1*.5+n2*.5)*(1.-tr);float lo_=vns(vec2(p.x*1.1,p.y*.16));b*=(.86+.28*lo_)*HUE;
   {float w=max(dv.x,dv.y),nr=1.-smoothstep(.03,.16,w);if(nr>.01)for(int j=0;j<2;j++){float sz=j==0?.42:.20;vec2 g=p/sz+float(j)*5.3+vns(p*.7)*.6,c=floor(g),f=fract(g)-.5;float r0=h21(c+float(j)*2.9);if(r0>(.30+.34*k)*(1.-.75*sat(tr)))continue;f-=(vec2(h21(c+1.3),h21(c+8.1))-.5)*.40;float an=h21(c+4.)*6.28;vec2 f2=vec2(f.x*cos(an)-f.y*sin(an),f.x*sin(an)+f.y*cos(an))*vec2(1.,1.25+.8*h21(c+6.));vec2 a2=abs(f2);float rr=max(a2.x+.42*a2.y,.38*a2.x+.96*a2.y)+.13*(vns(f2*7.+r0*50.)-.5),R=.12+.13*h21(c+3.),m=1.-smoothstep(R*.86,R,rr);b*=1.-.34*nr*(1.-smoothstep(R,R*1.7,rr))*(1.-m);b=mix(b,mix(vec3(.105,.101,.094),vec3(.255,.245,.222),h21(c+7.))*HUE*(.62+.38*vns(p*23.)+.34*vns(p*61.)),m*nr*.94);tilt-=f*sz*5.6*smoothstep(R*.25,R,rr)*m*nr;}}
   float k1=smoothstep(.34,.60,k+(vns(p*9.)-.5)*.62*(1.-smoothstep(.02,.12,max(dv.x,dv.y))));a=mix(a,b,k1);a*=1.-.35*k*(1.-k1);q=mix(q,qg,k1);ro=mix(ro,.96,k1);grain=mix(grain,mix(2.7,1.0,sat(tr*1.1)),k1);relie=mix(relie,.012*(g0.g-.3)-.020*tr,k1);paint*=1.-k1;loose=max(loose,k1);}`,
8:`{// moss: a dark pelt that never dries. Thick along the edge, worn through where a wheel has been, wet black tarmac round every tuft
   float w=max(dv.x,dv.y),nr=1.-smoothstep(.01,.07,w),b0=vns(p*.9+3.),b1=vns(p*3.9),b2=vns(p*11.+3.),b3=vns(p*37.);vec2 e=vec2(.045,0.);vec2 gb=vec2(vns((p+e)*11.+3.),vns((p+e.yx)*11.+3.))-b2,ga=vec2(vns((p+e*2.)*3.9),vns((p+e.yx*2.)*3.9))-b1;
   float k0=k*(1.-.30*wt*(.4+n1)),k1=smoothstep(.40,.60,k0+(b1-.5)*.62+(b2-.5)*.34+(b0-.5)*.42-.03),rim=smoothstep(.04,.45,k)*(1.-k1);
   vec3 tx_=texture(uA,vec3(p/1.3,2.)).rgb,m0=mix(vec3(.0125,.0235,.0065),vec3(.040,.063,.0135),b2*.55+b1*.35+.05);m0=mix(m0,vec3(.088,.108,.022),smoothstep(.60,.95,b3*.55*nr+b2*.45+.16*(1.-nr))*.60);m0*=(.80+.92*b0)*mix(1.,dot(tx_,vec3(.33))*6.5,.45);
   a*=1.-.58*rim;ro=mix(ro,.58,rim*.7);a=mix(a,m0,k1);ro=mix(ro,.96,k1);tilt-=(gb*3.4*nr+ga*1.7)*k1;q=mix(q,vec3(.5,.5,.9),k1*.6);grain=mix(grain,.6,k1);relie+=.014*k1*(b1*.6+b2*.4);paint*=1.-.94*k1;}`,
10:`{// grey mudstone that ran down as soup: lobes and hollows, still wet where it lies deep, dried and split along its edge, ploughed by the last wheels
   float w=max(dv.x,dv.y),nr=1.-smoothstep(.02,.14,w);vec2 fp=vec2(d*.85+s*.22,s*.95-d*.30);float f1=vns(fp),f2=vns(fp*2.9+f1*1.6),f3=vns(p*8.3);vec2 e=vec2(.07,0.);vec2 g1=vec2(vns(fp+e.xy*1.6),vns(fp+e.yx*1.6))-f1,g2=vec2(vns((fp+e.xy)*2.9+f1*1.6),vns((fp+e.yx)*2.9+f1*1.6))-f2,g3=vec2(vns((p+e.xy*.35)*8.3),vns((p+e.yx*.35)*8.3))-f3;
   float k1=smoothstep(.30,.40,k+(n2-.5)*.24+(f3-.5)*.14),lip=smoothstep(.16,.32,k+(n2-.5)*.24)*(1.-k1),in_=smoothstep(.40,.95,k),h_=f1*.52+f2*.33+f3*.15;float rx=abs(abs(d+1.7+.30*sin(s*.23)+.12*sin(s*.9))-.76),rt=(1.-smoothstep(.10,.15,rx))*in_,sh_=(smoothstep(.10,.15,rx)-smoothstep(.18,.27,rx))*in_;
   float wetk=sat(smoothstep(.60,.36,h_)*in_*1.1+.75*rt-.3*sh_);vec3 dr=texture(uA,vec3(p/1.7,13.)).rgb,qd=texture(uN,vec3(p/1.7,13.)).rgb;vec3 b=mix(mix(dr*vec3(.92,.87,.75),vec3(.262,.247,.207),in_*.80),vec3(.082,.076,.063),wetk)*(.72+.52*h_);
   a*=1.-.62*lip;a=mix(a,b,k1);q=mix(q,mix(qd,vec3(.5,.5,.5),max(in_*.8,wetk)),k1);ro=mix(ro,mix(.93,.36+.20*f3,wetk),k1);grain=mix(grain,mix(1.2,.3,in_),k1);tilt+=(g1*1.9+g2*2.4+g3*2.2*nr)*k1*mix(.5,1.,in_)*(1.-.5*rt);relie+=k1*(.014*f2-.045*rt+.022*sh_)*nr+.02*smoothstep(.26,.44,k);paint*=1.-k1;loose=max(loose,k1*.6);}`,
11:`{// powder: drifts along the edges and the middle, blown thin where the wheels go, tarmac showing through
   float rp=vns(vec2(d*2.2+s*.4,s*5.5)),dn=smoothstep(.10,.74,.40+.34*n1+.26*n2-.40*wt*(.55+.75*n3)+.36*smoothstep(hw-1.9,hw-.2,ad)+.20*exp(-d*d*2.4));float k1=k*dn;vec3 pw_=PALE*(.80+.26*n2)*(.93+.14*rp);a=mix(a,pw_,k1*.94);ro=mix(ro,.98,k1);grain=mix(grain,.35,k1);relie+=.006*k1*rp;paint*=1.-.90*k1;loose=max(loose,k1*.8);}`,
12:`{// hail: glass marbles that have not melted yet, heaped up along the middle and both edges, slush where the cars go
   float w=max(dv.x,dv.y),nr=1.-smoothstep(.0035,.0125,w),b1=vns(p*3.1),b2=vns(p*9.7),b3=vns(p*27.);float th=sat(k*1.10+(n2-.5)*.30+(b1-.5)*.36+(b2-.5)*.20),full=smoothstep(.34,.66,th);vec2 g=p/.034,c=floor(g),f=fract(g)-.5;f-=(vec2(h21(c),h21(c+5.7))-.5)*.30;float rr=.36+.12*h21(c+2.2),dd=dot(f,f)/(rr*rr),bl=1.-smoothstep(.70,1.05,dd),on=step(h21(c+9.1),smoothstep(.10,.60,th));
   float kk=mix(max(full,smoothstep(.12,.60,th)*.55),max(full,on*bl),nr);vec3 ice=mix(vec3(.47,.53,.60),vec3(.80,.84,.89),mix(.55+.40*b2,.30+.80*sqrt(max(0.,1.-dd))*bl+.15*b2,nr))*(.80+.26*b1);ice=mix(ice,ice*vec3(.78,.76,.72),smoothstep(.62,.9,b3)*.5*(1.-nr)+.16*b1);
   float sl=smoothstep(.0,.30,k)*(1.-kk);a*=1.-.46*sl;ro=mix(ro,.50,sl*.7);a=mix(a,ice,kk);ro=mix(ro,.60,kk);vec2 e=vec2(.05,0.);tilt-=f*.95*bl*on*nr*kk+vec2(vns((p+e)*9.7)-b2,vns((p+e.yx)*9.7)-b2)*2.2*full;q=mix(q,vec3(.5,.5,.5),kk);grain=mix(grain,.2,kk);relie+=.018*full;paint*=1.-kk;loose=max(loose,kk*.7);}`,
13:`{// a spring that runs over the road, summer and winter; frozen when it snows
   float al=smoothstep(.02,.30,k)*(1.-smoothstep(.40,.75,k));a=mix(a,mix(vec3(.026,.036,.012),vec3(.060,.070,.022),n2),al*(.10+.52*smoothstep(hw-2.4,hw-.3,ad))*(1.-uSnow));/* slime only where no tyre goes */float k1=smoothstep(.10,.55,k+(n2-.5)*.18);
   if(uSnow<.5)water=max(water,k1*.58);else{float cr=abs(vns(p*1.3+vec2(vns(p*3.),0.)*.7)*2.-1.),ck=(1.-smoothstep(.0,.035,cr))*step(.35,n1);vec3 ic=mix(vec3(.24,.31,.36),vec3(.56,.64,.69),n1*.5+n2*.35)*(.9+.2*n3);a=mix(a,mix(ic,vec3(.82,.88,.92),ck*.7+.55*al),k1*.86);ro=mix(ro,.24+.22*n2+.4*al,k1);grain=mix(grain,.12,k1);q=mix(q,vec3(.5,.5,.3),k1);paint*=1.-.7*k1;ice_=k1;}}`,
16:`{// a carpet of leaves, blown into drifts, thin where the cars run
   vec2 r1=vec2(p.x*.82-p.y*.57,p.x*.57+p.y*.82);float fz=smoothstep(14.,55.,vZ),dr_=vns(p*vec2(.8,.35)+2.),h1=vns(p*1.1+vec2(3.,7.)),h2=vns(p*2.7);vec3 l1=mix(texture(uA,vec3(p/1.35,1.)).rgb,textureLod(uA,vec3(p/1.35,1.),6.).rgb*(.72+.56*n3),fz),l2=mix(texture(uA,vec3(r1/1.05+.37,1.)).rgb,textureLod(uA,vec3(r1/1.05,1.),6.).rgb*(.70+.6*n2),fz);vec3 ln=texture(uN,vec3(p/1.35,1.)).rgb;
   float t=smoothstep(.35,.65,h2);vec3 b=mix(l1,l2,t);float lum=dot(b,vec3(.35,.45,.20));vec3 tone=LEAF;b=mix(b*tone*1.9,tone*lum*2.6,LEAFK)*(.74+.44*dr_);float fine=vns(p*19.)*.6+vns(p*47.)*.4,k1=smoothstep(.30,.62,k+(fine-.5)*.95*(1.-.7*fz)+(n2-.5)*.28);
   a*=1.-.26*smoothstep(.05,.35,k)*(1.-k1);a=mix(a,b,k1);q=mix(q,ln,k1);ro=mix(ro,.80,k1);grain=mix(grain,2.0,k1);relie+=.014*k1*(lum*2.-.3);paint*=1.-k1;loose=max(loose,k1*.5);}`,
17:`{// river sand off the back of a lorry: heaped, rippled, cut by the last wheels, grit scattered far out over the tarmac
   float w=max(dv.x,dv.y),nr=1.-smoothstep(.006,.045,w),b1=vns(p*2.3),b2=vns(p*7.9),b3=vns(p*43.),rp=vns(vec2(d*1.3+s*.55+b1*.8,s*5.2+b1*2.)),k1=smoothstep(.34,.56,k+(b1-.5)*.46+(b2-.5)*.26+(b3-.5)*.34*nr);
   float rx=abs(abs(d-2.05-.22*sin(s*.21)-.10*sin(s*.8))-.76),rt=(1.-smoothstep(.09,.16,rx)),sh_=smoothstep(.09,.16,rx)-smoothstep(.17,.28,rx);vec3 b=mix(vec3(.128,.104,.071),vec3(.300,.250,.178),b1*.30+b2*.24+rp*.30)*(.70+.60*mix(.5,b3,nr));b=mix(b,b*vec3(.55,.54,.53),rt*.8);b*=1.+.22*sh_;b=mix(b,vec3(.052,.048,.042),smoothstep(.80,.90,vns(p*31.+7.))*nr*.8);
   float gr=smoothstep(.62,.80,b3*.7+k*.5)*smoothstep(.02,.40,k)*(1.-k1)*nr;a=mix(a,b,max(k1,gr*.8));a=mix(a,a*vec3(1.05,.98,.86),.5*smoothstep(.03,.40,k)*(1.-k1));ro=mix(ro,.97,k1);vec2 e=vec2(.06,0.);tilt+=vec2(vns((p+e)*7.9)-b2,vns((p+e.yx)*7.9)-b2)*1.9*k1*nr+vec2(0.,(rp-.5)*.30)*k1*nr*(1.-rt);q=mix(q,vec3(.5,.5,.9),k1);grain=mix(grain,.9,k1);relie+=k1*(.012+.010*rp-.026*rt+.016*sh_);paint*=1.-k1;loose=max(loose,k1);}`,
18:`{// oil: black and wet, with the colours of a soap bubble only where the film runs thin
   float k1=smoothstep(.14,.46,k+(n2-.5)*.34+(n3-.5)*.12),b1=vns(p*1.6),th=k*1.5+n1*1.3+b1*1.1+vns(p*4.1)*.4,thin=smoothstep(.10,.34,k)*(1.-smoothstep(.40,.95,k+(b1-.5)*.7));vec3 ir=.5+.5*cos(6.28318*(th+vec3(0.,.33,.67)));float gz=1.-abs(dot(normalize(cameraPosition-vW),normalize(vN)));ir=mix(vec3(dot(ir,vec3(.33))),ir,.62);
   a=mix(a,vec3(.0078,.0078,.0084)*(.8+.5*n2),k1*.93);a+=ir*(.020+.125*gz*gz)*thin*(.35+.65*n2)+ir*.0075*k1;ro=mix(ro,.20+.10*n3,k1);grain=mix(grain,.20,k1);paint*=1.-.80*k1;}`,
20:`{// the sea has been here: dark wet stone and lace that runs back to the wall. uTide: how much is left, and how long ago it came
   float w0=uTide.x,k1=k*smoothstep(0.,.18,w0);water=max(water,k1*w0*.72);float run=uTide.y*.55;vec2 fp=vec2(d*.83+s*.62-run*1.7,s*.83-d*.62-run*1.3);fp+=vec2(vns(fp*.83+3.),vns(fp.yx*.83+17.))*1.5+vec2(vns(fp*2.3+5.),vns(fp.yx*2.3+29.))*.42;float c1=abs(vns(fp*1.3)*2.-1.),c2=abs(vns(fp*3.1+4.)*2.-1.),c3=abs(vns(fp*7.7+9.)*2.-1.);float lace=smoothstep(.34,.0,c1)*.55+smoothstep(.30,.0,c2)*.40+smoothstep(.34,.0,c3)*.24;float fr=smoothstep(.12,.95,w0+(n1-.5)*.5);foam=max(foam,k1*sat(lace*1.5*fr+smoothstep(.80,1.,w0)*.55)*w0);}`,
21:`{// persimmons off the back of a farmer's truck: some whole, most of them under a wheel by now
   float w=max(dv.x,dv.y),nr=1.-smoothstep(.018,.085,w),tot=0.,wet_=0.,sh_=0.;vec3 col=vec3(0.);for(int j=0;j<3;j++){float sz=j==0?.62:j==1?.39:.31;vec2 g=p/sz+float(j)*4.7,c=floor(g),f=fract(g)-.5;float r0=h21(c+float(j)*3.1);if(r0>k*(j==0?.62:j==1?.50:.55))continue;f-=(vec2(h21(c+1.3),h21(c+8.1))-.5)*.44;f*=sz;float rr=length(f);bool whole=j==2;
    float nz=vns(f*31.+c*3.7)-.5,n5=vns(f*74.+c*1.9)-.5,R=whole?.041:.062+.040*h21(c+6.),e=whole?rr:rr*(1.+.10*h21(c+2.7))+nz*.055+n5*.020,m=1.-smoothstep(R*.90-w*.4,R+w*.4,e);vec3 skn=mix(vec3(.74,.175,.012),vec3(.86,.29,.022),h21(c+2.));
    if(whole){float hi=sqrt(max(0.,1.-rr*rr/(R*R)));skn*=.34+.80*hi;skn=mix(skn,vec3(.045,.060,.018),(1.-smoothstep(.010,.014,rr))*.9);tilt-=f/R*.8*m*nr;sh_=max(sh_,(1.-smoothstep(R,R*1.7,length(f-vec2(.012,.012))))*.6);}
    else{float pl=smoothstep(R*.95,R*.25,e);skn=mix(vec3(.36,.075,.008),mix(vec3(.60,.17,.018),vec3(.74,.33,.05),n5+.5),pl);float jc=1.-smoothstep(R,R*1.9,e);wet_=max(wet_,max(m,jc*.8));a=mix(a,a*vec3(.72,.46,.30),jc*.75*nr);}
    col=mix(col,skn,m);tot=max(tot,m);}
   float av=k*.075*(1.-nr);a*=1.-sh_*(1.-tot)*nr;a=mix(a,col,tot*nr);a=mix(a,vec3(.42,.12,.014),av);ro=mix(ro,.33,wet_*nr*.85);ro=mix(ro,.42,tot*nr*.6);grain=mix(grain,.4,tot);paint*=1.-tot*.9*nr;}`,
};
COVERS[22]=`{// the line that every wheel has taken for a hundred years: the same stones, their faces ground glassy and black with rubber, corners gone, joints packed
   float k1=smoothstep(.14,.52,k+(n1-.5)*.22+(n3-.5)*.10),st=vns(vec2(d*11.,s*.45)),st2=vns(vec2(d*27.+4.,s*1.1));vec3 b=mix(vec3(dot(a,vec3(.33))),a,.60)*vec3(.30,.312,.335)*(.80+.40*n2)*(.82+.36*st);
   float gz=1.-abs(dot(normalize(cameraPosition-vW),normalize(vN)));gz*=gz*gz;b+=vec3(.27,.285,.31)*gz*gz*(.45+.75*st)*(.75+.5*n2);// seen from low down it shines, from above it is black
   a=mix(a,b,k1*.94);ro=mix(ro,.25+.09*n3+.08*st2,k1);grain=mix(grain,.06,k1);tilt*=1.-.72*k1;relie*=1.-.62*k1;}`;
COVERS[14]=COVERS[13];COVERS[23]='if(uFrost>.5)'+COVERS[13];
/** cover of one piece at this pixel: metres inside its edge, softened by noise */
const NOISE={3:[1.5,.5,.55],8:[1.1,.5,.65],10:[1.2,.4,.60],11:[1.6,.4,1.5],12:[.55,.25,.42],13:[1.3,.35,.75],14:[1.3,.35,.75],23:[1.2,.40,.70],16:[.75,.35,.50],17:[1.1,.5,.65],18:[.8,.3,.42],20:[1.4,.4,1.2],21:[.8,.3,.70],22:[.5,.22,.42]};
export const LEAFS={bh:['mix(mix(vec3(.62,.070,.022),vec3(.78,.235,.030),smoothstep(.30,.62,h1)),vec3(.86,.50,.060),smoothstep(.66,.90,h2*.6+dr_*.4))','.62'],def:['mix(vec3(.72,.50,.24),vec3(.86,.68,.30),h1)','.30']};
export const PALES={mn:'vec3(.440,.418,.362)',sh:'vec3(.560,.553,.530)',def:'vec3(.56,.54,.49)'};
/** opt.land: which landscape, for the colours; opt.scree: place of the picture of crushed stone in the stack */
export function paving(pieces,opt={}){
 if(!pieces||!pieces.length)return null;
 const B=[],C=[],used=new Set(),land=opt.land||'def';
 for(const[a,b,name,lo,hi,sl]of pieces){const S=SURFACE[name],k=S.k,o=lo&&typeof lo==='object'?lo:null;
  if(BASE.has(k)){// clean edges
   const side=o||lo===undefined||lo===null?'':`${lo>-9?`&&d>${F(lo)}`:''}${hi<9?`&&d<${F(hi)}`:''}`,s0=sl?`(s-(${F(sl)})*d)`:'s';used.add(k);
   B.push(`{float u=min(${s0}-${F(a)},${F(b)}-${s0});if(u>0.${side}){kd=${k};kw=u;}}`);
   if(k===5)C.push(`if(s>${F(a-2)}&&s<${F(b+70)}){float u=min(s-${F(a)},${F(b)}-s);water=max(water,smoothstep(-.4,2.6,u+wob*1.9-.7));if(s>${F(b)})damp=max(damp,exp(-(s-${F(b)})/21.)*(exp(-pow((abs(d)-1.15)/.55,2.))*.8+.2));}`);
   if(k===7)used.rail=[sl||0,(a+b)/2];
   continue;}
 if(k===23)used.frost=1;const[na,nb,fe]=NOISE[k],m=(a+b)/2,h=(b-a)/2;let v;
  if(o&&o.on)v=`float x_=(s-${F(m)})/${F(h)},v=${F(o.w)}*sqrt(max(0.,1.-x_*x_*x_*x_))-abs(d-${trailGL(o.on)});`;
  else if(o&&o.off)v=`float v=min(abs(d-${trailGL(o.off)})-${F(o.w)},u+.6);`;
  else if(lo!==undefined&&lo!==null){const l=lo<=-9,r=hi>=9;v=`float x_=(s-${F(m)})/${F(h)},w_=sqrt(max(0.,1.-x_*x_*x_*x_));`+(l?`float v=-${F(RW)}+${F(hi+RW)}*w_-d;`:r?`float v=d-(${F(RW)}-${F(RW-lo)}*w_);`:`float v=${F((hi-lo)/2)}*w_-abs(d-(${F((lo+hi)/2)}));`);}
  else if(S.rut)v=`float v=min(abs(abs(d)-${F(RUT.m)})-${F(RUT.w)},u);`;
  else v='float v=u;';
  const part=!!(o&&o.on)||!o&&lo!==undefined&&lo!==null,L=LEAFS[land]||LEAFS.def,body=(COVERS[k]).replace(/SCREE/g,`${opt.scree||13}.`).replace(/PALE/g,PALES[land]||PALES.def).replace(/LEAFK/g,L[1]).replace(/LEAF/g,L[0]).replace(/TRK/g,part?'.25':'1.').replace(/HUE/g,land==='sh'?'vec3(1.22,1.24,1.27)':land==='hh'?'vec3(.92,.95,1.02)':'vec3(1.)');
  C.push(`if(s>${F(a-1.2)}&&s<${F(b+1.2)}&&lay<.5){float u=min(s-${F(a)},${F(b)}-s);${v}float k=cov(v,wob*${F(na)}+wo2*${F(nb)},${F(fe)});${part?'':`k*=smoothstep(-.8,1.2,u+wob*1.6);`}if(k>.004)${body}}`);
  if(SURFACE[name].soak&&!part)C.push(`if(s>${F(b)}&&s<${F(b+60)})damp=max(damp,.8*exp(-(s-${F(b)})/19.)*(exp(-pow((abs(d)-1.15)/.55,2.))*.8+.2));`);}
 const rail=used.rail||[0,0];
 const chain=[...used].map(k=>[k,BASES[k].replace(/SLNT/g,`(${F(rail[0])})`).replace(/MIDS/g,F(rail[1])).replace(/&&SIDE/g,'')]);
 // concrete is shared by the rings and the ford
 let base='';const seen=new Set();for(const[k,code]of chain){if(k===5&&used.has(1))continue;const cond=k===1&&used.has(5)?'kd==1||kd==5':`kd==${k}`;base+=(base?'\n  else ':'  ')+`if(${cond})`+code;seen.add(k);}
 return{head:HEAD+(used.frost?'uniform float uFrost;\n':''),
  body:`
  int kd=0;float kw=99.,water=0.,damp=0.,paint=1.,grain=1.,relie=0.,foam=0.,loose=0.,ice_=0.;vec2 tilt=vec2(0.);float wob=vns(vec2(d*.9,s*.31))-.5,wo2=vns(vec2(d*4.1,s*2.3))-.5;
  ${B.join('\n  ')}
  if(lay>.5)kd=kd==2?0:kd;
${base}
  ${C.join('\n  ')}
  if(damp>.01)a*=1.-.30*damp;
`};}
