// A splash, then a short, pitched-down impact with a diffuse noise tail.
export function cue(ac:AudioContext,final:boolean){
 if(!ac)return
 const now=ac.currentTime,out=ac.createGain()
 out.gain.value=.62;out.connect(ac.destination)
 const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
 const samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 function burst(delay,hz,end,level,duration,tone=false){
  const t=now+delay,g=ac.createGain()
  const src=tone?ac.createOscillator():ac.createBufferSource()
  let pitch
  if('buffer' in src){
   src.buffer=noise
   const filter=ac.createBiquadFilter();filter.type='lowpass';filter.Q.value=2
   src.connect(filter).connect(g);pitch=filter.frequency
  }else{src.connect(g);pitch=src.frequency}
  pitch.setValueAtTime(hz,t);pitch.exponentialRampToValueAtTime(end,t+duration*.76)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.012)
  g.gain.exponentialRampToValueAtTime(.0001,t+duration);g.connect(out)
  src.start(t);src.stop(t+duration+.01)
 }
 if(final){
  burst(0,164,29,.55,1.56,true)
  burst(.012,3900,130,.48,.66)
  burst(.09,580,60,.76,1.95)
  burst(.18,91,32,.24,1.74,true)
  burst(.36,1220,170,.15,1.46)
 }else{
  burst(0,750,95,.65,1.33)
  burst(.07,4800,410,.32,1.86)
  burst(.24,3200,590,.15,1.67)
 }
 return out
}
