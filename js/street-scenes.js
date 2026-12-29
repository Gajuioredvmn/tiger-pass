// Short pieces of acting, shared by the shopping streets. Make a small
// strip of keys at load time. The vertex shader interpolates them at
// display rate, even when the decision clock only ticks a few times / s.
// Eyes, chin, weight, rib cage, right and left shoulder/elbow pairs,
// upper arm opening, speech, expression, side lean. Angles in radians.
const SAMPLES=49
export const beats={}
const rows=[null],limits=[1,.55,.26,.41,.64,1.25,.64,1.25,.27,1,1,.14]
function action(key,seconds,keyframe){
 beats[key]={id:rows.length,seconds}
 rows.push(keyframe)
}
function smooth(t){return t<=0?0:t>=1?1:t*t*(3-2*t)}
function pose(fn,t){
 const arc=(a,b,c,d)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c))
 const eyes=arc(.022,.127,.666,.878)
 const set=arc(.042,.191,.247,.373)
 const hold=arc(.142,.316,.646,.918)
 const lead=arc(.08,.216,.702,.97)
 const follow=arc(.408,.553,.756,.976)
 const back=arc(.674,.771,.845,.99)
 const tap=arc(.234,.338,.362,.471)+.57*arc(.417,.51,.54,.662)
 return fn(arc,eyes,set,hold,lead,follow,back,tap)
}
export function actingStrip(){
 const height=rows.length*3,data=new Uint8Array(SAMPLES*height*4)
 data.fill(128)
 for(let row=1;row<rows.length;row++)for(let j=0;j<SAMPLES;j++){
  const a=pose(rows[row],j/(SAMPLES-1))
  for(let k=0;k<12;k++){
   const v=Math.max(-1,Math.min(1,(a[k]||0)/limits[k]))
   data[((3*row+(k>>2))*SAMPLES+j)*4+(k&3)]=128+Math.round(v*127)
  }
 }
 return {data,width:SAMPLES,height}
}

// A glance lands before the shoulders; even silent responses have a
// change of weight, an accent and a release. Aims are chosen on site.
action('street',3.5,(a,e,s,h,l,f,b)=>[
 e-.52*f,-.09*s+.054*f,.025*s-.034*h,.194*l-.108*f,
 .053*s,.093*h,-.047*h,.075*f,.048*h,0,.33*b,.057*h-.026*b])
action('find',2.9,(a,e,s,h,l,f,b)=>[
 e-.31*b,-.164*h+.063*f,.074*s-.086*f,.34*l-.071*b,
 -.05*s,.14*h,.061*h,.093*f,0,0,.48*s,.058*f])
action('wait',4.6,(a,e,s,h,l,f,b)=>[
 .43*e-.51*b,.13*s-.072*f,-.023*h+.046*f,.15*l-.12*b,
 .04*h,.096*s,.015*f,.081*f,.04*s,0,0,-.059*s+.078*f])
action('breathe',3.9,(a,e,s,h,l,f,b)=>[
 .196*e,.082*s-.097*h+.052*b,-.064*s+.081*h-.05*b,.083*f,
 -.057*h,.11*f,-.067*h,.074*s,.071*h,0,.15*b,.038*f])
action('lookDown',2.2,(a,e,s,h,l,f,b)=>[
 .32*e,.28*l+.096*s,-.132*h+.035*b,.101*h,
 .093*l,.25*f,.033*f,.144*l,0,0,.16*e,.047*f])
action('listen',2.8,(a,e,s,h,l,f,b,t)=>[
 e,.14*t-.056*s,-.076*h+.012*b,.25*l,
 0,.039*h,.027*h,.081*h,0,0,.32*e+.4*t,.047*h])
action('speak',2.8,(a,e,s,h,l,f,b,t)=>[
 e,.11*s-.048*h+.078*b,.032*s-.074*h,.206*l,
 .16*h,.43*h+.19*t,.071*s,.18*f,.072*h,.82*t+.36*f,.52*h,.022*s-.043*f])
action('chuckle',2.3,(a,e,s,h,l,f,b,t)=>[
 .81*e,.082*s-.13*h+.085*t+.052*b,.093*h-.062*t,.123*l,
 .035*s,.186*h,.058*h,.114*t,.06*h,.89*t,.99*l,.034*h])
action('thanks',1.83,(a,e,s,h,l,f,b,t)=>[
 e,-.031*s+.203*h-.064*f,.032*s-.155*h+.021*b,.17*l,
 .057*f,.12*h,-.016*h,.097*f,0,.42*t,.83*l,.03*h])
action('checkTraffic',2.05,(a,e,s,h,l,f,b)=>{
 const cross=a(.347,.526,.732,.932)
 return [e-1.72*cross,.042*h,-.061*l,.31*l-.57*f,
 -.063*s,.18*h,.044*f,.092*h,0,0,.43*f,.045*l-.065*f]
})
// An adult checks the lane, glances down to the child and calls out.
// The answer starts after the adult's eyes have turned, not in unison.
action('guide',2.46,(a,e,s,h,l,f,b,t)=>{
 const glance=a(.33,.466,.629,.822),voice=a(.43,.53,.654,.728)
 return [glance-.57*a(.01,.086,.16,.33),.37*glance,.061*voice,.257*glance,
 -.034*glance,.074*s,-.063*voice,.169*voice,0,.69*voice,.64*voice,.046*glance]
})
action('lookUp',2.46,(a,e,s,h,l,f,b)=>{
 const glance=a(.45,.582,.749,.899),reply=a(.593,.66,.72,.819)
 return [.94*glance,-.492*glance+.173*reply,-.04*reply,.226*glance,
 .044*glance,.137*glance,.025*f,.142*reply,.052*f,.45*reply,.96*glance,.041*f]
})
action('shelter',2.65,(a,e,s,h,l,f,b,t)=>[
 .72*e,.166*h+.077*t,-.074*l,.24*l,
 .15*h,.31*h,.064*f,.23*l,.096*h,0,.51*t,.083*h])
action('hail',2.31,(a,e,s,h,l,f,b,t)=>[
 e,.058*s-.068*h,.056*s-.092*h,.302*l,
 .183*h,.502*h+.093*t,.046*f,.081*h,.087*h,.54*t,.64*h,.074*h])
action('hello',2.39,(a,e,s,h,l,f,b,t)=>[
 e,.053*s-.04*h+.121*b,-.054*h,.25*l,
 .183*h,.432*h+.167*t,.04*f,.06*l,.086*h,.67*t,.85*l,.051*h])

// Work around actual accessories. The screen, bowl and bags are in the
// same joint groups as the hands. No imaginary objects for empty hands.
action('phone',3.54,(a,e,s,h,l,f,b,t)=>[
 .74*e,.282*l+.049*t,-.064*h,.09*l,
 0,0,.24*h,.62*h+.067*t,.026*h,0,.38*f,.032*h])
action('directions',3.27,(a,e,s,h,l,f,b,t)=>{
 const up=a(.435,.522,.784,.952),read=a(.014,.132,.41,.595)
 return [up,.314*read-.146*up,-.052*read+.043*up,.32*up,
 .047*f,.17*f,.19*l,.56*l-.23*f,.038*f,0,.47*up,-.036*f]
})
action('bag',2.61,(a,e,s,h,l,f,b,t)=>[
 e,.236*l+.083*t,-.107*h,.199*h,
 .151*h,.355*h+.122*t,.03*f,.13*h,.065*h,0,.18*b,.068*h])
action('basket',2.47,(a,e,s,h,l,f,b,t)=>[
 .78*e,.194*l,-.08*s+.068*h,.115*l,
 -.033*h,.157*f,.119*h,.229*h+.075*t,.043*h,0,.23*l,.05*h])
action('pack',2.42,(a,e,s,h,l,f,b,t)=>[
 .43*e,.134*s-.107*h+.041*b,-.064*s+.067*h-.03*b,.11*s-.142*f,
 .096*s,.207*h,.078*h,.182*f,.087*t,0,.18*h,.042*s-.048*f])
action('serve',3.11,(a,e,s,h,l,f,b,t)=>[
 .65*e,.171*s+.078*f,-.131*h,.23*s-.144*f,
 .24*h,.33*s-.205*h,.141*l,.19*h+.123*t,.082*h,0,.16*e,.064*s-.072*f])
action('offer',2.62,(a,e,s,h,l,f,b,t)=>[
 e,.059*s-.051*h+.119*b,.036*s-.126*h,.246*l,
 .232*h,.48*h+.193*t,.126*l,.108*f,.095*h,.9*t+.37*f,.82*l,.049*h])
action('count',3.21,(a,e,s,h,l,f,b,t)=>[
 .53*e,.25*l+.05*t,-.136*h,.169*l-.114*f,
 .126*h,.121*h+.31*t,.154*l,.281*h-.101*t,.052*h,0,.14*b,.06*h])
action('choose',2.93,(a,e,s,h,l,f,b,t)=>[
 e,.263*h-.073*f,-.137*h,.23*l-.108*f,
 .119*h,.265*h+.126*t,.081*s,.166*f,.077*h,0,.41*f,.076*l])
action('answer',2.18,(a,e,s,h,l,f,b,t)=>[
 e,.14*t-.052*s,-.061*h+.014*b,.268*l,
 .11*h,.39*h+.179*t,.046*l,.117*h,.056*h,.87*t+.18*f,.67*h,.039*f])
action('signal',2.48,(a,e,s,h,l,f,b,t)=>[
 e,.097*s-.044*h,-.069*l,.24*l,
 .39*h,.64*h+.152*t,.041*f,.093*h,.139*h,.66*t,.32*e,.073*h])
action('witness',2.61,(a,e,s,h,l,f,b,t)=>[
 .94*e,-.117*s+.145*t,-.093*h,.27*l,
 .065*f,.174*h,.087*s,.063*f,.04*h,0,.95*e,.047*h])
action('peek',2.74,(a,e,s,h,l,f,b,t)=>[
 e-.34*b,-.187*h+.112*b,-.071*s+.064*h,.292*h,
 -.117*h,.092*f,.16*h,.21*l,.132*h,0,.7*h,.083*h])
action('spot',2.69,(a,e,s,h,l,f,b,t)=>[
 e,-.223*l-.064*s,.052*s-.062*f,.334*l,
 .53*h,.61*h+.14*t,.034*f,.16*s,.127*h,.74*t,.96*l,.081*h])
action('ask',2.19,(a,e,s,h,l,f,b,t)=>[
 e,-.305*l+.049*t,.072*h,.278*l,
 .12*h,.35*l+.152*t,.036*s,.132*f,.081*f,.98*t,.73*e,.043*h])
action('mind',2.67,(a,e,s,h,l,f,b,t)=>[
 e,.267*l+.1*t,-.121*h,.271*l,
 .103*f,.164*h,.067*h,.173*f,.052*h,.62*f,.79*l,-.045*h])
action('taste',3.65,(a,e,s,h,l,f,b,t)=>[
 .13*e,.196*l+.037*s-.094*f,-.147*h,.117*s-.074*f,
 .06*h,.043*h,.133*h,.293*h-.061*t,.023*h,.15*f,.37*b,.04*h])
action('finish',3.18,(a,e,s,h,l,f,b,t)=>[
 .64*f,.061*s-.076*h+.082*f,.076*h-.023*t,.104*f,
 -.039*s,.036*f,.023*s,.114*t,0,.17*t,.67*h,.052*f])
action('break',4.2,(a,e,s,h,l,f,b,t)=>[
 .55*e,.167*l-.152*f,-.113*s+.095*h-.064*f,.13*l-.204*f,
 .067*h,.147*f,.105*h,.148*s,.062*f,0,.15*b,.061*h-.067*f])

// Look up from the map, frame the view, press once and then check
// the screen. Only used by the two standing phone carriers.
action('photo',4.38,(a,e,s,h,l,f,b,t)=>{
 const raise=a(.078,.353,.661,.879)
 const tap=a(.536,.566,.579,.605),frame=a(.204,.408,.612,.812)
 return [e,.22*(s+b)+.115*frame+.027*tap,-.047*frame,.51*l,
 .038*h,.09*f,raise*.55-.012*tap,-.177*raise+.038*frame,.018*f,0,.48*frame+.25*b,.056*f]
})
// From a dry shopfront, check the rain, turn to the visitor and
// beckon under the eaves. Keep the prop-carrying arm at the waist.
action('comeIn',3.24,(a,e,s,h,l,f,b,t)=>{
 const offer=a(.24,.40,.654,.832),nod=a(.38,.462,.51,.60)
 const back=a(.594,.692,.742,.833)
 return [e,-.151*s+.133*nod+.081*back,-.06*offer,.246*l,
  .192*offer,.615*offer+.193*t+.187*back,.042*f,.083*l,.063*offer,
  .63*t+.29*back,.71*h+.17*nod,-.052*f]
})
action('recognise',2.94,(a,e,s,h,l,f,b,t)=>{
 const bow=a(.224,.336,.374,.575),answer=a(.567,.665,.71,.839)
 return [e,.19*bow-.043*s+.074*answer,.05*s-.121*bow,.29*l,
 .095*h,.49*h+.294*answer,.05*f,.12*f,.049*h,.45*t,.66*l+.29*answer,-.034*f]
})

// Match the atlas layout above. The same strip is read by the ink and
// the fill so outlines stay on the fingers through a gesture.
export const sceneKeys=`
uniform highp sampler2D uTask,uActs;
vec4 taskKey(float t,float id,float channel){
 vec2 q=vec2(.5+t*${SAMPLES-1}.,3.*id+channel+.5)/vec2(${SAMPLES}.,${rows.length*3}.);
 return (textureLod(uActs,q,0.)*255.-128.)/127.;
}
`
