import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',console.error)
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-600))})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#play')
 console.log(await p.evaluate(async()=>{
  const {world:w}=game,build=w.build.bind(w),timings=[]
  w.build=async(...args)=>{const a=performance.now();await build(...args);timings.push(performance.now()-a)}
  const frames=[]
  for(let i=0;i<64;i++){
   const a=performance.now()
   await new Promise(requestAnimationFrame)
   if(i>8)frames.push(performance.now()-a)
  }
  game.car.z=-1
  const gaps=[]
  for(let i=0;i<240;i++){
   const a=performance.now()
   await new Promise(requestAnimationFrame)
   gaps.push(performance.now()-a)
   if(timings.length>=3)break
  }
  const sorted=frames.sort((a,b)=>a-b)
  return {median:sorted[27],p95:sorted[52],timings,peakGap:Math.max(...gaps),stalls:gaps.filter(v=>v>50)}
 }))
}finally{await b.close()}
