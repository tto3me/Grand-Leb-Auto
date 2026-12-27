import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
 await p.goto('http://127.0.0.1:5173/')
 await p.click('#play')
 await p.waitForFunction(()=>game.activity.walkers.length&&game.activity.models.cars.reduce((sum,c)=>sum+c[0].count+c[1].count,0))
 const samples=await p.evaluate(async()=>{
  const {activity:t,car:c}=game
  const {pedestrian}=await import('/src/walking.ts')
  const {advance}=await import('/src/traffic.ts')
  const world={collision:()=>false,closest:()=>({d:4}),height:()=>0,attributes:{}}
  const dt=1/120
  const road=[0,0,0,-12,6,0,1,1]
  const edges=new Map()
  for(let i=0;i<80;i++)edges.set(i,[[0,-12*i,0,-12*(i+1),6,i,i+1,1]])
  const a={x:0,z:0,speed:9,cruise:9,dist:0,path:[road],id:5}
  for(let i=0;i<7200;i++)advance(a,dt,world,{x:9999,z:0},[a],[],edges)
  const street={...world,tiles:new Map()}
  const player={type:0,angle:0,v:13,lateral:0,x:3.82,z:2.7}
  const w=pedestrian(street,[0,20,0,-20,6,0,1,1],29,1)
  t.last=100;t.cars=[];t.walkers=[w]
  const startX=w.x
  for(let i=0;i<80;i++)t.step(dt,street,{...player,z:w.z+12})
  const dodge=w.x-startX
  player.x=w.x;player.z=w.z+2.42
  const hit=t.step(dt,street,player)
  player.z=-35;player.v=0
  let min=1000,down=0
  for(let i=0;i<640;i++){
   t.step(dt,street,player)
   if(i%8===0){t.update(dt*8,street,player,false);min=Math.min(min,t.models.people[w.id%6].count)}
   if(w.fall)down++
  }
  return {dodge,hit,min,down,fall:w.fall,moving:w.moving,meters:-a.z,cabin:c.group.getObjectByName('Cabin and driver').count}
 })
 console.log(samples)
 assert(samples.meters>520&&samples.min===1&&samples.down>400&&samples.hit>0&&samples.dodge>.5&&!samples.moving&&samples.fall>0)
 await p.reload();await p.click('#play')
 await p.waitForFunction(()=>game.activity.cars.some(a=>a.dx!==undefined&&!a.parked))
 await p.evaluate(()=>{
  const {car:c,activity:t}=game
  const x=c.x+Math.sin(c.angle)*6.8,z=c.z-Math.cos(c.angle)*6.8
  const a=t.cars.find(a=>a.dx!==undefined&&!a.parked)
  Object.assign(a,{hit:true,vx:0,vz:0,x,z,dx:-Math.cos(c.angle),dz:-Math.sin(c.angle)})
  t.cars=[a];t.last=20
 })
 await p.mouse.move(640,350);await p.mouse.down();await p.mouse.move(640,160);await p.mouse.up()
 await p.waitForTimeout(600)
 await p.screenshot({path:'reports/drivers.jpg',quality:94})
 assert.deepEqual(errors,[])
 fs.writeFileSync('reports/street-check.json',JSON.stringify(samples,null,2))
}finally{await b.close()}

