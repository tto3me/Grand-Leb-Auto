import {models} from './car'

const length=r=>Math.hypot(r[2]-r[0],r[3]-r[1])
function point(r,d,sign,extra=0){
 const l=length(r),dx=(r[2]-r[0])/l,dz=(r[3]-r[1])/l
 const edge=sign*(r[4]/2+.82+extra)
 return {x:r[0]+d*dx-dz*edge,z:r[1]+d*dz+dx*edge,dx,dz}
}
export function pedestrian(world,r,id,sign){
 for(const side of [sign,-sign])for(const fraction of [.45,.72,.24]){
  const dist=length(r)*fraction,p=point(r,dist,side)
  if(world.collision(p.x,p.z)||world.closest(p.x,p.z).d<r[4]/2)continue
  return {...p,r,id,sign:side,dist,dir:1,pace:1.04+id%8*.09,stride:id%5,
   avoid:0,fall:0,wait:0,vx:0,vz:0,think:0,extra:0,moving:true}
 }
}
function blocked(w,b,dx,dz,half,width){
 const x=w.x-b.x,z=w.z-b.z
 return Math.abs(x*dx+z*dz)<half+.18&&Math.abs(z*dx-x*dz)<width+.19
}
export function walk(dt,w,world,car,cars,edges){
 const dx=Math.sin(car.angle),dz=-Math.cos(car.angle)
 const lengthCar=models[car.type].base/2+.92
 const x=w.x-car.x,z=w.z-car.z,near=x*x+z*z<400
 const touch=near&&blocked(w,car,dx,dz,lengthCar,.94)
 if(w.fall>0){
  const u=w.x+w.vx*dt,v=w.z+w.vz*dt
  if(Math.abs(w.vx)+Math.abs(w.vz)>.02&&!world.collision(u,v)){w.x=u;w.z=v}
  else w.vx=w.vz=0
  w.vx*=1-4*dt;w.vz*=1-4*dt
  w.fall=Math.max(1,w.fall-dt)
  return 0
 }
 const speed=Math.hypot(car.v,car.lateral)
 if(touch&&speed>.45){
  const side=z*dx-x*dz<0?-1:1,force=Math.min(11,2+speed*.65)*Math.sign(car.v||1)
  w.fall=3.6;w.vx=dx*force-dz*side*4.5;w.vz=dz*force+dx*side*4.5
  w.moving=false;w.wait=0
  car.v*=1-Math.min(.12,76/models[car.type].mass*1.35)
  return Math.min(7,speed*.62)
 }
 w.think-=dt;w.avoid=Math.max(0,w.avoid-dt);w.wait=Math.max(0,w.wait-dt)
 if(w.think<=0){
  w.think=.095
  const forward=(x*dx+z*dz)*Math.sign(car.v)
  if(near&&speed>.5&&forward> -2&&forward<3+speed*1.35&&Math.abs(z*dx-x*dz)<2.45)w.avoid=1.1
  for(const a of cars){
   if(a.dx===undefined||Math.abs(a.x-w.x)>12||Math.abs(a.z-w.z)>12)continue
   if(blocked(w,a,a.dx,a.dz,3.8,1.05))w.avoid=.85
  }
  if(w.wait&&!w.avoid){w.moving=false;w.tx=w.x;w.tz=w.z;return 0}
  const dist=w.dist+w.dir*.55
  if(dist<0||dist>length(w.r)){
   const r=w.r,node=w.dir>0?r[6]:r[5],back=w.dir>0?r[5]:r[6]
   let next,score=.15
   for(const e of edges.get(node)||[]){
    if(e[6]===back||e[4]>9||length(e)<2)continue
    const dot=((e[2]-e[0])*w.dx+(e[3]-e[1])*w.dz)/length(e)
    if(dot>score){score=dot;next=e}
   }
   if(next){w.r=next;w.sign*=w.dir;w.dist=0;w.dir=1}
   else{w.dir*=-1;w.wait=.4+w.id%4*.25}
  }
  let target
  for(const extra of w.avoid?[2.1,1.35,.65,0]:[0,.55,-.32,1.1]){
   const p=point(w.r,w.dist+w.dir*.55,w.sign,extra)
   if(world.collision(p.x,p.z))continue
   if(near&&Math.hypot(p.x-car.x,p.z-car.z)<2.4&&!w.avoid)continue
   if(cars.some(a=>a.dx!==undefined&&blocked(p,a,a.dx,a.dz,2.2,1.01)))continue
   target=p;break
  }
  if(!target){w.dir*=-1;w.wait=.45;w.tx=w.x;w.tz=w.z;w.moving=false;return 0}
  w.tx=target.x;w.tz=target.z
 }
 const a=w.tx-w.x,b=w.tz-w.z,d=Math.hypot(a,b)
 if(d<.02)return 0
 const step=Math.min(d,dt*(w.avoid?3.5:w.pace))
 const u=w.x+step*a/d,v=w.z+step*b/d
 if(world.collision(u,v)){w.dir*=-1;w.wait=.6;w.think=0;w.moving=false;return 0}
 w.dx=a/d;w.dz=b/d;w.x=u;w.z=v;w.moving=true;w.stride+=step*4.65
 const r=w.r
 w.dist=((u-r[0])*(r[2]-r[0])+(v-r[1])*(r[3]-r[1]))/length(r)
 return 0
}
