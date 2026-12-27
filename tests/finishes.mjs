import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const home=()=>p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.goto('http://127.0.0.1:5173/')
 await home()
 await p.click('#garageBtn')
 for(let i=0;i<3;i++){
  await p.locator('#cars button').nth(i).click()
  for(const name of ['Clearcoat','Metallic','Gloss','Satin']){
   await p.selectOption('#finish',name)
   await p.waitForTimeout(180)
   assert.deepEqual(await p.evaluate(()=>[game.car.paint.name,game.car.type,game.car.wheels.length]),[name,i,4])
   assert.equal(await p.evaluate(()=>!!game.car.paint.clearcoatNormalMap),name==='Clearcoat')
   if(name==='Clearcoat'&&i===0||i===['Metallic','Gloss','Satin'].indexOf(name))
    await p.screenshot({path:'reports/finish-'+name+'.jpg',quality:94})
  }
 }
 await p.reload()
 await home()
 assert.equal(await p.evaluate(()=>game.car.paint.name),'Satin')
 await p.click('#play')
 await p.keyboard.press('l')
 await p.waitForFunction(()=>game.car.materials.lamp.emissiveIntensity>0)
 await p.keyboard.down('w')
 await p.waitForFunction(()=>game.car.v>5)
 await p.keyboard.up('w')
 await p.keyboard.down('s')
 await p.waitForFunction(()=>game.car.red.emissiveIntensity>2)
 assert.deepEqual(errors,[])
 console.log('Passed twelve finish combinations, reload, lights and braking')
}finally{await b.close()}
