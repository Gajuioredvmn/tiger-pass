// Read the existing cabin mix. This side chain has no output, and never
// asks for microphone access. It is connected only while a meter is visible.
const edges=[1,2,3,5,8,12,18,26,37,52,72,104,149]
export class LevelMeter {
 constructor(){
  this.band=new Float32Array(edges.length-1)
  this.bins=new Uint8Array(256)
  this.elapsed=0
 }
 read(master,dt){
  if(master!==this.master){
   if(this.node)this.master.disconnect(this.node)
   this.master=master
   this.node=null
   this.band.fill(0)
   if(master?.context?.createAnalyser){
    const node=master.context.createAnalyser()
    node.fftSize=512
    node.minDecibels=-76
    node.maxDecibels=-10
    node.smoothingTimeConstant=.47
    master.connect(node)
    this.node=node
    this.elapsed=.1
   }
  }
  if(!this.node)return
  this.elapsed+=dt
  if(this.elapsed<.061)return
  const release=Math.exp(-6*this.elapsed)
  this.elapsed=0
  if(this.master.context.state==='running')this.node.getByteFrequencyData(this.bins)
  else this.bins.fill(0)
  for(let i=0;i<this.band.length;i++){
   let peak=0
   for(let b=edges[i];b<edges[i+1];b++)peak=Math.max(peak,this.bins[b])
   this.band[i]=Math.max(peak/255,this.band[i]*release)
  }
 }
}
