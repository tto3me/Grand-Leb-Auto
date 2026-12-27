export const len=r=>Math.hypot(r[2]-r[0],r[3]-r[1])
export function extend(path,edges,world,remaining){
 for(let j=0;remaining<360&&j<55;j++){
  const prev=path.at(-1),options=edges.get(prev[6])||[]
  let best=-Infinity,next,turn
  for(const e of options){
   const tags=world.attributes[e[7]]||{}
   if((tags.oneway==='yes'||tags.highway==='motorway')&&e.length===8)continue
   if(tags.oneway==='-1'&&e.length!==8)continue
   if(e[6]===prev[5]){turn=e;continue}
   const dot=((e[2]-e[0])*(prev[2]-prev[0])+(e[3]-e[1])*(prev[3]-prev[1]))/(len(e)*len(prev))
   const score=dot+(prev[7]===e[7]?.55:0)
   if(score>best){best=score;next=e}
  }
  next??=turn
  if(!next)break
  path.push(next);remaining+=len(next)
 }
 return remaining
}
function speedGoal(a,car,cars,walkers){
 let goal=a.cruise
 function check(b,person=false){
  const x=b.x-a.x,z=b.z-a.z,d=x*a.dx+z*a.dz
  if(d<=0||d>23||Math.abs(z*a.dx-x*a.dz)>(person?1.27:1.88))return
  const heading=b.dx*a.dx+b.dz*a.dz
  // At crossing approaches, let the first vehicle clear the conflict.
  if(b!==car&&!person&&!b.parked&&!b.hit&&Math.abs(heading)<.65&&b.id>a.id&&d>4.5)return
  const v=b===car?Math.max(0,car.v*(Math.sin(car.angle)*a.dx-Math.cos(car.angle)*a.dz)):(b.parked||b.hit||person?0:Math.max(0,heading*(b.speed||0)))
  const gap=d-(person?2.9:4.85)
  goal=Math.min(goal,Math.sqrt(Math.max(0,v*v+12*(gap-.65*a.speed))))
 }
 check(car)
 for(const b of cars)if(b!==a)check(b)
 for(const w of walkers)check(w,true)
 return goal
}
export function advance(a,dt,world,car,cars,walkers,edges){
 const initialized=a.dx!==undefined
 if(initialized&&!a.parked){
  a.plan=(a.plan||0)-dt
  if(a.plan<=0){
   a.plan=.085
   a.goal=speedGoal(a,car,cars,walkers)
   a.queue=a.goal<.1&&a.speed<.2?(a.queue||0)+.085:0
   // Leave clearance for stopped traffic. Only turn back on a two-way road.
   if(a.queue>4+a.id%3){
    const r=a.path[0],tags=world.attributes[r[7]]||{}
    const back=edges.get(r[6])?.find(e=>e[6]===r[5])
    const clear=cars.every(b=>a===b||Math.hypot(b.x-a.x,b.z-a.z)>3.6)
    if(back&&clear&&tags.highway!=='motorway'&&!['yes','-1'].includes(tags.oneway)){
     a.path=[back];a.dist=len(r)-a.dist;a.queue=0
    }
   }
   if(a.path.length<4&&edges.size)extend(a.path,edges,world,a.path.reduce((d,r)=>d+len(r),-a.dist))
   if(a.path.length>1){
    const r=a.path[1],turn=((r[2]-r[0])*a.dx+(r[3]-r[1])*a.dz)/len(r)
    if(turn<.8)a.goal=Math.min(a.goal,Math.sqrt(9+7*Math.max(0,len(a.path[0])-a.dist)))
   }
  }
  a.speed=Math.max(a.speed-8.5*dt,Math.min(a.goal,a.speed+2.7*dt))
  a.dist+=a.speed*dt
 }
 while(a.path.length>1&&a.dist>len(a.path[0]))a.dist-=len(a.path.shift())
 const r=a.path[0],l=len(r)
 if(a.dist>=l){a.dist=l;a.speed=0}
 const dx=(r[2]-r[0])/l,dz=(r[3]-r[1])/l
 const side=a.offset??Math.min(1.7,r[4]*.23)
 const cx=r[0]+a.dist*dx,cz=r[1]+a.dist*dz
 let x=cx-dz*side,z=cz+dx*side
 if(!initialized&&(world.collision(x,z)||Math.hypot(x-car.x,z-car.z)<25)){
  a.invalid=true;return false
 }
 if(!a.parked&&world.collision(x,z)){
  for(const offset of [side*.65,.3,0,-.55]){
   x=cx-dz*offset;z=cz+dx*offset
   if(!world.collision(x,z))break
  }
  if(world.collision(x,z)){
   a.speed=0;a.vx=a.vz=0
   a.blocked=(a.blocked||0)+dt
   if(a.blocked>1.5&&edges.size){
    const back=edges.get(r[6])?.find(e=>e[6]===r[5])
    if(back&&!['yes','-1'].includes(world.attributes[r[7]]?.oneway)&&world.attributes[r[7]]?.highway!=='motorway'){
     a.path=[back];a.dist=l-a.dist;a.plan=0
    }
    a.blocked=0
   }
   return true
  }
 }
 a.blocked=0
 if(initialized&&!a.parked){
  const gap=Math.hypot(x-a.x,z-a.z)
  const mix=Math.min(1,(a.speed+2.2)*dt/Math.max(.001,gap))
  const angle=Math.atan2(a.dx,-a.dz)+Math.max(-2.2*dt,Math.min(2.2*dt,Math.atan2(a.dx*dz-a.dz*dx,a.dx*dx+a.dz*dz)))
  a.dx=Math.sin(angle);a.dz=-Math.cos(angle)
  a.x+=(x-a.x)*mix;a.z+=(z-a.z)*mix
 }else{a.x=x;a.z=z;a.dx=dx;a.dz=dz}
 a.vx=a.parked?0:a.dx*a.speed;a.vz=a.parked?0:a.dz*a.speed
 return true
}
