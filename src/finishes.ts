import * as T from 'three'

// Keep the colour selected in the garage independent of the coating.
// Shared, mipmapped orange-peel relief. Only the dielectric top layer
// perturbs its reflection, leaving the underlying metallic pigment smooth.
function lacquer(){
 const n=128,pixels=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+n*y)*4,u=x*Math.PI/64,v=y*Math.PI/64
  pixels[i]=128+34*Math.sin(13*u+3*Math.sin(v*5))+22*Math.cos(21*v+9*u)
  pixels[i+1]=128+38*Math.cos(11*v+2*Math.cos(u*6))+18*Math.sin(19*u+27*v)
  pixels[i+2]=255;pixels[i+3]=255
 }
 const map=new T.DataTexture(pixels,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.setScalar(3)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
const clearFilm=lacquer()
const coatings={
 Clearcoat:{metalness:.46,roughness:.235,clearcoat:1,clearcoatRoughness:.052},
 Metallic:{metalness:.63,roughness:.27,clearcoat:1,clearcoatRoughness:.085},
 Gloss:{metalness:0,roughness:.34,clearcoat:1,clearcoatRoughness:.065},
 Satin:{metalness:.27,roughness:.53,clearcoat:.32,clearcoatRoughness:.37}
}
export function setCoating(paint:T.MeshPhysicalMaterial,key:string){
 const name=Object.hasOwn(coatings,key)?key:'Metallic'
 const polished=name==='Clearcoat'
 paint.setValues(coatings[name])
 if(!!paint.clearcoatNormalMap!==polished){
  paint.clearcoatNormalMap=polished?clearFilm:null
  paint.clearcoatNormalScale.setScalar(.038)
  paint.needsUpdate=true
 }
 paint.envMapIntensity=polished?2.12:1.55
 paint.name=name
 return name
}

// A seamless relief texture for the tyre barrel. The end caps have their own
// smooth sidewall material. All wheels and all three models share this map.
function tread(){
 const size=256,data=new Uint8Array(size*size)
 for(let i=0;i<size;i++)for(let j=0;j<size;j++){
  const y=Math.abs(i-127.5)/128
  const channel=Math.abs(y-.29)<.036||Math.abs(y-.71)<.035
  const siping=((j+y*8)%16)<2
  data[i*size+j]=channel?38:siping?97:Math.round(235-60*y**6)
 }
 const map=new T.DataTexture(data,size,size,T.RedFormat)
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.wrapS=T.RepeatWrapping;map.repeat.x=4;map.needsUpdate=true
 return map
}
export function vehicleMaterials(){
 const sidewall=new T.MeshStandardMaterial({name:'Sidewall',color:0x1d1c1c,roughness:.81})
 const contact=new T.MeshStandardMaterial({name:'Tread',color:0x242322,roughness:.92,bumpMap:tread(),bumpScale:.005})
 return {
  paint:new T.MeshPhysicalMaterial({color:0xb71620,...coatings.Metallic,envMapIntensity:1.55}),
  red:new T.MeshPhysicalMaterial({name:'Tail lens',color:0x9c0012,emissive:0xff0011,emissiveIntensity:.22,roughness:.21,clearcoat:1,clearcoatRoughness:.08}),
  lamp:new T.MeshPhysicalMaterial({name:'Headlamp',color:0xb8cbd3,emissive:0xffedc4,emissiveIntensity:0,roughness:.13,clearcoat:1,clearcoatRoughness:.06}),
  glass:new T.MeshPhysicalMaterial({name:'Tinted glass',transparent:true,opacity:.23,depthWrite:false,color:0x09161d,ior:1.52,roughness:.095,clearcoat:.65,clearcoatRoughness:.07,envMapIntensity:1.7}),
  mirror:new T.MeshStandardMaterial({name:'Mirror',color:0xd9e4ed,roughness:.055,metalness:1}),
  alloy:new T.MeshStandardMaterial({name:'Alloy',color:0xd8dbdf,metalness:.96,roughness:.26,envMapIntensity:1.42}),
  trim:new T.MeshStandardMaterial({name:'Trim',color:0x1d2024,roughness:.53}),
  sidewall,tyre:[contact,sidewall,sidewall]
 }
}
