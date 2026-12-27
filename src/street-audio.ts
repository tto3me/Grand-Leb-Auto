const sources=['traffic','taxi','police'] as const
const clips=sources.map(n=>fetch('/'+n+'.wav').then(r=>r.arrayBuffer()).catch(()=>null))
export class StreetAudio{
 bus:GainNode
 channels=[]
 next=0
 constructor(public ac:AudioContext){
  this.bus=ac.createGain()
  this.bus.gain.value=0;this.bus.connect(ac.destination)
  for(let i=0;i<6;i++){
   const pan=ac.createStereoPanner(),gain=ac.createGain(),filter=ac.createBiquadFilter()
   gain.gain.value=0;filter.frequency.value=i===1?2600:9000
   filter.connect(pan).connect(gain).connect(this.bus)
   const channel:any={pan,gain,filter}
   if(i<3){
    clips[i].then(async data=>{
     if(!data)return
     const src=ac.createBufferSource()
     src.buffer=await ac.decodeAudioData(data)
     src.loop=true;src.connect(filter);src.start()
     channel.src=src
    }).catch(console.warn)
   }else{
    const engine=ac.createOscillator();engine.type='triangle'
    engine.connect(filter);engine.start();channel.src=engine
   }
   this.channels.push(channel)
  }
 }
 enable(active){
  this.bus.gain.setTargetAtTime(active?.77:0,this.ac.currentTime,.045)
 }
 update(activity,car,heading){
  const now=this.ac.currentTime
  if(now<this.next)return
  this.next=now+.06
  let taxi,police,density=0
  const nearby=[]
  for(const a of activity.cars){
   const dx=a.x-car.x,dz=a.z-car.z,d=Math.hypot(dx,dz)
   const pan=(dx*Math.cos(heading)+dz*Math.sin(heading))/Math.max(3,d)
   const radial=((a.vx||0)*dx+(a.vz||0)*dz-car.v*(Math.sin(car.angle)*dx-Math.cos(car.angle)*dz))/Math.max(1,d)
   const b={d,pan,doppler:Math.max(.82,Math.min(1.17,343/(343+radial))),speed:a.speed}
   density+=Math.max(0,1-d/125)
   if(a.parked||a.hit){a.responding=false;continue}
   if(a.role==='taxi'&&d<(taxi?.d??46))taxi=b
   if(a.role==='police'){
    const phase=(activity.clock+44)%57
    a.responding=phase>=0&&phase<5.5&&a.speed>1
    if(a.responding&&d<(police?.d??140))police=b
   }
   if(d<48&&a.speed>.45)nearby.push(b)
  }
  nearby.sort((a,b)=>a.d-b.d)
  const set=(p,v)=>p.setTargetAtTime(v,now,.095)
  const levels=[Math.min(.31,density*.058),taxi?.47*(1-taxi.d/46)**2:0,police?.25*(1-police.d/140)**2:0]
  this.channels.forEach(({gain,pan,src,filter},i)=>{
   const s=i===1?taxi:i===2?police:nearby[i-3]
   set(gain.gain,levels[i]??(s?.063*(1-s.d/48)**2:0))
   set(pan.pan,s?.pan??0)
   if(!s||!src)return
   if(i===1)set(filter.frequency,900+3300*(1-s.d/46))
   if(i>=3)set(src.frequency,(46+4.9*s.speed+i*3)*s.doppler)
   else set(src.playbackRate,s.doppler)
  })
 }
}
