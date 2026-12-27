import * as T from 'three'
import {quality} from './effects'
export const wet={value:0},night={value:0},wind={value:0}
// Integrate a lower, denser air layer at each vertex. View-space world up
// also works for instanced geometry and terrain with a floating tile origin.
T.ShaderChunk.fog_vertex=`
#ifdef USE_FOG
 vec3 upView = viewMatrix[1].xyz;
 float heightDelta=dot(mvPosition.xyz,upView);
 float midAltitude=max(0.,cameraPosition.y+.5*heightDelta);
 float air=.56+.57*exp(-midAltitude*.0015);
 vFogDepth=max(0.,length(mvPosition.xyz)-24.)*air;
#endif
`
const overcast=new T.Color(0x99a9b5)
const daylightHaze=new T.Color(0xb9d7ed),sunsetHaze=new T.Color(0xffbf89),nightHaze=new T.Color(0x607492)
export class Climate{
 haze=1
 time=0
 rain:T.LineSegments
 constructor(scene:T.Scene){
  const vertices=[]
  for(let i=0;i<1900;i++){
   const x=Math.random()*32-16,y=Math.random()*18,z=Math.random()*32-16
   vertices.push(x,y,z,x+.054,y-.41,z)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const mat=new T.LineBasicMaterial({color:0xc2deeb,transparent:true,opacity:.38,depthWrite:false})
  mat.onBeforeCompile=s=>{
   s.uniforms.elapsed=wind
   s.vertexShader='uniform float elapsed;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ntransformed.y=mod(position.y-elapsed*14.,18.)-6.;')
  }
  this.rain=new T.LineSegments(geo,mat)
  this.rain.visible=false;this.rain.frustumCulled=false;scene.add(this.rain)
 }
 update(dt,scene,sun,hemi,camera,weather,t,cycle,sky){
  if(cycle)this.time+=dt
  wind.value+=dt
  const phase=this.time*Math.PI/145
  const day=cycle?(.5+.5*Math.cos(phase)):[1,.5,.08][t]
  const target=weather===2?.5+.5*Math.sin(this.time*.055+wind.value*.031):weather
  wet.value+=(target-wet.value)*Math.min(1,dt*1.6)
  const water=wet.value
  night.value=1-T.MathUtils.smoothstep(day,.14,.53)
  this.rain.visible=water>.22
  this.rain.geometry.setDrawRange(0,Math.floor(water*(quality.value?1900:600))*2)
  this.rain.position.copy(camera.position)
  sky.material.uniforms.daylight.value=cycle?.045+.955*day:1
  sun.intensity=(cycle?.06+3.59*day:[3.65,2.4,.16][t])*(1-.82*water)
  hemi.intensity=(cycle?.19+.85*day:[1.04,.79,.42][t])*(1-.25*water)
  scene.environmentIntensity=(cycle?.08+.56*day:[.64,.42,.15][t])*(1-.25*water)
  const density=[.00032,.00075,.00134][this.haze]
  const dusk=cycle?1-Math.abs(2*day-1):Number(t===1)
  scene.fog.density=density*(1+.32*dusk)+water*.0015
  sky.material.uniforms.mist.value=scene.fog.density
  scene.fog.color.copy(daylightHaze).lerp(sunsetHaze,dusk).lerp(nightHaze,night.value)
   .lerp(overcast,water*.76).multiplyScalar(cycle?.09+.91*day:t===2?.29:1)
  sky.material.uniforms.airColor.value.copy(scene.fog.color)
  if(cycle){
   sun.position.y+=34*(day-1)
   sun.color.setRGB(1,.58+.29*day,.33+.42*day)
  }
 }
}
