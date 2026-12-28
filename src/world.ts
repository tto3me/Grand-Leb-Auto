import {Sea,shoreField} from './sea'
import {sanctuary,temple} from './heritage'
import {landmark,places as landmarkPlaces} from './landmarks'
import {roadside} from './roadside'
import {mixedSurface,finishes} from './pbr'
import {Streetscape} from './architecture'
import {finishGround,plantTrees,aerial} from './materials'
import * as T from 'three'
export async function zipped(file:string){
 const r=await fetch('/data/'+file+'.gz')
 if(!r.ok)throw Error(file)
 return r.headers.get('content-encoding')==='gzip'?r:new Response(r.body!.pipeThrough(new DecompressionStream('gzip')))
}
export const floor=Math.floor,clamp=T.MathUtils.clamp
export function segment(x,z,r){
 const [a,b,c,d]=r,dx=c-a,dz=d-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1)
 return [Math.hypot(x-a-dx*t,z-b-dz*t),a+dx*t,b+dz*t,t]
}
export function canvas(w,h=w){
 let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')!
}
function texture(g){
 const t=new T.CanvasTexture(g.canvas);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}
const detailGeo=new T.BoxGeometry(),detailMat=mixedSurface(new T.MeshStandardMaterial({roughness:.79}))
function releaseMesh(m:any){
 if(m.userData.ownMap){m.material.map.dispose();m.material.dispose()}
 if(m.isInstancedMesh)m.dispose()
 if(!m.isInstancedMesh||m.geometry.hasAttribute('finishRM'))m.geometry?.dispose()
}
const stripeMat=new T.MeshStandardMaterial({color:0xddd5bb,transparent:true,opacity:.77,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
export class World{
 groups=new Map<string,any>();tiles=new Map<string,any>();loading=new Map<string,Promise<any>>()
 relief:Int16Array; coverage:Set<string>;far:T.Mesh;center=''
 constructor(public scene:T.Scene){}
 widths:Record<string,number>={}
 chouf:any={heights:{},facades:{},width:{},dirt:[],landmarks:[]}
 architecture:any
 attributes:Record<string,any>={}
 street:any={};grades:Int16Array
 outlines=new Set<string>()
 satellite=new Image()
 detailKeys=new Set<string>()
 imagery=new Map<string,T.Texture>()
 radius=330
 private photo(x:number,z:number){
  const key=floor(x/5120)+'_'+floor(z/5120)
  if(!this.detailKeys.has(key))return null
  if(!this.imagery.has(key)){
   const t=new T.TextureLoader().load('/detail/'+key+'.jpg')
   t.colorSpace=T.SRGBColorSpace
   this.imagery.set(key,t)
  }
  return this.imagery.get(key)
 }
 async init(){
  this.satellite.src='/data/satellite.jpg'
  const ready=this.satellite.decode()
  const [data,chouf,coverage,relief,outline,roads,grid,grades,street,urban,keys,shops,survey]=await Promise.all([
   zipped('architecture.json').then(r=>r.json()),zipped('chouf.json').then(r=>r.json()),
   fetch('/data/coverage.json').then(r=>r.json()),zipped('relief.bin').then(r=>r.arrayBuffer()),
   zipped('outline.json').then(r=>r.json()).catch(e=>{console.warn('Satellite outlines unavailable',e);return {manifest:[],density:{}}}),
   zipped('attributes.json').then(r=>r.json()),
   zipped('heights.bin').then(r=>r.arrayBuffer()),zipped('grade.bin').then(r=>r.arrayBuffer()),
   zipped('street.json').then(r=>r.json()),zipped('urban.json').then(r=>r.json()),fetch('/data/detail.json').then(r=>r.json()),zipped('shops.json').then(r=>r.json()),zipped('floors.json').then(r=>r.json())
  ])
  this.detailKeys=new Set(keys)
  this.street=street;this.grades=new Int16Array(grades)
  data.grid=new Uint8Array(grid);data.urban=urban;data.shops=shops;this.widths=survey.widths;data.floors=survey.floors
  chouf.landmarks.push(temple)
  this.attributes=roads
  await ready
  const overview=canvas(2000,2500)
  overview.drawImage(this.satellite,0,0,2000,2500)
  aerial.image=overview.canvas;aerial.needsUpdate=true
  this.architecture=data;this.chouf=chouf;
  chouf.landmarks.push({id:201251194,en:'Mohammad Al-Amin Mosque',ar:'جامع محمد الأمين',alt:'Mohammad Al-Amin Mosque Muhammad al amin Blue Mosque Beirut جامع محمد الأمين',kind:'landmark',zone:'',x:1944,z:-30089,spawn:[1985.65,-30003.5,900554]})
  chouf.landmarks.push(...landmarkPlaces)
  this.coverage=new Set(coverage)
  this.relief=new Int16Array(relief);this.outlines=new Set(outline.manifest)
  for(const key in outline.density)data.density[key]=Math.min(99,(data.density[key]||0)+outline.density[key])
  this.sea=new Sea(this.scene)
 }
 sea:Sea
 coast=new Map<number,number[][]>()
 ocean(x,z){
  const tile=this.near(x,z)
  if(!tile?.shore)return false
  const i=Math.round((x-tile.i*512)/2),j=Math.round((z-tile.j*512)/2)
  return tile.shore[j*257+i]<2.5&&(this.height(x,z)<.75||!this.inside(x,z))
 }
 coarse(x,z){return this.relief[Math.round((z+128000)/80)*2001+Math.round((x+48000)/80)]||0}
 height(x,z){
  const grid=this.near(x,z)?.grid
  if(!grid)return this.raw(x,z)
  const u=(x-floor(x/512)*512)/2,v=(z-floor(z/512)*512)/2
  const i=floor(v)*257+floor(u),a=u%1,b=v%1
  return a+b<=1?grid[i]*(1-a-b)+grid[i+1]*a+grid[i+257]*b:grid[i+258]*(a+b-1)+grid[i+1]*(1-b)+grid[i+257]*(1-a)
 }
 raw(x,z){
  const i=floor(x/2048),j=floor(z/2048),h=this.groups.get(i+'_'+j)?.h
  if(!h)return this.coarse(x,z)
  const u=x/16-i*128,v=z/16-j*128,a=u%1,b=v%1,k=floor(v)*129+floor(u)
  return ((h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+129]*(1-a)+h[k+130]*a)*b)/10
 }
 async prepare(x,z){
  // Include adjacent collision surfaces before releasing the brakes.
  for(let a=floor((x-10)/512);a<=floor((x+10)/512);a++)
   for(let b=floor((z-10)/512);b<=floor((z+10)/512);b++)
    await this.build(a,b,await this.load(a,b))
  this.stream(x,z)
 }
 async load(i,j){
  const key=floor(i/4)+'_'+floor(j/4)
  if(!this.groups.has(key)){
   if(!this.loading.has(key))this.loading.set(key,(async()=>{
    try{
     const [base,extra]=await Promise.all([
      this.coverage.has(key)?zipped('tiles/'+key).then(r=>r.json()):{},
      this.outlines.has(key)?zipped('outline/'+key).then(r=>r.json()):{}
     ])
     for(const tile in extra){
      base[tile]??=[[],[],[]]
      base[tile][1].push(...extra[tile])
     }
     this.groups.set(key,base)
    }
    finally{this.loading.delete(key)}
   })())
   await this.loading.get(key)
  }
  return this.groups.get(key)?.[i+','+j]||[[],[],[]]
 }
 near(x,z){return this.tiles.get(floor(x/512)+','+floor(z/512))}
 closest(x,z){
  let best:any={d:Infinity}
  for(const r of this.near(x,z)?.roadCells.get(floor(x/32)+','+floor(z/32))||[]){
   const [d,a,b,t]=segment(x,z,r)
   if(d<best.d)best={r,d,x:a,z:b,node:r[t<.5?5:6]}
  }
  return best
 }
 border=new Map<number,number[][]>()
 setBorder(poly){
  // The pinned mainland ring runs from the northern border along the
  // land frontier to Ras Naqoura, then back north along the Mediterranean.
  const west=poly.reduce((k,p,i)=>p[0]<poly[k][0]?i:k,0)
  for(let i=0;i<poly.length-1;i++){
   const [x,z]=poly[i],[a,b]=poly[i+1]
   for(let j=floor(Math.min(z,b)/512);j<=floor(Math.max(z,b)/512);j++){
    if(!this.border.has(j))this.border.set(j,[])
    this.border.get(j).push([x,z,a,b])
    if(i>=west){
     if(!this.coast.has(j))this.coast.set(j,[])
     this.coast.get(j).push([x,z,a,b])
    }
   }
  }
 }
 inside(x,z){
  let inside=false
  for(const [a,b,c,d] of this.border.get(floor(z/512))||[]){
   if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
  }
  return inside
 }
 collision(x,z){
  const tile=this.near(x,z)
  if(!tile||this.height(x,z)<.75||!this.inside(x,z))return true
  for(const [a,b,c,d] of tile.walls.get(floor(x/32)+','+floor(z/32))||[]){
   if(x<Math.min(a,c)-.95||x>Math.max(a,c)+.95||z<Math.min(b,d)-.95||z>Math.max(b,d)+.95)continue
   if(segment(x,z,[a,b,c,d])[0]<.95)return true
  }
  return false
 }
 stream(x,z){
  const i=floor(x/512),j=floor(z/512),key=i+','+j
  if(this.center!==key){
   this.center=key
   for(const [k,t] of this.tiles)if(Math.abs(t.i-i)>1||Math.abs(t.j-j)>1){
    this.scene.remove(t.obj);t.obj.traverse(releaseMesh)
    t.ground?.map.dispose();t.ground?.dispose();this.tiles.delete(k)
   }
   for(const k of this.groups.keys()){
    const [a,b]=k.split('_').map(Number)
    if(Math.abs(a-floor(i/4))>1||Math.abs(b-floor(j/4))>1)this.groups.delete(k)
   }
   for(const [name,texture] of this.imagery){
    const [u,v]=name.split('_').map(Number)
    if(Math.abs(u-floor(x/5120))>1||Math.abs(v-floor(z/5120))>1){
     texture.dispose();this.imagery.delete(name)
    }
   }
   if(this.far){this.far.geometry.dispose();this.scene.remove(this.far)}
   const g=new T.PlaneGeometry(24000,24000,180,180);g.rotateX(-Math.PI/2)
   const pos=g.attributes.position
   for(let k=0;k<pos.count;k++){
    const a=pos.getX(k),b=pos.getZ(k)
    g.attributes.uv.setXY(k,(a+i*512+256+48000)/160000,(72000-b-j*512-256)/200000)
    pos.setY(k,this.coarse(a+i*512+256,b+j*512+256)-Math.max(3,170-Math.hypot(a,b)*.16))
   }
   g.computeVertexNormals()
   this.far=new T.Mesh(g,farMat);this.far.position.set(i*512+256,0,j*512+256);this.scene.add(this.far)
  }
  for(const tile of this.tiles.values())for(const item of tile.detailGroups){
   const dx=item.userData.x-x,dz=item.userData.z-z
   item.visible=dx*dx+dz*dz<this.radius*this.radius
  }
  const todo=[]
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   if(!this.tiles.has(a+','+b))todo.push({a,b,d:Math.hypot(a*512+256-x,b*512+256-z)})
  }
  const n=todo.sort((a,b)=>a.d-b.d)[0]
  if(n&&!this.busy){
   this.busy=true
   this.load(n.a,n.b).then(data=>{
    if(this.center===key)return this.build(n.a,n.b,data,true)
   }).catch(e=>{console.error(e);this.failure=true}).finally(()=>this.busy=false)
  }
 }
 failure=false;busy=false
 async build(i,j,[roads,buildings,land],incremental=false){
  const center=this.center
  let last=performance.now()
  const pause=async()=>{
   await new Promise<void>(resolve=>{
    const timer=setTimeout(()=>{cancelAnimationFrame(frame);resolve()},45)
    const frame=requestAnimationFrame(()=>{clearTimeout(timer);resolve()})
   })
   last=performance.now()
  }
  const X=i*512,Z=j*512,key=i+','+j
  if(this.tiles.has(key))return
  const shore=shoreField(this,X,Z)
  // Skip terrain geometry, imagery, PBR and vegetation for offshore cells.
  if(!roads.length&&!buildings.length&&!this.inside(X+256,Z+256)&&
     (shore?shore.every(d=>d< -1):this.coast.get(j)?.some(([a,,c])=>Math.min(a,c)>X+512))){
   const obj=new T.Group()
   this.tiles.set(key,{i,j,obj,roads,lines:[],shore,grid:new Float32Array(257*257).fill(-5),
    detailGroups:[],buildings,styles:{},walls:new Map(),roadCells:new Map()})
   return
  }
  roads=roads.map(r=>{
   const id=r[7],t=this.attributes[id]||{},width=Number(t.width)
   const loose=this.chouf.dirt.includes(id)||/^(unpaved|ground|gravel|dirt|sand|compacted|earth)$/.test(t.surface)
   const finish=loose?'#3ae222':t.surface==='concrete'?'#3aa520':/^(paving_stones|sett|cobblestone)$/.test(t.surface)?'#3a721a':'#44474a'
   return [...r.slice(0,4),this.chouf.width[id]||(width>=2&&width<=15?width:this.widths[r[5]+'/'+r[6]+'/'+id]||r[4]),...r.slice(5),loose,finish]
  })
  const obj=new T.Group();obj.position.set(X,0,Z)
  let seed=(i*4567+j*987654+7654321)>>>0
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const g=canvas(1024);g.scale(2,2);g.translate(-X,-Z)
  g.fillStyle='#a5a16e';g.fillRect(X,Z,512,512)
  for(const [type,poly] of land){
   g.beginPath();for(const [x,z] of poly)g.lineTo(x,z)
   g.fillStyle=type==='water'?'#418eae':type==='farmland'?'#c2af70':'#72804c';g.fill()
  }
  // Advance the original scenery seed without rasterizing thousands of noise circles.
  for(let k=0;k<34000;k++)rand()
  g.lineCap='round'
  // Paint courtyards and paved frontages where mapped development is dense.
  const density=(x,z)=>this.architecture.density[floor(z/64)*4096+floor(x/64)]||0
  g.lineJoin='round'
  for(const [id,,pts] of buildings){
   if(!pts.length)continue
   const [x,z]=pts[0],urban=density(x,z),tag=this.architecture.tags[id]
   if(urban<10&&!tag?.shop||tag?.building?.includes('greenhouse'))continue
   g.beginPath();for(const [a,b] of pts)g.lineTo(a,b);g.closePath()
   g.lineWidth=urban>24?11:3.2;g.fillStyle=g.strokeStyle='#c2bdcd';g.fill();g.stroke()
  }
  for(const extra of [3.4,.48])for(const [a,b,c,d,w] of roads){
   const urban=Math.max(density(a,b),density(c,d),density((a+c)/2,(b+d)/2))
   if(urban<13)continue
   g.strokeStyle=extra>1?'#c2bdcd':'#bbbcff'
   g.lineWidth=w+extra*(urban>24?1.26:.85)
   g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()
  }
  for(let p=0;p<2;p++)for(const [a,b,c,d,w,,,,,finish] of roads){
   if(!p&&Math.max(density(a,b),density(c,d),density((a+c)/2,(b+d)/2))>=13)continue
   g.strokeStyle=p===0?'#ab9a80':finish
   g.lineWidth=p===0?w+.85:w
   g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()
  }
  const ground=new T.MeshStandardMaterial({map:texture(g),roughness:.94})
  ground.map.wrapS=ground.map.wrapT=T.ClampToEdgeWrapping
  finishGround(ground,X,Z,this.photo(X,Z))
  if(incremental)await pause()
  // Cut a bench across each road while retaining longitudinal DEM grade.
  const h=this.groups.get(floor(i/4)+'_'+floor(j/4))?.h
  const sample=(x,z)=>{
   if(!h)return this.coarse(x,z)
   const u=clamp(x/16-floor(i/4)*128,0,127.99999),v=clamp(z/16-floor(j/4)*128,0,127.99999)
   const a=u%1,b=v%1,k=floor(v)*129+floor(u)
   return ((h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+129]*(1-a)+h[k+130]*a)*b)/10
  }
  const grid=new Float32Array(257*257),weights=new Float32Array(grid.length),values=new Float32Array(grid.length)
  for(const r of roads){
   const [a,b,c,d,w]=r
   for(let v=Math.max(0,Math.floor((Math.min(b,d)-Z-9)/2));v<=Math.min(256,(Math.max(b,d)-Z+9)/2);v++)
    for(let u=Math.max(0,Math.floor((Math.min(a,c)-X-9)/2));u<=Math.min(256,(Math.max(a,c)-X+9)/2);u++){
     const [distance,px,pz,t]=segment(X+u*2,Z+v*2,r)
     if(distance>=8)continue
     const k=v*257+u,f=clamp((8-distance)/(8-w*.5-.6),0,1)
     const weight=f*f/(.09+distance*distance)
     const h0=this.chouf.heights[r[5]]??this.grades[r[5]]/10,h1=this.chouf.heights[r[6]]??this.grades[r[6]]/10
     values[k]+=(h0==null||h1==null?sample(px,pz):h0+(h1-h0)*t)*weight;weights[k]+=weight
    }
  }
  const geo=terrainTemplate.clone()
  const pos=geo.attributes.position
  for(let k=0;k<pos.count;k++){
   const base=sample(X+pos.getX(k),Z+pos.getZ(k)),w=weights[k]
   grid[k]=w?T.MathUtils.lerp(base,values[k]/w,Math.min(1,w*25)):base
   if(shore){
    const d=shore[k]
    if(d<=0)grid[k]=.6+d*.24
    else if(d<22&&!w)grid[k]=.6+Math.max(.082*d,(base-.6)*Math.min(1,d/18))
    else grid[k]=Math.max(.81,grid[k])
   }
   pos.setY(k,grid[k])
  }
  // Compact the index buffer in place, retaining a fringe below wave troughs.
  let count=0
  const indices=geo.index.array
  for(let k=0;k<indices.length;k+=3){
   const a=indices[k],b=indices[k+1],c=indices[k+2]
   if(Math.max(grid[a],grid[b],grid[c])<.38)continue
   indices[count++]=a;indices[count++]=b;indices[count++]=c
  }
  geo.setIndex(new T.BufferAttribute(indices.subarray(0,count),1))
  if(count)geo.computeVertexNormals()
  if(incremental)await pause()
  const mesh=new T.Mesh(geo,ground);mesh.receiveShadow=true;mesh.visible=!!count;obj.add(mesh)
  const details=[],markings=[]
  function part(x,y,z,w,h,d,angle,color,rm=finishes.masonry){
   details.push([x-X,y,z-Z,w,h,d,angle,color,rm])
  }
  // Sample line edges on the same triangles used for wheel contacts.
  const surface=(x,z)=>{
   const u=clamp((x-X)/2,0,255.99999),v=clamp((z-Z)/2,0,255.99999)
   const k=floor(v)*257+floor(u),a=u%1,b=v%1
   return a+b<=1?grid[k]*(1-a-b)+grid[k+1]*a+grid[k+257]*b:grid[k+258]*(a+b-1)+grid[k+1]*(1-b)+grid[k+257]*(1-a)
  }
  const joints=new Map<number,any[]>()
  for(const [a,b,c,d,w,u,v] of roads){
   const l=Math.hypot(c-a,d-b)
   if(!joints.has(u))joints.set(u,[])
   if(!joints.has(v))joints.set(v,[])
   joints.get(u).push([v,(d-b)/l,(a-c)/l,w])
   joints.get(v).push([u,(b-d)/l,(c-a)/l,w])
  }
  for(const [a,b,c,d,w,u,v,id,loose] of roads){
   const attrs=this.attributes[id]||{}
   if(loose||w<7||attrs.junction==='roundabout'||attrs.highway?.endsWith('_link'))continue
   const lanes=clamp(parseInt(attrs.lanes)||2,1,5)
   const stripes=[w/2-.28,.28-w/2]
   for(let lane=1;lane<lanes;lane++)stripes.push(w*(lane/lanes-.5))
   const len=Math.hypot(c-a,d-b),nx=(d-b)/len,nz=(a-c)/len
   const joint=(key,other,side)=>{
    const exits=joints.get(key),q=exits.find(r=>r[0]!==other)
    if(exits.length!==2||!q||q[3]<7)return [nx,nz]
    const x=nx-q[1]*side,z=nz-q[2]*side,f=Math.max(1.05,nx*x+nz*z)
    return [x/f,z/f]
   }
   const A0=joint(u,v,1),B0=joint(v,u,-1)
   const start=joints.get(u).length>2?Math.min(len/2,4):0,endAt=joints.get(v).length>2?len-Math.min(len/2,4):len
   const point=(t,h)=>{
    const x=a-t*nz+h*T.MathUtils.lerp(A0[0],B0[0],t/len),z=b+t*nx+h*T.MathUtils.lerp(A0[1],B0[1],t/len)
    return [x-X,surface(x,z)+.032,z-Z]
   }
   const cycles=Math.max(1,Math.round(len/8)),step=len/Math.ceil(len/.65)
   for(let t=start;t<endAt-.001;t+=step){
    const x=a-t*nz,z=b+t*nx
    if(x<X||x>X+512||z<Z||z>Z+512)continue
    for(const offset of stripes){
     const divider=Math.abs(offset)<w/2-.29
     if(divider&&(len<4||(t/len*cycles)%1>.39))continue
     const end=Math.min(t+step,endAt),s=divider?.08:.067
     const A=point(t,offset-s),B=point(t,offset+s),C=point(end,offset+s),D=point(end,offset-s)
     markings.push(...A,...B,...C,...A,...C,...D)
    }
   }
   if(len>9&&a>X&&a<X+512&&b>Z&&b<Z+512){
    const side=(w/2+.63)*(id%2?1:-1),x=a+nx*side,z=b+nz*side
    if(roads.some(r=>r[7]!==id&&segment(x,z,r)[0]<r[4]*.5+1))continue
    const y=surface(x,z),rot=Math.atan2(-nz,nx)
    part(x,y+.34,z,.15,1.08,.15,rot,0xf6edda)
    part(x,y+.69,z,.155,.19,.155,rot,0x292a27)
    part(x,y+.7,z,.16,.076,.16,rot,0xdf7036)
   }
  }
  if(markings.length){
   const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(markings,3));b.computeVertexNormals()
   const m=new T.Mesh(b,stripeMat);m.receiveShadow=true;obj.add(m)
  }
  const lines=[],bounds=[]
  const streets=new Streetscape(X,Z,this.architecture,part,roads,surface,details)
  for(const [id,,source] of buildings){
   if(incremental&&performance.now()-last>5)await pause()
   const pts=this.chouf.facades[id]||source
   const kind=this.architecture.tags[id]?.building
   if(kind==='demolished'||kind==='destroyed')continue
   if(pts.length<3)continue
   const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),ys=pts.map(([x,z])=>surface(x,z))
   if(landmark(id,pts,ys,{part,streets,lines})){bounds.push([Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]);continue}
   if(this.chouf.ruins.includes(id)||kind==='ruins'){
    // Only the perimeter is known. Stagger block joints and leave the ruins open.
    const datum=Math.max(...ys)
    for(let k=0;k<pts.length;k++){
     const [a,b]=pts[k],[c,d]=pts[(k+1)%pts.length],len=Math.hypot(c-a,d-b)
     const rot=Math.atan2(b-d,c-a),n=Math.ceil(len/.96)
     lines.push([a,b,c,d])
     for(let row=-Math.ceil((datum-Math.min(...ys))/.43)-1;row<8;row++){
      for(let u=0;u<=n;u++){
       const start=Math.max(0,(u-(row&1)*.5)/n),end=Math.min(1,(u+1-(row&1)*.5)/n),t=(start+end)/2
       if(end<=start||row>2.9+2*Math.cos(k*3+t*6)+1.4*Math.sin(k+t*7)||k===1&&Math.abs(t-.5)<.1&&row>=0)continue
       part(a+(c-a)*t,datum+.43*row+.21,b+(d-b)*t,(end-start)*len-.015,.416,.74,rot,[0xb19d79,0xcfba97,0xac9678,0xd4c09c][(row*5+u+k)&3])
      }
     }
    }
    continue
   }
   bounds.push([Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)])
   for(let k=0;k<pts.length;k++)lines.push([...pts[k],...pts[(k+1)%pts.length]])
   streets.build(id,pts,ys)
  }
  if(incremental)await pause()
  if(i===floor(temple.x/512)&&j===floor(temple.z/512))sanctuary(surface,part,streets,lines)
  const mappedTrees=[]
  roadside(this.street[key]||[],roads,surface,part,mappedTrees,X,Z)
  const labelled=new Set()
  for(const [a,b,c,d,w,u,v,id] of roads){
   const attrs=this.attributes[id]
   if(!attrs?.name||w<6||labelled.has(id)||labelled.size>=8||Math.hypot(c-a,d-b)<15)continue
   const angle=Math.atan2(b-d,c-a),x=(a+c)*.5+Math.sin(angle)*(w*.5+.65),z=(b+d)*.5+Math.cos(angle)*(w*.5+.65)
   if(x<X||x>=X+512||z<Z||z>=Z+512||roads.some(r=>r[7]!==id&&segment(x,z,r)[0]<r[4]/2+.4))continue
   const h=surface(x,z)
   part(x,h+1.35,z,.084,2.7,.084,angle,0x64695e,finishes.steel)
   streets.signs.add(x,h+2.6,z,angle+Math.PI/2,2.85,attrs['name:ar']||attrs.name,attrs['name:en']||attrs.name,'road')
   labelled.add(id)
  }
  streets.finish(obj)
  const detailGroups=[],bins=new Map<number,any[]>()
  for(const row of details){
   const k=clamp(floor(row[0]/128),0,3)+4*clamp(floor(row[2]/128),0,3)
   if(!bins.has(k))bins.set(k,[])
   bins.get(k).push(row)
  }
  for(const [k,rows] of bins){
   const blocks=new T.InstancedMesh(detailGeo.clone(),detailMat,rows.length),m=new T.Object3D()
   const finish=new T.InstancedBufferAttribute(new Uint8Array(rows.length*2),2,true)
   blocks.geometry.setAttribute('finishRM',finish)
   rows.forEach(([x,y,z,w,h,d,r,c,rm],k)=>{
    finish.array.set(rm,k*2)
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.y=r;m.updateMatrix()
    blocks.setMatrixAt(k,m.matrix);blocks.setColorAt(k,new T.Color(c))
   })
   blocks.userData={x:X+(k%4)*128+64,z:Z+floor(k/4)*128+64}
   blocks.castShadow=true;blocks.receiveShadow=true;obj.add(blocks);detailGroups.push(blocks)
  }
  if(incremental)await pause()
  const index=(segments,margin)=>{
   const cells=new Map<string,any[]>()
   for(const r of segments){
    for(let i=floor((Math.min(r[0],r[2])-margin)/32);i<=floor((Math.max(r[0],r[2])+margin)/32);i++)
     for(let j=floor((Math.min(r[1],r[3])-margin)/32);j<=floor((Math.max(r[1],r[3])+margin)/32);j++){
      const k=i+','+j
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(r)
     }
   }
   return cells
  }
  const lots=index(bounds,2),roadCells=index(roads,15)
  const grove=[]
  for(let k=0;k<650;k++){
   let x=X+rand()*512,z=Z+rand()*512,y=surface(x,z)
   const cell=floor(x/32)+","+floor(z/32)
   if(y<2||y>2100||lots.get(cell)?.some(([a,b,c,d])=>x>a-2&&x<c+2&&z>b-2&&z<d+2))continue
   if(roadCells.get(cell)?.some(r=>segment(x,z,r)[0]<r[4]/2+2))continue
   const kind=rand()<.25?1:rand()<.5?0:2
   const h=kind===1?7+rand()*8:kind===0?6+rand()*6:3+rand()*4
   grove.push([x-X,y,z-Z,h,kind,h*(kind===1?.26:.86+rand()*.45)])
   lines.push([x,z,x,z])
  }
  plantTrees(obj,grove.concat(mappedTrees))
  if(this.tiles.has(key)||incremental&&this.center!==center){
   obj.traverse(releaseMesh)
   ground.map.dispose();ground.dispose();return
  }
  this.tiles.set(key,{i,j,obj,roads,lines,ground,grid,shore,detailGroups,buildings,styles:streets.stats,walls:index(lines,1.1),roadCells});this.scene.add(obj)
 }
}
const terrainTemplate=new T.PlaneGeometry(512,512,256,256).rotateX(-Math.PI/2).translate(256,0,256)
const farMat=new T.MeshStandardMaterial({map:aerial,color:0xffffff,flatShading:false})
farMat.onBeforeCompile=s=>{
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 n=normalize(vNormal);
 float slope=1.-abs(inverseTransformDirection(n,viewMatrix).y);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.32,.23),.32*smoothstep(.025,.19,slope));`)
}
