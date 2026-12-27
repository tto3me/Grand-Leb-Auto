import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:5173/')
 await p.click('#play')
 await p.evaluate(()=>{
  const {activity:t,car:c}=game,dx=Math.sin(c.angle),dz=-Math.cos(c.angle)
  const x=c.x+dx*6,z=c.z+dz*6
  t.cars=[{x,z,dx,dz,path:[[x,z,x+dx*20,z+dz*20,8]],dist:0,parked:true,offset:0,id:77,speed:0,cruise:10,spin:0}]
  t.last=10;c.v=9
 })
 await p.waitForFunction(()=>game.activity.cars.some(a=>a.hit),null,{timeout:4000})
 await p.keyboard.press('Escape')
 await p.click('#play')
 await p.waitForTimeout(500)
 const row=await p.evaluate(()=>({speed:game.car.v,hit:game.activity.cars.some(a=>a.hit&&a.id===77),shells:game.activity.models.cars[77%5].reduce((n,m)=>n+m.count,0)}))
 console.log(row)
 assert(row.hit&&row.shells>=1&&row.speed<7)
 assert.deepEqual(errors,[])
}finally{await b.close()}
