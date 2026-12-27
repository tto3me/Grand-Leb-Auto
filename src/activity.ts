import {dispatch,rescue,silence} from './rescue'
import {StreetModels} from './fleet'
import {interior,skin} from './cabin'
import {pedestrian,walk} from './walking'
import {extend,advance,len} from './traffic'
import {contact} from './contact'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {quality} from './effects'
const colors=[0xe7e2d7,0x535961,0x798991,0x28646a,0xb2412d,0xc0c8cc,0xe3ce94,0x233349]
const black=0x171b1f
function pool(geometry,material,n){
 const m=new T.InstancedMesh(geometry,material,n)
 m.frustumCulled=false;m.count=0;m.castShadow=m.receiveShadow=true
 m.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return m
}
const reverse=r=>[r[2],r[3],r[0],r[1],r[4],r[6],r[5],r[7]]

export class Activity{
 edges=new Map<number,any[]>()
 beacons=pool(new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}),200)
 windows=pool(new RoundedBoxGeometry(1,1,1,1,.12),new T.MeshStandardMaterial({color:0x6199ac,transparent:true,opacity:.17,depthWrite:false,roughness:.13}),30)
 people=pool(new RoundedBoxGeometry(1,1,1,1,.26),new T.MeshStandardMaterial({roughness:.72,envMapIntensity:1.45}),1800)
 cars=[];walkers=[];clock=0;last=0
 shells=pool(new RoundedBoxGeometry(1,1,1,1,.155),new T.MeshStandardMaterial({roughness:.31,metalness:.43}),160)
 parts=pool(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.6}),1300)
 wheels=pool(new T.CylinderGeometry(.31,.31,.2,12).rotateZ(Math.PI/2),new T.MeshStandardMaterial({roughness:.86}),192)
 root=new T.Object3D();item=new T.Object3D();matrix=new T.Matrix4();tint=new T.Color()
 models:StreetModels
 constructor(scene:T.Scene){this.models=new StreetModels(scene);this.windows.castShadow=false;scene.add(this.shells,this.parts,this.wheels,this.windows,this.people,this.beacons)}
 reset(){
  for(const w of this.walkers)silence(w)
  this.cars=[];this.walkers=[];this.last=0
  for(const m of [this.shells,this.parts,this.wheels,this.windows,this.people,this.beacons,...this.models.meshes])m.count=0
 }
 add(m,x,y,z,w,h,d,c,rotation=0){
  if(m.count>=m.instanceMatrix.count)return
  const o=this.item;o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.x=rotation;o.updateMatrix()
  m.setMatrixAt(m.count,this.matrix.multiplyMatrices(this.root.matrix,o.matrix))
  m.setColorAt(m.count++,this.tint.setHex(c))
 }
 seed(world,car){
  const max=[6,13,22][quality.value],edges=new Map<number,any[]>(),roads=[]
  for(const t of world.tiles.values()){

   for(const r of t.roads){
    if(r[4]<4||len(r)<.1||Math.abs(r[0]-car.x)>430||Math.abs(r[1]-car.z)>430)continue
    for(const e of [r,reverse(r)]){
     if(!edges.has(e[5]))edges.set(e[5],[])
     edges.get(e[5]).push(e)
    }
    const distance=Math.hypot(r[0]-car.x,r[1]-car.z)
    if(r[4]>=5&&distance>46&&distance<225&&len(r)>10)roads.push(r)
   }
  }
  this.edges=edges
  for(const r of roads.sort((a,b)=>Math.hypot(a[0]-car.x,a[1]-car.z)-Math.hypot(b[0]-car.x,b[1]-car.z))){
   const id=r[5],attr=world.attributes[r[7]]||{}
   if(attr.highway!=='motorway'&&this.walkers.length<max&&r[4]<=8&&len(r)>16&&!this.walkers.some(w=>w.id===id)){
    const sign=id%2?1:-1
    const w=pedestrian(world,r,id,sign)
    if(w)this.walkers.push(w)
   }
   if(this.cars.length>=max){if(this.walkers.length>=max)break;continue}
   if(this.cars.some(a=>a.id===id||Math.hypot(a.x-r[0],a.z-r[1])<24))continue
   const parked=id%4===0&&r[4]<=8
   const path=[attr.oneway==='-1'?reverse(r):r]
   if(!parked&&extend(path,edges,world,len(r))<65)continue
   const cruise=Math.min(Number(attr.maxspeed)||42,28+id%16)/3.6
   const role=parked?'parked':!this.cars.some(a=>a.role==='taxi')?'taxi':this.cars.length>=4&&!this.cars.some(a=>a.role==='police')?'police':id%8===1?'taxi':'civilian'
   this.cars.push({role,cruise,spin:0,offset:parked?r[4]/2+.62:null,path,id,x:r[0],z:r[1],parked,dist:len(r)*.33,speed:cruise})
  }
 }
 step(dt,world,car){
  let peak=0
  for(const a of this.cars){
   if(a.hit){
    const speed=Math.hypot(a.vx,a.vz),drag=Math.max(0,1-5.8*dt/Math.max(.001,speed))
    const x=a.x+a.vx*dt,z=a.z+a.vz*dt
    if(speed>.001&&world.collision(x,z)){a.vx*=-.1;a.vz*=-.1}
    else{a.x=x;a.z=z;a.vx*=drag;a.vz*=drag}
    const theta=Math.atan2(a.dx,-a.dz)+a.spin*dt
    a.dx=Math.sin(theta);a.dz=-Math.cos(theta);a.spin*=Math.exp(-3*dt)
   }else if(!advance(a,dt,world,car,this.cars,this.walkers,this.edges))continue
   peak=Math.max(peak,contact(car,a,world))
  }
  if(peak>0)car.pose(0,false)
  for(const w of this.walkers){
   peak=Math.max(peak,walk(dt,w,world,car,this.cars,this.edges))
   if(w.fall)dispatch(w,dt,this.edges,car)
  }
  return peak
 }
 frustum=new T.Frustum()
 bounds=new T.Sphere(new T.Vector3(),4)
 update(dt,world,car,night,camera?:T.PerspectiveCamera){
  if(camera){
   camera.updateMatrixWorld()
   this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  }
  const visible=(x,z)=>{
   if(!camera||(x-car.x)**2+(z-car.z)**2<400)return true
   this.bounds.center.set(x,world.height(x,z)+1,z)
   return this.frustum.intersectsSphere(this.bounds)
  }
  this.clock+=dt;this.last-=dt
  if(this.last<=0){this.last=.95;this.seed(world,car)}
  const batches=[this.parts,this.shells,this.wheels,this.windows,this.people,this.beacons,...this.models.meshes]
  for(const m of batches)m.count=0
  const body=this.root,box=this.parts
  this.cars=this.cars.filter(a=>{
   if(a.invalid||Math.hypot(a.x-car.x,a.z-car.z)>265)return false
   if(!a.dx&&!a.dz)return true
   const {x,z,id,dx,dz}=a
   if(!visible(x,z))return true
   const pitch=Math.atan((world.height(x+dx,z+dz)-world.height(x-dx,z-dz))/2)
   body.position.set(x,world.height(x,z)+.02,z)
   body.rotation.set(pitch,Math.atan2(-dx,-dz),0,'YXZ');body.updateMatrix()
   const distance=Math.hypot(x-car.x,z-car.z)
   const type=a.role==='taxi'?5:a.role==='police'?6:id%5,roof=type===2?1.84:type===6?1.96:type===5?1.65:1.47,belt=roof*.62,ceiling=roof-(type===2||type>=5?.115:0)
   const close=distance<[24,38,53][quality.value]
   this.add(this.models.cars[type][close?0:1],0,0,0,1.87,roof,4.24,0xffffff)
   if(close){
    interior((x,y,z,w,h,d,c,rot=0)=>this.add(this.people,x,y,z,w,h,d,c,rot),belt,ceiling,id,!a.parked)
    if(!a.parked)this.add(this.models.heads[id%3],-.39,ceiling-.245,-.20,1,1,1,0xffffff)
   }
   if(a.role==='police'&&a.responding)for(const side of [-1,1])
    this.add(this.beacons,side*.26,roof-.043,-.27,.46,.115,.23,Math.sin(this.clock*19)*side>0?(side>0?0x36aaff:0xff2020):0x162438)
   if(a.hit||a.speed<a.cruise-.5&&!a.parked)for(const s of [-1,1])
    this.add(this.beacons,s*.55,roof*.53,1.937,.23,.06,.148,0xf32b16)
   if(night)for(const s of [-1,1])this.add(this.beacons,s*.57,roof*.4,-1.913,.21,.057,.176,0xfff4cb)

   this.add(box,0,.49,2.12,.46,.115,.04,id%9===1?0xbb251e:0xf5f2e8)
   return true
  })
  this.walkers=this.walkers.filter(w=>{
   if(w.complete||Math.hypot(w.x-car.x,w.z-car.z)>235){silence(w);return false}
   if(!w.fall&&!visible(w.x,w.z))return true
   if(w.van)rescue(this,w,world)
   if(w.loaded)return true
   const {id,dx,dz}=w,{x,z,lift=0}=w.transfer||w
   const down=Math.min(1,(w.elapsed||0)*2.45)
   const slope=down?Math.atan((world.height(x+.8*dx,z+.8*dz)-world.height(x-.8*dx,z-.8*dz))/1.6):0
   const angle=down*(Math.PI*.5+slope*(1-lift))
   const ground=world.height(x,z)
   
   const pivot=.91*Math.max(0,Math.cos(down*Math.PI*.5))+.14*down+.9*lift
   body.position.set(x,ground+pivot,z)
   body.rotation.set(angle,Math.atan2(-dx,-dz),0,'YXZ')
   body.translateY(-.91);body.updateMatrix()
   const swing=w.moving?(w.avoid?.74:.46)*Math.sin(w.stride):0
   this.models.person(body,id%6+(w.fall||Math.hypot(x-car.x,z-car.z)<[18,32,40][quality.value]?0:7),swing)
   return true
  })
  for(const m of batches){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 }
}


