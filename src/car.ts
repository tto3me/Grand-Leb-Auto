import {vehicleMaterials} from './finishes'
import {coachwork} from './body'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {clamp} from './world'
export const models=[
 {name:'Touring S',type:'Sport sedan',mass:1480,kw:178,grip:1.02,cg:.51,drag:.63,power:6.4,base:2.72,height:1.43},
 {name:'Heritage 86',type:'Classic',mass:1310,kw:109,grip:.89,cg:.56,drag:.72,power:4.7,base:2.56,height:1.49},
 {name:'Summit 4',type:'SUV',mass:2110,kw:192,grip:.93,cg:.73,drag:.97,power:5.2,base:2.86,height:1.88}]
export class Car{
 x=0;z=0;y=0;angle=0;v=0;vy=0;steer=0;roll=0;pitch=0;spin=0;safe=null;impact=0
 group=new T.Group();wheels=[];lights=false;lamps=[];type=0
 materials=vehicleMaterials()
 paint=this.materials.paint;red=this.materials.red
 constructor(public world){this.model(0)}
 model(type){
  this.type=type
  const persistent=new Set(Object.values(this.materials).flat())
  this.group.traverse(o=>{
   if(o instanceof T.Mesh){
    if(o instanceof T.InstancedMesh)o.dispose()
    o.geometry.dispose()
    for(const mat of [o.material].flat())if(!persistent.has(mat)){mat.map?.dispose();mat.dispose()}
   }
   if(o instanceof T.SpotLight)o.dispose()
  })
  this.group.clear();this.wheels=[];this.lamps=[]
  const suv=type===2,classic=type===1,base=models[type].base,r=suv?.397:.336,h=models[type].height
  const {sidewall:rubber,alloy:silver,trim:black,tyre}=this.materials
  function add(parent,geo,material,x,y,z){
   let m=new T.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m
  }
  const box=(x,y,z,w,a,b,m,round=.025,parent=this.group)=>add(parent,new RoundedBoxGeometry(w,a,b,2,round),m,x,y,z)
  const belt=suv?1.13:.91,L=base/2+.92
  coachwork(this,box,belt,h,L,base,r,black,silver,rubber)
  for(const s of [-1,1]){
   const light=new T.SpotLight(0xffedc4,0,65,.48,.54,1.4)
   light.position.set(s*.65,.8,-L-.1);light.target.position.set(s*2,-.4,-15)
   this.group.add(light,light.target);this.lamps.push(light)
   for(const side of [-1,1]){
    const hub=new T.Group(),wheel=new T.Group()
    hub.position.set(.711*s,r,side*base/2);hub.add(wheel);this.group.add(hub)
    this.wheels.push({hub,wheel,side})
    for(const [rad,w,m] of [[r,.24,tyre],[r*.71,.255,silver],[r*.58,.26,black]] as any){
     add(wheel,new T.CylinderGeometry(rad,rad,w,32),m,0,0,0).rotation.z=Math.PI/2
    }
    for(let i=0;i<7;i++)box(.135*s,0,0,.026,.027,r*1.29,silver,.008,wheel).rotation.x=i*Math.PI/7
    add(wheel,new T.CylinderGeometry(.065,.065,.285,20),silver,0,0,0).rotation.z=Math.PI/2
    add(wheel,new T.TorusGeometry(r*.705,.012,6,40),silver,.135*s,0,0).rotation.y=Math.PI/2
   }
  }
  const ao=document.createElement('canvas');ao.width=ao.height=64
  const g=ao.getContext('2d')!,gradient=g.createRadialGradient(32,32,1,32,32,32)
  gradient.addColorStop(0,'rgba(0,0,0,.92)');gradient.addColorStop(.63,'rgba(0,0,0,.58)');gradient.addColorStop(1,'rgba(0,0,0,0)')
  g.fillStyle=gradient;g.fillRect(0,0,64,64)
  const shade=new T.Mesh(new T.PlaneGeometry(3.35,6.65),new T.MeshBasicMaterial({map:new T.CanvasTexture(ao),transparent:true,depthWrite:false}))
  shade.rotation.x=-Math.PI/2;shade.position.y=.045;this.group.add(shade)
  if(suv)for(const s of [-1,1])box(s*.6,h+.066,.55,.06,.076,2.4,silver)
 }

 entrySpeed=0;flooded=false;wetness=0;loose=false;lateral=0;yaw=0;accel=0;corner=0;gear=1;rpm=850;shift=0
 resetMotion(){
  this.v=this.lateral=this.yaw=this.steer=this.vy=this.pitch=this.roll=this.accel=this.corner=this.shift=0
  this.flooded=false;this.gear=1;this.rpm=850;this.impact=0
 }
 spawn(x,z,r){
  this.x=x;this.z=z;this.angle=Math.atan2(r[2]-r[0],r[1]-r[3])
  this.resetMotion()
  this.safe=[x,z,this.angle];this.pose(0,true)
 }
 recover(){
  ;[this.x,this.z,this.angle]=this.safe;this.resetMotion();this.pose(0,true)
 }
 steeringLimit(){return .61/(1+.012*this.v*this.v)}
 step(dt,keys,input?:{wheel:number,gas:number,brake:number}){
  const cfg=models[this.type],d=this.world.closest(this.x,this.z)
  const road=d.d<(d.r?.[4]||0)*.5,hand=keys.has('Space')
  this.loose=!road||!!d.r?.[8]
  const throttle=input?.gas??(Number(keys.has('KeyW'))-Number(keys.has('KeyS')))
  const brake=hand?1:input?.brake??Number(throttle*this.v<-.02)
  const steer=input?.wheel??(Number(keys.has('KeyD'))-Number(keys.has('KeyA')))
  const target=steer*this.steeringLimit(),speed=Math.abs(this.v)
  this.steer+=clamp((target-this.steer)*dt*(steer?9:18),-1.95*dt,1.95*dt)
  this.red.emissiveIntensity=brake>.02?3:this.lights?.75:.22
  this.materials.lamp.emissiveIntensity=this.lights?4:0
  for(const l of this.lamps)l.intensity=this.lights?420:0

  const ratio=[3.75,2.24,1.52,1.13,.91,.72],radius=this.type===2?.397:.336
  const rpm=speed*60*3.65/(Math.PI*2*radius)
  this.shift=Math.max(0,this.shift-dt)
  if(!this.shift){
   if(rpm*ratio[this.gear-1]>5720&&this.gear<6){this.gear++;this.shift=.2}
   else if(this.gear>1&&rpm*ratio[this.gear-1]<1750){this.gear--;this.shift=.15}
  }
  this.rpm+=(Math.max(850+Math.abs(throttle)*550,rpm*ratio[this.gear-1])-this.rpm)*dt*12
  const grip=road?(d.r[8]?.68:cfg.grip*1.08*(1-.12*this.wetness)):this.type===2?.65:.48
  const torque=cfg.kw*1000/(5200*Math.PI/30)*(.85+.25*Math.sin(this.rpm/6400*Math.PI))
  const thrust=Math.min(cfg.power,torque*ratio[this.gear-1]*3.65*.89/(radius*cfg.mass))
  const drive=brake?0:throttle*thrust*(this.shift?.14:1)
  const drag=.61*cfg.drag*this.v*speed/cfg.mass
  const grade=speed>.12||throttle?9.81*Math.sin(this.pitch):0
  const resist=(road?.14:.94+speed*.22)+(!throttle?.32:0)
  const limit=9.81*grip
  let v=this.v+dt*(clamp(drive,-limit,limit)-grade-drag)
  v=Math.sign(v)*Math.max(0,Math.abs(v)-dt*(resist+Math.min(limit,brake*(hand?7.4:10))))
  v=clamp(v,-11,61)
  this.accel+=((v-this.v)/dt-this.accel)*dt*10
  // Single-track dynamics with front and rear slip, load transfer and combined grip.
  const lf=cfg.base*.46,lr=cfg.base-lf
  const front=clamp((lr-this.accel*cfg.cg/9.81)/cfg.base,.23,.78)
  // Reserve lateral authority under ABS and damp excess yaw on lift-off.
  const available=Math.sqrt(Math.max(hand?.12:.42,1-((this.accel+grade)/limit)**2))
  const tire=(slip,load,stiffness)=>limit*available*load*Math.tanh(stiffness*slip/grip)
  const fyF=tire(this.steer-Math.atan2(this.lateral+lf*this.yaw,Math.max(2,v)),front,12)
  const fyR=tire(-Math.atan2(this.lateral-lr*this.yaw,Math.max(2,v)),1-front,16)*(hand?.24:1)
  const mix=clamp((v-3)/3,0,1)
  const slowYaw=v*Math.tan(this.steer)/cfg.base
  const dynYaw=this.yaw+dt*(lf*fyF-lr*fyR)/(.205*cfg.base**2)
  this.yaw=T.MathUtils.lerp(slowYaw,dynYaw,mix)
  this.lateral=T.MathUtils.lerp(slowYaw*lr,this.lateral+dt*(fyF+fyR-v*this.yaw),mix)
  if(!hand&&mix>0){
   const safe=limit*available/Math.max(4,speed)
   const targetYaw=clamp(slowYaw,-safe,safe)
   this.yaw+=(targetYaw-this.yaw)*dt*mix*(steer?3.5:9)
   const slipLimit=.035*speed+.2
   this.lateral+=(clamp(this.lateral,-slipLimit,slipLimit)-this.lateral)*dt*mix*12
  }
  this.corner+=(T.MathUtils.lerp(v*this.yaw,fyF+fyR,mix)-this.corner)*dt*8
  const angle=this.angle+this.yaw*dt,dx=Math.sin(angle),dz=-Math.cos(angle)
  const x=this.x+dt*(dx*v-dz*this.lateral),z=this.z+dt*(dz*v+dx*this.lateral)
  if([-cfg.base/2,0,cfg.base/2].some(k=>this.world.collision(x+k*dx,z+k*dz))){
   if([-cfg.base/2,0,cfg.base/2].some(k=>this.world.ocean?.(x+k*dx,z+k*dz))){
    this.entrySpeed=v;this.flooded=true;this.v=this.lateral=this.yaw=this.accel=this.rpm=0
    return
   }
   this.v=-.18*v;this.lateral=this.yaw=0;this.impact=performance.now()
  }else{
   this.x=x;this.z=z;this.v=v;this.angle=angle
   if(road&&this.y>1.5&&d.d<1.6&&speed>2&&Math.abs(Math.sin(this.angle-Math.atan2(d.r[2]-d.r[0],d.r[1]-d.r[3])))<.35)this.safe=[x,z,this.angle]
  }
  this.pose(dt,false)
 }
 pose(dt,snap){
  const a=this.angle,c=Math.cos(a),s=Math.sin(a),cfg=models[this.type],l=cfg.base/2
  const contact=(x,z)=>this.world.height(this.x+c*x-s*z,this.z+s*x+c*z)
  const fl=contact(-.711,-l),fr=contact(.711,-l),bl=contact(-.711,l),br=contact(.711,l)
  const target=(fl+fr+bl+br)/4+.016
  const spring=this.type===2?164:238
  this.vy+=((target-this.y)*spring-this.vy*Math.sqrt(spring)*1.58)*dt
  this.y+=this.vy*dt
  if(snap||this.y<target-.095){this.y=target;this.vy=0}
  const blend=snap?1:Math.min(1,dt*11)
  this.pitch+=(Math.atan((fl+fr-bl-br)/(4*l))+this.accel*cfg.cg*.008-this.pitch)*blend
  this.roll+=(Math.atan((fr+br-fl-bl)/3.4)+this.corner*cfg.cg*.013-this.roll)*blend
  this.group.position.set(this.x,this.y,this.z);this.group.rotation.set(this.pitch,-a,this.roll,'YXZ')
  const radius=this.type===2?.397:.336
  this.spin-=this.v*dt/radius
  for(const {wheel,hub,side} of this.wheels){
   const {x,z}=hub.position
   const gap=contact(x,z)-this.y+z*Math.sin(this.pitch)-x*Math.sin(this.roll)
   hub.position.y=radius+clamp(gap,-.16,.16)
   const steer=Math.tan(this.steer)
   hub.rotation.y=side<0?-Math.atan(steer/(1-steer*x/cfg.base)):0
   wheel.rotation.x=this.spin
  }
 }
}
