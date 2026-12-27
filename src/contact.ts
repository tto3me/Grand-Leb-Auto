import {models} from './car'

// Four separating axes of the two oriented chassis, in the road plane.
export function contact(c,a,world){
 const x=a.x-c.x,z=a.z-c.z
 if(x*x+z*z>27)return 0
 const fx=Math.sin(c.angle),fz=-Math.cos(c.angle),dx=a.dx,dz=a.dz
 const cfg=models[c.type],L=cfg.base*.5+.92
 let depth=Infinity,nx=0,nz=0
 for(const [u,v] of [[fx,fz],[-fz,fx],[dx,dz],[-dz,dx]]){
  const gap=x*u+z*v
  const overlap=L*Math.abs(u*fx+v*fz)+.94*Math.abs(v*fx-u*fz)
   +2.12*Math.abs(u*dx+v*dz)+.9*Math.abs(v*dx-u*dz)-Math.abs(gap)
  if(overlap<=0)return 0
  if(overlap<depth){depth=overlap;nx=gap<0?-u:u;nz=gap<0?-v:v}
 }
 const share=cfg.mass/(cfg.mass+1550)
 const move=(b,t)=>{const X=b.x+nx*t,Z=b.z+nz*t
  if(world.collision(X,Z))return false
  b.x=X;b.z=Z;return true}
 const correction=Math.max(0,depth-.002)*.92
 const free=move(a,correction*share)
 if(!move(c,-correction*(free?1-share:1))&&free)move(a,correction*(1-share))
 a.hit=true
 const along=nx*fx+nz*fz,side=nz*fx-nx*fz
 const closing=c.v*along+c.lateral*side-a.vx*nx-a.vz*nz
 if(closing<=0)return 0
 const impulse=closing*(closing>2?1.12:1)
 const kick=impulse*(free?1-share:1)
 c.v-=kick*along;c.lateral-=kick*side
 const arm=Math.max(-1.6,Math.min(1.6,(x*nz-z*nx)*.5))
 c.yaw-=Math.max(-1,Math.min(1,kick*arm*.21))
 if(free){
  a.vx+=nx*impulse*share;a.vz+=nz*impulse*share
  a.spin+=Math.max(-1.6,Math.min(1.6,impulse*share*arm*.24))
 }
 if(closing>1)c.impact=performance.now()
 return closing
}
