import * as T from 'three'

const loader=new T.TextureLoader()
const size=1024, stride=size*size*2
// All four terrain surfaces share one two-channel texture array. Using RG
// keeps the shader under the WebGL 2 sampler limit even with shadows enabled.
const data=new Uint8Array(stride*4)
data.fill(230)
export const layers=new T.DataArrayTexture(data,size,size,4)
layers.format=T.RGFormat
layers.wrapS=layers.wrapT=T.RepeatWrapping
layers.generateMipmaps=true
layers.minFilter=T.LinearMipmapLinearFilter
layers.magFilter=T.LinearFilter
layers.anisotropy=2
layers.needsUpdate=true

const reader=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!
reader.canvas.width=reader.canvas.height=size
function loadLayer(name:string,index:number){
 new T.ImageLoader().load('/materials/'+name+'_arm.jpg',image=>{
  if(image.width!==size||image.height!==size)throw Error('Invalid ARM dimensions for '+name)
  reader.drawImage(image,0,0)
  const src=reader.getImageData(0,0,size,size).data
  // Flip the canvas row order to match Three.js UVs. Only occlusion and
  // roughness are needed for these nonmetallic materials.
  for(let y=0;y<size;y++){
   let dst=index*stride+(size-1-y)*size*2
   for(let x=0,i=y*size*4;x<size;x++,i+=4){
    data[dst++]=src[i];data[dst++]=src[i+1]
   }
  }
  layers.needsUpdate=true
 })
}

// One shared object per map. Only base colour uses sRGB decoding.
function material(name:string,layer?:number){
 function load(channel:string){
  const t=loader.load('/materials/'+name+'_'+channel+'.jpg')
  t.name=name+'_'+channel
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=channel==='Diffuse'?4:2
  if(channel==='Diffuse')t.colorSpace=T.SRGBColorSpace
  return t
 }
 if(layer!==undefined)loadLayer(name,layer)
 return {color:load('Diffuse'),normal:load('nor_gl'),arm:layer===undefined?load('arm'):null}
}
export const asphalt=material('asphalt_02',0),concrete=material('brushed_concrete',1)
export const grass=material('aerial_grass_rock',2),rock=material('rock_face',3)
export const clay=material('clay_roof_tiles'),sandstone=material('large_sandstone_blocks'),plaster=material('plastered_wall')

export function lightSurface(shader:string){
 return shader.replace('#include <roughnessmap_fragment>',
  '#include <roughnessmap_fragment>\nroughnessFactor=clamp(pbr.y,.13,1.);')
 .replace('#include <normal_fragment_maps>',
  'normal=normalize(tbn*normalize(vec3(relief.xy*normalScale,relief.z)));')
 .replace('#include <aomap_fragment>',
  '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.,pbr.x,.64);reflectedLight.indirectSpecular*=mix(1.,pbr.x,.38);')
}

// Two normalized bytes per instance (or roof vertex) keep mixed surfaces
// in one draw. Each pair is roughness followed by metalness.
export const finishes={
 masonry:[222,0], steel:[90,235], glass:[43,0], enamel:[111,0],
 sheet:[128,180], fabric:[238,0]
}
export function mixedSurface(m:T.MeshStandardMaterial){
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 finishRM; varying vec2 vFinish;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finishRM;')
  s.fragmentShader='varying vec2 vFinish;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vFinish.x;')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vFinish.y;')
 }
 return m
}
