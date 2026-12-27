import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[],maps=new Set()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text())})
 p.on('response',r=>{if(r.url().includes('/materials/')&&r.ok())maps.add(r.url())})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#play')
 for (const [quality,time] of [['Medium','Afternoon'],['High','Sunset'],['Low','Dusk']]){
  await p.keyboard.press('Escape')
  await p.click('#settingsBtn')
  await p.selectOption('#quality',quality)
  await p.selectOption('#time',time)
  await p.click('#done')
  await p.click('#play')
  await p.waitForTimeout(650)
  await p.screenshot({path:'reports/PBR-'+time+'.jpg',quality:94})
  console.log(quality,time,maps.size)
 }
 assert.deepEqual(errors,[])
 assert.equal(maps.size,21)
 await p.keyboard.down('w')
 await p.waitForFunction(()=>game.car.v>5)
 await p.keyboard.up('w')
}finally{await b.close()}
