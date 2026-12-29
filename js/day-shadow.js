// Road, tyres, glass and pedestrians all sample the same shadow map.
// Resolve the changing map once, not a second time in every shader.
// Bind the original textures unchanged outside a transition.
import * as T from '../lib/three.module.min.js'
export class DayShadow{
 constructor(){
  this.blend={early:{value:null},late:{value:null},weight:{value:0}}
  this.target=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false,
   minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.RawShaderMaterial({
   glslVersion:T.GLSL3,uniforms:this.blend,depthWrite:false,depthTest:false,
   vertexShader:`in vec3 position;in vec2 uv;out vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`precision highp float;uniform sampler2D early,late;uniform float weight;
    in vec2 v;out vec4 result;
    void main(){result=vec4(mix(texture(early,v).r,texture(late,v).r,weight),0.,0.,1.);}`
  }))
  this.quad.frustumCulled=false
 }
 at(renderer,a,b,k){
  const {early,late,weight}=this.blend
  const t=this.target
  if(early.value===a&&late.value===b&&Math.abs(k-weight.value)<.011)return t.texture
  early.value=a;late.value=b;weight.value=k
  const {width,height}=a.image
  const scale=Math.min(1,1280/width)
  t.setSize(Math.round(width*scale),Math.round(height*scale))
  const previous=renderer.getRenderTarget()
  renderer.setRenderTarget(t)
  renderer.render(this.quad,this.camera)
  renderer.setRenderTarget(previous)
  return t.texture
 }
 dispose(){
  this.target.dispose()
  this.quad.geometry.dispose()
  this.quad.material.dispose()
 }
}
