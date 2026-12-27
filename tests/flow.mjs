import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 await p.goto('http://127.0.0.1:5173/')
 await p.click('#play')
 await p.waitForFunction(()=>game.world.tiles.size===9&&game.activity.models.cars.reduce((sum,c)=>sum+c[0].count+c[1].count,0)>=4)
 for(const city of ['Chehim','Beirut']){
  if(city==='Beirut'){
   await p.keyboard.press('m');await p.fill('#search',city);await p.click('#travel')
   await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9&&game.activity.models.cars.reduce((sum,c)=>sum+c[0].count+c[1].count,0)>=4)
  }
  const metrics=await p.evaluate(()=>{
   const {activity:t,world:w,car:c}=game
   let moving=0,total=0
   for(let j=0;j<3600;j++){
    t.step(1/120,w,c)
    if(j%12===0)t.update(.1,w,c,false)
    if(j%120===119)for(const a of t.cars)if(!a.parked&&!a.hit){
     if(a.speed>.25)moving++
     total++
    }
   }
   return {moving,total,walkers:t.walkers.length,drivers:t.cars.filter(a=>!a.parked).length,instances:t.people.count}
  })
  console.log(city,metrics)
  assert(metrics.moving>metrics.total*.65&&metrics.walkers&&metrics.drivers)
 }
}finally{await b.close()}

