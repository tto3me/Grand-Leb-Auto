import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9);await p.click('#mapBtn');await p.fill('#search','Beirut');await p.click('#travel')
 await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9&&game.activity.walkers.length>=3)
 await p.evaluate(()=>{
  const {activity:t,car:c}=game,dx=Math.sin(c.angle),dz=-Math.cos(c.angle)
  const spot=(f,l)=>({x:c.x+dx*f-l*dz,z:c.z+dz*f+l*dx})
  t.last=60;t.clock=14
  t.cars=['taxi','police'].map((role,i)=>({...spot(i?14:7,i?-1.35:1.55),role,id:33+i,hit:true,speed:0,parked:false,spin:0,vx:0,vz:0,dx:i?-dx:dx,dz:i?-dz:dz}))
  t.walkers=t.walkers.slice(0,3).map((w,i)=>({...w,id:[3,0,2][i],...spot([1.5,4,8][i],[-2.65,-2.35,3][i]),dx:-dx,dz:-dz,think:99,tx:spot(0,0).x,tz:spot(0,0).z,pace:0,moving:false}))
  document.getElementById('hint').style.opacity=0
 })
 await p.waitForTimeout(500)
 await p.screenshot({path:'reports/Mint-Beirut.jpg',quality:94})
 assert.deepEqual(errors,[])
}finally{await b.close()}

