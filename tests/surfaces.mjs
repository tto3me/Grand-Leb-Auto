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
 await p.click('#mapBtn')
 const rows=await p.evaluate(async()=>{
  const w=game.world,rows=[]
  for(const [i,j,id] of [[-38,40,32040583],[-37,47,32040428],[-37,67,1273808299],[-39,80,1301541128],[-2,-59,357017033]]){
   await w.build(i,j,await w.load(i,j))
   const t=w.tiles.get(i+','+j),r=t.roads.find(r=>r[7]===id)
   rows.push({id,surface:w.attributes[id].surface,lanes:w.attributes[id].lanes,loose:r[8],mask:r[9]})
  }
  return rows
 })
 assert.deepEqual(errors,[])
 assert.equal(rows[1].lanes,'3')
 assert.deepEqual(rows.map(r=>r.loose),[false,false,true,false,false])
 assert.equal(new Set(rows.map(r=>r.mask)).size,4)
 console.log(rows)
 fs.writeFileSync('reports/surface-checks.json',JSON.stringify(rows,null,2))
}finally{await b.close()}
