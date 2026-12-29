// Scoped secondary views. Reuse the world's existing coarse index buffers.
// Dense sign/trim layers authored for distances of 62 and 150 metres become
// subpixel much sooner in the 64 px paint reflections and 116 px mirror.
// Full buildings, vehicles, faces and the entire main view keep their detail.
import {Box3,Frustum,Matrix4} from '../lib/three.module.min.js'
export class ReflectionDetail{
 constructor(){
  this.clip=new Frustum()
  this.box=new Box3()
  this.m=new Matrix4()
  this.hidden=[]
  this.lod=[]
  this.geo=[]
 }
 begin(group,camera,cube,low,p=camera.position){
  if(!group)return
  const clip=this.clip.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const box=this.box
  const tiny=cube?0:low?12:25,small=cube?low?20:33:low?43:65
  for(let i=0;i<group.length;i++){
   const item=group[i],m=item[0]
   if(!m.visible)continue
   const u=m.userData
   const o=item[1],r=item[2],x=o[0]-p.x,y=o[1]-p.y,z=o[2]-p.z
   const d=x*x+y*y+z*z
   if(!item[4]){
    const range=u.f===62?tiny:u.f===150?small:-1
    if((cube&&u.t)||range===0||range>0&&d>(range+r)*(range+r)){
     m.visible=false
     this.hidden.push(m)
     continue
    }
   }
   // Hidden-surface culling already supplies tight bounds on open roads.
   // In towns without them, leave the regular renderer sphere test alone.
   if(u.bx){
    box.min.fromArray(u.bx)
    box.max.fromArray(u.bx,3)
    if(!clip.intersectsBox(box.expandByScalar(.55))){
     m.visible=false
     this.hidden.push(m)
     continue
    }
   }
   if(!item[4]||u.g[1]===m.geometry)continue
   const range=(u.k==='terrain'?low?0:28:low?34:58)+r
   if(cube||u.k==='terrain'&&low||d>range*range){
    this.lod.push(m)
    this.geo.push(m.geometry)
    m.geometry=u.g[1]
   }
  }
 }
 end(){
  for(let i=0;i<this.hidden.length;i++)this.hidden[i].visible=true
  for(let i=0;i<this.lod.length;i++)this.lod[i].geometry=this.geo[i]
  this.hidden.length=this.geo.length=this.lod.length=0
 }
}
