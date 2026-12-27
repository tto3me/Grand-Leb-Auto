import {Signs} from './signage'
import {finishes} from './pbr'
import * as T from 'three'
import {FacadeInstances,roofs,solid} from './facades'
const {abs,min,max,hypot,floor,round}=Math
const pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r*a.length))]
import {design,positive,tint} from './building-profile'
const flat=[0xbba990,0xc3b9ab,0x9a9287,0xc8b99e,0xd3c9b9]
class Batch{
 rm:number[]=[];v:number[]=[];uv:number[]=[];color:number[]=[]
 constructor(public mat:T.Material,public X:number,public Z:number){}
 vertex(x,y,z,c:T.Color,u=0,v=0,rm=finishes.masonry){
  this.v.push(x-this.X,y,z-this.Z);this.color.push(c.r,c.g,c.b)
  if(this.mat!==solid)this.uv.push(u,v);else this.rm.push(...rm)
 }
 finish(obj){
  if(!this.v.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
  if(this.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  if(this.rm.length)g.setAttribute('finishRM',new T.Uint8BufferAttribute(this.rm,2,true))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,this.mat)
  mesh.castShadow=mesh.receiveShadow=true;obj.add(mesh)
 }
}
function clip(poly,distance){
 const result=[]
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b)
  if(da>=0)result.push(a)
  if((da<0)!==(db<0))result.push([a[0]+(b[0]-a[0])*da/(da-db),a[1]+(b[1]-a[1])*da/(da-db)])
 }
 return result
}
const columns=new T.CylinderGeometry(1,1,1,12)
const dome=new T.SphereGeometry(1,18,8,0,Math.PI*2,0,Math.PI/2)
const spire=new T.ConeGeometry(1,1,16)
const roundMat=new T.MeshStandardMaterial({roughness:.7})
export class Streetscape{
 signs=new Signs()
 wall:FacadeInstances;tile:Batch;base:Batch;stats:Record<string,number>={};cyl=[];domes=[];spires=[]
 constructor(public X:number,public Z:number,public data,public part,public roads,public surface,public details){
  this.wall=new FacadeInstances(X,Z);this.tile=new Batch(roofs,X,Z);this.base=new Batch(solid,X,Z)
 }
 finish(obj){
  this.signs.finish(obj,this.X,this.Z)
  this.wall.finish(obj);this.tile.finish(obj);this.base.finish(obj)
  for(const [geo,list] of [[columns,this.cyl],[dome,this.domes],[spire,this.spires]] as any){
   if(!list.length)continue
   const mesh=new T.InstancedMesh(geo,roundMat,list.length),o=new T.Object3D()
   list.forEach(([x,y,z,r,h,c],i)=>{
    o.position.set(x-this.X,y,z-this.Z);o.scale.set(r,h,r);o.updateMatrix()
    mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(c))
   })
   mesh.castShadow=mesh.receiveShadow=true;obj.add(mesh)
  }
 }
 build(id,pts,ys){
  const survey=this.data.urban?.[id]
  const cfg=design(id,pts,Math.max(...ys),this.data)
  const {x,z,side,longest,family,levels,rand,area,wall,roof,tags,tower}=cfg
  this.stats[family]=(this.stats[family]||0)+1
  const n=pts.length,part=this.part
  if(cfg.length<.1||area<1)return
  const ground= Math.max(...ys),bottom=Math.min(...ys)-1
  const start=pts[longest],end=pts[(longest+1)%n],ux=(end[0]-start[0])/cfg.length,uz=(end[1]-start[1])/cfg.length
  const U=([a,b])=>(a-x)*ux+(b-z)*uz,V=([a,b])=>(b-z)*ux-(a-x)*uz
  const us=pts.map(U),vs=pts.map(V),u0=min(...us),u1=max(...us),v0=min(...vs),v1=max(...vs)
  const width=u1-u0,depth=v1-v0,half=min(width,depth)/2
  const center=(a,b)=>[x+a*ux-b*uz,z+a*uz+b*ux]
  const [cx,cz]=center((u0+u1)/2,(v0+v1)/2)
  const angled=['gabled','hipped','half-hipped','pyramidal','double_saltbox'].includes(roof)
  const shed=['industrial','outbuilding','greenhouse'].includes(family),green=family==='greenhouse'
  const rise=angled?min(positive(tags['roof:height'])||half*(shed?.24:.48),shed?2.2:4.7):0
  const top=ground+max(2.2,cfg.height-(positive(tags.height)?rise:0)),floorH=(top-ground)/levels
  const contours=pts.map(([a,b])=>new T.Vector2(a,b))
  const faces=T.ShapeUtils.triangulateShape(contours,[])
  const cap=new T.Color(green?0xb7d4ca:pick(flat,rand()))
  for(const tri of faces)for(const k of tri)this.base.vertex(...[pts[k][0],top,pts[k][1],cap] as [number,number,number,T.Color])
  if(id===201251194){
   // Approximate silhouette from Zaid.Ibrahim87's 2018 street photograph.
   const blue=0x488abc,sand=0xcf9d64,trim=0xf0cd91
   const crown=(a,b,h,r)=>{
    this.cyl.push([a,top+h/2,b,r*1.04,h,sand],[a,top+h,b,r*1.08,.56,trim])
    this.domes.push([a,top+h+.18,b,r,r*.79,blue])
    this.spires.push([a,top+h+r*.79+1.4,b,.45,3,0xb99246])
   }
   crown(1946,-30089,11,15)
   for(const [a,b] of [[1928,-30091],[1964,-30086],[1949,-30106],[1943,-30072]])crown(a,b,3,8)
   for(const [a,b] of [[1924,-30116],[1973,-30105],[1918,-30064],[1963,-30064]]){
    this.cyl.push([a,top+18,b,1.93,38,sand],[a,top+39,b,1.42,5,sand])
    for(const y of [15,25,35])this.cyl.push([a,top+y,b,2.7,.88,trim],[a,top+y-.86,b,2.28,.96,sand])
    this.spires.push([a,top+46,b,1.7,10,0x53758a],[a,top+52,b,.27,2.6,0xc3a352])
   }
  }else if(angled){
   // Intersect each footprint triangle with the roof planes. Roofs stay
   // aligned with their own walls even on irregular or rotated parcels.
   const planes=[p=>V(p)-v0,p=>v1-V(p)]
   if(roof!=='gabled'&&roof!=='double_saltbox')planes.push(p=>U(p)-u0,p=>u1-U(p))
   const roofTint=new T.Color(shed?tint(tags['roof:colour'],green?0xa9d0c6:pick([0x8c9697,0x8b5a4a,0x586f81,0xb7b9b6],rand())):cfg.roofColor)
   const height=p=>top+.09+rise*min(...planes.map(fn=>fn(p)))/max(.2,planes.length===2?depth/2:half)
   for(let j=0;j<planes.length;j++)for(const tri of faces){
    let poly=tri.map(i=>pts[i])
    for(let k=0;k<planes.length&&poly.length;k++)if(j!==k)poly=clip(poly,p=>planes[k](p)-planes[j](p))
    for(let i=1;i<poly.length-1;i++)for(const p of [poly[0],poly[i],poly[i+1]]){
     const u=j<2?U(p):V(p),v=j<2?V(p):U(p)
     const batch=shed?this.base:this.tile
     batch.vertex(p[0],height(p),p[1],roofTint,u/3.6,v/3.2,green?finishes.glass:finishes.sheet)
    }
   }
   const edgeColor=new T.Color(wall)
   for(let k=0;k<n;k++){
    const a=pts[k],b=pts[(k+1)%n]
    const sub=max(2,min(22,Math.ceil(hypot(a[0]-b[0],a[1]-b[1]))))
    const along=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    for(let i=0;i<sub;i++){
     const p=along(i/sub),q=along((i+1)/sub)
     for(const [t,h] of [[p,top],[q,top],[q,height(q)],[p,top],[q,height(q)],[p,height(p)]] as any)
      this.base.vertex(t[0],h,t[1],edgeColor)
    }
   }
  }else if(roof==='dome'||roof==='onion'){
   const r=min(half*.73,6)
   this.domes.push([cx,top,cz,r,r*.79,tint(tags['roof:colour'],0xa9aba0)])
   this.cyl.push([cx,top+.16,cz,r*1.04,.4,0xdbcfb2])
  }else if(area>58&&area<900&&n<10&&this.details.length<16500){
   const angle=Math.atan2(-uz,ux)
   if(tower||rand()<.28){
    part(cx,top+1.24,cz,min(4,width*.38),2.48,min(4,depth*.34),angle,wall)
    part(cx,top+2.55,cz,min(4.4,width*.42),.2,min(4.4,depth*.38),angle,0xe2ded0)
   }
   if(!shed&&rand()<.72){
    const [a,b]=center((u0+u1)/2+width*.26,(v0+v1)/2)
    const tank=rand()<.43?0x383c3b:0xe3ddc8
    this.cyl.push([a,top+.7,b,.67,1.4,tank],[a,top+1.47,b,.36,.15,tank])
    if(survey?.solar==null&&width>10&&rand()<.51){
     const [j,k]=center((u0+u1)/2-width*.3,(v0+v1)/2)
     part(j,top+.31,k,2.4,.15,1.85,angle,0x273c51,finishes.glass)
     part(j,top+.16,k,1.84,.32,1.4,angle,0x787777)
    }
   }
  }
  if(survey?.solar&&roof==='flat'){
   const angle=Math.atan2(-uz,ux)
   for(const side of [-1,1]){
    const [sx,sz]=center((u0+u1)/2+side*1.52,(v0+v1)/2)
    part(sx,top+.52,sz,2.95,.32,2.1,angle,0x243b52,finishes.glass)
   }
  }
  // Favor the side facing the closest mapped road for the public entrance.
  let front=longest,best=Infinity
  if(!shed)for(const [a,b,c,d] of this.roads){
   if(x<min(a,c)-55||x>max(a,c)+55||z<min(b,d)-55||z>max(b,d)+55)continue
   const dx=c-a,dz=d-b,t=min(1,max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
   const px=a+dx*t,pz=b+dz*t
   for(let k=0;k<n;k++){
    const [f,g]=pts[k],[j,l]=pts[(k+1)%n],len=hypot(j-f,l-g)
    if(len<3.6||side*((l-g)*(px-f)-(j-f)*(pz-g))<=0)continue
    const score=hypot(px-(f+j)/2,pz-(g+l)/2)-min(12,len)*.27
    if(score<best){best=score;front=k}
   }
  }
  const shade=pick([0x23544c,0x8a4431,0x4b606c,0xc1ac83,0x714734,0x475343],rand())
  const variant=floor(rand()*8)
  const glazed=family==='modern'||family==='commercial'
  const balcony=rand()
  const row=({stone:1,plaster:2,terrace:3,apartments:3,modern:4,commercial:5,industrial:6,outbuilding:6,greenhouse:6,mosque:0,sanctuary:0,civic:3,villa:2,frame:5}[family]??2)
  for(let k=0;k<n;k++){
   const [a,b]=pts[k],[c,d]=pts[(k+1)%n],dx=c-a,dz=d-b,len=hypot(dx,dz)
   if(len<.01)continue
   const rot=Math.atan2(-dz,dx),nx=side*dz/len,nz=-side*dx/len
   const midX=(a+c)*.5,midZ=(b+d)*.5,facing=k===front,base=this.surface(midX,midZ)
   const put=(t,off,y,w,h,depth,tint,rm=finishes.masonry)=>part(a+t*dx+nx*off,y,b+t*dz+nz*off,w,h,depth,rot,tint,rm)
   const band=(l,h,slot,repeats,floors,color=wall,left=0,right=1)=>{
    if(h-l<.02)return
    this.wall.add(a+dx*left,l,b+dz*left,dx*(right-left),h-l,dz*(right-left),slot,repeats,floors,color)
   }
   if(id===201251194){
    band(bottom,ground,61,max(1,round(len/4)),1)
    band(ground,top,len>7?62:61,max(1,round(len/10)),1)
    put(.5,.23,top-.13,len,.52,.62,0xedd3a6)
    continue
   }
   const stone=family==='stone'||family==='sanctuary'||family==='mosque'
   const business=this.data.shops?.[id]
   if(business&&facing&&len>3&&best<28){
    const [ar,en,type]=business
    this.signs.add(midX+nx*.12,base+2.93,midZ+nz*.12,rot+(side>0?Math.PI:0),min(5.3,len*.93),ar,en,type)
   }
   const shop=(!!business||family==='shop'||family==='commercial'||tower&&best<18&&variant%3===0)&&facing
   const floorY=top-floorH*(levels-1)
   const sill=min(base,floorY-2.42)
   band(bottom,sill,61,max(1,round(len/4)),max(1,round((sill-bottom)/3)),0xeae0cd)
   if(green)band(sill,top,63,1,1,0xbfd9d4)
   else if(facing&&survey?.front==='parking')band(sill,floorY,60,max(1,round(len/5)),1)
   else if(facing&&survey?.front==='retail'||shop)band(sill,floorY,58+variant%2,max(1,round(len/4.6)),1)
   else if(shed)band(sill,floorY,len>5&&facing?60:52+variant%4,max(1,round(len/5.5)),1)
   else if(facing&&len>3.5){
    const width=min(.46,3.8/len),l=(1-width)/2
    const panel=stone?8+variant:row*8+variant
    band(sill,floorY,panel,max(1,round(len*l/3.7)),1,wall,0,l)
    band(sill,floorY,stone?57:56,1,1,wall,l,1-l)
    band(sill,floorY,panel,max(1,round(len*l/3.7)),1,wall,1-l,1)
   }else band(sill,floorY,len<2.4?63:row*8+variant,max(1,round(len/(stone?4.6:3.7))),1)
   if(levels>1){
    const bay=max(1,round(len/(glazed?4.8:3.48)))
    if(stone&&facing&&len>7){
     const l=max(.1,(1-6.8/len)/2)
     band(floorY,top,8+variant,max(1,round(len*l/3.7)),levels-1,wall,0,l)
     band(floorY,top,variant,1,levels-1,wall,l,1-l)
     band(floorY,top,8+variant,max(1,round(len*l/3.7)),levels-1,wall,1-l,1)
    }else{
     const slot=len<2.25||(!facing&&len<6&&variant===2)?63:row*8+variant
     band(floorY,top,slot,bay,levels-1)
    }
   }
   if(this.details.length>22000||len<1.6)continue
   const trim=stone?0xeedab3:glazed?0x55504a:0xe6dcc9
   put(.5,0,top, len+.18,angled?.19:.36,angled?.57:.25,angled?0x8e4e34:trim)
   if(shop&&!business){
    put(.5,.57,floorY-.4,len*.97,.12,1.32,shade,finishes.fabric)
    put(.5,1.18,floorY-.54,len*.97,.24,.08,shade,finishes.fabric)
    put(.5,.05,base+.09,len,.18,.84,0xb9afa1)
   }else if(facing&&!shed)put(.5,.36,base+2.44,2.15,.16,.85,trim)
   if(family==='frame'){
    for(let u=0;u<len;u+=4)put(u/len,0,(top+base)/2,.4,top-base,.42,0x999488)
   }
   if(shed||levels<2)continue
   const porch=stone||family==='villa'||family==='terrace'
   for(let j=1;j<levels&&j<=18;j++){
    const y=top-j*floorH
    if(y<max(ys[k],ys[(k+1)%n])+.75)continue
    if((facing||tower&&len>9&&k%2===0)&&len>4.5&&(porch||tower||family==='plaster'&&variant<3)){
     const wide=family==='terrace'||tower&&balcony>.61
     const w=stone?min(6.6,len*.68):wide?len*.94:min(6,len*.47)
     const pos=wide||stone?.5:variant%3===0?.27:variant%3===1?.73:.5
     const depth=stone?1.12:glazed?1.52:1.26
     put(pos,depth/2-.05,y,w,.19,depth+.14,trim)
     put(pos,depth,y+.98,w,.062,.083,0x383937,finishes.steel)
     if(!stone&&balcony>.32)put(pos,depth,y+.45,w,.74,.12,glazed?0x567985:wall,glazed?finishes.glass:finishes.masonry)
     else if(this.details.length<15000){
      const bars=min(18,Math.ceil(w/.31))
      for(let m=0;m<=bars;m++)put(pos+(m/bars-.5)*w/len,depth,y+.51,.041,.93,.041,0x46413a,finishes.steel)
     }
     for(const s of [-1,1])put(pos+s*w*.49/len,depth*.5,y+.52,.08,.91,depth,glazed?0x567985:trim,glazed?finishes.glass:finishes.masonry)
     if(!stone&&(j+variant)%3===1)put(pos,.69,y+floorH-.34,w,.12,1.45,shade,finishes.fabric)
     if(j===1&&family==='villa')for(const s of [-1,1])put(pos+s*w*.43/len,depth*.9,y+floorH*.5,.23,floorH,.23,trim)
    }else if(family==='civic'||family==='frame'||glazed)put(.5,0,y,len,.21,.49,trim)
    if(!facing&&k%2===0&&len>5&&j%2&&variant%3===1){
     put(.22,.21,y+2,.88,.57,.45,0xcac6b9,finishes.enamel)
     put(.22,.445,y+2,.48,.42,.032,0x727572,finishes.steel)
    }
   }
  }
 }
}

