// How many points the picture is drawn with. A phone that cannot keep up gets fewer of them, in small steps.
//
// Two things matter besides the frame rate. Giving the canvas another size empties it, so a new size is only noted
// here and carried out just before the next picture is drawn; done afterwards, the phone showed one black picture
// for every step. And a step up that proves too much is not tried again at once: the wait grows every time, so the
// size settles instead of going up and down for as long as you drive through a town.
const T60=1000/57,T30=1000/28.5,LOW=.32
export class Fit{
 constructor(scale=1){this.scale=scale;this.next=0;this.ft=16;this.steps=0;this.goal=T60;this.place()}
 /** another place: what was too much there may not be too much here */
 place(){this.over=0;this.t=-1500;this.easy=0;this.wait=9e3;this.since=1e9;this.floor=LOW;this.gain=[];this.old=null}
 /** ms: how long the last picture took. busy: braking or sliding, when a step would be felt. True when there is a new size */
 frame(ms,busy){
  if(!(ms>0&&ms<=200)||this.next)return false
  if(this.t<0){this.t+=ms;return false}// just arrived: shaders are still being built
  this.ft+=(ms-this.ft)*.04;this.t+=ms;this.since+=ms
  const k=this.ft/this.goal
  // A single pause to upload scenery should not shrink a steady picture.
  // Count actual slow frames, not the tail of the averaging filter.
  this.over=ms>this.goal*1.06?Math.min(6000,this.over+ms):Math.max(0,this.over-ms)
  if(this.goal===T30&&this.ft<T60*1.04){if((this.easy+=ms)>4e3){this.goal=T60;this.easy=0}return false}
  if(k>1.08){
   this.easy=0
   if(this.over<(busy?6000:210)||this.t<1500)return false
   if(this.since<25e3)this.wait=Math.min(24e4,this.wait*2.5)
   this.since=1e9
   if(this.old){// did the last step down help at all? If two of them did not, points are not what this phone is short of
    this.gain.push(Math.max(-.2,(1-this.ft/this.old.ft)/(1-this.scale/this.old.scale)))
    const n=this.gain.length
    if(n>1&&(this.gain[n-1]+this.gain[n-2])/2<.22){
     const top=this.old.top
     this.gain=[];this.old=null
     if(this.ft>32&&this.ft<34.8){this.goal=T30;return this.to(top)}// a phone that holds itself at thirty, to spare its battery
     this.floor=.55
     return this.to(Math.max(this.scale,this.floor))
    }
   }
   const was={ft:this.ft,scale:this.scale,top:this.old?.top??this.scale}
   const step=this.to(this.scale*Math.max(.62,Math.min(.9,1/k)))// about as much less as it is too slow: few steps instead of many
   this.old=step?was:null
   return step
  }
  this.old=null;this.gain.length=0
  if(k<1.02){
   this.easy+=ms
   if(this.easy<this.wait||busy||this.scale>=1)return false
   this.since=0
   return this.to(this.scale*1.1)
  }
  this.easy=Math.max(0,this.easy-ms)
  return false
 }
 to(s){
  this.over=0;this.t=0;this.easy=0
  s=Math.max(Math.min(s,1),s<this.scale?Math.min(this.floor,this.scale):LOW)
  if(Math.abs(s-this.scale)<.01)return false
  this.next=s;this.steps++;return true
 }
 /** the moment before a picture is drawn. True: the size has to be changed now */
 take(){if(!this.next)return false;this.scale=this.next;this.next=0;return true}
}
