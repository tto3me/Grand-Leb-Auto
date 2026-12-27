import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const page=await b.newPage()
 await page.goto('http://127.0.0.1:5173/')
 await page.waitForFunction(()=>window.game?.world.tiles.size===9)
 await page.keyboard.press('m')
 const checks=await page.evaluate(async()=>{
  const {Car,models}=await import('/src/car.ts')
  const rows=[]
  for(let i=0;i<models.length;i++){
   let uphill=0,dirt=false
   const c=new Car({height:(x,z)=>-z*uphill,closest:(x,z)=>({r:[0,0,0,-1,8,0,1,1,dirt],d:0}),collision:()=>false})
   c.model(i)
   const start=()=>c.spawn(0,0,[0,0,0,-1]),W=new Set(['KeyW']),S=new Set(['KeyS'])
   const time=()=>{let k=0;while(c.v<100/3.6&&k<3600){k++;c.step(1/120,W)}return k/120}
   start();const accel=time(),begin=c.z
   for(let j=0;j<800&&c.v>0;j++)c.step(1/120,S)
   const stop=begin-c.z
   start();dirt=true;const loose=time()
   start();dirt=false;uphill=.08;start();const climb=time()
   uphill=0;start()
   for(let j=0;j<120;j++)c.step(1/120,S)
   rows.push({car:models[i].name,accel,stop,loose,climb,reverse:c.v})
  }
  return rows
 })
 fs.writeFileSync('reports/handling.json',JSON.stringify(checks,null,2))
 console.table(checks)
 for(const r of checks)assert(r.accel<25&&r.stop>25&&r.stop<80&&r.reverse<0&&r.climb>r.accel&&r.loose>=r.accel)
}finally{await b.close()}
