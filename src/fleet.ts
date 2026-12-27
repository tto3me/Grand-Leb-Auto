import * as T from 'three'

async function read(id){
 const res=await fetch('/models/'+id+'.bin.gz')
 const raw=await (res.headers.get('content-encoding')==='gzip'?res:new Response(res.body.pipeThrough(new DecompressionStream('gzip')))).arrayBuffer()
 const view=new DataView(raw)
 let offset=0
 function level(){
  const n=view.getUint32(offset,true),k=view.getUint32(offset+4,true);offset+=8
  const g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(raw.slice(offset,offset+32*n)),8)
  offset+=32*n
  g.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0))
  g.setAttribute('normal',new T.InterleavedBufferAttribute(buf,3,3))
  g.setAttribute('uv',new T.InterleavedBufferAttribute(buf,2,6))
  g.setIndex(new T.BufferAttribute(new Uint16Array(raw.slice(offset,offset+2*k)),1));offset+=2*k
  return g
 }
 const maps=await Promise.all(Array.from({length:id<3?3:1},async(_,j)=>{
  const t=await new T.TextureLoader().loadAsync('/models/'+id+'-'+j+'.webp')
  t.flipY=false;t.anisotropy=2
  if(j===0)t.colorSpace=T.SRGBColorSpace
  return t
 }))
 return {high:level(),low:level(),maps}
}
const assets=await Promise.all(Array.from({length:15},(_,i)=>read(i)))
const heads=assets.slice(8,11).map(({high,maps})=>{
 const g=high.clone(),p=g.attributes.position
 const indices=Array.from(g.index.array).filter((_,i,a)=>{
  const k=i-i%3
  return Math.min(p.getY(a[k]),p.getY(a[k+1]),p.getY(a[k+2]))>1.49
 })
 g.setIndex(indices);g.translate(0,-1.62,0)
 return {g,map:maps[0]}
})
function finish(m,id,player,car=null){
 const suv=id===2||id===6,classic=id===1,taxi=id===5
 const sill=suv?.625:classic?.69:taxi?.665:.69
 const front=suv?-.218:classic?-.169:taxi?-.184:-.18
 const rear=suv?.398:classic?.29:taxi?.225:.288
 m.transparent=true;m.depthWrite=true
 m.customProgramCacheKey=()=> 'fleet'+id+player
 m.onBeforeCompile=s=>{
  if(player){
   s.uniforms.braking={get value(){return car.red.emissiveIntensity}}
   s.uniforms.beams={get value(){return car.materials.lamp.emissiveIntensity}}
   s.fragmentShader='uniform float braking,beams;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(x>.225&&x<.423&&y>.408&&y<.56&&z<-.433)totalEmissiveRadiance+=vec3(.48,.49,.5)*beams;
    if(x>.228&&x<.428&&y>.435&&y<.571&&z>.437)totalEmissiveRadiance+=vec3(.74,.002,.001)*braking;
   `)
  }
  s.vertexShader='varying vec3 shell; varying float roofNormal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n shell=position; roofNormal=normal.y;')
  s.fragmentShader='varying vec3 shell; varying float roofNormal;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec4 texel=texture2D(map,vMapUv);
   float y=shell.y,z=shell.z,x=abs(shell.x);
   float q=clamp((y-${sill})/.25,0.,1.);
   bool glass=roofNormal<.86 && y>${sill} && y<${taxi?.864:id===6?.873:.935} && z>${front}-.055 && z<${rear}+.04 &&
     (x<.34 || (z>${front}+.103*q && z<${rear}-.08*q && abs(z-.04)>.014 && abs(z-.245)>.012));
   ${player?`
    vec2 gap=vec2((abs(z)-.30)*4.56,(y-.222)*1.51);
    if(x>.235&&length(gap)<.391)discard;
    float red=texel.r-max(texel.g,texel.b);
    float bright=dot(texel.rgb,vec3(.3,.55,.15));
    float mask=${id===0?'smoothstep(.028,.12,red)':'smoothstep(.09,.27,bright)'};
    if(y<.17|| (abs(z)>.415&&x>.24&&y<.56)|| (x<.19&&abs(z)>.46))mask=0.;
    diffuseColor.rgb=mix(texel.rgb,diffuseColor.rgb*(.66+.6*max(texel.r,bright)),mask);
   `:'diffuseColor.rgb=texel.rgb;'}
   if(glass){
    diffuseColor.rgb=vec3(.022,.048,.067);
    diffuseColor.a=.39;
   }
  `)
 }
}
export function playerBody(car,h,L){
 const id=car.type,d=assets[id],m=car.paint
 m.map=d.maps[0];m.normalMap=d.maps[2];m.normalScale.set(.23,.23)
 m.roughnessMap=d.maps[1];m.metalnessMap=d.maps[1];finish(m,id,true,car);m.needsUpdate=true
 const body=new T.Mesh(d.high.clone(),m)
 body.name='Mint body';body.scale.set(1.91,h,L*2);body.castShadow=true;body.receiveShadow=true;car.group.add(body)
 const head=new T.Mesh(heads[id].g.clone(),new T.MeshStandardMaterial({map:heads[id].map.clone()}))
 head.position.set(-.39,h-.245-(id===2?.093:0),-.20);car.group.add(head)
}
const skinShader=`
 attribute float gait;
`
const gait=`
 float arm=smoothstep(.145,.206,abs(position.x))*smoothstep(.59,.82,position.y)*(1.-smoothstep(1.18,1.42,position.y));
 float leg=1.-smoothstep(.68,.94,position.y);
 float phase=sign(position.x)*gait;
 float angle=phase*(leg-arm*.77);
 float pivot=mix(.89,1.33,arm);
 vec2 p=transformed.yz-vec2(pivot,0.);
 transformed.yz=vec2(pivot,0.)+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
 transformed.y-=.088*gait*gait*smoothstep(.1,.5,position.y);
`
export class StreetModels{
 meshes=[]
 cars=[]
 people=[]
 heads=[]
 constructor(scene){
  const batch=(g,mat,count)=>{
   const m=new T.InstancedMesh(g,mat,count)
   m.frustumCulled=false;m.count=0;m.receiveShadow=true;m.castShadow=!mat.transparent
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);this.meshes.push(m);return m
  }
  for(let id=0;id<8;id++){
   const {high,low,maps}=assets[id]
   const close=new T.MeshStandardMaterial({map:maps[0],roughness:.36,metalness:.22})
   if(id!==7)finish(close,id,false)
   const far=new T.MeshStandardMaterial({map:maps[0],roughness:.52,metalness:.13})
   const pair=[batch(high,close,48),batch(low,far,48)]
   pair[0].castShadow=true;pair[1].castShadow=false
   this.cars.push(pair)
  }
  for(const {g,map} of heads)this.heads.push(batch(g,new T.MeshStandardMaterial({map}),26))
  for(let i=0;i<14;i++){
   const asset=assets[8+i%7]
   const cloth=new T.MeshStandardMaterial({map:asset.maps[0],roughness:.78})
  cloth.onBeforeCompile=s=>s.vertexShader=skinShader+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+gait)
  const shadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  shadow.onBeforeCompile=cloth.onBeforeCompile
   const g=i<7?asset.high:asset.low;g.setAttribute('gait',new T.InstancedBufferAttribute(new Float32Array(68),1))
   const m=batch(g,cloth,68);m.castShadow=i<7;m.customDepthMaterial=shadow;this.people.push(m)
  }
 }
 person(root,id,stride){
  const m=this.people[id],a=m.geometry.attributes.gait
  a.setX(m.count,stride);a.needsUpdate=true
  m.setMatrixAt(m.count++,root.matrix)
 }
}


