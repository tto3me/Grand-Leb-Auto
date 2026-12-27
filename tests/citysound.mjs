import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
 await p.goto('http://127.0.0.1:5173/')
 await p.click('#play')
 await p.waitForFunction(()=>game.sound?.channels.every(c=>c.src)&&game.activity.cars.some(a=>a.role==='taxi')&&game.activity.cars.some(a=>a.role==='police'))
 const results=await p.evaluate(async()=>{
  const {activity:t,car:c,sound}=game
  const dx=Math.sin(c.angle),dz=-Math.cos(c.angle)
  const staged={clock:0,cars:[{role:'taxi',x:c.x-dz*7,z:c.z+dx*7,speed:5},{role:'police',x:c.x+dz*12,z:c.z-dx*12,speed:5}]}
  const tick=sound.update.bind(sound)
  sound.update=()=>tick(staged,c,c.angle)
  const sample=async phase=>{
   staged.clock=phase
   await new Promise(r=>setTimeout(r,640))
   return sound.channels.map(a=>[a.gain.gain.value,a.pan.pan.value])
  }
  const quiet=await sample(2),active=await sample(15)
  staged.cars[0].x+=120
  const distant=await sample(22)
  sound.update=tick
  return {quiet,active,distant}
 })
 console.log(results)
 assert(results.quiet[0][0]>0&&results.quiet[1][0]>.1&&results.quiet[2][0]<.001)
 assert(results.active[2][0]>.1&&results.active[2][1]<0&&results.active[1][1]>0)
 assert(results.distant[1][0]<.002&&results.distant[2][0]<.002)
 await p.keyboard.press('Escape');await p.waitForTimeout(420)
 assert(await p.evaluate(()=>game.sound.bus.gain.value<.001))
 assert.deepEqual(errors,[])
 fs.writeFileSync('reports/citysound.json',JSON.stringify(results,null,2))
}finally{await b.close()}
