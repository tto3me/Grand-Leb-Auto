import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
const rows=[]
try{
 const p=await b.newPage({viewport:{width:1080,height:670}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto('http://127.0.0.1:5173/')
 await p.waitForFunction(()=>window.game?.world.tiles.size===9)
 await p.click('#play')
 for(const name of ['Chehim','Beirut','Tripoli','Zahle','Baalbek','Tyre','Nabatieh','Jounieh','Bcharre','Saida','Aley','Mazboud','Hermel','Halba']){
  await p.keyboard.press('m')
  await p.fill('#search',name)
  assert.equal(await p.evaluate(()=>game.atlas.selected.en),name)
  await p.click('#travel')
  await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9)
  await p.waitForTimeout(330)
  const report=await p.evaluate(()=>{
   const {car,world}=game
   const stats={}
   for(const t of world.tiles.values())for(const [k,n] of Object.entries(t.styles))stats[k]=(stats[k]||0)+n
   return {stats,fps:game.fps}
  })
  console.log(name,Object.keys(report.stats).length,Object.values(report.stats).reduce((a,b)=>a+b,0))
  rows.push({name,styles:report.stats})
  await p.screenshot({path:'reports/view-'+name+'.jpg',quality:90})
  await p.keyboard.down('w')
  await p.waitForTimeout(800)
  await p.keyboard.up('w')
  const speed=await p.evaluate(()=>game.car.v)
  console.log('speed',speed.toFixed(2))
  rows.at(-1).speed=speed
 }
 fs.writeFileSync('reports/national-scenes.json',JSON.stringify(rows,null,2))
 const cards=rows.map(({name,styles})=>`<figure><a href="view-${name}.jpg"><img src="view-${name}.jpg" alt="Driving in ${name}"></a><figcaption><strong>${name}</strong> ${Object.values(styles).reduce((a,b)=>a+b).toLocaleString('en')} structures · ${Object.keys(styles).length} styles</figcaption></figure>`)
 fs.writeFileSync('reports/Lebanon.html',`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lebanon 3D · Street views</title>
 <style>body{background:#10201e;color:#baccbe;font:16px/1.5 system-ui;margin:4vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,490px),1fr));gap:2vw}h1,strong{color:white}strong{margin-right:auto;font-size:1.2em}figure{margin:0}img{width:100%;border-radius:8px}figcaption{display:flex;align-items:center;gap:12px;flex-wrap:wrap}</style>
 <h1>Lebanon 3D · بلاد الأرز</h1><p>In-game views across Lebanon. Counts cover the nine loaded tiles at each stop. Building details are estimated where mapping is incomplete. Select an image for full size.</p><main>${cards.join('')}</main>`)
 assert.deepEqual(errors,[])
 assert(rows.every(r=>Object.keys(r.styles).length>=3&&r.speed>0))
}finally{await b.close()}
