import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text())})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#mapBtn');await p.fill('#search','Beirut');await p.click('#travel')
 await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9&&game.activity.cars.length>0)
 const stats=[]
 for(const [quality,weather] of [['Medium','Clear'],['High','Rain'],['Low','Changing']]){
  await p.keyboard.press('Escape');await p.click('#settingsBtn')
  await p.selectOption('#quality',quality);await p.selectOption('#weather',weather)
  if(quality==='Low')await p.check('#cycle')
  await p.click('#done');await p.click('#play')
  await p.waitForTimeout(1400)
  if(quality==='Low')await p.evaluate(()=>game.climate.time=140)
  const row=await p.evaluate(async()=>{
   const times=[]
   for(let i=0;i<80;i++){const a=performance.now();await new Promise(requestAnimationFrame);times.push(performance.now()-a)}
   times.sort((a,b)=>a-b)
   const {activity,world,climate}=game
   return {cars:activity.cars.length,walkers:activity.walkers.length,photos:world.imagery.size,tiles:world.tiles.size,rain:climate.rain.visible,median:times[40],p95:times[75],rendered:activity.models.cars.flat().reduce((sum,m)=>sum+m.count,0)}
  })
  console.log(quality,row)
  stats.push({quality,weather,...row})
  assert(row.cars&&row.walkers&&row.photos&&row.tiles===9)
  if(weather==='Rain')assert(row.rain)
  await p.screenshot({path:'reports/city-'+quality+'.jpg',quality:94})
 }
 assert.deepEqual(errors,[])
 fs.writeFileSync('reports/city.json',JSON.stringify(stats,null,2))
}finally{await b.close()}
