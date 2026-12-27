import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
p.on('pageerror',console.error)
await p.goto('http://127.0.0.1:5173/')
await p.waitForFunction(()=>window.game?.world.tiles.size===9)
await p.tap('#play')
const {x,y,width,height}=await p.locator('[data-key=KeyW]').boundingBox()
const session=await p.context().newCDPSession(p)
await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]})
await p.waitForFunction(()=>game.car.v>2)
await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
await p.tap('#radar')
await p.screenshot({path:'reports/mobile-map.jpg'})
await p.fill('#search','Beirut')
await p.tap('#route')
await p.waitForFunction(()=>game.atlas.path.length>0,null,{timeout:15000})
console.log('Beirut GPS',await p.evaluate(()=>game.atlas.path.length))
const data=await p.evaluate(async()=>{
 const {atlas,world,car}=game,rows=[]
 for(const p of atlas.places.filter(p=>p.zone||p.kind==='city')){
  const [x,z,id]=p.en==='Chehim'?[315.6,48.1,5432]:p.spawn
  const i=Math.floor(x/512),j=Math.floor(z/512)
  const data=await world.load(i,j)
  const score=r=>r[4]*10+Math.min(25,Math.hypot(r[2]-r[0],r[3]-r[1]))
  const r=data[0].filter(r=>p.en==='Chehim'?r[5]===id:r[5]===id||r[6]===id).sort((a,b)=>score(b)-score(a))[0]
  if(!r){rows.push([p.en,'missing']);continue}
  const a=(r[0]+r[2])/2,b=(r[1]+r[3])/2,I=Math.floor(a/512),J=Math.floor(b/512)
  await world.prepare(a,b)
  car.spawn(a,b,r);car.impact=0
  for(let k=0;k<120;k++)car.step(1/120,new Set(['KeyW']))
  rows.push([p.en,r[7],+Math.hypot(car.x-a,car.z-b).toFixed(2),car.impact>0?'contact':'clear'])
  while(world.busy)await new Promise(r=>setTimeout(r,10))
 }
 return rows
})
fs.writeFileSync('reports/spawns.csv','Place,OSM way,Metres in one second,Collision\n'+data.map(r=>r.join(',')).join('\n'))
console.log(data.length,data.filter(r=>r[3]!=='clear'));assert(data.every(r=>r[3]==='clear'&&r[2]>1))
}finally{await b.close()}
const fallback=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
try{
 const p=await fallback.newPage()
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForSelector('#atlas',{state:'visible'})
 await p.fill('#search','Chehim')
 assert(await p.isDisabled('#travel'))
 console.log('Map fallback passed')
}finally{await fallback.close()}
