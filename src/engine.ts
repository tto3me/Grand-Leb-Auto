// Continuous crank orders and filtered turbulence, mixed in the audio thread.
export class Engine {
 bus:GainNode
 noise:AudioBuffer
 pipes=[]
 air=[]
 last=-1
 constructor(public ac:AudioContext){
  this.bus=ac.createGain();this.bus.gain.value=0
  const limiter=ac.createDynamicsCompressor()
  limiter.threshold.value=-12;limiter.ratio.value=5
  this.bus.connect(limiter).connect(ac.destination)
  this.noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
  const data=this.noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  for(const harmonics of [[1,.45,.32,.17,.08,.05],[.45,.24,.46,.17,.25,.12,.08,.04],[1,.22,.07]]){
   const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter()
   o.setPeriodicWave(ac.createPeriodicWave(new Float32Array(harmonics.length+1),new Float32Array([0,...harmonics])))
   g.gain.value=0;f.Q.value=1
   o.connect(f).connect(g).connect(this.bus);o.start()
   this.pipes.push({o,g,f})
  }
  for(const frequency of [320,850,2300,1250]){
   const src=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter()
   f.type='bandpass';f.frequency.value=frequency;f.Q.value=frequency===1250?5:.8
   src.buffer=this.noise;src.loop=true;g.gain.value=0
   src.connect(f).connect(g).connect(this.bus);src.start(0,this.air.length*.37)
   this.air.push({f,g})
  }
 }
 crash(speed){
  const ac=this.ac,t=ac.currentTime
  if(speed<.8||t-this.last<.16)return
  this.last=t
  for(const freq of [95,1450]){
   const n=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
   n.buffer=this.noise;f.type='lowpass';f.Q.value=4
   f.frequency.setValueAtTime(freq*2,t);f.frequency.exponentialRampToValueAtTime(freq*.5,t+.15)
   g.gain.setValueAtTime(Math.min(1,speed/12)*(freq===95?2:.38),t)
   g.gain.exponentialRampToValueAtTime(.0001,t+.38)
   n.connect(f).connect(g).connect(this.bus);n.start(t);n.stop(t+.4)
  }
 }
 update(c,gas){
  const t=this.ac.currentTime,load=c.shift?.06:gas?1:.12,speed=Math.abs(c.v)
  const crank=c.rpm/60*(1+.009*Math.sin(t*23)*Math.min(1,900/c.rpm))
  const firing=crank*[2,2,3][c.type]
  const set=(p,v)=>p.setTargetAtTime(v,t,.035)
  set(this.bus.gain,document.hidden?0:.75)
  const levels=[.095+.11*load,.008+.092*load,.044+.035*load]
  this.pipes.forEach(({o,g,f},i)=>{
   set(o.frequency,[firing,firing*1.003,crank][i])
   set(f.frequency,[210+load*370+firing,430+load*970,145][i])
   set(g.gain,levels[i]*(c.type===1?1.18:1))
  })
  const roll=Math.min(1,speed/32)
  const skid=Math.min(1,Math.max(0,Math.abs(c.lateral)-.65)*.65+Math.max(0,Math.abs(c.corner)-7)*.17)
  const levelsAir=[load*crank*.0016,roll*(c.loose?.24:.08+c.wetness*.14),roll*roll*.075,skid*roll*.21]
  this.air.forEach(({g},i)=>set(g.gain,levelsAir[i]))
  set(this.air[0].f.frequency,220+firing*3)
  set(this.air[1].f.frequency,c.loose?390:770+speed*8)
 }
}
