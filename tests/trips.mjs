import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:760}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#mapBtn')
 await p.screenshot({path:'reports/routes.jpg'})
 for(const [id,title] of [['coastal','Jiyeh'],['valley','Mazboud']]){
  await p.click('#'+id);await p.waitForFunction(()=>game.mode==='drive'&&game.atlas.path.length>0)
  assert.equal(await p.evaluate(()=>game.atlas.destination.en),title)
  await p.keyboard.press('m')
 }
 await p.selectOption('#filter','landmark')
 assert.equal(await p.locator('#results button').count(),6)
 for(const name of ['Mazboud','Mazboud Mosque','Municipality of Mazboud','Chehim Market Mosque','Chehim Roman Temple','Mohammad Al-Amin Mosque','Temple of Venus']){
  await p.selectOption('#filter','')
  await p.fill('#search',name)
  assert.equal(await p.evaluate(()=>game.atlas.selected.en),name)
  await p.click('#travel')
  await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9)
  await p.waitForTimeout(380)
  console.log(name,await p.evaluate(()=>[game.car.x,game.car.z,document.getElementById('poi').textContent]))
  await p.screenshot({path:'reports/'+name.replaceAll(' ','-')+'.jpg'})
  await p.keyboard.press('m')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
