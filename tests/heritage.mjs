import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1200,height:750}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#mapBtn');await p.fill('#search','Temple of Venus')
 await p.click('#scan')
 await p.waitForFunction(()=>game.mode==='archive')
 await p.mouse.move(655,422);await p.mouse.down();await p.mouse.move(614,410);await p.mouse.up()
 await p.waitForTimeout(330)
 await p.screenshot({path:'reports/Baalbek-stereo.jpg',quality:94})
 await p.click('#leaveScan')
 await p.click('#travel')
 await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9)
 await p.keyboard.down('w')
 await p.waitForFunction(()=>game.car.v>2)
 console.log(await p.evaluate(()=>[game.archive.yaw,game.car.x,game.car.z,game.car.v]))
 assert.deepEqual(errors,[])
}finally{await b.close()}
