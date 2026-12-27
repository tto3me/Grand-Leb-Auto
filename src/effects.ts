import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'

export const quality={value:1}
function height(name:string){
 const t=new T.TextureLoader().load('/effects/'+name+'.jpg')
 t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}
export const rockHeight=height('rock_face'),roadHeight=height('asphalt_02'),blockHeight=height('large_sandstone_blocks')

// Match the brightest sky direction to the game sun in azimuth. Meter the
// upper hemisphere so different HDR exposures can use the same light rig.
export async function skyProbe(index:number){
 const name=['afternoon','sunset','dusk_1'][index]
 const tex=await new HDRLoader().loadAsync('/effects/qwantani_'+name+'_puresky.hdr')
 tex.wrapS=T.RepeatWrapping
 const {width:w,height:h,data}=tex.image as any
 const read=T.DataUtils.fromHalfFloat
 let sum=0,count=0,peak=0,az=0
 for(let y=0;y<h/2;y+=3)for(let x=0;x<w;x+=3){
  const k=(y*w+x)*4
  const luminance=.21*read(data[k])+.72*read(data[k+1])+.07*read(data[k+2])
  if(luminance>peak){peak=luminance;az=x/w}
  sum+=Math.log(Math.max(.00001,luminance));count++
 }
 return {tex,shift:az-Math.atan2(45,-68)/(2*Math.PI),exposure:[.57,.32,.13][index]/Math.exp(sum/count)}
}

const capacity=144
export class TyrePlume{
 mesh:T.Points
 private age=new Float32Array(capacity).fill(10)
 private velocity=new Float32Array(capacity*3)
 private pos=new T.BufferAttribute(new Float32Array(capacity*3),3)
 private state=new T.BufferAttribute(new Float32Array(capacity*3),3)
 private cursor=0
 private emit=0
 count=0
 constructor(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',this.pos);geo.setAttribute('puff',this.state)
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{pixels:{value:720},light:{value:1}},
   vertexShader:`attribute vec3 puff; varying vec3 info; uniform float pixels;
    void main(){
     info=puff;vec4 p=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*p;
     gl_PointSize=clamp(puff.x*pixels/max(.1,-p.z),1.,180.);
    }`,
   fragmentShader:`varying vec3 info;uniform float light;
    void main(){
     vec2 q=gl_PointCoord*2.-1.;
     float d=dot(q,q);
     if(d>1.||info.y<.001)discard;
     vec3 dust=mix(vec3(.43,.29,.16),vec3(.62,.65,.68),info.z);
     float n=.83+.17*sin(q.x*8.+sin(9.*q.y));
     gl_FragColor=vec4(dust*light,info.y*n*(1.-d)*(1.-d));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  })
  this.mesh=new T.Points(geo,mat)
  this.mesh.frustumCulled=false;this.mesh.visible=false
 }
 clear(){this.age.fill(10);this.emit=0;this.mesh.visible=false;this.count=0}
 update(dt:number,car,hand:boolean,pixels:number,time:number){
  const speed=Math.abs(car.v),dust=car.loose
  const slip=hand||Math.abs(car.lateral)>2.6
  const rate=speed>3&&(dust||slip)?Math.min(85,speed*3)*(quality.value===0?.45:1):0
  this.emit+=rate*dt
  car.group.updateMatrix()
  while(this.emit>=1){
   this.emit--
   const i=this.cursor++%capacity,k=i*3
   const rear=car.wheels[(i%2)*2+1].hub.position
   const point=rear.clone();point.x*=1.11;point.z+=.13;point.applyMatrix4(car.group.matrix)
   this.pos.setXYZ(i,point.x,point.y-(car.type===2?.32:.26),point.z)
   this.velocity[k]=Math.random()-.5;this.velocity[k+1]=.42+Math.random()*.55;this.velocity[k+2]=Math.random()-.5
   this.age[i]=0;this.state.setZ(i,dust?0:1)
  }
  this.count=0
  for(let i=0;i<capacity;i++){
   const k=i*3,t=this.age[i]+=dt
   if(t>=1.55){this.state.setY(i,0);continue}
   this.count++
   for(let j=0;j<3;j++)this.pos.array[k+j]+=dt*this.velocity[k+j]
   this.state.setX(i,.36+t*1.76)
   this.state.setY(i,.46*(1.-t/1.55)**2)
  }
  this.mesh.visible=this.count>0
  if(!this.count)return
  const u=(this.mesh.material as T.ShaderMaterial).uniforms
  u.pixels.value=pixels;u.light.value=[1,.72,.24][time]
  this.pos.needsUpdate=this.state.needsUpdate=true
 }
}

