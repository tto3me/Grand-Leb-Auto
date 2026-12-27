import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text())})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9&&game.sky.material.uniforms.meter.value>0)
 await p.click('#play')
 await p.keyboard.down('w')
 await p.waitForFunction(()=>game.motion.active&&game.car.v>18)
 await p.screenshot({path:'reports/motion.jpg',quality:94})
 await p.keyboard.up('w')
 await p.keyboard.down('Space')
 await p.waitForFunction(()=>game.plume.count>=17)
 await p.screenshot({path:'reports/tyres.jpg',quality:94})
 await p.keyboard.up('Space')
 await p.keyboard.press('m')
 assert(await p.evaluate(()=>!game.motion.active&&!game.plume.count))
 await p.fill('#search','Beirut')
 await p.click('#travel')
 await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9)
 const dirt=await p.evaluate(()=>{
  const {world,car,plume}=game
  const road=world.closest(car.x,car.z).r
  const original=road[8]
  road[8]=true;car.v=13;car.step(1/120,new Set())
  plume.update(.1,car,false,720,0)
  const emitted=plume.count
  road[8]=original;car.v=0
  plume.update(2,car,false,720,0)
  return [emitted,plume.count]
 })
 assert(dirt[0]>0&&dirt[1]===0)
 await p.keyboard.press('Escape')
 await p.click('#settingsBtn')
 await p.uncheck('#blur')
 await p.click('#done');await p.click('#play')
 await p.evaluate(()=>{game.car.v=12})
 await p.waitForTimeout(100)
 assert(await p.evaluate(()=>!game.motion.active))
 assert.deepEqual(errors,[])
 console.log('HDR, motion, brake smoke, synthetic loose surface, particle expiry, fast travel and blur toggle passed')
}finally{await b.close()}

