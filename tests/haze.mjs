import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#play')
 const samples=[]
 for(const [haze,time,weather] of [['Light','Afternoon','Clear'],['Natural','Afternoon','Clear'],['Dense','Afternoon','Clear'],['Natural','Sunset','Rain'],['Dense','Dusk','Clear']]){
  await p.keyboard.press('Escape');await p.click('#settingsBtn')
  for(const [id,value] of Object.entries({haze,time,weather}))await p.selectOption('#'+id,value)
  await p.click('#done');await p.click('#play')
  await p.waitForTimeout(1400)
  const state=await p.evaluate(()=>[game.world.scene.fog.density,game.car.paint.name,game.sky.material.uniforms.mist.value])
  assert.equal(state[1],'Clearcoat');assert.equal(state[0],state[2])
  samples.push(state[0])
  await p.screenshot({path:'reports/haze-'+haze+'-'+time+'.jpg',quality:94})
 }
 assert(samples[0]<samples[1]&&samples[1]<samples[2]&&samples[3]>samples[2])
 await p.reload();await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 assert.equal(await p.evaluate(()=>game.climate.haze),2)
 assert.deepEqual(errors,[])
 console.log(samples)
}finally{await b.close()}
