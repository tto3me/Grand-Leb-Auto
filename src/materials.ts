import {wet} from './climate'
import {quality,roadHeight,rockHeight} from './effects'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {asphalt,rock,grass,concrete,lightSurface,layers} from './pbr'

export const aerial=new T.CanvasTexture(document.createElement('canvas'))
aerial.colorSpace=T.SRGBColorSpace
export function finishGround(m:T.MeshStandardMaterial,X:number,Z:number,detail:T.Texture|null){
 m.normalMap=asphalt.normal;m.normalScale.set(.72,.72)
 m.onBeforeCompile=s=>{
  const samplers={asphalt:asphalt.color,grass:grass.color,stone:rock.color,aerial:detail||aerial,
    grassN:grass.normal,rockN:rock.normal,
    cement:concrete.color,cementN:concrete.normal,}
  s.uniforms.wetness=wet
  s.uniforms.rockHeight={value:rockHeight}
  s.uniforms.roadHeight={value:roadHeight}
  s.uniforms.fxQuality=quality
  s.vertexShader='uniform sampler2D rockHeight,map;uniform float fxQuality;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 mask=texture2D(map,uv).rgb;
   float wild=smoothstep(.22,.34,mask.r)*(1.-smoothstep(.26,.39,mask.b));
   float edgeDistance=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
   float displacement=texture2D(rockHeight,uv*52.).r-.5;
   transformed.y+=displacement*wild*smoothstep(0.,.008,edgeDistance)*step(.5,fxQuality)*.24;
  `)
  s.uniforms.layers={value:layers}
  s.uniforms.extent={value:detail?new T.Vector4(Math.floor(X/5120)*5120-10,Math.floor(Z/5120)*5120-10,5140,5140):new T.Vector4(-48000,-128000,160000,200000)}
  s.uniforms.origin={value:new T.Vector2(X,Z)}
  for(const [k,v] of Object.entries(samplers))s.uniforms[k]={value:v}
  s.fragmentShader='uniform float wetness;uniform sampler2D roadHeight;uniform float fxQuality;uniform highp sampler2DArray layers; vec2 armAt(vec2 uv,float layer){return texture(layers,vec3(uv,layer)).rg;} uniform vec4 extent;uniform vec2 origin;uniform sampler2D '+Object.keys(samplers).join(',')+';\n'+s.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
    vec2 uvRoad=vMapUv*128.;
    float road=1.-smoothstep(.062,.12,sampledDiffuseColor.r);
    float rock=smoothstep(.08,.38,1.-abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y));
    vec3 driver=normalize(vViewPosition);
    float hRoad=texture2D(roadHeight,uvRoad).r-.5;
    vec2 shiftRoad=vec2(dot(driver,normalize(dFdx(vViewPosition))),dot(driver,normalize(dFdy(vViewPosition))));
    uvRoad+=shiftRoad*hRoad*.004*step(.5,fxQuality)*(1.-smoothstep(8.,45.,length(vViewPosition)));
    vec3 pavement=texture2D(asphalt,uvRoad).rgb;
    float worn=texture2D(asphalt,uvRoad*.25).r;
    vec3 verge=texture2D(grass,vMapUv*32.).rgb;
    vec3 ledge=texture2D(stone,vMapUv*52.).rgb;
    vec3 fields=mix(verge,ledge,rock*.85)*mix(vec3(.74,.82,.59),vec3(1.42,1.25,1.02),sampledDiffuseColor.r*1.9);
    vec2 local=origin+vec2(vMapUv.x,1.-vMapUv.y)*512.;
    vec2 uvPhoto=(local-extent.xy)/extent.zw;
    vec3 sat=texture2D(aerial,vec2(uvPhoto.x,1.-uvPhoto.y)).rgb;
    float valid=smoothstep(.002,.016,max(sat.g,sat.r));
    vec3 terrain=sat*(.56+2.35*verge.g)+.012;
    fields=mix(fields,terrain,valid*(.63+.28*smoothstep(20.,190.,length(vViewPosition)))*(1.-rock*.42));
    float paved=smoothstep(.43,.58,sampledDiffuseColor.b);
    vec2 paver=vMapUv*640.;
    vec2 edge=abs(fract(paver)-.5);
    float line=smoothstep(.458,.494,max(edge.x,edge.y))*(1.-smoothstep(.06,.32,length(fwidth(paver))));
    vec2 slabUv=vMapUv*160.;
    vec3 castColor=texture2D(cement,slabUv).rgb;
    vec3 slabs=(vec3(.105,.099,.092)+castColor*1.52)*(1.-line*.42);
    float curb=smoothstep(.74,.91,sampledDiffuseColor.b);
    vec3 land=mix(fields,mix(slabs,vec3(.215,.204,.186),curb),paved);
    vec3 surface=mix(pavement,vec3(worn),.15)*.64+.013;
    float finish=sampledDiffuseColor.g;
    vec2 blocks=vMapUv*vec2(1780.,2880.);
    blocks.x+=.5*mod(floor(blocks.y),2.);
    vec2 seam=abs(fract(blocks)-.5);
    float joint=smoothstep(.43,.5,max(seam.x,seam.y))*(1.-smoothstep(.15,.55,length(fwidth(blocks))));
    surface=mix(surface,slabs*.76*(1.-.34*joint),smoothstep(.11,.15,finish));
    surface=mix(surface,castColor*1.54+.046,smoothstep(.25,.34,finish));
    surface=mix(surface,vec3(.34,.24,.14)*(.41+1.6*ledge.r+2.*worn),smoothstep(.5,.71,finish));
    diffuseColor.rgb=mix(land,surface,road);
    diffuseColor.rgb+=road*vec3(.014,.010,.005)*smoothstep(.15,.55,worn);
    float cobble=smoothstep(.11,.15,finish);
    float dirt=smoothstep(.5,.71,finish);
    float stoneWeight=mix(rock,1.,road*dirt);
    float roadWeight=road*(1.-cobble);
    float slabWeight=mix(paved,cobble*(1.-dirt),road);
    vec2 fieldArm=mix(armAt(vMapUv*32.,2.),armAt(vMapUv*52.,3.),stoneWeight);
    vec2 pbr=mix(mix(fieldArm,armAt(slabUv,1.),slabWeight),armAt(uvRoad,0.),roadWeight);
    vec3 fieldN=mix(texture2D(grassN,vMapUv*32.).xyz,texture2D(rockN,vMapUv*52.).xyz,stoneWeight);
    vec3 relief=mix(mix(fieldN,texture2D(cementN,slabUv).xyz,slabWeight),texture2D(normalMap,uvRoad).xyz,roadWeight)*2.-1.;
    relief.xy*=mix(1.,.68,roadWeight);
    float water=wetness*max(paved,roadWeight)*(.55+.45*smoothstep(-.17,.23,-hRoad));
    pbr.y=mix(pbr.y,.085,water);
    relief.xy*=1.-.84*water;
    diffuseColor.rgb*=1.-.48*water;
   `)
  s.fragmentShader=lightSurface(s.fragmentShader)
 }
}
// Several branch silhouettes share a single cutout texture per species.
function branches(kind:number){
 const c=document.createElement('canvas');c.width=c.height=512
 const g=c.getContext('2d')!
 let seed=kind+14
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function branch(x,y,X,Y,r){
  g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+(X-x)*.24,Y+(y-Y)*.43,X,Y)
  g.lineWidth=r;g.strokeStyle='#514232';g.stroke()
 }
 branch(256,512,256,kind===1?52:212,17)
 const nodes=[]
 for(let i=0;i<88;i++){
  const t=random(),f=kind===1?Math.pow(t,.63):Math.sqrt(t)
  const a=random()*Math.PI*2
  const x=256+Math.cos(a)*f*(kind===1?186:208)
  const y=kind===1?64+344*t:kind===0?161+Math.sin(a)*f*102:195+Math.sin(a)*f*140
  branch(256,kind===1?y+51:kind===0?346:401,x,y,2+random()*5)
  nodes.push([x,y])
 }
 nodes.sort((a,b)=>b[1]-a[1])
 for(const [x,y] of nodes){
  const tone=13+random()*12+(400-y)*.036
  for(let i=0;i<235;i++){
   const a=random()*Math.PI*2,r=Math.sqrt(random()),dx=Math.cos(a)*r*38,dy=Math.sin(a)*r*32
   const l=tone+random()*10-dy*.31
   g.fillStyle='hsl('+(kind===2?81:92)+','+(kind===2?19:36)+'%,'+l+'%)'
   g.beginPath();g.ellipse(x+dx,y+dy,2+random()*6,1+random()*4,a,0,Math.PI*2);g.fill()
  }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 map.anisotropy=2
 const m=new T.MeshStandardMaterial({map,alphaTest:.37,side:T.DoubleSide,roughness:.96})
 m.onBeforeCompile=s=>{
  s.uniforms.fxQuality=quality
  s.fragmentShader='uniform float fxQuality;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   #if NUM_DIR_LIGHTS > 0
    // Thin-leaf approximation: diffuse transmission and forward scattering.
    vec3 L=directionalLights[0].direction;
    float through=pow(max(0.,dot(-L,normalize(vViewPosition))),4.);
    float back=smoothstep(-.22,.55,dot(-normal,L));
    float thin=smoothstep(.035,.38,diffuseColor.g);
    reflectedLight.directDiffuse+=step(.5,fxQuality)*diffuseColor.rgb*vec3(.92,1.,.51)
      *directionalLights[0].color*thin*(.055*back+.38*through);
   #endif
  `)
 }
 m.shadowSide=T.DoubleSide
 return m
}
const canopies=[0,1,2].map(branches),crown=mergeGeometries([0,1,2].map(i=>new T.PlaneGeometry().rotateY(i*Math.PI/3)))
export function plantTrees(obj:T.Group,rows:number[][]){
 for(let species=0;species<3;species++){
  const selected=rows.filter(r=>r[4]===species)
  if(!selected.length)continue
  const mesh=new T.InstancedMesh(crown,canopies[species],selected.length)
  const o=new T.Object3D()
  selected.forEach(([x,y,z,h,kind,w],i)=>{
   o.position.set(x,y+h*.49-.12,z);o.rotation.set(0,i*1.72,0)
   o.scale.set(w,h,w);o.updateMatrix()
   mesh.setMatrixAt(i,o.matrix)
   const value=.67+.42*((i*17)%19)/19
   mesh.setColorAt(i,new T.Color(value,value,value*.98))
  })
  mesh.castShadow=true;mesh.receiveShadow=true;obj.add(mesh)
 }
}

