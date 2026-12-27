import {night} from './climate'
import {quality,blockHeight} from './effects'
import * as T from 'three'

// One texture atlas and one draw call for every facade in a streamed tile.
// Each row encodes a different construction type. Columns vary the glazing,
// shutters and trim. The last row contains street-level treatments.
function makeAtlas(){
 const c=document.createElement('canvas');c.width=c.height=2048
 const g=c.getContext('2d')!
 let seed=29809
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function rect(color,x,y,w,h){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function arch(color,x,y,w,h){
  g.fillStyle=color;g.beginPath();g.arc(x+w/2,y+w/2,w/2,Math.PI,0);g.lineTo(x+w,y+h);g.lineTo(x,y+h);g.closePath();g.fill()
 }
 function glass(x,y,w,h,n,v,round=false){
  const tone=['#587683','#394854','#688890','#48616e','#3b5358'][v%5]
  const grad=g.createLinearGradient(x,y,x+w*.14,y+h)
  grad.addColorStop(0,tone);grad.addColorStop(.4,'#314450');grad.addColorStop(1,'#172026')
  if(round)arch(grad,x,y,w,h);else rect(grad,x,y,w,h)
  const frame=v%2?'#b4b1a1':'#232427'
  if(v%3===0)rect('#eadaba8c',x+2,y+(round?w/2:2),w*.28,h-(round?w/2:2))
  for(let k=1;k<n;k++)rect(frame,x+w*k/n-1,y+(round?w/2:0),2.6,h-(round?w/2:0))
  if(h>110)rect(frame,x,y+(round?w/2:h*.27),w,3)
  if(round)for(let k=1;k<6;k++){
   g.strokeStyle=frame;g.lineWidth=1.6;g.beginPath();g.moveTo(x+w/2,y+w/2)
   g.lineTo(x+w/2+w/2*Math.cos(k*Math.PI/6),y+w/2-w/2*Math.sin(k*Math.PI/6));g.stroke()
  }
 }
 for(let row=0;row<8;row++)for(let v=0;v<8;v++){
  g.save();g.translate(v*256,row*256);g.beginPath();g.rect(0,0,256,256);g.clip()
  const shutter=['#365950','#49645a','#3c5a6d','#614034','#596f75','#787a60','#315057','#633f34'][v]
  const stone=row===0||row===1||row===7&&v===1
  rect(stone?'#a99d88':'#faf7f0',0,0,256,256)
  if(stone){
   const h=row===1?23:16
   for(let j=0;j<256/h;j++)for(let i=-1;i<6;i++){
    const x=i*56+(j%2)*28
    rect('hsl(38,28%,'+(77+rand()*16)+'%)',x,j*h,55,h-1)
    rect('#ffffff33',x,j*h,54,1.5)
   }
  }
  for(let k=0;k<1100;k++)rect('#4528100b',rand()*256,rand()*256,rand()*6,rand()*3)
  if(row===0){
   // The three arches are grouped as one central hall opening.
   for(const x of [18,94,170]){
    arch('#afa28b',x-6,29,79,202);arch('#fff3dd',x-5,33,76,191)
    arch('#4c433b',x,40,66,182);glass(x+3,44,60,175,2,v,true)
    rect('#d9c6a9',x-8,72,8,152);rect('#fff4d9',x-12,70,17,5)
   }
   rect('#f1e4c9',6,221,244,10)
  }else if(row===1||row===2){
   const w=row===1?77:99,x=128-w/2
   rect('#38251955',x-7,50,w+19,158);rect('#fff5df',x-7,45,w+14,153)
   glass(x,52,w,139,2,v)
   for(const X of [x-42,x+w+6]){
    rect(shutter,X,49,36,146)
    for(let i=0;i<24;i++)rect('#0003',X+3,52+5.8*i,30,1.8)
    rect('#ffffff35',X+16,50,2,142)
   }
   rect('#ede2c9',x-12,195,w+24,8)
   if(row===2)rect('#ae896638',0,243,256,13)
  }else if(row===3){
   rect('#a79a86',28,34,200,192);glass(35,40,186,186,3,v)
   if(v%3!==0){
    const y=43+(v%4)*19;rect('#d2cab8',35,35,186,y-35)
    for(let j=36;j<y;j+=5)rect('#40311e55',35,j,186,1)
   }
   rect('#bfac91',0,229,256,6)
  }else if(row===4){
   rect('#252d33',14,8,228,237);glass(19,12,218,229,3,v)
   if(v%2)for(let i=0;i<5;i++)rect('#8d5d3d',6+i*11,0,7,256)
   rect('#e3dace',0,245,256,11)
  }else if(row===5){
   rect('#363f45',0,0,256,245);glass(3,5,250,184,3,v)
   rect('#728087',1,195,254,46);rect('#b1b8b8',0,242,256,14)
  }else if(row===6){
   rect(v%2?'#c2cacb':'#d7d2c8',0,0,256,256)
   for(let i=0;i<256;i+=8){rect('#25282942',i,0,3,256);rect('#fff5',i+3,0,2,256)}
   if(v<4)glass(4,42,248,53,5,v)
  }else if(v===0||v===1){
   rect('#ccbea8',63,32,130,224);rect('#f9efdc',69,36,119,220)
   rect('#513629',77,44,103,212);glass(80,48,97,46,3,1)
   for(const x of [83,132]){rect('#714b34',x,101,42,141);rect('#4e3228',x+4,105,34,87);rect('#bb9c62',x+3,166,4,12)}
  }else if(v===2||v===3){
   rect('#26272b',6,30,244,225);glass(11,41,234,208,4,v);rect('#889196',159,110,5,136)
   for(let j=0;j<4;j++)rect('#d1be9866',20,139+j*28,95,2)
  }else if(v===4){
   rect('#484747',10,35,236,221);rect('#98928a',14,40,228,216)
   for(let y=42;y<256;y+=7)rect('#544c46',15,y,226,1)
  }else if(v===5){
   for(let j=0;j<9;j++)for(let k=-1;k<5;k++)rect('hsl(35,18%,'+(48+rand()*20)+'%)',k*66+(j%2)*33,j*29,65,28)
  }else if(v===6){
   for(let j=0;j<20;j++)for(let k=-1;k<7;k++)rect('hsl(35,25%,'+(80+rand()*12)+'%)',k*44+(j%2)*22,j*13,43,12.5)
   for(const [w,y,col] of [[214,27,'#c7ad81'],[206,30,'#f9e3bf'],[192,38,'#594333'],[170,48,'#30241e']] as const){
    const l=128-w/2
    g.fillStyle=col;g.beginPath();g.moveTo(l,245);g.lineTo(l,123);g.quadraticCurveTo(l,y+33,128,y);g.quadraticCurveTo(256-l,y+33,256-l,123);g.lineTo(256-l,245);g.fill()
   }
   rect('#73604b',42,210,172,34);rect('#332820',82,142,92,102)
   rect('#dec5a1',0,10,256,5);rect('#bfab87',0,16,256,3)
  }else rect('#faf7ed',0,0,256,256)
  if(row!==7||v<5){
   const shade=g.createLinearGradient(0,0,0,36)
   shade.addColorStop(0,'#2d1f1260');shade.addColorStop(1,'#2d1f1200');rect(shade,0,0,256,36)
  }
  g.restore()
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
import {sandstone,plaster,clay,lightSurface,mixedSurface} from './pbr'
export const facade=new T.MeshStandardMaterial({map:makeAtlas(),normalMap:sandstone.normal,normalScale:new T.Vector2(.7,.7),side:T.DoubleSide,roughness:.82,vertexColors:true})
facade.onBeforeCompile=s=>{
 s.vertexShader='attribute vec3 panel; varying float cell;\n'+placeWall(s.vertexShader)
  .replace('#include <uv_vertex>','#include <uv_vertex>\ncell=panel.x;vMapUv*=panel.yz;')
  .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=normalize(vec3(-span.z,0.,span.x));')
 s.uniforms.night=night
 s.uniforms.fxQuality=quality
 const maps={blockHeight,stone:sandstone.color,stoneArm:sandstone.arm,stucco:plaster.color,stuccoN:plaster.normal,stuccoArm:plaster.arm}
 for(const [name,value] of Object.entries(maps))s.uniforms[name]={value}
 s.fragmentShader='uniform float fxQuality,night;uniform sampler2D blockHeight,stone,stoneArm,stucco,stuccoN,stuccoArm; varying float cell;\n'+s.fragmentShader.replace('#include <map_fragment>',`
 float index=floor(cell+.5);
 vec2 slot=vec2(mod(index,8.),7.-floor(index/8.));
 vec2 bay=fract(vMapUv);
 vec2 coord=(slot+mix(vec2(.012),vec2(.988),bay))*.125;
 vec3 surf=textureGrad(map,coord,dFdx(vMapUv)*.125,dFdy(vMapUv)*.125).rgb;
 float masonry=(index<16.||index==57.||index==61.||index==62.)?1.:0.;
 float wall=smoothstep(.12,.53,surf.r);
 float glazing=(1.-wall)*smoothstep(.004,.045,surf.b-surf.r);
 vec3 eye=normalize(vViewPosition);
 vec3 axes=normalize(cross(vec3(0.,1.,0.),inverseTransformDirection(normalize(vNormal),viewMatrix)));
 vec3 ray=inverseTransformDirection(eye,viewMatrix);
 float reliefHeight=texture2D(blockHeight,vMapUv).r-.5;
 vec2 stoneUv=vMapUv-vec2(dot(ray,axes),ray.y)*reliefHeight*.022*wall*step(.5,fxQuality);
 vec2 plasterUv=vMapUv*.85;
 vec3 detail=mix(.66+texture2D(stucco,plasterUv).rgb*.83,.68+texture2D(stone,stoneUv).rgb*2.7,masonry);
 vec2 pbr=mix(texture2D(stuccoArm,plasterUv).rg,texture2D(stoneArm,stoneUv).rg,masonry);
 pbr=mix(vec2(.95,mix(.59,.16,glazing)),pbr,wall);
 vec3 relief=mix(texture2D(stuccoN,plasterUv).xyz,texture2D(normalMap,stoneUv).xyz,masonry)*2.-1.;
 relief=mix(vec3(0.,0.,1.),relief,wall);
 diffuseColor.rgb=mix(vec3(1.),diffuseColor.rgb,smoothstep(.04,.55,surf.r))*surf*mix(vec3(1.),detail,wall);
 `)
 s.fragmentShader=lightSurface(s.fragmentShader).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 float occupied=step(.51,fract(sin(dot(floor(vMapUv),vec2(19.3,52.7))+cell*7.2)*345.4));
 totalEmissiveRadiance+=night*vec3(1.,.59,.23)*glazing*occupied*.74;`)
}
function clayMap(){
 const c=document.createElement('canvas');c.width=c.height=512
 const g=c.getContext('2d')!
 for(let j=0;j<8;j++)for(let i=0;i<16;i++){
  const x=i*32,y=j*64,grad=g.createLinearGradient(x,0,x+32,0)
  grad.addColorStop(0,'#94563c');grad.addColorStop(.32,'#ffb888');grad.addColorStop(.6,'#de8256');grad.addColorStop(.9,'#a65537');grad.addColorStop(1,'#bf6744')
  g.fillStyle=grad;g.fillRect(x,y,32,64)
  g.fillStyle='#52261566';g.fillRect(x,y,32,4)
  g.fillStyle='rgba(104,46,21,'+((i*37+j*71)%17/90)+')';g.fillRect(x,y,32,64)
 }
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
export const roofs=new T.MeshStandardMaterial({map:clayMap(),normalMap:clay.normal,normalScale:new T.Vector2(.47,.47),roughnessMap:clay.arm,aoMap:clay.arm,aoMapIntensity:.62,side:T.DoubleSide,roughness:.87,vertexColors:true})
roofs.onBeforeCompile=s=>{
 s.uniforms.clay={value:clay.color}
 s.fragmentShader='uniform sampler2D clay;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(clay,vMapUv).rgb*vColor.rgb*1.65,.58);`)
}
export const solid=mixedSurface(new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.85,vertexColors:true}))


// Local origin, horizontal edge, height, atlas slot, bay counts and linear tint.
// Use identical deformation for the directional shadow pass.
function placeWall(shader:string){
 return 'attribute vec3 anchor,span;\n'+shader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\ntransformed=anchor+span*vec3(position.x,position.y,position.x);')
}
const wallDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
wallDepth.onBeforeCompile=s=>{s.vertexShader=placeWall(s.vertexShader)}
export class FacadeInstances{
 private records:number[]=[]
 private bounds=new T.Box3()
 private point=new T.Vector3()
 private tint=new T.Color()
 constructor(private X:number,private Z:number){}
 add(x,y,z,dx,h,dz,slot,bays,floors,color){
  if(dx*dx+dz*dz<1e-10)return
  x-=this.X;z-=this.Z
  const c=this.tint.setHex(color)
  this.records.push(x,y,z,dx,h,dz,slot,bays,floors,c.r,c.g,c.b)
  this.bounds.expandByPoint(this.point.set(x,y,z))
  this.bounds.expandByPoint(this.point.set(x+dx,y+h,z+dz))
 }
 finish(obj:T.Group){
  if(!this.records.length)return
  const g=new T.InstancedBufferGeometry()
  g.setIndex([0,1,2,0,2,3])
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  const data=new T.InstancedInterleavedBuffer(new Float32Array(this.records),12)
  const names=['anchor','span','panel','color']
  names.forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(data,3,i*3)))
  g.instanceCount=data.count
  g.boundingBox=this.bounds
  g.boundingSphere=this.bounds.getBoundingSphere(new T.Sphere())
  const mesh=new T.Mesh(g,facade)
  mesh.customDepthMaterial=wallDepth
  mesh.castShadow=mesh.receiveShadow=true
  obj.add(mesh)
 }
}
