import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const errors=[],rows=[]
try {
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#play')
 for(const name of ['Chehim','Beirut','Chehim']){
  await p.keyboard.press('m')
  await p.fill('#search',name)
  await p.click('#travel')
  await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9&&!game.world.busy)
  const data=await p.evaluate(async()=>{
   const buffers=new Set(),walls=new Set()
   const record=(a,wall)=>{if(!a)return;const b=(a.data??a).array.buffer;buffers.add(b);if(wall)walls.add(b)}
   let panels=0,trees=0,meshes=0
   for(const tile of game.world.tiles.values())tile.obj.traverse(m=>{
    const g=m.geometry
    if(!g)return
    meshes++
    const wall=!!g.attributes.panel
    if(wall)panels+=g.isInstancedBufferGeometry?g.instanceCount:g.attributes.position.count/6
    if(m.isInstancedMesh&&m.material.alphaTest)trees+=m.count*g.attributes.position.count/12
    for(const a of Object.values(g.attributes))record(a,wall)
    record(g.index,wall);record(m.instanceMatrix,wall);record(m.instanceColor,wall)
   })
   const bytes=s=>[...s].reduce((v,b)=>v+b.byteLength,0)
   const frame=()=>new Promise(requestAnimationFrame)
   for(let i=0;i<20;i++)await frame()
   const times=[]
   for(let i=0;i<60;i++){const a=performance.now();await frame();times.push(performance.now()-a)}
   times.sort((a,b)=>a-b)
   return {panels,trees,meshes,wallBytes:bytes(walls),tileBytes:bytes(buffers),median:times[30],p95:times[56]}
  })
  console.log(name,data)
  rows.push({name,...data})
  if(rows.length===1)await p.screenshot({path:'reports/instances-'+process.argv[2]+'.jpg'})
 }
 assert.deepEqual(errors,[])
 assert(rows.every(r=>r.panels>0&&r.trees>0))
 for(const k of ['panels','trees','tileBytes'])assert.equal(rows[0][k],rows[2][k])
 fs.writeFileSync('reports/instances-'+process.argv[2]+'.json',JSON.stringify(rows,null,2))
}finally{await browser.close()}
