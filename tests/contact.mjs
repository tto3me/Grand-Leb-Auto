import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#play')
 await p.waitForFunction(()=>game.activity.cars.some(a=>a.dx!==undefined))
 await p.keyboard.press('Escape')
 const result=await p.evaluate(async()=>{
  const {Car}=await import('/src/car.ts')
  const {Activity}=await import('/src/activity.ts')
  const {Engine}=await import('/src/engine.ts')
  const {Scene}=await import('/node_modules/.vite/deps/three.js')
  const w={height:()=>10,collision:()=>false,closest:()=>({d:0,r:[0,0,0,-1,8]})}
  const c=new Car(w),t=new Activity(new Scene()),dt=1/120
  const collisions=[]
  for(const [x,v,dir] of [[0,0,1],[0,9,-1],[1.3,0,1],[2.5,0,1]]){
   c.spawn(0,0,[0,0,0,-1]);c.v=16
   const other={x,z:-6,dx:0,dz:-dir,path:[[x,-6,x,-6-dir*80,8]],dist:0,parked:!v,offset:0,id:1,speed:v,cruise:v,spin:0}
   t.cars=[other];t.last=10
   let peak=0
   for(let j=0;j<240;j++){
    c.step(dt,new Set())
    peak=Math.max(peak,t.step(dt,w,c))
    if(j%4===0)t.update(dt*4,w,c,false)
   }
   collisions.push({x,v,peak,remaining:t.cars.length,rendered:t.models.cars[1].reduce((n,m)=>n+m.count,0),speed:c.v,otherZ:other.z})
  }
  const corner=[]
  for(let i=0;i<3;i++){
   c.model(i);c.spawn(0,0,[0,0,0,-1]);c.v=24
   let slip=0
   for(let j=0;j<360;j++){
    c.step(dt,new Set(j<180?['KeyD',...(j>100?['KeyS']:[])]:[]))
    slip=Math.max(slip,Math.abs(c.lateral))
   }
   corner.push({slip,residual:c.lateral,yaw:c.yaw})
  }
  const sound=[]
  for(const rpm of [850,4200]){
   const ac=new OfflineAudioContext(1,24000,48000),motor=new Engine(ac)
   c.rpm=rpm;motor.update(c,rpm>900)
   const samples=(await ac.startRendering()).getChannelData(0)
   sound.push(Math.sqrt(samples.reduce((n,x)=>n+x*x,0)/samples.length))
  }
  return {collisions,corner,sound}
 })
 console.log(result)
 assert.deepEqual(errors,[])
 for(const r of result.collisions){
  assert(r.remaining===1&&r.rendered===1)
  if(r.x<2)assert(r.peak>10&&r.speed<14&&r.otherZ<-6)
  else assert(r.peak===0)
 }
 for(const r of result.corner)assert(r.slip<2&&Math.abs(r.residual)<.1&&Math.abs(r.yaw)<.03)
 assert(result.sound[0]>.001&&result.sound[1]>result.sound[0])
 fs.writeFileSync('reports/contact.json',JSON.stringify(result,null,2))
}finally{await b.close()}
