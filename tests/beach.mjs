import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-350))})
 await p.goto('http://127.0.0.1:5173/')
 await p.click('#play')
 await p.evaluate(async()=>{
  const {world:w,car:c}=game
  await w.prepare(-7940,-104)
  c.spawn(-7940,-104,[0,0,-1,0])
 })
 await p.waitForFunction(()=>game.world.tiles.size===9&&game.world.center==='-16,-1')
 await p.waitForTimeout(600)
 await p.evaluate(()=>{
  const {world:w,car:c}=game
  for(let z=-310;z<-35;z+=3)for(let x=-7980;x<-7880;x++){
   if(!w.ocean(x,z))continue
   if(Array.from({length:28},(_,i)=>w.collision(x+i+1,z)).some(Boolean))continue
   c.spawn(x+14,z,[0,0,-1,0]);return
  }
  c.spawn(-7946,-104,[0,0,-1,0])
 })
 await p.waitForTimeout(600)
 const name=process.argv[2]||'coast'
 const stats=await p.evaluate(async()=>{
  const {world:w,car:c}=game
  const frames=[]
  for(let i=0;i<140;i++){let t=performance.now();await new Promise(requestAnimationFrame);frames.push(performance.now()-t)}
  frames.sort((a,b)=>a-b)
  return {median:frames[70],p95:frames[133],triangles:[...w.tiles.values()].reduce((s,t)=>s+(t.obj.children[0]?.geometry.index?.count||0)/3,0),profile:Array.from({length:18},(_,i)=>{const x=-7930-i*2;return [x,w.height(x,-104).toFixed(2),w.collision(x,-104)]})}
 })
 console.log(stats,errors)
 await p.screenshot({path:'reports/'+name+'.jpg',quality:92})
 fs.writeFileSync('reports/'+name+'.json',JSON.stringify(stats,null,2))
 await p.evaluate(()=>{
  window.stamps={}
  new MutationObserver(()=>{const state=document.body.dataset.flood;if(state)window.stamps[state]=performance.now()}).observe(document.body,{attributes:true,attributeFilter:['data-flood']})
 })
 await p.keyboard.down('w')
 await p.waitForSelector('#stall',{timeout:7000})
 await p.keyboard.up('w')
 await p.waitForSelector('#end',{timeout:4300})
 await p.waitForTimeout(600)
 await p.screenshot({path:'reports/metet.jpg',quality:92})
 const delay=await p.evaluate(()=>stamps.end-stamps.stall)
 console.log('METET delay',delay)
 fs.writeFileSync('reports/coast.json',JSON.stringify({...stats,delay},null,2))
 assert(delay>=2950&&delay<3200)
 assert(await p.evaluate(()=>game.car.flooded&&game.car.v===0&&game.car.rpm===0))
 await p.click('#returnRoad')
 await p.keyboard.down('w')
 await p.waitForFunction(()=>!game.car.flooded&&game.car.v>1,null,{timeout:3500})
 await p.keyboard.up('w')
 assert.deepEqual(errors,[])
}finally{await b.close()}

