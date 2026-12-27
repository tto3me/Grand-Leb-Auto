import {wet} from './climate'
import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Reproject stationary scenery from current depth into the previous camera.
// The moving car stays sharp and the HTML instruments never enter this pass.
export class MotionPass {
 private history:T.WebGLRenderTarget[]=[]
 private iteration=0
 private present=new FullScreenQuad(new T.ShaderMaterial({
  uniforms:{image:{value:null}},depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 coord;uniform sampler2D image;
  void main(){gl_FragColor=vec4(texture2D(image,coord).rgb,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 private previous=new T.Matrix4()
 private valid=false
 private size=new T.Vector2()
 private buffer:T.WebGLRenderTarget
 active=false
 private uniforms={
  high:{value:false},historyReady:{value:false},lastFrame:{value:null},wet,
  proj:{value:new T.Matrix4()},unproject:{value:new T.Matrix4()},
  frameColor:{value:null},frameDepth:{value:null},toPrevious:{value:new T.Matrix4()},
  toVehicle:{value:new T.Matrix4()},exposure:{value:0},resolution:{value:this.size}
 }
 private quad=new FullScreenQuad(new T.ShaderMaterial({
  uniforms:this.uniforms,depthWrite:false,depthTest:false,
  vertexShader:`varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 coord;
   uniform sampler2D frameColor,frameDepth;
   uniform mat4 toPrevious,toVehicle;
   uniform float exposure;
   uniform vec2 resolution;
   uniform mat4 proj,unproject;
   uniform sampler2D lastFrame;
   uniform bool high,historyReady;
   uniform float wet;
   vec3 atDepth(vec2 p,float d){
    vec4 v=unproject*(vec4(p,d,1.)*2.-1.);
    return v.xyz/v.w;
   }
   void main(){
    float depth=texture2D(frameDepth,coord).r;
    vec4 clip=vec4(coord,depth,1.)*2.-1.;
    vec4 old=toPrevious*clip,vehicle=toVehicle*clip;
    vec3 local=vehicle.xyz/max(.000001,vehicle.w);
    bool body=abs(local.x)<1.12&&abs(local.z)<2.57&&local.y>-.025&&local.y<2.1;
    vec2 shift=(coord-(old.xy/max(.001,old.w)*.5+.5))*exposure;
    float len=length(shift*resolution);
    shift*=min(1.,13./max(.01,len));
    vec3 col=texture2D(frameColor,coord).rgb;
    float total=1.;
    if(!body&&len>.42&&depth<.99999&&old.w>0.){
     for(int i=1;i<=5;i++){
      vec2 uv=coord-shift*float(i)*.2;
      float z=texture2D(frameDepth,uv).r;
      float w=1.-smoothstep(.07,.28,abs(depth-z)/max(.00001,1.-depth));
      col+=texture2D(frameColor,uv).rgb*w;total+=w;
     }
    }
    col/=total;
    if(high){
     vec3 eye=atDepth(coord,depth);
     vec3 normal=normalize(cross(dFdx(eye),dFdy(eye)));
     if(-eye.z<80.){
      float occlusion=0.;
      vec3 bounce=vec3(0.);
      for(int i=0;i<8;i++){
       float phi=float(i)*2.39996;
       vec2 q=coord+vec2(cos(phi),sin(phi))*(.022+.018*float(i))/max(1.,-eye.z)*vec2(resolution.y/resolution.x,1.);
       vec3 delta=atDepth(q,texture2D(frameDepth,q).r)-eye;
       float w=max(0.,dot(normal,normalize(delta))-.12)*(1.-smoothstep(.15,1.6,length(delta)));
       occlusion+=w;bounce+=w*texture2D(frameColor,q).rgb;
      }
      col=col*(1.-min(.36,occlusion*.108))+min(bounce*.024,col*.16);
      if(wet>.12&&!body&&local.y<.3&&normal.y>.63&&eye.z>-32.){
       vec3 direction=reflect(normalize(eye),normal);
       float prior=0.;
       for(int i=1;i<=16;i++){
        vec3 ray=eye+direction*(.12*float(i*i)+.1);
        vec4 projected=proj*vec4(ray,1.);
        vec2 q=projected.xy/projected.w*.5+.5;
        if(any(greaterThan(abs(q-.5),vec2(.495))))break;
        float gap=atDepth(q,texture2D(frameDepth,q).r).z-ray.z;
        if(gap>0.&&gap<1.8&&prior<=0.){
         float weight=wet*.38*pow(1.-clamp(dot(normal,-normalize(eye)),0.,1.),2.);
         col=mix(col,texture2D(frameColor,q).rgb,weight);break;
        }
        prior=gap;
       }
      }
     }
     vec2 last=old.xy/max(old.w,.001)*.5+.5;
     if(historyReady&&!body&&old.w>0.&&all(lessThan(abs(last-.5),vec2(.498)))){
      vec4 hist=texture2D(lastFrame,last);
      float depthError=abs(hist.a-old.w)/max(.1,old.w);
      vec3 lo=col,hi=col;
      for(int i=0;i<4;i++){
       vec2 off=i<2?vec2(i==0?1.:-1.,0.):vec2(0.,i==2?1.:-1.);
       vec3 tap=texture2D(frameColor,coord+off/resolution).rgb;
       lo=min(lo,tap);hi=max(hi,tap);
      }
      col=mix(col,clamp(hist.rgb,lo,hi),.68*(1.-smoothstep(.01,.08,depthError)));
     }
     gl_FragColor=vec4(col,-eye.z);return;
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }))
 reset(){this.valid=false;this.active=false}
 draw(r:T.WebGLRenderer,scene:T.Scene,c:T.PerspectiveCamera,car,dt:number,enabled:boolean,enhanced=false){
  const high=enhanced&&r.extensions.has('EXT_color_buffer_float')
  if(high){
   r.getDrawingBufferSize(this.size)
   const jitter=[[-.25,.25],[.25,-.25],[-.125,-.375],[.125,.375]][this.iteration%4]
   c.projectionMatrix.elements[8]=jitter[0]*2/this.size.x
   c.projectionMatrix.elements[9]=jitter[1]*2/this.size.y
   c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
  }
  c.updateMatrixWorld()
  const vp=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  this.active=enabled&&this.valid&&dt>.001&&dt<.08&&Math.abs(car.v)>7&&r.extensions.has('EXT_color_buffer_float')
  if(this.active||high){
   r.getDrawingBufferSize(this.size)
   const {x,y}=this.size
   if(!this.buffer){
    this.buffer=new T.WebGLRenderTarget(x,y,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(x,y)})
   }else this.buffer.setSize(x,y)
   r.setRenderTarget(this.buffer)
   r.render(scene,c)
   r.setRenderTarget(null)
   const u=this.uniforms,inv=vp.clone().invert()
   u.frameColor.value=this.buffer.texture;u.frameDepth.value=this.buffer.depthTexture
   u.toPrevious.value.multiplyMatrices(this.previous,inv)
   u.toVehicle.value.copy(car.group.matrixWorld).invert().multiply(inv)
   u.exposure.value=Number(this.active)*Math.min(1.7,.012/dt)*T.MathUtils.smoothstep(Math.abs(car.v),7,17)
   u.high.value=high
   if(high){
    if(!this.history.length)for(let i=0;i<2;i++)this.history.push(new T.WebGLRenderTarget(x,y,{type:T.HalfFloatType,depthBuffer:false}))
    for(const h of this.history)h.setSize(x,y)
    const write=this.history[this.iteration%2],read=this.history[1-this.iteration%2]
    u.proj.value.copy(c.projectionMatrix);u.unproject.value.copy(c.projectionMatrixInverse)
    u.lastFrame.value=read.texture;u.historyReady.value=this.valid
    r.setRenderTarget(write);this.quad.render(r);r.setRenderTarget(null)
    ;(this.present.material as T.ShaderMaterial).uniforms.image.value=write.texture
    this.present.render(r)
    this.iteration++;c.updateProjectionMatrix()
   }else{u.lastFrame.value=null;this.quad.render(r)}
  }else r.render(scene,c)
  this.previous.copy(vp);this.valid=enabled||high
 }
}
