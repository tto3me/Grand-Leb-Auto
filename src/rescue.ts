import {len} from './traffic'
import {skin} from './cabin'

const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const mix=(a,b,t)=>a+(b-a)*t
export const deathTime=.75,arrival=deathTime+10
const board=arrival+8,leave=board+1
const buffers:Record<string,AudioBuffer>={}
const tracks=['cry','siren'].map(name=>({name,file:fetch('/'+name+'.wav').then(r=>r.arrayBuffer()).catch(()=>null)}))
let audio:AudioContext,master:GainNode
export function emergencyAudio(ac:AudioContext,active:boolean){
 if(!ac)return
 if(!master){
  audio=ac;master=ac.createGain();master.connect(ac.destination)
  for(const {name,file} of tracks)file.then(b=>ac.decodeAudioData(b)).then(b=>buffers[name]=b).catch(console.warn)
 }
 master.gain.setTargetAtTime(active?1:0,ac.currentTime,.025)
}
function play(name,volume){
 if(!buffers[name])return
 const src=audio.createBufferSource(),gain=audio.createGain()
 gain.gain.value=volume;src.buffer=buffers[name];src.loop=name==='siren'
 src.connect(gain).connect(master);src.start()
 return {src,gain}
}
export function silence(w){
 for(const key of ['cry','siren'])if(w[key]){
  w[key].src.stop();w[key].gain.disconnect();w[key]=null
 }
}
// Extend in both directions from the incident's road segment.
function route(w,edges){
 const r=w.r,l=len(r),dx=(r[2]-r[0])/l,dz=(r[3]-r[1])/l
 const off=Math.max(-l,Math.min(l,(w.x-r[0])*dx+(w.z-r[1])*dz))
 const legs=[{r,start:-off,end:l-off}]
 for(const s of [-1,1]){
  let node=s>0?r[6]:r[5],prev=s>0?r[5]:r[6],u=dx*s,v=dz*s
  let d=s>0?l-off:off
  for(let i=0;i<18&&d<78;i++){
   let best=-.36,next
   for(const e of edges.get(node)||[]){
    if(e[6]===prev)continue
    const score=((e[2]-e[0])*u+(e[3]-e[1])*v)/len(e)
    if(score>best){best=score;next=e}
   }
   if(!next)break
   const n=len(next)
   if(s>0)legs.push({r:next,start:d,end:d+n})
   else legs.unshift({r:[next[2],next[3],next[0],next[1],next[4]],start:-d-n,end:-d})
   prev=node;node=next[6];u=(next[2]-next[0])/n;v=(next[3]-next[1])/n;d+=n
  }
 }
 return (dist:number)=>{
  const {r,start,end}=legs.find(a=>dist<=a.end)||legs.at(-1)
  const dx=(r[2]-r[0])/(end-start),dz=(r[3]-r[1])/(end-start)
  const side=Math.min(1.45,r[4]*.21)
  return {x:r[0]+dx*(dist-start)-dz*side,z:r[1]+dz*(dist-start)+dx*side,dx,dz}
 }
}
export function dispatch(w,dt,edges,car){
 if(w.elapsed===undefined){
  w.elapsed=0;w.cry=play('cry',.52);w.route=route(w,edges)
 }
 const t=w.elapsed+=dt
 w.dead=t>=deathTime
 if(t<deathTime+2)return
 const distance=t<arrival?5-70*((arrival-t)/8)**1.45:5+Math.min(90,2.1*Math.max(0,t-leave)**2)
 w.van=w.route(distance)
 const d=Math.hypot(w.van.x-car.x,w.van.z-car.z)
 const loud=(clamp((t-deathTime-2)/1.2)*clamp((arrival-t)*2)+clamp((t-leave)*2)*clamp((leave+6.5-t)*.9))*.23/(1+d/26)
 if(loud>0&&!w.siren)w.siren=play('siren',0)
 if(w.siren&&Math.floor(t*30)!==Math.floor((t-dt)*30))
  w.siren.gain.gain.setTargetAtTime(loud,audio.currentTime,.05)
 w.loaded=t>=board
 w.complete=t>leave+6.5
}

export function rescue(t,w,world){
 const a=w.van,time=w.elapsed
 if(!a)return
 const {x,z,dx,dz}=a,root=t.root
 const yaw=Math.atan2(-dx,-dz)
 const pitch=Math.atan((world.height(x+dx,z+dz)-world.height(x-dx,z-dz))/2)
 root.position.set(x,world.height(x,z)+.02,z);root.rotation.set(pitch,yaw,0,'YXZ');root.updateMatrix()
 const white=0xf6f5ee,blue=0x11608a,glass=0x173441,dark=0x1d282c
 const box=(x,y,z,s,h,d,c)=>t.add(t.parts,x,y,z,s,h,d,c)
 t.add(t.models.cars[7][0],0,0,0,2.1,2.74,5.46,0xffffff)
 const open=clamp((time-arrival)*2)*clamp((leave-time)*2)
 box(0,1.44,2.716,.04,2.05,.04,dark)
 box(0,2.35,2.68,1.78,.11,.09,blue)
 if(open>0)box(0,1.37,2.755,1.73*open,1.77,.06,dark)
 for(const s of [-1,1]){

  
  box(s*.972,1.86,.8,.098,.78,.23,blue)
  box(s*.972,1.86,.8,.098,.23,.78,blue)
  box(s*(.46+.47*open),1.91,2.8,.76*(1-.88*open),.55,.045,glass)
  box(s*(.46+.47*open),1.13,2.8,.77*(1-.88*open),.16,.045,blue)
  if(open>0){
   box(s*.88,1.38,2.8+.38*open,.088,1.74,.81*open,white)
   box(s*.88,1.88,2.8+.38*open,.094,.5,.68*open,glass)
  }
  box(s*.89,.85,2.735,.16,.41,.035,0xf5261e)
  
  const flash=Math.sin(time*16)*s>0
  for(const j of [-1,1])t.add(t.beacons,s*.47,2.602,.925+j*1.39,.51,.135,.21,flash?(s>0?0x47caff:0xff3728):0x162b56)
 }
 if(time<arrival||time>leave)return
 const rearX=x-dx*3.35,rearZ=z-dz*3.35
 const u=time-arrival,walk=clamp(u/2.7),lift=clamp((u-3)/1.25),carry=clamp((u-4.25)/3.75)
 const load=clamp((u-7.15)/.85)
 const px=mix(w.x,rearX,carry)+load*dx*1.35,pz=mix(w.z,rearZ,carry)+load*dz*1.35
 const floor=world.height(px,pz)
 const facing=Math.atan2(-w.dx,-w.dz)
 if(!w.loaded){
  w.transfer={x:px,z:pz,lift}
  if(u>2.9){
   root.position.set(px,floor+.045+.76*lift,pz);root.rotation.set(0,facing,0);root.updateMatrix()
   box(0,0,0,.64,.085,1.98,0xff9834)
   box(0,.05,0,.55,.07,1.88,white)
   for(const s of [-1,1])box(s*.31,.1,0,.032,.075,2.15,0xc0c7ca)
  }
 }
 for(const s of [-1,1]){
  const exit=clamp(u-8)
  const mx=mix(mix(rearX-s*dz*.86,px+s*w.dx*1.12,walk),rearX+dx*2,exit)
  const mz=mix(mix(rearZ+s*dx*.86,pz+s*w.dz*1.12,walk),rearZ+dz*2,exit)
  const bend=clamp((u-2.65)*2)*(1-lift)
  const stride=(walk<1||carry>0&&carry<1||exit>0)?.19*Math.sin(u*9):0
  root.position.set(mx,world.height(mx,mz),mz)
  root.rotation.set(0,Math.atan2(mx-px,mz-pz),0,'YXZ');root.updateMatrix()
  const face=skin[s>0?1:2],h=1.18-bend*.38
  root.scale.y=1-bend*.21;root.updateMatrix()
  t.models.person(root,6,stride*2)
  root.scale.y=1
  t.add(t.people,0,1.715-.35*bend,0,.217,.092,.243,blue)
  t.add(t.people,0,1.566-.36*bend,-.115,.177,.09,.04,0x88cede)

 }
}
 

